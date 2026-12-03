# LADDER//LAB — PLC ladder-logic trainer (prototype)

A browser-based, OpenPLC-style ladder simulator with an auto-grading "tutor". Wire up rungs, run them against a virtual conveyor, and get plain-language feedback on what went wrong. Plain HTML/CSS/JS — **no build step, no dependencies, no network calls**. Open `index.html`.

**Live demo:** https://snydergj.github.io/ladder-logic-trainer/ (opens on the lesson list; Lesson 1: add `#lesson/1`; glossary: `#glossary`; practice scenarios: `#seal`, `#horn`). Hosted on GitHub Pages from the `main` branch. Fallback: https://raw.githack.com/snydergj/ladder-logic-trainer/main/index.html

All scenarios are generic teaching examples (nothing vendor- or employer-specific).

## Lessons (new): interactive slide decks › quiz › build
The app now opens on a **lesson list** — a 20-lesson beginner course (one new lesson per day, 2026-12-03 → 2026-12-22; plan in `curriculum/PLAN.md`).
- **Slide decks** — one symbol/idea per slide, in the order a program builds up (PLC → inputs → outputs → scan → power rails → rung → XIC → OTE → first rung …). Each slide: what it is, what it's used for, a real-world analogy, do's and don'ts, abbreviations spelled out. Prev/Next, ←/→ keys, swipe, progress dots, slide counter, a "build-up trail"; works on phones (widget first) and desktop.
- **Interactive widgets on almost every slide**, all running on the real scan engine: press-and-hold pushbuttons, toggle switches, tap a contact to flip XIC ⇄ XIO, PLC RUN/STOP switch, live power flow, coils, lamps and motors; a field-device view (NO vs NC contacts moving), a big-picture PLC I/O view, a slow-motion scan (READ → SOLVE → WRITE) with step mode, and a side-by-side STOP wiring comparison (NC+XIC vs NO+XIO with a “cut the wire” toggle — also on the seal-in learn page). Small "🎯 challenges" turn reading into doing.
- **Glossary** — `glossary.js` (69 terms seeded: everything in Lesson 1 and both scenarios, plus common basics). Underlined words in any lesson open a popover (symbol drawing, plain definition, abbreviation expansion, "see Lesson N"). Searchable full page (`#glossary`) and a slide-over panel from the 📖 button anywhere in the app.
- **Quiz** per lesson (5–8 questions, 80 % to pass; "will it turn on?" questions are answered by the scan engine) → **Build exercise** in the simulator, graded by the tutor. Lesson 1 build: wire `START_PB` to `LAMP`. Lesson progress/locks live in `localStorage` (`ladderlab.lessons.v1`).
- **Data-driven:** one file per lesson (`lessons/lesson-NN.js`) + an entry in `lessons/manifest.js`. Format: `curriculum/LESSON_FORMAT.md`; daily checklist: `curriculum/DAILY_RUN.md`.
- Routes: `#home`, `#lesson/1`, `#lesson/1/s/5`, `#lesson/1/quiz`, `#lesson/1/build`, `#glossary`, `#glossary/xic`, `#seal`, `#horn`.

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
- **Tutor plug-in point:** `getTutorFeedback({scenario, program, results, analysis})` in `app.js`. Default = rule-based. `LLM_CONFIG` (top of `app.js`) is an **off-by-default placeholder** — point `endpoint` at your own backend; never put a provider API key in client-side code. Falls back to rules on any error. No keys or secrets are in this repo.
- **Console API:** `window.LadderTrainer` (`setScenario`, `loadSolution`, `loadBroken`, `grade`, `gradeProgram`, `getProgram`, …; plus `flow`, `quiz`, `tips`, `rand` for the learning flow).

## Files
`index.html`, `styles.css`, `lessons.css`, `app.js` (engine, editor, grader, tutor, data-driven scenario registry), `lessons.js` (router, home, slide-deck player, lesson quiz/build glue, progress), `widgets.js` (interactive slide widgets), `glossary.js` (glossary data), `glossary-ui.js` (symbol drawings, glossary panel/search, popovers), `lessons/manifest.js` + `lessons/lesson-01.js`, `learn.js` / `quiz.js` / `tips.js` / `flow.js` (practice-scenario learning flow, quiz engine, pro tips), `curriculum/` (PLAN, LESSON_FORMAT, DAILY_RUN), `tests/verify.js` + `tests/lesson-checks.js` + `tests/lessons/lesson-NN.test.js`.

## Verify
`npm i playwright-core` somewhere, then `node tests/verify.js` (uses `/usr/bin/google-chrome`; override with `CHROME=/path`; `APP_URL=https://… node tests/verify.js` tests a deployed copy).

## Limitations
Lessons 2–20 are planned, not built yet (one per day). One timer (`T1`), TON only (no TOF/RTO/counters/OTL/OTU yet — added as their lessons arrive), flat branches, fixed tag lists per scenario, work-in-progress ladders are not saved (only learning progress is), simplified scan model, quiz pass/skip state is client-side only (so it is a learning aid, not a certificate), touch devices use click-to-place (no drag).

## Hosting
The repo is plain static files. The live site is GitHub Pages at https://snydergj.github.io/ladder-logic-trainer/, deployed from the `main` branch (repo root). A fallback copy is also available via [githack](https://raw.githack.com/snydergj/ladder-logic-trainer/main/index.html).
