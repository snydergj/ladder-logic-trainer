/* =====================================================================
   Ladder Lab — PLC ladder-logic trainer prototype
   Plain JS, no dependencies, no build step. Open index.html directly.

   Scenarios:  seal = Start/Stop with seal-in        horn = Conveyor start warning horn (TON)

   Sections:
     1. CONFIG            (LLM tutor placeholder — OFF by default)
     2. MODEL             (program / rung JSON)
     3. SCAN ENGINE       (PLC-style scan incl. TON timers)
     4. ANALYSIS          (structure inspection used by the rule-based tutor)
     5. SCENARIOS         (tags, scripted checks, diagnosis text, solutions)
     6. GRADER + TUTOR    (behaviour tests, feedback, pluggable LLM hook)
     7. UI                (editor, I/O panel, plant, results)
   ===================================================================== */
(function () {
'use strict';

/* ---------------------------------------------------------------------
   1. CONFIG — LLM tutor hook (OFF by default; rule-based feedback is used)
   ---------------------------------------------------------------------
   To plug in a real LLM later:
     - set enabled:true and point `endpoint` at YOUR OWN backend/proxy that
       forwards to the model provider. Do NOT put a real provider API key in
       client-side code of a public site — keep it on the server.
     - The endpoint receives POST JSON: { model, system, payload } where
       payload = { scenario, program (rung JSON), results (per-check results) }
     - It must return JSON shaped like the rule-based feedback:
       { headline, items:[{checkId, text}], next }
     - On any error/timeout the app silently falls back to rule-based feedback.
   --------------------------------------------------------------------- */
const LLM_CONFIG = {
  enabled: false,                    // <-- keep false until you have a backend
  endpoint: '',                      // e.g. 'https://your-server.example/api/tutor'
  apiKey: '',                        // PLACEHOLDER ONLY — leave empty in public builds
  model: '',
  timeoutMs: 15000
};
const TUTOR_SYSTEM_PROMPT =
  'You are a friendly PLC ladder-logic tutor for maintenance techs and career changers. ' +
  'You get the learner\'s rung JSON (payload.program) and the results of scripted behaviour tests ' +
  'for the scenario named in payload.scenario. STOP_PB is wired NC (bit TRUE when not pressed); ' +
  'OL is NC (TRUE when healthy). TON timer bits: T1.EN (rung true), T1.TT (timing), T1.DN (done). ' +
  'For each failed check explain in plain language what went wrong and how to fix it. ' +
  'Guide rather than hand over the full answer unless every check fails. Be brief.';

const SCAN_MS = 50;
const SETTLE_SCANS = 4;           // default scans per test step (200 ms)

/* ---------------------------------------------------------------------
   2. MODEL
   program = { rungs:[ rung ] }
   rung    = { id, logic:[ node ], outputs:[ coil | timer ] }
   node    = contact {kind:'contact',type:'XIC'|'XIO',tag}
           | branch  {kind:'branch',paths:[{id,nodes:[contact]}]}
   coil    = {kind:'coil',type:'OTE',tag}
   timer   = {kind:'timer',type:'TON',tag:'T1',preset:<ms>,unit:'ms'|'s'}
   Timer bits are addressable as contacts: T1.EN  T1.TT  T1.DN (ACC is shown live).
   --------------------------------------------------------------------- */
let uid = 0;
const nid = (p) => p + (++uid);
const mkContact = (type, tag) => ({ id: nid('n'), kind: 'contact', type, tag: tag || '' });
const mkCoil = (tag) => ({ id: nid('n'), kind: 'coil', type: 'OTE', tag: tag || '' });
const mkTimer = (tag, preset, unit) => ({ id: nid('n'), kind: 'timer', type: 'TON', tag: tag || '',
  preset: preset == null ? 1000 : (unit === 's' ? preset * 1000 : preset), unit: unit || 's' });
const mkBranch = (paths) => ({ id: nid('b'), kind: 'branch',
  paths: (paths || [[], []]).map((nodes) => ({ id: nid('p'), nodes })) });
const mkRung = (logic, outputs) => ({ id: nid('r'), logic: logic || [], outputs: outputs || [] });
const emptyProgram = () => ({ rungs: [mkRung([], [])] });
const XIC = (t) => mkContact('XIC', t), XIO = (t) => mkContact('XIO', t);

function serializeProgram(program) {  // plain JSON without internal ids — what an LLM tutor receives
  const sc = (n) => n.kind === 'branch' ? { branch: n.paths.map((p) => p.nodes.map(sc)) }
    : n.kind === 'timer' ? { type: 'TON', tag: n.tag || null, preset_ms: n.preset }
    : { type: n.type, tag: n.tag || null };
  return { rungs: program.rungs.map((r, i) => ({ rung: i + 1, logic: r.logic.map(sc), outputs: r.outputs.map(sc) })) };
}

/* ---------------------------------------------------------------------
   3. SCAN ENGINE
   bits = tag -> value image table (booleans; 'T1.ACC' is a number in ms).
   Inputs are written at scan start; coils/timers write the image when their
   rung is evaluated (later rungs see the new value; earlier contacts see
   last scan's). P = power map used for highlighting.
   --------------------------------------------------------------------- */
function newPhys() { return { START: false, STOP: false, OLTRIP: false }; }
const EXTRA_BITS = {};            // rest values for tags used by registered (lesson) scenarios
function newBits() {
  return Object.assign({ START_PB: false, STOP_PB: true, OL: true, MOTOR: false, HORN: false, RUN_REQ: false,
    'T1.EN': false, 'T1.TT': false, 'T1.DN': false, 'T1.ACC': 0 }, EXTRA_BITS);
}
/* Physical state -> input bits.
   Built-in scenarios (seal/horn) use phys.START / STOP / OLTRIP.
   Registered scenarios with an `io` block use phys[<input tag>] = true while the device is ACTUATED
   (pressed / switched on); the bit is that value for NO wiring and the inverse for NC wiring. */
function applyPhys(phys, bits, scn) {
  scn = scn || SCENARIOS[curId];
  if (scn && scn.io) {
    for (const inp of scn.io.inputs) bits[inp.tag] = inp.wiring === 'NC' ? !phys[inp.tag] : !!phys[inp.tag];
    return;
  }
  bits.START_PB = !!phys.START;     // NO pushbutton: TRUE while held
  bits.STOP_PB = !phys.STOP;        // NC-wired: TRUE at rest, FALSE while pressed
  bits.OL = !phys.OLTRIP;           // NC overload: TRUE when healthy
}
function evalSeries(nodes, pin, bits, P, sid) {
  P.series[sid] = { in: pin, out: pin };
  let p = pin;
  for (const n of nodes) p = evalNode(n, p, bits, P);
  P.series[sid].out = p;
  return p;
}
function evalNode(n, pin, bits, P) {
  let out;
  if (n.kind === 'contact') {
    const v = n.tag ? !!bits[n.tag] : false;
    const closed = !!n.tag && (n.type === 'XIC' ? v : !v);
    out = pin && closed;
    P.nodes[n.id] = { in: pin, out, closed };
  } else {
    let any = false;
    for (const path of n.paths) any = evalSeries(path.nodes, pin, bits, P, path.id) || any;
    out = any;
    P.nodes[n.id] = { in: pin, out };
  }
  return out;
}
function evalTimer(t, en, bits, dt, P) {
  const nm = t.tag;
  if (!nm) { P.nodes[t.id] = { in: en, out: en, acc: 0, pre: t.preset, dn: false, tt: false }; return; }
  let acc = bits[nm + '.ACC'] || 0;
  acc = en ? Math.min(t.preset, acc + dt) : 0;          // TON: accumulates while EN, resets when EN drops
  const dn = en && acc >= t.preset, tt = en && !dn;
  bits[nm + '.ACC'] = acc; bits[nm + '.EN'] = en; bits[nm + '.DN'] = dn; bits[nm + '.TT'] = tt;
  P.nodes[t.id] = { in: en, out: en, acc, pre: t.preset, dn, tt };
}
function scanProgram(program, bits, dt) {
  dt = dt == null ? SCAN_MS : dt;
  const P = { nodes: {}, series: {}, rungs: {} };
  for (const r of program.rungs) {
    const out = evalSeries(r.logic, true, bits, P, r.id + ':logic');
    P.rungs[r.id] = { out };
    for (const c of r.outputs) {
      if (c.kind === 'timer') evalTimer(c, out, bits, dt, P);
      else { if (c.tag) bits[c.tag] = out; P.nodes[c.id] = { in: out, out }; }
    }
  }
  return P;
}
function stepPLC(program, bits, phys, n, scn) {
  let P;
  for (let i = 0; i < n; i++) { applyPhys(phys, bits, scn); P = scanProgram(program, bits, SCAN_MS); }
  return P;
}

/* ---------------------------------------------------------------------
   4. ANALYSIS — static structure facts for rule-based explanations
   --------------------------------------------------------------------- */
function analyze(program) {
  const a = { contacts: [], coils: [], timers: [], branches: [], rungs: [], unassigned: 0, emptyPaths: 0, emptyLogicRungs: 0 };
  program.rungs.forEach((r, ri) => {
    const info = { logic: [], outs: [] };
    const visit = (n, branchId, pathIdx) => {
      const c = { type: n.type, tag: n.tag, branchId, pathIdx, rung: ri };
      a.contacts.push(c); info.logic.push(c);
      if (!n.tag) a.unassigned++;
    };
    if (!r.logic.length && r.outputs.length) a.emptyLogicRungs++;
    for (const n of r.logic) {
      if (n.kind === 'contact') visit(n, null, null);
      else {
        const b = { id: n.id, paths: [] };
        n.paths.forEach((p, pi) => {
          if (!p.nodes.length) a.emptyPaths++;
          p.nodes.forEach((c) => visit(c, n.id, pi));
          b.paths.push(p.nodes.map((c) => ({ type: c.type, tag: c.tag })));
        });
        a.branches.push(b);
      }
    }
    for (const c of r.outputs) {
      if (c.kind === 'timer') a.timers.push({ tag: c.tag, preset: c.preset, rung: ri });
      else a.coils.push({ tag: c.tag, rung: ri });
      info.outs.push({ kind: c.kind, tag: c.tag });
      if (!c.tag) a.unassigned++;
    }
    a.rungs.push(info);
  });
  const of = (tag) => a.contacts.filter((c) => c.tag === tag);
  a.start = of('START_PB'); a.stop = of('STOP_PB'); a.ol = of('OL'); a.seal = of('MOTOR');
  a.usesOL = a.ol.length > 0;
  a.motorCoils = a.coils.filter((c) => c.tag === 'MOTOR').length;
  a.sealBranch = a.branches.some((b) => b.paths.some((p, i) =>
    p.some((c) => c.tag === 'START_PB' && c.type === 'XIC') &&
    b.paths.some((q, j) => j !== i && q.some((c) => c.tag === 'MOTOR' && c.type === 'XIC'))));
  // horn scenario
  const rungsDriving = (tag) => a.rungs.filter((r) => r.outs.some((o) => o.tag === tag));
  a.motorUsesDN = rungsDriving('MOTOR').some((r) => r.logic.some((c) => c.tag === 'T1.DN' && c.type === 'XIC'));
  a.hornUsesTimer = rungsDriving('HORN').some((r) => r.logic.some((c) => /^T1\.(TT|DN)$/.test(c.tag)));
  a.presetMs = a.timers.length ? a.timers[0].preset : null;
  return a;
}

/* ---------------------------------------------------------------------
   5. SCENARIOS
   Check step: S(key,label,set,expects,opts)
     set      = physical changes applied at the start of the step
     expects  = [E(tag,value,key?)]   (value boolean, or number for ACC)
     opts.ms  = how long to run (default 200 ms) · opts.setup = prerequisite (fail => "blocked")
     opts.waitFor = {tag,val,maxMs,minTotal,maxTotal,offset}: run until tag==val, timing it
   --------------------------------------------------------------------- */
const E = (tag, val, key) => ({ tag, val, key });
const S = (key, label, set, expects, opt) => Object.assign({ key, label, set: set || {}, expects: expects || [] }, opt || {});
const code = (t) => '<code>' + t + '</code>';

/* ----- Scenario 1: start/stop with seal-in ----- */
const CHECKS_SEAL = [
  { id: 'idle', title: 'Idle: motor is OFF when nothing is pressed', steps: [
    S('idle', 'Nothing pressed', {}, [E('MOTOR', false)]) ] },
  { id: 'start', title: 'START runs the motor', steps: [
    S('start', 'Press START', { START: true }, [E('MOTOR', true)]) ] },
  { id: 'seal', title: 'Seal-in: motor stays ON after START is released', steps: [
    S('start', 'Press START', { START: true }, [E('MOTOR', true)], { setup: true }),
    S('release', 'Release START', { START: false }, [E('MOTOR', true)]) ] },
  { id: 'stop', title: 'STOP drops the motor — and it stays off', steps: [
    S('start', 'Press START', { START: true }, [E('MOTOR', true)], { setup: true }),
    S('release', 'Release START', { START: false }, [E('MOTOR', true)], { setup: true }),
    S('stop_press', 'Press STOP', { STOP: true }, [E('MOTOR', false)]),
    S('stop_release', 'Release STOP (no START)', { STOP: false }, [E('MOTOR', false)]) ] },
  { id: 'stopwins', title: 'STOP wins: START does nothing while STOP is held', steps: [
    S('hold_stop', 'Hold STOP', { STOP: true }, [E('MOTOR', false)]),
    S('start_with_stop', 'Press START while STOP held', { START: true }, [E('MOTOR', false)]),
    S('release_start', 'Release START (STOP still held)', { START: false }, [E('MOTOR', false)]),
    S('release_stop', 'Release STOP', { STOP: false }, [E('MOTOR', false)]) ] },
  { id: 'ol_trip', optional: true, when: (a) => a.usesOL, title: 'Bonus · Overload trip drops the motor (and no auto-restart)', steps: [
    S('start', 'Press START', { START: true }, [E('MOTOR', true)], { setup: true }),
    S('release', 'Release START', { START: false }, [E('MOTOR', true)], { setup: true }),
    S('trip', 'Overload TRIPS', { OLTRIP: true }, [E('MOTOR', false)]),
    S('reset', 'Overload resets (no START)', { OLTRIP: false }, [E('MOTOR', false)]) ] },
  { id: 'ol_start', optional: true, when: (a) => a.usesOL, title: 'Bonus · START is ignored while overload is tripped', steps: [
    S('trip', 'Overload TRIPS', { OLTRIP: true }, [E('MOTOR', false)]),
    S('start_tripped', 'Press START with overload tripped', { START: true }, [E('MOTOR', false)]),
    S('release', 'Release START', { START: false }, [E('MOTOR', false)]) ] }
];

function diagnoseSeal(id, a, failed) {
  const stopSeries = a.stop.some((c) => c.branchId === null);
  const stopInBranch = a.stop.length > 0 && !stopSeries;
  const sealXIO = a.seal.some((c) => c.type === 'XIO');
  const T = code;
  switch (id) {
    case 'idle': {
      const p = [];
      if (a.emptyPaths) p.push('A parallel branch has an <b>empty path</b>. An empty path is just a wire, so power always flows around your contacts. Put an element on it or delete the branch.');
      if (a.start.some((c) => c.type === 'XIO')) p.push(T('START_PB') + ' is an <b>XIO</b> contact. The START bit is 0 when idle, so XIO passes power. Use <b>XIC</b> so it only passes while the button is held.');
      if (a.emptyLogicRungs) p.push('A rung has an output but <b>no input conditions</b>, so it is always true.');
      if (!p.length) p.push('Something in the rung passes power while nothing is pressed. Watch the green power flow with the PLC running and trace where it gets through.');
      return 'The motor is ON with nothing pressed. ' + p.join(' ');
    }
    case 'start': {
      if (!a.motorCoils) return 'There is no output coil (<b>OTE</b>) assigned to ' + T('MOTOR') + ', so nothing can drive the motor. Add an OTE at the right end of the rung and set its tag to MOTOR.';
      if (!a.start.length) return 'The rung never looks at ' + T('START_PB') + ', so pressing START can\'t do anything. Add an XIC ' + T('START_PB') + ' contact.';
      const p = [];
      if (a.stop.some((c) => c.type === 'XIO')) p.push(T('STOP_PB') + ' is an <b>XIO</b>. STOP is wired NC, so its bit is TRUE at rest and XIO <i>blocks</i> power — the motor can never start. Use <b>XIC</b> for STOP_PB (it passes until someone presses STOP).');
      if (a.start.some((c) => c.type === 'XIO')) p.push(T('START_PB') + ' is an <b>XIO</b>: it opens when START is pressed. Use <b>XIC</b>.');
      if (a.ol.some((c) => c.type === 'XIO')) p.push(T('OL') + ' is an <b>XIO</b>. The NC overload contact is TRUE when healthy, so XIO blocks power. Use <b>XIC</b>.');
      if (a.unassigned) p.push(a.unassigned + ' element(s) have no tag yet — an untagged contact never passes power.');
      if (!p.length) p.push('Power can\'t reach the coil when START is pressed. Press START with the PLC running and follow the green wire: the first contact that stays dark is the culprit. Remember every contact in series must be TRUE.');
      return 'Pressing START does not run the motor. ' + p.join(' ');
    }
    case 'seal': {
      if (!a.sealBranch) {
        if (a.seal.length) return 'Motor drops out when START is released: you have a ' + T('MOTOR') + ' contact, but it is not in a <b>parallel branch around START_PB</b>. The seal-in contact must sit <i>beside</i> START so it can keep the rung true after START opens.';
        return 'Motor drops out when START is released: you\'re missing the <b>seal-in branch</b> around START. Add a parallel branch around ' + T('START_PB') + ' and put an <b>XIC ' + T('MOTOR') + '</b> contact in the lower path. Once the coil is on, that contact feeds the rung by itself.';
      }
      if (sealXIO) return 'Motor drops out when START is released: the seal-in contact is an <b>XIO</b> ' + T('MOTOR') + '. It opens exactly when the motor is on. Use <b>XIC</b>.';
      return 'The seal-in branch exists but is not holding the rung after START is released. Check the contact beside START is <b>XIC ' + T('MOTOR') + '</b> and that nothing else in series opens when START does.';
    }
    case 'stop': {
      const afterRelease = failed && failed.key === 'stop_release';
      if (!a.stop.length) return 'Motor does not stop: ' + T('STOP_PB') + ' is not used in the rung. Add an <b>XIC ' + T('STOP_PB') + '</b> in series.';
      if (stopInBranch) return 'Motor ' + (afterRelease ? 'comes back on after STOP is released' : 'keeps running after STOP is pressed') + ': ' + T('STOP_PB') + ' is inside a parallel branch, so another path (usually the seal-in) keeps feeding the coil. Move STOP_PB out <b>in series with the whole START/seal-in network</b> so it breaks every path.';
      return 'Motor ' + (afterRelease ? 'restarts by itself after STOP is released' : 'does not drop when STOP is pressed') + '. ' + T('STOP_PB') + ' must be an <b>XIC in series</b> with the START/seal-in branch and the coil — when pressed, its bit goes FALSE and kills the rung <i>and</i> the seal-in.';
    }
    case 'stopwins': {
      if (!a.stop.length) return 'STOP isn\'t in the rung at all, so START always wins. Add an <b>XIC ' + T('STOP_PB') + '</b> in series.';
      if (stopInBranch) return 'START can run the motor while STOP is held: ' + T('STOP_PB') + ' is in a parallel branch (or only in series with the seal-in path), making your circuit <b>start-dominant</b>. For safety STOP must be <b>stop-dominant</b>: put STOP_PB in series with the entire START/seal-in network.';
      return 'START got the motor running while STOP was held. STOP must be an <b>XIC in series with everything</b> that can energize the coil, so holding it blocks START.';
    }
    case 'ol_trip': {
      if (a.ol.some((c) => c.branchId !== null)) return 'Overload trip didn\'t drop the motor (or it restarted by itself): ' + T('OL') + ' is inside a parallel branch, so another path bypasses it. Put an <b>XIC ' + T('OL') + '</b> in series with the whole rung.';
      if (a.ol.some((c) => c.type === 'XIO')) return T('OL') + ' is an <b>XIO</b>. The NC overload contact is TRUE when healthy and FALSE when tripped, so you want <b>XIC</b>.';
      return 'The motor didn\'t drop out when the overload tripped (or restarted on its own after reset). ' + T('OL') + ' should be an XIC in series so a trip breaks the rung and the seal-in — a reset must never restart a motor without a fresh START.';
    }
    case 'ol_start': {
      if (a.ol.some((c) => c.branchId !== null)) return 'START still started the motor with the overload tripped: ' + T('OL') + ' is in a parallel branch, so a path bypasses it. Move it in series with the whole rung.';
      return 'START started the motor while the overload was tripped. Put an <b>XIC ' + T('OL') + '</b> in series with the START/seal-in network and the coil.';
    }
  }
  return 'This check failed.';
}

function solutionSeal(withOL) {
  const logic = [XIC('STOP_PB')];
  if (withOL) logic.push(XIC('OL'));
  logic.push(mkBranch([[XIC('START_PB')], [XIC('MOTOR')]]));
  return { rungs: [mkRung(logic, [mkCoil('MOTOR')])] };
}
function brokenSeal() { // no seal-in
  return { rungs: [mkRung([XIC('STOP_PB'), XIC('START_PB')], [mkCoil('MOTOR')])] };
}

/* ----- Scenario 2: conveyor start warning horn (TON) ----- */
const WARN_MS = 3000;
const CHECKS_HORN = [
  { id: 'idle', title: 'Idle: motor and horn are OFF when nothing is pressed', steps: [
    S('idle', 'Nothing pressed', {}, [E('MOTOR', false, 'idle_motor'), E('HORN', false, 'idle_horn')], { ms: 500 }) ] },
  { id: 'warn', title: 'Warning phase: horn sounds, motor waits (even after START is released)', steps: [
    S('press', 'Press START', { START: true }, [E('HORN', true, 'horn_press'), E('MOTOR', false, 'motor_early')]),
    S('release', 'Release START, wait 1 s', { START: false }, [E('HORN', true, 'horn_release'), E('MOTOR', false, 'motor_early')], { ms: 800 }) ] },
  { id: 'delay', title: 'The delay is 3 seconds, then the motor starts', steps: [
    S('press', 'Press START', { START: true }, [], { ms: 200 }),
    S('wait', 'Release START, wait for MOTOR', { START: false }, [], { waitFor: { tag: 'MOTOR', val: true, maxMs: 8000, minTotal: WARN_MS - 500, maxTotal: WARN_MS + 500, offset: 200 } }) ] },
  { id: 'run', title: 'Timer done: motor runs, horn stops', steps: [
    S('press', 'Press START', { START: true }, [], { ms: 200 }),
    S('run', 'Release START, wait 4 s', { START: false }, [E('MOTOR', true, 'motor_on'), E('HORN', false, 'horn_off')], { ms: 4000 }) ] },
  { id: 'stop_run', title: 'STOP while running drops everything and resets the timer', steps: [
    S('press', 'Press START', { START: true }, [], { ms: 200 }),
    S('run', 'Release START, wait 4 s', { START: false }, [E('MOTOR', true, 'run_setup')], { ms: 4000, setup: true }),
    S('stop_press', 'Press STOP', { STOP: true }, [E('MOTOR', false, 'stop_motor'), E('HORN', false, 'stop_horn'), E('T1.ACC', 0, 'timer_reset')], { ms: 400 }),
    S('stop_release', 'Release STOP (no START)', { STOP: false }, [E('MOTOR', false, 'no_restart'), E('HORN', false, 'no_restart')], { ms: 1500 }) ] },
  { id: 'stop_during', title: 'STOP during the warning cancels the start and resets the timer', steps: [
    S('press', 'Press START', { START: true }, [], { ms: 200 }),
    S('warn', 'Release START, wait 1.5 s', { START: false }, [E('HORN', true, 'warn_setup')], { ms: 1500, setup: true }),
    S('stop_press', 'Press STOP mid-warning', { STOP: true }, [E('HORN', false, 'stop_horn'), E('MOTOR', false, 'stop_motor'), E('T1.ACC', 0, 'timer_reset')], { ms: 400 }),
    S('stop_release', 'Release STOP, wait 4 s', { STOP: false }, [E('MOTOR', false, 'no_restart'), E('HORN', false, 'no_restart')], { ms: 4000 }) ] },
  { id: 'stopwins', title: 'STOP wins: START does nothing while STOP is held', steps: [
    S('hold_stop', 'Hold STOP', { STOP: true }, [E('MOTOR', false, 'start_with_stop'), E('HORN', false, 'start_with_stop')]),
    S('start_with_stop', 'Press START while STOP held, wait 4 s', { START: true }, [E('MOTOR', false, 'start_with_stop'), E('HORN', false, 'start_with_stop')], { ms: 4000 }),
    S('release_start', 'Release START (STOP still held)', { START: false }, [E('MOTOR', false, 'start_with_stop'), E('HORN', false, 'start_with_stop')], { ms: 600 }) ] }
];

function diagnoseHorn(id, a, f) {
  const T = code, key = f && f.key;
  const noTon = !a.timers.length;
  const hornNoCoil = !a.coils.some((c) => c.tag === 'HORN');
  const motorNoCoil = !a.coils.some((c) => c.tag === 'MOTOR');
  const stopHint = !a.stop.length ? ' ' + T('STOP_PB') + ' isn\'t used anywhere — add an <b>XIC STOP_PB</b> in series with the rung that latches ' + T('RUN_REQ') + '.'
    : a.stop.some((c) => c.type === 'XIO') ? ' ' + T('STOP_PB') + ' is an <b>XIO</b> — STOP is wired NC, so use <b>XIC</b>.' : '';
  switch (id) {
    case 'idle': {
      const who = key === 'idle_horn' ? 'The horn' : 'The motor';
      const p = [];
      if (a.emptyPaths) p.push('A branch has an <b>empty path</b> — that is a bare wire and power always flows around your contacts.');
      if (a.emptyLogicRungs) p.push('A rung with an output has <b>no input conditions</b>, so it is always true.');
      if (a.contacts.some((c) => c.tag === 'STOP_PB' && c.type === 'XIO')) p.push(T('STOP_PB') + ' is an XIO: STOP is wired NC (TRUE at rest), so XIO is FALSE at rest — check the logic isn\'t working backwards.');
      if (!p.length) p.push('Something in that rung passes power while nothing is pressed. Remember a TON bit like ' + T('T1.DN') + ' is only TRUE after its rung has been true for the full preset.');
      return who + ' is ON with nothing pressed. ' + p.join(' ');
    }
    case 'warn':
      if (key === 'horn_press') {
        if (hornNoCoil) return 'There is no output coil (<b>OTE</b>) for ' + T('HORN') + '. Add a rung that drives HORN.';
        if (noTon) return 'You have no <b>TON</b> timer. Add a rung that enables a TON (T1) when the run request is on; the horn sounds while it is timing.';
        return 'Pressing START should start the warning: the horn must be ON while the timer is timing. Drive HORN from <b>XIC ' + T('T1.TT') + '</b> (timer-timing bit) — and make sure the TON\'s rung is fed by your latched run request, not directly by the momentary START.' + stopHint;
      }
      if (key === 'horn_release') return 'Horn stops as soon as START is released: the run request isn\'t <b>latched</b>. Add a seal-in — an XIC ' + T('RUN_REQ') + ' contact in a branch beside ' + T('START_PB') + ' on the rung that drives RUN_REQ — just like scenario 1. Otherwise the TON loses its enable and resets.';
      return 'Motor starts immediately instead of waiting for the warning: <b>MOTOR isn\'t gated by the timer done bit</b>. ' +
        (a.motorUsesDN ? 'A ' + T('T1.DN') + ' contact exists, but another path still feeds MOTOR directly. ' : 'Drive MOTOR from <b>XIC ' + T('T1.DN') + '</b> — it only goes TRUE once the TON has timed out. ') + 'Don\'t feed MOTOR from START or RUN_REQ directly.';
    case 'delay':
      if (motorNoCoil) return 'There is no output coil (<b>OTE</b>) for ' + T('MOTOR') + '.';
      if (noTon) return 'You need a <b>TON</b> timer: the delay comes from the timer\'s preset. Add a rung that enables T1 and set the preset to 3 s.';
      if (f.kind === 'never') return 'The motor never started after START (waited 8 s). Check three things: the run request latches, the TON\'s rung is true while it is latched, and MOTOR is driven by <b>XIC ' + T('T1.DN') + '</b>. Use the green power flow to see where it stops.' + stopHint;
      return 'The motor started <b>' + (f.measuredMs / 1000).toFixed(1) + ' s</b> after START, but the brief calls for a <b>3 s</b> warning. ' +
        (a.presetMs != null && a.presetMs !== WARN_MS ? 'Your TON preset is ' + (a.presetMs / 1000) + ' s — change it to 3 s (or 3000 ms). ' : '') +
        (f.measuredMs < WARN_MS - 500 && !a.motorUsesDN ? 'The motor also isn\'t waiting on ' + T('T1.DN') + ' — gate MOTOR with <b>XIC ' + T('T1.DN') + '</b>.' : '');
    case 'run':
      if (key === 'horn_off') return 'Horn keeps sounding while the motor runs. The horn should only sound during the warning. Use <b>XIC ' + T('T1.TT') + '</b> (true only while timing), or put an <b>XIO ' + T('T1.DN') + '</b> in series on the horn rung.';
      return 'After the 3 s warning (START already released) the motor should be running. Check that MOTOR is driven by <b>XIC ' + T('T1.DN') + '</b>, that the run request stays latched, and that nothing in series (like STOP_PB) is open at rest — STOP_PB is XIC.' + stopHint;
    case 'stop_run':
    case 'stop_during':
      if (key === 'timer_reset') return 'The timer didn\'t reset when STOP was pressed (ACC stayed above 0). A TON only resets when <b>its own rung goes false</b>. Make STOP break the rung that latches ' + T('RUN_REQ') + ' (XIC ' + T('STOP_PB') + ' in series with START/seal-in), and enable the TON from RUN_REQ — then pressing STOP drops EN and clears ACC and DN.' + stopHint;
      if (key === 'no_restart') return 'After STOP was released the motor/horn came back <b>without a new START</b>. That usually means the timer wasn\'t reset (T1.DN stayed true) or the run request is still latched. STOP must unlatch ' + T('RUN_REQ') + ' <i>and</i> the TON must be enabled only by RUN_REQ.' + stopHint;
      if (key === 'stop_horn') return 'The horn kept sounding after STOP. STOP must unlatch the run request so the TON loses its enable.' + stopHint;
      if (key === 'stop_motor') return 'The motor kept running after STOP. STOP must unlatch the run request (an XIC ' + T('STOP_PB') + ' in series with START/seal-in) so ' + T('T1.DN') + ' drops, which drops MOTOR.' + stopHint;
      return 'STOP didn\'t behave correctly.' + stopHint;
    case 'stopwins':
      return 'START began the warning/motor while STOP was held. STOP must be <b>stop-dominant</b>: <b>XIC ' + T('STOP_PB') + '</b> in series with the rung that latches ' + T('RUN_REQ') + ', not in a parallel branch.' + stopHint;
  }
  return 'This check failed.';
}

function solutionHorn() {
  return { rungs: [
    mkRung([XIC('STOP_PB'), mkBranch([[XIC('START_PB')], [XIC('RUN_REQ')]])], [mkCoil('RUN_REQ')]),
    mkRung([XIC('RUN_REQ')], [mkTimer('T1', 3, 's')]),
    mkRung([XIC('T1.TT')], [mkCoil('HORN')]),
    mkRung([XIC('T1.DN')], [mkCoil('MOTOR')])
  ] };
}
function brokenHorn() { // motor not gated by the timer done bit
  const p = solutionHorn();
  p.rungs[3].logic = [XIC('RUN_REQ')];
  return p;
}

/* ----- registry ----- */
const BRIEF_SEAL = `
<p class="goal"><b>Goal:</b> program one rung so that <b>START</b> runs the motor, the motor <b>keeps running</b> after you let go (seal-in / latch), and <b>STOP</b> always wins.</p>
<table class="iotable">
  <thead><tr><th>Tag</th><th>Field device</th><th>Bit is TRUE when…</th></tr></thead>
  <tbody>
    <tr><td><code>START_PB</code></td><td>Momentary pushbutton, <b>NO</b></td><td>the button is <b>held</b></td></tr>
    <tr class="hl"><td><code>STOP_PB</code></td><td>Momentary pushbutton, wired <b>NC</b></td><td>the button is <b>NOT pressed</b> (rests at 1, drops to 0 when pressed)</td></tr>
    <tr><td><code>OL</code> <em>(bonus)</em></td><td>Overload relay contact, <b>NC</b></td><td>the motor is <b>healthy</b> (0 = tripped)</td></tr>
    <tr><td><code>MOTOR</code></td><td>Motor contactor coil (output)</td><td>the rung energizes the coil</td></tr>
  </tbody>
</table>
<p class="why-nc"><b>Why is STOP wired NC?</b> Fail-safe: if the stop wire breaks or a terminal loosens, the bit drops to 0 — same as pressing STOP — so the motor stops instead of becoming un-stoppable. The catch: in ladder you use <b>XIC</b> (examine-if-closed) for STOP, because it <i>passes power until someone presses it</i>. Using XIO for STOP is the classic beginner mistake.</p>`;
const BRIEF_HORN = `
<p class="goal"><b>Goal:</b> before the conveyor moves, sound a <b>3-second warning horn</b>. <b>START</b> latches a run request → horn sounds while a <b>TON</b> times → when the timer is <b>done</b> the motor runs and the horn stops. <b>STOP</b> drops everything and resets the timer.</p>
<table class="iotable">
  <thead><tr><th>Tag</th><th>What it is</th><th>Bit is TRUE when…</th></tr></thead>
  <tbody>
    <tr><td><code>START_PB</code></td><td>Momentary pushbutton, <b>NO</b></td><td>held</td></tr>
    <tr class="hl"><td><code>STOP_PB</code></td><td>Momentary pushbutton, wired <b>NC</b></td><td><b>NOT pressed</b> (use XIC, as in scenario 1)</td></tr>
    <tr><td><code>RUN_REQ</code></td><td>Internal memory bit (an OTE with no field device)</td><td>you latched a start request</td></tr>
    <tr><td><code>T1</code></td><td><b>TON</b> on-delay timer — set the preset (ms or s)</td><td>see bits below</td></tr>
    <tr><td><code>HORN</code></td><td>Warning horn + beacon (output)</td><td>the rung energizes the coil</td></tr>
    <tr><td><code>MOTOR</code></td><td>Conveyor motor contactor (output)</td><td>the rung energizes the coil</td></tr>
  </tbody>
</table>
<p class="why-nc"><b>TON bits you can use as contacts:</b> <code>T1.EN</code> — the timer's rung is true · <code>T1.TT</code> — timer <i>timing</i> (EN and not yet done) · <code>T1.DN</code> — <i>done</i>, accumulated time ≥ preset. When the TON's rung goes false, <b>ACC resets to 0</b> and DN/TT drop. The live ACC is shown on the timer and in Live I/O.<br><b>Hint:</b> four rungs is typical — latch the run request, run the timer, drive the horn, drive the motor. Timers are <i>outputs</i>: drop the <b>TON</b> into the output slot.</p>`;

const SOL_SEAL_HTML = `<ul class="why-list">
  <li><b>STOP_PB (XIC)</b> in series with everything: it passes until pressed (NC wiring), and killing power here breaks the seal-in too.</li>
  <li><b>START_PB (XIC)</b> in a branch: closes only while held.</li>
  <li><b>MOTOR (XIC)</b> in parallel with START: once the coil is on, this contact feeds the rung — the <i>seal-in</i> — so the motor holds after START opens.</li>
  <li><b>OTE MOTOR</b> drives the contactor. <i>Bonus:</i> add an XIC <b>OL</b> in series for overload protection.</li></ul>`;
const SOL_HORN_HTML = `<ul class="why-list">
  <li><b>Rung 1</b> — latch <code>RUN_REQ</code> with a seal-in; STOP_PB (XIC) in series unlatches it.</li>
  <li><b>Rung 2</b> — <code>RUN_REQ</code> enables the <b>TON</b> (3 s). Drop RUN_REQ and the timer resets.</li>
  <li><b>Rung 3</b> — <code>T1.TT</code> (timing) → HORN: sounds only during the 3 s warning.</li>
  <li><b>Rung 4</b> — <code>T1.DN</code> (done) → MOTOR: runs only after the warning, and drops when STOP resets the timer.</li></ul>`;

const SCENARIOS = {
  seal: {
    id: 'seal', tab: '1 · Seal-in', title: 'Scenario 1 · Start/Stop Motor with Seal-in', hash: 'seal',
    brief: BRIEF_SEAL, palette: ['XIC', 'XIO', 'OTE', 'BRANCH'],
    contactTags: ['START_PB', 'STOP_PB', 'OL', 'MOTOR'], coilTags: ['MOTOR'], timerTags: [],
    checks: CHECKS_SEAL, diagnose: diagnoseSeal, solution: solutionSeal, broken: brokenSeal,
    solTitle: 'Solution: the seal-in start/stop rung', solHTML: SOL_SEAL_HTML,
    solNote: 'Shown in the "latched" state: START released, STOP not pressed, motor running — power flows through the MOTOR contact in the parallel branch.',
    blockedText: (r) => 'Can\'t test this yet — the setup step <b>"' + r.failed.label + '"</b> didn\'t work. Fix START and the seal-in first.',
    skippedText: 'Optional. You haven\'t used <code>OL</code>. Real motor circuits always have overload protection: add an <b>XIC OL</b> in series to earn this bonus.',
    lint: (a) => {
      const l = [];
      if (a.coils.filter((c) => c.tag === 'MOTOR').length > 1) l.push('<code>MOTOR</code> is driven by more than one coil ("double coil"). Only the last one evaluated wins — a classic PLC bug.');
      return l;
    },
    okTail: 'that\'s a correct seal-in start/stop circuit.',
    nextOK: (results) => results.filter((r) => r.optional).every((r) => r.status === 'pass')
      ? 'Gold star: overload protection works too. Next up: <b>Scenario 2 — conveyor start warning horn</b> (your first timer).'
      : 'Bonus: add an XIC <code>OL</code> in series so an overload trip also drops the motor. Then try <b>Scenario 2</b> (TON timer).',
    keys: 'Keys: hold <kbd>S</kbd> = START · hold <kbd>X</kbd> = STOP · <kbd>O</kbd> = toggle overload'
  },
  horn: {
    id: 'horn', tab: '2 · Warning horn (TON)', title: 'Scenario 2 · Conveyor Start Warning Horn (TON)', hash: 'horn',
    brief: BRIEF_HORN, palette: ['XIC', 'XIO', 'OTE', 'TON', 'BRANCH'],
    contactTags: ['START_PB', 'STOP_PB', 'RUN_REQ', 'T1.EN', 'T1.TT', 'T1.DN', 'HORN', 'MOTOR'],
    coilTags: ['RUN_REQ', 'HORN', 'MOTOR'], timerTags: ['T1'],
    checks: CHECKS_HORN, diagnose: diagnoseHorn, solution: solutionHorn, broken: brokenHorn,
    solTitle: 'Solution: warning horn with a TON', solHTML: SOL_HORN_HTML,
    solNote: 'Shown with the motor running (timer done, horn off).',
    blockedText: () => 'Can\'t test this yet — the setup step (start sequence) didn\'t work. Get the START → warning → run checks passing first.',
    skippedText: '',
    lint: (a) => {
      const l = [];
      if (a.timers.some((t) => t.preset === 0)) l.push('A TON has a preset of 0 — it is done instantly and gives no warning time.');
      if (a.coils.filter((c) => c.tag === 'HORN').length > 1) l.push('<code>HORN</code> is driven by more than one coil ("double coil") — the last one evaluated wins.');
      if (a.timers.length > 1) l.push('This scenario uses a single timer, <code>T1</code>. Extra timers with the same name overwrite each other.');
      return l;
    },
    okTail: 'a correct timed start with warning horn.',
    nextOK: () => 'Try breaking it on purpose (load the broken demo) to see how the tutor explains it. Next scenario idea: tank level with pump hysteresis.',
    keys: 'Keys: hold <kbd>S</kbd> = START · hold <kbd>X</kbd> = STOP'
  }
};
const SCENARIO_ORDER = ['seal', 'horn'];   // shown as tabs ("practice scenarios"); lesson-only scenarios are not

/* registerScenario(def): data-driven scenarios, used by lesson build exercises (see curriculum/LESSON_FORMAT.md).
   def = { id, title, brief, palette, contactTags, coilTags, timerTags?, io:{inputs:[…], outputs:[…]},
           checks, hints?|diagnose?, solution(), broken()?, solHTML?, solNote?, okTail?, next?, lesson? } */
function registerScenario(def) {
  if (!def || !def.id || !def.io || !Array.isArray(def.checks)) throw new Error('registerScenario: needs id, io and checks');
  const io = { inputs: def.io.inputs || [], outputs: def.io.outputs || [] };
  io.inputs.forEach((i) => { EXTRA_BITS[i.tag] = i.wiring === 'NC'; });
  io.outputs.forEach((o) => { if (!(o.tag in EXTRA_BITS)) EXTRA_BITS[o.tag] = false; });
  const hints = def.hints || {};
  const keys = io.inputs.filter((i) => i.key).map((i) => (i.device === 'switch' ? 'press ' : 'hold ') + '<kbd>' + i.key.toUpperCase() + '</kbd> = ' + i.label);
  const scn = Object.assign({
    tab: def.title, hash: def.id, palette: ['XIC', 'XIO', 'OTE'], timerTags: [],
    contactTags: io.inputs.map((i) => i.tag), coilTags: io.outputs.map((o) => o.tag),
    diagnose: (id, a, failed) => { const hnt = hints[id]; const t = typeof hnt === 'function' ? hnt(a, failed) : hnt; return t || 'This check failed. ' + (failed && failed.saw ? failed.saw : ''); },
    broken: def.solution, solTitle: 'Solution', solHTML: '', solNote: '',
    blockedText: (r) => 'Can\'t test this yet — the setup step <b>"' + r.failed.label + '"</b> didn\'t work. Fix the earlier checks first.',
    skippedText: 'Optional.',
    lint: (a) => {
      const l = [], seen = {};
      a.coils.forEach((c) => { if (c.tag) seen[c.tag] = (seen[c.tag] || 0) + 1; });
      Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil"). Only the last one evaluated wins.'); });
      return l;
    },
    okTail: 'nice work.', nextOK: () => def.next || 'Head back to the lesson list for the next lesson.',
    keys: keys.length ? 'Keys: ' + keys.join(' · ') : ''
  }, def, { io });
  SCENARIOS[def.id] = scn;
  if (!(def.id in programs)) programs[def.id] = null;
  return scn;
}

/* ---------------------------------------------------------------------
   6. GRADER + TUTOR
   --------------------------------------------------------------------- */
const valText = (tag, v) => typeof v === 'boolean' ? tag + ' ' + (v ? 'ON' : 'OFF') : tag + ' = ' + v;

function runChecks(program, scId) {
  const scn = SCENARIOS[scId || curId];
  const a = analyze(program);
  return scn.checks.map((def) => {
    const res = { id: def.id, title: def.title, optional: !!def.optional, status: 'pass', frames: [], failed: null };
    if (def.when && !def.when(a)) { res.status = 'skipped'; return res; }
    const bits = newBits(), phys = newPhys();
    const frame = (st, label, ok, expectText, extra) => res.frames.push(Object.assign({
      check: def.id, title: def.title, label, phys: { ...phys }, bits: { ...bits }, expectText, ok, setup: !!st.setup, ghost: false }, extra));
    for (const st of def.steps) {
      Object.assign(phys, st.set);
      let failedEx = null, kind = null, measured = null, label = st.label;
      if (st.waitFor) {
        const w = st.waitFor; let elapsed = w.offset || 0, hit = false, budget = 0;
        while (budget < w.maxMs) {
          stepPLC(program, bits, phys, 1, scn); elapsed += SCAN_MS; budget += SCAN_MS;
          if (bits[w.tag] === w.val) { hit = true; break; }
          if (budget % 500 === 0) frame(st, st.label + ' (' + (elapsed / 1000).toFixed(1) + ' s)', true, '', { ghost: true });
        }
        measured = elapsed;
        const ok = hit && elapsed >= w.minTotal && elapsed <= w.maxTotal;
        label = st.label + (hit ? ' → ' + w.tag + ' ON after ' + (elapsed / 1000).toFixed(1) + ' s' : ' → ' + w.tag + ' never came on');
        const need = 'expected ' + w.tag + ' ON between ' + (w.minTotal / 1000).toFixed(1) + ' and ' + (w.maxTotal / 1000).toFixed(1) + ' s after START';
        frame(st, label, ok, '(' + need.replace('expected ', 'expect ') + ')');
        if (!ok) { kind = hit ? 'range' : 'never'; failedEx = { key: st.key, tag: w.tag, val: true, saw: 'At "' + st.label + '": ' + need + (hit ? '; it came on after ' + (elapsed / 1000).toFixed(1) + ' s.' : '; it never came on within ' + (w.maxMs / 1000) + ' s.') }; }
      } else {
        const total = st.ms != null ? st.ms : SETTLE_SCANS * SCAN_MS, scans = Math.max(1, Math.ceil(total / SCAN_MS));
        for (let i = 0; i < scans; i++) {
          stepPLC(program, bits, phys, 1, scn);
          if (scans >= 20 && i < scans - 1 && (i + 1) % 10 === 0) frame(st, st.label + ' (' + (((i + 1) * SCAN_MS) / 1000).toFixed(1) + ' s)', true, '', { ghost: true });
        }
        const bad = st.expects.filter((e) => typeof e.val === 'boolean' ? !!bits[e.tag] !== e.val : bits[e.tag] !== e.val);
        const text = st.expects.length ? '(expect ' + st.expects.map((e) => valText(e.tag, e.val)).join(', ') + ')' : '';
        frame(st, label, bad.length === 0, text);
        if (bad.length) {
          const e = bad[0], got = bits[e.tag];
          failedEx = { key: e.key || st.key, tag: e.tag, val: e.val,
            saw: 'At "' + st.label + '": expected ' + valText(e.tag, e.val) + ', got ' + (typeof e.val === 'boolean' ? (got ? 'ON' : 'OFF') : e.tag + ' = ' + Math.round(got) + ' ms') + '.' };
        }
      }
      if (failedEx) {
        res.status = st.setup ? 'blocked' : 'fail';
        res.failed = { key: failedEx.key, label: st.label, tag: failedEx.tag, expected: failedEx.val, actual: bits[failedEx.tag],
          setup: !!st.setup, kind, measuredMs: measured, saw: failedEx.saw };
        break;
      }
    }
    return res;
  });
}

/* getTutorFeedback(payload) is THE plug-in point:
     payload = { scenario, program:<rung JSON>, results:[...], analysis }
     returns Promise<{ source, headline, ok, items:[{checkId,status,text}], lint:[], next }>
   Default = ruleBasedFeedback (sync, offline). LLM is optional (see CONFIG). */
function ruleBasedFeedback(payload) {
  const { results, analysis: a } = payload;
  const scn = SCENARIOS[payload.scenario];
  const required = results.filter((r) => !r.optional);
  const passed = required.filter((r) => r.status === 'pass').length;
  const items = results.map((r) => {
    let text = '';
    if (r.status === 'fail') text = scn.diagnose(r.id, a, r.failed);
    else if (r.status === 'blocked') text = scn.blockedText(r);
    else if (r.status === 'skipped') text = scn.skippedText;
    return { checkId: r.id, status: r.status, text };
  });
  const lint = scn.lint(a).slice();
  if (a.unassigned) lint.unshift(a.unassigned + ' element(s) have no tag yet — pick one from the dropdown above each element.');
  if (a.emptyPaths) lint.push('A branch has an empty path — that\'s a bare wire that bypasses its contacts.');
  const ok = passed === required.length;
  const firstBad = results.find((r) => r.status === 'fail') || results.find((r) => r.status === 'blocked');
  let headline, next;
  if (ok) {
    headline = 'All ' + required.length + ' checks passed — ' + scn.okTail;
    next = scn.nextOK(results);
  } else {
    headline = (required.length - passed) + ' of ' + required.length + ' checks need work.';
    const hint = firstBad && items.find((i) => i.checkId === firstBad.id);
    next = firstBad ? 'Start with: <b>' + firstBad.title + '</b>.' : '';
    if (firstBad && firstBad.status === 'fail' && hint) next += ' ' + hint.text;
  }
  return { source: 'rules', ok, passed, required: required.length, headline, items, lint, next };
}

async function llmFeedback(payload, fallback) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LLM_CONFIG.timeoutMs);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (LLM_CONFIG.apiKey) headers['Authorization'] = 'Bearer ' + LLM_CONFIG.apiKey; // placeholder; prefer a server-side key
    const res = await fetch(LLM_CONFIG.endpoint, { method: 'POST', headers, signal: ctl.signal,
      body: JSON.stringify({ model: LLM_CONFIG.model, system: TUTOR_SYSTEM_PROMPT, payload }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    return { ...fallback, source: 'llm', headline: j.headline || fallback.headline,
      items: Array.isArray(j.items) ? j.items.map((i) => ({ checkId: i.checkId, status: (fallback.items.find((f) => f.checkId === i.checkId) || {}).status, text: i.text })) : fallback.items,
      next: j.next || fallback.next };
  } catch (e) {
    console.warn('LLM tutor unavailable, using rule-based feedback:', e.message);
    return fallback;
  } finally { clearTimeout(t); }
}

async function getTutorFeedback(payload) {
  const rules = ruleBasedFeedback(payload);
  if (LLM_CONFIG.enabled && LLM_CONFIG.endpoint) {
    const { analysis, ...slim } = payload; // LLM gets rung JSON + results only
    slim.results = slim.results.map((r) => ({ id: r.id, title: r.title, status: r.status, failed: r.failed }));
    return llmFeedback(slim, rules);
  }
  return rules;
}

function gradeSync(program, scId) {
  const id = scId || curId;
  const results = runChecks(program, id);
  const analysis = analyze(program);
  const payload = { scenario: id, program: serializeProgram(program), results, analysis };
  return { results, feedback: ruleBasedFeedback(payload), payload };
}

/* ---------------------------------------------------------------------
   7. UI
   --------------------------------------------------------------------- */
const $ = (q, r) => (r || document).querySelector(q);
const $$ = (q, r) => Array.from((r || document).querySelectorAll(q));
const SVGNS = 'http://www.w3.org/2000/svg';
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  kids.forEach((c) => e.append(c));
  return e;
}
function symbolSVG(kind, type) {
  const svg = s('svg', { viewBox: '0 0 84 40', class: 'sym' });
  if (kind === 'contact') {
    svg.append(s('line', { x1: 0, y1: 20, x2: 30, y2: 20, class: 'wl' }), s('line', { x1: 54, y1: 20, x2: 84, y2: 20, class: 'wr' }),
      s('line', { x1: 30, y1: 6, x2: 30, y2: 34, class: 'bar' }), s('line', { x1: 54, y1: 6, x2: 54, y2: 34, class: 'bar' }));
    if (type === 'XIO') svg.append(s('line', { x1: 26, y1: 33, x2: 58, y2: 7, class: 'slash' }));
  } else if (kind === 'coil') {
    svg.append(s('circle', { cx: 42, cy: 20, r: 13, class: 'lamp-c' }),
      s('line', { x1: 0, y1: 20, x2: 31, y2: 20, class: 'wl' }), s('line', { x1: 53, y1: 20, x2: 84, y2: 20, class: 'wr' }),
      s('path', { d: 'M 35 6 Q 22 20 35 34', class: 'bar' }), s('path', { d: 'M 49 6 Q 62 20 49 34', class: 'bar' }));
  } else if (kind === 'timer') {
    const t = s('text', { x: 42, y: 25, 'text-anchor': 'middle', fill: '#cfe6ff', 'font-size': 13, 'font-weight': 700, 'font-family': 'ui-monospace,monospace', stroke: 'none' });
    t.textContent = 'TON';
    svg.append(s('line', { x1: 0, y1: 20, x2: 14, y2: 20, class: 'wl' }), s('line', { x1: 70, y1: 20, x2: 84, y2: 20, class: 'wr' }),
      s('rect', { x: 14, y: 4, width: 56, height: 32, rx: 5, class: 'bar' }), t);
  } else { // branch icon
    svg.append(s('line', { x1: 10, y1: 8, x2: 74, y2: 8, class: 'bar' }), s('line', { x1: 10, y1: 32, x2: 74, y2: 32, class: 'bar' }),
      s('line', { x1: 10, y1: 8, x2: 10, y2: 32, class: 'bar' }), s('line', { x1: 74, y1: 8, x2: 74, y2: 32, class: 'bar' }),
      s('line', { x1: 0, y1: 20, x2: 10, y2: 20, class: 'bar' }), s('line', { x1: 74, y1: 20, x2: 84, y2: 20, class: 'bar' }));
  }
  return svg;
}

/* ---- hooks for the learning flow (learn.js / quiz.js / tips.js / flow.js) ---- */
const CORE = { hooks: {} };
const tipHook = (t) => { try { CORE.hooks.tip && CORE.hooks.tip(t); } catch (e) { console.warn('tip hook', e); } };

/* ---- app state ---- */
let curId = 'seal';
const programs = { seal: null, horn: null };
let program = null;
let armedTool = null;
let running = false, scanTimer = null, scanCount = 0, lastScanTs = 0;
let live = { phys: newPhys(), bits: newBits() };
let lastP = null;
let replayToken = 0, replaying = false;
let mainCtx = null;
let lastGrade = null;
const sc = () => SCENARIOS[curId];
const fmtS = (ms) => (ms / 1000).toFixed(1);

/* ---- toast ---- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---- editor operations ---- */
function setArmed(tool) {
  armedTool = tool;
  if (tool) document.body.dataset.armed = tool; else delete document.body.dataset.armed;
  $$('.chip').forEach((c) => c.classList.toggle('armed', c.dataset.tool === tool));
  $('#armHint').innerHTML = tool
    ? 'Placing <b>' + tool + '</b> — click a glowing <b>+</b> slot (Esc to cancel).'
    : 'Pick a part, then click a <b>+</b> slot on the rung — or drag it there.';
}
function insertInto(list, idx, area, tool) {
  let trig = 'place_contact';
  if (area === 'out') {
    if (tool === 'OTE') { list.splice(idx, 0, mkCoil(sc().coilTags.length === 1 ? sc().coilTags[0] : '')); trig = 'place_coil'; }
    else if (tool === 'TON') { list.splice(idx, 0, mkTimer(sc().timerTags[0] || 'T1', 1000, 'ms')); trig = 'ton'; }
    else return toast('Only output instructions (OTE' + (sc().palette.includes('TON') ? ', TON' : '') + ') go in the output area at the right end of the rung.');
  } else {
    if (tool === 'OTE') return toast('Output coils go at the right end of the rung, in the output slot.');
    if (tool === 'TON') return toast('Timers are outputs: drop the TON in the output slot at the right end of the rung.');
    if (tool === 'BRANCH') {
      if (area === 'path') return toast('Nested branches aren\'t supported in this prototype — keep it flat.');
      list.splice(idx, 0, mkBranch()); trig = 'branch';
    } else list.splice(idx, 0, mkContact(tool, ''));
  }
  setArmed(null);
  onProgramChange();
  tipHook(trig);
}
function onProgramChange() { renderEditor(); if (lastGrade) markStale(); }

/* ---- rung renderer (shared by main editor and read-only solution modal) ---- */
function renderRungs(container, prog, ctx) {
  container.replaceChildren();
  ctx.refs = { nodes: {}, series: {}, rungs: {} };
  prog.rungs.forEach((r, i) => container.append(renderRung(r, i, prog, ctx)));
}
function bindDrop(el, place) {
  el.addEventListener('click', () => armedTool ? place(armedTool) : toast('Pick a part from the palette first, then click a + slot.'));
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('over'); const t = e.dataTransfer.getData('text/plain'); if (t) place(t); });
}
function slotEl(list, idx, area, ctx) {
  const el = h('div', { class: 'slot' + (ctx.readonly ? ' readonly' : '') });
  if (!ctx.readonly) {
    el.append(h('button', { class: 'plus', type: 'button', title: 'Place here', 'aria-label': 'Insert slot' }, '+'));
    bindDrop(el, (tool) => insertInto(list, idx, area, tool));
  }
  return el;
}
function renderSeries(nodes, sid, area, ctx) {
  const el = h('div', { class: 'series ' + (area === 'logic' ? 'logic' : 'path') });
  const slots = [];
  const mk = (i) => { const sl = slotEl(nodes, i, area, ctx); slots.push(sl); el.append(sl); };
  nodes.forEach((n, i) => { mk(i); el.append(renderNode(n, nodes, i, ctx)); });
  mk(nodes.length);
  const fill = h('div', { class: 'fill' });
  el.append(fill);
  ctx.refs.series[sid] = { nodes, slots, fill };
  return el;
}
function tagSelect(n, options, ctx) {
  if (ctx.readonly) return h('div', { class: 'taglabel' }, n.tag || '?');
  return h('select', { class: 'tag' + (n.tag ? '' : ' unset'), 'aria-label': 'Tag', onchange: (e) => { n.tag = e.target.value; onProgramChange(); if (n.tag) tipHook(n.tag === 'STOP_PB' ? 'tag_stop' : (n.kind === 'contact' && (n.tag === 'MOTOR' || n.tag === 'RUN_REQ')) ? 'tag_seal' : 'tag'); } },
    h('option', { value: '' }, '— tag —'), options.map((t) => h('option', { value: t, selected: n.tag === t }, t)));
}
function renderNode(n, list, idx, ctx) {
  const del = () => { list.splice(idx, 1); onProgramChange(); };
  if (n.kind === 'contact') {
    const svg = symbolSVG('contact', n.type);
    const el = h('div', { class: 'cell contact', 'data-id': n.id }, tagSelect(n, sc().contactTags, ctx), svg,
      h('div', { class: 'instr' }, n.type));
    if (!ctx.readonly) {
      svg.addEventListener('click', () => { n.type = n.type === 'XIC' ? 'XIO' : 'XIC'; onProgramChange(); });
      svg.append(s('title', {}, 'Click to flip XIC ⇄ XIO'));
      el.append(h('button', { class: 'del', type: 'button', title: 'Remove', onclick: del }, '×'));
    }
    ctx.refs.nodes[n.id] = { el };
    return el;
  }
  const rl = h('div', { class: 'brail l' }), rr = h('div', { class: 'brail r' });
  const paths = h('div', { class: 'bpaths' }, n.paths.map((p) => renderSeries(p.nodes, p.id, 'path', ctx)));
  const el = h('div', { class: 'branch', 'data-id': n.id }, rl, paths, rr);
  if (!ctx.readonly) el.append(h('div', { class: 'bctl' },
    h('button', { type: 'button', onclick: () => { n.paths.push({ id: nid('p'), nodes: [] }); onProgramChange(); } }, '+ path'),
    h('button', { type: 'button', onclick: del }, '✕ branch')));
  ctx.refs.nodes[n.id] = { el, rl, rr };
  return el;
}
function renderOutput(c, list, idx, ctx) {
  const del = () => { list.splice(idx, 1); onProgramChange(); };
  if (c.kind === 'timer') {
    const svg = s('svg', { viewBox: '0 0 104 40', class: 'sym' });
    const ttl = s('text', { x: 52, y: 17, class: 'ttl' }); ttl.textContent = 'TON';
    const acc = s('text', { x: 52, y: 32, class: 'tacc-t' }); acc.textContent = 'ACC 0.0s';
    svg.append(s('line', { x1: 0, y1: 20, x2: 16, y2: 20, class: 'wl' }), s('line', { x1: 88, y1: 20, x2: 104, y2: 20, class: 'wr' }),
      s('rect', { x: 16, y: 3, width: 72, height: 34, rx: 6, class: 'tbox' }), ttl, acc);
    const el = h('div', { class: 'cell timer', 'data-id': c.id }, tagSelect(c, sc().timerTags, ctx), svg);
    if (ctx.readonly) el.append(h('div', { class: 'instr' }, 'PRE ' + (c.unit === 'ms' ? c.preset + ' ms' : (c.preset / 1000) + ' s')));
    else {
      const val = c.unit === 'ms' ? c.preset : c.preset / 1000;
      const num = h('input', { type: 'number', min: '0', step: 'any', value: String(val), 'aria-label': 'Timer preset', title: 'Preset' });
      const unit = h('select', { 'aria-label': 'Preset unit' }, h('option', { value: 'ms', selected: c.unit === 'ms' }, 'ms'), h('option', { value: 's', selected: c.unit === 's' }, 's'));
      const commit = () => { const v = Math.max(0, parseFloat(num.value) || 0); c.preset = Math.round(unit.value === 's' ? v * 1000 : v); c.unit = unit.value; onProgramChange(); };
      num.addEventListener('change', commit); unit.addEventListener('change', commit);
      el.append(h('div', { class: 'presetrow' }, h('span', {}, 'PRE'), num, unit), h('button', { class: 'del', type: 'button', title: 'Remove', onclick: del }, '×'));
    }
    ctx.refs.nodes[c.id] = { el, accEl: acc };
    return el;
  }
  const svg = symbolSVG('coil');
  const el = h('div', { class: 'cell coil', 'data-id': c.id }, tagSelect(c, sc().coilTags, ctx), svg, h('div', { class: 'instr' }, 'OTE'));
  if (!ctx.readonly) el.append(h('button', { class: 'del', type: 'button', title: 'Remove', onclick: del }, '×'));
  ctx.refs.nodes[c.id] = { el };
  return el;
}
function renderRung(r, i, prog, ctx) {
  const rl = h('div', { class: 'rail l' }), rr = h('div', { class: 'rail r' });
  const logic = renderSeries(r.logic, r.id + ':logic', 'logic', ctx);
  const outs = h('div', { class: 'outs' });
  const orail = h('div', { class: 'orail' });
  outs.append(orail);
  r.outputs.forEach((c, k) => outs.append(h('div', { class: 'orow' }, renderOutput(c, r.outputs, k, ctx))));
  orail.style.height = Math.max(0, r.outputs.length - 1) * 76 + 'px';
  const pillText = sc().palette.includes('TON') ? '+ output (OTE / TON)' : '+ output (OTE)';
  if (!r.outputs.length) {
    const o = h('div', { class: 'outslot' }, ctx.readonly ? null : h('span', { class: 'pill' }, pillText));
    if (!ctx.readonly) bindDrop(o, (tool) => insertInto(r.outputs, 0, 'out', tool));
    outs.append(o);
  } else if (!ctx.readonly) {
    const o = h('div', { class: 'outadd' }, h('span', { class: 'pill' }, '+ output'));
    bindDrop(o, (tool) => insertInto(r.outputs, r.outputs.length, 'out', tool));
    outs.append(o);
  }
  const head = h('div', { class: 'rung-head' }, 'RUNG ' + (i + 1));
  if (!ctx.readonly && prog.rungs.length > 1) head.append(h('button', { type: 'button', onclick: () => { prog.rungs.splice(i, 1); onProgramChange(); } }, '✕ delete'));
  const body = h('div', { class: 'rung-body' }, rl, logic, outs, rr);
  ctx.refs.rungs[r.id] = { rl, outs, orail, slotOut: outs.querySelector('.outslot') };
  return h('div', { class: 'rung' }, head, body);
}

