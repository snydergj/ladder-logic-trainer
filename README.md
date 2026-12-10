# Ladder Lab — learn PLC ladder logic

A browser-based, OpenPLC-style ladder simulator with an auto-grading "tutor". Wire up rungs, run them against a virtual conveyor, and get plain-language feedback on what went wrong. Built with **React 19 + Vite 7** (same stack as Automation Lab and Cabinet Lab). No network calls are needed to learn: everything is bundled.

**Live demo:** https://snydergj.github.io/ladder-logic-trainer/ (opens on the lesson list; Lesson 1: add `#lesson/1`; glossary: `#glossary`; practice scenarios: `#seal`, `#horn`). Hosted on GitHub Pages, deployed by GitHub Actions on every push to `main`.

All scenarios are generic teaching examples (nothing vendor- or employer-specific).

## Lessons (new): interactive slide decks › quiz › build
The app now opens on a **lesson list** — a 20-lesson beginner course (Lessons 1–4 came one per day, 2026-12-03 → 2026-12-10; from Lesson 5 lessons come every 3 days, Lesson 5 on 2026-12-13, ending with Lesson 20 on 2027-01-27; plan in `curriculum/PLAN.md`).
- **Slide decks** — one symbol/idea per slide, in the order a program builds up (PLC → inputs → outputs → scan → power rails → rung → XIC → OTE → first rung …). Each slide: what it is, what it's used for, a real-world analogy, do's and don'ts, abbreviations spelled out. Prev/Next, ←/→ keys, swipe, progress dots, slide counter, a "build-up trail"; works on phones (widget first) and desktop.
- **Interactive widgets on almost every slide**, all running on the real scan engine: press-and-hold pushbuttons, toggle switches, tap a contact to flip XIC ⇄ XIO, PLC RUN/STOP switch, live power flow, coils, lamps and motors; a field-device view (NO vs NC contacts moving), a big-picture PLC I/O view, a slow-motion scan (READ → SOLVE → WRITE) with step mode, and a side-by-side STOP wiring comparison (NC+XIC vs NO+XIO with a “cut the wire” toggle — also on the seal-in learn page). Small "🎯 challenges" turn reading into doing.
- **Glossary** — `src/content/glossary.js` (77 terms seeded: everything in Lesson 1 and both scenarios, plus common basics). Underlined words in any lesson open a popover (symbol drawing, plain definition, abbreviation expansion, "see Lesson N"). Searchable full page (`#glossary`) and a slide-over panel from the 📖 button anywhere in the app.
- **Quiz** per lesson (exactly 8 questions, 7 to pass; "will it turn on?" questions are answered by the scan engine) → **Build exercise** in the simulator, graded by the tutor. Lesson 1 build: wire `START_PB` to `LAMP`. Lesson progress/locks are saved on the device through a storage adapter (`src/packages/progress/storage.js`, key `ladderlab.lessons.v1`).
- **Data-driven:** one plain-data file per lesson (`src/content/lessons/lesson-NN.js`, `export default {…}`) + an entry in `src/content/lessons/manifest.js`. Format: `curriculum/LESSON_FORMAT.md`; daily checklist: `curriculum/DAILY_RUN.md`.
- Routes (hash routing, unchanged by the React port): `#home`, `#lesson/1`, `#lesson/1/s/5` or `#lesson/1/s/flip` (slide number or id), `#lesson/1/quiz`, `#lesson/1/build`, `#glossary`, `#glossary/xic`, `#seal`, `#horn`.

## Practice scenarios (the original two; `#seal` / `#horn`)
1. **Start/Stop motor with seal-in** — START (NO), STOP (wired NC, so use XIC), MOTOR coil; optional overload (OL) bonus. *Becomes Lesson 5's build exercise.*
2. **Conveyor start warning horn (TON)** — START latches a run request → horn sounds while a **TON** times 3 s → when `T1.DN` the motor runs and the horn stops → STOP drops everything and resets the timer. *Becomes Lesson 12's build exercise.*

