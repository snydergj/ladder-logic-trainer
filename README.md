# LADDER//LAB — PLC ladder-logic trainer (prototype)

A browser-based, OpenPLC-style ladder simulator with an auto-grading "tutor". Wire up rungs, run them against a virtual conveyor, and get plain-language feedback on what went wrong. Plain HTML/CSS/JS — **no build step, no dependencies, no network calls**. Open `index.html`.

**Live demo:** https://raw.githack.com/snydergj/ladder-logic-trainer/main/index.html (scenario 2 directly: add `#horn`). Served straight from this repo through the free githack CDN.

All scenarios are generic teaching examples (nothing vendor- or employer-specific).

## Scenarios (pick one with the tabs; `#seal` / `#horn` in the URL deep-links)
1. **Start/Stop motor with seal-in** — START (NO), STOP (wired NC, so use XIC), MOTOR coil; optional overload (OL) bonus.
2. **Conveyor start warning horn (TON)** — START latches a run request → horn sounds while a **TON** times 3 s → when `T1.DN` the motor runs and the horn stops → STOP drops everything and resets the timer.

## Learning flow: Learn › Quiz › Build
A stepper at the top walks each scenario through three steps; the simulator is locked until the quiz is passed (or the learner uses the small **skip to build →** link).
- **Learn** — an infographic-style reading page. Every symbol is drawn as SVG in the same style as the editor (green = power/true), with a short description and a real-world analogy: power rails, rungs, the scan (left→right, top→bottom), XIC, XIO, OTE, series = AND, branches = OR, seal-in, NO vs NC field devices, and why STOP is XIC on an NC button. Scenario 2 recaps the basics in compact cards, then adds TON: PRE/ACC, EN/TT/DN, a timing diagram, the reset rule and the four-rung horn walkthrough.
- **Quiz** — 8 questions per scenario: "which symbol is this", multiple choice, and "will the motor run?" with a tiny rung diagram (the answer is computed by the real scan engine and the power flow is revealed after you answer). Immediate feedback + explanation. **80 % passes** (7 of 8); failing offers *Review the reading* or *Retry*, and question + answer order are reshuffled every attempt.
- **Progress** is remembered in `localStorage` (`ladderlab.progress.v1`, per scenario: read / passed / skipped / best score, plus the Pro-tips setting). Nothing leaves the browser.
- **Pro tips** — while building, placing a contact/coil/branch/TON, setting a tag (special tips for the STOP and seal-in tags) or hitting RUN *sometimes* pops a small dismissible toast with a practical tip (35 vendor-neutral tips in `tips.js`). ~33 % chance, at most one per 25 s, no tip repeats for a trigger until all of its pool has been shown, and a **Pro tips** on/off switch. Randomness is seedable for tests (`LadderTrainer.rand.seed(n)`, `LadderTrainer.tips.setChance/ setCooldown/ forceNext`).

## Features
- **Editor:** XIC / XIO / OTE / TON / Branch palette — click-to-place or drag onto a `+` slot. Per-element tag dropdowns. Click a contact symbol to flip XIC⇄XIO. TON is an output instruction with a tag (`T1`), preset in **ms or s**, and a live accumulator. Timer bits `T1.EN`, `T1.TT`, `T1.DN` can be used as contact tags. No nested branches (prototype).
- **Scan engine:** rungs top-down, left-to-right; coils/timers write the image table immediately; live timers use real elapsed time. RUN/STOP, green power-flow highlighting, press-and-hold START/STOP buttons (or keys `S` / `X`; `O` toggles the overload in scenario 1).
- **Plant:** animated conveyor + motor, stack light (green running / red stopped / amber = overload or horn), and in scenario 2 a wall horn + beacon.
- **Grader:** behaviour-based scripted tests (press, release, wait for the timer, stop mid-warning…) on a fresh PLC per check, so *any equivalent correct design passes*. Failed checks get a plain-language explanation; dependent checks show "blocked" instead of piling on. "Replay on plant" plays the test on the live graphic (1×/2×/4×).
- **Show solution / Load solution / Load broken demo** for each scenario.
- **Tutor plug-in point:** `getTutorFeedback({scenario, program, results, analysis})` in `app.js`. Default = rule-based. `LLM_CONFIG` (top of `app.js`) is an **off-by-default placeholder** — point `endpoint` at your own backend; never put a provider API key in client-side code. Falls back to rules on any error. No keys or secrets are in this repo.
- **Console API:** `window.LadderTrainer` (`setScenario`, `loadSolution`, `loadBroken`, `grade`, `gradeProgram`, `getProgram`, …; plus `flow`, `quiz`, `tips`, `rand` for the learning flow).

## Files
`index.html`, `styles.css`, `app.js` (engine, editor, grader, tutor, ~1,100 lines), `learn.js` (reading page + SVG figures), `quiz.js` (questions + quiz UI), `tips.js` (pro-tip pool + seedable randomness), `flow.js` (stepper, gating, progress), `tests/verify.js` (headless verification for both scenarios and the learning flow).

## Verify
`npm i playwright-core` somewhere, then `node tests/verify.js` (uses `/usr/bin/google-chrome`; override with `CHROME=/path`; `APP_URL=https://… node tests/verify.js` tests a deployed copy).

## Limitations
One timer (`T1`), TON only (no TOF/RTO/counters yet), flat branches, fixed tag lists per scenario, work-in-progress ladders are not saved (only learning progress is), simplified scan model, quiz pass/skip state is client-side only (so it is a learning aid, not a certificate), touch devices use click-to-place (no drag).

## Hosting
The repo is plain static files, so any static host works. To use GitHub Pages instead: Settings → Pages → Source: *GitHub Actions*, then run the *Deploy static site to GitHub Pages* workflow (Actions tab).
