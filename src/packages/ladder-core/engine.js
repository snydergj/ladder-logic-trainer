/* Ladder Lab — ladder-core: program model, PLC scan engine (incl. TON timers), program analysis,
   scenarios (scripted checks + diagnosis), grader and the pluggable tutor hook.
   NO DOM in this file: it is the future packages/ladder-core of the shared monorepo (architecture.md §2.1).
   Scenarios:  seal = Start/Stop with seal-in        horn = Conveyor start warning horn (TON)
   Lesson build exercises add more through registerScenario(). */
import CONFIG from '../../config.json';

/* The scenario the grader uses when no id is passed (the simulator keeps this in step with its picker). */
export const engineState = { cur: 'seal' };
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
// The LLM tutor settings live in the one feature-flag file, src/config.json (architecture.md §2.4 rule 8).
const LLM_CONFIG = CONFIG.llm;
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
   coil    = {kind:'coil',type:'OTE'|'OTL'|'OTU',tag}
           OTL (Output Latch): rung TRUE -> bit 1; rung FALSE -> unchanged.  OTU (Output Unlatch): rung TRUE -> bit 0; rung FALSE -> unchanged.
           Bits latched by OTL/OTU are RETENTIVE: they keep their value across a PLC STOP -> RUN / power cycle (see retentiveTags).
   timer   = {kind:'timer',type:'TON'|'TOF'|'RTO',tag:'T1',preset:<ms>,unit:'ms'|'s'}
           RTO (Lesson 11): holds ACC and DN when its rung goes FALSE. RES coil: clears the named timer or counter.
   Timer bits are addressable as contacts: T1.EN  T1.TT  T1.DN (ACC is shown live).
   --------------------------------------------------------------------- */
let uid = 0;
const nid = (p) => p + (++uid);
const mkContact = (type, tag) => ({ id: nid('n'), kind: 'contact', type, tag: tag || '' });
const mkCoil = (tag) => ({ id: nid('n'), kind: 'coil', type: 'OTE', tag: tag || '' });
const mkLatch = (type, tag) => ({ id: nid('n'), kind: 'coil', type: type === 'OTU' ? 'OTU' : 'OTL', tag: tag || '' });   // Lesson 7: OTL / OTU
const isLatch = (c) => c && c.kind === 'coil' && (c.type === 'OTL' || c.type === 'OTU');
const mkReset = (tag) => ({ id: nid('n'), kind: 'coil', type: 'RES', tag: tag || '' });   // Lesson 11: RES
const timerType = (type) => type === 'TOF' || type === 'RTO' ? type : 'TON';
/* type: 'TON' (on-delay, default), 'TOF' (off-delay, Lesson 10) or 'RTO' (retentive on-delay, Lesson 11). */
const mkTimer = (tag, preset, unit, type) => ({ id: nid('n'), kind: 'timer', type: timerType(type), tag: tag || '',
  preset: preset == null ? 1000 : (unit === 's' ? preset * 1000 : preset), unit: unit || 's' });
const mkBranch = (paths) => ({ id: nid('b'), kind: 'branch',
  paths: (paths || [[], []]).map((nodes) => ({ id: nid('p'), nodes })) });
const mkRung = (logic, outputs) => ({ id: nid('r'), logic: logic || [], outputs: outputs || [] });
const emptyProgram = () => ({ rungs: [mkRung([], [])] });
const XIC = (t) => mkContact('XIC', t), XIO = (t) => mkContact('XIO', t);

