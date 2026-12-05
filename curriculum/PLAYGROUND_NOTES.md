# Notes: how lessons could embed the shared circuit playground (plan-ahead, nothing built yet)

Status: a shared circuit playground is coming and lessons will teach its tools. Its architecture is still being decided by the Training Coordinator. This note only records how Ladder Lab keeps itself ready.

## What is already modular (use these seams; do not reach into `src/simulator/simulator.js`)
* **Widgets are self-contained.** `src/packages/widgets/widgets.js` exports `LadderWidgets.create(spec)` and returns `{ el, start(), stop() }`. A slide only needs data: `widget: { type: '<name>', ... }`.
* **Adding a widget type** is one function plus one entry in the `TYPES` map. `calc` (`src/packages/calculators/`) shows the pattern: its own module, its own CSS, its own export (`LadderCalcs`), and a 5-line adapter in `widgets.js`.
* **A playground would be one more type:** `{ type: 'playground', tool: 'resistor', preset: {...} }` that mounts the playground (a React component from the shared `playground` package, or an iframe) inside `.slide-widget`, and honours `start()` / `stop()` so it pauses when the slide is left.
* **Challenges** are plain data (`expect`, `flipped`, `running`, `cutBoth`). For a playground tool, the adapter can translate “the learner built X” into a bits-style object and reuse `challengeBox`.
* **Deep links** stay `#lesson/<n>/s/<slide-id>`, so another Lab (or the playground) can link to the exact slide that teaches a tool.

## Rules for new code (so it stays portable)
1. No new globals: ES modules import each other (since the React 19 + Vite 7 port). `src/testHooks.js` mirrors a few modules onto `window` for tests and DevTools only.
2. Packages (`src/packages/*`) never import course content (`src/content`) or views; content is injected (e.g. `configureGlossary`). Talk to the simulator through its `CORE` object only.
3. Idempotent DOM writes (`setText`, `setHTML`, `setData` in `widgets.js`) and no 50 ms timers on controls a learner may tap (see `LESSON_FORMAT.md` section 1a, touch rules).
4. Style with the shared tokens (`--green`, `--red` for stop/fault only, `--amber`, `--cyan`, ...).
5. Tags follow the style guide (`START_PB`, `STOP_PB`, `ESTOP_PB`, ...).

## Open questions for the Coordinator
* Embed mode (iframe vs module) and how progress is shared; Ladder keeps progress behind the storage adapter (`src/packages/progress/storage.js`), key `ladderlab.lessons.v1`.
* Whether the playground should reuse Ladder’s scan engine for any logic components.
