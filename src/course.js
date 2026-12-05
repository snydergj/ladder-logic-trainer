/* Ladder Lab course wiring: the one place that joins the packages (engine, quiz, widgets, glossary, progress)
   with this course's content (lessons, manifest, glossary terms). React views import from here. */
import { CORE as C } from './simulator/simulator.js';
import './simulator/flow.js';                       // Learn › Quiz › Build glue for practice scenarios (registers CORE hooks)
import { LadderQuiz } from './packages/lesson-engine/quiz.js';
import { LadderWidgets } from './packages/widgets/widgets.js';
import { LadderGlossary, configureGlossary } from './packages/glossary/glossary-ui.js';
import { createLessonRegistry, buildScenarioId } from './packages/lesson-engine/registry.js';
import { createLessonProgress } from './packages/progress/lessonProgress.js';
import { LADDER_GLOSSARY } from './content/glossary.js';
import { readyLessons, LESSON_MANIFEST } from './content/lessons/index.js';

export { C, LadderGlossary as G, LadderWidgets as W, LadderQuiz as Quiz };
export const MANIFEST = () => LESSON_MANIFEST;
export const manifestEntry = (n) => LESSON_MANIFEST.find((m) => m.n === n);

configureGlossary({ terms: LADDER_GLOSSARY, lessonTitle: (n) => (manifestEntry(n) || {}).title || '' });

export const registry = createLessonRegistry({ core: C, quiz: LadderQuiz, buildProgram: LadderWidgets.buildProgram });
readyLessons().forEach((L) => registry.register(L));
document.body.dataset.lessonsLoaded = '1';

export const progress = createLessonProgress();
export const lp = progress.lp;
export const isReady = (n) => registry.has(n);
export function updateComplete(n) { const L = registry.get(n); return progress.updateComplete(n, !!(L && L.build)); }

export function fmtDate(d) { try { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); } catch (_) { return d; } }
export const LK = (x) => LadderGlossary.linkify(x);

/* ---- current lesson (read by the test/console hooks) ---- */
export const cur = { n: 0, L: null, i: 0, step: null, widget: null, show: null };
export function clearCur() { Object.assign(cur, { n: 0, L: null, i: 0, step: null, widget: null, show: null }); }

/* ---- lesson build exercise: opens the simulator island with lesson context (imperative, like the simulator) ---- */
const h = C.h, $ = C.$;
export function renderLessonBar(L, justPassed) {
  const bar = $('#lessonBar'); if (!bar) return;
  const p = lp(L.n);
  const nextM = manifestEntry(L.n + 1);
  bar.replaceChildren(
    h('a', { href: '#lesson/' + L.n, class: 'btn sm ghost', id: 'lbBack' }, '← Slides'),
    h('div', { class: 'lb-t' }, h('span', { class: 'kicker' }, 'Lesson ' + L.n + ' · build exercise'), h('b', { html: LK(L.build.title || L.title) })),
    p.build.passed ? h('span', { class: 'lbadge complete', id: 'lbDone' }, justPassed ? '🎉 Lesson complete!' : '✓ Passed') : h('span', { class: 'lbadge progress' }, 'Build it, then press “Grade my circuit”'),
    p.build.passed ? (nextM && isReady(nextM.n) ? h('a', { href: '#lesson/' + nextM.n, class: 'btn sm primary' }, 'Next: Lesson ' + nextM.n + ' →')
      : h('a', { href: '#home', class: 'btn sm primary' }, nextM ? 'Lesson ' + nextM.n + ' arrives ' + fmtDate(nextM.date) + ' · back to lessons' : 'Back to lessons')) : null);
}
export function openBuild(L) {
  const id = buildScenarioId(L);
  if (!C.SCENARIOS[id]) { console.error('Lesson ' + L.n + ' build scenario "' + id + '" is not registered'); return false; }
  C.lessonCtx = { n: L.n, scenario: id };
  document.body.dataset.lesson = String(L.n);
  C.setScenario(id, { noHash: true });
  $('#subTitle').textContent = 'Lesson ' + L.n + ' · build exercise';
  if (L.build.intro) { const b = $('#briefBody'); b.innerHTML = LK(L.build.intro) + b.innerHTML; }
  renderLessonBar(L, false);
  window.scrollTo(0, 0);
  return true;
}
C.hooks.onGraded = (r) => {
  const ctx = C.lessonCtx;
  if (!ctx || document.body.dataset.view !== 'sim' || r.scenario !== ctx.scenario) return;
  const L = registry.get(ctx.n); if (!L) return;
  if (r.ok) {
    const p = lp(L.n); const first = !p.build.passed; p.build.passed = true; progress.save();
    const newly = updateComplete(L.n);
    renderLessonBar(L, newly || first);
    if (newly) C.toast('🎉 Lesson ' + L.n + ' complete!');
  }
};
C.hooks.ownsHash = true;