/* ---- power highlighting (attribute updates only; no re-render) ---- */
const v01 = (x) => (x ? '1' : '0');
/* Idempotent writers: this runs every 50 ms, and rewriting an unchanged value is still a DOM mutation (see widgets.js setData). */
function sd(el, k, v) { if (el.dataset[k] !== v) el.dataset[k] = v; }
function applyPower(ctx, P) {
  const R = ctx.refs; if (!R) return;
  for (const id in R.nodes) {
    const ref = R.nodes[id], p = P && P.nodes[id];
    if (ref.rl) { sd(ref.rl, 'p', v01(p && p.in)); sd(ref.rr, 'p', v01(p && p.out)); continue; }
    sd(ref.el, 'in', v01(p && p.in)); sd(ref.el, 'out', v01(p && p.out)); sd(ref.el, 'closed', v01(p && p.closed));
    if (ref.accEl) {
      sd(ref.el, 'dn', v01(p && p.dn)); sd(ref.el, 'tt', v01(p && p.tt));
      { const t = 'ACC ' + fmtS(p ? p.acc || 0 : 0) + 's'; if (ref.accEl.textContent !== t) ref.accEl.textContent = t; }
    }
  }
  for (const sid in R.series) {
    const sr = R.series[sid], p = P && P.series[sid];
    sr.slots.forEach((sl, k) => {
      let pw = 0;
      if (p) pw = k === 0 ? p.in : (P.nodes[sr.nodes[k - 1].id] || {}).out;
      sd(sl, 'p', v01(pw));
    });
    sd(sr.fill, 'p', v01(p && p.out));
  }
  for (const rid in R.rungs) {
    const ref = R.rungs[rid], p = P && P.rungs[rid];
    sd(ref.rl, 'p', v01(P));
    sd(ref.orail, 'p', v01(p && p.out));
    if (ref.slotOut) sd(ref.slotOut, 'p', v01(p && p.out));
  }
}
function renderEditor() {
  renderRungs($('#rungs'), program, mainCtx);
  applyPower(mainCtx, running && !replaying ? lastP : null);
  updateTimerRow(live.bits);
}

