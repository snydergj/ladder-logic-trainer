# Ladder Lab — 20-lesson beginner curriculum

**Audience:** beginners — engineers who are new to PLCs, interns, career-changers. Nobody is assumed to know the terms.
**Promise of every lesson:** see it, poke it, then build it. Short sentences. Every abbreviation spelled out. Every term is a tappable glossary link.
**Shape of every lesson:** interactive slide deck (one symbol/idea per slide, in the order a program builds up) → quiz (exactly 8 questions, 7 to pass) → build exercise in the simulator (graded by the rule-based tutor).
**Cadence:** Lessons 1–4 were published one at a time (Lesson 1 on 2026-12-03, Lesson 4 on 2026-12-10, after two usage pauses). From Lesson 5 on, lessons now come **every 3 days** (Lesson 5 on 2026-12-13, then Dec 16, 19, 22 …), a change made on 2026-12-10 at Gabe's request so he has time to proofread and bug-check. The course ends with Lesson 20 on **2027-01-27**. The lesson routine follows `curriculum/DAILY_RUN.md` and the file format in `curriculum/LESSON_FORMAT.md`.

Status key: **done** = built, tested, in `src/content/lessons/manifest.js` with `status: 'ready'` · **planned** = outline only.

| # | Date | Title | Build exercise | Engine work needed first | Status |
|---|------|-------|----------------|--------------------------|--------|
| 1 | 2026-12-03 | What is a PLC? Your first rung | `l1-lamp` — START_PB → LAMP | — | **done** |
| 2 | 2026-12-06 | Normally closed devices & the XIO contact | `l2-stopped-lamp` — "machine stopped" lamp with XIO | — | **done** |
| 3 | 2026-12-07 | AND logic: contacts in series | `l3-guarded-start` — guard door AND start → motor | — | **done** |
| 4 | 2026-12-10 | OR logic: parallel branches | `l4-two-stations` — two stations, either lights the lamp | — | **done** |
| 5 | 2026-12-13 | Start/Stop with a seal-in | **`seal`** (existing scenario 1) | — | **done** |
| 6 | 2026-12-16 | Stop buttons, overloads & fail-safe wiring | `l6-safe-motor` — START_PB, STOP_PB (NC), MOTOR_OL (NC) → MOTOR with seal-in | reuse `stopcmp` widget from L1 | **done** |
| 7 | 2026-12-19 | Latch & unlatch (OTL/OTU) vs seal-in | `l7-alarm` — OTL/OTU alarm with reset | **OTL/OTU** in engine + palette | **done** |
| 8 | 2026-12-22 | Internal bits, memory & the one-coil rule | `l8-run-request` — RUN_REQ memory bit drives MOTOR and GREEN_LAMP | internal-bit rows in dynamic I/O (done) | **done** |
| 9 | 2026-12-25 | Timers I: TON on-delay | `l9-delay-lamp` — lamp on 3 s after a switch | — (TON exists; added `waitFor` in `registry.js`, live timer row for dynamic scenarios) | **done** |
| 10 | 2026-12-28 | Timers II: TOF off-delay | `l10-fan-rundown` — fan runs 5 s after heater stops | **TOF** in engine | **done** |
| 11 | 2026-12-31 | Timers III: RTO retentive timer & RES | `l11-service-reminder` — runtime counter with reset | **RTO + RES** in engine | **done** |
| 12 | 2027-01-03 | Project: conveyor start warning horn | **`horn`** (existing scenario 2) | — | planned |
| 13 | 2027-01-06 | Counters: CTU, CTD and RES | `l13-*` — count 5 boxes, then stop | **CTU/CTD** (+ edge detect) | planned |
| 14 | 2027-01-09 | One-shots (ONS) & signal edges | `l14-*` — one press = one count/toggle | **ONS** | planned |
| 15 | 2027-01-12 | Compare instructions (EQU, NEQ, GRT, LES…) | `l15-*` — level > 80 → HIGH lamp | numeric tags + **compare** boxes | planned |
| 16 | 2027-01-15 | Analog basics & scaling | `l16-*` — scale raw 0–32767 to 0–100 % | analog slider input + **SCP/CPT** (simplified) | planned |
| 17 | 2027-01-18 | Tank level control with hysteresis | `l17-*` — pump on < 20 %, off > 80 % | tank plant graphic | planned |
| 18 | 2027-01-21 | Sequencing: steps & state logic | `l18-*` — fill → mix → drain | step bits / timers (uses existing parts) | planned |
| 19 | 2027-01-24 | Troubleshooting & reading someone else’s ladder | `l19-*` — find and fix 3 planted faults | "fault" mode: preloaded broken program | planned |
| 20 | 2027-01-27 | Capstone: a mini sorting machine | `l20-*` — full machine, many checks | sorter plant graphic | planned |

