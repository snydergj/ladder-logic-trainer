/* Ladder Lab — shared calculators (style guide v1.1, section 8). Self-contained: no dependency on app.js, no globals except
   window.LadderCalcs. Same ids / class names as the other Labs: `.calc`, `.calc-result`, `.calc-invalid`, `data-calc="<id>"`.
   Implemented here: `timer-preset` (the one Ladder needs). Others in the shared set (ohms, loop-scale, fla, vdrop) are added the
   same way when a lesson needs them: register a factory in REG and nothing else changes.
   Usage: LadderCalcs.create('timer-preset') -> { el, compute(inputs) }   or a slide widget { type: 'calc', calc: 'timer-preset' }. */
(function () {
'use strict';
const h = (t, props, ...kids) => {
  const e = document.createElement(t);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const fmt = (n) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(6)));
let uid = 0;

/* ---------- pure maths (exported for tests) ---------- */
const timerPreset = {
  // base in seconds per count; give exactly one of seconds / preset
  fromSeconds(base, seconds) { return Math.round(seconds / base); },
  fromPreset(base, preset) { return preset * base; },
  validate(base, seconds, preset, mode) {
    if (!(base > 0)) return 'Pick a time base.';
    if (mode === 'time') { if (!(seconds >= 0) || !isFinite(seconds)) return 'Enter a time of 0 or more seconds.'; if (Math.round(seconds / base) > 2147483647) return 'That is too many counts for a timer preset.'; }
    else { if (!(preset >= 0) || !isFinite(preset) || !Number.isInteger(preset)) return 'A preset is a whole number of counts (0 or more).'; }
    return '';
  }
};

/* ---------- timer-preset card ---------- */
function timerPresetCalc(opts) {
  opts = opts || {};
  const id = 'calc' + (++uid);
  const bases = [['0.001', '0.001 s (1 ms)'], ['0.01', '0.01 s (10 ms)'], ['0.1', '0.1 s'], ['1', '1 s']];
  const tag = opts.tag || 'T1';
  const sel = h('select', { id: id + '-base', 'aria-label': 'Time base' }, bases.map(([v, l]) => h('option', { value: v }, l)));
  const tIn = h('input', { id: id + '-t', type: 'number', inputmode: 'decimal', min: '0', step: 'any', 'aria-label': 'Desired time in seconds' });
  const pIn = h('input', { id: id + '-p', type: 'number', inputmode: 'numeric', min: '0', step: '1', 'aria-label': 'Preset in counts' });
  const out = h('div', { class: 'calc-result', 'data-calc-result': '', 'aria-live': 'polite' });
  const eq = h('p', { class: 'calc-eq' });
  const field = (label, inEl, unit) => h('label', { class: 'calc-field', for: inEl.id }, h('span', {}, label), h('span', { class: 'calc-in' }, inEl, h('em', {}, unit)));
  const reset = h('button', { type: 'button', class: 'btn sm ghost', 'data-act': 'calc-reset' }, 'Reset');
  const el = h('div', { class: 'calc', 'data-calc': 'timer-preset', 'data-mode': 'time' },
    h('h4', {}, 'Timer preset and time base'),
    h('p', { class: 'calc-what' }, 'Finds the preset count for a wait time, or the wait time for a preset. Values shown are examples.'),
    h('div', { class: 'calc-fields' }, field('Time base', sel, 'per count'), field('Desired time', tIn, 'seconds'), field('Preset (' + tag + '.PRE)', pIn, 'counts')),
    out, eq, h('div', { class: 'calc-foot' }, reset));
  let mode = 'time';   // which field the learner typed last = the input; the other one is the result
  function compute() {
    const base = parseFloat(sel.value);
    const seconds = parseFloat(tIn.value), preset = pIn.value === '' ? NaN : Number(pIn.value);
    const have = mode === 'time' ? tIn.value !== '' : pIn.value !== '';
    el.dataset.mode = mode;
    if (!have) { out.className = 'calc-result'; out.textContent = 'Type a time or a preset.'; eq.textContent = ''; return null; }
    const bad = timerPreset.validate(base, seconds, preset, mode);
    if (bad) { out.className = 'calc-result calc-invalid'; out.textContent = bad; eq.textContent = ''; return null; }
    let res;
    if (mode === 'time') { const pre = timerPreset.fromSeconds(base, seconds); const real = timerPreset.fromPreset(base, pre); pIn.value = String(pre);
      res = { preset: pre, seconds: real };
      out.className = 'calc-result calc-ok';
      out.innerHTML = '<code>' + tag + '.PRE = ' + pre + '</code> counts → waits <b>' + fmt(real) + ' s</b>' + (Math.abs(real - seconds) > 1e-9 ? ' <span class="calc-warn">(rounded to a whole count)</span>' : ''); }
    else { const sec = timerPreset.fromPreset(base, preset); tIn.value = fmt(sec);
      res = { preset, seconds: sec };
      out.className = 'calc-result calc-ok';
      out.innerHTML = '<code>' + tag + '.PRE = ' + preset + '</code> counts → waits <b>' + fmt(sec) + ' s</b>'; }
    eq.textContent = 'time = preset × time base   ·   preset = time ÷ time base   ·   ' + tag + '.ACC counts up from 0 to ' + tag + '.PRE';
    return res;
  }
  tIn.addEventListener('input', () => { mode = 'time'; compute(); });
  pIn.addEventListener('input', () => { mode = 'preset'; compute(); });
  sel.addEventListener('change', compute);
  reset.addEventListener('click', () => { sel.value = '0.01'; tIn.value = '3'; mode = 'time'; compute(); });
  sel.value = '0.01'; tIn.value = '3'; compute();   // example: 3 s at 0.01 s per count = preset 300
  return { el, compute, start() {}, stop() {} };
}

const REG = { 'timer-preset': timerPresetCalc };
function create(id, opts) { const f = REG[id]; if (!f) throw new Error('calculators: unknown calculator "' + id + '" (available: ' + Object.keys(REG).join(', ') + ')'); return f(opts); }
window.LadderCalcs = { create, ids: () => Object.keys(REG), math: { timerPreset } };
})();
