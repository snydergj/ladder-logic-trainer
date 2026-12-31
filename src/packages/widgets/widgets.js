/* Ladder Lab — interactive slide widgets. Every widget runs on the REAL scan engine from ladder-core
   (CORE.scanProgram / renderRungs / applyPower), so slides behave exactly like the simulator.
   Exposes export const LadderWidgets = { create(spec) -> {el, start(), stop()}, buildProgram(rungs), types }.
   Widget types (full reference: curriculum/LESSON_FORMAT.md):
     ladder  live rung(s) with pushbuttons/switches, outputs, optional XIC/XIO flipping and a PLC RUN/STOP switch
     device  a field device on its own: press a NO/NC pushbutton or flip a switch and watch its contacts + input bit;
             or flip an output bit and watch the lamp/motor
     io      the big picture: field device -> input card -> CPU (your rung) -> output card -> lamp/motor
     scan    the scan cycle in slow motion: READ inputs -> SOLVE logic -> WRITE outputs
     calc    an embedded shared calculator card (calculators.js), e.g. { type: 'calc', calc: 'timer-preset' }
     stopcmp side-by-side STOP wiring: NC+XIC (fail-safe) vs NO+XIO (dangerous if the wire breaks), plus a mismatch (NC+XIO)
     choice  event-driven mini-quiz (e.g. tag naming): buttons with instant feedback, zero timers
   Specs are plain data, so lessons stay data-driven. */
import { CORE } from '../../simulator/simulator.js';
import { LadderGlossary } from '../glossary/glossary-ui.js';
import { LadderCalcs } from '../calculators/calculators.js';
const C = () => CORE;
const h = (t, props, ...kids) => {
  const e = document.createElement(t);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const LK = (x) => LadderGlossary.linkify(x);
const SCAN = 50;
/* Idempotent DOM writers. Widgets re-render every 50 ms; writing the same value again still counts as a DOM change, and on
   iPad / iOS Safari a change under the finger between touchstart and touchend can swallow the tap. Only write when the value changed. */
const setText = (el, t) => { t = String(t); if (el.textContent !== t) el.textContent = t; };
const setHTML = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };
const setData = (el, k, v) => { v = String(v); if (el.dataset[k] !== v) el.dataset[k] = v; };
const setAttr = (el, k, v) => { v = String(v); if (el.getAttribute(k) !== v) el.setAttribute(k, v); };
/* PB colour: red is reserved for stop / fault (style guide). A button is red only when it is a STOP-type button. */
const isStopTag = (tag, label) => /STOP/i.test((tag || '') + ' ' + (label || ''));

/* ---------- compact rung spec -> engine program ----------
   rung = { logic: [token | {or: [[token…], [token…]]}], outputs: [token] }
   token = 'XIC:TAG' | 'XIO:TAG' | 'OTE:TAG' | 'OTL:TAG' | 'OTU:TAG' | 'TON:T1:3s' (or ms: 'TON:T1:500') | 'TOF:T1:5s' | 'RTO:T1:10s' | 'RES:T1' */
function parseTok(t) {
  const M = C().models;
  if (t && typeof t === 'object' && t.or) return M.mkBranch(t.or.map((path) => path.map(parseTok)));
  const [ins, tag, pre] = String(t).split(':');
  if (ins === 'XIC' || ins === 'XIO') return M.mkContact(ins, tag);
  if (ins === 'OTE') return M.mkCoil(tag);
  if (ins === 'OTL' || ins === 'OTU') return M.mkLatch(ins, tag);   // Lesson 7: latch / unlatch coils
  if (ins === 'RES') return M.mkReset(tag);   // Lesson 11: reset timer/counter
  if (ins === 'TON' || ins === 'TOF' || ins === 'RTO') { const s = /s$/.test(pre || ''); return M.mkTimer(tag, parseFloat(pre || '1000'), s ? 's' : 'ms', ins); }   // TOF: Lesson 10
  throw new Error('widgets: unknown instruction token "' + t + '"');
}
function buildProgram(rungs) {
  const M = C().models;
  return { rungs: (rungs || []).map((r) => M.mkRung((r.logic || []).map(parseTok), (r.outputs || []).map(parseTok))) };
}
function walkContacts(prog, fn) {
  const visit = (n) => { if (n.kind === 'contact') fn(n); else if (n.kind === 'branch') n.paths.forEach((p) => p.nodes.forEach(visit)); };
  prog.rungs.forEach((r) => r.logic.forEach(visit));
}
function coilTags(prog) { const t = []; prog.rungs.forEach((r) => r.outputs.forEach((o) => { if (o.kind === 'coil' && o.tag) t.push(o.tag); })); return t; }
/* Coil tags that are cleared when the PLC goes to STOP. Bits latched by OTL/OTU are retentive and keep their value (Lesson 7). */
function clearedCoilTags(prog) {
  const keep = C().retentiveTags ? C().retentiveTags(prog) : [];
  const resets = new Set();
  prog.rungs.forEach((r) => r.outputs.forEach((o) => { if (o.kind === 'coil' && o.type === 'RES') resets.add(o.tag); }));
  return coilTags(prog).filter((t) => !keep.includes(t) && !resets.has(t));
}