/* ---- I/O panel + plant ---- */
function firstTimer() { for (const r of program.rungs) for (const o of r.outputs) if (o.kind === 'timer') return o; return null; }
function updateTimerRow(bits) {
  const t = firstTimer(), pre = t ? t.preset : null, acc = bits['T1.ACC'] || 0;
  $('#tmrLabel').textContent = t ? 'TON · preset ' + fmtS(pre) + ' s' : 'TON · not placed yet';
  $('#tmrAcc').textContent = fmtS(acc) + ' / ' + (pre == null ? '—' : fmtS(pre)) + ' s';
  $('#tmrFill').style.width = pre ? Math.min(100, (acc / pre) * 100) + '%' : '0%';
  $('.tmr').classList.toggle('dn', !!bits['T1.DN']);
  $$('.tflags em').forEach((em) => em.classList.toggle('on', !!bits['T1.' + em.dataset.f]));
}
function updateIO(bits, phys) {
  $$('[data-bit]').forEach((el) => { const v = bits[el.dataset.bit]; el.dataset.v = v01(v); el.querySelector('b').textContent = v ? '1' : '0'; });
  if (sc().io) return updateDynIO(bits, phys);
  $('#startBtn').classList.toggle('pressed', !!phys.START);
  $('#stopBtn').classList.toggle('pressed', !!phys.STOP);
  $('#olToggle').checked = !!phys.OLTRIP;
  $('#olText').textContent = phys.OLTRIP ? 'TRIPPED' : 'Healthy';
  const on = !!bits.MOTOR, horn = curId === 'horn' && !!bits.HORN;
  $('#motorLed').classList.toggle('on', on); $('#motorLed').textContent = on ? 'ON' : 'OFF';
  $('#hornLed').classList.toggle('on', horn); $('#hornLed').textContent = horn ? 'SOUNDING' : 'OFF';
  const pl = $('#plant');
  pl.classList.toggle('running', on); pl.classList.toggle('horn-on', horn);
  $('#plantStatus').textContent = on ? 'MOTOR RUNNING' : horn ? '⚠ HORN SOUNDING' : (curId === 'seal' && phys.OLTRIP ? 'OVERLOAD TRIPPED' : 'MOTOR STOPPED');
  $('#lampGreen').classList.toggle('lit', on);
  $('#lampRed').classList.toggle('lit', !on);
  $('#lampAmber').classList.toggle('lit', curId === 'horn' ? horn : !!phys.OLTRIP);
  updateTimerRow(bits);
}

