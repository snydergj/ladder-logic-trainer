/* Lesson progress (schema v1, key 'ladderlab.lessons.v1' — unchanged from the plain-JS app so learners keep their progress).
   { lessons: { [n]: { slide, maxSlide, slidesDone, quiz:{passed,best,attempts}, build:{passed}, complete, completedAt? } } }
   All reads/writes go through the storage adapter. */
import { storage } from './storage.js';

export const LESSONS_KEY = 'ladderlab.lessons.v1';
const blank = () => ({ slide: 0, maxSlide: 0, slidesDone: false, quiz: { passed: false, best: 0, attempts: 0 }, build: { passed: false }, complete: false });

export function createLessonProgress(store = storage, key = LESSONS_KEY) {
  let prog = store.get(key) || { lessons: {} };
  if (!prog.lessons) prog = { lessons: {} };
  const save = () => store.set(key, prog);
  const lp = (n) => prog.lessons[n] || (prog.lessons[n] = blank());
  return {
    lp, save,
    peek: (n) => prog.lessons[n] || null,
    all: () => prog,
    snapshot: () => JSON.parse(JSON.stringify(prog)),
    reset() { prog = { lessons: {} }; save(); },
    /* lesson is complete when its quiz is passed and (if it has one) its build exercise too. Returns true when it just became complete. */
    updateComplete(n, hasBuild) {
      const p = lp(n), was = p.complete;
      p.complete = !!(p.quiz.passed && (!hasBuild || p.build.passed));
      if (p.complete && !was) p.completedAt = new Date().toISOString();
      save();
      return p.complete && !was;
    },
    unlocked: (n) => n === 1 || !!(prog.lessons[n - 1] && prog.lessons[n - 1].complete),
  };
}
