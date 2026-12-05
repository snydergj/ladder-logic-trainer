/* Ladder Lab — Learn step: infographic-style reading page.
   Figures are drawn as SVG with the same look as the editor (bars, coils, green power flow).
   Exposes window.LadderLearn.build(scenarioId) -> DOM node. No dependencies. */
(function () {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const s = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const x in a || {}) e.setAttribute(x, a[x]); k.forEach((c) => c != null && e.append(typeof c === 'string' ? document.createTextNode(c) : c)); return e; };
const h = (t, props, ...kids) => {
  const e = document.createElement(t);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const cls = (b, on) => b + (on ? ' on' : '');
const wire = (x1, x2, y, on) => s('line', { x1, y1: y, x2, y2: y, class: cls('fw', on) });
const vwire = (x, y1, y2, on) => s('line', { x1: x, y1, x2: x, y2, class: cls('fw', on) });
const txt = (x, y, str, c, anchor) => { const t = s('text', { x, y, class: c || 'ft', 'text-anchor': anchor || 'middle' }); t.textContent = str; return t; };

/* contact drawn at x (84 wide), centre line y. o: {inOn,outOn,closed,tag} */
function contact(x, y, type, o) {
  const bc = 'fb' + (o.outOn ? ' on' : (o.closed ? ' closed' : ''));
  const els = [wire(x, x + 30, y, o.inOn), wire(x + 54, x + 84, y, o.outOn),
    s('line', { x1: x + 30, y1: y - 14, x2: x + 30, y2: y + 14, class: bc }), s('line', { x1: x + 54, y1: y - 14, x2: x + 54, y2: y + 14, class: bc })];
  if (type === 'XIO') els.push(s('line', { x1: x + 26, y1: y + 13, x2: x + 58, y2: y - 13, class: bc }));
  if (o.tag) els.push(txt(x + 42, y - 22, o.tag, 'ft'));
  if (!o.noType) els.push(txt(x + 42, y + 31, type, 'fs'));
  return els;
}
function coil(x, y, o) {
  const bc = 'fb' + (o.on ? ' on' : '');
  const els = [s('circle', { cx: x + 42, cy: y, r: 14, class: 'flamp' + (o.on ? ' on' : '') }),
    wire(x, x + 31, y, o.inOn), wire(x + 53, x + 84, y, o.on),
    s('path', { d: 'M ' + (x + 35) + ' ' + (y - 14) + ' Q ' + (x + 22) + ' ' + y + ' ' + (x + 35) + ' ' + (y + 14), class: bc, fill: 'none' }),
    s('path', { d: 'M ' + (x + 49) + ' ' + (y - 14) + ' Q ' + (x + 62) + ' ' + y + ' ' + (x + 49) + ' ' + (y + 14), class: bc, fill: 'none' })];
  if (o.tag) els.push(txt(x + 42, y - 22, o.tag, 'ft'));
  els.push(txt(x + 42, y + 31, o.label || 'OTE', 'fs'));
  return els;
}
const rail = (x, y1, y2, on) => s('line', { x1: x, y1, x2: x, y2, class: cls('frail', on) });
const svgOf = (w, hgt, kids) => { const v = s('svg', { viewBox: '0 0 ' + w + ' ' + hgt, class: 'fsvg', role: 'img' }); kids.flat(Infinity).forEach((k) => v.append(k)); return v; };
const panel = (svg, cap, badge) => h('div', { class: 'fpanel' }, svg, h('div', { class: 'cap' }, badge ? h('b', { class: 'badge ' + badge[0] }, badge[1]) : null, ' ', cap));
const row = (...p) => h('div', { class: 'figrow' }, p);

/* ===== figures ===== */
const F = {};
F.rails = () => row(h('div', { class: 'fpanel wide1' }, svgOf(320, 130, [
  rail(22, 14, 104, true), rail(298, 14, 104, false),
  wire(22, 60, 56, true), contact(60, 56, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'SWITCH' }),
  wire(144, 192, 56, true), coil(192, 56, { inOn: true, on: true, tag: 'LAMP' }), wire(276, 298, 56, true),
  txt(22, 122, 'L1 · power rail', 'fl', 'start'), txt(298, 122, 'L2 · return rail', 'fl', 'end'), txt(160, 14, 'power flows  →', 'fl')
]), h('div', { class: 'cap' }, 'Logic is drawn between the rails.')));
F.rung = () => row(h('div', { class: 'fpanel wide1' }, svgOf(360, 140, [
  rail(18, 10, 80, true), rail(342, 10, 80, false),
  wire(18, 30, 44, true), contact(30, 44, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'DOOR_CLOSED' }),
  contact(114, 44, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'BUTTON' }), wire(198, 226, 44, true),
  coil(226, 44, { inOn: true, on: true, tag: 'LIGHT' }), wire(310, 342, 44, true),
  s('path', { d: 'M34 86 v8 h160 v-8', class: 'fbracket' }), txt(114, 112, 'IF  these are true (conditions)', 'fl'),
  s('path', { d: 'M230 86 v8 h76 v-8', class: 'fbracket' }), txt(268, 112, 'THEN  do this (output)', 'fl')
]), h('div', { class: 'cap' }, 'One rung = one rule.')));
F.scan = () => {
  const rungs = [38, 74, 110].map((y, i) => [wire(30, 300, y, false), s('rect', { x: 100, y: y - 9, width: 26, height: 18, rx: 3, class: 'fbox' }), s('circle', { cx: 250, cy: y, r: 9, class: 'fbox' }),
    s('circle', { cx: 12, cy: y, r: 10, class: 'fnum' }), txt(12, y + 4, String(i + 1), 'fnumt')]);
  return row(h('div', { class: 'fpanel wide1' }, svgOf(340, 160, [
    rail(30, 22, 122, false), rail(300, 22, 122, false), rungs,
    [38, 74, 110].map((y) => s('path', { d: 'M34 ' + y + ' H296', class: 'fscan', 'marker-end': 'url(#lahead)', fill: 'none' })),
    s('path', { d: 'M296 38 L34 74 M296 74 L34 110', class: 'fscan link', fill: 'none' }),
    s('path', { d: 'M310 118 Q334 118 334 74 Q334 30 310 30', class: 'fscan loop', 'marker-end': 'url(#lahead)', fill: 'none' }),
    txt(170, 142, '① read inputs  →  ② solve rungs  →  ③ write outputs  ↻', 'fl')
  ]), h('div', { class: 'cap' }, 'Left → right, then top → bottom, then repeat.')));
};
F.xic = () => row(
  panel(svgOf(170, 80, [wire(0, 43, 36, true), contact(43, 36, 'XIC', { inOn: true, outOn: false, closed: false, tag: 'bit = 0' }), wire(127, 170, 36, false)]), 'blocks power', ['off', 'bit 0']),
  panel(svgOf(170, 80, [wire(0, 43, 36, true), contact(43, 36, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'bit = 1' }), wire(127, 170, 36, true)]), 'passes power', ['on', 'bit 1']));
