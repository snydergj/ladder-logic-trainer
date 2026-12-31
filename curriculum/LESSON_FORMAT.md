# Lesson format — how to add a lesson to Ladder Lab

This is the complete reference for writing a lesson. A run with **no other context** should be able to add Lesson N by reading this file, `PLAN.md` (what to teach) and `src/content/lessons/lesson-01.js` (a full working example).

Adding a lesson = **one new file + one manifest edit + glossary entries + (optional) one test file**:

| What | Where |
|------|-------|
| Lesson data (slides, quiz, build exercise) | `src/content/lessons/lesson-NN.js` (NN = two digits, e.g. `lesson-02.js`) |
| Make it playable | `src/content/lessons/manifest.js` → set `status: 'ready'`, `file: 'lesson-NN.js'`, `build: '<scenario id>'` |
| New words / symbols | append to `src/content/glossary.js`; add `N` to `lessons: [...]` of every term the lesson teaches |
| Lesson-specific interactive tests | `tests/lessons/lesson-NN.test.cjs` (generic checks run automatically) |
| Status / date | `curriculum/PLAN.md` table + section (`planned` → **done**) |

The app is **React 19 + Vite 7** (since 2026-12-05). A lesson is still **plain data**: you never touch React components or package code to add one. `src/content/lessons/index.js` picks up every `lesson-NN.js` at build time (`import.meta.glob`) and plays the ones the manifest marks `ready`.

Where things live (folders are already split the way the shared monorepo will be, architecture.md §2.1):

| Folder | What | Daily lesson run touches it? |
|---|---|---|
| `src/content/` | lessons, manifest, glossary terms (course content) | **yes** |
| `src/packages/ladder-core/` | program model, scan engine, scenarios, grader (no DOM) | only for new instructions (engine-first lessons) |
| `src/packages/widgets/` | slide widgets (`ladder`, `device`, `io`, `scan`, `stopcmp`, `calc`) | only for a new widget type |
| `src/packages/lesson-engine/` | slide deck, quiz engine (8 / 7), lesson registry + schema check | no |
| `src/packages/{glossary,calculators,progress,ui}/` | glossary UI, shared calculators, storage adapter + progress, Report-an-issue button | no |
| `src/simulator/` | simulator editor, I/O panel, practice-scenario Learn/Quiz/Build flow | only for engine-first lessons |
| `src/config.json` | the one feature-flag file (Report-an-issue hidden, LLM tutor off) | no |

Commands (from `/workspace/ladder-trainer`; run `npm ci` once if `node_modules/` is missing):

* `npm run test:content` — lesson schema, manifest ↔ files, glossary links (no browser, seconds).
* `npm run build` — Vite build into `dist/` (base `/ladder-logic-trainer/`).
* `npm run preview` — serves `dist/` at `http://localhost:4173/ladder-logic-trainer/` (leave it running in the background).
* `npm run test:e2e` — the full headless suite against the preview server. `npm test` = content + build + e2e (start the preview first).

---

## 1. Tone and content rules (beginners!)

* Audience: engineers new to PLCs, interns. **Assume they know no PLC words.**
* Short sentences. One idea per sentence. Plain words (“turns on”, “blocks power”).
* **Every abbreviation is spelled out** on the slide where it first appears (`abbr` list) and exists in `src/content/glossary.js`.
* **Every technical term is a glossary link** the first time it appears on a slide: `[[term]]`.
* **One symbol or concept per slide.** Slides follow the order a program is built: earlier slides are the parts, later slides combine them. Each slide should feel like “the previous slide + one new thing”.
* **Every concept slide has an interactive widget** if at all possible (target ≥ 70 % of slides; tests enforce it). Learners should press, flip and watch — not just read.
* Generic, vendor-neutral content only. No employer-, site- or customer-specific examples. Mention vendor names only as “some brands call this …”.
* Safety honesty: when a topic touches safety (stops, e-stops, guards), say that real safety functions use certified hardware, not just PLC logic.

## 1a. Shared style-guide rules (v1.1, `/workspace/training-coordinator/style-guide.md`) — these win over anything above