function serializeProgram(program) {  // plain JSON without internal ids — what an LLM tutor receives
  const sc = (n) => n.kind === 'branch' ? { branch: n.paths.map((p) => p.nodes.map(sc)) }
    : n.kind === 'timer' ? { type: timerType(n.type), tag: n.tag || null, preset_ms: n.preset }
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
  scn = scn || SCENARIOS[engineState.cur];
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
  let acc = bits[nm + '.ACC'] || 0, dn, tt;
  if (t.type === 'TOF') {
    /* TOF (Lesson 10): DN turns ON as soon as the rung is TRUE and ACC is held at 0.
       When the rung goes TRUE -> FALSE the off-delay starts: ACC counts up, DN stays ON and TT is ON.
       When ACC reaches PRE, DN and TT turn OFF (ACC holds at PRE). Turning the rung TRUE again restarts: ACC = 0, DN = 1.
       Before the rung has ever been TRUE, DN stays OFF. */
    const prevEN = !!bits[nm + '.EN'], prevDN = !!bits[nm + '.DN'];
    if (en) { acc = 0; dn = true; tt = false; }
    else if (prevEN || (prevDN && acc < t.preset)) {          // timing the off-delay
      acc = Math.min(t.preset, acc + dt);
      dn = acc < t.preset; tt = dn;
    } else { dn = false; tt = false; }                        // never started, or already timed out
  } else if (t.type === 'RTO') {
    /* RTO (Lesson 11): counts while the rung is TRUE. When FALSE it holds ACC and DN. Only RES clears them. */
    if (en) { acc = Math.min(t.preset, acc + dt); dn = acc >= t.preset; }
    else dn = !!bits[nm + '.DN'];
    tt = en && !dn;
  } else {
    acc = en ? Math.min(t.preset, acc + dt) : 0;          // TON: accumulates while EN, resets when EN drops
    dn = en && acc >= t.preset; tt = en && !dn;
  }
  bits[nm + '.ACC'] = acc; bits[nm + '.EN'] = en; bits[nm + '.DN'] = dn; bits[nm + '.TT'] = tt;
  P.nodes[t.id] = { in: en, out: en, acc, pre: t.preset, dn, tt };
}
function scanProgram(program, bits, dt) {
  dt = dt == null ? SCAN_MS : dt;
  const P = { nodes: {}, series: {}, rungs: {} };
  let reset = null;
  for (const r of program.rungs) {
    const out = evalSeries(r.logic, true, bits, P, r.id + ':logic');
    P.rungs[r.id] = { out };
    for (const c of r.outputs) {
      if (c.kind === 'timer') evalTimer(c, out, bits, dt, P);
      else if (c.type === 'RES') {                         // reset timer/counter on TRUE; does nothing on FALSE
        if (c.tag && out) {
          bits[c.tag + '.ACC'] = 0; bits[c.tag + '.EN'] = false; bits[c.tag + '.TT'] = false; bits[c.tag + '.DN'] = false;
          (reset || (reset = new Set())).add(c.tag);
        }
        P.nodes[c.id] = { in: out, out };
      }
      else if (c.type === 'OTL') { if (c.tag && out) bits[c.tag] = true; P.nodes[c.id] = { in: out, out }; }    // latch: set on TRUE, hold on FALSE
      else if (c.type === 'OTU') { if (c.tag && out) bits[c.tag] = false; P.nodes[c.id] = { in: out, out }; }   // unlatch: clear on TRUE, hold on FALSE
      else { if (c.tag) bits[c.tag] = out; P.nodes[c.id] = { in: out, out }; }
    }
  }
  if (reset) {                                             // show the final values of a timer cleared by a later RES
    for (const r of program.rungs) for (const c of r.outputs) {
      if (c.kind === 'timer' && reset.has(c.tag) && P.nodes[c.id]) {
        const p = P.nodes[c.id];
        p.acc = bits[c.tag + '.ACC'] || 0; p.dn = !!bits[c.tag + '.DN']; p.tt = !!bits[c.tag + '.TT'];
      }
    }
  }
  return P;
}
/* Retentive memory (Lesson 7). A tag is retentive when the program drives it with OTL/OTU and never with a plain OTE.
   When the PLC goes to STOP (or loses power) every non-retentive coil bit is cleared to 0, but retentive bits keep
   their value, so they are still 1 when the PLC comes back to RUN. Without any OTL/OTU this returns [] and the
   old behaviour (everything cleared) is unchanged. */