> **Engine work rule:** if a lesson needs an instruction the scan engine does not have yet, add it first (scan engine in `src/packages/ladder-core/engine.js` → `evalNode`/`evalTimer`/`scanProgram`; renderer `renderOutput`/`symbolSVG` and palette `renderPalette` defs in `src/simulator/simulator.js`; widget token parser `parseTok` in `src/packages/widgets/widgets.js`; `LadderSymbols` in `src/packages/glossary/glossary-ui.js` already draws OTL/OTU/TOF/RTO/CTU/CTD/RES/ONS/EQU/GRT/LES), then add engine tests to `tests/verify.cjs`, then build the lesson. Keep existing instructions’ behaviour unchanged — all prior checks must still pass.

---

## Lesson 1 — What is a PLC? Your first rung · 2026-12-03 · **done**
**Objectives:** say what a PLC is; tell inputs from outputs; explain the scan (read → solve → write); name rails, rungs, contacts, coils; build XIC START_PB → OTE LAMP; tell NO from NC; explain why a STOP is wired NC and programmed with XIC (fail-safe).
**New symbols/terms:** PLC, CPU, I/O, input, output, field device, HMI, program, ladder logic, bit, tag, TRUE/FALSE, scan, scan time, ms, image table, power rail, rung, rung condition, power flow, instruction, contact, coil, XIC, OTE, (preview) XIO, PB, momentary, maintained, NO, NC, “normally”, pilot light, motor, sensor, energized, RUN/STOP mode, discrete, fail-safe, wire-break, E-stop, safety relay (preview).
**Slide outline (14):** 1 Welcome (finished rung to poke) · 2 What is a PLC? · 3 Inputs (+ bits & tags) · 4 Outputs (+ HMI) · 5 The scan · 6 Power rails · 7 A rung (IF … THEN) · 8 XIC contact · 9 OTE coil · 10 Your first rung · 11 NO vs NC buttons · 12 Sneak peek: flip XIC ⇄ XIO · 13 Why STOP uses XIC (live NC+XIC vs NO+XIO, cut-the-wire, mismatch) · 14 Recap + abbreviation table.
**Interactive widgets:** `ladder` (rung with START + lamp), `io` (button → input card → CPU → output card → lamp), `device` (momentary PB vs maintained switch; output bits for lamp/motor; NO vs NC buttons), `scan` (slow-motion READ/SOLVE/WRITE with step + real-speed), `ladder` with RUN/STOP switch (rails, empty rung), `ladder` with `flip:true`, `stopcmp` (side-by-side STOP wiring with field view, cut-the-wire, mismatch).
**Quiz (8, pass 7):** PLC stands for; identify XIC symbol; identify OTE symbol; "will LAMP turn on?" (START_PB = 1); scan order; NO button at rest → bit 0; why NC + XIC for STOP (fail-safe); NO + XIO wire-break is dangerous.
**Build:** `l1-lamp` — wire XIC START_PB → OTE LAMP. Checks: idle off · press → on · release → off · press again → on. Hints for XIO-instead-of-XIC, no condition, missing coil, untagged part.