* **Course name:** “Ladder Lab” in every user-facing place (title, header, README, lesson text). Do not use the old all-caps lockup. The repo name `ladder-logic-trainer` stays until the coordinated rename.
* **Quiz:** exactly **8 questions, 7 to pass** (section 6).
* **Tag names:** `START_PB`, `STOP_PB`, `ESTOP_PB` for the standard pushbuttons — never bare `START`, `STOP` or `ESTOP` as a program or widget tag. Other suffixes: `_SW` switch, `_LS` limit switch, `_EYE` photo-eye, `_PROX` proximity, `_LAMP`, `_HORN`, `_SOL`, `_MTR`, `_OL`, `_LVL`, `_TMR`, `_CNT`. `UPPER_SNAKE_CASE`, at most 24 characters. The tag names the function, not the NO/NC state.
* **Colour:** red means stop, fault, alarm, fail or E-stop **only**. Pushbuttons are red only when they are STOP-type (the widget decides from the tag/label); a “Don’t” card, an open contact or a delete button is not red. Amber = caution and +V; cyan = links, info and 0 V; green = ON / pass.
* **Instruction slides** carry a short “Some brands call this …” note with the IEC 61131-3 name (XIC → normally open contact, XIO → normally closed contact, OTE → coil, TON/TOF → on-/off-delay timer, RTO → retentive timer, CTU/CTD → up-/down-counter, ONS → rising-edge / one-shot). Put it in the slide’s `note`.
* **Calculators:** if a slide, example or quiz question needs a calculation, embed the shared calculator next to it: slide widget `{ type: 'calc', calc: 'timer-preset' }` (see 5.8). Do not write one-off calculators.
* **Field notes:** a short real-world aside goes in the slide’s `fieldNote` (5.9), not in the lead.
* **Touch (iPad / iPhone) rules for widgets:** write to the DOM only when a value changed (use `setText` / `setHTML` / `setData` in `src/packages/widgets/widgets.js`); widgets are imperative on purpose — they live outside React so their 50 ms scan never re-renders the page; never run a timer that rewrites a control the learner may be tapping; no `preventDefault` or `stopPropagation` on `pointerdown` (use `touch-action` in CSS instead); no CSS `zoom` (use `transform: scale` and size the box); tap targets at least 44 px on touch; keep controls from moving between taps (reserve space for text that changes). `tests/verify.js` has a touch regression test for the STOP wiring slide and an idle-churn check on every slide.
* **Links:** never link to a raw-file proxy, CDN or other mirror of the repo. Use relative links or `https://snydergj.github.io/<repo>/...` (Ladder: `ladder-logic-trainer`, Cabinet: `control-cabinet-trainer`, Automation: `automation-lab`).
* **See also** (end of lesson, recap slide): up to three links in the order Program it (Ladder), Wire it (Cabinet Lab), Pick or understand the device (Automation Lab).

## 2. The lesson file

```js
/* Lesson N — <title>. Format: curriculum/LESSON_FORMAT.md
   File: src/content/lessons/lesson-NN.js — plain data, no imports. */
export default {
  n: 2,                                   // lesson number (matches manifest + PLAN.md)
  id: 'lesson-02',
  title: 'Normally closed devices & the XIO contact',   // MUST equal manifest title
  subtitle: 'One line shown on the lesson card.',
  minutes: 15,                            // rough time, shown on the card
  objectives: ['…', '…', '…'],            // ≥ 3, learner-facing ("Explain why…", "Use XIO to…")
  terms: ['xio', 'nc', 'truth-table'],    // glossary ids this lesson TEACHES (each must list N in src/content/glossary.js `lessons`)
  slides: [ /* §3 */ ],
  quiz: { questions: [ /* §6, exactly 8 items */ ] },
  build: { /* §7 */ }                     // or null if the lesson has no build exercise
};
```

The lesson registry (and `npm run test:content`) rejects a lesson without `n`, `title`, `slides`, or with a quiz that is not exactly 8 questions. All text fields accept a little HTML (`<b> <i> <code> <br> <u>`) and glossary links.

## 3. Slides