F.xio = () => row(
  panel(svgOf(170, 80, [wire(0, 43, 36, true), contact(43, 36, 'XIO', { inOn: true, outOn: true, closed: true, tag: 'bit = 0' }), wire(127, 170, 36, true)]), 'passes power', ['on', 'bit 0']),
  panel(svgOf(170, 80, [wire(0, 43, 36, true), contact(43, 36, 'XIO', { inOn: true, outOn: false, closed: false, tag: 'bit = 1' }), wire(127, 170, 36, false)]), 'blocks power', ['off', 'bit 1']));
F.ote = () => row(
  panel(svgOf(170, 80, [wire(0, 43, 36, false), coil(43, 36, { inOn: false, on: false, tag: 'MOTOR' }), wire(127, 170, 36, false)]), 'no power → coil OFF', ['off', 'bit 0']),
  panel(svgOf(170, 80, [wire(0, 43, 36, true), coil(43, 36, { inOn: true, on: true, tag: 'MOTOR' }), wire(127, 170, 36, true)]), 'power arrives → coil ON', ['on', 'bit 1']));
F.series = () => row(
  panel(svgOf(280, 80, [contact(0, 36, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'A' }), contact(84, 36, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'B' }), coil(168, 36, { inOn: true, on: true, tag: 'OUT' }), wire(252, 280, 36, true)]), 'A and B true → output ON', ['on', 'AND']),
  panel(svgOf(280, 80, [contact(0, 36, 'XIC', { inOn: true, outOn: true, closed: true, tag: 'A' }), contact(84, 36, 'XIC', { inOn: true, outOn: false, closed: false, tag: 'B' }), coil(168, 36, { inOn: false, on: false, tag: 'OUT' }), wire(252, 280, 36, false)]), 'B false → power stops', ['off', 'AND']));