## Lesson 2 — Normally closed devices & the XIO contact · 2026-12-06 · **done**
**Objectives:** explain why an NC device reads 1 at rest; use XIO to mean “NOT”; read the truth table of XIC vs XIO; apply XIO to a “machine stopped” lamp and other “NOT” uses.
**New symbols/terms:** XIO (Examine If Open) in full, NC device in full, truth table, NOT logic, “examine on / examine off”, double negative, limit switch (NC).
**Builds on L1 (do not duplicate):** Lesson 1 already has the live STOP wiring comparison (`stopcmp`: NC+XIC vs NO+XIO, cut-the-wire, mismatch). Open with a short recap of that slide (reuse the widget or link to `#lesson/1/s/stop-wiring`) — do not rebuild the fail-safe / broken-wire comparison here. Then go deeper on XIO itself.
**Slide outline:** recap L1 STOP wiring (1 short slide, reuse `stopcmp`) → NC device wiring (current flows at rest) → bit = 1 at rest → XIO symbol in full → XIO + NO button (lamp on until pressed) → truth table XIC/XIO × bit 0/1 → the double negative (XIO + NC — lamp on only when pressed) as a “why the contact must match” reminder, not a new stop-wiring lesson → real uses (“machine stopped” lamp, door-open alarm) → recap.
**Widgets:** reuse `stopcmp` once as a recap; `device` NO vs NC; `ladder` two rungs `XIC:SW → OTE:A` and `XIO:SW → OTE:B` with one switch; `ladder` with `flip:true` and an NC pushbutton input (`wiring:'NC'`); challenge “make LAMP light only while STOP is pressed”.
**Quiz ideas:** NC button at rest bit; XIO symbol; run-Q: XIO with bit 0; run-Q: XIC on NC button pressed; which pair behaves the same; truth table gap-fill (mcq). Leave the “broken STOP wire / fail-safe” questions to L1 (already there) and L6 (deeper).
**Build:** `l2-stopped-lamp` — inputs: `RUN_SW` (switch NO); outputs: `STOPPED_LAMP` (red). Lamp on whenever RUN_SW is off (XIO RUN_SW). Checks: idle → lamp on; switch on → off; off again → on.
**As built (2026-12-06):** 12 slides, widgets on 11: 1 Welcome (finished stopped-lamp rung) · 2 L1 recap (`stopcmp` reused once + link to `#lesson/1/s/stop-wiring`) · 3 NC wiring (`io` with an NC STOP: input LED lit at rest) · 4 Bit = 1 at rest (`device`: NC STOP_PB + NC limit switch END_LS) · 5 XIO contact (symbol slide, IEC note) · 6 XIO + NO (hold-to-pause feeder) · 7 Truth table (two rungs XIC/XIO on one switch + table) · 8 NOT logic / examine on-off (flip-to-fix “empty” lamp on PART_EYE) · 9 Double negative (`flip:true`, NC STOP_PB; challenge: light only while STOP is pressed) · 10 Real use: stopped lamp + conveyor pair · 11 Real use: door-open alarm (NC DOOR_SW, flip-to-fix) · 12 Recap + abbreviation table. Quiz: NC at-rest bit, XIO symbol, run XIO bit 0, run XIC on pressed NC, which pair behaves the same, truth-table gap, pick the NOT contact, “XIO ≠ NC wiring”. New glossary: truth table, NOT logic, examine on/off, double negative, limit switch, alarm, LED, SW, MTR (XIO/NC/NO/XIC/normally now list Lesson 2; “limit switch” moved from the sensor entry’s aka to its own entry). Tests: `tests/lessons/lesson-02.test.cjs` (every widget, idle-churn on all 12 slides, iPad taps, build via UI); `tests/react-port.test.cjs` deep-link list updated (`#lesson/2` now opens the lesson; `#lesson/3` is the planned-lesson redirect case; `#l2-stopped-lamp` added).

