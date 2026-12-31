/* Ladder Lab — simulator UI: rung editor, I/O panel, plant, scan loop, grader panel, solution modal.
   Runs on ladder-core (pure engine). Mounted by React (src/views/SimulatorShell.jsx renders the static markup,
   then App calls initSimulator() once). Other modules talk to it through the shared CORE object:
   CORE.hooks.{tip,onScenario,onGraded,onReady,ownsHash} and CORE.lessonCtx. */
import {
  nid, LLM_CONFIG, SCAN_MS, SETTLE_SCANS, mkContact, mkCoil, mkTimer, mkBranch, mkRung, emptyProgram, XIC, XIO, serializeProgram,
  newPhys, newBits, applyPhys, scanProgram, stepPLC, analyze, mkLatch, mkReset, stoppedTimerPower, stopBits, retentiveTags, E, S, solutionSeal, brokenSeal, solutionHorn, brokenHorn,
  SCENARIOS, SCENARIO_ORDER, registerScenario, runChecks, ruleBasedFeedback, getTutorFeedback, gradeSync, engineState
} from '../packages/ladder-core/engine.js';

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
    if (type === 'OTL' || type === 'OTU' || type === 'RES') {   // Lesson 7: latch ‑(L)‑ / unlatch ‑(U)‑ coil; Lesson 11: ‑(RES)‑
      const t = s('text', { x: 42, y: type === 'RES' ? 24 : 25, 'text-anchor': 'middle', fill: '#cfe6ff', 'font-size': type === 'RES' ? 9 : 13, 'font-weight': 700, 'font-family': 'ui-monospace,monospace', stroke: 'none', class: 'coil-letter' });
      t.textContent = type === 'RES' ? 'RES' : type === 'OTL' ? 'L' : 'U';
      svg.append(t);
    }
  } else if (kind === 'timer') {
    const t = s('text', { x: 42, y: 25, 'text-anchor': 'middle', fill: '#cfe6ff', 'font-size': 13, 'font-weight': 700, 'font-family': 'ui-monospace,monospace', stroke: 'none' });
    t.textContent = type === 'TOF' || type === 'RTO' ? type : 'TON';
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
let curId = 'seal';   // mirrored into engineState.cur by setScenario()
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
  const isOut = (t) => t === 'OTE' || t === 'OTL' || t === 'OTU' || t === 'RES' || t === 'TON' || t === 'TOF' || t === 'RTO';
  const outNames = sc().palette.filter(isOut).join(', ');
  if (area === 'out') {
    if (tool === 'OTE' || tool === 'OTL' || tool === 'OTU') { list.splice(idx, 0, tool === 'OTE' ? mkCoil(sc().coilTags.length === 1 ? sc().coilTags[0] : '') : mkLatch(tool, sc().coilTags.length === 1 ? sc().coilTags[0] : '')); trig = 'place_coil'; }
    else if (tool === 'RES') { list.splice(idx, 0, mkReset((sc().timerTags || [])[0] || (sc().counterTags || [])[0] || 'T1')); trig = 'place_coil'; }
    else if (tool === 'TON' || tool === 'TOF' || tool === 'RTO') { list.splice(idx, 0, mkTimer(sc().timerTags[0] || 'T1', 1000, 'ms', tool)); trig = 'ton'; }
    else return toast('Only output instructions (' + (outNames === 'OTE, TON' ? 'OTE, TON' : outNames.replace(/, ([^,]*)$/, ' or $1')) + ') go in the output area at the right end of the rung.');
  } else {
    if (tool === 'OTE' || tool === 'OTL' || tool === 'OTU' || tool === 'RES') return toast('Output coils go at the right end of the rung, in the output slot.');
    if (tool === 'TON' || tool === 'TOF' || tool === 'RTO') return toast('Timers are outputs: drop the ' + tool + ' in the output slot at the right end of the rung.');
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
    const ttl = s('text', { x: 52, y: 17, class: 'ttl' }); ttl.textContent = c.type === 'TOF' || c.type === 'RTO' ? c.type : 'TON';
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
  const svg = symbolSVG('coil', c.type);
  const el = h('div', { class: 'cell coil' + (c.type === 'OTL' || c.type === 'OTU' ? ' latch' : ''), 'data-id': c.id, 'data-type': c.type || 'OTE' }, tagSelect(c, c.type === 'RES' ? [...(sc().timerTags || []), ...(sc().counterTags || [])] : sc().coilTags, ctx), svg, h('div', { class: 'instr' }, c.type || 'OTE'));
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
  const outsAvail = sc().palette.filter((t) => ['OTE', 'OTL', 'OTU', 'RES', 'TON', 'TOF', 'RTO'].includes(t));
  const pillText = outsAvail.length > 1 ? '+ output (' + outsAvail.join(' / ') + ')' : '+ output (OTE)';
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
    sd(ref.rl, 'p', v01(P && !P.stopped));
    sd(ref.orail, 'p', v01(p && p.out));
    if (ref.slotOut) sd(ref.slotOut, 'p', v01(p && p.out));
  }
}
function renderEditor() {
  renderRungs($('#rungs'), program, mainCtx);
  applyPower(mainCtx, running && !replaying ? lastP : (!running && !replaying ? stoppedTimerPower(program, live.bits) : null));
  updateTimerRow(live.bits);
}