const branchPanel = (aOn, bOn, cap, badge) => {
  const any = aOn || bOn;
  return panel(svgOf(280, 118, [
    wire(0, 12, 28, true), vwire(12, 28, 88, true),
    wire(12, 20, 28, true), contact(20, 28, 'XIC', { inOn: true, outOn: aOn, closed: aOn, tag: 'A', noType: true }),
    wire(12, 20, 88, true), contact(20, 88, 'XIC', { inOn: true, outOn: bOn, closed: bOn, tag: 'B', noType: true }),
    vwire(116, 28, 88, any), wire(104, 116, 28, aOn), wire(104, 116, 88, bOn),
    wire(116, 150, 28, any), coil(150, 28, { inOn: any, on: any, tag: 'OUT' }), wire(234, 280, 28, any)
  ]), cap, badge);
};
F.branch = () => row(branchPanel(false, true, 'B true → output ON (A not needed)', ['on', 'OR']), branchPanel(false, false, 'neither true → output OFF', ['off', 'OR']));
const sealPanel = (stopOn, startOn, motorContactClosed, pathOn, coilOn, cap, badge) => {
  const inBr = stopOn;
  const topOut = inBr && startOn, botOut = inBr && motorContactClosed;
  const any = topOut || botOut;
  return panel(svgOf(330, 126, [
    wire(0, 4, 32, true),
    contact(4, 32, 'XIC', { inOn: true, outOn: stopOn, closed: stopOn, tag: 'STOP_PB', noType: true }),
    vwire(92, 32, 90, inBr), wire(88, 96, 32, inBr), wire(88, 96, 90, inBr),
    contact(96, 32, 'XIC', { inOn: inBr, outOn: topOut, closed: startOn, tag: 'START_PB', noType: true }),
    contact(96, 90, 'XIC', { inOn: inBr, outOn: botOut, closed: motorContactClosed, tag: 'MOTOR', noType: true }),
    vwire(184, 32, 90, any), wire(180, 184, 32, topOut), wire(180, 184, 90, botOut),
    wire(184, 214, 32, any), coil(214, 32, { inOn: any, on: any, tag: 'MOTOR', label: '' }), wire(298, 330, 32, any),
    s('text', { x: 138, y: 120, class: 'fs', 'text-anchor': 'middle' }, document.createTextNode('seal-in contact'))
  ]), cap, badge);
};
F.seal = () => row(
  sealPanel(true, true, false, true, true, 'START held → coil ON', ['on', '① press START']),
  sealPanel(true, false, true, true, true, 'MOTOR\'s own contact carries the power → the seal-in', ['on', '② release START']),
  sealPanel(false, false, true, false, false, 'STOP opens the loop → everything drops', ['off', '③ press STOP']));