## Lesson 3 — AND logic: contacts in series · 2026-12-07 · **done**
**Objectives:** build series rungs; say “AND” out loud; use an interlock (permissive) such as a guard door; understand order doesn’t matter for the result.
**New symbols/terms:** series, AND, interlock, permissive, guard door switch, two-hand control (concept only; real two-hand control needs safety hardware — say so).
**Slide outline:** recap rung → two contacts in series → power must pass both → AND truth table → interlock idea (guard door) → order of contacts (same result) → three in a row → don’t: confuse AND with OR → real examples → recap.
**Widgets:** `ladder` `XIC:START_PB, XIC:DOOR_OK → OTE:MOTOR` with a pushbutton and a switch; `ladder` with 3 inputs; `flip:true` exploring `XIC A, XIO B`.
**Quiz:** run-Qs with two bits; identify a series rung picture; “which input combination turns the motor on?”; interlock definition.
**Build:** `l3-guarded-start` — START_PB (NO) + DOOR_CLOSED (switch) → MOTOR (motor). Checks: idle off; door open + START → off; door closed + START → on; release START → off.
**As built (2026-12-07):** 13 slides, widgets on 12: 1 Welcome (finished guarded-start rung) · 2 Recap: one contact, one coil · 3 Two contacts in series (A_SW, B_SW; power stops at the open contact) · 4 Power must pass both (KEY_SW + TEST_PB) · 5 AND truth table (4-row table + live rung; challenge 1 AND 0) · 6 Guard door switch (`device`, DOOR_CLOSED = 1 when shut; safety-hardware note) · 7 Interlock (XIC DOOR_CLOSED + XIC START_PB → MOTOR) · 8 Order does not matter (two rungs, reversed order, lamps always match) · 9 Three in a row / permissives (DOOR_CLOSED + AIR_SW + START_PB) · 10 Mix XIC + XIO (`flip: ['FULL_LS']`, fix “fill unless full”: FILL_PB AND NOT FULL_LS → FILL_SOL) · 11 Don’t confuse AND with OR (series rung vs branch rung on the same two switches — preview of Lesson 4) · 12 Two-hand control idea (LEFT_PB/RIGHT_PB as tap-to-hold switches so it works with one mouse; concept only, certified hardware needed) · 13 Recap + abbreviation table + see-also. Quiz: 3 run-Qs (door open + START; both 1; XIC FILL + XIO FULL), which input combination runs the motor, symbol-Q (two XIC in a row = AND), interlock definition, swapped order = same result, guard door needs safety hardware. Build `l3-guarded-start`: 4 checks (idle, door-open interlock, run, release), broken = START only; hints for missing door contact, branch instead of series, XIO door, missing coil. New glossary: AND logic, permissive, guard door switch, two-hand control, SOL; series and interlock now taught in Lesson 3 (“permissive” moved from the interlock aka list to its own entry; “AND logic” moved from series aka to its own entry); XIC and truth table also list Lesson 3. Tests: `tests/lessons/lesson-03.test.cjs` (every widget, idle-churn on all 13 slides, iPad taps, build via UI, grader cases); `tests/react-port.test.cjs` deep links (`#lesson/3`, `#lesson/3/s/interlock`, `#l3-guarded-start`; `#lesson/4` is now the planned-lesson redirect case). Changed from outline: tag `MOTOR` kept from the outline; the two-hand slide uses switches (“tap to hold”) because two pushbuttons cannot be held at once with a mouse.

## Lesson 4 — OR logic: parallel branches · 2026-12-10 · **done**
**Objectives:** draw a branch; say “OR”; avoid the empty-branch trap; combine AND + OR on one rung.
**New symbols/terms:** branch, parallel, OR, branch start/end, nested branch (mention only, not supported).
**Slide outline:** recap AND → second path idea → branch symbol → OR truth table → two stations (either button lights lamp) → empty path = bare wire (trap) → AND + OR together (`XIC A (XIC B | XIC C)`) → reading branches → recap.
**Widgets:** `ladder` with `{or:[['XIC:PB1'],['XIC:PB2']]}` → OTE LAMP; `ladder` with an empty path to show the trap (`{or:[['XIC:PB1'],[]]}`); combined AND/OR rung.
**Quiz:** branch symbol (symbol `BRANCH`); run-Q OR; empty-branch consequence; which rung is OR.
**Build:** `l4-two-stations` — PB_A, PB_B (NO) → LAMP. Checks: idle off; A → on; B → on; both → on; none → off.
**As built (2026-12-10):** 12 slides, widgets on 11: 1 Welcome (finished two-station call lamp) · 2 Recap: series = AND (A_SW, B_SW) · 3 The second path / parallel (same switches on a branch; challenge: light it with A only) · 4 Branch symbol (`symbol: 'BRANCH'`, branch start/end, “some brands” note: parallel connection; BST/NXB/BND text form) · 5 OR truth table (4-row table + live rung; challenge 0 OR 1) · 6 Real use: two operator stations (CALL_A_PB / CALL_B_PB → CALL_LAMP) · 7 Empty-path trap (`runSwitch`, starts in STOP; rung 1 `{or:[['XIC:CALL_A_PB'],[]]}` lights as soon as the PLC is in RUN, rung 2 correct) · 8 AND + OR (`XIC DOOR_CLOSED` in series before a START_A_PB/START_B_PB branch → MOTOR; certified-hardware don’t) · 9 Bypass bug (door contact inside the top path only — START B goes around it) · 10 XIO in a branch: air-low warning lamp with lamp test (`flip: ['AIR_SW']`, fix XIC → XIO) · 11 More than two paths (three stations; nested branches mentioned, not supported) · 12 Recap + abbreviation table + see-also. Quiz: symbol-Q (BRANCH), 4 run-Qs (OR 1 0, OR 0 0, interlock before branch with door open, XIO AIR_SW OR LAMP_TEST_PB), empty-path consequence, which rung is OR, interlock-inside-one-path bug. Build `l4-two-stations`: palette XIC/XIO/OTE/BRANCH, 5 checks (idle, A only, B only, both, release), broken = two contacts in series; hints for empty path, series instead of branch, XIO, missing coil. New glossary: OR logic, parallel (moved from the branch aka list to its own entry), branch start/end, empty path, operator station, lamp test, nested branch; branch now taught in Lesson 4 (no longer “planned”); truth table and interlock also list Lesson 4. Tests: `tests/lessons/lesson-04.test.cjs` (every widget, idle-churn on all 12 slides, iPad taps incl. flip inside a branch and the RUN switch, build via the UI with a hand-placed branch + empty-path hint, grader cases); `tests/react-port.test.cjs` deep links (`#lesson/4`, `#lesson/4/s/empty-path`, `#l4-two-stations`; `#lesson/5` is now the planned-lesson redirect case); the manifest/PLAN date checks in `tests/verify.cjs` and `tests/styleguide.test.cjs` now expect Lesson 20 on 2026-12-26 (the dates shifted after the 12-08/09 pause). Changed from outline: tags `PB_A`/`PB_B`/`LAMP` became `CALL_A_PB`/`CALL_B_PB`/`CALL_LAMP` (style guide §4: `<WHAT>_<DEVICE-TYPE>`); added the bypass-bug and lamp-test slides.