/* ---------- shared bits of UI ---------- */
function holdable(btn, set) {
  // No preventDefault / stopPropagation here: .pb has touch-action:none (no scroll or zoom gesture to cancel), and swallowing the
  // pointerdown is what made taps on neighbouring controls unreliable on iPad. Capture keeps the release with this button.
  btn.addEventListener('pointerdown', (e) => { try { btn.setPointerCapture(e.pointerId); } catch (_) {} set(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, () => set(false)));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); } });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') set(false); });
}
/* input control: momentary pushbutton (hold) or maintained switch (toggle) */
function inputControl(inp, onChange) {
  const color = inp.color || (isStopTag(inp.tag, inp.label) ? 'red' : 'green');
  if (inp.device === 'switch') {
    const cb = h('input', { type: 'checkbox', 'aria-label': (inp.label || inp.tag) + ' switch' });
    const wOn = inp.onText || 'ON', wOff = inp.offText || 'OFF';
    const em = h('em', {}, wOff);
    cb.addEventListener('change', () => { em.textContent = cb.checked ? wOn : wOff; onChange(cb.checked); });
    const el = h('label', { class: 'switch wsw', 'data-tag': inp.tag }, cb, h('span', { class: 'track' }, h('span', { class: 'knob' })), em);
    el.set = (v) => { cb.checked = v; em.textContent = v ? wOn : wOff; };
    return el;
  }
  const btn = h('button', { type: 'button', class: 'pb wpb ' + (color === 'red' ? 'stop' : 'start'), 'data-tag': inp.tag, 'aria-label': (inp.label || inp.tag) + ' pushbutton, hold to press' }, inp.label || inp.tag, h('small', {}, 'hold'));
  holdable(btn, (v) => { btn.classList.toggle('pressed', v); onChange(v); });
  btn.set = (v) => btn.classList.toggle('pressed', v);
  return btn;
}
function outputVisual(o) {
  const show = o.show || 'lamp';
  const el = h('div', { class: 'wout ' + show + ' c-' + (o.color || 'green'), 'data-tag': o.tag },
    show === 'motor' ? h('div', { class: 'wmotor' }, h('i'), h('i'), h('i')) : show === 'horn' ? h('div', { class: 'whorn' }, '📢') : h('div', { class: 'wlamp' }),
    h('b', {}, o.label || o.tag), h('span', { class: 'wst' }, 'OFF'));
  const word = show === 'motor' ? ['RUNNING', 'STOPPED'] : show === 'horn' ? ['SOUNDING', 'OFF'] : ['ON', 'OFF'];
  const wst = el.querySelector('.wst');
  el.set = (v) => { el.classList.toggle('on', !!v); setData(el, 'v', v ? '1' : '0'); setText(wst, v ? word[0] : word[1]); };
  el.set(false);
  return el;
}
function bitChip(tag) {
  const el = h('span', { class: 'wbit', 'data-bit': tag }, h('code', {}, tag), ' = ', h('b', {}, '0'));
  const bv = el.querySelector('b');
  el.set = (v) => { setData(el, 'v', v ? '1' : '0'); setText(bv, v ? '1' : '0'); };
  return el;
}
function challengeBox(ch) {
  if (!ch) return null;
  const el = h('div', { class: 'wchal', 'data-done': '0' }, h('span', { class: 'wchal-ic' }, '🎯'), h('span', { class: 'wchal-t', html: LK(ch.text) }));
  el.done = false;
  el.check = (bits, st) => {
    if (el.done) return;
    const okBits = !ch.expect || Object.keys(ch.expect).every((k) => !!bits[k] === !!ch.expect[k]);
    const okFlip = !ch.flipped || st.flipped;
    const okRun = ch.running == null || !!st.running === !!ch.running;
    const okCut = !ch.cutBoth || (st.leftBroken && st.rightBroken);
    if (okBits && okFlip && okRun && okCut) { el.done = true; el.dataset.done = '1'; el.querySelector('.wchal-ic').textContent = '✅'; el.querySelector('.wchal-t').innerHTML = LK(ch.doneText || 'Nice — you did it!'); }
  };
  return el;
}
function loop(fn) { let id = null; return { start() { if (!id) { fn(); id = setInterval(fn, SCAN); } }, stop() { clearInterval(id); id = null; } }; }

