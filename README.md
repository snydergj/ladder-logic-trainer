# LADDER//LAB — PLC ladder-logic trainer (prototype)

A browser-based, OpenPLC-style ladder simulator with an auto-grading "tutor". Wire up rungs, run them against a virtual conveyor, and get plain-language feedback on what went wrong. Plain HTML/CSS/JS — **no build step, no dependencies, no network calls**. Open `index.html`.

**Live demo:** https://raw.githack.com/snydergj/ladder-logic-trainer/main/index.html (scenario 2 directly: add `#horn`). Served straight from this repo through the free githack CDN.

All scenarios are generic teaching examples (nothing vendor- or employer-specific).

## Scenarios (pick one with the tabs; `#seal` / `#horn` in the URL deep-links)
1. **Start/Stop motor with seal-in** — START (NO), STOP (wired NC, so use XIC), MOTOR coil; optional overload (OL) bonus.
2. **Conveyor start warning horn (TON)** — START latches a run request → horn sounds while a **TON** times 3 s → when `T1.DN` the motor runs and the horn stops → STOP drops everything and resets the timer.

## Features
- **Editor:** XIC / XIO / OTE / TON / Branch palette — click-to-place or drag onto a `+` slot. Per-element tag dropdowns. Click a contact symbol to flip XIC⇄XIO. TON is an output instruction with a tag (`T1`), preset in **ms or s**, and a live accumulator. Timer bits `T1.EN`, `T1.TT`, `T1.DN` can be used as contact tags. No nested branches (prototype).
- **Scan engine:** rungs top-down, left-to-right; coils/timers write the image table immediately; live timers use real elapsed time. RUN/STOP, green power-flow highlighting, press-and-hold START/STOP buttons (or keys `S` / `X`; `O` toggles the overload in scenario 1).
- **Plant:** animated conveyor + motor, stack light (green running / red stopped / amber = overload or horn), and in scenario 2 a wall horn + beacon.
- **Grader:** behaviour-based scripted tests (press, release, wait for the timer, stop mid-warning…) on a fresh PLC per check, so *any equivalent correct design passes*. Failed checks get a plain-language explanation; dependent checks show "blocked" instead of piling on. "Replay on plant" plays the test on the live graphic (1×/2×/4×).
- **Show solution / Load solution / Load broken demo** for each scenario.
- **Tutor plug-in point:** `getTutorFeedback({scenario, program, results, analysis})` in `app.js`. Default = rule-based. `LLM_CONFIG` (top of `app.js`) is an **off-by-default placeholder** — point `endpoint` at your own backend; never put a provider API key in client-side code. Falls back to rules on any error. No keys or secrets are in this repo.
- **Console API:** `window.LadderTrainer` (`setScenario`, `loadSolution`, `loadBroken`, `grade`, `gradeProgram`, `getProgram`, …).

## Files
`index.html`, `styles.css`, `app.js` (all logic, ~1,100 lines), `tests/verify.js` (headless verification for both scenarios).

## Verify
`npm i playwright-core` somewhere, then `node tests/verify.js` (uses `/usr/bin/google-chrome`; override with `CHROME=/path`; `APP_URL=https://… node tests/verify.js` tests a deployed copy).

## Limitations
One timer (`T1`), TON only (no TOF/RTO/counters yet), flat branches, fixed tag lists per scenario, no saving of work, simplified scan model, touch devices use click-to-place (no drag).

## Hosting
The repo is plain static files, so any static host works. To use GitHub Pages instead: Settings → Pages → Source: *GitHub Actions*, then run the *Deploy static site to GitHub Pages* workflow (Actions tab).