/* push-button pictograms */
function pb(kind, pressed) {
  const closed = kind === 'NC' ? !pressed : pressed;
  const bit = closed ? 1 : 0;
  const arm = closed ? s('line', { x1: 26, y1: 74, x2: 134, y2: 74, class: 'fw on thick' }) : s('line', { x1: 26, y1: 74, x2: 112, y2: 48, class: 'fw thick' });
  const kids = [s('circle', { cx: 26, cy: 74, r: 5, class: 'fterm' }), s('circle', { cx: 134, cy: 74, r: 5, class: 'fterm' }), arm,
    wire(0, 21, 74, true), wire(139, 160, 74, closed),
    s('line', { x1: 80, y1: 14, x2: 80, y2: pressed ? 52 : 36, class: 'fplunger' }), s('rect', { x: 56, y: pressed ? 6 : 2, width: 48, height: 12, rx: 5, class: 'fbtn' }),
    txt(80, 104, 'bit = ' + bit, 'ft')];
  return svgOf(160, 112, kids);
}
F.ncno = () => row(
  panel(pb('NO', false), 'NO at rest: contact open', ['off', 'bit 0']),
  panel(pb('NO', true), 'NO pressed: contact closes', ['on', 'bit 1']),
  panel(pb('NC', false), 'NC at rest: contact closed', ['on', 'bit 1']),
  panel(pb('NC', true), 'NC pressed: contact opens', ['off', 'bit 0']));
const stopPanel = (bit, cap, badge, broken) => panel(svgOf(200, 90, [
  wire(0, 58, 40, true), contact(58, 40, 'XIC', { inOn: true, outOn: !!bit, closed: !!bit, tag: 'STOP_PB = ' + bit }), wire(142, 200, 40, !!bit),
  broken ? txt(30, 46, '✕', 'fbad big') : null].filter(Boolean)), cap, badge);
F.stopxic = () => row(
  stopPanel(1, 'untouched: bit 1 → XIC passes', ['on', 'rest']),
  stopPanel(0, 'pressed: bit 0 → rung drops', ['off', 'pressed']),
  stopPanel(0, 'wire breaks: bit 0 → stops (fail-safe)', ['off', 'fault'], true));
