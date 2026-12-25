/* Lesson registry: validates lesson data, registers each lesson's quiz bank and (data-driven) build scenario.
   Lessons are plain data (curriculum/LESSON_FORMAT.md). The engine is injected (core = simulator CORE,
   quiz = LadderQuiz, buildProgram = widgets' compact-rung builder), so this file can move into packages/lesson-engine. */
export const QUIZ_LENGTH = 8, PASS_MARK = 7, PASS = PASS_MARK / QUIZ_LENGTH;   // style guide v1.1: 8 questions, 7 to pass

/* Light schema check (schemaVersion 1). Throws with a readable message; the content test runs it on every lesson file. */
export function validateLesson(L) {
  const errs = [];
  if (!L || typeof L !== 'object') throw new Error('lesson: not an object');
  if (!Number.isInteger(L.n) || L.n < 1) errs.push('n must be a positive integer');
  if (!L.title) errs.push('title is required');
  if (!Array.isArray(L.slides) || !L.slides.length) errs.push('slides must be a non-empty array');
  else L.slides.forEach((s, i) => { if (!s.title) errs.push('slide ' + (i + 1) + ' needs a title'); });
  if (L.quiz && (!Array.isArray(L.quiz.questions) || L.quiz.questions.length !== QUIZ_LENGTH)) errs.push('quiz must have exactly ' + QUIZ_LENGTH + ' questions');
  if (errs.length) throw new Error('Lesson ' + (L.n || '?') + ': ' + errs.join('; '));
  return true;
}

export function createLessonRegistry({ core, quiz, buildProgram }) {
  const LESSONS = {};
  function scenarioFromData(n, d) {
    const D = core.dsl;
    const prog = (x) => (typeof x === 'function' ? x : Array.isArray(x) ? () => buildProgram(x) : undefined);
    const checks = d.checks.map((c) => Array.isArray(c.steps) && c.steps.length && !('expects' in c.steps[0])
      ? Object.assign({}, c, { steps: c.steps.map((st, k) => D.S(st.key || (c.id + '_' + (k + 1)), st.label, st.set || {},
          Object.keys(st.expect || {}).map((t) => D.E(t, st.expect[t])), Object.assign({}, st.ms != null ? { ms: st.ms } : {}, st.setup ? { setup: true } : {}, st.waitFor ? { waitFor: st.waitFor } : {}))) })
      : c);
    const out = Object.assign({ lesson: n }, d, { checks, solution: prog(d.solution) });
    if (d.broken) out.broken = prog(d.broken);
    return out;
  }
  function register(L) {
    if (!L || !L.n || !Array.isArray(L.slides) || !L.slides.length) throw new Error('LadderLessons.register: lesson needs n and slides');
    LESSONS[L.n] = L;
    if (L.quiz && L.quiz.questions) {
      quiz.registerBank('lesson-' + L.n, L.quiz.questions, {
        title: 'Quiz · Lesson ' + L.n, unlockText: L.build ? 'unlock the build exercise' : 'finish the lesson',
        passTitle: L.build ? '🎉 Passed — the build exercise is unlocked' : '🎉 Passed — lesson complete',
        passText: L.build ? 'Now build it for real in the simulator. The tutor will check your rung.' : 'Nice work. On to the next lesson.',
        failText: 'Look back over the slides, then retry — the questions and answers are reshuffled.',
        openLabel: L.build ? 'Open the build exercise →' : 'Back to the lessons →', reviewLabel: '← Back to the slides', backLabel: '← back to the slides'
      });
    }
    if (L.build && L.build.scenario && typeof L.build.scenario === 'object') core.registerScenario(scenarioFromData(L.n, L.build.scenario));
    return L;
  }
  return {
    register, scenarioFromData,
    get: (n) => LESSONS[n],
    has: (n) => !!LESSONS[n],
    list: () => Object.keys(LESSONS).map(Number).sort((a, b) => a - b),
  };
}

/* "#lesson/1/s/flip" or "/s/12" -> 0-based slide index (unknown slug -> 0) */
export function slideIndex(L, tok) {
  if (tok == null || tok === '') return 0;
  const n = parseInt(tok, 10);
  if (String(n) === String(tok) && n > 0) return n - 1;
  const i = L.slides.findIndex((s) => s.id === tok);
  return i >= 0 ? i : 0;
}

export function buildScenarioId(L) { const b = L.build; return typeof b.scenario === 'string' ? b.scenario : b.scenario.id; }
