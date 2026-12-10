# Daily run checklist — add the next lesson

Goal: publish exactly **one** new lesson per build run. Since 2026-12-10 (Gabe's request, for proofreading time) build runs come every 3 days from Lesson 5 on: Dec 13, 16, 19, 22, 25, 28, 31, then Jan 3, 6, … 27, 2027. Lesson N goes out on its PLAN.md date; keep everything else working.
Project folder: `/workspace/ladder-trainer` · repo: `snydergj/ladder-logic-trainer` (branch `main`) · live: https://snydergj.github.io/ladder-logic-trainer/
Stack: **React 19 + Vite 7**, deployed to GitHub Pages by GitHub Actions (`.github/workflows/deploy.yml`). Lessons are plain data files; a daily run never edits React components.

0. **Gate.** Read `curriculum/PORT_STATUS.md`. If it does not contain the line `React port: LIVE and verified`, do **not** build a lesson: defer it, shift the remaining PLAN.md dates (and the manifest dates) to the next build days (3 days apart), and report why. Otherwise continue.
1. **Pick the lesson.** Open `curriculum/PLAN.md`; take the lowest-numbered lesson with status `planned` (normally the one dated today). Read its section and the lesson before it (to build on it, not repeat it).
2. **Setup (once per box).** `cd /workspace/ladder-trainer && [ -d node_modules ] || npm ci`.
3. **Engine first (only if PLAN.md says so).** Add the missing instruction(s) to `src/packages/ladder-core/engine.js` (scan engine), the renderer/palette in `src/simulator/simulator.js`, the widget token parser `parseTok` in `src/packages/widgets/widgets.js`; keep old behaviour identical, add engine checks to `tests/verify.cjs`, and document the new token in `LESSON_FORMAT.md §5.1`.
4. **Write `src/content/lessons/lesson-NN.js`** (`export default { … }`, plain data) following `curriculum/LESSON_FORMAT.md` (copy the structure of `src/content/lessons/lesson-01.js`): 10–14 slides in build-up order, one concept per slide, every concept slide with lead / used for / analogy / do’s / don’ts / abbreviations, a widget on ≥ 70 % of slides (use challenges), exactly 8 quiz questions (7 to pass) mixing `mcq` / `symbol` / `run`, and a build exercise (`build.scenario` = existing id like `'seal'`/`'horn'`, or a new data scenario `lN-…` with checks, hints, solution, broken).
5. **Glossary.** Append new terms to `src/content/glossary.js` (plain-language `def`, `expand` for abbreviations, `symbol` where it has one). Add `N` to `lessons` of every id in the lesson’s `terms`.
6. **Manifest.** In `src/content/lessons/manifest.js` set the entry to `status: 'ready'`, `file: 'lesson-NN.js'`, `build: '<scenario id>'`; title must match the lesson file.
7. **Tests.** Add `tests/lessons/lesson-NN.test.cjs` (template in LESSON_FORMAT.md §10). Then:
   ```bash
   npm run test:content                                   # fast, no browser
   npm run build                                          # dist/ with base /ladder-logic-trainer/
   (npm run preview > /tmp/ll-preview.log 2>&1 &) ; sleep 2   # serves dist at http://localhost:4173/ladder-logic-trainer/
   npm run test:e2e                                       # headless Chrome (playwright-core; falls back to /workspace/pw-tools)
   ```
   Fix until it prints **ALL VERIFICATION CHECKS PASSED** with no console errors. Never delete or weaken an existing check to get green.
8. **PLAN.md.** Change the lesson’s status to **done** in the table and its section; note anything that changed from the outline.
9. **Screenshots.** Have the lesson test save 2–4 PNGs into `screenshots-demo/` with the next free numbers (e.g. a slide with its widget active, the quiz, the passed build, one 540×960 vertical slide).
10. **Zip (source only).** `cd /workspace && rm -f ladder-trainer.zip && zip -qr ladder-trainer.zip ladder-trainer -x 'ladder-trainer/node_modules/*' 'ladder-trainer/dist/*' 'ladder-trainer/.git/*'`
11. **Sync the repo** (no secrets; do NOT push `DEMO_SCRIPT.md`, `screenshots-demo/`, `node_modules/` or `dist/`): push the changed source files to `main` with a message like `Lesson N: <title>` — normally `src/content/lessons/lesson-NN.js`, `src/content/lessons/manifest.js`, `src/content/glossary.js`, `tests/lessons/lesson-NN.test.cjs`, `curriculum/PLAN.md` (plus any engine/widget files). With the GitHub connector, `push_files` takes up to 4 files per call. Check `src/config.json` still has `"apiKey": ""` and `feedback.enabled: false`. Never commit `dist/`: the Actions workflow builds it.
12. **Deploy + verify.** A push to `main` runs the **Deploy to GitHub Pages** workflow (build → upload-pages-artifact → deploy-pages). See `curriculum/PORT_STATUS.md` for whether connector pushes start it automatically; if no run starts within ~1 minute of the push, start it with workflow_dispatch (connector `actions_run_trigger` → `run_workflow`, workflow `deploy.yml`, ref `main`). Wait for the run to succeed, then check the live site: `APP_URL=https://snydergj.github.io/ladder-logic-trainer/ node tests/verify.cjs` (= `npm run test:live`) must pass, and `#lesson/N` must open. The live URL is the only public URL — do not add mirror or CDN links.
13. **Report** to Gabe in 3–5 lines: lesson title, what you can poke at, quiz/build summary, test result, link.

If anything blocks (tests failing you can’t fix, push refused, deploy failing), stop after step 10, leave PLAN.md status as `planned` with a note, and report what is blocking.