```js
{
  id: 'xio',                 // unique within the lesson (kebab-case)
  type: 'concept',           // 'intro' | 'concept' (default) | 'symbol' | 'summary'
  short: 'XIO contact',      // REQUIRED. 1–2 words. Shown in the build-up "trail" and slide kicker
  trail: true,               // false = hide from the trail (use for intro/recap)
  title: 'XIO: the “is it OFF?” contact',
  symbol: 'XIO',             // optional: big symbol drawing next to the title (LadderSymbols key, §5.6)
  abbr: [['XIO', 'Examine If Open'], ['NC', 'Normally Closed']],   // spelled-out abbreviations (become glossary chips)
  lead: 'What it is, in 1–3 short sentences, with [[links]].',      // REQUIRED for concept/symbol slides
  widget: { type: 'ladder', … },                                    // §5 — the interactive part
  usedFor: 'What it’s used for (real machines).',                   // REQUIRED for concept/symbol slides
  analogy: 'A real-world analogy (doorbell, light switch, fridge door…).',  // REQUIRED for concept/symbol slides
  dos:   ['Do …'],           // REQUIRED (≥ 1) for concept/symbol slides
  donts: ['Don’t …'],        // REQUIRED (≥ 1) for concept/symbol slides
  keyPoints: ['…'],          // optional "Remember" card (use on intro/summary)
  body: '<table>…</table>',  // optional extra HTML (e.g. the recap abbreviation table)
  note: 'Small print: other names for the same thing, etc.',
  terms: ['xio', 'nc']       // optional "Words on this slide" chips (glossary ids)
}
```

Slide types:

| type | Use | Required fields |
|------|-----|-----------------|
| `intro` | first slide: show the finished thing to poke at, how to navigate | `title`, `short`, `lead` (widget strongly recommended) |
| `concept` | one idea (default) | `title`, `short`, `lead`, `usedFor`, `analogy`, `dos`, `donts` |
| `symbol` | one ladder instruction (same layout as concept; set `symbol:`) | same as concept + `symbol`, `abbr` |
| `summary` | last slide: recap | `title`, `short`, `keyPoints` (and usually the abbreviation table in `body`) |

Recommended deck: **10–14 slides**: intro → recap of what they already know (1 slide max) → new parts one by one → combine → common mistake (often with `flip:true`) → real-world use → summary.

Rendering (automatic): desktop shows text left, widget right; phones show **lead → widget → cards**. Navigation: Back/Next buttons, ←/→/Home/End keys, swipe on touch, progress dots, “3 / 13” counter, trail of `short` labels. The last slide’s Next becomes “Take the quiz →”.

## 4. Glossary links in text

* `[[XIC]]` → looks up by id, term, expansion or any `aka` (case-insensitive) and renders a tappable, dotted-underlined word that opens a popover (term, expansion, symbol drawing, definition, “see Lesson N”, “Open in glossary →”).
* `[[shown text|id]]` → custom display text, e.g. `[[inputs|input]]`, `[[power rails|power-rail]]`.
* Unknown links render red (`.gl-missing`) and **fail the tests**. Add the term to `src/content/glossary.js` first.
* Works in: slide `title`, `lead`, `body`, `usedFor`, `analogy`, `dos`, `donts`, `keyPoints`, `note`, widget `caption`/`tryIt`/challenge text, quiz prompts/answers/explanations, build `intro`.

## 5. Interactive widgets (`slide.widget`)

All widgets run on the **real scan engine** (`LadderCore.scanProgram`) every 50 ms while the slide is visible, and stop when you leave the slide. Common optional keys for every widget:

| key | meaning |
|-----|---------|
| `caption` | HTML line shown above the widget (“Flip the PLC to RUN…”) |
| `tryIt` | list of HTML steps shown under it (“Hold START…”) |

### 5.1 Compact rung format (used by widgets, quiz `run` questions, build `solution`/`broken`)