/* =================== ladder =================== */
function ladderWidget(spec) {
  const core = C();
  const prog = buildProgram(spec.rungs);
  const inputs = spec.inputs || [], outputs = spec.outputs || [];
  const stepOnly = !!spec.stepOnly;
  const phys = {}, st = { flipped: false, running: stepOnly ? false : (spec.runSwitch ? !!spec.startRunning : true), scans: 0 };
  const bits = core.newBits();
  Object.keys(bits).forEach((k) => { if (!/\./.test(k)) bits[k] = false; });
  Object.assign(bits, spec.bits || {});
  const flipOK = (tag) => spec.flip === true || (Array.isArray(spec.flip) && spec.flip.includes(tag));
  const ladderBox = h('div', { class: 'rungs wrungs' });
  const ctx = { readonly: true };
  const ctrls = {};
  const inRow = h('div', { class: 'win' }, inputs.map((i) => {
    const c = inputControl(i, (v) => { phys[i.tag] = v; tick(); }); ctrls[i.tag] = c;
    return h('div', { class: 'wctl' }, c, h('span', { class: 'wcap' }, (i.device === 'switch' ? 'switch' : 'pushbutton') + ' · ' + (i.wiring || 'NO')));
  }));
  let runSw = null;
  if (spec.runSwitch) {
    const cb = h('input', { type: 'checkbox', 'aria-label': 'PLC RUN / STOP', checked: st.running });
    const em = h('em', {}, st.running ? 'RUN' : 'STOP');
    cb.addEventListener('change', () => { st.running = cb.checked; em.textContent = cb.checked ? 'RUN' : 'STOP'; tick(); });
    runSw = h('label', { class: 'switch wsw wrun' }, h('span', { class: 'wruntxt' }, 'PLC mode'), cb, h('span', { class: 'track' }, h('span', { class: 'knob' })), em);
    inRow.prepend(h('div', { class: 'wctl' }, runSw, h('span', { class: 'wcap' }, 'RUN = program is scanning')));
  }
  const outs = outputs.map(outputVisual);
  const outRow = h('div', { class: 'wouts' }, outs);
  const chipTags = spec.showBits === false ? [] : (spec.showBits || [...inputs.map((i) => i.tag), ...outputs.map((o) => o.tag)]);
  const chips = chipTags.map(bitChip);
  let scanCountEl = null;
  const stepRow = stepOnly ? (() => {
    scanCountEl = h('span', { class: 'wscan-n' }, 'Scans: 0');
    const stepBtn = h('button', { type: 'button', class: 'btn sm primary wstep', 'data-act': 'step', onclick: () => { doScan(); } }, 'Run 1 scan');
    const resetBtn = h('button', { type: 'button', class: 'btn sm ghost wreset', 'data-act': 'reset', onclick: () => { resetState(); } }, 'Reset');
    return h('div', { class: 'wstep-row' }, stepBtn, resetBtn, scanCountEl);
  })() : null;
  const chal = challengeBox(spec.challenge);
  const hint = spec.flip ? h('div', { class: 'whint' }, '👆 Tap a contact symbol to flip it between XIC ‑| |‑ and XIO ‑|/|‑') : null;
  const el = h('div', { class: 'wgt wgt-ladder', 'data-widget': 'ladder', 'data-scans': stepOnly ? '0' : null },
    inputs.length || runSw ? inRow : null, stepRow, h('div', { class: 'wladder' }, ladderBox), outs.length ? outRow : null,
    chips.length ? h('div', { class: 'wbits' }, chips) : null, hint, chal);
  let P = null;
  function render() {
    core.renderRungs(ladderBox, prog, ctx);
    walkContacts(prog, (n) => {
      if (!flipOK(n.tag)) return;
      const ref = ctx.refs.nodes[n.id]; if (!ref) return;
      ref.el.classList.add('flippable'); ref.el.setAttribute('tabindex', '0'); ref.el.setAttribute('role', 'button');
      ref.el.setAttribute('aria-label', n.type + ' contact on ' + n.tag + ' — tap to flip');
      const flip = (e) => { e.preventDefault(); e.stopPropagation(); n.type = n.type === 'XIC' ? 'XIO' : 'XIC'; st.flipped = true; render(); tick(); };
      ref.el.addEventListener('click', flip);
      ref.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') flip(e); });
    });
    core.applyPower(ctx, P);
  }
  function paint() {
    core.applyPower(ctx, P);
    setData(el, 'running', stepOnly ? (st.scans > 0 ? '1' : '0') : (st.running ? '1' : '0'));
    if (stepOnly) { setData(el, 'scans', st.scans); setText(scanCountEl, 'Scans: ' + st.scans); }
    outs.forEach((o) => o.set(bits[o.dataset.tag]));
    chips.forEach((c) => c.set(bits[c.dataset.bit]));
    if (chal) chal.check(bits, st);
  }
  function applyInputs() {
    inputs.forEach((i) => { bits[i.tag] = i.wiring === 'NC' ? !phys[i.tag] : !!phys[i.tag]; });
  }
  function doScan() {
    applyInputs();
    P = core.scanProgram(prog, bits, SCAN);
    st.scans++;
    paint();
  }
  function resetState() {
    const fresh = core.newBits();
    Object.keys(fresh).forEach((k) => { if (!/\./.test(k)) fresh[k] = false; });
    Object.assign(fresh, spec.bits || {});
    Object.keys(bits).forEach((k) => { delete bits[k]; });
    Object.assign(bits, fresh);
    applyInputs();
    P = null; st.scans = 0;
    paint();
  }
  function tick() {
    applyInputs();
    if (stepOnly) { paint(); return; }
    if (st.running) P = core.scanProgram(prog, bits, SCAN);
    else {
      P = null; clearedCoilTags(prog).forEach((t) => { bits[t] = false; });   // STOP: OTE coils off; OTL/OTU bits stay (retentive)
      const kept = core.stoppedTimerPower ? core.stoppedTimerPower(prog, bits) : null;
      if (kept) {                                                               // Lesson 11 only: RTO retains; other timers clear
        prog.rungs.forEach((r) => r.outputs.forEach((o) => {
          if (o.kind !== 'timer' || !o.tag) return;
          bits[o.tag + '.EN'] = false; bits[o.tag + '.TT'] = false;
          if (o.type !== 'RTO') { bits[o.tag + '.ACC'] = 0; bits[o.tag + '.DN'] = false; }
        }));
        P = kept;
      }
    }
    paint();
  }
  render();
  if (stepOnly) {
    applyInputs();
    paint();
    return { el, start() {}, stop() {}, bits, program: prog, tick, step: doScan, reset: resetState, press: (tag, v) => { phys[tag] = v !== false; if (ctrls[tag] && ctrls[tag].set) ctrls[tag].set(v !== false); tick(); } };
  }
  const lp = loop(tick);
  return { el, start: lp.start, stop: lp.stop, bits, program: prog, tick, press: (tag, v) => { phys[tag] = v !== false; if (ctrls[tag] && ctrls[tag].set) ctrls[tag].set(v !== false); tick(); } };
}