## Lesson 5 — Start/Stop with a seal-in · 2026-12-13 · **done**
**Objectives:** explain why a momentary START needs a seal-in; build the classic start/stop rung; prove STOP wins.
**New symbols/terms:** seal-in, holding contact, latch (concept), contactor, auxiliary contact (concept), “STOP wins”.
**Slide outline:** problem: lamp goes off when START released → idea: output holds itself → MOTOR contact in parallel with START → add STOP in series (XIC on an NC STOP — recap L2) → STOP wins (series beats branch) → common mistakes (STOP inside the branch, XIO STOP) → recap.
**Widgets:** `ladder` broken (no seal) → `ladder` with seal branch and STOP (`STOP_PB` input `wiring:'NC'`), challenge “start it, let go, then stop it”; `flip:true` on STOP to show XIO mistake.
**Quiz:** seal-in purpose; run-Q seal holding; run-Q STOP pressed; where does STOP go.
**Build:** **existing scenario `seal`** (`build: { scenario: 'seal', … }`). Keep its old Learn/Quiz pages working as the practice version. When opened from the lesson, the lesson bar replaces the old stepper.
**Built (2026-12-13):** 12 slides (goal → problem → idea → holding contact → add STOP → STOP wins → two stop buttons (`STOP_PB` + `ESTOP_PB` in series) → mistake 1 (STOP inside the START path) → mistake 2 (XIO on an NC STOP, flip widget) → contactor / auxiliary contact (io widget + field note) → power loss (PLC RUN/STOP switch; seal-in is off after a restart) → recap), 11 widgets, 8-question quiz (4 `run`, 1 `symbol`, 3 `mcq`), build = existing `seal` scenario (5 required checks). Changes from the outline: added the two-stop-buttons and power-loss slides; the "latch" glossary entry now lists Lesson 5 (still `planned: 7` for OTL/OTU); **`power-cycle` was defined here** (Lesson 7 should reuse it, not redefine it, and add 7 to its `lessons`). `tests/react-port.test.cjs` deep-link case moved: `#lesson/5` is now ready, `#lesson/6` is the planned-lesson-returns-home case.