```js
rungs: [
  { logic: ['XIC:START_PB', { or: [['XIC:A'], ['XIO:B', 'XIC:C']] }], outputs: ['OTE:LAMP'] },
  { logic: ['XIC:RUN_REQ'], outputs: ['TON:T1:3s'] },   // timer: TON:<tag>:<preset>  ('3s' or ms '500')
  { logic: ['XIC:HIGH_TEMP'], outputs: ['OTL:ALARM_LAMP'] },          // OTL:<tag>  latch: rung TRUE sets the bit to 1, FALSE leaves it
  { logic: ['XIC:ACK_PB', 'XIO:HIGH_TEMP'], outputs: ['OTU:ALARM_LAMP'] },  // OTU:<tag>  unlatch: rung TRUE clears the bit to 0, FALSE leaves it
  { logic: ['XIC:T1.DN'], outputs: ['OTE:MOTOR'] },
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T2:10s'] },               // RTO: retentive timer, holds ACC when FALSE
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T2'] }                   // RES: clears timer/counter T2
]
```

Tokens supported today: `XIC:TAG`, `XIO:TAG`, `OTE:TAG`, `OTL:TAG`, `OTU:TAG`, `TON:Tn:<preset>`, branch `{ or: [[…], […]] }` (one level, no nesting). TOF token (Lesson 10): `TOF:Tn:<preset>`, e.g. `TOF:T1:5s`. Timer bits usable as contacts: `T1.EN`, `T1.TT`, `T1.DN`. An empty `logic: []` = rung with no conditions (always true in RUN). RTO token (Lesson 11): `RTO:Tn:<preset>`, e.g. `RTO:T1:10s` or `RTO:T1:500` (ms). An RTO counts while its rung is TRUE and holds ACC and DN when the rung is FALSE, and across PLC STOP. RES token (Lesson 11): `RES:Tn`, e.g. `RES:T1`. While its rung is TRUE, RES clears that timer's or counter's ACC, EN, TT and DN. New instructions (CTU, CTD, ONS, compares) need engine work first — see PLAN.md “Engine work rule”, then add the token to `parseTok` in `src/packages/widgets/widgets.js` and document it here.

### 5.2 `ladder` — live rung(s)

```js
{ type: 'ladder',
  rungs: [ … ],                                         // §5.1
  inputs:  [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green' }],
           // device: 'pb' (momentary, press-and-hold) | 'switch' (maintained toggle)
           // wiring: 'NO' (bit = 1 while actuated) | 'NC' (bit = 1 at rest, 0 while actuated); color: green|red (red only for STOP-type buttons)
           // switch words: onText / offText, e.g. an NC guard switch { device:'switch', wiring:'NC', onText:'OPEN', offText:'CLOSED' }
  outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' }],   // show: lamp | motor | horn; color: green|red|amber
  flip: true,               // true = every contact can be tapped to flip XIC ⇄ XIO; or ['START_PB'] to limit
  runSwitch: true,          // show a PLC RUN/STOP switch (default: always RUN)
  startRunning: false,      // initial position of that switch
  showBits: ['START_PB'],   // bit chips under the rung (default: all inputs + outputs; false = none)
  bits: { RUN_REQ: true },  // initial values for tags with no device
  stepOnly: true,           // zero-timer single-scan mode: adds "Run 1 scan" + "Reset" buttons (scan-order demos)
  challenge: { text: 'Light the lamp.', expect: { LAMP: true }, flipped: false, running: true, doneText: 'Nice!' }
}
```

Several rungs are fine (Lesson 1 slide 12 has a NO START button on rung 1 and an NC guard switch on rung 2); `flip: true` makes every contact flippable.

`challenge` turns ✅ (and stays done) the first time **all** given conditions hold: `expect` bits, `flipped: true` (learner flipped a contact), `running: true/false` (PLC switch). Use challenges generously — they turn reading into doing.

### 5.3 `device` — a field device on its own

```js
{ type: 'device', devices: [
  { kind: 'pb', wiring: 'NO', label: 'START', tag: 'START_PB', title: 'Pushbutton · momentary', note: 'Springs back.' },
  { kind: 'switch', wiring: 'NC', label: 'DOOR', tag: 'DOOR_SW' },
  { kind: 'lamp', tag: 'LAMP', label: 'Lamp', color: 'green', title: 'Pilot light' },   // output: learner flips the bit
  { kind: 'motor', tag: 'MOTOR', label: 'Motor' }
], challenge: { text: '…', expect: { STOP_PB: false } } }
```

