/* Lesson 6 — Stop buttons, overloads & fail-safe wiring.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: `export default { n, id, title, slides, quiz, build }`.
   Builds on Lessons 1–5. Reuses Lesson 1's `stopcmp` widget (slide 2) instead of rebuilding it.
   Build = data scenario `l6-safe-motor` (START_PB, STOP_PB NC, MOTOR_OL NC → MOTOR with seal-in). */
const START = { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green' };
const STOP = { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', color: 'red' };
const ESTOP = { tag: 'ESTOP_PB', label: 'E-STOP', device: 'pb', wiring: 'NC', color: 'red' };
const OLSW = { tag: 'MOTOR_OL', label: 'OL', device: 'switch', wiring: 'NC', onText: 'TRIPPED', offText: 'HEALTHY' };
const MOTOR = { tag: 'MOTOR', label: 'Motor', show: 'motor' };
const SEAL = { or: [['XIC:START_PB'], ['XIC:MOTOR']] };
const SAFE_RUNG = { logic: ['XIC:STOP_PB', 'XIC:MOTOR_OL', SEAL], outputs: ['OTE:MOTOR'] };
const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

export default {
  n: 6,
  id: 'lesson-06',
  title: 'Stop buttons, overloads & fail-safe wiring',
  subtitle: 'Protect the motor, protect people: an overload contact, no surprise restarts, and why E-stops are hardware.',
  minutes: 24,
  objectives: [
    'Recall why STOP is wired NC and examined with XIC (fail-safe)',
    'Explain what an overload relay (OL) is and what it protects',
    'Add an NC overload contact in series on a start/stop rung',
    'Explain why a tripped overload must not restart the motor by itself',
    'Compare a seal-in with a maintained RUN switch after a reset',
    'Say why a real E-stop is hardwired safety hardware, not just a PLC rung'
  ],
  terms: ['ol', 'trip', 'ol-reset', 'auto-restart', 'hardwired', 'fail-safe', 'wire-break', 'e-stop', 'safety-relay'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Today: a motor that protects itself — and people',
      lead: 'This is last lesson’s start/stop motor with one new part: an <b>OL</b> (overload) switch. The OL stops the motor if it gets too hot. Try it. Start the motor. Then flip the OL to <b>TRIPPED</b>.',
      widget: { type: 'ladder', rungs: [SAFE_RUNG], inputs: [START, STOP, OLSW], outputs: [MOTOR],
        tryIt: ['Tap START. The motor holds itself on (a [[seal-in]]).', 'Flip OL to TRIPPED. The motor stops, even though nobody pressed STOP.', 'Flip OL back to HEALTHY. The motor stays off. It needs a fresh START.'],
        challenge: { text: 'Start the motor, then trip the OL.', expect: { MOTOR_OL: false, MOTOR: false }, doneText: 'The motor stopped by itself. And it will not start again until a person presses START.' } },
      keyPoints: ['STOP is wired [[NC]] and read with XIC (Lesson 1). You will use the same idea again.',
        'An [[OL]] (overload relay) protects the motor from overheating.',
        'A reset must <b>never</b> start the motor by itself.',
        'A real [[E-stop|e-stop]] is [[hardwired]], not just a PLC rung.'],
      terms: ['ol', 'e-stop'] },

    { id: 'stop-recap', short: 'STOP recap',
      title: 'Quick recap: how STOP is wired',
      abbr: [['NC', 'Normally Closed'], ['NO', 'Normally Open'], ['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open']],
      lead: 'You met this in Lesson 1. An [[NC]] STOP button has bit = 1 at rest, so the program uses [[XIC]]. If the wire breaks, the bit drops to 0 and the machine stops. That is [[fail-safe]]. Try both sides again, then cut a wire. Today we reuse the same idea for the overload.',
      widget: { type: 'stopcmp',
        tryIt: ['Hold STOP on each side. Both motors drop out.', '✂ Cut the wire on the left. The motor stops. That is the safe failure.', 'Repair it, then cut the wire on the right. The motor keeps running and STOP does nothing.'],
        challenge: { text: 'Cut the wire on both sides and compare.', cutBoth: true, doneText: 'A broken wire stops the NC + XIC side, and leaves the NO + XIO side running. Use the safe one.' } },
      usedFor: 'Any signal where losing the signal must stop the machine: STOP buttons, overload contacts and guard “OK” signals.',
      analogy: 'A fire-alarm loop is closed all the time. Cut the wire and the alarm sounds, so you notice at once.',
      dos: ['Wire the “must be OK” signals NC and use XIC.', 'Open the full lesson slide any time: <a href="#lesson/1/s/stop-wiring">Lesson 1, STOP wiring</a>.'],
      donts: ['Don’t pick XIO just because the button says STOP.'],
      note: 'This slide is the same widget as Lesson 1. It is a recap, so it is short.',
      terms: ['nc', 'xic', 'fail-safe', 'wire-break'] },

    { id: 'stop-rung', short: 'STOP on a rung',
      title: 'STOP on a real seal-in rung',
      abbr: [['PB', 'Pushbutton'], ['XIC', 'Examine If Closed']],
      lead: 'Here is the Lesson 5 rung again. STOP is the first contact, in [[series]] with everything, and it is an [[XIC]]. At rest its bit is 1, so power passes. Hold STOP and its bit is 0, so the whole rung goes false. Think of it as a chain of “must be OK” contacts. Next we add one more link to the chain.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:STOP_PB', SEAL], outputs: ['OTE:MOTOR'] }], inputs: [START, STOP], outputs: [MOTOR],
        tryIt: ['Tap START. The motor seals in.', 'Hold STOP. The first contact opens and the motor drops out.'],
        challenge: { text: 'Start the motor, then stop it with STOP.', expect: { STOP_PB: false, MOTOR: false }, doneText: 'One open contact in series breaks the whole rung. That is why every “must be OK” signal goes in series.' } },
      usedFor: 'The base of nearly every motor circuit: START, STOP and a seal-in.',
      analogy: 'A string of old Christmas lights. If one bulb fails open, the whole string goes dark.',
      dos: ['Put all “must be OK” contacts in series, left of the START branch.'],
      donts: ['Don’t put a stop contact inside the START path only (Lesson 5, mistake 1).'],
      terms: ['series', 'xic', 'stop-wins'] },

    { id: 'ol-what', short: 'The OL',
      title: 'The overload relay: what it protects',
      abbr: [['OL', 'Overload (relay)'], ['NC', 'Normally Closed']],
      lead: 'A motor that works too hard draws more <b>current</b> (the flow of electricity) and gets hot. Too much heat burns out the motor. An [[OL]] (overload relay) watches the current. If it stays too high for too long, the OL [[trip|trip]]s. It opens a small contact to say “stop”. That contact is [[NC]]: closed = healthy, open = tripped.',
      widget: { type: 'device', devices: [{ kind: 'switch', wiring: 'NC', label: 'OL', tag: 'MOTOR_OL', title: 'Overload relay contact · NC', note: 'Healthy = closed = bit 1. Tripped = open = bit 0.', onText: 'TRIPPED', offText: 'HEALTHY' }],
        challenge: { text: 'Trip the overload.', expect: { MOTOR_OL: false }, doneText: 'Tripped: the contact opened, so the bit is 0. That is the signal to stop the motor.' } },
      usedFor: 'Protecting motors from jams, worn bearings, a stuck conveyor or too much load.',
      analogy: 'The circuit breaker in a house. Too much current for too long, and it flips off to protect the wiring.',
      dos: ['Treat a trip as a warning. Find out why it happened.'],
      donts: ['Don’t keep resetting an overload without finding the cause. The motor can burn out.'],
      note: 'The OL protects the <b>motor</b>. A different device, the fuse or breaker, protects the <b>wires</b>. Some brands call the OL a thermal overload or motor protector.',
      terms: ['ol', 'trip', 'nc'] },

    { id: 'ol-contact', short: 'OL in series',
      title: 'The OL goes in series, as an XIC',
      abbr: [['OL', 'Overload (relay)'], ['XIC', 'Examine If Closed']],
      lead: 'Add one more “must be OK” link: <code>XIC MOTOR_OL</code>, next to STOP, in [[series]]. Healthy: its bit is 1 and it passes power. Tripped: its bit is 0 and it blocks. It sits left of the START branch, so a trip also breaks the seal-in.',
      widget: { type: 'ladder', rungs: [SAFE_RUNG], inputs: [START, STOP, OLSW], outputs: [MOTOR],
        tryIt: ['Tap START. The motor runs.', 'Flip OL to TRIPPED. The OL contact turns dark and the motor stops.', 'While OL is TRIPPED, try START. Nothing happens.'],
        challenge: { text: 'With OL tripped, hold START. The motor must not run.', expect: { MOTOR_OL: false, START_PB: true, MOTOR: false }, doneText: 'A tripped OL blocks the whole rung. START cannot overrule it, just like STOP.' } },
      usedFor: 'Every motor circuit that has an overload relay.',
      analogy: 'A second guard at the gate. Both the STOP guard and the OL guard must say “OK”.',
      dos: ['Wire the OL contact NC and examine it with XIC.', 'Put it in series with the whole rung, left of the seal-in branch.'],
      donts: ['Don’t put the OL only in the START path. The seal-in would go around it.'],
      note: 'Some brands call XIC a normally open contact (IEC 61131-3). The OL is a field device that is wired NC, so its bit is 1 when healthy.',
      terms: ['ol', 'xic', 'series'] },

    { id: 'ol-xio', short: 'Mistake: XIO',
      title: 'Common mistake: XIO on the OL',
      abbr: [['OL', 'Overload (relay)'], ['XIO', 'Examine If Open'], ['XIC', 'Examine If Closed']],
      lead: 'This rung uses <b>XIO</b> on the OL. A healthy NC overload has bit = 1. An XIO blocks when its bit is 1. So the motor can never start! Tap the OL contact to flip it to <b>XIC</b>. The rule from Lesson 1 still applies: the contact matches the bit, not the label.',
      widget: { type: 'ladder', flip: ['MOTOR_OL'], rungs: [{ logic: ['XIC:STOP_PB', 'XIO:MOTOR_OL', SEAL], outputs: ['OTE:MOTOR'] }], inputs: [START, STOP, OLSW], outputs: [MOTOR],
        tryIt: ['Hold START. Nothing happens. That is the bug.', 'Tap the MOTOR_OL contact to make it XIC. Now START works.'],
        challenge: { text: 'Fix the rung so START runs the motor.', flipped: true, expect: { START_PB: true, MOTOR: true }, doneText: 'XIC on a healthy NC OL passes at rest and opens on a trip. The contact must match the wiring.' } },
      usedFor: 'Debugging a motor that will not start. Check how each safety contact is wired and which instruction reads it.',
      analogy: 'A “wet floor” sign put up on a dry floor. The sign says “closed”, so nobody can walk in.',
      dos: ['Look at the input LED first. LED on = healthy OL.'],
      donts: ['Don’t swap to XIO “to make it work” without checking the wiring.'],
      terms: ['xio', 'xic', 'ol'] },

    { id: 'ol-wire', short: 'Trip or cut wire',
      title: 'A cut wire looks like a trip',
      abbr: [['OL', 'Overload (relay)'], ['NC', 'Normally Closed']],
      lead: 'This is the big picture. The OL contact is wired to a PLC input. Healthy: current flows and the input LED is on. Tripped <b>or</b> a [[wire-break|wire-break]]: no current, LED off, bit = 0. The PLC cannot tell them apart. Both stop the motor. That is [[fail-safe]].',
      widget: { type: 'io', input: OLSW, output: MOTOR, rungs: [{ logic: ['XIC:MOTOR_OL'], outputs: ['OTE:MOTOR'] }],
        tryIt: ['Watch the wire glow while the OL is healthy. The motor is on.', 'Trip it. The wire goes dark, the LED goes off, and the motor stops.', 'A broken wire would look exactly the same.'],
        },
      usedFor: 'Knowing why a motor suddenly stops: a real trip, a loose terminal or a broken wire all look the same at the PLC.',
      analogy: 'A fire-alarm loop again. Cut the wire and it reacts as if there were a fire.',
      dos: ['When a motor “trips”, check the OL, then the wiring, then the terminals.'],
      donts: ['Don’t bypass an OL with a jumper wire to “keep it running”.'],
      terms: ['wire-break', 'fail-safe', 'ol'] },

    { id: 'no-restart', short: 'Reset',
      title: 'Reset the OL: the motor stays off',
      abbr: [['OL', 'Overload (relay)'], ['PLC', 'Programmable Logic Controller']],
      lead: 'After a trip, a person fixes the cause and presses the OL’s [[reset|ol-reset]] button. The OL contact closes again, so its bit is 1. Does the motor jump back on? <b>No.</b> The [[seal-in]] was lost when the rung went false. The rung needs a fresh START. A reset only makes the machine <i>ready</i>. It must never run it.',
      widget: { type: 'ladder', bits: { MOTOR: true }, rungs: [SAFE_RUNG], inputs: [START, STOP, OLSW], outputs: [MOTOR],
        tryIt: ['The motor starts running. Flip OL to TRIPPED. The motor stops.', 'Flip OL back to HEALTHY (the reset). The motor stays off.', 'Tap START to run it again.'],
        challenge: { text: 'Trip the OL, reset it, and check the motor stays off.', expect: { MOTOR_OL: true, MOTOR: false }, doneText: 'Reset did not start the motor. A person must press START on purpose.' } },
      usedFor: 'Any motor that someone may be standing near after a fault: saws, presses, conveyors, mixers.',
      analogy: 'A toaster that pops up. If it re-lowered by itself, you would burn your fingers.',
      dos: ['Make every start need a deliberate START press.', 'Look at the machine before you press START again.'],
      donts: ['Don’t let a reset or a power return start a motor by itself.'],
      terms: ['ol-reset', 'seal-in', 'trip'] },

    { id: 'auto-restart', short: 'Auto-restart',
      title: 'The danger: a motor that restarts by itself',
      abbr: [['OL', 'Overload (relay)']],
      lead: 'Some circuits use a <b>maintained</b> RUN switch instead of START and seal-in. If the switch stays ON, the motor restarts the moment the OL is reset. This is an [[auto-restart]] hazard. Someone clearing a jam could be hit. Compare both motors below.',
      widget: { type: 'ladder', rungs: [
        { logic: ['XIC:STOP_PB', 'XIC:MOTOR_OL', { or: [['XIC:START_PB'], ['XIC:SAFE_MTR']] }], outputs: ['OTE:SAFE_MTR'] },
        { logic: ['XIC:MOTOR_OL', 'XIC:RUN_SW'], outputs: ['OTE:RISKY_MTR'] }],
        inputs: [START, STOP, OLSW, { tag: 'RUN_SW', label: 'RUN', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' }],
        outputs: [{ tag: 'SAFE_MTR', label: 'Motor 1 (seal-in)', show: 'motor' }, { tag: 'RISKY_MTR', label: 'Motor 2 (RUN switch)', show: 'motor' }],
        showBits: ['MOTOR_OL', 'SAFE_MTR', 'RISKY_MTR'],
        tryIt: ['Turn RUN to ON and tap START. Both motors run.', 'Trip the OL. Both stop.', 'Reset the OL. Motor 2 starts again by itself. Motor 1 stays off.'],
        challenge: { text: 'Reset the OL and find the motor that restarts by itself.', expect: { MOTOR_OL: true, RISKY_MTR: true, SAFE_MTR: false }, doneText: 'Motor 2 restarted. Its RUN switch was still ON. Motor 1 needed a fresh START. Prefer Motor 1.' } },
      usedFor: 'Spotting hidden restart hazards when you read or write a program.',
      analogy: 'A lamp with its switch left ON. When power returns after a cut, it lights by itself. Fine for a lamp, dangerous for a saw.',
      dos: ['Ask: “If this stops and the cause is cleared, what happens next?”', 'Turn RUN switches OFF before you start a repair.'],
      donts: ['Don’t use a maintained RUN switch on a motor that can hurt someone unless the design says it is safe.'],
      note: 'Rules for automatic restart depend on the machine and local standards. Training only: ask a qualified safety person.',
      terms: ['auto-restart', 'maintained', 'seal-in'] },

    { id: 'estop-hardware', short: 'E-stop is hardware',
      title: 'An E-stop is hardware, not just a rung',
      abbr: [['E-stop', 'Emergency stop'], ['PLC', 'Programmable Logic Controller']],
      lead: 'In Lesson 5 you put an <code>ESTOP_PB</code> contact in a rung. That is fine for learning. But a real [[E-stop|e-stop]] must work even if the program has a bug or the PLC fails. So it is [[hardwired]]: it goes through a certified [[safety relay|safety-relay]] that cuts power to the motor’s contactor. Below, both motors have the same program bug. The E-stop works on Motor 2 only.',
      widget: { type: 'ladder', rungs: [
        { logic: ['XIC:ESTOP_PB'], outputs: ['OTE:SAFETY_RLY'] },
        { logic: [{ or: [['XIC:ESTOP_PB', 'XIC:START_PB'], ['XIC:MOTOR_1']] }], outputs: ['OTE:MOTOR_1'] },
        { logic: [{ or: [['XIC:ESTOP_PB', 'XIC:START_PB'], ['XIC:CMD_2']] }], outputs: ['OTE:CMD_2'] },
        { logic: ['XIC:CMD_2', 'XIC:SAFETY_RLY'], outputs: ['OTE:MOTOR_2'] }],
        inputs: [START, ESTOP],
        outputs: [{ tag: 'MOTOR_1', label: 'Motor 1 (E-stop in the program only)', show: 'motor' }, { tag: 'MOTOR_2', label: 'Motor 2 (safety relay in its power path)', show: 'motor' }],
        showBits: ['ESTOP_PB', 'MOTOR_1', 'MOTOR_2'],
        tryIt: ['Tap START. Both motors run.', 'Hold E-STOP. Motor 2 stops. Motor 1 ignores it because of the program bug.', 'In a real machine the safety relay is separate hardware. Here it is drawn as a rung so you can see the effect. A real one also needs a manual reset.'],
        challenge: { text: 'Start both motors, then hold E-STOP.', expect: { ESTOP_PB: false, MOTOR_1: true, MOTOR_2: false }, doneText: 'The hardware path stopped Motor 2, while the program-only stop failed on Motor 1. That is why real E-stops are hardwired.' } },
      usedFor: 'All emergency stops, guard doors and light curtains that protect people.',
      analogy: 'The big red lever that cuts power in a school workshop. It does not ask the computer for permission.',
      dos: ['Use certified safety hardware (safety relay or safety PLC) for E-stops.', 'Use the PLC rung only to <b>see</b> the E-stop state, e.g. for a lamp.'],
      donts: ['Don’t rely on a normal PLC input and rung as your only emergency stop.', 'Don’t use this simulator as a safety design tool. It is training only.'],
      fieldNote: { title: 'Field note: safety relays',
        html: '<p>A [[safety relay|safety-relay]] checks its own wiring and cuts the power if a part fails. Many need a deliberate reset button after an E-stop is released, for the same reason as today’s OL lesson: <b>no surprise restarts</b>.</p>' },
      terms: ['e-stop', 'safety-relay', 'hardwired'] },

    { id: 'recap-end', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: stops, overloads and fail-safe wiring',
      lead: 'Next: the quiz (8 questions, you need 7). Then you build a start/stop motor with an overload contact.',
      keyPoints: [
        'Wire “must be OK” signals [[NC]] and read them with XIC. A broken wire then means <b>stop</b> ([[fail-safe]]).',
        'An [[OL]] (overload relay) opens its NC contact when the motor gets too hot. Put <code>XIC MOTOR_OL</code> in series with the rung.',
        'A trip and a cut wire look the same to the PLC. Both stop the motor.',
        'After a reset, the motor must stay off until a person presses START. A seal-in does this. A maintained RUN switch may not ([[auto-restart]]).',
        'A real [[E-stop|e-stop]] is [[hardwired]] through certified safety hardware. It does not depend on the program.',
        'This is training only. It is not a safety design tool.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>OL</td><td>Overload (relay)</td></tr><tr><td>NC</td><td>Normally Closed</td></tr><tr><td>XIC</td><td>Examine If Closed (passes on 1)</td></tr>' +
        '<tr><td>XIO</td><td>Examine If Open (passes on 0)</td></tr><tr><td>PB</td><td>Pushbutton</td></tr>' +
        '<tr><td>PLC</td><td>Programmable Logic Controller</td></tr><tr><td>E-stop</td><td>Emergency stop</td></tr></table>' + NEXT_SEE,
      terms: ['ol', 'trip', 'ol-reset', 'auto-restart', 'hardwired'] }
  ],

  quiz: {
    questions: [
      { type: 'mcq', prompt: 'What does an <b>overload relay (OL)</b> protect?',
        answer: 'The motor, from overheating when it draws too much current for too long',
        wrong: ['The PLC program from bugs', 'The operator’s START button from wear', 'The plant from a power cut'],
        explain: 'An [[OL]] watches motor current. Too high for too long means heat. The OL [[trip|trip]]s to save the motor.' },
      { type: 'mcq', prompt: 'Where does the OL contact go on a start/stop rung, and which contact do you use?',
        answer: 'In series with the whole rung (left of the START branch), as an XIC on an NC-wired OL',
        wrong: ['Only in the START path, as an XIO', 'In parallel with START, as an XIC', 'After the motor coil, as an OTE'],
        explain: 'The OL is a “must be OK” signal. It is wired [[NC]] (bit 1 when healthy) so you use XIC, in [[series]] with everything. In the START path only, the seal-in would go around it.' },
      { type: 'run', prompt: 'Rung: <code>XIC STOP_PB</code>, <code>XIC MOTOR_OL</code>, then a branch (<code>XIC START_PB</code> OR <code>XIC MOTOR</code>) → <code>OTE MOTOR</code>. The motor is running (<code>MOTOR</code> = 1). The OL trips, so <code>MOTOR_OL</code> = 0. STOP is not pressed (1). Will the motor stay on?',
        rungs: [SAFE_RUNG], bits: { STOP_PB: 1, MOTOR_OL: 0, START_PB: 0, MOTOR: 1 }, target: 'MOTOR', show: ['STOP_PB', 'MOTOR_OL', 'START_PB', 'MOTOR'],
        explainYes: 'Look again: the OL contact is in series before the branch. With its bit at 0 it blocks power, even to the seal-in path.', explainNo: 'Right. The tripped OL opens a contact in series. Power cannot reach the coil, so the motor stops.' },
      { type: 'run', prompt: 'Same rung. The motor was stopped by an OL trip. A technician has fixed the problem and reset the OL, so <code>MOTOR_OL</code> = 1 again. Nobody presses START (0) and <code>MOTOR</code> = 0. Will the motor start?',
        rungs: [SAFE_RUNG], bits: { STOP_PB: 1, MOTOR_OL: 1, START_PB: 0, MOTOR: 0 }, target: 'MOTOR', show: ['STOP_PB', 'MOTOR_OL', 'START_PB', 'MOTOR'],
        explainYes: 'Look again: neither START nor the seal-in path has a 1. The motor’s own bit is 0, so the seal-in cannot help.', explainNo: 'Right. The [[seal-in]] was lost on the trip. A [[reset|ol-reset]] makes the rung ready, but a person must press START.' },
      { type: 'run', prompt: 'Rung: <code>XIC STOP_PB</code>, <code>XIO MOTOR_OL</code>, then the START / MOTOR branch → <code>OTE MOTOR</code>. The OL is healthy (<code>MOTOR_OL</code> = 1) and STOP is not pressed (1). START is pressed (1). Will the motor start?',
        rungs: [{ logic: ['XIC:STOP_PB', 'XIO:MOTOR_OL', SEAL], outputs: ['OTE:MOTOR'] }], bits: { STOP_PB: 1, MOTOR_OL: 1, START_PB: 1, MOTOR: 0 }, target: 'MOTOR', show: ['STOP_PB', 'MOTOR_OL', 'START_PB', 'MOTOR'],
        explainYes: 'Look again: XIO passes only when its bit is 0. A healthy NC OL has bit 1, so the XIO blocks.', explainNo: 'Right. XIO on a healthy NC OL blocks. The motor can never start. Use XIC.' },
      { type: 'mcq', prompt: 'A motor runs from a maintained RUN switch that is left ON. The OL trips, then is reset. What happens?',
        answer: 'The motor restarts by itself, which is an auto-restart hazard',
        wrong: ['The motor stays off until START is pressed', 'The PLC refuses to run the program', 'Nothing. A reset always needs a PLC restart'],
        explain: 'With the switch still ON, the rung becomes true again as soon as the OL closes. That is an [[auto-restart]]. A seal-in does not do this, because it needs a fresh START.' },
      { type: 'symbol', symbol: 'SW_NC', prompt: 'This symbol is an NC contact. Which statement fits an overload relay’s contact?',
        answer: 'Closed while the motor is healthy; it opens when the OL trips',
        wrong: ['Open while the motor is healthy; it closes on a trip', 'Always closed, even after a trip', 'It is a coil that runs the motor'],
        explain: 'The OL contact is [[NC]]. Closed = healthy = bit 1. A trip opens it, so the bit drops to 0. A broken wire does the same, which is [[fail-safe]].' },
      { type: 'mcq', prompt: 'Why is a real emergency stop <b>hardwired</b> through a safety relay, not only a PLC rung?',
        answer: 'It must still cut power if the program has a bug or the PLC fails',
        wrong: ['Because PLCs cannot read pushbuttons', 'Because hardware is faster to program', 'Because rungs cannot use NC contacts'],
        explain: 'A [[hardwired]] [[safety relay|safety-relay]] does not depend on software. Real [[E-stops|e-stop]] use certified safety hardware. This simulator is training only.' }
    ]
  },

  build: {
    title: 'Build the safe motor: START, STOP and OL',
    intro: '<p class="lesson-intro"><b>Lesson 6 build:</b> place an <b>XIC</b> tagged <code>STOP_PB</code>, then an <b>XIC</b> tagged <code>MOTOR_OL</code> (the overload), then a <b>Branch</b> with <b>XIC</b> <code>START_PB</code> on top and <b>XIC</b> <code>MOTOR</code> (the seal-in) underneath. End with an <b>OTE</b> tagged <code>MOTOR</code>. Press <b>▶ RUN</b>. Try START, STOP, then trip and reset the overload. Then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l6-safe-motor', title: 'Lesson 6 · Build: safe motor with overload', tab: 'L6 · Safe motor',
      palette: ['XIC', 'XIO', 'OTE', 'BRANCH'],
      contactTags: ['START_PB', 'STOP_PB', 'MOTOR_OL', 'MOTOR'], coilTags: ['MOTOR'],
      io: {
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', key: 's', desc: 'momentary pushbutton, NO · 1 while held' },
          { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', key: 'x', color: 'red', desc: 'momentary pushbutton, NC · 1 at rest, 0 while pressed' },
          { tag: 'MOTOR_OL', label: 'Overload', device: 'switch', wiring: 'NC', onText: 'TRIPPED', offText: 'HEALTHY', key: 'o', desc: 'overload relay contact, NC · switch ON = TRIPPED (bit 0); OFF = healthy (bit 1)' }],
        outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor', desc: 'motor contactor' }]
      },
      brief: '<p class="goal"><b>Goal:</b> build one rung: START with a seal-in, a STOP, and an <b>overload contact</b>. A trip must stop the motor, and a reset must <b>not</b> restart it.</p>' +
        '<table class="iotable"><thead><tr><th>Tag</th><th>Device</th><th>Bit is 1 when…</th></tr></thead><tbody>' +
        '<tr><td><code>START_PB</code></td><td>Pushbutton, <b>NO</b> (input)</td><td>START is <b>held</b></td></tr>' +
        '<tr class="hl"><td><code>STOP_PB</code></td><td>Pushbutton, <b>NC</b> (input)</td><td>STOP is <b>not pressed</b></td></tr>' +
        '<tr class="hl"><td><code>MOTOR_OL</code></td><td>Overload relay contact, <b>NC</b> (input)</td><td>the motor is <b>healthy</b> (0 = tripped)</td></tr>' +
        '<tr><td><code>MOTOR</code></td><td>Motor contactor (output)</td><td>the rung energizes the coil</td></tr></tbody></table>' +
        '<p class="why-nc"><b>How:</b> STOP and OL are both “must be OK” signals, wired NC, so use <b>XIC</b> for both, in <b>series</b> at the left. Then add a <b>Branch</b> with <b>XIC START_PB</b> on top and <b>XIC MOTOR</b> (the seal-in) underneath. End with <b>OTE MOTOR</b>. Stuck? “Show solution” is always there.</p>' +
        '<p class="muted small">Training only: a real emergency stop uses certified safety hardware.</p>',
      checks: [
        { id: 'idle', title: 'Motor is OFF when nothing is pressed', steps: [{ label: 'Nothing pressed', set: {}, expect: { MOTOR: false } }] },
        { id: 'start', title: 'START runs the motor', steps: [{ label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true } }] },
        { id: 'seal', title: 'The motor keeps running after START is released (seal-in)', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { MOTOR: true } }] },
        { id: 'stop', title: 'STOP stops the motor, and it stays off', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { MOTOR: true }, setup: true },
          { label: 'Press STOP', set: { STOP_PB: true, START_PB: false }, expect: { MOTOR: false } },
          { label: 'Release STOP', set: { STOP_PB: false }, expect: { MOTOR: false } }] },
        { id: 'trip', title: 'An overload trip stops the motor', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { MOTOR: true }, setup: true },
          { label: 'Overload trips', set: { MOTOR_OL: true, START_PB: false }, expect: { MOTOR: false } }] },
        { id: 'no-restart', title: 'After the OL is reset, the motor stays OFF', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { MOTOR: true }, setup: true },
          { label: 'Overload trips', set: { MOTOR_OL: true, START_PB: false }, expect: { MOTOR: false }, setup: true },
          { label: 'Reset the overload', set: { MOTOR_OL: false }, expect: { MOTOR: false } }] },
        { id: 'blocked', title: 'START does nothing while the OL is tripped', steps: [{ label: 'OL tripped, hold START', set: { MOTOR_OL: true, START_PB: true }, expect: { MOTOR: false } }] },
        { id: 'again', title: 'After a reset, a new START works again', steps: [
          { label: 'Overload trips', set: { MOTOR_OL: true }, expect: { MOTOR: false }, setup: true },
          { label: 'Reset', set: { MOTOR_OL: false }, expect: { MOTOR: false }, setup: true },
          { label: 'Press START', set: { START_PB: true }, expect: { MOTOR: true } }] }
      ],
      hints: {
        idle: (a) => !a.coils.some((c) => c.tag === 'MOTOR') ? 'Nothing drives the motor yet. Put an <b>OTE</b> in the output slot and tag it <code>MOTOR</code>.'
          : a.contacts.some((c) => c.type === 'XIO' && (c.tag === 'STOP_PB' || c.tag === 'MOTOR_OL')) ? 'An <b>XIO</b> on <code>STOP_PB</code> or <code>MOTOR_OL</code> blocks at rest, because both are NC (bit 1). Flip it to <b>XIC</b>.'
          : 'The motor should be OFF with nothing pressed. Check your contacts and that the coil is <code>MOTOR</code>.',
        start: (a) => a.contacts.some((c) => c.type === 'XIO' && (c.tag === 'STOP_PB' || c.tag === 'MOTOR_OL')) ? 'STOP and the OL are NC, so their bits are 1 at rest. An <b>XIO</b> on a 1 blocks power. Flip them to <b>XIC</b>.'
          : !a.contacts.some((c) => c.tag === 'START_PB') ? 'The rung does not look at START. Add <b>XIC START_PB</b> in a branch.'
          : 'START should run the motor. Check the tags and that STOP and OL are XIC in series.',
        seal: (a) => !a.contacts.some((c) => c.tag === 'MOTOR') ? 'The motor stops when you let go of START. Add a <b>Branch</b> beside START with an <b>XIC MOTOR</b> (the seal-in).'
          : 'The seal-in contact <code>XIC MOTOR</code> must be in a branch <b>beside</b> START (OR), not in series with it.',
        stop: (a) => !a.contacts.some((c) => c.tag === 'STOP_PB') ? 'Add an <b>XIC STOP_PB</b> in series, at the left, before the branch.'
          : 'STOP must break <b>every</b> path. Put <b>XIC STOP_PB</b> in series with the whole branch, not inside one path.',
        trip: (a) => !a.contacts.some((c) => c.tag === 'MOTOR_OL') ? 'A trip does nothing yet. Add an <b>XIC MOTOR_OL</b> contact in series with the whole rung.'
          : 'The OL contact must be in series with the whole branch (not only in the START path), or the seal-in goes around it.',
        'no-restart': 'After the reset the motor must stay off. A seal-in does that on its own, but only if the OL contact is in series with the seal-in branch. Don’t add anything that remembers the START.',
        blocked: (a) => a.contacts.some((c) => c.tag === 'MOTOR_OL' && c.type === 'XIO') ? 'An XIO on <code>MOTOR_OL</code> passes when tripped. Use <b>XIC</b>.' : 'With OL tripped, START must not run the motor. Put <b>XIC MOTOR_OL</b> before the branch.',
        again: 'After a reset, START should work again. Check that STOP and OL are XIC (not XIO) and nothing else latches the rung off.'
      },
      solution: [{ logic: ['XIC:STOP_PB', 'XIC:MOTOR_OL', { or: [['XIC:START_PB'], ['XIC:MOTOR']] }], outputs: ['OTE:MOTOR'] }],
      broken: [{ logic: ['XIC:STOP_PB', { or: [['XIC:START_PB'], ['XIC:MOTOR']] }], outputs: ['OTE:MOTOR'] }],
      solTitle: 'Solution: start/stop with an overload contact',
      solHTML: '<ul class="why-list"><li><b>XIC STOP_PB</b> — NC button, bit 1 at rest. Opens when pressed.</li><li><b>XIC MOTOR_OL</b> — NC overload contact, bit 1 when healthy. Opens on a trip, and also if the wire breaks.</li><li><b>Branch: XIC START_PB | XIC MOTOR</b> — the seal-in. Both safety contacts are before it, so they break it.</li><li><b>OTE MOTOR</b> — after a trip the seal-in is gone, so a reset does not restart the motor.</li></ul>',
      solNote: 'Shown with START held: power flows through STOP, the OL and the START path to the motor.',
      solPhys: { START_PB: true },
      okTail: 'your safe motor circuit works!',
      next: 'Lesson complete. Next up: <b>Lesson 7 — Latch &amp; unlatch (OTL / OTU) vs seal-in</b>.'
    }
  }
};