F.ton = () => row(h('div', { class: 'fpanel wide1' }, svgOf(340, 150, [
  wire(0, 70, 62, true), txt(36, 50, 'rung true', 'fl'),
  s('rect', { x: 70, y: 20, width: 160, height: 104, rx: 10, class: 'ftbox on' }),
  txt(150, 46, 'TON', 'fttl'), txt(150, 64, 'Timer  T1', 'fl'),
  txt(86, 92, 'PRE', 'fl', 'start'), txt(214, 92, '3.0 s', 'fmono', 'end'),
  txt(86, 112, 'ACC', 'fl', 'start'), txt(214, 112, '1.2 s', 'fmono amber', 'end'),
  wire(230, 246, 62, true),
  s('rect', { x: 246, y: 22, width: 62, height: 24, rx: 6, class: 'fchip on' }), txt(277, 39, 'EN', 'fchipt'),
  s('rect', { x: 246, y: 54, width: 62, height: 24, rx: 6, class: 'fchip tt' }), txt(277, 71, 'TT', 'fchipt'),
  s('rect', { x: 246, y: 86, width: 62, height: 24, rx: 6, class: 'fchip' }), txt(277, 103, 'DN', 'fchipt off'),
  txt(318, 39, '✓', 'fgood'), txt(318, 71, '✓', 'fgood')
]), h('div', { class: 'cap' }, 'Snapshot: 1.2 s into a 3.0 s timer — EN and TT are on, DN is still off.')));
F.timing = () => row(h('div', { class: 'fpanel wide1' }, svgOf(340, 196, [
  txt(4, 36, 'EN', 'fl', 'start'), txt(4, 76, 'TT', 'fl', 'start'), txt(4, 116, 'DN', 'fl', 'start'), txt(4, 170, 'ACC', 'fl', 'start'),
  s('line', { x1: 96, y1: 22, x2: 96, y2: 182, class: 'fdash' }), s('line', { x1: 174, y1: 22, x2: 174, y2: 182, class: 'fdash' }), s('line', { x1: 252, y1: 22, x2: 252, y2: 182, class: 'fdash' }),
  s('polyline', { points: '40,42 96,42 96,26 252,26 252,42 332,42', class: 'ftrace en', fill: 'none' }),
  s('polyline', { points: '40,82 96,82 96,66 174,66 174,82 332,82', class: 'ftrace tt', fill: 'none' }),
  s('polyline', { points: '40,122 174,122 174,106 252,106 252,122 332,122', class: 'ftrace dn', fill: 'none' }),
  s('polyline', { points: '40,176 96,176 174,146 252,146 252,176 332,176', class: 'ftrace acc', fill: 'none' }),
  txt(213, 140, 'ACC = PRE', 'fl'),
  txt(92, 14, '① rung true', 'fl', 'end'), txt(174, 14, '② ACC = PRE', 'fl'), txt(258, 14, '③ rung false', 'fl', 'start')
]), h('div', { class: 'cap' }, 'Time runs left → right. Short blips never reach DN.')));
F.reset = () => row(h('div', { class: 'fpanel wide1' }, svgOf(340, 150, [
  txt(4, 30, 'EN', 'fl', 'start'), txt(4, 70, 'DN', 'fl', 'start'), txt(4, 118, 'ACC', 'fl', 'start'),
  s('line', { x1: 40, y1: 92, x2: 332, y2: 92, class: 'fdash' }), txt(336, 90, 'PRE', 'fl', 'end'),
  s('polyline', { points: '40,36 96,36 96,20 150,20 150,36 332,36', class: 'ftrace en', fill: 'none' }),
  s('polyline', { points: '40,76 332,76', class: 'ftrace dn', fill: 'none' }),
  s('polyline', { points: '40,120 96,120 150,104 150,120 332,120', class: 'ftrace acc', fill: 'none' }),
  txt(160, 56, 'rung drops early → ACC resets to 0', 'fbad', 'start'), txt(160, 146, 'DN never turns on', 'fl', 'start')
]), h('div', { class: 'cap' }, 'A TON forgets: it only counts while its rung stays true.')));
F.horn4 = () => h('div', { class: 'chain' },
  ...[['1', 'Latch', 'START + seal-in → RUN_REQ'], ['2', 'Time', 'RUN_REQ → TON T1 (3 s)'], ['3', 'Warn', 'T1.TT → HORN'], ['4', 'Run', 'T1.DN → MOTOR']].flatMap((c, i, a) => [
    h('div', { class: 'link' }, h('i', {}, c[0]), h('b', {}, c[1]), h('span', {}, c[2])), i < a.length - 1 ? h('div', { class: 'arrow' }, '→') : null]));

