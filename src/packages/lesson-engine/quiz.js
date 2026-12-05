/* Ladder Lab — Quiz step. 8 questions per scenario: multiple choice, "which symbol is this", and
   "will the motor run?" with a tiny rung diagram (answers are computed by the real scan engine).
   Immediate feedback + explanation. 8 questions, 7 or more correct passes. Question and answer order are shuffled every attempt.
   Exports LadderQuiz (the future lesson-engine <QuizView>). init(core, mount) passes in the simulator CORE. */
import { Rand } from './rand.js';
import { LadderWidgets } from '../widgets/widgets.js';
import { LadderGlossary, LadderSymbols } from '../glossary/glossary-ui.js';
/* Style guide v1.1: every quiz is exactly 8 questions and 7 correct answers pass. */
const QUIZ_LENGTH = 8, PASS_MARK = 7;
const PASS_RATIO = PASS_MARK / QUIZ_LENGTH;
let C = null;                       // LadderCore
const R = () => Rand;
const letters = 'ABCD';

const SYM = { XIC: 'XIC — examine if closed', XIO: 'XIO — examine if open', OTE: 'OTE — output energize (coil)', TON: 'TON — timer on-delay', BRANCH: 'A branch (OR)' };
const symQ = (id, type, correct, others, explain) => ({ id, type: 'symbol', prompt: 'Which instruction is this symbol?', sym: type,
  options: [correct, ...others].map((k, i) => ({ text: SYM[k], correct: i === 0 })), explain });
const mcq = (id, prompt, good, bad, explain) => ({ id, type: 'mcq', prompt, options: [{ text: good, correct: true }, ...bad.map((t) => ({ text: t, correct: false }))], explain });
/* "will it run?" — correctness comes from the scan engine itself */
function runQ(id, prompt, build, bits, target, chipTags, explainYes, explainNo) {
  const prog = build();
  const b = Object.assign(C.newBits(), bits);
  const before = Object.assign({}, b);
  const P = C.scanProgram(prog, b, 50);
  const yes = !!b[target];
  return { id, type: 'run', prompt, prog, P, target, chips: chipTags.map((t) => ({ tag: t, val: before[t] ? 1 : 0 })), result: { tag: target, val: yes ? 1 : 0 },
    options: [{ text: 'Yes — ' + target + ' turns ON', correct: yes }, { text: 'No — ' + target + ' stays OFF', correct: !yes }], explain: yes ? explainYes : explainNo };
}

/* ---- data-driven banks (lessons). registerBank(id, items, meta)
   items: [{type:'mcq', prompt, answer, wrong:[...], explain}
           {type:'symbol', symbol:'XIC', prompt?, answer, wrong:[...], explain}       (symbol = LadderSymbols key)
           {type:'run', prompt, rungs:[compact rung spec], bits:{TAG:1}, target, show:[tags], explainYes, explainNo}]
   meta: {title, unlockText, passTitle, passText, failText, openLabel, reviewLabel, backLabel} */