Input devices show the button/switch, an animated contact drawing (open/closed, wire glows when current flows), the sentence “Pressed → contacts CLOSED → current flows → bit = 1”, an input LED and the bit. Output devices show a lamp/motor/horn and an “output bit” switch.

### 5.4 `io` — the big picture

```js
{ type: 'io', input: { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' },
  output: { tag: 'LAMP', label: 'Lamp', show: 'lamp' }, rungs: [ … ] /* default: XIC input → OTE output */ }
```

Field device → wire → PLC (input card LED, CPU with the rung drawn small, output card LED) → wire → output device.

### 5.5 `scan` — slow-motion scan cycle

```js
{ type: 'scan', input: { tag: 'START_PB', label: 'START' }, output: { tag: 'LAMP', label: 'Lamp' }, rungs: [ … ], phaseMs: 900 }
```

Three phase cards (READ / SOLVE / WRITE) light up in turn; input memory, the rung, output memory and the real output update only in their phase. Buttons: Pause/Play, Step, Real speed / Slow motion.

### 5.6 `stopcmp` — STOP wiring comparison (fail-safe)

```js
{ type: 'stopcmp',
  tryIt: ['Hold STOP on each side…', 'Cut the wire on the left…'],
  challenge: { text: 'Cut the wire on both sides and compare.', cutBoth: true, doneText: '…' } }
```

Two live mini-circuits side by side, each with a field-wiring view (STOP pushbutton → wire → PLC input LED and bit) plus its rung driving a motor:

* **Left (recommended):** STOP wired NC + XIC. At rest bit = 1, motor ON; press STOP → bit 0, motor OFF.
* **Right:** STOP wired NO + XIO. Same behaviour in normal use.
* **✂ Cut the wire** on each side: NC+XIC fails safe (motor stops / can’t start); NO+XIO keeps running and STOP does nothing (dangerous).
* **Show mismatch:** NC wiring + XIO — the motor can never start at rest (the contact must match the wiring).

Test hooks: `.wgt-stopcmp[data-mismatch]`, `.wside[data-kind="nc-xic"|"no-xio"|"mismatch"][data-bit][data-out][data-broken][data-pressed][data-hazard]`, `[data-act="cut"]`, `[data-act="mismatch"]`. Challenge option `cutBoth: true` completes when both main sides have been cut. Reuse this widget (or link to `#lesson/1/s/stop-wiring`) in Lesson 2 and Lesson 6 rather than rebuilding the comparison.

### 5.8 `calc` — embedded shared calculator
`{ type: 'calc', calc: 'timer-preset' }` mounts a card from `src/packages/calculators/calculators.js` (same ids, class names `.calc`, `.calc-result`, `.calc-invalid` and `data-calc="<id>"` as the other Labs). Only `timer-preset` exists so far (time base, wait time ⇄ preset counts, `T1.PRE` / `T1.ACC` read-out). To add `ohms`, `loop-scale`, `fla` or `vdrop`, register one factory in `calculators.js`; no other file changes. The simulator’s timer “PRE and ACC” learn card embeds it. Red is used only for invalid input.

### 5.9 `fieldNote` — a short “Field note” callout (slide key, not a widget)
`fieldNote: { title: 'Field note: …', html: '<p>…</p><ul><li>…</li></ul>', link: { href, text } }` renders a cyan callout under the slide’s cards (after the widget on phones). `html` takes the same `[[glossary links]]`. `link` opens in a new tab; use it to point at another Lab for detail. Lesson 1’s “Outputs” slide uses it for protecting I/O (flyback diodes, RC snubbers, MOVs, decoupling capacitors).

### 5.8 `choice` — event-driven mini-quiz (e.g. tag naming)

```js
{ type: 'choice',
  items: [{ prompt: 'Best tag for a green start button?',
    options: [
      { label: 'START_PB', ok: true, why: 'Clear function and _PB suffix.' },
      { label: 'I:1/0', ok: false, why: 'That is a wire address, not a tag.' }
    ] }],
  challenge: { text: 'Pick the best tag for each item.', doneText: 'All right!' } }
```

