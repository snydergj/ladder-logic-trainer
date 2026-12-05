/* Loads every lesson file in this folder at build time. The daily routine adds lesson-NN.js here and flips its
   manifest entry to status:'ready'. Nothing else needs to change. */
import { LESSON_MANIFEST } from './manifest.js';

const files = import.meta.glob('./lesson-*.js', { eager: true });

export function readyLessons() {
  const out = [];
  for (const m of LESSON_MANIFEST) {
    if (m.status !== 'ready' || !m.file) continue;
    const mod = files['./' + m.file];
    if (!mod || !mod.default) { console.error('Lesson ' + m.n + ' (' + m.file + ') is marked ready but the file is missing or has no default export'); continue; }
    out.push(mod.default);
  }
  return out;
}
export { LESSON_MANIFEST };