/* ===== content ===== */
const BASIC = [
  { id: 'rails', fig: 'rails', title: 'Power rails', short: 'The two vertical lines: logic lives between them.',
    text: 'The two vertical lines are the <b>power rails</b>. Ladder logic is drawn between them, like the rungs of a ladder. We picture "power" flowing from the left rail to the right: if power can reach the output, the conditions were met.',
    analogy: 'The two wires feeding a lamp — power goes out on one, through the switch and the lamp, and returns on the other.' },
  { id: 'rung', fig: 'rung', title: 'Rungs', short: 'One rung = one rule: IF conditions THEN output.',
    text: 'One horizontal line is a <b>rung</b>, and each rung is one rule. <b>Contacts</b> on the left ask questions (conditions). The <b>output</b> on the right does something when the answers work out.',
    analogy: 'A sentence: "IF the door is closed AND the button is pressed, THEN turn on the light."' },
  { id: 'scan', wide: true, fig: 'scan', title: 'The scan: left → right, top → bottom', short: 'The PLC loops forever: read inputs, solve rungs, write outputs.',
    text: 'A PLC never "finishes". It repeats a loop in a few milliseconds: <b>① read all inputs</b>, <b>② solve each rung</b> — rung 1 first, then 2, then 3, each left to right — then <b>③ write the outputs</b>. Order matters: a later rung can see what an earlier rung just did.',
    analogy: 'A night watchman walking the same round all night: check every door (inputs), decide, flip the switches (outputs), start again.' },
  { id: 'xic', fig: 'xic', title: 'XIC — Examine If Closed', short: 'Passes power when its bit is 1 (true).',
    text: 'Asks one question: <b>is this bit ON (1)?</b> If yes it passes power; if the bit is 0 it blocks. Drawn as two bars <code>| |</code>. It is the contact you will use most.',
    analogy: 'A gate that must be shut to let current across — like a light switch that is flipped ON.' },
  { id: 'xio', fig: 'xio', title: 'XIO — Examine If Open', short: 'Passes power when its bit is 0 (false). The slash means NOT.',
    text: 'The opposite of XIC: it passes power when the bit is <b>OFF (0)</b>. The slash means "NOT". Use it for "only if this is <i>not</i> happening", like "run only when the fault bit is off".',
    analogy: 'A "do not disturb" sign — you may go in only when the sign is not hanging on the door.' },
  { id: 'ote', fig: 'ote', title: 'OTE — Output Energize (the coil)', short: 'Turns its bit ON while power reaches it, OFF the moment it does not.',
    text: 'The <b>coil</b> <code>( )</code> turns its bit ON while power reaches it and OFF the instant power is lost. It has <b>no memory</b>. That bit then drives something real: a motor contactor, a lamp, a horn.',
    analogy: 'A lamp: lit only while current flows. Remove the current and it is dark immediately.' },
  { id: 'series', fig: 'series', title: 'Series = AND', short: 'Contacts in one line: ALL must be true.',
    text: 'Contacts placed one after another on the same line are in <b>series</b>. Power only gets through if <b>every</b> one is passing — that is AND logic.',
    analogy: 'A row of turnstiles: you only reach the end if every one lets you through.' },
  { id: 'branch', fig: 'branch', title: 'Branches = OR', short: 'Parallel paths: ANY path can energize the rung.',
    text: 'A <b>branch</b> gives power more than one way through. If <b>any</b> path is passing, power continues — that is OR logic. It lets you add alternatives, like a second start button, and it is how we build a seal-in.',
    analogy: 'Two doors into the same room — either door gets you inside.' },
  { id: 'seal', wide: true, fig: 'seal', title: 'Seal-in (latching)', short: 'The output\'s own contact beside START holds the rung true after release.',
    text: 'A START button is <b>momentary</b> — it only gives a brief pulse. To keep running, put a contact of the <b>output\'s own bit</b> (here <code>MOTOR</code>) in parallel with START. Once the coil is on, that contact keeps feeding the rung even after START is released. <b>STOP goes in series</b> with everything so it breaks the loop.',
    analogy: 'Pushing a door open and kicking a wedge under it. You walk away and it stays open — until someone pulls the wedge out (STOP).' },
  { id: 'ncno', wide: true, fig: 'ncno', title: 'Field devices: NO vs NC', short: 'NO = open at rest (bit 0). NC = closed at rest (bit 1).',
    text: '<b>NO (normally open)</b> is open at rest and closes when pressed: bit is <b>0</b> at rest, <b>1</b> when pressed — typical START buttons. <b>NC (normally closed)</b> is closed at rest and opens when pressed: bit is <b>1</b> at rest, <b>0</b> when pressed — typical STOP buttons, overload relays and guard switches.',
    analogy: 'NO is a doorbell: nothing happens until you push. NC is a string holding a spring-loaded flap shut: pull or cut the string and the flap opens.' },
  { id: 'stopxic', wide: true, fig: 'stopxic', title: 'Why STOP is XIC on an NC button', short: 'NC button → bit is 1 at rest → XIC passes until STOP is pressed (or the wire breaks).',
    text: 'The contact in the program matches the <b>bit you want to see</b>, not the label on the button: <b>XIC = pass when the bit is 1</b>, <b>XIO = pass when the bit is 0</b>. An NC STOP is closed at rest, so its bit is already 1 — that is why the rung uses XIC. Press STOP on both live circuits below: they behave the same in normal use. Then cut a wire. <b>NC + XIC fails safe</b> (the motor stops and you notice immediately). <b>NO + XIO keeps running</b>, and pressing STOP does nothing — dangerous. The mismatch toggle (NC wiring + XIO) shows the motor can never start: the contact must match the wiring. Use NC + XIC for stops, overloads and guard “OK” signals. NO + XIO is only for non-critical signals, or existing wiring you cannot change (document it). Real E-stops are hardwired safety relays, not just a PLC rung.',
    analogy: 'A dead-man\'s rope: the lamp stays on only while the rope is intact. Cut it, or let it fray through, and the lamp goes out safely.',
    widget: { type: 'stopcmp' },
    link: { href: '#lesson/1/s/stop-wiring', label: 'Open the Lesson 1 slide (interactive comparison) →' } }
];
const TIMER = [
  { id: 'ton', fig: 'ton', title: 'TON — Timer On-Delay', short: '',
    text: 'A <b>TON</b> waits before turning something on. While its rung is <b>true</b> it counts up. When the count reaches the preset it is <b>done</b>. If the rung goes false at any point, the timer <b>resets to zero</b>. A timer is an <i>output</i> instruction: it sits at the right end of the rung like a coil.',
    analogy: 'An egg timer that resets to zero the moment you pick it up: it only counts while you leave it alone.' },
  { id: 'preacc', fig: null, title: 'PRE and ACC', short: '', widget: { type: 'calc', calc: 'timer-preset' },
    text: '<b>PRE</b> (preset) is how long to wait — enter it in <b>ms or s</b> (3 s = 3000 ms; check the units on a real PLC!). <b>ACC</b> (accumulated) is how long the timer has counted so far. ACC climbs from 0 up to PRE and then stops at PRE. In the simulator you can watch ACC live on the timer and in Live I/O.',
    analogy: 'PRE is the number you dial on a kitchen timer. ACC is how much time has already ticked away on the dial.' },
  { id: 'bits', fig: null, title: 'EN, TT and DN: three status bits', short: '',
    text: 'Every timer has bits you can use as contacts: <b><code>T1.EN</code></b> — enabled (the rung is true). <b><code>T1.TT</code></b> — timer timing (counting, ACC &lt; PRE). <b><code>T1.DN</code></b> — done (ACC ≥ PRE). Use <code>T1.TT</code> for "while waiting" actions like a warning horn, and <code>T1.DN</code> for "after the wait" actions like starting the motor.',
    analogy: 'EN is the timer being switched on, TT is the ticking, DN is the "ding".' },
  { id: 'timing', wide: true, fig: 'timing', title: 'Timing diagram', short: '',
    text: 'Read left to right: ① the rung turns true, so EN and TT go high and ACC starts climbing. ② ACC reaches PRE: TT falls, DN rises and ACC holds at PRE. ③ The rung goes false: EN, DN and ACC all drop back to zero together.',
    analogy: 'A "hold to confirm" button on a touchscreen: keep holding for the full time and it fires; let go early and it starts over.' },
  { id: 'reset', wide: true, fig: 'reset', title: 'The reset rule', short: '',
    text: 'If the rung drops before ACC reaches PRE, the TON <b>resets</b> and DN never turns on. That is why STOP must drop the rung that enables the timer: pressing STOP clears ACC and DN, so the motor drops and nothing restarts until a fresh START.',
    analogy: 'Press-and-hold the elevator "door close" button for 3 seconds: let go at 2 and the count starts over.' },
  { id: 'horn4', wide: true, fig: 'horn4', title: 'Putting it together: the warning horn', short: '',
    text: 'The four rungs of this scenario: <b>latch</b> a run request from START (with a seal-in and STOP), <b>time</b> 3 seconds with a TON enabled by that request, sound the <b>horn</b> while the timer is timing, then run the <b>motor</b> when the timer is done. STOP drops the request, which resets the timer and drops everything.',
    analogy: 'A truck\'s backup beeper: it beeps first, and only then does the truck start moving.' }
];