### Learning flow for the practice scenarios: Learn › Quiz › Build
## Features
- **Editor:** XIC / XIO / OTE / TON / Branch palette — click-to-place or drag onto a `+` slot. Per-element tag dropdowns. Click a contact symbol to flip XIC⇄XIO. TON is an output instruction with a tag (`T1`), preset in **ms or s**, and a live accumulator. Timer bits `T1.EN`, `T1.TT`, `T1.DN` can be used as contact tags. No nested branches (prototype).
- **Scan engine:** rungs top-down, left-to-right; coils/timers write the image table immediately; live timers use real elapsed time. RUN/STOP, green power-flow highlighting, press-and-hold START/STOP buttons (or keys `S` / `X`; `O` toggles the overload in scenario 1).
- **Plant:** animated conveyor + motor, stack light (green running / red stopped / amber = overload or horn), and in scenario 2 a wall horn + beacon.
- **Grader:** behaviour-based scripted tests (press, release, wait for the timer, stop mid-warning…) on a fresh PLC per check, so *any equivalent correct design passes*. Failed checks get a plain-language explanation; dependent checks show "blocked" instead of piling on. "Replay on plant" plays the test on the live graphic (1×/2×/4×).
- **Show solution / Load solution / Load broken demo** for each scenario.
- **Tutor plug-in point:** `getTutorFeedback({scenario, program, results, analysis})` in `src/packages/ladder-core/engine.js`. Default = rule-based. The `llm` block in `src/config.json` is an **off-by-default placeholder** — point `endpoint` at your own backend; never put a provider API key in client-side code. Falls back to rules on any error. No keys or secrets are in this repo.
- **Console API** (kept for tests and DevTools; app code uses ES imports): `window.LadderTrainer` (`setScenario`, `loadSolution`, `loadBroken`, `grade`, `gradeProgram`, `getProgram`, …; plus `flow`, `quiz`, `tips`, `rand` for the learning flow).

## Files
```
index.html                 Vite entry (title only; React renders everything into #root)
vite.config.js             base '/ladder-logic-trainer/' for builds (BASE=./ for a relative build)
src/main.jsx, App.jsx      React root, static header, hash router
src/routes.js              hash parsing (every old link still works)
src/course.js              joins the packages with this course's content
src/config.json            the one feature-flag file: Report-an-issue (hidden), LLM tutor (off), sync (off)
src/content/               course content: lessons/lesson-NN.js, lessons/manifest.js, glossary.js
src/packages/              future shared monorepo packages (architecture.md §2.1); never import src/content
  ladder-core/             program model, scan engine, scenarios, grader, tutor hook (no DOM)
  lesson-engine/           SlideDeck, Slide, LessonHeader, QuizHost + quiz engine (8 / 7), registry + schema check
  widgets/                 slide widgets (imperative, so the 50 ms scan never re-renders React)
  glossary/                symbol drawings, glossary panel/search/popovers ([[links]])
  calculators/             shared calculator cards (.calc / data-calc)
  progress/                storage adapter + lesson progress (schema v1)
  ui/                      Report-an-issue button, React/DOM bridges
src/simulator/             simulator island: editor, I/O, plant, grader UI, Learn/Quiz/Build flow, pro tips
src/views/                 Home, LessonPage, GlossaryPage
src/styles/                design tokens + styles (style guide v1.1)
tests/                     content.test.mjs (no browser) + verify.cjs and friends (headless Chrome)
curriculum/                PLAN, LESSON_FORMAT, DAILY_RUN, PORT_STATUS, PLAYGROUND_NOTES
```

## Run, test, build
```bash
npm ci                      # once
npm run dev                 # http://localhost:5173/ with hot reload
npm run test:content        # lesson schema, manifest, glossary links (no browser)
npm run build               # dist/ (base /ladder-logic-trainer/)
npm run preview &           # serves dist at http://localhost:4173/ladder-logic-trainer/
npm run test:e2e            # headless Chrome against the preview (playwright-core; CHROME=/path to override)
npm run test:live           # the same suite against https://snydergj.github.io/ladder-logic-trainer/
```

## Limitations
Lessons 5–20 are planned, not built yet (one every 3 days). One timer (`T1`), TON only (no TOF/RTO/counters/OTL/OTU yet — added as their lessons arrive), flat branches, fixed tag lists per scenario, work-in-progress ladders are not saved (only learning progress is), simplified scan model, quiz pass/skip state is client-side only (so it is a learning aid, not a certificate), touch devices use click-to-place (no drag).

## Hosting and deploys
The live site is GitHub Pages at https://snydergj.github.io/ladder-logic-trainer/. `.github/workflows/deploy.yml` runs on every push to `main` (and on demand from the Actions tab): `npm ci` → content tests → `vite build` → `upload-pages-artifact` (dist) → `deploy-pages`. `dist/` is never committed.