/* ---- dynamic I/O panel + panel-style plant for registered scenarios ---- */
const OUT_WORD = { lamp: ['ON', 'OFF'], motor: ['RUNNING', 'STOPPED'], horn: ['SOUNDING', 'OFF'] };
function plantDevice(o) {
  const show = o.show || 'lamp';
  if (show === 'motor') return h('div', { class: 'pdev motor', 'data-out': o.tag }, h('div', { class: 'pmotor' }, h('i'), h('i'), h('i')), h('b', {}, o.label || o.tag), h('span', { class: 'pst' }, 'STOPPED'));
  if (show === 'horn') return h('div', { class: 'pdev horn', 'data-out': o.tag }, h('div', { class: 'phorn' }, '📢'), h('b', {}, o.label || o.tag), h('span', { class: 'pst' }, 'OFF'));
  return h('div', { class: 'pdev lamp c-' + (o.color || 'green'), 'data-out': o.tag }, h('div', { class: 'plamp' }), h('b', {}, o.label || o.tag), h('span', { class: 'pst' }, 'OFF'));
}
function plantInput(i) {
  const cls = i.device === 'switch' ? 'pin sw' : 'pin pbtn c-' + (i.color || (/STOP/i.test(i.tag + ' ' + (i.label || '')) ? 'red' : 'green'));
  return h('div', { class: cls, 'data-in': i.tag }, h('div', { class: 'pcap' }), h('b', {}, i.label || i.tag), h('span', { class: 'pst' }, i.device === 'switch' ? 'OFF' : 'not pressed'));
}
function renderDynIO() {
  const S_ = sc(), io = S_.io, box = $('#ioDyn'), pl = $('#plantDyn');
  box.replaceChildren(); pl.replaceChildren();
  $('#plant').classList.toggle('dyn-mode', !!io);
  if (!io) return;
  io.inputs.forEach((i) => {
    let ctl;
    if (i.device === 'switch') {
      const cb = h('input', { type: 'checkbox', 'data-tag': i.tag, 'aria-label': i.label + ' switch' });
      cb.addEventListener('change', () => { if (replaying) return; live.phys[i.tag] = cb.checked; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); });
      ctl = h('label', { class: 'switch dyn' }, cb, h('span', { class: 'track' }, h('span', { class: 'knob' })), h('em', {}, 'OFF'));
    } else {
      ctl = h('button', { type: 'button', class: 'pb ' + ((i.color || (/STOP/i.test(i.tag + ' ' + (i.label || '')) ? 'red' : 'green')) === 'red' ? 'stop' : 'start'), 'data-tag': i.tag, 'aria-label': i.label + ' pushbutton, hold to press' }, i.label, h('small', {}, 'hold'));
      holdButton(ctl, i.tag);
    }
    box.append(h('div', { class: 'io-row dyn' }, h('div', { class: 'io-label' }, h('code', {}, i.tag), h('span', {}, i.desc || ((i.device === 'switch' ? 'switch' : 'pushbutton') + ' · ' + (i.wiring || 'NO')))),
      ctl, h('div', { class: 'bit', 'data-bit': i.tag }, h('i'), h('b', {}, '0'))));
    pl.append(plantInput(i));
  });
  io.outputs.forEach((o) => {
    box.append(h('div', { class: 'io-row out dyn' }, h('div', { class: 'io-label' }, h('code', {}, o.tag), h('span', {}, o.desc || 'output')),
      h('div', { class: 'motor-led', 'data-led': o.tag }, 'OFF'), h('div', { class: 'bit', 'data-bit': o.tag }, h('i'), h('b', {}, '0'))));
    pl.append(plantDevice(o));
  });
}
function updateDynIO(bits, phys) {
  const io = sc().io; const on = [];
  io.inputs.forEach((i) => {
    const act = !!phys[i.tag];
    $$('[data-tag="' + i.tag + '"]').forEach((el) => { if (el.tagName === 'INPUT') { el.checked = act; const em = el.parentNode.querySelector('em'); if (em) em.textContent = act ? 'ON' : 'OFF'; } else el.classList.toggle('pressed', act); });
    const pin = $('#plantDyn [data-in="' + i.tag + '"]');
    if (pin) { pin.classList.toggle('act', act); pin.querySelector('.pst').textContent = i.device === 'switch' ? (act ? 'ON' : 'OFF') : (act ? 'PRESSED' : 'not pressed'); }
  });
  io.outputs.forEach((o) => {
    const v = !!bits[o.tag], w = OUT_WORD[o.show || 'lamp'] || OUT_WORD.lamp;
    const led = $('[data-led="' + o.tag + '"]'); if (led) { led.classList.toggle('on', v); led.textContent = v ? 'ON' : 'OFF'; }
    const d = $('#plantDyn [data-out="' + o.tag + '"]'); if (d) { d.classList.toggle('on', v); d.querySelector('.pst').textContent = v ? w[0] : w[1]; }
    if (v) on.push((o.label || o.tag) + ' ' + w[0]);
  });
  $('#plant').classList.remove('running', 'horn-on');
  $('#plantStatus').textContent = sc().status ? sc().status(bits, phys) : (on.length ? on.join(' · ') : 'ALL OUTPUTS OFF');
  $('#plantStatus').classList.toggle('on', on.length > 0);
}

