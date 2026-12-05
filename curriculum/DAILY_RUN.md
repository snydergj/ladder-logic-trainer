# Daily run checklist — add the next lesson

Goal: publish exactly **one** new lesson per day (Lesson N on its PLAN.md date), keeping everything else working.
Project folder: `/workspace/ladder-trainer` · repo: `snydergj/ladder-logic-trainer` (branch `main`).

1. **Pick the lesson.** Open `curriculum/PLAN.md`; take the lowest-numbered lesson with status `planned` (normally the one dated today). Read its section and the lesson before it (to build on it, not repeat it).
2. **Engine first (only if PLAN.md says so).** Add the missing instruction(s) to `app.js` (scan engine, renderer, palette), `widgets.js` (`parseTok`), keep old behaviour identical, add engine checks to `tests/verify.js`, and document the new token in `LESSON_FORMAT.md §5.1`.
3. **Write `lessons/lesson-NN.js`** following `curriculum/LESSON_FORMAT.md` (copy the structure of `lessons/lesson-01.js`): 10–14 slides in build-up order, one concept per slide, every concept slide with lead / used for / analogy / do’s / don’ts / abbreviations, a widget on ≥ 70 % of slides (use challenges), exactly 8 quiz questions (7 to pass) mixing `mcq` / `symbol` / `run`, and a build exercise (`build.scenario` = existing id like `'seal'`/`'horn'`, or a new data scenario `lN-…` with checks, hints, solution, broken).
4. **Glossary.** Append new terms to `glossary.js` (plain-language `def`, `expand` for abbreviations, `symbol` where it has one). Add `N` to `lessons` of every id in the lesson’s `terms`.
5. **Manifest.** In `lessons/manifest.js` set the entry to `status: 'ready'`, `file: 'lessons/lesson-NN.js'`, `build: '<scenario id>'`; title must match the lesson file.
6. **Tests.** Add `tests/lessons/lesson-NN.test.js` (template in LESSON_FORMAT.md §10). Run `cd /workspace/ladder-trainer && node tests/verify.js` (needs `playwright-core`; falls back to `/workspace/pw-tools/node_modules/playwright-core`). Fix until it prints **ALL VERIFICATION CHECKS PASSED** with no console errors. Never delete or weaken an existing check to get green.
7. **PLAN.md.** Change the lesson’s status to **done** in the table and its section; note anything that changed from the outline.
8. **Screenshots.** Have the lesson test save 2–4 PNGs into `screenshots-demo/` with the next free numbers (e.g. a slide with its widget active, the quiz, the passed build, one 540×960 vertical slide).
9. **Zip.** `cd /workspace && rm -f ladder-trainer.zip && zip -qr ladder-trainer.zip ladder-trainer -x 'ladder-trainer/node_modules/*' 'ladder-trainer/.git/*'`
10. **Sync the repo** (no secrets; do NOT push `DEMO_SCRIPT.md` or `screenshots-demo/`): copy the app files (`index.html *.js *.css lessons/ tests/ curriculum/ README.md .github/`) into the repo clone and push to `main` with a message like `Lesson N: <title>`. Check `LLM_CONFIG.apiKey` is still `''`.
11. **Check the live site** (report only): `https://snydergj.github.io/ladder-logic-trainer/` (GitHub Pages; the only public URL — do not add mirror or CDN links) and confirm the pages-build-deployment run succeeded.
12. **Report** to Gabe in 3–5 lines: lesson title, what you can poke at, quiz/build summary, test result, link.

If anything blocks (tests failing you can’t fix, push refused), stop after step 9, leave PLAN.md status as `planned` with a note, and report what is blocking.
