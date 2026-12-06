/* Lesson 2 — Normally closed devices & the XIO contact.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: `export default { n, id, title, slides, quiz, build }`.
   Builds on Lesson 1 (NO vs NC, flip XIC ⇄ XIO, STOP wiring) — goes deeper on XIO and NC devices, does not repeat the fail-safe comparison. */
export default {
  n: 2,
  id: 'lesson-02',
  title: 'Normally closed devices & the XIO contact',
  subtitle: 'Why an NC device reads 1 at rest, and the contact that passes power when a bit is 0.',
  minutes: 16,
  objectives: [
    'Explain why a normally closed (NC) device reads 1 when nobody touches it',
    'Use XIO (Examine If Open) to mean “NOT”: pass power when a bit is 0',
    'Read the truth table of XIC and XIO for bit 0 and bit 1',
    'Spot the double negative: an NC device with an XIO contact',
    'Build a “machine stopped” lamp with XIO, and name other “NOT” uses such as a door-open alarm'
  ],
  terms: ['xio', 'nc', 'no', 'xic', 'normally', 'truth-table', 'not-logic', 'examine-on-off', 'double-negative', 'limit-switch', 'alarm'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Welcome back! Today: the “NOT” contact',
      lead: 'Here is today’s goal: a red <b>“machine stopped”</b> lamp. It is <b>on</b> while the machine is off, and goes out when you switch RUN on. The contact with the slash is an [[XIO]]. Flip RUN and watch.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIO:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],
        inputs: [{ tag: 'RUN_SW', label: 'RUN', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'STOPPED_LAMP', label: 'Stopped', show: 'lamp', color: 'red' }],
        challenge: { text: 'Switch RUN on. What happens to the red lamp?', expect: { RUN_SW: true, STOPPED_LAMP: false }, doneText: 'The lamp went OUT when the bit went to 1. That is XIO. By the end you will build this rung yourself.' } },
      keyPoints: ['Lesson 1 gave you XIC, OTE, and NO vs NC. Today we go deeper on the other two: XIO and NC devices.',
        'Tap any <u>underlined word</u> for a plain-English definition.',
        'Every slide has something to press, flip or switch. Poke at it!'],
      terms: ['xio'] },

    { id: 'l1-recap', short: 'L1 recap',
      title: 'Quick recap: STOP wiring from Lesson 1',
      abbr: [['NC', 'Normally Closed'], ['NO', 'Normally Open'], ['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open']],
      lead: 'You met this widget in <a href="#lesson/1/s/stop-wiring">Lesson 1</a>. An [[NC]] STOP with an [[XIC]] contact stops the machine if a wire breaks. That is all we need from it today. Now we look closer at the two strange parts: the NC device and the XIO contact.',
      widget: { type: 'stopcmp',
        tryIt: ['Hold STOP on each side. Both motors stop.', 'Cut both wires and compare. Only the left one stops the motor.'],
        challenge: { text: 'Cut the wire on both sides (a 10-second refresher).', cutBoth: true, doneText: 'Right: NC + XIC fails safe. Now, why does an NC button read 1 at rest? Next slide.' } },
      usedFor: 'Remembering the rule from Lesson 1: STOP buttons are wired NC and programmed with XIC.',
      analogy: 'Like a quick look at the map before you walk on. You already know the road; this just reminds you where you are.',
      dos: ['Keep the rule: wire stops NC, program them with XIC.'],
      donts: ['Don’t worry about the details here. Lesson 6 goes deeper on stops, overloads and safety hardware.'],
      note: 'Want the full slide again? Open <a href="#lesson/1/s/stop-wiring">Lesson 1 · STOP wiring</a>.',
      terms: ['nc', 'xic', 'xio', 'fail-safe'] },

    { id: 'nc-wiring', short: 'NC wiring',
      title: 'An NC device lets current flow at rest',
      abbr: [['NC', 'Normally Closed'], ['LED', 'Light-Emitting Diode (the little light on the input card)']],
      lead: 'Inside an [[NC]] button, two metal contacts touch when nobody presses it. So current flows from the supply, through the button, into the [[PLC]] [[input]]. The input light is <b>on</b> before you touch anything.',
      widget: { type: 'io', input: { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', caption: 'an NC STOP button' },
        output: { tag: 'RUN_LAMP', label: 'Run lamp', show: 'lamp', color: 'green' },
        tryIt: ['Look first: the wire and the input card light are already on. Nobody is pressing anything.', 'Hold STOP. The contacts pull apart, current stops, and the input light goes out.', 'Let go. The spring pushes the contacts together again.'] },
      usedFor: 'STOP buttons, overload contacts, end-of-travel switches and door switches. Any signal where “current flowing” should mean “all is OK”.',
      analogy: 'A garden hose with the tap always open. Water flows all the time. Pressing the button is like pinching the hose: the flow stops.',
      dos: ['Picture the current path: supply → closed contacts → input card.', 'Check the label on the device or its drawing: it says NO or NC.'],
      donts: ['Don’t expect an NC input to be dark at rest. A lit input light on an idle NC device is normal and healthy.'],
      terms: ['nc', 'normally', 'input'] },

    { id: 'bit-at-rest', short: 'Bit = 1 at rest',
      title: 'So the bit is 1 when nobody touches it',
      abbr: [['NC', 'Normally Closed'], ['LS', 'Limit Switch']],
      lead: 'Current flows, so the [[PLC]] writes <b>1</b> into the input [[bit]]. Pressing an [[NC]] device makes its bit <b>0</b>. A [[limit switch|limit-switch]] works the same way: a moving part pushes its lever instead of your finger.',
      widget: { type: 'device', devices: [
        { kind: 'pb', wiring: 'NC', label: 'STOP', tag: 'STOP_PB', color: 'red', title: 'Pushbutton · NC', note: 'Your finger opens it.' },
        { kind: 'pb', wiring: 'NC', label: 'LIMIT', tag: 'END_LS', title: 'Limit switch · NC', note: 'Hold = a moving part pushes the lever at the end of its travel.' }],
        tryIt: ['Both bits read <b>1</b> right now. Nothing is pressed.', 'Hold LIMIT: the part has arrived, the contacts open, the bit drops to 0.'],
        challenge: { text: 'Make the limit switch bit 0.', expect: { END_LS: false }, doneText: 'Pressed (or pushed) → contacts OPEN → bit 0. For NC devices, 0 means “something happened”.' } },
      usedFor: 'An end-of-travel limit switch on a slide or a door. When the part reaches the end, the bit goes 0 and the program stops the motion.',
      analogy: 'The light switch in a fridge door is pushed in while the door is shut. Open the door and it springs back. The device changes when something touches it, or stops touching it.',
      dos: ['Say it out loud: “NC at rest = 1. Pressed = 0.”', 'Watch the bit, not the label. The PLC only ever sees 1 or 0.'],
      donts: ['Don’t read 1 as “pressed”. For an NC device, 1 means nobody is touching it.'],
      note: 'Tag names end in <code>_LS</code> for a limit switch, like <code>END_LS</code>. The tag names the job, not the NO/NC state.',
      terms: ['nc', 'limit-switch', 'bit', 'normally'] },

    { id: 'xio', short: 'XIO contact', symbol: 'XIO',
      title: 'XIO: the “is it OFF?” contact',
      abbr: [['XIO', 'Examine If Open']],
      lead: '[[XIO]] stands for <b>Examine If Open</b>. It is drawn ‑|/|‑: a [[contact]] with a slash. It looks at one bit. <b>Bit = 0 → power passes.</b> <b>Bit = 1 → power is blocked.</b>',
      widget: { type: 'ladder', rungs: [{ logic: ['XIO:TEST_SW'], outputs: [] }],
        inputs: [{ tag: 'TEST_SW', label: 'TEST', device: 'switch', wiring: 'NO' }], showBits: ['TEST_SW'],
        caption: 'No output yet — just the contact. Power already passes, because TEST_SW is 0.',
        challenge: { text: 'Block the power at the contact.', expect: { TEST_SW: true }, doneText: 'TEST_SW = 1, so the XIO blocks. It is the exact opposite of XIC.' } },
      usedFor: 'Asking “is this OFF?” — Is the machine NOT running? Is there NO part on the conveyor? Is the door NOT closed?',
      analogy: 'A night light. It turns on when the room light is OFF, and goes out when the room light comes on.',
      dos: ['Read “Examine If Open” as: “is this bit 0?”', 'Look for the slash. Slash = XIO = opposite of XIC.'],
      donts: ['Don’t think XIO changes the bit. Like XIC, it only looks.', 'Don’t think “Open” means the contact is open. It means “pass power if the bit is 0 (the device is open)”.'],
      note: 'Some brands call this a <b>normally closed contact</b> (IEC 61131-3), or “examine off”.',
      terms: ['xio', 'contact', 'examine-on-off'] },

    { id: 'xio-no', short: 'XIO + NO',
      title: 'XIO with a NO button: on until you press',
      abbr: [['XIO', 'Examine If Open'], ['NO', 'Normally Open'], ['MTR', 'Motor']],
      lead: 'Put an [[XIO]] on a [[NO]] button. At rest the bit is 0, so power passes and the output is <b>on</b>. Press and hold: the bit becomes 1, the XIO blocks, and the output goes <b>off</b>.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIO:PAUSE_PB'], outputs: ['OTE:FEED_MTR'] }],
        inputs: [{ tag: 'PAUSE_PB', label: 'PAUSE', device: 'pb', wiring: 'NO' }],
        outputs: [{ tag: 'FEED_MTR', label: 'Feeder', show: 'motor' }],
        tryIt: ['The feeder runs on its own. Nobody pressed anything.', 'Hold PAUSE: the bit goes to 1 and the feeder stops.', 'Let go: it runs again.'],
        challenge: { text: 'Pause the feeder.', expect: { PAUSE_PB: true, FEED_MTR: false }, doneText: 'Holding the NO button made the bit 1, so the XIO blocked the power.' } },
      usedFor: 'A “hold to pause” button on a feeder or a demo display. The output runs except while someone holds the button.',
      analogy: 'A drinking fountain in reverse: it flows all the time, and only stops while you hold the button down.',
      dos: ['Combine the two facts: NO at rest = 0, and XIO passes on 0. So the output is on at rest.'],
      donts: ['Don’t use a hold-to-pause button as a stop. A real stop is an NC button with XIC, so a broken wire stops the machine.'],
      terms: ['xio', 'no', 'pb'] },

    { id: 'truth-table', short: 'Truth table',
      title: 'Truth table: XIC and XIO side by side',
      abbr: [['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open']],
      lead: 'A [[truth table|truth-table]] lists every input value and the result. A bit has only two values, so the table is tiny. Both rungs below look at the <b>same</b> switch. Lamp A uses [[XIC]]. Lamp B uses [[XIO]].',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:TEST_SW'], outputs: ['OTE:LAMP_A'] }, { logic: ['XIO:TEST_SW'], outputs: ['OTE:LAMP_B'] }],
        inputs: [{ tag: 'TEST_SW', label: 'TEST', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'LAMP_A', label: 'Lamp A (XIC)', show: 'lamp' }, { tag: 'LAMP_B', label: 'Lamp B (XIO)', show: 'lamp' }],
        tryIt: ['Bit 0: lamp B is on, lamp A is off.', 'Flip TEST on. Bit 1: they swap.', 'Notice they are never on together.'],
        challenge: { text: 'Find the row where XIC passes and XIO blocks.', expect: { TEST_SW: true, LAMP_A: true, LAMP_B: false }, doneText: 'Bit 1 → XIC TRUE, XIO FALSE. You just checked two rows of the truth table.' } },
      body: '<table class="abbr-table"><tr><th>Bit</th><th>XIC ‑| |‑</th><th>XIO ‑|/|‑</th></tr>' +
        '<tr><td><b>0</b></td><td>blocks (FALSE)</td><td>passes (TRUE)</td></tr>' +
        '<tr><td><b>1</b></td><td>passes (TRUE)</td><td>blocks (FALSE)</td></tr></table>',
      usedFor: 'Checking your logic before you build. Later lessons use bigger truth tables for AND (Lesson 3) and OR (Lesson 4).',
      analogy: 'A light switch chart: switch up → light on, switch down → light off. One line per position.',
      dos: ['Learn the four boxes by heart: XIC passes on 1, XIO passes on 0.'],
      donts: ['Don’t mix up the device and the contact. The table is about the <b>bit</b>, whatever device made it.'],
      terms: ['truth-table', 'xic', 'xio', 'true-false'] },

    { id: 'not-logic', short: 'NOT logic',
      title: 'Read XIO as “NOT”',
      abbr: [['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open'], ['EYE', 'photo-eye sensor']],
      lead: '[[XIO]] gives you [[NOT logic|not-logic]]: “IF this is <b>NOT</b> on, THEN …”. Many people say XIC = <b>examine on</b> and XIO = <b>examine off</b> ([[examine on / off|examine-on-off]]). This rung is wrong: the “empty” lamp lights when a part <i>is</i> there. Tap the contact to fix it.',
      widget: { type: 'ladder', flip: true, rungs: [{ logic: ['XIC:PART_EYE'], outputs: ['OTE:EMPTY_LAMP'] }],
        inputs: [{ tag: 'PART_EYE', label: 'Part?', device: 'switch', wiring: 'NO', onText: 'PART', offText: 'EMPTY' }],
        outputs: [{ tag: 'EMPTY_LAMP', label: 'Empty lamp', show: 'lamp', color: 'amber' }],
        tryIt: ['Switch PART on: the empty lamp lights. That is backwards!', 'Tap the contact to flip it to XIO.', 'Now the lamp lights only when there is NO part.'],
        challenge: { text: 'Make the lamp mean “conveyor empty”.', flipped: true, expect: { PART_EYE: false, EMPTY_LAMP: true }, doneText: 'Read it out loud: “IF NOT part, THEN empty lamp.” That is NOT logic.' } },
      usedFor: '“No part here”, “tank not full”, “machine not running”, “door not closed” — any time the useful fact is that something is OFF.',
      analogy: 'A “no vacancy” sign works the other way round from a “vacancy” sign. Same fact, flipped meaning.',
      dos: ['Read every XIO with the word NOT: “IF NOT PART_EYE …”.', 'Name the output after what it means (EMPTY_LAMP), so the NOT is easy to see.'],
      donts: ['Don’t create a second tag like NO_PART just to get the opposite. Use the same tag with XIO.'],
      note: 'A [[photo-eye|sensor]] is a light-beam sensor that sees a part. Tags for them end in <code>_EYE</code>.',
      terms: ['not-logic', 'examine-on-off', 'xio', 'xic', 'sensor'] },

    { id: 'double-negative', short: 'Double negative',
      title: 'The double negative: NC device + XIO',
      abbr: [['NC', 'Normally Closed'], ['XIO', 'Examine If Open']],
      lead: 'An [[NC]] button reads 1 at rest. An [[XIO]] passes on 0. Put them together and you get a [[double negative|double-negative]]: the rung is <b>TRUE only while the button is pressed</b>. Two “opposites” cancel out.',
      widget: { type: 'ladder', flip: true, rungs: [{ logic: ['XIC:STOP_PB'], outputs: ['OTE:STOP_LAMP'] }],
        inputs: [{ tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC' }],
        outputs: [{ tag: 'STOP_LAMP', label: 'Stop lamp', show: 'lamp', color: 'red' }],
        tryIt: ['Right now (NC + XIC) the lamp is on at rest and goes out when you press STOP.', 'Tap the contact to make it XIO.', 'Now the lamp is off at rest and lights only while STOP is held.'],
        challenge: { text: 'Make the lamp light only while STOP is pressed.', flipped: true, expect: { STOP_PB: false, STOP_LAMP: true }, doneText: 'NC (1 at rest) + XIO (pass on 0) = TRUE only while pressed. Two negatives make a positive.' } },
      usedFor: 'Seeing “STOP is being pressed right now”, for example to show a message. It is also a reminder: pick the contact from the bit you want, not from the device type.',
      analogy: '“I am not unhappy” means “I am happy”. Two NOTs cancel out.',
      dos: ['Ask two questions every time: “What is the bit at rest?” and “Do I want to act on 1 or on 0?”'],
      donts: ['Don’t use this to stop a machine. A stop rung needs NC + XIC, so a broken wire stops the machine (Lesson 1).',
        'Don’t think XIO “goes with” NC devices. XIO is about the bit in the program; NC is about the wiring.'],
      terms: ['double-negative', 'nc', 'xio'] },

    { id: 'machine-stopped', short: 'Stopped lamp',
      title: 'Real use 1: the “machine stopped” lamp',
      abbr: [['SW', 'Switch'], ['MTR', 'Motor'], ['XIO', 'Examine If Open']],
      lead: 'One [[tag]], two [[rungs|rung]]. <code>XIC RUN_SW</code> runs the conveyor. <code>XIO RUN_SW</code> lights the red “stopped” lamp. They always show opposite states, so the operator sees one or the other.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:RUN_SW'], outputs: ['OTE:RUN_MTR'] }, { logic: ['XIO:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],
        inputs: [{ tag: 'RUN_SW', label: 'RUN', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'RUN_MTR', label: 'Conveyor', show: 'motor' }, { tag: 'STOPPED_LAMP', label: 'Stopped', show: 'lamp', color: 'red' }],
        tryIt: ['At rest the conveyor is stopped and the red lamp is on.', 'Switch RUN on: the conveyor runs and the red lamp goes out.'],
        challenge: { text: 'Start the conveyor.', expect: { RUN_SW: true, RUN_MTR: true, STOPPED_LAMP: false }, doneText: 'XIC and XIO on the same bit always disagree. That is what makes a clean status pair.' } },
      usedFor: 'Status lamps on a control panel or an [[HMI]] screen: “stopped”, “not ready”, “no air pressure”.',
      analogy: 'An “open / closed” sign on a shop door. When one side shows, the other side is hidden.',
      dos: ['Use the same tag with XIC and XIO for a pair of opposite status lights.', 'Keep red for stopped or fault lamps only.'],
      donts: ['Don’t wire a second switch contact just to get the opposite signal. The program can do it with XIO.'],
      terms: ['xio', 'xic', 'lamp', 'maintained'] },

    { id: 'door-alarm', short: 'Door alarm',
      title: 'Real use 2: a door-open alarm',
      abbr: [['NC', 'Normally Closed'], ['SW', 'Switch'], ['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open']],
      lead: 'This door switch is [[NC]]: closed while the door is shut, so its bit is <b>1</b>. We want an [[alarm]] when the door is <b>NOT</b> closed. The rung below uses [[XIC]], so the alarm sounds with the door shut. Fix it.',
      widget: { type: 'ladder', flip: true, rungs: [{ logic: ['XIC:DOOR_SW'], outputs: ['OTE:DOOR_ALARM'] }],
        inputs: [{ tag: 'DOOR_SW', label: 'Door', device: 'switch', wiring: 'NC', onText: 'OPEN', offText: 'CLOSED' }],
        outputs: [{ tag: 'DOOR_ALARM', label: 'Door alarm', show: 'horn', color: 'red' }],
        tryIt: ['The alarm is sounding with the door closed. Wrong!', 'Tap the contact to make it XIO. The alarm goes quiet.', 'Open the door: the bit drops to 0 and the alarm sounds.'],
        challenge: { text: 'Fix the rung so the alarm is quiet while the door is closed.', flipped: true, expect: { DOOR_SW: true, DOOR_ALARM: false }, doneText: 'XIO on DOOR_SW: “IF the door is NOT closed, sound the alarm.” A broken wire also drops the bit to 0, so it sounds then too.' } },
      usedFor: 'Door-open, cover-off or “no air pressure” warnings. With an NC device, a broken wire also makes the bit 0, so the warning appears instead of hiding the fault.',
      analogy: 'A fridge that beeps when the door is left open. Silence means “shut”; a beep means “NOT shut”.',
      dos: ['Decide which bit value is the “problem”, then pick the contact that passes on that value.'],
      donts: ['Don’t treat a door alarm as a safety guard. Real guard doors that protect people use certified [[safety relays|safety-relay]], not just a PLC rung.'],
      terms: ['alarm', 'nc', 'xio', 'wire-break'] },

    { id: 'recap', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: NC devices and XIO',
      lead: 'Everything from this lesson in one place. Next: the quiz (8 questions, you need 7), then you build the “machine stopped” lamp yourself.',
      keyPoints: [
        'An [[NC]] device lets current flow at rest, so its bit is <b>1</b> when nobody touches it. Pressed = 0.',
        'A [[limit switch|limit-switch]] is pressed by a moving part instead of a finger. It can be NO or NC.',
        '[[XIO]] ‑|/|‑ (Examine If Open) passes power when its bit is <b>0</b> and blocks on 1.',
        'Truth table: XIC passes on 1, XIO passes on 0. On the same bit they always disagree.',
        'Read XIO as <b>NOT</b>: “IF NOT RUN_SW, THEN STOPPED_LAMP.”',
        'NC + XIO is a [[double negative|double-negative]]: TRUE only while pressed. Pick the contact from the bit you want, not the device type.',
        'Stops still use NC + XIC (Lesson 1). XIO is for “NOT” jobs like status lamps and alarms.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>NO / NC</td><td>Normally Open / Normally Closed</td></tr><tr><td>XIC</td><td>Examine If Closed (examine on)</td></tr>' +
        '<tr><td>XIO</td><td>Examine If Open (examine off)</td></tr><tr><td>LS</td><td>Limit Switch</td></tr><tr><td>SW</td><td>Switch</td></tr>' +
        '<tr><td>MTR</td><td>Motor</td></tr><tr><td>EYE</td><td>Photo-eye sensor</td></tr><tr><td>LED</td><td>Light-Emitting Diode</td></tr></table>' +
        '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>',
      terms: ['nc', 'no', 'xio', 'xic', 'truth-table', 'not-logic', 'double-negative', 'limit-switch'] }
  ],

  quiz: {
    questions: [
      { type: 'mcq', prompt: 'Nobody is touching a <b>normally closed (NC)</b> pushbutton. What is its input bit?', answer: '1 — its contacts are closed, so current flows',
        wrong: ['0 — nothing is pressed, so nothing is on', '0 until the PLC is switched to RUN', 'It changes back and forth every scan'],
        explain: '“Normally” means at rest. An [[NC]] device is closed at rest, so current flows into the input and the bit is 1. Pressing it opens the contacts and the bit becomes 0.' },
      { type: 'symbol', symbol: 'XIO', answer: 'XIO — Examine If Open (passes power when its bit is 0)',
        wrong: ['XIC — Examine If Closed (passes power when its bit is 1)', 'OTE — Output Energize (a coil)', 'A broken contact that never passes power'],
        explain: 'The slash ‑|/|‑ marks [[XIO]]. It passes power when its bit is 0. Without the slash ‑| |‑ it is XIC, which passes on 1.' },
      { type: 'run', prompt: 'Rung: <code>XIO RUN_SW</code> → <code>OTE STOPPED_LAMP</code>. The RUN switch is off, so <code>RUN_SW</code> = 0. Will the stopped lamp turn on?',
        rungs: [{ logic: ['XIO:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }], bits: { RUN_SW: 0 }, target: 'STOPPED_LAMP', show: ['RUN_SW'],
        explainYes: 'RUN_SW is 0, and XIO passes power when its bit is 0. So the coil energizes and the stopped lamp is on.', explainNo: 'Look again: XIO passes when its bit is 0. RUN_SW is 0.' },
      { type: 'run', prompt: 'Rung: <code>XIC STOP_PB</code> → <code>OTE RUN_LAMP</code>. STOP is an <b>NC</b> button and someone is <b>pressing</b> it, so <code>STOP_PB</code> = 0. Will the run lamp turn on?',
        rungs: [{ logic: ['XIC:STOP_PB'], outputs: ['OTE:RUN_LAMP'] }], bits: { STOP_PB: 0 }, target: 'RUN_LAMP', show: ['STOP_PB'],
        explainYes: 'Look again: pressing an NC button opens it, so the bit is 0, and XIC needs a 1.', explainNo: 'Pressing an NC button opens its contacts, so STOP_PB = 0. XIC needs a 1, so it blocks and the lamp is off.' },
      { type: 'mcq', prompt: 'Which pair makes a lamp light <b>only while the button is pressed</b>?',
        answer: 'A NO button with XIC — or an NC button with XIO',
        wrong: ['A NO button with XIO — or an NC button with XIC', 'Only a NO button with XIO', 'Any button works with any contact; the result is the same'],
        explain: 'NO + XIC: pressed → bit 1 → XIC passes. NC + XIO: pressed → bit 0 → XIO passes. The second one is the [[double negative|double-negative]]: two opposites cancel out.' },
      { type: 'mcq', prompt: 'Fill the gap in the truth table: <b>XIO</b> contact, bit = <b>1</b> → ?',
        answer: 'Blocks power (FALSE)',
        wrong: ['Passes power (TRUE)', 'Turns the bit back to 0', 'Passes power only on the first scan'],
        explain: 'In the [[truth table|truth-table]], XIO passes on 0 and blocks on 1. XIC is the opposite. A contact never changes the bit; it only looks.' },
      { type: 'mcq', prompt: 'You want a lamp that is ON whenever the conveyor is <b>NOT</b> running. <code>RUN_SW</code> is 1 while it runs. Which contact do you put on <code>RUN_SW</code>?',
        answer: 'XIO — it passes when RUN_SW is 0 (not running)',
        wrong: ['XIC — it passes when RUN_SW is 1', 'No contact — an empty rung does the same job', 'A second coil called RUN_SW'],
        explain: '“NOT running” means you want to act on bit 0. That is [[NOT logic|not-logic]], and XIO is the NOT contact. An empty rung would keep the lamp on all the time.' },
      { type: 'mcq', prompt: 'A teammate says: “XIO means the device is wired NC.” Is that right?',
        answer: 'No — XIO is about the bit in the program; NO / NC is about the wiring',
        wrong: ['Yes — every NC device must use XIO', 'Yes — XIO and NC are two names for the same thing', 'No — XIO only works with NO buttons'],
        explain: 'The wiring decides the bit at rest (NO = 0, NC = 1). The contact decides which bit value passes (XIC = 1, XIO = 0). You can pair any device with either contact. Pick the contact from the bit you want to act on.' }
    ]
  },

  build: {
    title: 'Build the “machine stopped” lamp',
    intro: '<p class="lesson-intro"><b>Lesson 2 build:</b> place an <b>XIO</b> contact (the one with the slash), tag it <code>RUN_SW</code>; place an <b>OTE</b> coil in the output slot, tag it <code>STOPPED_LAMP</code>. Press <b>▶ RUN</b>, flip the RUN switch to test, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l2-stopped-lamp', title: 'Lesson 2 · Build: machine-stopped lamp', tab: 'L2 · Stopped lamp',
      palette: ['XIC', 'XIO', 'OTE'],
      io: {
        inputs: [{ tag: 'RUN_SW', label: 'RUN', device: 'switch', wiring: 'NO', key: 'r', desc: 'selector switch, NO · 1 when ON' }],
        outputs: [{ tag: 'STOPPED_LAMP', label: 'Stopped', show: 'lamp', color: 'red', desc: 'red “machine stopped” pilot light' }]
      },
      brief: '<p class="goal"><b>Goal:</b> build one rung so the red <b>stopped lamp is ON whenever the RUN switch is OFF</b>, and off while RUN is on.</p>' +
        '<table class="iotable"><thead><tr><th>Tag</th><th>Device</th><th>Bit is 1 when…</th></tr></thead><tbody>' +
        '<tr><td><code>RUN_SW</code></td><td>Selector switch, <b>NO</b> (input)</td><td>the switch is <b>ON</b> (machine running)</td></tr>' +
        '<tr><td><code>STOPPED_LAMP</code></td><td>Red pilot light (output)</td><td>the rung energizes the coil</td></tr></tbody></table>' +
        '<p class="why-nc"><b>How:</b> you want the lamp when RUN_SW is <b>NOT</b> on, so use <b>XIO</b>. Pick XIO in the palette, click the <b>+</b> on the rung and choose <code>RUN_SW</code>. Pick <b>OTE</b>, click the output slot and choose <code>STOPPED_LAMP</code>. Stuck? “Show solution” is always there.</p>',
      checks: [
        { id: 'idle', title: 'Lamp is ON when the machine is not running', steps: [{ label: 'RUN switch off', set: {}, expect: { STOPPED_LAMP: true } }] },
        { id: 'run', title: 'Switching RUN on turns the lamp OFF', steps: [{ label: 'Turn RUN on', set: { RUN_SW: true }, expect: { STOPPED_LAMP: false } }] },
        { id: 'back', title: 'Switching RUN off turns it back ON', steps: [
          { label: 'Turn RUN on', set: { RUN_SW: true }, expect: { STOPPED_LAMP: false }, setup: true },
          { label: 'Turn RUN off', set: { RUN_SW: false }, expect: { STOPPED_LAMP: true } }] }
      ],
      hints: {
        idle: (a) => !a.coils.some((c) => c.tag === 'STOPPED_LAMP') ? 'Nothing turns the lamp on yet. Put an <b>OTE</b> in the output slot at the right end of the rung and tag it <code>STOPPED_LAMP</code>.'
          : a.contacts.some((c) => c.tag === 'RUN_SW' && c.type === 'XIC') ? 'The lamp is OFF at rest because your contact is an <b>XIC</b>. XIC passes on 1, but RUN_SW is 0 while the machine is off. Click the contact to flip it to <b>XIO</b> (the one with the slash).'
          : a.unassigned ? 'One of your parts has no tag yet (it shows “— tag —”). Pick a tag from its dropdown.'
          : 'The lamp should be ON with RUN off. Check the contact is an <b>XIO</b> on <code>RUN_SW</code> and the coil is <code>STOPPED_LAMP</code>.',
        run: (a) => a.emptyLogicRungs ? 'The lamp stays ON when RUN is on because the rung has <b>no condition</b>. Add an <b>XIO</b> tagged <code>RUN_SW</code> before the coil.'
          : !a.contacts.some((c) => c.tag === 'RUN_SW') ? 'Your rung doesn\u2019t look at the RUN switch. Add an <b>XIO</b> contact and pick <code>RUN_SW</code> in its tag box.'
          : 'Switching RUN on (bit 1) should block the power. That is what XIO does with a 1. Check the contact is XIO, not XIC.',
        back: 'The lamp should come back on when RUN is switched off. An OTE follows the rung, so check nothing else is keeping it off.'
      },
      solution: [{ logic: ['XIO:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],
      broken: [{ logic: ['XIC:RUN_SW'], outputs: ['OTE:STOPPED_LAMP'] }],
      solTitle: 'Solution: the “machine stopped” lamp',
      solHTML: '<ul class="why-list"><li><b>XIO RUN_SW</b> — passes power while the RUN switch is OFF (bit = 0). Read it as “IF NOT RUN_SW”.</li><li><b>OTE STOPPED_LAMP</b> — lights the red lamp while power reaches it.</li></ul>',
      solNote: 'Shown with RUN off: the XIO passes power, so the stopped lamp is on.',
      solPhys: { RUN_SW: false },
      okTail: 'your “machine stopped” lamp works!',
      next: 'Lesson complete. Next up: <b>Lesson 3 — AND logic: contacts in series</b>.'
    }
  }
};
