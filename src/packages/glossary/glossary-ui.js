/* Ladder Lab — symbol drawings, glossary search panel, [[term]] links and popovers.
   Exports LadderSymbols and LadderGlossary. Course data is injected with configureGlossary({ terms, lessonTitle })
   (the future packages/glossary: a package never imports course content). */
const CFG = { terms: [], lessonTitle: () => '' };
export function configureGlossary(o) { if (o.terms) CFG.terms = o.terms; if (o.lessonTitle) CFG.lessonTitle = o.lessonTitle; index = null; }
const NS = 'http://www.w3.org/2000/svg';
const s = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const x in a || {}) e.setAttribute(x, a[x]); k.forEach((c) => c != null && e.append(typeof c === 'string' ? document.createTextNode(c) : c)); return e; };
const h = (t, props, ...kids) => {
  const e = document.createElement(t);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ======================= SYMBOLS ======================= */
const L = (x1, y1, x2, y2, extra) => s('line', Object.assign({ x1, y1, x2, y2 }, extra || {}));
const T = (x, y, str, size, extra) => { const t = s('text', Object.assign({ x, y, 'text-anchor': 'middle', 'font-size': size || 12, 'font-weight': 700, 'font-family': 'ui-monospace,monospace', fill: 'currentColor', stroke: 'none' }, extra || {})); t.textContent = str; return t; };
function contact(g, slash) {
  g.append(L(0, 20, 30, 20), L(54, 20, 84, 20), L(30, 6, 30, 34), L(54, 6, 54, 34));
  if (slash) g.append(L(26, 33, 58, 7));
}
function coil(g, letter) {
  g.append(L(0, 20, 31, 20), L(53, 20, 84, 20), s('path', { d: 'M 35 6 Q 22 20 35 34', fill: 'none' }), s('path', { d: 'M 49 6 Q 62 20 49 34', fill: 'none' }));
  if (letter) g.append(T(42, 25, letter, letter.length > 1 ? 9 : 13));
}
function box(g, label, sub) {
  g.append(L(0, 20, 12, 20), L(72, 20, 84, 20), s('rect', { x: 12, y: 3, width: 60, height: 34, rx: 5, fill: 'none' }), T(42, sub ? 19 : 25, label, 13));
  if (sub) g.append(T(42, 32, sub, 8, { 'font-weight': 400 }));
}
function pb(g, nc) {   // electrical pushbutton symbol: two terminals + moving bridge + push actuator
  g.append(L(0, 30, 22, 30), L(62, 30, 84, 30), s('circle', { cx: 24, cy: 30, r: 3, fill: 'currentColor' }), s('circle', { cx: 60, cy: 30, r: 3, fill: 'currentColor' }));
  const by = nc ? 33 : 20;
  g.append(L(18, by, 66, by), L(42, by, 42, 6), L(34, 6, 50, 6));
}
function sw(g, nc) {   // maintained switch: lever
  g.append(L(0, 30, 22, 30), L(62, 30, 84, 30), s('circle', { cx: 24, cy: 30, r: 3, fill: 'currentColor' }), s('circle', { cx: 60, cy: 30, r: 3, fill: 'currentColor' }));
  g.append(nc ? L(24, 30, 64, 34) : L(24, 30, 58, 12));
}
const DRAW = {
  XIC: (g) => contact(g, false), XIO: (g) => contact(g, true),
  OTE: (g) => coil(g, ''), OTL: (g) => coil(g, 'L'), OTU: (g) => coil(g, 'U'), RES: (g) => coil(g, 'RES'),
  ONS: (g) => box(g, 'ONS'), TON: (g) => box(g, 'TON', 'PRE · ACC'), TOF: (g) => box(g, 'TOF', 'PRE · ACC'), RTO: (g) => box(g, 'RTO', 'PRE · ACC'),
  CTU: (g) => box(g, 'CTU', 'PRE · ACC'), CTD: (g) => box(g, 'CTD', 'PRE · ACC'), EQU: (g) => box(g, 'EQU', 'A = B'), GRT: (g) => box(g, 'GRT', 'A > B'), LES: (g) => box(g, 'LES', 'A < B'),
  BRANCH: (g) => { g.append(L(0, 12, 84, 12), L(14, 12, 14, 32), L(70, 12, 70, 32), L(14, 32, 70, 32)); contactMini(g, 34, 12); contactMini(g, 34, 32); },
  RAILS: (g) => { g.append(L(10, 2, 10, 38, { 'stroke-width': 4 }), L(74, 2, 74, 38, { 'stroke-width': 4 }), L(10, 14, 74, 14, { opacity: 0.45 }), L(10, 28, 74, 28, { opacity: 0.45 })); },
  RUNG: (g) => { g.append(L(4, 2, 4, 38, { 'stroke-width': 4 }), L(80, 2, 80, 38, { 'stroke-width': 4 }), L(4, 20, 24, 20), L(24, 12, 24, 28), L(32, 12, 32, 28), L(32, 20, 50, 20), s('path', { d: 'M 54 12 Q 48 20 54 28', fill: 'none' }), s('path', { d: 'M 62 12 Q 68 20 62 28', fill: 'none' }), L(65, 20, 80, 20)); },
  PB_NO: (g) => pb(g, false), PB_NC: (g) => pb(g, true), SW_NO: (g) => sw(g, false), SW_NC: (g) => sw(g, true),
  LAMP: (g) => { g.append(L(0, 20, 28, 20), L(56, 20, 84, 20), s('circle', { cx: 42, cy: 20, r: 14, fill: 'none' }), L(32, 10, 52, 30), L(52, 10, 32, 30)); },
  MOTOR: (g) => { g.append(L(0, 20, 26, 20), L(58, 20, 84, 20), s('circle', { cx: 42, cy: 20, r: 16, fill: 'none' }), T(42, 25, 'M', 14)); },
  HORN: (g) => { g.append(L(0, 20, 24, 20), s('path', { d: 'M24 14 L34 14 L50 4 L50 36 L34 26 L24 26 Z', fill: 'none' }), s('path', { d: 'M56 12 Q62 20 56 28', fill: 'none' }), s('path', { d: 'M62 6 Q72 20 62 34', fill: 'none' })); }
};
function contactMini(g, x, y) { g.append(s('rect', { x: x - 2, y: y - 4, width: 20, height: 8, fill: 'var(--panel, #111826)', stroke: 'none' }), L(x, y - 6, x, y + 6), L(x + 16, y - 6, x + 16, y + 6)); }
const LadderSymbols = {
  keys: Object.keys(DRAW),
  has: (k) => !!DRAW[k],
  svg(key, opts) {
    opts = opts || {};
    const svg = s('svg', { viewBox: '0 0 84 40', class: 'gsym' + (opts.class ? ' ' + opts.class : ''), role: 'img', 'aria-label': (opts.label || key) + ' symbol' });
    const g = s('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    (DRAW[key] || DRAW.XIC)(g);
    svg.append(g);
    return svg;
  }
};
export { LadderSymbols };

/* ======================= GLOSSARY DATA API ======================= */
const RAW = () => CFG.terms;
let index = null;
function buildIndex() {
  index = new Map();
  for (const e of RAW()) {
    [e.id, e.term, ...(e.aka || [])].forEach((k) => { const key = norm(k); if (key && !index.has(key)) index.set(key, e); });
    if (e.expand) { const key = norm(e.expand); if (!index.has(key)) index.set(key, e); }
  }
}
const norm = (x) => String(x || '').toLowerCase().replace(/[“”"’']/g, '').replace(/\s+/g, ' ').trim();
function get(k) { if (!index) buildIndex(); return index.get(norm(k)) || null; }
function all() { return RAW().slice().sort((a, b) => a.term.replace(/[^a-z0-9]/gi, '').localeCompare(b.term.replace(/[^a-z0-9]/gi, ''), 'en', { sensitivity: 'base' })); }
function search(q, cat) {
  const n = norm(q);
  return all().filter((e) => (!cat || cat === 'all' || e.cat === cat) && (!n || [e.id, e.term, e.expand, e.def, e.more, ...(e.aka || [])].some((x) => x && norm(x).includes(n))))
    .sort((a, b) => score(b, n) - score(a, n));
}
function score(e, n) { if (!n) return 0; const t = norm(e.term); return t === n ? 3 : (t.startsWith(n) || norm(e.expand).startsWith(n)) ? 2 : (e.aka || []).some((x) => norm(x) === n) ? 1.5 : 0; }
/* [[term]] or [[shown text|id-or-term]] -> tappable button. Unknown terms get class gl-missing (tests catch it). */
function linkify(html) {
  return String(html == null ? '' : html).replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (m, shown, key) => {
    const e = get(key || shown);
    if (!e) return '<span class="gl gl-missing" title="glossary term not found">' + shown + '</span>';
    return '<button type="button" class="gl" data-term="' + e.id + '" aria-label="' + esc(shown) + ' — show definition">' + shown + '</button>';
  });
}
function add(entry) {   // runtime add (lessons should prefer editing glossary.js so the panel shows it everywhere)
  const arr = CFG.terms;
  const ex = arr.find((x) => x.id === entry.id);
  if (ex) { if (entry.lessons) ex.lessons = Array.from(new Set([...(ex.lessons || []), ...entry.lessons])); } else arr.push(entry);
  index = null;
}

/* ======================= UI ======================= */
const CAT = { all: 'All', symbol: 'Ladder symbols', abbr: 'Abbreviations', device: 'Devices', concept: 'Ideas & terms' };
const lessonTitle = (n) => CFG.lessonTitle(n) || '';
function lessonLinks(e) {
  const wrap = h('div', { class: 'glinks' });
  (e.lessons || []).forEach((n) => wrap.append(h('a', { href: '#lesson/' + n, class: 'glink', title: lessonTitle(n) }, 'see Lesson ' + n)));
  if (e.planned && !(e.lessons || []).includes(e.planned)) wrap.append(h('span', { class: 'glink soon', title: lessonTitle(e.planned) }, 'coming in Lesson ' + e.planned));
  return wrap;
}
function entryCard(e) {
  const card = h('article', { class: 'gentry', id: 'g-' + e.id, 'data-id': e.id, 'data-cat': e.cat });
  const sym = h('div', { class: 'gsymbox' + (e.symbol ? '' : ' none') });
  if (e.symbol) sym.append(LadderSymbols.svg(e.symbol, { label: e.term })); else sym.append(h('span', {}, e.term.replace(/[^A-Za-z0-9/]/g, '').slice(0, 3)));
  const head = h('div', { class: 'ghead' }, h('h3', {}, e.term), e.expand ? h('span', { class: 'gexp' }, '= ' + e.expand) : null, h('span', { class: 'gcat c-' + e.cat }, CAT[e.cat] || e.cat));
  const body = h('div', { class: 'gbody' }, head, h('p', { class: 'gdef', html: linkify(e.def) }), e.more ? h('p', { class: 'gmore', html: linkify(e.more) }) : null,
    e.aka && e.aka.length ? h('p', { class: 'gaka' }, 'Also called: ' + e.aka.filter((a) => norm(a) !== norm(e.term)).slice(0, 5).join(' · ')) : null, lessonLinks(e));
  card.append(sym, body);
  return card;
}
/* renderInto(mount, {focus, compact}) -> renders a full searchable glossary */
function renderInto(mount, opts) {
  opts = opts || {};
  mount.replaceChildren();
  const input = h('input', { type: 'search', class: 'gsearch', placeholder: 'Search terms, symbols, abbreviations… (try “XIC” or “normally”)', 'aria-label': 'Search the glossary', autocomplete: 'off' });
  let cat = 'all';
  const chips = h('div', { class: 'gchips', role: 'group', 'aria-label': 'Filter by category' });
  const list = h('div', { class: 'glist', role: 'list' });
  const count = h('div', { class: 'gcount muted small', 'aria-live': 'polite' });
  Object.keys(CAT).forEach((k) => chips.append(h('button', { type: 'button', class: 'gchip' + (k === cat ? ' on' : ''), 'data-cat': k, onclick: (ev) => { cat = k; chips.querySelectorAll('.gchip').forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); draw(); } }, CAT[k])));
  function draw() {
    const res = search(input.value, cat);
    list.replaceChildren(...res.map(entryCard));
    count.textContent = res.length + ' of ' + RAW().length + ' terms';
    if (!res.length) list.append(h('p', { class: 'muted gnone' }, 'No match. Try a shorter word, or check the spelling.'));
  }
  input.addEventListener('input', draw);
  mount.append(h('div', { class: 'gtools' }, input, chips, count), list);
  draw();
  if (opts.focus) {
    const el = list.querySelector('#g-' + CSS.escape(opts.focus));
    if (el) { el.classList.add('flash'); setTimeout(() => el.scrollIntoView({ block: 'center' }), 30); setTimeout(() => el.classList.remove('flash'), 2200); }
  }
  return { input, list, redraw: draw };
}

/* ---- slide-over panel (reachable from anywhere via the header button) ---- */
let panel = null;
function ensurePanel() {
  if (panel) return panel;
  const body = h('div', { class: 'gpanel-body' });
  panel = h('aside', { class: 'gpanel', id: 'glossPanel', 'aria-label': 'Glossary', hidden: true },
    h('div', { class: 'gpanel-head' }, h('h2', {}, '📖 Glossary'), h('a', { href: '#glossary', class: 'btn sm ghost', onclick: () => closePanel() }, 'Full page'),
      h('button', { type: 'button', class: 'btn sm ghost', id: 'glossClose', 'aria-label': 'Close glossary', onclick: () => closePanel() }, '✕')), body);
  panel.bodyEl = body;
  const scrim = h('div', { class: 'gscrim', id: 'glossScrim', hidden: true, onclick: () => closePanel() });
  document.body.append(scrim, panel);
  panel.scrim = scrim;
  return panel;
}
function openPanel(focusId) {
  const p = ensurePanel(); closePop();
  p.hidden = false; p.scrim.hidden = false; document.body.classList.add('gpanel-open');
  const r = renderInto(p.bodyEl, { focus: focusId });
  if (!focusId) setTimeout(() => { try { r.input.focus({ preventScroll: true }); } catch (_) {} }, 30);
}
function closePanel() { if (!panel) return; panel.hidden = true; panel.scrim.hidden = true; document.body.classList.remove('gpanel-open'); }

/* ---- popover for [[term]] links ---- */
let pop = null, popFor = null;
function closePop() { if (pop) { pop.remove(); pop = null; } if (popFor) { popFor.setAttribute('aria-expanded', 'false'); popFor = null; } }
function showPop(btn) {
  const e = get(btn.dataset.term); if (!e) return;
  if (popFor === btn) return closePop();
  closePop();
  popFor = btn; btn.setAttribute('aria-expanded', 'true');
  pop = h('div', { class: 'gpop', role: 'dialog', 'aria-label': e.term + ' definition', id: 'glossPop' },
    h('div', { class: 'gpop-head' }, e.symbol ? LadderSymbols.svg(e.symbol, { label: e.term }) : null,
      h('div', {}, h('b', {}, e.term), e.expand ? h('div', { class: 'gexp' }, e.expand) : null),
      h('button', { type: 'button', class: 'gpop-x', 'aria-label': 'Close', onclick: closePop }, '×')),
    h('p', { html: linkify(e.def) }),
    h('div', { class: 'gpop-foot' }, lessonLinks(e), h('button', { type: 'button', class: 'btn sm ghost gpop-more', onclick: () => openPanel(e.id) }, 'Open in glossary →')));
  document.body.append(pop);
  const r = btn.getBoundingClientRect(), pw = Math.min(320, window.innerWidth - 16);
  pop.style.width = pw + 'px';
  let left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 8);
  const ph = pop.offsetHeight;
  let top = r.bottom + 8;
  if (top + ph > window.innerHeight - 8 && r.top - ph - 8 > 8) top = r.top - ph - 8;
  pop.style.left = left + 'px'; pop.style.top = Math.max(8, top) + 'px';
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('.gl[data-term]');
  if (t) { ev.preventDefault(); ev.stopPropagation(); showPop(t); return; }
  if (pop && !pop.contains(ev.target)) closePop();
}, true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { if (pop) closePop(); else if (panel && !panel.hidden) closePanel(); } });
window.addEventListener('resize', closePop);
window.addEventListener('scroll', (ev) => { if (pop && !(ev.target && ev.target.nodeType === 1 && pop.contains(ev.target))) closePop(); }, true);
window.addEventListener('hashchange', () => { closePop(); });

export const LadderGlossary = { all, get, search, linkify, add, renderInto, openPanel, closePanel, closePop, showPop, entryCard, categories: CAT,
  count: () => RAW().length, reindex: () => { index = null; } };
