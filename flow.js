/* Ladder Lab — learning flow glue: Learn › Quiz › Build stepper, quiz gating, progress in localStorage,
   skip link, pro-tips toggle. Loaded last. Exposes window.LadderTrainer.flow / .quiz / .tips / .rand */
(function () {
'use strict';
const C = window.LadderCore, Tips = window.LadderTips, Quiz = window.LadderQuiz, Learn = window.LadderLearn, Rand = window.LadderRand;
if (!C) return;
const $ = C.$, $$ = C.$$, h = C.h;
const KEY = 'ladderlab.progress.v1';
const STEPS = ['learn', 'quiz', 'build'];

/* ---- progress (localStorage; falls back to memory if storage is blocked) ---- */
let mem = null;
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (_) {}
  return mem || { tips: true };
}
let prog = load();
function save() { mem = prog; try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (_) {} }
const entry = (id) => prog[id] || (prog[id] = { learn: false, passed: false, skipped: false, best: 0, attempts: 0 });
const unlocked = (id) => { const e = entry(id); return !!(e.passed || e.skipped); };

let step = 'learn', inited = false;
const curId = () => C.getScenario();

function renderStepper() {
  const id = curId(), e = entry(id);
  const done = { learn: e.learn || unlocked(id), quiz: e.passed, build: false };
  $$('#stepper button').forEach((b) => {
    const k = b.dataset.step;
    b.classList.toggle('active', k === step);
    b.classList.toggle('done', !!done[k] && k !== step);
    const locked = k === 'build' && !unlocked(id);
    b.classList.toggle('locked', locked);
    b.setAttribute('aria-disabled', locked ? 'true' : 'false');
    b.setAttribute('aria-current', k === step ? 'step' : 'false');
    b.title = locked ? 'Locked: pass the quiz (7 of 8) or use "skip to build"' : '';
  });
  $('#stepper').dataset.step = step;
  const skip = $('#skipBuild'); if (skip) skip.hidden = step === 'build';
  const bar = $('#stepNote');
  if (bar) bar.textContent = step === 'build' ? (e.passed ? 'Quiz passed · ' + e.best + '/' + (Quiz.count(id)) : e.skipped ? 'Quiz skipped' : '') : '';
}

function setStep(next, opts) {
  const id = curId();
  if (STEPS.indexOf(next) < 0) return false;
  if (next === 'build' && !unlocked(id)) { C.toast('🔒 Pass the quiz (7 of 8) to unlock the simulator — or use “skip to build”.'); return false; }
  step = next; document.body.dataset.step = next;
  if (step === 'learn' && next !== 'learn' && Learn.stopAll) Learn.stopAll();
  if (next === 'learn') {
    const body = $('#learnBody'); if (Learn.stopAll) Learn.stopAll(); body.replaceChildren(Learn.build(id));
    body.append(h('div', { class: 'learn-cta' },
      h('button', { type: 'button', class: 'btn primary', id: 'toQuiz', onclick: () => { entry(id).learn = true; save(); setStep('quiz'); } }, 'I\'ve read it — take the quiz →'),
      h('span', { class: 'muted small' }, '8 questions · 7 correct unlocks the simulator')));
  } else if (next === 'quiz') {
    entry(id).learn = true; save();
    Quiz.start(id, {
      onFinish: (r) => { const e = entry(id); e.attempts++; e.best = Math.max(e.best || 0, r.score); if (r.passed) e.passed = true; save(); renderStepper(); },
      onOpenSim: () => setStep('build'), onReview: () => setStep('learn')
    });
  }
  renderStepper();
  if (!(opts && opts.noScroll)) window.scrollTo(0, 0);
  return true;
}

function skipToBuild() { const e = entry(curId()); if (!e.passed) e.skipped = true; save(); setStep('build'); }

function ensureInit() {
  if (inited) return; inited = true;
  Tips.init();
  Quiz.init(C, $('#quizBody'));
  $$('#stepper button').forEach((b) => b.addEventListener('click', () => setStep(b.dataset.step)));
  $('#skipBuild').addEventListener('click', (e) => { e.preventDefault(); skipToBuild(); });
  const tg = $('#tipsToggle');
  tg.checked = prog.tips !== false; Tips.setEnabled(tg.checked);
  tg.addEventListener('change', () => { prog.tips = tg.checked; save(); Tips.setEnabled(tg.checked); C.toast(tg.checked ? 'Pro tips on' : 'Pro tips off'); });
}

C.hooks.onScenario = (id) => {
  ensureInit();
  // Opened as a lesson's build exercise (lessons.js sets C.lessonCtx): the lesson deck + quiz already did Learn/Quiz.
  if (C.lessonCtx && C.lessonCtx.scenario === id) { step = 'build'; document.body.dataset.step = 'build'; renderStepper(); return; }
  if (C.SCENARIOS[id] && C.SCENARIOS[id].io && !Learn.has(id)) { step = 'build'; document.body.dataset.step = 'build'; renderStepper(); return; }   // lesson-only scenario opened directly
  setStep(unlocked(id) ? 'build' : 'learn', { noScroll: true });
};
C.hooks.tip = (name) => { if (step === 'build') Tips.trigger(name); };

const T = window.LadderTrainer || (window.LadderTrainer = {});
T.flow = {
  getStep: () => step, setStep, skip: skipToBuild, unlocked: () => unlocked(curId()),
  progress: () => JSON.parse(JSON.stringify(prog)),
  resetProgress() { prog = { tips: prog.tips !== false }; save(); renderStepper(); }
};
T.quiz = Quiz;
T.tips = Tips;
T.rand = Rand;
})();