/* =================== device =================== */
function contactSVG(nc) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = (t, a) => { const e = document.createElementNS(NS, t); for (const x in a) e.setAttribute(x, a[x]); return e; };
  const svg = s('svg', { viewBox: '0 0 200 90', class: 'wcontact', role: 'img', 'aria-label': (nc ? 'Normally closed' : 'Normally open') + ' contact drawing' });
  svg.append(s('line', { x1: 0, y1: 62, x2: 62, y2: 62, class: 'cw l' }), s('line', { x1: 138, y1: 62, x2: 200, y2: 62, class: 'cw r' }),
    s('circle', { cx: 66, cy: 62, r: 6, class: 'term' }), s('circle', { cx: 134, cy: 62, r: 6, class: 'term' }));
  const bridge = s('g', { class: 'bridge' });
  bridge.append(s('line', { x1: 52, y1: 0, x2: 148, y2: 0, class: 'bar' }), s('line', { x1: 100, y1: 0, x2: 100, y2: -40, class: 'stem' }), s('line', { x1: 86, y1: -40, x2: 114, y2: -40, class: 'stem' }));
  svg.append(bridge);
  svg.setBridge = (closed) => { setAttr(bridge, 'transform', 'translate(0,' + (closed ? 55 : 40) + ')'); svg.classList.toggle('closed', closed); };
  return svg;
}
function deviceWidget(spec) {
  const cards = [];
  const el = h('div', { class: 'wgt wgt-device', 'data-widget': 'device' });
  const row = h('div', { class: 'wdevs' }); el.append(row);
  (spec.devices || []).forEach((d) => {
    if (d.kind === 'lamp' || d.kind === 'motor' || d.kind === 'horn') {   // output device: flip the bit yourself
      const vis = outputVisual({ tag: d.tag, label: d.label, show: d.kind, color: d.color });
      const chip = bitChip(d.tag);
      const cb = h('input', { type: 'checkbox', 'aria-label': 'Set ' + d.tag + ' output bit' });
      const em = h('em', {}, '0');
      const set = (v) => { vis.set(v); chip.set(v); em.textContent = v ? '1' : '0'; card.dataset.v = v ? '1' : '0'; };
      cb.addEventListener('change', () => set(cb.checked));
      const card = h('div', { class: 'wdev out', 'data-tag': d.tag, 'data-v': '0' }, h('div', { class: 'wdev-t' }, d.title || 'Output'), vis,
        h('label', { class: 'switch wsw' }, h('span', { class: 'wruntxt' }, 'output bit'), cb, h('span', { class: 'track' }, h('span', { class: 'knob' })), em), chip,
        d.note ? h('p', { class: 'wnote', html: LK(d.note) }) : null);
      cards.push({ card, tick: () => {} });
      row.append(card); return;
    }
    const nc = d.wiring === 'NC';
    const svg = contactSVG(nc);
    const chip = bitChip(d.tag || 'BIT');
    const led = h('span', { class: 'wled' });
    const state = h('div', { class: 'wstate' });
    let act = false;
    const ctl = inputControl({ tag: d.tag, label: d.label, device: d.kind === 'switch' ? 'switch' : 'pb', wiring: d.wiring, color: d.color }, (v) => { act = v; tick(); });
    const card = h('div', { class: 'wdev in ' + (nc ? 'nc' : 'no'), 'data-tag': d.tag, 'data-v': '0' },
      h('div', { class: 'wdev-t' }, d.title || ((d.kind === 'switch' ? 'Switch' : 'Pushbutton') + ' · ' + (nc ? 'NC (normally closed)' : 'NO (normally open)'))),
      ctl, svg, state, h('div', { class: 'wdev-bit' }, led, h('span', {}, 'PLC input'), chip),
      d.note ? h('p', { class: 'wnote', html: LK(d.note) }) : null);
    function tick() {
      const closed = nc ? !act : act;
      svg.setBridge(closed);
      led.classList.toggle('on', closed); chip.set(closed); setData(card, 'v', closed ? '1' : '0');
      setHTML(state, '<b>' + (act ? (d.kind === 'switch' ? 'Switched ON' : 'Pressed') : (d.kind === 'switch' ? 'Switched OFF' : 'Not pressed (at rest)')) + '</b> → contacts <b class="' + (closed ? 'g' : 'r') + '">' + (closed ? 'CLOSED' : 'OPEN') + '</b> → ' + (closed ? 'current flows → bit = 1' : 'no current → bit = 0'));
    }
    tick();
    cards.push({ card, tick }); row.append(card);
  });
  if (spec.challenge) { const ch = challengeBox(spec.challenge); el.append(ch); el._chal = ch; }
  const lp = loop(() => { if (el._chal) { const bits = {}; row.querySelectorAll('.wdev').forEach((c) => { bits[c.dataset.tag] = c.dataset.v === '1'; }); el._chal.check(bits, {}); } });
  return { el, start: lp.start, stop: lp.stop };
}