const BANKS = {};
function fromData(it, i, id) {
  const qid = it.id || (id + '-q' + (i + 1));
  if (it.type === 'mcq') return mcq(qid, it.prompt, it.answer, it.wrong, it.explain);
  if (it.type === 'symbol') return { id: qid, type: 'symbol', prompt: it.prompt || 'Which instruction is this symbol?', sym: it.symbol, symKey: it.symbol,
    options: [{ text: it.answer, correct: true }, ...it.wrong.map((t) => ({ text: t, correct: false }))], explain: it.explain };
  if (it.type === 'run') {
    const build = () => LadderWidgets.buildProgram(it.rungs);
    const bits = {}; Object.keys(it.bits || {}).forEach((k) => { bits[k] = typeof it.bits[k] === 'number' && !/\.ACC$/.test(k) ? !!it.bits[k] : it.bits[k]; });
    return runQ(qid, it.prompt, build, bits, it.target, it.show || Object.keys(it.bits || {}), it.explainYes, it.explainNo);
  }
  throw new Error('quiz: unknown question type ' + it.type);
}
function questions(scId) {
  if (BANKS[scId]) return BANKS[scId].items.map((it, i) => fromData(it, i, scId));
  const M = C.models, XIC = (t) => M.mkContact('XIC', t), XIO = (t) => M.mkContact('XIO', t);
  const coil = (t) => M.mkCoil(t);
  if (scId === 'horn') {
    return [
      symQ('h-sym-ton', 'TON', 'TON', ['OTE', 'XIC', 'BRANCH'], 'The labelled box is a <b>TON</b> (timer on-delay). Unlike a contact, it sits at the right end of the rung, like a coil, and has a preset (PRE) and an accumulator (ACC).'),
      mcq('h-dn', 'What does the bit <code>T1.DN</code> mean?', 'The timer is done: ACC has reached PRE', ['The timer is currently counting', 'The rung driving the timer is true', 'The timer was disabled by the operator'],
        '<b>DN = done</b>: ACC ≥ PRE. <b>TT</b> is "timer timing" (counting) and <b>EN</b> is "enabled" (rung true). Use DN for what happens <i>after</i> the delay.'),
      mcq('h-tt', 'Which bit is on <i>only while the timer is counting</i> (ACC below PRE)?', 'T1.TT (timer timing)', ['T1.DN (done)', 'T1.PRE (preset)', 'MOTOR'],
        '<b>TT</b> is true from the moment the rung goes true until ACC reaches PRE, then it falls and DN rises. That makes TT perfect for a warning horn.'),
      mcq('h-reset', 'A TON is at 2.0 s of a 3.0 s preset when its rung goes false. What happens?', 'ACC resets to 0 and DN stays off', ['ACC holds at 2.0 s and continues later', 'DN turns on anyway', 'The timer keeps counting in the background'],
        'A TON <b>forgets</b>: it only counts while its rung stays true. When the rung drops, ACC returns to 0 (and DN and TT turn off). A timer that holds its value is a retentive timer (RTO).'),
      runQ('h-run-dn', 'Rung: <code>T1.DN</code> → <code>MOTOR</code>. The timer was started 1.2 s ago and its preset is 3.0 s. Will MOTOR be on?',
        () => ({ rungs: [M.mkRung([XIC('T1.DN')], [coil('MOTOR')])] }), { 'T1.TT': true, 'T1.EN': true, 'T1.DN': false, 'T1.ACC': 1200 }, 'MOTOR', ['T1.EN', 'T1.TT', 'T1.DN'],
        'DN is off until ACC reaches PRE.', 'ACC (1.2 s) is still below PRE (3.0 s), so <code>T1.DN</code> = 0 and the contact blocks power. The motor waits — that is exactly the delay we want.'),
      runQ('h-run-tt', 'Rung: <code>T1.TT</code> → <code>HORN</code>. Same timer, 1.2 s into a 3.0 s count. Will the horn sound?',
        () => ({ rungs: [M.mkRung([XIC('T1.TT')], [coil('HORN')])] }), { 'T1.TT': true, 'T1.EN': true, 'T1.DN': false, 'T1.ACC': 1200 }, 'HORN', ['T1.EN', 'T1.TT', 'T1.DN'],
        'The timer is timing, so <code>T1.TT</code> = 1 and the contact passes power: the horn sounds for the whole delay, then stops when DN takes over.', 'TT is on while counting.'),
      mcq('h-seal', 'Rung 1 latches <code>RUN_REQ</code> from START. Which contact goes in parallel with START to seal it in?', 'A contact of <code>RUN_REQ</code> itself (the output\'s own bit)', ['A contact of <code>MOTOR</code>', 'A contact of <code>T1.DN</code>', 'A contact of <code>HORN</code>'],
        'A seal-in always uses the <b>output\'s own bit</b>. Once RUN_REQ is on, its own contact keeps feeding the rung after START is released. STOP goes in series to break it.'),
      mcq('h-stop', 'The timer is counting (horn sounding) and the operator presses STOP. What happens to ACC?', 'RUN_REQ drops, the TON rung goes false, so ACC resets to 0 and the horn stops', ['ACC pauses and resumes on the next START', 'ACC keeps counting until DN, then the motor stops', 'Nothing: STOP only affects the motor'],
        'STOP opens the rung that holds RUN_REQ, so the timer\'s rung goes false and the TON resets. No DN means the motor never starts, and the horn rung (TT) drops too.')
    ];
  }
  const sealRung = () => ({ rungs: [M.mkRung([XIC('STOP_PB'), M.mkBranch([[XIC('START_PB')], [XIC('MOTOR')]])], [coil('MOTOR')])] });
  return [
    symQ('s-sym-xic', 'XIC', 'XIC', ['XIO', 'OTE', 'BRANCH'], 'Two plain bars <code>| |</code> are an <b>XIC</b> (examine if closed): it passes power when its bit is <b>1</b>.'),
    symQ('s-sym-xio', 'XIO', 'XIO', ['XIC', 'OTE', 'BRANCH'], 'The <b>slash</b> means NOT: <b>XIO</b> (examine if open) passes power when its bit is <b>0</b>.'),
    symQ('s-sym-ote', 'OTE', 'OTE', ['XIC', 'XIO', 'BRANCH'], 'The round bracket is the <b>OTE</b> (output energize) coil. It turns its bit on while power reaches it, and off when power is lost — no memory.'),
    mcq('s-scan', 'In what order does the PLC solve the program on every scan?', 'Top to bottom, one rung at a time, each rung left to right — then it repeats', ['Bottom to top, right to left', 'Only the rung whose input just changed', 'All rungs at the same instant'],
      'The scan reads inputs, solves rungs <b>top to bottom, left to right</b>, writes outputs, and loops again in a few milliseconds. Because it is ordered, a later rung sees what an earlier rung did.'),
    runQ('s-run-simple', 'Rung: <code>STOP_PB</code> (XIC) → <code>START_PB</code> (XIC) → <code>MOTOR</code>. STOP is a normally-closed button nobody is touching. The operator holds START. Will MOTOR turn on?',
      () => ({ rungs: [M.mkRung([XIC('STOP_PB'), XIC('START_PB')], [coil('MOTOR')])] }), { STOP_PB: true, START_PB: true, MOTOR: false }, 'MOTOR', ['STOP_PB', 'START_PB'],
      'An NC STOP button reads <b>1</b> when untouched, so its XIC passes power. START is held (1), so both contacts pass and the coil energizes. Series contacts = AND.', 'Check the NC STOP bit.'),
    runQ('s-run-seal', 'The motor is running. The operator lets go of START and does not touch STOP. Will MOTOR stay on?',
      sealRung, { STOP_PB: true, START_PB: false, MOTOR: true }, 'MOTOR', ['STOP_PB', 'START_PB', 'MOTOR'],
      'That is the <b>seal-in</b>: START is 0, but MOTOR\'s own contact (bit = 1) in parallel with it still passes power, so the coil holds itself on.', 'The MOTOR contact should hold it on.'),
    runQ('s-run-stop', 'The motor is running and the operator presses STOP (NC) while START is released. Will MOTOR stay on?',
      sealRung, { STOP_PB: false, START_PB: false, MOTOR: true }, 'MOTOR', ['STOP_PB', 'START_PB', 'MOTOR'],
      'STOP should win.', 'Pressing an NC button <b>opens</b> it, so <code>STOP_PB</code> = 0 and its XIC blocks power for the whole rung. The coil drops, and so does the seal-in contact — the motor stays off until a fresh START.'),
    mcq('s-nc', 'A STOP push button is wired normally-closed (NC). How should the ladder examine it, and why?', 'XIC — the bit is 1 at rest, so power flows until STOP is pressed (or the wire breaks)', ['XIO — because a STOP button should be "open"', 'XIC — because the button is normally open', 'XIO — because pressing it makes the bit 1'],
      'NC buttons read <b>1 at rest</b> and <b>0 when pressed or when the wire fails</b>. XIC passes at 1, so pressing STOP or losing the wire stops the motor: fail-safe. XIO would block the rung at rest and the motor could never start.')
  ];
}