## Lesson 6 — Stop buttons, overloads & fail-safe wiring · 2026-12-16 · **done**
**Objectives:** apply fail-safe thinking to a start/stop + overload circuit; add an overload (OL) contact in series; explain why a tripped OL must not auto-restart; know that E-stops are hardwired safety, not just PLC logic.
**New symbols/terms:** OL (overload relay) in full, trip/reset, auto-restart hazard; deeper look at E-stop and safety relays (previewed in L1).
**Builds on L1 (do not duplicate):** the NC+XIC vs NO+XIO comparison, cut-the-wire demo and “contact matches the bit, not the label” rule already live on Lesson 1’s `stopcmp` slide (also embedded on the seal-in learn page). Reuse that widget or link to `#lesson/1/s/stop-wiring` as a recap — do not rebuild the side-by-side from scratch. Then go deeper.
**Slide outline:** recap L1 `stopcmp` (1 short slide) → put STOP on a real seal-in rung → overload relay (what it is) → OL contact in series (also NC + XIC) → trip and no auto-restart after reset → E-stop is hardware / safety relays (why a PLC rung is not enough) → recap.
**Widgets:** reuse `stopcmp`; `ladder` seal-in + OL switch (`OL` input `wiring:'NC'`, device 'switch' labelled TRIP), with the existing cut-the-wire idea applied to STOP or OL if useful.
**Quiz:** OL purpose; where OL goes; no auto-restart after reset; e-stop is hardwired. (L1 already asks why NC+XIC and what a broken NO+XIO wire does — don’t repeat those verbatim.)
**Build:** `l6-safe-motor` — START_PB, STOP_PB (NC), OL (NC) → MOTOR with seal-in. Checks like scenario 1 + OL trip + no restart.
**Built 2026-12-16 (changes from the outline):** 11 slides (welcome, stop-recap [shared `stopcmp` widget + link to #lesson/1/s/stop-wiring], stop-rung, ol-what, ol-contact, ol-xio mistake, ol-wire [trip = cut wire], no-restart, auto-restart [seal-in vs maintained RUN switch], estop-hardware [two motors, same program bug, hardwired safety relay modelled as a rung], recap). The OL tag is `MOTOR_OL` (style-guide `_OL` suffix) instead of bare `OL`. Build has 8 checks (idle, start, seal, stop, trip, no-restart, blocked, again). New glossary terms: trip, OL reset (`ol-reset`, not `reset`, because `RES` already expands to “Reset”), auto-restart, hardwired; OL, E-stop, safety relay, fail-safe, wire-break now list Lesson 6.

## Lesson 7 — Latch & unlatch (OTL/OTU) vs seal-in · 2026-12-19 · **done**
**Engine first:** add `OTL`/`OTU` coils (retentive set/reset of a bit) to scan engine, renderer, palette, widget tokens `OTL:TAG`/`OTU:TAG`, tests.
**Objectives:** use OTL/OTU; compare with a seal-in; understand what happens after a power cycle / PLC STOP→RUN (latched bits stay on).
**New symbols/terms:** OTL (Output Latch), OTU (Output Unlatch), retentive, power cycle, alarm acknowledge.
**Slide outline:** recap seal-in → OTL symbol → OTU symbol → set/reset pair → OTL wins? (last rung wins) → power-loss behaviour → when to use which → recap.
**Widgets:** `ladder` OTL/OTU pair with two buttons; side-by-side seal-in vs latch with a “power cycle” button (ladder `runSwitch`).
**Build:** `l7-alarm` — HIGH_TEMP switch latches ALARM_LAMP via OTL; ACK_PB unlatches via OTU only if HIGH_TEMP cleared.
**Built 2026-12-19 (changes from the outline):** 11 slides (welcome [finished alarm to poke], seal-in recap, OTE forgets, OTL symbol, OTU symbol, set/reset pair, last rung wins, power cycle [seal-in motor vs OTL/OTU lamp with one PLC RUN/STOP switch; stacked rungs, like Lesson 6’s two-motor slides], when to use which [latched bit driving a motor restarts by itself after STOP → RUN; safety honesty], alarm acknowledge, recap), 10 widgets, 8-question quiz (3 `run`, 2 `symbol`, 3 `mcq`), build `l7-alarm` with 6 checks (idle, latch, hold, ACK while HIGH, ACK after NORMAL, ACK released). Engine: OTL/OTU coils, retentive bits kept across PLC STOP (`stopBits` / `retentiveTags` in ladder-core; simulator STOP and widget RUN/STOP switch), OTL/OTU in the palette (tap-to-arm and drag), OTL + OTU on one tag is not a double coil. New glossary terms: retentive, alarm acknowledge (`alarm-ack`); OTL, OTU, latch, power-cycle, seal-in, alarm now list Lesson 7. `tests/react-port.test.cjs` deep-link case moved: `#lesson/7` is now ready, `#lesson/8` is the planned-lesson-returns-home case.

## Lesson 8 — Internal bits, memory & the one-coil rule · 2026-12-22 · **done**
**Objectives:** use internal (memory) bits; name tags well; avoid double coils; read rungs top-down (later rungs see new values).
**New symbols/terms:** internal bit, double coil, one-coil rule, scan order, tag naming, lint check.
**Widgets:** `ladder` with `RUN_REQ` driving `MOTOR` and `GREEN_LAMP`; `choice` tag-naming mini-quiz (new event-driven widget, zero timers); `ladder` double-coil demo (`BTN_A` / `BTN_B` → `LAMP`); `stepOnly` single-scan demos (new zero-timer mode) for last-rung-wins and scan-order good vs 1-scan lag; OR fix; OTL/OTU exception.
**Build:** `l8-run-request` — START_PB/STOP_PB (NC) seal-in `RUN_REQ` (new `io.internal` row in Live I/O only, no plant device), `RUN_REQ` drives `MOTOR` and `GREEN_LAMP`; custom lint flags double coils and verifies both outputs read `RUN_REQ`.

## Lesson 9 — Timers I: TON on-delay · 2026-12-25 · **done**
**Objectives:** use a TON; read PRE/ACC (ms vs s); use EN/TT/DN bits; know TON resets when its rung goes false; filter a bumpy sensor (debounce).
**New symbols/terms:** TON, PRE, ACC, EN, TT, DN, ms (shared), timing diagram, time base, contact-bounce/debounce (shared).
**Widgets:** `ladder` TON 3 s / 2 s / 500 ms demos, EN/TT/DN side-by-side handoff, momentary release-early reset, debounce sensor demo; embedded `timer-preset` calculator (slide 3, zero timers); static inline SVG timing diagram (slide 10, zero timers); event-driven `choice` mini-quiz (slide 11, zero timers).
**Engine/plumbing:** `registry.js` forwards `st.waitFor` for data-driven scenarios; `simulator.js` shows and updates the live `T1` timer row for registered timer scenarios; `widgets.js` adds `.wgt .wgt-calc` on `calcWidget`.
**Quiz:** 8 questions (7 to pass): TON symbol, TON meaning, EN+TT mid-count, run-Q on T1.DN (counting), run-Q on T1.TT (counting), run-Q on T1.DN (done), reset rule, time-base math (3 s ÷ 0.01 s = 300).
**Build:** `l9-delay-lamp` — switch ON → lamp after 3 s (`waitFor` 2.5–3.5 s check); switch OFF → lamp off immediately and `T1.ACC = 0`. Broken demo uses `T1.EN` instead of `T1.DN`.

## Lesson 10 — Timers II: TOF off-delay · 2026-12-28 · **done**
**Engine first:** TOF (DN true while rung true and for PRE after it goes false).
**Build:** `l10-fan-rundown` — HEATER switch; FAN runs while heater on and 5 s after.
**Built 2026-12-28.** TOF added to `engine.js` (`mkTimer(..., type)`, `evalTimer` off-delay branch; DN off at power-up until the rung has been true once; turning the rung true again resets ACC), `parseTok` (`TOF:T1:5s`), simulator timer drawing, palette chip, placement and live timer-row label. 14 slides: welcome fan run-down · why a TON cannot do it · TOF symbol · DN turns on at once · the off-delay · ACC + `timer-preset` calculator · EN · TT · after the run-down (XIO DN) · restart · static SVG timing diagram · TON-or-TOF choice · common mistakes (flip DN to XIO) · recap. Quiz 8 (7 to pass). Build `l10-fan-rundown` (HEATER_SW, TOF T1 5 s, T1.DN → FAN; 5 checks incl. `waitFor` fan-stop timing and restart); broken demo uses a TON. Tags: `HEATER_SW`, `FAN`. New glossary terms: off-delay, run-down. `tests/react-port.test.cjs` deep-link case for the not-ready lesson moved from `#lesson/10` to `#lesson/11`, plus L9/L10 deep-link cases.

## Lesson 11 — Timers III: RTO retentive timer & RES · 2026-12-31 · **done**
**Engine first:** RTO (holds ACC when rung false) + RES coil (clears timer/counter).
**Build:** `l11-service-reminder` — MOTOR_RUN accumulates; SERVICE_LAMP after 10 s total runtime; RESET_PB clears.

**Built 2026-12-31.** RTO and RES added to `engine.js` (RTO holds ACC and DN when its rung goes false and across PLC STOP; RES clears ACC, EN, TT and DN of the named timer or counter), `parseTok` (`RTO:T1:10s`, `RES:T1`), simulator timer and coil drawing, palette chips, placement, RES tag list and live timer-row label. 14 slides (12 with widgets): welcome service reminder · why a TON forgets · RTO symbol · ACC holds during a pause (TON vs RTO) · TT · DN stays on · RES symbol · reset only while the motor is off · PLC STOP keeps RTO time · preset with `timer-preset` calculator · static SVG timing diagram · choose TON/TOF/RTO · common mistakes (flip DN to XIO) · recap. Quiz 8 (7 to pass). Build `l11-service-reminder` (MOTOR_RUN, RTO T1 10 s, RES T1 from RESET_PB, T1.DN → SERVICE_LAMP; 6 checks); broken demo uses a TON. New glossary terms: runtime, runtime counter, service reminder; RTO and RES now taught in Lesson 11. `tests/react-port.test.cjs` deep-link case: `#lesson/11` is ready, `#lesson/12` is the planned-lesson-returns-home case.

## Lesson 12 — Project: conveyor start warning horn · 2027-01-03 · planned
**Objectives:** combine seal-in + internal bit + TON + TT/DN into a real start-up sequence.
**Slides:** recap seal-in → RUN_REQ memory bit → TON on RUN_REQ → TT drives horn → DN drives motor → STOP resets everything → walkthrough timing diagram → recap.
**Build:** **existing scenario `horn`** (`build: { scenario: 'horn', … }`).

## Lesson 13 — Counters: CTU, CTD and RES · 2027-01-06 · planned
**Engine first:** CTU/CTD with rising-edge counting, `.ACC/.PRE/.DN`, RES.
**Build:** `l13-batch` — PART_EYE sensor counts boxes; after 5, BATCH_DONE lamp; RESET_PB.

## Lesson 14 — One-shots (ONS) & signal edges · 2027-01-09 · planned
**Engine first:** ONS (true for one scan on false→true).
**Build:** `l14-toggle` — one PB toggles a lamp on/off (ONS + latch logic).

## Lesson 15 — Compare instructions (EQU, NEQ, GRT, LES, GEQ, LEQ) · 2027-01-12 · planned
**Engine first:** numeric tags, compare boxes as contacts; widget input type `slider` for a number.
**Build:** `l15-level-alarms` — LEVEL slider; HIGH lamp > 80, LOW lamp < 20.

## Lesson 16 — Analog basics & scaling · 2027-01-15 · planned
**Engine first:** analog input slider (raw 0–32767 or 4–20 mA), simple scaling instruction (SCP-style) or CPT formula.
**Build:** `l16-scale` — show % level from raw counts; compare against setpoints.

## Lesson 17 — Tank level control with hysteresis · 2027-01-18 · planned
**Engine first:** tank plant graphic (level rises when pump on, falls with demand).
**Build:** `l17-tank` — PUMP on below 20 %, off above 80 %, no chatter; HIGH alarm latch.

## Lesson 18 — Sequencing: steps & state logic · 2027-01-21 · planned
**Build:** `l18-mixer` — START → FILL (until level) → MIX (TON 5 s) → DRAIN (until empty) → done; STOP aborts. Uses step bits + timers.

## Lesson 19 — Troubleshooting & reading someone else’s ladder · 2027-01-24 · planned
**Objectives:** follow power flow; find the blocking contact; cross-reference a tag; use the I/O LEDs vs program view; force vs simulate (concept, with safety warning).
**Build:** `l19-fix-it` — scenario loads a pre-built program with 3 planted faults (XIO instead of XIC, double coil, missing seal); learner fixes it until checks pass (needs scenario option `start: <program>`).

## Lesson 20 — Capstone: a mini sorting machine · 2027-01-27 · planned
**Build:** `l20-sorter` — conveyor start/stop with warning horn, PART_EYE + HEIGHT_EYE, tall parts diverted by a gate solenoid (TON pulse), counter of good parts, full-batch stop. Many graded checks; certificate-style completion screen.