Pure button clicks with zero timers (`touch-action: manipulation`). Test hooks: `.wgt-choice[data-solved][data-total]`, `.wch-item[data-idx]`, `.wch-opt[data-ok]`, `.wchal[data-done]`.

### 5.7 Symbol keys (`slide.symbol`, glossary `symbol`, quiz `symbol`)

`XIC XIO OTE OTL OTU TON TOF RTO CTU CTD RES ONS EQU GRT LES BRANCH RAILS RUNG PB_NO PB_NC SW_NO SW_NC LAMP MOTOR HORN` — drawn by `LadderSymbols.svg(key)` in `glossary-ui.js`. Add a new key there (a small SVG drawing function) if a lesson needs one.

## 6. Quiz (`quiz.questions`: exactly 8 items, 7 to pass)

**Style guide v1.1 rule: exactly 8 questions, 7 correct to pass** (no percentage; `quiz.js` has `QUIZ_LENGTH = 8`, `PASS_MARK = 7`). Mix recall, “what happens if” and troubleshooting questions, and give every option a reason (`explain`). Question order and answer order are shuffled on every attempt. Failing offers “← Back to the slides” and “Retry”. Passing unlocks the build step.

```js
{ type: 'mcq', prompt: 'What does <b>PLC</b> stand for?', answer: 'Programmable Logic Controller',
  wrong: ['Power Line Circuit', 'Personal Logic Computer', 'Programmed Lamp Controller'], explain: 'A [[PLC]] is …' },

{ type: 'symbol', symbol: 'XIC', prompt: 'Which instruction is this symbol?',   // prompt optional
  answer: 'XIC — Examine If Closed', wrong: ['OTE — Output Energize', 'XIO — Examine If Open', 'A power rail'], explain: '…' },

{ type: 'run', prompt: 'Rung: <code>XIC START_PB</code> → <code>OTE LAMP</code>. START_PB = 1. Will the lamp turn on?',
  rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }], bits: { START_PB: 1 }, target: 'LAMP', show: ['START_PB'],
  explainYes: 'Shown when the engine says YES.', explainNo: 'Shown when the engine says NO.' }
```

`run` questions draw the rung, and the **correct answer is computed by the scan engine** (one scan with `bits`), then the power flow is revealed after answering — so the quiz can never disagree with the simulator. Mix the three types; write wrong answers that are believable beginner mistakes; every `explain` teaches, not just “correct!”.

## 7. Build exercise (`build`)

Two ways:

**(a) Reuse an existing simulator scenario** (Lesson 5 → `'seal'`, Lesson 12 → `'horn'`):

```js
build: { scenario: 'seal', title: 'Start/stop motor with a seal-in', intro: '<p class="lesson-intro"><b>Lesson 5 build:</b> …</p>' }
```

**(b) Define a new scenario as data** (registered automatically by the lesson registry through `registerScenario` in `src/packages/ladder-core/engine.js`):