/* ---- scan loop ---- */
function scanOnce() {
  if (replaying) return;
  const now = performance.now();
  const dt = lastScanTs ? Math.min(250, now - lastScanTs) : SCAN_MS;   // timers use real elapsed time
  lastScanTs = now;
  applyPhys(live.phys, live.bits);
  lastP = scanProgram(program, live.bits, dt);
  scanCount++;
  applyPower(mainCtx, lastP);
  updateIO(live.bits, live.phys);
  $('#scanInfo').textContent = 'Scan #' + scanCount + ' · ' + SCAN_MS + ' ms';
}
function setRunning(on) {
  running = on; lastScanTs = 0;
  clearInterval(scanTimer);
  const btn = $('#runBtn');
  btn.textContent = on ? '■ STOP' : '▶ RUN'; btn.classList.toggle('on', on);
  const m = $('#modeBadge'); m.textContent = on ? 'PLC RUN' : 'PLC STOP'; m.className = 'mode ' + (on ? 'run' : 'stop');
  if (on) { scanTimer = setInterval(scanOnce, SCAN_MS); scanOnce(); }
  else {
    live.bits = newBits(); lastP = null; applyPhys(live.phys, live.bits);   // PLC in STOP: outputs, memory and timers cleared
    if (!replaying) { applyPower(mainCtx, null); updateIO(live.bits, live.phys); }
    $('#scanInfo').textContent = 'Scan —';
  }
}

