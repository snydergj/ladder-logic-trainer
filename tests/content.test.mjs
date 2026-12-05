// Content checks that need no browser (runs in CI before the build): lesson schema, manifest ↔ files, glossary links.
// Usage: node tests/content.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateLesson, QUIZ_LENGTH, PASS_MARK } from '../src/packages/lesson-engine/registry.js';
import { LESSON_MANIFEST } from '../src/content/lessons/manifest.js';
import { LADDER_GLOSSARY } from '../src/content/glossary.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src/content/lessons');
let fails = 0, passes = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) passes++; else fails++; };

ok(QUIZ_LENGTH === 8 && PASS_MARK === 7, 'quiz rule: 8 questions, 7 to pass');
ok(LESSON_MANIFEST.length === 20 && LESSON_MANIFEST.every((m, i) => m.n === i + 1), 'manifest lists lessons 1–20 in order');
const ids = new Set(LADDER_GLOSSARY.map((g) => g.id));
ok(ids.size === LADDER_GLOSSARY.length, 'glossary ids are unique (' + ids.size + ' terms)');
const files = fs.readdirSync(dir).filter((f) => /^lesson-\d\d\.js$/.test(f)).sort();
for (const m of LESSON_MANIFEST) {
  if (m.status !== 'ready') continue;
  ok(!!m.file && files.includes(m.file), 'lesson ' + m.n + ' is ready and its file exists (' + m.file + ')');
}
for (const f of files) {
  const n = parseInt(f.slice(7, 9), 10);
  const m = LESSON_MANIFEST.find((x) => x.n === n);
  const L = (await import(pathToFileURL(path.join(dir, f)).href)).default;
  ok(!!m && m.status === 'ready' && m.file === f, f + ' is listed as ready in the manifest');
  let valid = true; try { validateLesson(L); } catch (e) { valid = false; console.log('   ' + e.message); }
  ok(valid && L.n === n, f + ' passes the lesson schema (n, title, slides, 8 quiz questions)');
  const strings = [], tags = [];
  (function walk(x, key) {
    if (typeof x === 'string') { strings.push(x); if (key === 'tag') tags.push(x); const t = x.match(/^(?:XIC|XIO|OTE):([A-Z_0-9.]+)$/); if (t) tags.push(t[1]); }
    else if (Array.isArray(x)) x.forEach((y) => walk(y));
    else if (x && typeof x === 'object') for (const k of Object.keys(x)) walk(x[k], k);
  })(L);
  const text = strings.join('\n');
  const links = [...text.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((x) => (x[2] || x[1]).trim().toLowerCase());
  const missing = [...new Set(links.filter((id) => !ids.has(id) && !LADDER_GLOSSARY.some((g) => (g.aka || []).map((a) => a.toLowerCase()).includes(id) || g.term.toLowerCase() === id)))];
  ok(missing.length === 0, f + ': every [[glossary link]] resolves (' + links.length + ' links)' + (missing.length ? ': ' + missing.join(', ') : ''));
  const badTerms = (L.terms || []).filter((t) => !ids.has(t));
  ok(badTerms.length === 0, f + ': lesson terms exist in the glossary' + (badTerms.length ? ': ' + badTerms.join(', ') : ''));
  ok(!tags.some((t) => /^(START|STOP|ESTOP)$/.test(t)), f + ': uses START_PB / STOP_PB / ESTOP_PB tags (no bare START/STOP/ESTOP)');
}
console.log(fails ? '\n' + fails + ' FAILED (' + passes + ' passed)' : '\nALL CONTENT CHECKS PASSED (' + passes + ')');
process.exit(fails ? 1 : 0);