/* =================== io (big picture) =================== */
function ioWidget(spec) {
  const core = C();
  const inp = Object.assign({ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }, spec.input || {});
  const out = Object.assign({ tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' }, spec.output || {});
  const prog = buildProgram(spec.rungs || [{ logic: ['XIC:' + inp.tag], outputs: ['OTE:' + out.tag] }]);
  const bits = core.newBits(); Object.keys(bits).forEach((k) => { if (!/\./.test(k)) bits[k] = false; });
  let act = false, P = null;
  const ctl = inputControl(inp, (v) => { act = v; tick(); });
  const inLed = h('span', { class: 'wled' }), outLed = h('span', { class: 'wled' });
  const vis = outputVisual(out);
  const ctx = { readonly: true };
  const mini = h('div', { class: 'rungs wrungs mini' });
  const w1 = h('div', { class: 'wwire' }), w2 = h('div', { class: 'wwire' });
  const el = h('div', { class: 'wgt wgt-io', 'data-widget': 'io' },
    h('div', { class: 'wio' },
      h('div', { class: 'wio-col field' }, h('div', { class: 'wio-t' }, '① Field input'), ctl, h('span', { class: 'wcap' }, inp.caption || 'a real button on the machine')),
      w1,
      h('div', { class: 'wio-col plcbox' }, h('div', { class: 'wio-t' }, '② PLC'),
        h('div', { class: 'wcard' }, inLed, h('span', {}, 'Input card'), h('code', {}, inp.tag)),
        h('div', { class: 'wcpu' }, h('span', {}, 'CPU runs your rung:'), mini),
        h('div', { class: 'wcard' }, outLed, h('span', {}, 'Output card'), h('code', {}, out.tag))),
      w2,
      h('div', { class: 'wio-col field' }, h('div', { class: 'wio-t' }, '③ Field output'), vis)));
  core.renderRungs(mini, prog, ctx);
  function tick() {
    bits[inp.tag] = inp.wiring === 'NC' ? !act : act;
    P = core.scanProgram(prog, bits, SCAN);
    core.applyPower(ctx, P);
    inLed.classList.toggle('on', !!bits[inp.tag]); outLed.classList.toggle('on', !!bits[out.tag]);
    w1.classList.toggle('on', !!bits[inp.tag]); w2.classList.toggle('on', !!bits[out.tag]);
    vis.set(bits[out.tag]); setData(el, 'out', bits[out.tag] ? '1' : '0');
  }
  const lp = loop(tick);
  return { el, start: lp.start, stop: lp.stop, tick };
}

/* =================== scan (slow motion) =================== */
function scanWidget(spec) {
  const core = C();
  const inp = Object.assign({ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }, spec.input || {});
  const out = Object.assign({ tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' }, spec.output || {});
  const prog = buildProgram(spec.rungs || [{ logic: ['XIC:' + inp.tag], outputs: ['OTE:' + out.tag] }]);
  const bits = core.newBits(); Object.keys(bits).forEach((k) => { if (!/\./.test(k)) bits[k] = false; });
  const PH = ['read', 'solve', 'write'];
  let act = false, phase = 0, count = 0, slow = true, paused = false, P = null, realOut = false, imgIn = false, solved = false, acc = 0;
  const ctl = inputControl(inp, (v) => { act = v; if (!slow) fast(); });
  const steps = PH.map((p, i) => h('div', { class: 'wph', 'data-ph': p }, h('i', {}, String(i + 1)), h('b', {}, ['READ inputs', 'SOLVE logic', 'WRITE outputs'][i]),
    h('span', {}, ['copy every input into memory', 'run the rungs top → bottom, left → right', 'copy the results out to the real outputs'][i])));
  const vIn = h('code', { class: 'wimg' }), vOut = h('code', { class: 'wimg' }), vLogic = h('span', { class: 'wimg' });
  const ctx = { readonly: true }, mini = h('div', { class: 'rungs wrungs mini' });
  const vis = outputVisual(out);
  const cnt = h('span', { class: 'wcount' }, 'Scan #0');
  const speedBtn = h('button', { type: 'button', class: 'btn sm', 'data-act': 'speed' }, '⏩ Real speed');
  const stepBtn = h('button', { type: 'button', class: 'btn sm', 'data-act': 'step' }, '⏭ Step');
  const pauseBtn = h('button', { type: 'button', class: 'btn sm ghost', 'data-act': 'pause' }, '⏸ Pause');
  const el = h('div', { class: 'wgt wgt-scan', 'data-widget': 'scan', 'data-phase': 'read' },
    h('div', { class: 'wscan-top' }, h('div', { class: 'wctl' }, ctl, h('span', { class: 'wcap' }, 'the real button')), h('div', { class: 'wscan-tools' }, cnt, pauseBtn, stepBtn, speedBtn)),
    h('div', { class: 'wphs' }, steps),
    h('div', { class: 'wscan-mem' },
      h('div', {}, h('span', { class: 'wcap' }, 'Input memory'), vIn),
      h('div', {}, h('span', { class: 'wcap' }, 'Logic'), mini, vLogic),
      h('div', {}, h('span', { class: 'wcap' }, 'Output memory'), vOut),
      h('div', {}, h('span', { class: 'wcap' }, 'Real output'), vis)));
  core.renderRungs(mini, prog, ctx);
  function show() {
    el.dataset.phase = PH[phase];
    steps.forEach((s, i) => s.classList.toggle('on', i === phase));
    vIn.textContent = inp.tag + ' = ' + (imgIn ? 1 : 0); vIn.classList.toggle('on', imgIn);
    vOut.textContent = out.tag + ' = ' + (solved ? 1 : 0); vOut.classList.toggle('on', solved);
    vLogic.textContent = 'rung is ' + (P && P.rungs[prog.rungs[0].id].out ? 'TRUE' : 'FALSE');
    core.applyPower(ctx, P);
    vis.set(realOut); el.dataset.out = realOut ? '1' : '0';
    cnt.textContent = 'Scan #' + count;
  }
  function doPhase() {
    if (phase === 0) { bits[inp.tag] = inp.wiring === 'NC' ? !act : act; imgIn = !!bits[inp.tag]; }
    else if (phase === 1) { P = core.scanProgram(prog, bits, SCAN); solved = !!bits[out.tag]; }
    else { realOut = solved; count++; }
  }
  function advance() { phase = (phase + 1) % 3; doPhase(); show(); }
  function fast() { for (let i = 0; i < 3; i++) advance(); }
  function tick() {
    if (paused) return;
    if (!slow) { fast(); return; }
    acc += SCAN; if (acc >= (spec.phaseMs || 900)) { acc = 0; advance(); }
  }
  speedBtn.addEventListener('click', () => { slow = !slow; speedBtn.textContent = slow ? '⏩ Real speed' : '🐢 Slow motion'; el.dataset.speed = slow ? 'slow' : 'real'; });
  stepBtn.addEventListener('click', () => { paused = true; pauseBtn.textContent = '▶ Play'; advance(); });
  pauseBtn.addEventListener('click', () => { paused = !paused; pauseBtn.textContent = paused ? '▶ Play' : '⏸ Pause'; });
  doPhase(); show();
  const lp = loop(tick);
  return { el, start: lp.start, stop: lp.stop, step: advance };
}


/* =================== stopcmp (STOP wiring comparison) ===================
   Two (or three) live mini-circuits. Each side has field wiring (button → wire →
   PLC input LED/bit) plus a rung driving a motor. A "Cut the wire" toggle forces
   the input bit to 0. Left (NC+XIC) then fails safe; right (NO+XIO) keeps running. */
function stopcmpWidget(spec) {
  const core = C();
  const KINDS = [
    { kind: 'nc-xic', wiring: 'NC', instr: 'XIC', title: 'Recommended', sub: 'NC wiring + XIC in the rung', badge: 'fail-safe', badgeCls: 'ok' },
    { kind: 'no-xio', wiring: 'NO', instr: 'XIO', title: 'Looks the same — until it breaks', sub: 'NO wiring + XIO in the rung', badge: 'not fail-safe', badgeCls: 'warn' }
  ];
  const MISMATCH = { kind: 'mismatch', wiring: 'NC', instr: 'XIO', title: 'Mismatch', sub: 'NC wiring + XIO in the rung', badge: "can't start", badgeCls: 'bad' };
  const st = { leftBroken: false, rightBroken: false, mismatch: false };
  const sides = [];
  // Event-driven: the circuits hold no timers, so they only need to re-evaluate when something changes (press, release, cut,
  // repair, show/hide mismatch). No 50 ms interval runs here, so nothing under a finger is rewritten while you tap.
  let onChange = () => {};

  function makeSide(def) {
    const tag = 'STOP_PB', out = 'MOTOR';
    const prog = buildProgram([{ logic: [def.instr + ':' + tag], outputs: ['OTE:' + out] }]);
    const bits = core.newBits();
    Object.keys(bits).forEach((k) => { if (!/\./.test(k)) bits[k] = false; });
    const ctx = { readonly: true };
    const ladderBox = h('div', { class: 'rungs wrungs mini' });
    const vis = outputVisual({ tag: out, label: 'Motor', show: 'motor' });
    const led = h('span', { class: 'wled', title: 'PLC input LED' });
    const chip = bitChip(tag);
    const wire = h('div', { class: 'wfw', 'data-broken': '0' },
      h('span', { class: 'wfw-line' }), h('span', { class: 'wfw-x', 'aria-hidden': 'true' }, '✕'), h('span', { class: 'wfw-line' }),
      h('span', { class: 'wfw-cap' }, 'wire to PLC'));
    const svg = contactSVG(def.wiring === 'NC');
    const status = h('div', { class: 'wside-st' });
    const cutBtn = h('button', { type: 'button', class: 'btn sm wcut', 'data-act': 'cut', 'aria-pressed': 'false' }, '✂ Cut the wire');
    let pressed = false, broken = false, P = null;
    const ctl = inputControl({ tag, label: 'STOP', device: 'pb', wiring: def.wiring, color: 'red' }, (v) => { pressed = v; tick(); onChange(); });
    const el = h('div', { class: 'wside', 'data-kind': def.kind, 'data-wiring': def.wiring, 'data-instr': def.instr, 'data-broken': '0', 'data-pressed': '0', 'data-bit': '0', 'data-out': '0' },
      h('div', { class: 'wside-h' },
        h('div', {}, h('b', {}, def.title), h('span', { class: 'wside-sub' }, def.sub)),
        h('span', { class: 'wside-badge ' + def.badgeCls }, def.badge)),
      h('div', { class: 'wfield' },
        h('div', { class: 'wfield-col' },
          h('div', { class: 'wfield-t' }, 'In the field'),
          ctl, svg,
          h('span', { class: 'wcap' }, def.wiring === 'NC' ? 'NC contacts · closed at rest' : 'NO contacts · open at rest')),
        wire,
        h('div', { class: 'wincard' },
          h('div', { class: 'wfield-t' }, 'PLC input'),
          h('div', { class: 'wdev-bit' }, led, h('span', {}, 'input LED'), chip))),
      h('div', { class: 'wladder' }, ladderBox),
      h('div', { class: 'wouts' }, vis),
      status, cutBtn);
    cutBtn.addEventListener('click', () => { broken = !broken; tick(); onChange(); });
    function tick() {
      const bit = broken ? false : (def.wiring === 'NC' ? !pressed : !!pressed);
      bits[tag] = bit;
      P = core.scanProgram(prog, bits, SCAN);
      core.applyPower(ctx, P);
      const outOn = !!bits[out];
      vis.set(outOn);
      led.classList.toggle('on', bit);
      chip.set(bit);
      svg.setBridge(def.wiring === 'NC' ? !pressed : !!pressed);
      if (broken) svg.classList.add('cut'); else svg.classList.remove('cut');
      setData(el, 'broken', broken ? '1' : '0');
      setData(el, 'pressed', pressed ? '1' : '0');
      setData(el, 'bit', bit ? '1' : '0');
      setData(el, 'out', outOn ? '1' : '0');
      setData(wire, 'broken', broken ? '1' : '0');
      wire.classList.toggle('from-device', def.wiring === 'NC' ? !pressed : !!pressed);
      wire.classList.toggle('on', !broken && bit);
      setAttr(cutBtn, 'aria-pressed', broken ? 'true' : 'false');
      setText(cutBtn, broken ? '🔧 Repair the wire' : '✂ Cut the wire');
      const hazard = broken && def.kind === 'no-xio' && outOn;
      setData(el, 'hazard', hazard ? '1' : '0');
      let msg;
      if (def.kind === 'mismatch') {
        msg = broken
          ? 'Wire cut: bit = 0, so this XIO now <b>passes</b> — the motor would run with no one at the button. The pairing is already wrong.'
          : (pressed
            ? 'STOP pressed: NC bit drops to 0, so XIO <b>passes</b> and the motor starts. That is backwards.'
            : 'At rest the NC bit is 1, so XIO <b>blocks</b>. The motor can never start. The contact must match the wiring.');
      } else if (broken) {
        msg = def.kind === 'nc-xic'
          ? 'Wire cut: bit = 0, XIC blocks, motor <b>stops</b>. You notice immediately (it won’t start). That is [[fail-safe]].'
          : 'Wire cut: bit stays 0, XIO still passes, motor <b>keeps running</b>. Pressing STOP does nothing. Dangerous!';
      } else if (pressed) {
        msg = def.kind === 'nc-xic'
          ? 'STOP pressed: bit = 0, XIC blocks, motor OFF.'
          : 'STOP pressed: bit = 1, XIO blocks, motor OFF. Same as the left — in normal use.';
      } else {
        msg = def.kind === 'nc-xic'
          ? 'At rest: bit = 1, XIC passes, motor ON.'
          : 'At rest: bit = 0, XIO passes, motor ON. Behaves the same as the left — until a wire breaks.';
      }
      setHTML(status, LK(msg));
    }
    core.renderRungs(ladderBox, prog, ctx);
    tick();
    return {
      el, tick,
      get broken() { return broken; },
      kind: def.kind
    };
  }

  const left = makeSide(KINDS[0]), right = makeSide(KINDS[1]);
  sides.push(left, right);
  const row = h('div', { class: 'wcmp-sides' }, left.el, right.el);
  const misBtn = h('button', { type: 'button', class: 'btn sm wmismatch', 'data-act': 'mismatch', 'aria-pressed': 'false' }, 'Show mismatch: NC wiring + XIO');
  let mismatch = null;
  const chal = challengeBox(Object.assign({ text: 'Cut the wire on both sides and compare what happens.', cutBoth: true,
    doneText: 'That’s the difference: NC + XIC fails safe. NO + XIO keeps running — and STOP no longer works.' }, spec.challenge || {}));
  const el = h('div', { class: 'wgt wgt-stopcmp', 'data-widget': 'stopcmp', 'data-mismatch': '0' },
    row, h('div', { class: 'wcmp-tools' }, misBtn), chal);

  function sync() {
    st.leftBroken = left.broken;
    st.rightBroken = right.broken;
    st.mismatch = !!mismatch;
    if (chal) chal.check({}, st);
  }
  // wrap ticks so challenge updates (cut toggles already call side.tick)
  misBtn.addEventListener('click', () => {
    if (!mismatch) {
      mismatch = makeSide(MISMATCH);
      row.append(mismatch.el);
      st.mismatch = true;
      misBtn.textContent = 'Hide the mismatch';
      misBtn.setAttribute('aria-pressed', 'true');
      el.dataset.mismatch = '1';
    } else {
      mismatch.el.remove();
      mismatch = null;
      st.mismatch = false;
      misBtn.textContent = 'Show mismatch: NC wiring + XIO';
      misBtn.setAttribute('aria-pressed', 'false');
      el.dataset.mismatch = '0';
    }
    sync();
  });
  onChange = sync;
  sync();
  return { el, start() {}, stop() {}, tick() { sides.forEach((x) => x.tick()); if (mismatch) mismatch.tick(); sync(); } };
}

/* =================== calc (shared calculator card; see calculators.js) =================== */
function calcWidget(spec) {
  const c = LadderCalcs.create(spec.calc, spec.options);
  c.el.classList.add('wgt', 'wgt-calc');
  return { el: c.el, start() {}, stop() {}, compute: c.compute };
}

/* =================== choice (event-driven mini-quiz, e.g. tag naming) =================== */
function choiceWidget(spec) {
  const items = spec.items || [];
  const solved = items.map(() => false);
  const chal = challengeBox(spec.challenge ? Object.assign({}, spec.challenge) : null);
  const el = h('div', { class: 'wgt wgt-choice', 'data-widget': 'choice', 'data-solved': '0', 'data-total': String(items.length) });
  items.forEach((it, idx) => {
    const fb = h('div', { class: 'wch-fb', hidden: true });
    const btns = [];
    const optRow = h('div', { class: 'wch-opts' }, (it.options || []).map((o) => {
      const b = h('button', { type: 'button', class: 'btn sm wch-opt', 'data-ok': o.ok ? '1' : '0', 'aria-pressed': 'false',
        onclick: () => {
          btns.forEach((x) => { x.classList.remove('picked', 'good', 'bad'); x.setAttribute('aria-pressed', 'false'); });
          b.classList.add('picked', o.ok ? 'good' : 'bad');
          b.setAttribute('aria-pressed', 'true');
          fb.hidden = false;
          fb.className = 'wch-fb ' + (o.ok ? 'good' : 'bad');
          fb.innerHTML = LK((o.ok ? '✓ ' : '✗ ') + (o.why || ''));
          solved[idx] = !!o.ok;
          const n = solved.filter(Boolean).length;
          setData(el, 'solved', String(n));
          if (chal && n === items.length) {
            chal.done = true; setData(chal, 'done', '1');
            chal.querySelector('.wchal-ic').textContent = '✅';
            chal.querySelector('.wchal-t').innerHTML = LK((spec.challenge && spec.challenge.doneText) || 'All picked right — nice work!');
          }
        } }, h('code', {}, o.label));
      btns.push(b);
      return b;
    }));
    el.append(h('div', { class: 'wch-item', 'data-idx': String(idx) }, h('div', { class: 'wch-q', html: LK(it.prompt) }), optRow, fb));
  });
  if (chal) el.append(chal);
  return { el, start() {}, stop() {} };
}

const TYPES = { ladder: ladderWidget, device: deviceWidget, io: ioWidget, scan: scanWidget, stopcmp: stopcmpWidget, calc: calcWidget, choice: choiceWidget };
function create(spec) {
  const fn = TYPES[spec && spec.type];
  if (!fn) throw new Error('widgets: unknown widget type ' + (spec && spec.type));
  const w = fn(spec);
  if (spec.caption) w.el.prepend(h('div', { class: 'wcaption', html: LK(spec.caption) }));
  if (spec.tryIt && spec.tryIt.length) w.el.append(h('ul', { class: 'wtry' }, spec.tryIt.map((t) => h('li', { html: LK(t) }))));
  return w;
}
export const LadderWidgets = { create, buildProgram, types: Object.keys(TYPES) };