```js
build: {
  title: 'Wire START_PB to the LAMP',                 // shown in the lesson bar
  intro: '<p class="lesson-intro"><b>Lesson N build:</b> step-by-step what to place.</p>',   // prepended to the brief
  scenario: {
    id: 'l2-stopped-lamp',                           // unique; convention lN-<name>
    title: 'Lesson 2 · Build: machine-stopped lamp', tab: 'L2 · Stopped lamp',
    palette: ['XIC', 'XIO', 'OTE'],                  // any of XIC XIO OTE TON BRANCH
    io: {
      inputs:   [{ tag: 'RUN_SW', label: 'RUN', device: 'switch', wiring: 'NO', key: 'r', desc: 'selector switch · 1 when ON' }],
      internal: [{ tag: 'RUN_REQ', desc: 'internal memory bit', note: 'no wire · inside PLC' }],  // optional: shown in Live I/O only, no plant device
      outputs:  [{ tag: 'STOPPED_LAMP', label: 'Stopped', show: 'lamp', color: 'red', desc: 'red pilot light' }]
    },                                               // contactTags/coilTags default to inputs+internal / internal+outputs (override if needed)
    brief: '<p class="goal"><b>Goal:</b> …</p><table class="iotable">…</table>',
    checks: [                                        // behaviour tests, run on a fresh PLC each
      { id: 'idle', title: 'Lamp is ON when the machine is not running',
        steps: [{ label: 'RUN switch off', set: {}, expect: { STOPPED_LAMP: true } }] },
      { id: 'run', title: 'Switching RUN on turns the lamp OFF',
        steps: [{ label: 'Turn RUN on', set: { RUN_SW: true }, expect: { STOPPED_LAMP: false } }] },
      { id: 'back', title: 'Switching RUN off turns it back ON', steps: [
        { label: 'Turn RUN on',  set: { RUN_SW: true },  expect: { STOPPED_LAMP: false }, setup: true },
        { label: 'Turn RUN off', set: { RUN_SW: false }, expect: { STOPPED_LAMP: true } }] }
    ],
    hints: {                                          // per-check plain-language help when it FAILS
      idle: (a) => a.contacts.some((c) => c.tag === 'RUN_SW' && c.type === 'XIC') ? 'Your contact is XIC … flip it to XIO.' : 'Generic help…',
      run: 'A string works too.'
    },
    solution: [{ logic: ['XIO:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],
    broken:   [{ logic: ['XIC:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],   // a typical mistake (must FAIL a check)
    solTitle: 'Solution: …', solHTML: '<ul class="why-list"><li>…</li></ul>', solNote: 'Shown with …',
    solPhys: { RUN_SW: false },                      // input state used to draw the solution modal (default: first input actuated)
    okTail: 'the lamp logic works!', next: 'Next up: Lesson 3 — …'
  }
}
```

Check step fields: `set` = physical inputs at the start of the step (`true` = pressed / switched on; NC wiring is applied for you), `expect` = output/memory bits after the step, `ms` = how long to run (default 200 ms), `setup: true` = a prerequisite (if it fails the check shows “blocked”, not “fail”). Timer checks: give a step `ms: 3500`, or use the built-in scenario format with `waitFor` (see `CHECKS_HORN` in `app.js`).
`hints[checkId]` may be a string or `(analysis, failed) => string`. `analysis` has `contacts [{type, tag, branchId}]`, `coils [{tag}]`, `timers`, `branches`, `unassigned`, `emptyPaths`, `emptyLogicRungs` (see `analyze()` in `src/packages/ladder-core/engine.js`). A default “double coil” lint is added automatically.

The build opens the simulator in **lesson mode** (`#lesson/N/build`): lesson bar on top (← Slides, title, status, “Next lesson”), the old Learn/Quiz stepper and scenario tabs hidden, pro tips still active, Live I/O and the plant panel generated from `io` (pushbuttons/switches with keyboard `key`, lamps/motors/horns). When “Grade my circuit” passes every required check, the lesson is marked **complete** and the next lesson unlocks.

## 8. Glossary entries (`src/content/glossary.js`)

```js
{ id: 'xio', term: 'XIO', expand: 'Examine If Open', aka: ['normally closed contact', 'examine off'], cat: 'symbol',
  symbol: 'XIO', lessons: [1, 2], planned: 2,
  def: '1–3 short plain sentences.', more: 'Optional extra sentence.' }
```

* `cat`: `symbol` | `abbr` (must have `expand`) | `device` | `concept`.
* `lessons`: every lesson that teaches it (drives “see Lesson N” links). Add `N` for every id in the lesson’s `terms`.
* `planned`: lesson where it will be taught fully (“coming in Lesson N”) — remove or leave once taught.
* Keep ids stable forever (they are in URLs: `#glossary/xio`).

## 9. Manifest entry (`src/content/lessons/manifest.js`)

```js
{ n: 2, id: 'lesson-02', date: '2026-12-06', status: 'ready', file: 'lesson-02.js', build: 'l2-stopped-lamp',
  title: 'Normally closed devices & the XIO contact', summary: 'One line shown before the lesson is ready.' }
```

`title` must equal the lesson file’s `title`; `build` must equal the build scenario id (or `null`).

## 10. Tests

Tests run against the **built** app, never the source:

```bash
cd /workspace/ladder-trainer
npm run test:content                          # schema, manifest, glossary links (no browser)
npm run build                                 # dist/
npm run preview > /tmp/ll-preview.log 2>&1 &  # http://localhost:4173/ladder-logic-trainer/ (skip if already running)
npm run test:e2e                              # node tests/verify.cjs: headless Chrome via playwright-core
```

`tests/verify.cjs` uses `playwright-core` (falls back to `/workspace/pw-tools/node_modules/playwright-core`) and `/usr/bin/google-chrome` (`CHROME=/path` to override). `APP_URL=https://snydergj.github.io/ladder-logic-trainer/ node tests/verify.cjs` (= `npm run test:live`) runs the same suite against the live site. Test files are CommonJS (`.cjs`) because the package is an ES module. It must end with `ALL VERIFICATION CHECKS PASSED` and **no console errors**.

**Generic per-lesson checks — automatic.** `tests/lesson-checks.cjs` runs for every manifest entry with `status: 'ready'`:
manifest matches · ≥ 6 slides with unique ids, `title` and `short` · every concept/symbol slide has lead, usedFor, analogy, dos, donts (≥ 4 such slides) · ≥ 70 % of slides have a known widget · every `[[link]]` resolves · every `terms` id exists and lists this lesson · ≥ 3 objectives · exactly 8 quiz questions · build scenario registered, its `solution` passes all required checks and `broken` fails one · every slide renders in the browser with the right counter and its widget, no red links · quiz: `need−1` right fails, `need` right passes, progress saved.

**Lesson-specific checks — add one file per lesson:** `tests/lessons/lesson-NN.test.cjs`. It runs right after the generic checks (so the quiz is already passed and the build step is unlocked). Template:

```js
// Lesson N specific checks. ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/N/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); };
  const hold = async (sel) => { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(250); };
  // 1) each widget reacts: e.g.
  await go(3);
  await hold('.wpb[data-tag="START_PB"]');
  ok((await page.getAttribute('.wout[data-tag="LAMP"]', 'data-v')) === '1', 'LN s3: START lights the lamp');
  await page.mouse.up();
  // flip:  await page.click('.wrungs .cell.flippable');  then check '.wrungs .cell.contact .instr' text
  // switch: await page.click('.wgt-ladder .wsw .track');  challenge: '.wchal[data-done="1"]'
  // 2) build via the UI in '#lesson/N/build' using '#rungs …' selectors, RUN, hold '#ioDyn .pb[data-tag="…"]',
  //    uncheck '#replayChk', click '#gradeBtn', expect '#score' to contain 'k / k' and '#lbDone' visible
  // 3) screenshots: page.screenshot({ path: path.join(shots, 'NN-lessonN-<what>.png') })
};
```

Useful selectors/APIs: `#deck[data-slide]`, `#slideNext`, `#slidePrev`, `#slideCounter`, `.dots .dot`, `.wgt-ladder[data-running]`, `.wout[data-tag][data-v]`, `.wdev[data-tag][data-v]`, `.wgt-io[data-out]`, `.wgt-scan[data-phase][data-out]`, `.wgt-stopcmp`, `.wside[data-kind][data-bit][data-out][data-broken]`, `.wbit[data-bit][data-v]`, `.wchal[data-done]`, `#glossPop`, `#glossPanel`, `window.LadderLessons.{get(n), show(i), progress(), manifest()}`, `window.LadderTrainer.{gradeProgram(prog, id), getBits(), loadSolution(), loadBroken(), quiz.correctIndex()}`.

Screenshot numbering: continue from the highest number already in `screenshots-demo/` (never overwrite older numbers with different content).

## 11. Definition of done (per lesson)

1. `src/content/lessons/lesson-NN.js` written to this format; manifest entry `ready`.
2. New terms in `src/content/glossary.js`, `lessons` arrays updated.
3. `tests/lessons/lesson-NN.test.cjs` covers every widget on the slides and the build via the UI.
4. `npm run test:content`, `npm run build`, then (preview running) `npm run test:e2e` → ALL PASSED, no console errors (all prior checks still pass).
5. PLAN.md: status **done**, any changes to the outline noted.
6. Screenshots added; zip rebuilt; repo synced (see `DAILY_RUN.md`).