/* ---- grader UI ---- */
const STATUS_ICON = { pass: '✓', fail: '✕', blocked: '!', skipped: '–', pending: '…' };
function buildCheckList() {
  const ul = $('#checks'); ul.replaceChildren();
  sc().checks.forEach((c) => ul.append(h('li', { id: 'chk-' + c.id, 'data-s': 'pending' },
    h('div', { class: 'ic' }, STATUS_ICON.pending), h('div', {}, h('div', { class: 't' }, c.title)))));
}
function showCheck(r, fb, pending) {
  const li = $('#chk-' + r.id); if (!li) return;
  const st = pending ? 'pending' : r.status;
  li.dataset.s = st;
  li.firstChild.textContent = STATUS_ICON[st];
  const body = li.lastChild; body.replaceChildren(h('div', { class: 't' }, r.title,
    st === 'skipped' ? h('span', { class: 'tag' }, 'OPTIONAL') : (r.optional ? h('span', { class: 'tag' }, 'BONUS') : null)));
  if (pending) return;
  const item = fb.items.find((i) => i.checkId === r.id);
  if (item && item.text && st !== 'pass') {
    const why = h('div', { class: 'why' }); why.innerHTML = item.text; body.append(why);
    if (st === 'fail' && r.failed.saw) body.append(h('div', { class: 'saw' }, r.failed.saw));
  }
}
function showScore(fb) {
  const e = $('#score'); e.hidden = false;
  e.textContent = fb.passed + ' / ' + fb.required + ' required checks passed';
  e.className = 'score ' + (fb.ok ? 'ok' : 'bad');
}
function showTutor(fb) {
  const t = $('#tutor'); t.replaceChildren();
  t.append(h('div', { class: 'head ' + (fb.ok ? 'ok' : 'bad') }, (fb.ok ? '✅ ' : '🔧 ') + fb.headline));
  const worst = fb.items.filter((i) => i.status === 'fail' || i.status === 'blocked');
  if (worst.length) {
    const ul = h('ul');
    worst.forEach((i) => { const li = h('li'); li.innerHTML = i.text; ul.append(li); });
    t.append(ul);
  }
  if (fb.lint.length) { const ul = h('ul'); fb.lint.forEach((l) => { const li = h('li'); li.innerHTML = '⚠ ' + l; ul.append(li); }); t.append(ul); }
  if (fb.next) { const n = h('div', { class: 'next' }); n.innerHTML = '<b>Next:</b> ' + fb.next; t.append(n); }
  $('#engineBadge').textContent = fb.source === 'llm' ? 'LLM tutor' : 'rule-based';
}
function resetTutor() {
  $('#score').hidden = true; $('#testBar').hidden = true;
  $('#tutor').innerHTML = '<p class="muted">Build your rung' + (curId === 'horn' ? 's' : '') + ', then hit <b>Grade my circuit</b>. The tutor runs a scripted test (press, release, wait, stop…) and explains anything that fails.</p>';
  $('#engineBadge').textContent = 'rule-based';
  buildCheckList();
}
function markStale() {
  const e = $('#score'); e.className = 'score bad'; if (!e.textContent.includes('(edited)')) e.textContent += ' (edited — re-grade)';
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function lockUI(on) { document.body.classList.toggle('locked', on); }
function renderFrame(f) {
  applyPower(mainCtx, f.P); updateIO(f.bits, f.phys);
  const tb = $('#testBar'); tb.hidden = false;
  tb.className = 'testbar ' + (f.ok ? 'good' : 'bad');
  tb.textContent = 'TEST · ' + f.title + '  →  ' + f.label + (f.expectText ? '  ' + f.expectText + ' ' + (f.ok ? '✓' : '✕') : '');
}
async function gradeAndShow(opts) {
  opts = opts || {};
  const doReplay = opts.replay !== undefined ? opts.replay : $('#replayChk').checked;
  const speed = opts.speed || parseFloat($('#replaySpeed').value) || 1;
  const my = ++replayToken;
  const g = gradeSync(program);
  const fb = await getTutorFeedback(g.payload);
  if (my !== replayToken) return null;
  lastGrade = { results: g.results, feedback: fb };
  buildCheckList();
  $('#score').hidden = true;
  if (doReplay) {
    replaying = true; lockUI(true); $('#gradeBtn').disabled = true;
    for (const r of g.results) {
      if (my !== replayToken) break;
      if (r.status === 'skipped') { showCheck(r, fb); continue; }
      for (const f of r.frames) {
        if (my !== replayToken) break;
        renderFrame(f); await sleep((f.ghost ? 200 : 450) / speed);
      }
      if (my === replayToken) showCheck(r, fb);
    }
    if (my !== replayToken) return null;
    replaying = false; lockUI(false); $('#gradeBtn').disabled = false;
    $('#testBar').hidden = true;
    applyPhys(live.phys, live.bits);
    renderEditor(); updateIO(live.bits, live.phys);
  } else g.results.forEach((r) => showCheck(r, fb));
  showScore(fb); showTutor(fb);
  try { CORE.hooks.onGraded && CORE.hooks.onGraded({ scenario: curId, ok: fb.ok, passed: fb.passed, required: fb.required }); } catch (e) { console.warn('onGraded hook', e); }
  return lastGrade;
}

/* ---- solution modal ---- */
function showSolution() {
  const sol = sc().solution(false);
  const ctx = { readonly: true };
  renderRungs($('#solRungs'), sol, ctx);
  // run a short scripted sim so the diagram is shown energized in its "latched / running" state
  const bits = newBits(), phys = newPhys();
  let P;
  if (sc().io) {   // registered scenario: show it with sc().solPhys actuated (default: the first input held)
    Object.assign(phys, sc().solPhys || { [sc().io.inputs[0].tag]: true });
    P = stepPLC(sol, bits, phys, 6);
  } else {
    phys.START = true; stepPLC(sol, bits, phys, 4); phys.START = false;
    P = stepPLC(sol, bits, phys, 80);
  }
  applyPower(ctx, P);
  $('#solTitle').textContent = sc().solTitle;
  $('#solBody').innerHTML = sc().solHTML;
  $('#solNote').textContent = sc().solNote;
  $$('#solModal [data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(curId); });
  $('#solModal').hidden = false;
}
function loadProgram(p) { setArmed(null); program = p; programs[curId] = p; lastGrade = null; resetTutor(); renderEditor(); }

/* ---- scenario switching ---- */
function renderPalette() {
  const defs = {
    XIC: ['contact', 'XIC', 'NO contact · examine if closed'],
    XIO: ['contact', 'XIO', 'NC contact · examine if open'],
    OTE: ['coil', 'OTE', 'Output coil'],
    TON: ['timer', 'TON', 'On-delay timer'],
    BRANCH: ['branch', 'Branch', 'Parallel (OR) path']
  };
  const pal = $('#palette'); pal.replaceChildren();
  sc().palette.forEach((tool) => {
    const [kind, name, desc] = defs[tool];
    const chip = h('div', { class: 'chip', draggable: 'true', 'data-tool': tool, role: 'button', tabindex: '0', title: desc },
      symbolSVG(kind, tool), h('div', {}, h('span', { class: 'nm' }, name), h('span', { class: 'ds' }, desc)));
    chip.addEventListener('click', () => setArmed(armedTool === tool ? null : tool));
    chip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setArmed(armedTool === tool ? null : tool); } });
    chip.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', tool); e.dataTransfer.effectAllowed = 'copy'; setArmed(tool); });
    chip.addEventListener('dragend', () => setArmed(null));
    pal.append(chip);
  });
}
function setScenario(id, opts) {
  if (!SCENARIOS[id]) id = 'seal';
  replayToken++; replaying = false; lockUI(false); $('#gradeBtn').disabled = false;
  if (running) setRunning(false);
  curId = id;
  if (!programs[id]) programs[id] = emptyProgram();
  program = programs[id];
  live.phys = newPhys(); live.bits = newBits(); lastP = null; lastGrade = null; setArmed(null);
  const S_ = sc();
  $('#subTitle').textContent = S_.title;
  $('#briefBody').innerHTML = S_.brief;
  $('#keysHint').innerHTML = S_.keys;
  $$('[data-for]').forEach((el) => { if (el.closest('#solModal')) return; el.hidden = !el.dataset.for.split(' ').includes(id); });
  $('#plant').classList.toggle('horn-mode', id === 'horn');
  $('#plantStatus').classList.remove('on');
  $$('#scenarioTabs button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  document.body.dataset.scenario = id;
  applyPhys(live.phys, live.bits);
  renderDynIO();
  renderPalette(); resetTutor(); renderEditor(); updateIO(live.bits, live.phys);
  if (!(opts && opts.noHash)) { try { history.replaceState(null, '', '#' + S_.hash); } catch (_) {} }
  if (CORE.hooks.onScenario) CORE.hooks.onScenario(id);
}

/* ---- wiring ---- */
function holdButton(btn, key) {
  const set = (v) => { if (replaying) return; live.phys[key] = v; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); };
  btn.addEventListener('pointerdown', (e) => { try { btn.setPointerCapture(e.pointerId); } catch (_) {} set(true); });   // no preventDefault: .pb is touch-action:none
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, () => set(false)));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
function initIO() {
  holdButton($('#startBtn'), 'START'); holdButton($('#stopBtn'), 'STOP');
  $('#olToggle').addEventListener('change', (e) => { if (replaying) return; live.phys.OLTRIP = e.target.checked; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); });
  const keyMap = { s: 'START', x: 'STOP' };
  window.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || replaying) return;
    if (document.body.dataset.view && document.body.dataset.view !== 'sim') return;   // home / lesson / glossary views own the keyboard
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') { setArmed(null); $('#solModal').hidden = true; }
    if (sc().io) {
      const inp = sc().io.inputs.find((i) => i.key && i.key.toLowerCase() === k);
      if (inp && !e.repeat && true) { live.phys[inp.tag] = inp.device === 'switch' ? !live.phys[inp.tag] : true; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
      return;
    }
    if (keyMap[k] && !e.repeat) { live.phys[keyMap[k]] = true; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
    if (k === 'o' && curId === 'seal' && !e.repeat) { live.phys.OLTRIP = !live.phys.OLTRIP; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
  });
  window.addEventListener('keyup', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (sc().io) { const inp = sc().io.inputs.find((i) => i.key && i.key.toLowerCase() === k && i.device !== 'switch'); if (inp) { live.phys[inp.tag] = false; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); } return; }
    if (keyMap[k]) { live.phys[keyMap[k]] = false; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
  });
}
function init() {
  mainCtx = { readonly: false };
  const tabs = $('#scenarioTabs');
  SCENARIO_ORDER.forEach((id) => tabs.append(h('button', { type: 'button', 'data-id': id, onclick: () => setScenario(id) }, SCENARIOS[id].tab)));
  initIO();
  $('#runBtn').addEventListener('click', () => { setRunning(!running); if (running) tipHook('run'); });
  $('#gradeBtn').addEventListener('click', () => gradeAndShow());
  $('#showSolBtn').addEventListener('click', showSolution);
  $('#loadSolBtn').addEventListener('click', () => { loadProgram(sc().solution(false)); toast('Solution loaded — press RUN, then hold START.'); });
  $('#loadBrokenBtn').addEventListener('click', () => { loadProgram(sc().broken()); toast(curId === 'horn' ? 'Broken demo loaded: motor not gated by the timer.' : 'Broken demo loaded: no seal-in.'); });
  $('#clearBtn').addEventListener('click', () => loadProgram(emptyProgram()));
  $('#addRungBtn').addEventListener('click', () => { program.rungs.push(mkRung()); onProgramChange(); });
  $('#solClose').addEventListener('click', () => { $('#solModal').hidden = true; });
  $('#solModal').addEventListener('click', (e) => { if (e.target.id === 'solModal') $('#solModal').hidden = true; });
  $('#solLoad').addEventListener('click', () => { $('#solModal').hidden = true; loadProgram(sc().solution(false)); });
  $('#solLoadOL').addEventListener('click', () => { $('#solModal').hidden = true; loadProgram(sc().solution(true)); });
  if (window.matchMedia('(max-width:900px)').matches) $('#briefDetails').open = false;
  window.addEventListener('hashchange', () => { if (CORE.hooks.ownsHash) return; const id = location.hash.replace('#', ''); if (SCENARIOS[id] && id !== curId) setScenario(id, { noHash: true }); });
  const hid = location.hash.replace('#', '');
  setScenario(SCENARIOS[hid] ? hid : 'seal', { noHash: true });
  CORE.ready = true;
  if (CORE.hooks.onReady) CORE.hooks.onReady();
}