/* ---- state ---- */
let st = null, root = null, hooks = {}, homeRoot = null;
const LK = (x) => LadderGlossary.linkify(x);
const meta = () => (BANKS[st.scId] && BANKS[st.scId].meta) || {};
const total = () => st.qs.length;
const need = () => Math.min(PASS_MARK, total());

function start(scId, o) {
  const prevRoot = root;
  if (o) root = o.mount || homeRoot;
  if (prevRoot && prevRoot !== root) prevRoot.replaceChildren();   // only one live quiz in the DOM (ids are shared)
  hooks = o || hooks;
  const qs = R().shuffle(questions(scId)).map((q) => Object.assign({}, q, { options: R().shuffle(q.options) }));
  st = { scId, qs, i: 0, score: 0, answers: [], answered: false, done: false };
  render();
}
function el(t, props, ...kids) {
  const html = props && props.html; if (html != null) { props = Object.assign({}, props); delete props.html; }
  const e = C.h(t, props, ...kids); if (html != null) e.innerHTML = html; return e;
}

function figure(q) {
  if (q.type === 'symbol' && q.symKey && LadderSymbols.has(q.symKey)) { const w = el('div', { class: 'qsym' }); w.append(LadderSymbols.svg(q.symKey)); return w; }
  if (q.type === 'symbol') { const w = el('div', { class: 'qsym' }); w.append(C.symbolSVG(q.sym === 'BRANCH' ? 'branch' : q.sym === 'TON' ? 'timer' : q.sym === 'OTE' ? 'coil' : 'contact', q.sym)); return w; }
  if (q.type === 'run') {
    const box = el('div', { class: 'qrung', id: 'qRung' });
    q.ctx = { readonly: true }; C.renderRungs(box, q.prog, q.ctx); C.applyPower(q.ctx, null);
    return box;
  }
  return null;
}
function render() {
  root.replaceChildren();
  if (st.done) return renderResults();
  const q = st.qs[st.i];
  const bar = el('div', { class: 'qbar' }, el('i', { style: 'width:' + Math.round((st.i / total()) * 100) + '%' }));
  root.append(el('div', { class: 'qhead' }, el('h2', {}, meta().title || ('Quiz · ' + C.SCENARIOS[st.scId].tab)), el('span', { class: 'qcount', id: 'qCount' }, 'Question ' + (st.i + 1) + ' of ' + total()),
    el('span', { class: 'qscore' }, 'Score ' + st.score)), bar);
  const card = el('div', { class: 'qcard', 'data-qid': q.id, 'data-qtype': q.type });
  card.append(el('p', { class: 'qprompt', html: LK(q.prompt) }));
  const f = figure(q); if (f) card.append(f);
  const opts = el('div', { class: 'qopts', role: 'group', 'aria-label': 'Answers' });
  q.options.forEach((o, k) => opts.append(el('button', { type: 'button', class: 'qopt', 'data-i': k, onclick: () => answer(k) }, el('b', {}, letters[k]), el('span', { html: LK(o.text) }))));
  card.append(opts, el('div', { class: 'qfb', id: 'qFb', hidden: true }));
  root.append(card);
  root.append(el('div', { class: 'qfoot' }, el('button', { type: 'button', class: 'btn sm ghost', id: 'qReview', onclick: () => hooks.onReview && hooks.onReview() }, meta().backLabel || '← back to the reading')));
}
function answer(k) {
  if (!st || st.answered) return;
  const q = st.qs[st.i]; st.answered = true;
  const ok = !!q.options[k].correct;
  if (ok) st.score++;
  st.answers.push({ id: q.id, ok, picked: q.options[k].text });
  root.querySelectorAll('.qopt').forEach((b, i) => { b.disabled = true; if (q.options[i].correct) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); });
  root.querySelector('.qscore').textContent = 'Score ' + st.score;
  const fb = root.querySelector('#qFb'); fb.hidden = false; fb.className = 'qfb ' + (ok ? 'good' : 'bad');
  fb.append(el('div', { class: 'qverdict' }, ok ? '✓ Correct!' : '✗ Not quite.'), el('p', { html: LK(q.explain) }));
  if (q.type === 'run') {
    C.applyPower(q.ctx, q.P);     // reveal the power flow now that they have answered
    fb.append(el('div', { class: 'qchips' }, ...q.chips.map((c) => el('span', { class: 'qchip ' + (c.val ? 'on' : 'off') }, c.tag + ' = ' + c.val)),
      el('span', { class: 'qchip arrow' }, '→'), el('span', { class: 'qchip res ' + (q.result.val ? 'on' : 'off') }, q.result.tag + ' = ' + q.result.val)));
  }
  const last = st.i === total() - 1;
  fb.append(el('button', { type: 'button', class: 'btn primary', id: 'qNext', onclick: next }, last ? 'See results →' : 'Next question →'));
  const nb = root.querySelector('#qNext'); if (nb && nb.scrollIntoView) { try { nb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} }
}
function next() {
  if (st.i < total() - 1) { st.i++; st.answered = false; render(); window.scrollTo(0, 0); return; }
  st.done = true;
  const pct = st.score / total();
  st.passed = st.score >= need();
  if (hooks.onFinish) hooks.onFinish({ scId: st.scId, score: st.score, total: total(), passed: st.passed, pct });
  render(); window.scrollTo(0, 0);
}
function renderResults() {
  const pct = Math.round((st.score / total()) * 100);
  const wrong = st.answers.map((a, i) => ({ a, q: st.qs[i] })).filter((x) => !x.a.ok);
  const card = el('div', { class: 'qresult ' + (st.passed ? 'pass' : 'fail'), id: 'qResult' },
    el('div', { class: 'qbig' }, st.score + ' / ' + total(), el('small', {}, pct + '%')),
    el('h3', {}, st.passed ? (meta().passTitle || '🎉 Passed — the simulator is unlocked') : 'Not quite there yet'),
    el('p', {}, st.passed ? (meta().passText || 'Nice work. Head to the editor and build the circuit; the tutor will grade it.')
      : 'You need ' + need() + ' of ' + total() + ' to ' + (meta().unlockText || 'unlock the simulator') + '. ' + (meta().failText || 'Review the reading, then retry — the questions and answers are reshuffled.')));
  const actions = el('div', { class: 'qactions' });
  if (st.passed) actions.append(el('button', { type: 'button', class: 'btn primary', id: 'qOpenSim', onclick: () => hooks.onOpenSim && hooks.onOpenSim() }, meta().openLabel || 'Open the simulator →'));
  else actions.append(el('button', { type: 'button', class: 'btn primary', id: 'qReviewBtn', onclick: () => hooks.onReview && hooks.onReview() }, meta().reviewLabel || '← Review the reading'));
  actions.append(el('button', { type: 'button', class: 'btn', id: 'qRetry', onclick: () => start(st.scId) }, st.passed ? 'Retake quiz' : 'Retry quiz (shuffled)'));
  card.append(actions);
  if (wrong.length) {
    card.append(el('h4', {}, 'Worth another look'));
    wrong.forEach((w) => card.append(el('div', { class: 'qmiss' }, el('p', { html: LK(w.q.prompt) }),
      el('p', { class: 'ans' }, el('b', {}, 'Answer: '), el('span', { html: LK((w.q.options.find((o) => o.correct) || {}).text) })), el('p', { class: 'why', html: LK(w.q.explain) }))));
  }
  root.append(card);
}

export const LadderQuiz = {
  PASS_RATIO, QUIZ_LENGTH, PASS_MARK,
  init(core, mount) { C = core; root = mount; homeRoot = mount; },
  registerBank(id, items, m) { BANKS[id] = { items, meta: m || {} }; },
  hasBank: (id) => !!BANKS[id],
  start, need: () => st ? need() : 0,
  /* test helpers */
  order: () => st ? st.qs.map((q) => q.id) : [],
  optionOrder: () => st ? st.qs.map((q) => q.options.map((o) => o.text)) : [],
  correctIndex: () => st && !st.done ? st.qs[st.i].options.findIndex((o) => o.correct) : -1,
  state: () => st ? { scId: st.scId, i: st.i, score: st.score, total: total(), done: st.done, passed: !!st.passed } : null,
  count: (scId) => questions(scId).length
};
