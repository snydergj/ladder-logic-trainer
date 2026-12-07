/* Lesson 3 — AND logic: contacts in series.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: `export default { n, id, title, slides, quiz, build }`.
   Builds on Lessons 1–2 (XIC, XIO, OTE, NO/NC, truth table) — puts two or more contacts on one rung (series = AND). */
const DOOR = { tag: 'DOOR_CLOSED', label: 'Guard door', device: 'switch', wiring: 'NO', onText: 'CLOSED', offText: 'OPEN' };
const START = { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' };

export default {
  n: 3,
  id: 'lesson-03',
  title: 'AND logic: contacts in series',
  subtitle: 'Two conditions that must BOTH be true: guard door closed AND start pressed.',
  minutes: 18,
  objectives: [
    'Build a rung with two or more contacts in series',
    'Read a series rung out loud with the word “AND”',
    'Fill in the AND truth table for two inputs',
    'Use an interlock (a permissive) such as “guard door closed” to block a start',
    'Explain why the order of contacts in series does not change the result',
    'Tell AND (series) apart from OR (parallel), and know that real guard doors and two-hand controls need safety hardware'
  ],
  terms: ['series', 'and-logic', 'interlock', 'permissive', 'guard-door', 'two-hand-control', 'xic', 'truth-table'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Welcome back! Today: two conditions on one rung',
      lead: 'Here is today’s goal: a motor that starts only when the <b>guard door is closed AND START is pressed</b>. Two [[contacts|contact]] sit on one line. That is called [[series]]. Close the door, then hold START.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }],
        inputs: [DOOR, START],
        outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor' }],
        tryIt: ['Hold START with the door open. Nothing happens.', 'Switch the guard door to CLOSED.', 'Now hold START. The motor runs.'],
        challenge: { text: 'Run the motor.', expect: { DOOR_CLOSED: true, START_PB: true, MOTOR: true }, doneText: 'Door closed AND START pressed → motor runs. By the end you will build this rung yourself.' } },
      keyPoints: ['Lessons 1 and 2 used one contact per rung. Today a rung gets two or more.',
        'Tap any <u>underlined word</u> for a plain-English definition.',
        'Every slide has something to press, flip or switch. Poke at it!'],
      terms: ['series', 'and-logic'] },

    { id: 'recap', short: 'One contact',
      title: 'Quick recap: one contact, one coil',
      abbr: [['XIC', 'Examine If Closed'], ['OTE', 'Output Energize'], ['PB', 'Pushbutton']],
      lead: 'This is the rung from Lesson 1. An [[XIC]] contact on <code>START_PB</code> drives an [[OTE]] coil. Bit 1 → power passes → the lamp is on. One condition decides everything.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }],
        inputs: [START], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Hold START: the lamp lights.', 'Let go: it goes out.'],
        challenge: { text: 'Light the lamp.', expect: { LAMP: true }, doneText: 'One contact, one condition. Next: what if we need two?' } },
      usedFor: 'Remembering the building block. Every rung today is this rung plus one more contact.',
      analogy: 'A doorbell: one button, one bell. Press it and it rings.',
      dos: ['Read it out loud: “IF START_PB, THEN LAMP.”'],
      donts: ['Don’t forget: the contact only looks at the bit. It never changes it.'],
      terms: ['xic', 'ote', 'rung'] },

    { id: 'series', short: 'Series',
      title: 'Two contacts in series',
      abbr: [['XIC', 'Examine If Closed'], ['SW', 'Switch']],
      lead: '[[Series|series]] means one after another on the <b>same line</b>. Power flows left to right. It reaches the first contact, then the second, then the coil. There is only one path.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:A_SW', 'XIC:B_SW'], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'A_SW', label: 'A', device: 'switch', wiring: 'NO' }, { tag: 'B_SW', label: 'B', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Switch A on. Watch the green power stop at contact B.', 'Switch B on too. Power reaches the coil.'],
        challenge: { text: 'Get power all the way to the lamp.', expect: { A_SW: true, B_SW: true, LAMP: true }, doneText: 'Both contacts closed → one clear path → lamp on.' } },
      usedFor: 'Any rule with more than one condition: “IF the door is closed and START is pressed …”.',
      analogy: 'Two doors in a hallway, one behind the other. You only get through if both doors are open.',
      dos: ['Draw the contacts side by side on the rung, all before the coil.', 'Follow the power with your finger from the left rail.'],
      donts: ['Don’t stack the contacts on top of each other. That is a branch (OR), coming in Lesson 4.'],
      note: 'Some brands draw the same thing in a “function block” as an AND gate. In ladder, series contacts are the AND.',
      terms: ['series', 'contact', 'power-flow'] },

    { id: 'both', short: 'Pass both',
      title: 'Power must pass BOTH contacts',
      abbr: [['PB', 'Pushbutton'], ['SW', 'Switch']],
      lead: 'In [[series]], one open contact blocks everything after it. It does not matter how many other contacts are closed. One “no” stops the [[power flow|power-flow]].',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:KEY_SW', 'XIC:TEST_PB'], outputs: ['OTE:TEST_LAMP'] }],
        inputs: [{ tag: 'KEY_SW', label: 'Key', device: 'switch', wiring: 'NO' }, { tag: 'TEST_PB', label: 'TEST', device: 'pb', wiring: 'NO' }],
        outputs: [{ tag: 'TEST_LAMP', label: 'Test lamp', show: 'lamp', color: 'amber' }],
        tryIt: ['Hold TEST with the key off. The lamp stays dark.', 'Turn the key on. Now hold TEST.', 'Turn the key off while holding TEST: the lamp goes out at once.'],
        challenge: { text: 'Turn the key on, but leave TEST alone. Where does the power stop?', expect: { KEY_SW: true, TEST_PB: false, TEST_LAMP: false }, doneText: 'The key contact passes, but TEST is open. Power stops there, so the lamp stays off.' } },
      usedFor: 'A key switch that must be ON before a test button works. Only people with the key can run the test.',
      analogy: 'A chain is only as strong as its weakest link. One broken link and nothing gets pulled.',
      dos: ['Find the first open contact from the left. That is where power stops.'],
      donts: ['Don’t think “most of the contacts are closed, so it is nearly on”. In series it is all or nothing.'],
      terms: ['series', 'power-flow'] },

    { id: 'and-table', short: 'AND table',
      title: 'The AND truth table',
      abbr: [['AND', 'both must be true']],
      lead: 'Series contacts make [[AND logic|and-logic]]. A [[truth table|truth-table]] for two bits has four rows. The output is 1 in only <b>one</b> row: when A is 1 <b>AND</b> B is 1.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:A_SW', 'XIC:B_SW'], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'A_SW', label: 'A', device: 'switch', wiring: 'NO' }, { tag: 'B_SW', label: 'B', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Try all four rows of the table: 0 0, 0 1, 1 0, 1 1.', 'Only the last row lights the lamp.'],
        challenge: { text: 'Show the row where A = 1 and B = 0.', expect: { A_SW: true, B_SW: false, LAMP: false }, doneText: '1 AND 0 = 0. One FALSE input is enough to make the whole AND FALSE.' } },
      body: '<table class="abbr-table"><tr><th>A_SW</th><th>B_SW</th><th>LAMP</th></tr>' +
        '<tr><td>0</td><td>0</td><td>0 (off)</td></tr><tr><td>0</td><td>1</td><td>0 (off)</td></tr>' +
        '<tr><td>1</td><td>0</td><td>0 (off)</td></tr><tr><td><b>1</b></td><td><b>1</b></td><td><b>1 (on)</b></td></tr></table>',
      usedFor: 'Checking a rung before you build it. Write the table, then test each row in the simulator.',
      analogy: 'A kitchen blender with a lid switch: it spins only if the lid is on AND you press the button. Lid off or button up → no spin.',
      dos: ['Say every series rung with “AND”: “IF A AND B, THEN LAMP.”', 'For two inputs, test all four rows.'],
      donts: ['Don’t test only the “happy” row (1 1). The rows that must stay OFF matter just as much.'],
      terms: ['and-logic', 'truth-table', 'true-false'] },

    { id: 'guard-door', short: 'Guard door',
      title: 'The guard door switch',
      abbr: [['NO', 'Normally Open']],
      lead: 'A [[guard door switch|guard-door]] tells the [[PLC]] if a machine guard is shut. In this course the switch is wired so its bit is <b>1 when the door is closed</b>. Its tag says so: <code>DOOR_CLOSED</code>.',
      widget: { type: 'device', devices: [
        { kind: 'switch', wiring: 'NO', label: 'DOOR', tag: 'DOOR_CLOSED', title: 'Guard door switch', note: 'Switch ON = door shut: the door’s actuator closes the contacts.' }],
        tryIt: ['At rest the door is open: contacts open, bit 0.', 'Flip the switch: the door shuts, contacts close, bit 1.'],
        challenge: { text: 'Close the guard door.', expect: { DOOR_CLOSED: true }, doneText: 'Door closed → contacts closed → bit 1. The program can now ask “is the door closed?” with an XIC.' } },
      usedFor: 'Covers and doors around moving parts: a press, a robot cell, a mixer lid. The program uses the bit to allow or block motion.',
      analogy: 'The latch sensor on a washing machine lid. The drum will not spin until the lid clicks shut.',
      dos: ['Name the tag after what 1 means: <code>DOOR_CLOSED</code> is easy to read in a rung.', 'Check the bit while you open and close the real door.'],
      donts: ['Don’t treat a normal switch and a PLC input as a safety guard. Doors that protect people use certified safety switches and [[safety relays|safety-relay]].'],
      note: 'Real safety door switches are usually NC, coded, and hard to cheat. We keep it simple here to learn the logic.',
      terms: ['guard-door', 'safety-relay', 'bit'] },

    { id: 'interlock', short: 'Interlock',
      title: 'An interlock: no start while the door is open',
      abbr: [['XIC', 'Examine If Closed'], ['PB', 'Pushbutton']],
      lead: 'Put <code>XIC DOOR_CLOSED</code> in series with <code>XIC START_PB</code>. Now START only works when the door is shut. A condition that blocks a machine like this is called an [[interlock]].',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }],
        inputs: [DOOR, START], outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor' }],
        tryIt: ['Door open: hold START. The motor stays off. The interlock blocks it.', 'Close the door and hold START: the motor runs.', 'Open the door while the motor runs: it stops at once.'],
        challenge: { text: 'Prove the interlock works: hold START with the door OPEN.', expect: { DOOR_CLOSED: false, START_PB: true, MOTOR: false }, doneText: 'START is pressed, but the door contact is open. The interlock wins.' } },
      usedFor: 'Stopping a motor from starting when something is not safe or not ready: door open, no lubrication, tank empty, another motor not running.',
      analogy: 'A microwave will not heat while its door is open. Pressing START does nothing until the door is shut.',
      dos: ['Read it as: “IF the door is closed AND START is pressed, THEN run.”', 'Test the interlock on purpose: try to start with the door open.'],
      donts: ['Don’t rely on this rung alone to protect people. A machine guard that keeps people safe needs certified safety hardware, not just PLC logic.'],
      terms: ['interlock', 'guard-door', 'series'] },

    { id: 'order', short: 'Order',
      title: 'Order does not change the result',
      abbr: [['XIC', 'Examine If Closed']],
      lead: 'Rung 1 checks the door first. Rung 2 checks START first. They always give the <b>same</b> result. With [[AND logic|and-logic]], A AND B is the same as B AND A.',
      widget: { type: 'ladder', rungs: [
        { logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:LAMP_A'] },
        { logic: ['XIC:START_PB', 'XIC:DOOR_CLOSED'], outputs: ['OTE:LAMP_B'] }],
        inputs: [DOOR, START],
        outputs: [{ tag: 'LAMP_A', label: 'Lamp A (door first)', show: 'lamp' }, { tag: 'LAMP_B', label: 'Lamp B (START first)', show: 'lamp' }],
        tryIt: ['Try every combination of door and START.', 'Lamp A and lamp B always match.'],
        challenge: { text: 'Light both lamps.', expect: { LAMP_A: true, LAMP_B: true }, doneText: 'Same contacts, different order, same answer. Pick the order that is easiest to read.' } },
      usedFor: 'Writing rungs people can read. A common habit: put the “is it safe / ready?” contacts first and the operator button last.',
      analogy: 'Putting on your left shoe then your right, or right then left. Either way, you end up with both shoes on.',
      dos: ['Pick one order and use it on every rung, for example: permissives first, then the button.'],
      donts: ['Don’t move contacts around to “fix” a rung. In series, order never changes the result. Look for a wrong tag or a wrong XIC/XIO instead.'],
      terms: ['and-logic', 'series'] },

    { id: 'three', short: 'Three in a row',
      title: 'Three in a row: every permissive must be OK',
      abbr: [['SW', 'Switch'], ['PB', 'Pushbutton']],
      lead: 'You can put as many contacts in [[series]] as you need. Each “must be OK first” condition is called a [[permissive]]. Here the door must be closed AND the air pressure OK AND START pressed.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:AIR_SW', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }],
        inputs: [DOOR, { tag: 'AIR_SW', label: 'Air pressure', device: 'switch', wiring: 'NO', onText: 'OK', offText: 'LOW' }, START],
        outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor' }],
        tryIt: ['Close the door and hold START. The air is LOW, so nothing happens.', 'Set the air to OK. Now hold START.'],
        challenge: { text: 'Satisfy all three conditions and run the motor.', expect: { DOOR_CLOSED: true, AIR_SW: true, START_PB: true, MOTOR: true }, doneText: '1 AND 1 AND 1 = 1. With three in series, all three must be true.' } },
      usedFor: 'Machines that need several things ready first: guard closed, air pressure up, no fault, part in place.',
      analogy: 'A pilot’s checklist before take-off. Every box must be ticked. One unticked box and the plane stays on the ground.',
      dos: ['Give each permissive a clear tag that reads as “OK” when it is 1, like <code>AIR_SW</code> = air OK.', 'Show each permissive on an operator lamp or screen, so people know what is missing.'],
      donts: ['Don’t make very long rungs that are hard to read. Lesson 8 shows how to collect permissives into one memory bit.'],
      note: 'An air-pressure switch closes its contacts when the pressure is high enough. Here <code>AIR_SW</code> = 1 means “air OK”.',
      terms: ['permissive', 'series', 'interlock'] },

    { id: 'mixed', short: 'XIC + XIO',
      title: 'Mix XIC and XIO in one AND',
      abbr: [['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open'], ['LS', 'Limit Switch'], ['SOL', 'Solenoid valve']],
      lead: 'A series rung can mix both contacts. This fill valve should open IF FILL is pressed AND the tank is <b>NOT</b> full. But the second contact is an [[XIC]], so it only fills a full tank! Tap it to make it an [[XIO]].',
      widget: { type: 'ladder', flip: ['FULL_LS'], rungs: [{ logic: ['XIC:FILL_PB', 'XIC:FULL_LS'], outputs: ['OTE:FILL_SOL'] }],
        inputs: [{ tag: 'FILL_PB', label: 'FILL', device: 'pb', wiring: 'NO' }, { tag: 'FULL_LS', label: 'Tank', device: 'switch', wiring: 'NO', onText: 'FULL', offText: 'NOT FULL' }],
        outputs: [{ tag: 'FILL_SOL', label: 'Fill valve', show: 'lamp' }],
        tryIt: ['Hold FILL with the tank not full. The valve stays shut. That is the bug.', 'Tap the FULL_LS contact to flip it to XIO.', 'Now FILL opens the valve, until the tank is full.'],
        challenge: { text: 'Fix the rung, then fill the tank: valve open while FILL is held and the tank is NOT full.', flipped: true, expect: { FILL_PB: true, FULL_LS: false, FILL_SOL: true }, doneText: '“IF FILL_PB AND NOT FULL_LS, THEN FILL_SOL.” XIC = “is it on?”, XIO = “is it off?”, and series = AND.' } },
      usedFor: '“Run while something is NOT there”: fill unless full, feed unless jammed, move unless at the end of travel.',
      analogy: 'You fill a glass while the tap is on AND the glass is not full. The moment it is full, you stop.',
      dos: ['Read each contact with its own word: XIC = “is”, XIO = “is NOT”. Join them with AND.'],
      donts: ['Don’t forget the XIO from Lesson 2. Missing a “NOT” is one of the most common series-rung bugs.'],
      terms: ['xio', 'xic', 'and-logic', 'limit-switch'] },

    { id: 'and-vs-or', short: 'AND vs OR',
      title: 'Don’t confuse AND with OR',
      abbr: [['AND', 'all must be true'], ['OR', 'any one is enough']],
      lead: 'Rung 1 is [[series]] (AND). Rung 2 is a [[branch]] (OR): two paths, one above the other. With a branch, <b>either</b> contact is enough. You will build branches in Lesson 4.',
      widget: { type: 'ladder', rungs: [
        { logic: ['XIC:A_SW', 'XIC:B_SW'], outputs: ['OTE:AND_LAMP'] },
        { logic: [{ or: [['XIC:A_SW'], ['XIC:B_SW']] }], outputs: ['OTE:OR_LAMP'] }],
        inputs: [{ tag: 'A_SW', label: 'A', device: 'switch', wiring: 'NO' }, { tag: 'B_SW', label: 'B', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'AND_LAMP', label: 'AND lamp (series)', show: 'lamp' }, { tag: 'OR_LAMP', label: 'OR lamp (branch)', show: 'lamp', color: 'amber' }],
        tryIt: ['Switch on only A. The OR lamp lights. The AND lamp does not.', 'Switch on B as well. Now both light.'],
        challenge: { text: 'Find a setting where the OR lamp is on but the AND lamp is off.', expect: { OR_LAMP: true, AND_LAMP: false }, doneText: 'One input on: OR says yes, AND says no. Series needs ALL; a branch needs ANY ONE.' } },
      usedFor: 'Choosing the right shape. Interlocks and permissives go in series (AND). “Start from either station” goes in a branch (OR).',
      analogy: 'AND: you need your key AND your badge to get in. OR: the front door OR the back door gets you inside.',
      dos: ['Ask: “Must ALL of these be true (series), or is ANY ONE enough (branch)?”'],
      donts: ['Don’t put an interlock in a branch next to START. Then START alone could run the machine with the door open.'],
      terms: ['and-logic', 'branch', 'series'] },

    { id: 'two-hand', short: 'Two-hand idea',
      title: 'Real example: the two-hand control idea',
      abbr: [['PB', 'Pushbutton']],
      lead: '[[Two-hand control|two-hand-control]] makes an operator press two buttons, one per hand, so both hands are away from the danger. The logic idea is a plain AND. In this demo, tap a button to “hold” it and tap again to let go.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:LEFT_PB', 'XIC:RIGHT_PB'], outputs: ['OTE:PRESS_SOL'] }],
        inputs: [{ tag: 'LEFT_PB', label: 'Left hand', device: 'switch', wiring: 'NO', onText: 'HELD', offText: 'FREE' },
          { tag: 'RIGHT_PB', label: 'Right hand', device: 'switch', wiring: 'NO', onText: 'HELD', offText: 'FREE' }],
        outputs: [{ tag: 'PRESS_SOL', label: 'Press down', show: 'lamp', color: 'amber' }],
        tryIt: ['“Hold” only the left button. The press does not move.', '“Hold” both. The press moves down.', 'Let go of either one: it stops.'],
        challenge: { text: 'Move the press with both hands.', expect: { LEFT_PB: true, RIGHT_PB: true, PRESS_SOL: true }, doneText: 'LEFT AND RIGHT → press moves. That is the idea. Real two-hand control adds much more, in safety hardware.' } },
      usedFor: 'Presses, crimpers and other machines where a hand could be caught. The operator must keep both hands on the buttons.',
      analogy: 'A bank vault that needs two keys turned at the same time, by two hands, so nobody can do it carelessly.',
      dos: ['Remember the idea: two-hand control is an AND of both hands.'],
      donts: ['Don’t build a real two-hand control from a PLC rung. Certified two-hand control units check that both buttons are pressed at almost the same time and that neither is taped down. A plain AND can be cheated.'],
      note: 'This is a concept demo only. Real safety functions use certified hardware chosen to the machine’s risk assessment.',
      terms: ['two-hand-control', 'and-logic', 'safety-relay'] },

    { id: 'recap-end', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: AND logic and series contacts',
      lead: 'Everything from this lesson in one place. Next: the quiz (8 questions, you need 7), then you build the guarded start yourself.',
      keyPoints: [
        '[[Series|series]] = contacts one after another on one line. Power must pass <b>every</b> one.',
        'Series is [[AND logic|and-logic]]: “IF A AND B, THEN output.” One open contact blocks the rung.',
        'AND truth table: the output is 1 only when every input is 1.',
        'An [[interlock]] or [[permissive]] is a “must be OK first” contact, like <code>XIC DOOR_CLOSED</code>.',
        'Order in series does not change the result. Pick a readable order: permissives first, button last.',
        'You can mix XIC and XIO: “IF FILL_PB AND NOT FULL_LS”.',
        'AND (series) needs all; OR (branch, Lesson 4) needs any one.',
        'Real guard doors and [[two-hand control|two-hand-control]] that protect people need certified safety hardware, not just a PLC rung.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>XIC</td><td>Examine If Closed (passes on 1)</td></tr><tr><td>XIO</td><td>Examine If Open (passes on 0)</td></tr>' +
        '<tr><td>OTE</td><td>Output Energize (coil)</td></tr><tr><td>AND</td><td>all inputs must be true</td></tr><tr><td>OR</td><td>any one input is enough (Lesson 4)</td></tr>' +
        '<tr><td>PB</td><td>Pushbutton</td></tr><tr><td>SW</td><td>Switch</td></tr><tr><td>LS</td><td>Limit Switch</td></tr><tr><td>SOL</td><td>Solenoid valve</td></tr></table>' +
        '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>',
      terms: ['series', 'and-logic', 'interlock', 'permissive', 'guard-door', 'two-hand-control'] }
  ],

  quiz: {
    questions: [
      { type: 'run', prompt: 'Rung: <code>XIC DOOR_CLOSED</code> → <code>XIC START_PB</code> → <code>OTE MOTOR</code>. START is pressed (<code>START_PB</code> = 1) but the door is open (<code>DOOR_CLOSED</code> = 0). Will the motor run?',
        rungs: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }], bits: { DOOR_CLOSED: 0, START_PB: 1 }, target: 'MOTOR', show: ['DOOR_CLOSED', 'START_PB'],
        explainYes: 'Look again: the door contact is an XIC and its bit is 0, so it blocks. In series, one open contact stops the power.', explainNo: 'Right. The door contact blocks (bit 0), so power never reaches START or the coil. That is the interlock doing its job.' },
      { type: 'run', prompt: 'Same rung. The door is closed (<code>DOOR_CLOSED</code> = 1) and START is pressed (<code>START_PB</code> = 1). Will the motor run?',
        rungs: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }], bits: { DOOR_CLOSED: 1, START_PB: 1 }, target: 'MOTOR', show: ['DOOR_CLOSED', 'START_PB'],
        explainYes: 'Both XIC contacts see a 1, so both pass. 1 AND 1 = 1, and the motor runs.', explainNo: 'Look again: both bits are 1, and XIC passes on 1. Both contacts pass, so the coil is energized.' },
      { type: 'run', prompt: 'Rung: <code>XIC FILL_PB</code> → <code>XIO FULL_LS</code> → <code>OTE FILL_SOL</code>. FILL is pressed (1) and the tank is NOT full (<code>FULL_LS</code> = 0). Will the fill valve open?',
        rungs: [{ logic: ['XIC:FILL_PB', 'XIO:FULL_LS'], outputs: ['OTE:FILL_SOL'] }], bits: { FILL_PB: 1, FULL_LS: 0 }, target: 'FILL_SOL', show: ['FILL_PB', 'FULL_LS'],
        explainYes: 'XIC FILL_PB passes on 1, and XIO FULL_LS passes on 0. Both pass, so the valve opens: “FILL AND NOT FULL”.', explainNo: 'Look again: XIO passes when its bit is 0, and FULL_LS is 0. Both contacts pass.' },
      { type: 'mcq', prompt: 'Rung: <code>XIC DOOR_CLOSED</code> → <code>XIC START_PB</code> → <code>OTE MOTOR</code>. Which input combination turns the motor on?',
        answer: 'DOOR_CLOSED = 1 AND START_PB = 1',
        wrong: ['DOOR_CLOSED = 1 OR START_PB = 1 (either one)', 'DOOR_CLOSED = 0 AND START_PB = 1', 'Any combination, as long as the PLC is in RUN'],
        explain: 'Two XIC contacts in [[series]] = [[AND logic|and-logic]]. Each XIC needs its bit to be 1, so both must be 1 at the same time.' },
      { type: 'symbol', symbol: 'XIC', prompt: 'Two of these contacts are drawn one after the other on the <b>same line</b> of a rung, before the coil. What logic is that?',
        answer: 'AND — power must pass both contacts',
        wrong: ['OR — power can pass either contact', 'NOT — the output is on when both bits are 0', 'A timer — the second contact waits for the first'],
        explain: 'Side by side on one line = [[series]]. There is only one path, so power must pass every contact: AND. Stacked paths (a [[branch]]) would be OR.' },
      { type: 'mcq', prompt: 'What is an <b>interlock</b> (also called a permissive)?',
        answer: 'A condition that must be OK before something is allowed to run, placed in series on the rung',
        wrong: ['A second START button wired in a branch', 'A coil that keeps itself on after START is released', 'A contact that turns the output on when the door is open'],
        explain: 'An [[interlock]] (or [[permissive]]) blocks a machine until it is safe or ready, like <code>XIC DOOR_CLOSED</code> in series with START. A coil that holds itself on is a seal-in (Lesson 5).' },
      { type: 'mcq', prompt: 'A teammate swaps the two contacts: <code>XIC START_PB</code> → <code>XIC DOOR_CLOSED</code> → <code>OTE MOTOR</code>. What changes?',
        answer: 'Nothing — A AND B gives the same result as B AND A',
        wrong: ['START now works with the door open', 'The motor now needs START to be pressed twice', 'The door is now ignored, because only the first contact counts'],
        explain: 'In [[series]], power must pass every contact, whatever the order. Order only changes how easy the rung is to read.' },
      { type: 'mcq', prompt: 'A press has a guard door that protects the operator’s hands. Is <code>XIC DOOR_CLOSED</code> in series with START enough to keep people safe?',
        answer: 'No — a guard that protects people needs certified safety hardware (safety switches and a safety relay); the PLC rung is only an extra',
        wrong: ['Yes — series contacts can never fail', 'Yes, as long as the door contact is first on the rung', 'No — but adding a third contact in series would make it safe'],
        explain: 'A normal PLC input and rung can fail or be bypassed. Real guard doors and [[two-hand control|two-hand-control]] use certified [[safety relays|safety-relay]]. The PLC rung is great for logic and status, not as the only safety.' }
    ]
  },

  build: {
    title: 'Build the guarded start',
    intro: '<p class="lesson-intro"><b>Lesson 3 build:</b> place an <b>XIC</b> tagged <code>DOOR_CLOSED</code>, then a second <b>XIC</b> after it on the same line tagged <code>START_PB</code>; place an <b>OTE</b> coil in the output slot, tag it <code>MOTOR</code>. Press <b>▶ RUN</b>, try START with the door open and closed, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l3-guarded-start', title: 'Lesson 3 · Build: guarded start', tab: 'L3 · Guarded start',
      palette: ['XIC', 'XIO', 'OTE'],
      io: {
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', key: 's', desc: 'momentary pushbutton, NO · 1 while held' },
          { tag: 'DOOR_CLOSED', label: 'Guard door', device: 'switch', wiring: 'NO', key: 'd', desc: 'guard door switch · 1 when the door is CLOSED' }],
        outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor', desc: 'machine motor' }]
      },
      brief: '<p class="goal"><b>Goal:</b> build one rung so the <b>motor runs only while the guard door is closed AND START is held</b>.</p>' +
        '<table class="iotable"><thead><tr><th>Tag</th><th>Device</th><th>Bit is 1 when…</th></tr></thead><tbody>' +
        '<tr><td><code>START_PB</code></td><td>Pushbutton, <b>NO</b> (input)</td><td>START is <b>held</b></td></tr>' +
        '<tr><td><code>DOOR_CLOSED</code></td><td>Guard door switch (input)</td><td>the door is <b>closed</b></td></tr>' +
        '<tr><td><code>MOTOR</code></td><td>Motor (output)</td><td>the rung energizes the coil</td></tr></tbody></table>' +
        '<p class="why-nc"><b>How:</b> both conditions must be true, so put two <b>XIC</b> contacts in <b>series</b> (one after the other on the same line). Click the <b>+</b> on the rung for each contact and pick its tag. Then put an <b>OTE</b> in the output slot tagged <code>MOTOR</code>. Stuck? “Show solution” is always there.</p>' +
        '<p class="muted small">Training only: a real guard door that protects people also needs certified safety hardware.</p>',
      checks: [
        { id: 'idle', title: 'Motor is OFF when nothing is pressed', steps: [{ label: 'Door open, START released', set: {}, expect: { MOTOR: false } }] },
        { id: 'door-open', title: 'START does nothing while the door is OPEN (interlock)', steps: [{ label: 'Door open, hold START', set: { START_PB: true }, expect: { MOTOR: false } }] },
        { id: 'run', title: 'Door CLOSED + START held → motor runs', steps: [{ label: 'Close the door, hold START', set: { DOOR_CLOSED: true, START_PB: true }, expect: { MOTOR: true } }] },
        { id: 'release', title: 'Releasing START stops the motor', steps: [
          { label: 'Close the door, hold START', set: { DOOR_CLOSED: true, START_PB: true }, expect: { MOTOR: true }, setup: true },
          { label: 'Release START (door still closed)', set: { DOOR_CLOSED: true, START_PB: false }, expect: { MOTOR: false } }] }
      ],
      hints: {
        idle: (a) => !a.coils.some((c) => c.tag === 'MOTOR') ? 'Nothing drives the motor yet. Put an <b>OTE</b> in the output slot at the right end of the rung and tag it <code>MOTOR</code>.'
          : a.emptyLogicRungs ? 'Your rung has <b>no conditions</b>, so the motor runs all the time. Add two <b>XIC</b> contacts: <code>DOOR_CLOSED</code> and <code>START_PB</code>.'
          : a.unassigned ? 'One of your parts has no tag yet (it shows “— tag —”). Pick a tag from its dropdown.'
          : a.contacts.some((c) => c.type === 'XIO') ? 'An <b>XIO</b> passes power when its bit is 0, so the motor runs at rest. Click the contact to flip it to <b>XIC</b>.'
          : 'The motor should be OFF with nothing pressed. Check both contacts are XIC and the coil is <code>MOTOR</code>.',
        'door-open': (a) => !a.contacts.some((c) => c.tag === 'DOOR_CLOSED') ? 'START runs the motor even with the door open. Add an <b>XIC DOOR_CLOSED</b> contact <b>in series</b> with START (on the same line, before the coil). That is the interlock.'
          : a.branches.length ? 'Your door contact is in a <b>branch</b> (OR), so START alone gets around it. Put both contacts in <b>series</b> on one line instead.'
          : a.contacts.some((c) => c.tag === 'DOOR_CLOSED' && c.type === 'XIO') ? 'Your door contact is an <b>XIO</b>, so it passes while the door is OPEN. Flip it to <b>XIC</b>.'
          : 'With the door open, START must not run the motor. Check the door contact is XIC on <code>DOOR_CLOSED</code>, in series with START.',
        run: (a) => !a.contacts.some((c) => c.tag === 'START_PB') ? 'The rung doesn\u2019t look at START. Add an <b>XIC</b> tagged <code>START_PB</code> in series with the door contact.'
          : a.contacts.some((c) => c.type === 'XIO') ? 'With the door closed and START held, both bits are 1. An <b>XIO</b> blocks on 1. Flip it to <b>XIC</b>.'
          : 'Door closed and START held should run the motor. Check both contacts are XIC with the right tags, and the coil is <code>MOTOR</code>.',
        release: 'Letting go of START should stop the motor. An OTE follows the rung, so check the START contact is in series (not in a branch with something that stays on).'
      },
      solution: [{ logic: ['XIC:DOOR_CLOSED', 'XIC:START_PB'], outputs: ['OTE:MOTOR'] }],
      broken: [{ logic: ['XIC:START_PB'], outputs: ['OTE:MOTOR'] }],
      solTitle: 'Solution: the guarded start',
      solHTML: '<ul class="why-list"><li><b>XIC DOOR_CLOSED</b> — the interlock: passes power only while the guard door is closed (bit 1).</li><li><b>XIC START_PB</b> — in series, so START only counts when the door contact already passes. Read it: “IF the door is closed AND START is held …”.</li><li><b>OTE MOTOR</b> — runs the motor while power reaches it.</li></ul>',
      solNote: 'Shown with the door closed and START held: both contacts pass, so the motor runs.',
      solPhys: { DOOR_CLOSED: true, START_PB: true },
      okTail: 'your guarded start works!',
      next: 'Lesson complete. Next up: <b>Lesson 4 — OR logic: parallel branches</b>.'
    }
  }
};
