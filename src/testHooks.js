/* Console / test hooks. App code never reads these globals: modules import each other. They are kept so the
   headless test suite (tests/verify.cjs) and a curious learner in DevTools can drive the app, with the same names
   the plain-JS app used. */
import { CORE, LadderTrainer } from './simulator/simulator.js';
import { LadderGlossary, LadderSymbols } from './packages/glossary/glossary-ui.js';
import { LadderCalcs } from './packages/calculators/calculators.js';
import { LadderWidgets } from './packages/widgets/widgets.js';
import { LadderQuiz } from './packages/lesson-engine/quiz.js';
import { PASS } from './packages/lesson-engine/registry.js';
import { LADDER_GLOSSARY } from './content/glossary.js';
import { registry, progress, MANIFEST, cur } from './course.js';

export function installHooks({ route, show, refresh }) {
  const lessons = {
    register: (L) => { const r = registry.register(L); refresh(); return r; },
    lessons: () => registry.list(), get: (n) => registry.get(n), manifest: MANIFEST,
    progress: () => progress.snapshot(), resetProgress() { progress.reset(); refresh(); },
    isLoaded: () => true, onLoaded: (f) => f(),
    current: () => (cur.L ? { n: cur.n, slide: cur.i + 1, step: cur.step, total: cur.L.slides.length } : null),
    show, widget: () => cur.widget || null, route, PASS,
  };
  Object.assign(window, {
    LadderTrainer, LadderCore: CORE, LadderLessons: lessons, LadderGlossary, LadderSymbols, LadderCalcs, LadderWidgets, LadderQuiz,
    LADDER_GLOSSARY, LADDER_LESSON_MANIFEST: MANIFEST(),
  });
}