/* ---- I/O panel + plant ---- */
function firstTimer() { for (const r of program.rungs) for (const o of r.outputs) if (o.kind === 'timer') return o; return null; }
function updateTimerRow(bits) {
  const t = firstTimer(), pre = t ? t.preset : null, acc = bits['T1.ACC'] || 0;
  const tn = t && (t.type === 'TOF' || t.type === 'RTO') ? t.type : 'TON';
  const emptyName = (sc().palette || []).includes('RTO') ? 'RTO' : 'TON';
  $('#tmrLabel').textContent = t ? tn + ' · preset ' + fmtS(pre) + ' s' : emptyName + ' · not placed yet';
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
  (io.internal || []).forEach((m) => {
    box.append(h('div', { class: 'io-row mem dyn', 'data-internal': m.tag },
      h('div', { class: 'io-label' }, h('code', {}, m.tag), h('span', {}, m.desc || 'internal memory bit')),
      h('div', { class: 'memtxt' }, m.note || 'no wire · inside PLC'),
      h('div', { class: 'bit', 'data-bit': m.tag }, h('i'), h('b', {}, '0'))));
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
  if (sc().timerTags && sc().timerTags.length) updateTimerRow(bits);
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
    live.bits = stopBits(program, live.bits, newBits()); lastP = null; applyPhys(live.phys, live.bits);   // PLC in STOP: outputs, memory and timers cleared — except bits latched by OTL/OTU (retentive, Lesson 7)
    if (!replaying) { applyPower(mainCtx, stoppedTimerPower(program, live.bits)); updateIO(live.bits, live.phys); }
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
    OTL: ['coil', 'OTL', 'Output latch · sets the bit, it stays ON'],
    OTU: ['coil', 'OTU', 'Output unlatch · clears the bit'],
    TON: ['timer', 'TON', 'On-delay timer'],
    TOF: ['timer', 'TOF', 'Off-delay timer'],
    RTO: ['timer', 'RTO', 'Retentive timer · remembers its time'],
    RES: ['coil', 'RES', 'Reset · clears a timer or counter'],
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
  curId = id; engineState.cur = id;
  if (!programs[id]) programs[id] = emptyProgram();
  program = programs[id];
  live.phys = newPhys(); live.bits = newBits(); lastP = null; lastGrade = null; setArmed(null);
  const S_ = sc();
  $('#subTitle').textContent = S_.title;
  $('#briefBody').innerHTML = S_.brief;
  $('#keysHint').innerHTML = S_.keys;
  $$('[data-for]').forEach((el) => { if (el.closest('#solModal')) return; el.hidden = !el.dataset.for.split(' ').includes(id); });
  const tmrRow = $('#tmrLabel') && $('#tmrLabel').closest('.io-row');
  if (tmrRow && S_.timerTags && S_.timerTags.length) tmrRow.hidden = false;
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
export function initSimulator() {
  if (CORE.ready) return;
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
export const LadderTrainer = {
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
  models: { solutionSeal, brokenSeal, solutionHorn, brokenHorn, mkContact, mkCoil, mkLatch, mkTimer, mkBranch, mkRung },
  setRunning, getBits: () => ({ ...live.bits }), registerScenario,
  press: (tag, v) => { live.phys[tag] = v !== false; applyPhys(live.phys, live.bits); updateIO(live.bits, live.phys); }
};

Object.assign(CORE, { $, $$, h, s, symbolSVG, renderRungs, applyPower, scanProgram, newBits, newPhys, applyPhys, stepPLC, SCAN_MS, SCENARIOS, SCENARIO_ORDER, toast, setScenario, getScenario: () => curId,
  registerScenario, runChecks, gradeSync, setRunning, isRunning: () => running, loadProgram: (p) => loadProgram(p), emptyProgram,
  dsl: { S, E, XIC, XIO, mkContact, mkCoil, mkTimer, mkBranch, mkRung },
  models: { mkContact, mkCoil, mkLatch, mkReset, mkTimer, mkBranch, mkRung }, stopBits, retentiveTags, stoppedTimerPower });


export { CORE };