function retentiveTags(program) {
  const latched = new Set(), plain = new Set();
  for (const r of (program && program.rungs) || []) for (const c of r.outputs) {
    if (c.kind !== 'coil' || !c.tag) continue;
    (isLatch(c) ? latched : plain).add(c.tag);
  }
  return [...latched].filter((t) => !plain.has(t));
}
/* fresh = the bit table of a cleared PLC (newBits()). Returns fresh, with every retentive tag restored from bits. */
function stopBits(program, bits, fresh) {
  fresh = fresh || newBits();
  for (const t of retentiveTags(program)) if (t in bits) fresh[t] = !!bits[t];
  for (const r of (program && program.rungs) || []) for (const c of r.outputs) {   // Lesson 11: RTO keeps ACC and DN
    if (c.kind === 'timer' && c.type === 'RTO' && c.tag) {
      fresh[c.tag + '.ACC'] = bits[c.tag + '.ACC'] || 0;
      fresh[c.tag + '.DN'] = !!bits[c.tag + '.DN'];
      fresh[c.tag + '.EN'] = false; fresh[c.tag + '.TT'] = false;
    }
  }
  return fresh;
}
/* Display of retained RTO values while the PLC is stopped. Returns null for programs without an RTO. */
function stoppedTimerPower(program, bits) {
  let P = null;
  for (const r of (program && program.rungs) || []) for (const c of r.outputs) {
    if (c.kind === 'timer' && c.type === 'RTO' && c.tag) {
      P = P || { nodes: {}, series: {}, rungs: {}, stopped: true };
      P.nodes[c.id] = { in: false, out: false, acc: bits[c.tag + '.ACC'] || 0, pre: c.preset, dn: !!bits[c.tag + '.DN'], tt: false };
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
      if (c.kind === 'timer') a.timers.push({ tag: c.tag, preset: c.preset, rung: ri, type: timerType(c.type) });
      else a.coils.push({ tag: c.tag, rung: ri, type: c.type || 'OTE' });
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
  const io = { inputs: def.io.inputs || [], internal: def.io.internal || [], outputs: def.io.outputs || [] };
  io.inputs.forEach((i) => { EXTRA_BITS[i.tag] = i.wiring === 'NC'; });
  io.internal.forEach((m) => { if (!(m.tag in EXTRA_BITS)) EXTRA_BITS[m.tag] = !!m.init; });
  io.outputs.forEach((o) => { if (!(o.tag in EXTRA_BITS)) EXTRA_BITS[o.tag] = false; });
  const hints = def.hints || {};
  const keys = io.inputs.filter((i) => i.key).map((i) => (i.device === 'switch' ? 'press ' : 'hold ') + '<kbd>' + i.key.toUpperCase() + '</kbd> = ' + i.label);
  const scn = Object.assign({
    tab: def.title, hash: def.id, palette: ['XIC', 'XIO', 'OTE'], timerTags: [],
    contactTags: [...io.inputs.map((i) => i.tag), ...io.internal.map((m) => m.tag)],
    coilTags: [...io.internal.map((m) => m.tag), ...io.outputs.map((o) => o.tag)],
    diagnose: (id, a, failed) => { const hnt = hints[id]; const t = typeof hnt === 'function' ? hnt(a, failed) : hnt; return t || 'This check failed. ' + (failed && failed.saw ? failed.saw : ''); },
    broken: def.solution, solTitle: 'Solution', solHTML: '', solNote: '',
    blockedText: (r) => 'Can\'t test this yet — the setup step <b>"' + r.failed.label + '"</b> didn\'t work. Fix the earlier checks first.',
    skippedText: 'Optional.',
    lint: (a) => {
      const l = [], seen = {};
      // double coil = two plain OTE coils on one tag. An OTL + OTU pair on the same tag is normal (set / reset), not a double coil.
      a.coils.forEach((c) => { if (c.tag && (c.type || 'OTE') === 'OTE') seen[c.tag] = (seen[c.tag] || 0) + 1; });
      Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil"). Only the last one evaluated wins.'); });
      return l;
    },
    okTail: 'nice work.', nextOK: () => def.next || 'Head back to the lesson list for the next lesson.',
    keys: keys.length ? 'Keys: ' + keys.join(' · ') : ''
  }, def, { io });
  SCENARIOS[def.id] = scn;
  return scn;
}

/* ---------------------------------------------------------------------
   6. GRADER + TUTOR
   --------------------------------------------------------------------- */
const valText = (tag, v) => typeof v === 'boolean' ? tag + ' ' + (v ? 'ON' : 'OFF') : tag + ' = ' + v;

function runChecks(program, scId) {
  const scn = SCENARIOS[scId || engineState.cur];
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
  const id = scId || engineState.cur;
  const results = runChecks(program, id);
  const analysis = analyze(program);
  const payload = { scenario: id, program: serializeProgram(program), results, analysis };
  return { results, feedback: ruleBasedFeedback(payload), payload };
}


export {
  nid, LLM_CONFIG, TUTOR_SYSTEM_PROMPT, SCAN_MS, SETTLE_SCANS, mkContact, mkCoil, mkLatch, isLatch, retentiveTags, stopBits, mkTimer, mkReset, stoppedTimerPower, mkBranch, mkRung, emptyProgram, XIC, XIO, serializeProgram, newPhys, EXTRA_BITS, newBits, applyPhys, evalNode, scanProgram, stepPLC, analyze, E, S, code, solutionSeal, brokenSeal, solutionHorn, brokenHorn, SCENARIOS, SCENARIO_ORDER, registerScenario, valText, runChecks, ruleBasedFeedback, getTutorFeedback, gradeSync, WARN_MS
};