const live = [];
function stopAll() { live.forEach((w) => { try { w.stop(); } catch (_) {} }); live.length = 0; }
function card(sec, n, compact) {
  const c = h('article', { class: 'lcard' + (sec.wide ? ' wide' : '') + (compact ? ' compact' : ''), 'data-sec': sec.id });
  c.append(h('div', { class: 'lhead' }, h('span', { class: 'lnum' }, String(n)), h('h3', {}, sec.title)));
  if (sec.fig && F[sec.fig]) c.append(h('div', { class: 'fig' }, F[sec.fig]()));
  if (compact) c.append(h('p', { class: 'ltext' }, sec.short));
  else {
    c.append(h('p', { class: 'ltext', html: sec.text }));
    if (sec.widget && window.LadderWidgets) {
      try {
        const w = window.LadderWidgets.create(sec.widget);
        c.append(h('div', { class: 'learn-widget' }, w.el));
        live.push(w);
        w.start();
      } catch (e) { console.error('learn widget failed:', e); }
    }
    if (sec.link) c.append(h('p', { class: 'lmore' }, h('a', { href: sec.link.href }, sec.link.label)));
    c.append(h('p', { class: 'lanalogy' }, h('b', {}, '🧠 Analogy · '), sec.analogy));
  }
  return c;
}
function defs() {
  const v = s('svg', { width: 0, height: 0, style: 'position:absolute' });
  const d = s('defs'); const m = s('marker', { id: 'lahead', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
  m.append(s('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#ffb020' })); d.append(m); v.append(d); return v;
}

function build(scId) {
  stopAll();
  const root = h('div', { class: 'learn' });
  root.append(defs());
  const isHorn = scId === 'horn';
  root.append(h('div', { class: 'learn-hero' },
    h('div', {}, h('h2', {}, isHorn ? 'Before you build: timers (TON)' : 'Before you build: the symbols'),
      h('p', {}, isHorn ? 'A quick recap of the basics, then the new part: how an on-delay timer works. About 3 minutes, then a short quiz.'
        : 'Six minutes of reading saves an hour of confusion. Every symbol you will place in the editor, with a real-world picture for each. Then a short quiz opens the simulator.')),
    h('div', { class: 'legend' }, h('span', { class: 'lg on' }, 'green = power / true'), h('span', { class: 'lg off' }, 'grey = no power / false'), h('span', { class: 'lg closed' }, 'blue = contact closed but unpowered'))));
  if (isHorn) {
    root.append(h('h3', { class: 'lsection' }, 'Quick recap (from scenario 1)'));
    const g = h('div', { class: 'lgrid recap' });
    ['xic', 'xio', 'ote', 'series', 'branch', 'seal', 'stopxic'].forEach((id, i) => g.append(card(BASIC.find((b) => b.id === id), i + 1, true)));
    root.append(g);
    root.append(h('h3', { class: 'lsection' }, 'New: timers'));
    const g2 = h('div', { class: 'lgrid' });
    TIMER.forEach((t, i) => g2.append(card(t, i + 1)));
    root.append(g2);
  } else {
    const g = h('div', { class: 'lgrid' });
    BASIC.forEach((b, i) => g.append(card(b, i + 1)));
    root.append(g);
  }
  return root;
}
window.LadderLearn = { build, stopAll, has: (id) => id === 'seal' || id === 'horn', content: { BASIC, TIMER } };
})();