/* Public API (used by the headless verification script; handy for plugging in other UIs) */
window.LadderTrainer = {
  version: '0.4.0', LLM_CONFIG,
  scenarios: SCENARIO_ORDER.slice(),
  setScenario, getScenario: () => curId,
  getProgram: () => JSON.parse(JSON.stringify(serializeProgram(program))),
  loadSolution: (withOL) => loadProgram(sc().solution(!!withOL)),
  loadBroken: () => loadProgram(sc().broken()),
  clear: () => loadProgram(emptyProgram()),
  grade: () => { const g = gradeSync(program); return { results: g.results.map((r) => ({ id: r.id, title: r.title, status: r.status, failed: r.failed })), feedback: g.feedback }; },
  gradeProgram: (prog, scId) => { const g = gradeSync(prog, scId); return { results: g.results.map((r) => ({ id: r.id, status: r.status, key: r.failed && r.failed.key })), feedback: g.feedback }; },
  gradeAndShow, getTutorFeedback, ruleBasedFeedback, runChecks, analyze,
  models: { solutionSeal, brokenSeal, solutionHorn, brokenHorn, mkContact, mkCoil, mkTimer, mkBranch, mkRung },
  setRunning, getBits: () => ({ ...live.bits }), registerScenario,
  press: (tag, v) => { live.phys[tag] = v !== false; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
};

Object.assign(CORE, { $, $$, h, s, symbolSVG, renderRungs, applyPower, scanProgram, newBits, newPhys, applyPhys, stepPLC, SCAN_MS, SCENARIOS, SCENARIO_ORDER, toast, setScenario, getScenario: () => curId,
  registerScenario, runChecks, gradeSync, setRunning, isRunning: () => running, loadProgram: (p) => loadProgram(p), emptyProgram,
  dsl: { S, E, XIC, XIO, mkContact, mkCoil, mkTimer, mkBranch, mkRung },
  models: { mkContact, mkCoil, mkTimer, mkBranch, mkRung } });
window.LadderCore = CORE;

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
