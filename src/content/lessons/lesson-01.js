/* Lesson 1 — What is a PLC? Your first rung.
   Format reference: curriculum/LESSON_FORMAT.md. A lesson file is plain data: `export default { n, id, title, slides, quiz, build }`. Text may use <b>, <i>, <code> and [[glossary links]]. */
export default {
  n: 1,
  id: 'lesson-01',
  title: 'What is a PLC? Your first rung',
  subtitle: 'Inputs, outputs, the scan, rails and rungs — then one button lights one lamp.',
  minutes: 18,
  objectives: [
    'Say what a PLC is and what inputs and outputs are',
    'Explain the scan: read inputs, solve the rungs, write outputs',
    'Name the parts of a ladder: power rails, rungs, contacts and coils',
    'Use XIC (Examine If Closed) and OTE (Output Energize) to make one button light one lamp',
    'Tell a normally open (NO) button from a normally closed (NC) one',
    'Explain why a STOP button is wired NC and programmed with XIC (fail-safe)'
  ],
  terms: ['plc', 'io', 'input', 'output', 'field-device', 'cpu', 'hmi', 'program', 'ladder-logic', 'bit', 'tag', 'true-false', 'scan', 'scan-time', 'ms',
    'power-rail', 'rung', 'rung-condition', 'power-flow', 'instruction', 'contact', 'coil', 'xic', 'ote', 'xio', 'pb', 'momentary', 'maintained', 'no', 'nc',
    'normally', 'lamp', 'motor', 'sensor', 'energized', 'run-mode', 'image-table', 'discrete', 'simulator',
    'fail-safe', 'wire-break', 'e-stop', 'safety-relay',
    'inductive-load', 'flyback-diode', 'snubber', 'mov', 'decoupling-capacitor', 'contact-bounce'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Welcome! Here’s where you’re headed',
      lead: 'By the end of this lesson you will build this: <b>press a button, a lamp lights</b>. That is one [[rung]] of [[ladder logic|ladder-logic]]. Go ahead — hold START and watch.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' }],
        challenge: { text: 'Hold START to light the lamp.', expect: { LAMP: true }, doneText: 'You just ran a PLC program. Now let’s learn what each piece means.' } },
      keyPoints: ['No experience needed — we start from zero.', 'Tap any <u>underlined word</u> for a plain-English definition.',
        'Move with the <b>‹ Back / Next ›</b> buttons, the ← → arrow keys, or swipe on a phone.', 'Every slide has something to press. Poke at it!'],
      terms: ['ladder-logic', 'rung'] },

    { id: 'plc', short: 'PLC',
      title: 'What is a PLC?',
      abbr: [['PLC', 'Programmable Logic Controller'], ['CPU', 'Central Processing Unit']],
      lead: 'A [[PLC]] is a small, tough computer that lives in a control cabinet and runs one machine. It does one job, forever: look at its [[inputs|input]], follow your [[program]], and switch its [[outputs|output]].',
      widget: { type: 'io', input: { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }, output: { tag: 'LAMP', label: 'Lamp', show: 'lamp' },
        tryIt: ['Hold START. Follow the signal: button → input card → CPU → output card → lamp.', 'Let go and watch it all switch off again.'] },
      usedFor: 'Running conveyors, pumps, packaging machines, car washes, mixers — almost any machine with buttons, sensors and motors.',
      analogy: 'A PLC is like a very fast, very obedient cook with a recipe card. It checks the ingredients (inputs), follows the steps (your program), and serves the dish (outputs). Then it starts over — many times a second.',
      dos: ['Think of the PLC as the brain: it decides, but it needs inputs to “see” and outputs to “act”.', 'Remember the three parts: input card, [[CPU]], output card.'],
      donts: ['Don’t expect the PLC to “know” anything you didn’t program. It only does what the rungs say.'],
      terms: ['plc', 'cpu', 'program', 'field-device'] },

    { id: 'inputs', short: 'Inputs',
      title: 'Inputs: what the PLC senses',
      abbr: [['I/O', 'Inputs / Outputs'], ['PB', 'PushButton']],
      lead: 'An [[input]] tells the PLC what is happening: a [[pushbutton|pb]], a switch, a [[sensor]]. The PLC stores each input as a [[bit]]: <b>1</b> (ON) or <b>0</b> (OFF). Each bit has a name, called a [[tag]], like <code>START_PB</code>.',
      widget: { type: 'device', devices: [
        { kind: 'pb', wiring: 'NO', label: 'START', tag: 'START_PB', title: 'Pushbutton · momentary', note: 'Springs back when you let go.' },
        { kind: 'switch', wiring: 'NO', label: 'AUTO', tag: 'AUTO_SW', title: 'Selector switch · maintained', note: 'Stays where you put it.' }],
        tryIt: ['Hold START, then let go. The bit is 1 only while you hold it.', 'Flip AUTO on. Its bit stays 1 until you flip it back.'] },
      usedFor: 'Every decision starts with an input. No inputs = the PLC is blind.',
      analogy: 'Inputs are the PLC’s senses — its eyes and fingertips.',
      dos: ['Give every input a clear tag name that says what it is: <code>START_PB</code>, <code>TANK_FULL</code>.',
        'Know if a device is [[momentary]] (springs back) or [[maintained]] (stays put).'],
      donts: ['Don’t mix up the device and the bit. The button is hardware on the machine; the bit is the PLC’s 1 or 0 for it.'],
      note: '<b>I/O</b> (say “eye-oh”) is short for all the inputs and outputs together.',
      terms: ['input', 'io', 'pb', 'bit', 'tag', 'momentary', 'maintained', 'sensor'] },

    { id: 'outputs', short: 'Outputs',
      title: 'Outputs: what the PLC controls',
      abbr: [['HMI', 'Human-Machine Interface']],
      lead: 'An [[output]] is something the PLC switches on or off: a [[pilot light|lamp]], a horn, a [[motor]]. To turn an output on, the program sets its bit to <b>1</b>. That is called [[energizing|energized]] it.',
      widget: { type: 'device', devices: [
        { kind: 'lamp', tag: 'LAMP', label: 'Lamp', title: 'Pilot light', color: 'green' },
        { kind: 'motor', tag: 'MOTOR', label: 'Motor', title: 'Conveyor motor' }],
        caption: 'Normally your program sets output bits. Here, <b>you</b> flip them by hand to see what they drive.' },
      usedFor: 'Making the machine do something: light a lamp, sound a horn, run a motor, open a valve.',
      analogy: 'Outputs are the PLC’s hands and voice.',
      dos: ['Remember: the program decides the outputs. Nobody “presses” an output.',
        'Operators often see outputs on an [[HMI]] screen — a touchscreen that talks to the PLC.'],
      donts: ['Don’t wire a big motor straight to a PLC output. The output is small; it switches a [[contactor]] that switches the motor.'],
      fieldNote: {
        title: 'Field note: protecting I/O and power pins',
        html: '<p>Real wires are not perfect. Three common problems, and the usual fix for each:</p><ul>' +
          '<li><b>Coils on outputs.</b> Relay coils, solenoids and contactor coils are [[inductive loads|inductive-load]]. When one switches off it kicks back a voltage spike that can damage the output or burn the contacts. Put a [[flyback diode|flyback-diode]] across a DC coil, or an [[RC snubber|snubber]] or a [[MOV]] across an AC coil.</li>' +
          '<li><b>Noisy or bouncy inputs.</b> A limit switch that chatters, or a long wire next to a motor cable, can make one press look like five. A small capacitor or the input filter time on the card calms it ([[contact bounce|contact-bounce]]).</li>' +
          '<li><b>Wobbly supply.</b> A [[decoupling capacitor|decoupling-capacitor]] near a power pin steadies the voltage when a load switches.</li></ul>' +
          '<p><b>Don’t</b> add parts by guesswork: a diode wired backwards shorts the supply. Check the device’s datasheet and your site’s standard.</p>',
        link: { href: 'https://snydergj.github.io/automation-lab/', text: 'Automation Lab, lesson 0.4: Protecting I/O (capacitors, RC snubbers, flyback diodes and MOVs) — full detail there' }
      },
      terms: ['output', 'energized', 'lamp', 'motor', 'hmi', 'inductive-load', 'flyback-diode', 'snubber', 'mov', 'decoupling-capacitor', 'contact-bounce'] },

    { id: 'scan', short: 'Scan',
      title: 'The scan: read → solve → write',
      abbr: [['ms', 'millisecond (1/1000 of a second)']],
      lead: 'A PLC never stops. It runs a loop called the [[scan]]: <b>1)</b> READ all inputs into memory, <b>2)</b> SOLVE the rungs, <b>3)</b> WRITE the results to the outputs. Then it starts again. A real scan takes a few [[ms]].',
      widget: { type: 'scan', input: { tag: 'START_PB', label: 'START' }, output: { tag: 'LAMP', label: 'Lamp' },
        tryIt: ['Hold START and watch: input memory only changes at step 1 (READ).', 'The real lamp only changes at step 3 (WRITE).', 'Press ⏩ Real speed — now it feels instant.'] },
      usedFor: 'Knowing the scan helps you predict what the PLC will do, and why an output changes a tiny moment after an input.',
      analogy: 'Like a guard doing rounds: check every door (read), think it over (solve), radio the results (write). Then do the next round.',
      dos: ['Read rungs the way the PLC does: top to bottom, left to right.'],
      donts: ['Don’t expect a real output to change halfway through a scan. Real outputs update at the WRITE step.'],
      terms: ['scan', 'scan-time', 'ms', 'image-table'] },

    { id: 'rails', short: 'Power rails', symbol: 'RAILS',
      title: 'Power rails: the sides of the ladder',
      lead: 'Every ladder program sits between two vertical lines called [[power rails|power-rail]]. Think of the <b>left rail as “power”</b> and the <b>right rail as “return”</b>. Power tries to flow from left to right.',
      widget: { type: 'ladder', runSwitch: true, startRunning: false, rungs: [{ logic: [], outputs: [] }], showBits: false,
        caption: 'An empty program. Flip the PLC to <b>RUN</b>: the left rail “gets power” and glows green.',
        challenge: { text: 'Switch the PLC to RUN.', running: true, doneText: 'In RUN, the PLC is scanning. In STOP, nothing runs and outputs are off.' } },
      usedFor: 'They frame every rung. Everything you program sits between them.',
      analogy: 'The two long sides of a real ladder. The rungs go across between them.',
      dos: ['Picture power entering at the left rail and trying to reach the right.'],
      donts: ['Don’t look for real wires. In a PLC the rails are a drawing of the idea, not copper.'],
      terms: ['power-rail', 'run-mode', 'power-flow'] },

    { id: 'rung', short: 'Rung', symbol: 'RUNG',
      title: 'A rung: one rule, read like a sentence',
      lead: 'A [[rung]] is one line between the rails. The <b>left side holds the conditions</b> (the “IF”). The <b>right end holds the action</b> (the “THEN”). If power gets all the way across, the rung is [[TRUE|true-false]].',
      widget: { type: 'ladder', runSwitch: true, startRunning: false, rungs: [{ logic: [], outputs: ['OTE:LAMP'] }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }], showBits: ['LAMP'],
        caption: 'This rung has an action (turn on LAMP) but <b>no conditions yet</b>. Switch to RUN: nothing blocks the power, so the lamp is always on.',
        challenge: { text: 'Switch to RUN and light the lamp.', expect: { LAMP: true }, running: true, doneText: 'A rung with nothing in the way is always TRUE. Next we add a condition.' } },
      usedFor: 'Each rung is one rule of the machine: IF the start button is pressed, THEN run the motor.',
      analogy: 'A sentence: “IF it is raining, THEN take an umbrella.” Conditions first, action last.',
      dos: ['Read each rung out loud: “IF … THEN …”.', 'While learning, keep one output per rung.'],
      donts: ['Don’t leave a rung with no conditions on a real machine — its output would be on all the time.'],
      terms: ['rung', 'rung-condition', 'true-false', 'instruction'] },

    { id: 'xic', short: 'XIC contact', symbol: 'XIC',
      title: 'XIC: the “is it ON?” contact',
      abbr: [['XIC', 'Examine If Closed']],
      lead: 'Your first condition is the [[XIC]] [[contact]], drawn ‑| |‑. It looks at one bit. <b>Bit = 1 → power passes.</b> <b>Bit = 0 → power is blocked.</b>',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:START_PB'], outputs: [] }],
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }], showBits: ['START_PB'],
        caption: 'No output yet — just a contact. Watch the green power stop at the contact, then pass while you hold START.',
        challenge: { text: 'Get power past the contact.', expect: { START_PB: true }, doneText: 'START_PB = 1, so the XIC is “closed” and power passes.' } },
      usedFor: 'Asking “is this ON?” — Is START pressed? Is the sensor seeing a box? Is the door switch made?',
      analogy: 'A gate that opens only while its bit says 1 — like a door that opens while you hold your badge on the reader.',
      dos: ['Say it in plain words: Examine If Closed = “is this bit 1?”', 'Pair XIC with a NO start button: it passes only while the button is held.'],
      donts: ['Don’t think XIC changes the bit. It only looks — it never turns anything on or off.'],
      note: 'Some brands call this a <b>normally open contact</b> (IEC 61131-3), or “examine on”.',
      terms: ['xic', 'contact', 'power-flow'] },

    { id: 'ote', short: 'OTE coil', symbol: 'OTE',
      title: 'OTE: the output coil',
      abbr: [['OTE', 'Output Energize']],
      lead: 'At the right end of a rung sits the action: the [[OTE]] [[coil]], drawn ‑( )‑. <b>Power reaches it → its bit becomes 1.</b> <b>No power → its bit is 0.</b> It simply follows the rung.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:RUNG_OK'], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'RUNG_OK', label: 'RUNG', device: 'switch', wiring: 'NO' }], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }], showBits: ['LAMP'],
        caption: 'Use the switch to make the rung TRUE or FALSE. Watch the coil turn green and the lamp follow it.',
        challenge: { text: 'Make the rung TRUE so the coil energizes.', expect: { LAMP: true }, doneText: 'Power reached the OTE, so LAMP = 1. Flip it back: it drops to 0 right away.' } },
      usedFor: 'Turning an output (or a memory bit) on while the rung’s conditions are true.',
      analogy: 'A light bulb at the end of a wire: power arrives, it glows; power goes, it’s dark. No memory.',
      dos: ['Put the OTE at the far right end of the rung.', 'Use one OTE per tag. Two coils for the same tag fight each other (more in Lesson 8).'],
      donts: ['Don’t expect an OTE to remember. When the rung goes FALSE, the output goes OFF.'],
      note: 'Some brands call this a <b>coil</b> (IEC 61131-3).',
      terms: ['ote', 'coil', 'energized', 'rung-condition'] },

    { id: 'first-rung', short: 'First rung',
      title: 'Put it together: your first rung',
      lead: 'Now combine them: <code>XIC START_PB</code> → <code>OTE LAMP</code>. Read it as a sentence: <b>IF START_PB is 1, THEN turn LAMP on.</b>',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' }], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Hold START: power flows through the contact to the coil, and the lamp lights.', 'Let go: the bit drops to 0, the contact blocks, and the lamp goes out.'],
        challenge: { text: 'Light the lamp.', expect: { LAMP: true }, doneText: 'That’s it — the whole idea of ladder logic in one rung.' } },
      usedFor: 'This exact rung is everywhere: a “press to test” lamp, a jog button, a horn button.',
      analogy: 'A doorbell: press the button, the bell rings; let go, it stops.',
      dos: ['When an output is on, trace the green from left to right to see why.'],
      donts: ['Don’t expect the lamp to stay on after you let go. Making it stay on is called a [[seal-in]] — that’s Lesson 5.'],
      terms: ['xic', 'ote', 'rung', 'power-flow'] },

    { id: 'no-nc', short: 'NO vs NC',
      title: 'NO and NC buttons',
      abbr: [['NO', 'Normally Open'], ['NC', 'Normally Closed']],
      lead: '[[“Normally”|normally]] means <b>at rest — nobody touching it</b>. A [[NO]] button is open at rest (bit 0) and closes when pressed (bit 1). An [[NC]] button is the opposite: closed at rest (bit 1), open when pressed (bit 0).',
      widget: { type: 'device', devices: [
        { kind: 'pb', wiring: 'NO', label: 'START', tag: 'START_PB', color: 'green' },
        { kind: 'pb', wiring: 'NC', label: 'STOP', tag: 'STOP_PB', color: 'red' }],
        tryIt: ['Press each button. Watch the contacts move and the input bit change.', 'Notice: the NC button reads <b>1</b> when nobody is touching it!'] },
      usedFor: 'START buttons are usually NO. STOP buttons are usually NC, for safety — the next slide shows why, and Lessons 2 and 6 go further.',
      analogy: 'NO is like a doorbell: nothing happens until you push. NC is like the switch in a fridge door: the circuit is on until the closing door pushes it open.',
      dos: ['Always ask “is this device NO or NC?” before writing its rung.'],
      donts: ['Don’t assume 1 means “pressed”. For an NC button, 1 means NOT pressed.'],
      terms: ['no', 'nc', 'normally'] },

    { id: 'flip', short: 'Flip it',
      title: 'Sneak peek: flip the contact',
      abbr: [['XIO', 'Examine If Open'], ['NO', 'Normally Open'], ['NC', 'Normally Closed']],
      lead: 'Tap a contact on either rung. It flips from XIC ‑| |‑ to [[XIO]] ‑|/|‑, the opposite check: <b>XIO passes power when its bit is 0</b>. Rung 1 has a [[NO]] START button (bit 0 at rest). Rung 2 has an [[NC]] guard-door switch: it is closed at rest, so its bit is already <b>1</b>.',
      widget: { type: 'ladder', flip: true,
        rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }, { logic: ['XIC:GUARD_SW'], outputs: ['OTE:READY_LAMP'] }],
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO' },
          { tag: 'GUARD_SW', label: 'Guard door', device: 'switch', wiring: 'NC', onText: 'OPEN', offText: 'CLOSED' }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }, { tag: 'READY_LAMP', label: 'Ready lamp', show: 'lamp' }],
        tryIt: ['Rung 2 (NC switch + XIC): the ready lamp is already <b>on</b> with the guard closed. Open the guard and it goes out.',
          'Now tap the rung 2 contact to make it XIO. Everything flips: the lamp is off at rest and comes on when the guard opens.',
          'Compare with rung 1 (NO button + XIC), which is off at rest. Same contact, opposite resting state.'],
        challenge: { text: 'Flip the rung 1 contact to XIO. The lamp comes on by itself! Now make it go OFF.', flipped: true, expect: { LAMP: false, START_PB: true },
          doneText: 'With XIO, pressing START (bit = 1) <i>blocks</i> the power. XIO means “NOT”.' } },
      usedFor: 'Doing something when a thing is NOT happening — like a “machine stopped” lamp. An NC switch such as a guard-door switch is read the opposite way round from a NO button: closed (bit 1) means “all OK”.',
      analogy: 'XIC: “IF the door is open, sound the chime.” XIO: “IF the door is NOT open, the light stays on.”',
      dos: ['Use XIO when you want “NOT”.', 'Check the device first: a [[NC]] switch reads 1 at rest, a [[NO]] button reads 0 at rest.'],
      donts: ['Don’t worry if this feels backwards. Lesson 2 is all about XIO and NC devices.'],
      note: 'Some brands call XIO a <b>normally closed contact</b> (IEC 61131-3).',
      terms: ['xio', 'xic', 'nc', 'no'] },


    { id: 'stop-wiring', short: 'STOP wiring',
      title: 'Why a STOP button uses XIC, not XIO',
      abbr: [['NC', 'Normally Closed'], ['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open'], ['E-stop', 'Emergency stop']],
      lead: 'The contact in the program matches the <b>bit you want to see</b>, not the label on the button: [[XIC]] = pass when the bit is 1, [[XIO]] = pass when the bit is 0. An [[NC]] STOP is closed at rest, so its bit is already 1 — that is why the rung uses XIC. Press both STOP buttons: they behave the same. Then cut a wire.',
      widget: { type: 'stopcmp',
        tryIt: ['Hold STOP on each side — both motors drop. Let go and they run again.',
          '✂ Cut the wire on the recommended side (left). The motor stops and will not start. That is [[fail-safe]].',
          'Repair it, then cut the wire on the right. The motor keeps running, and STOP does nothing. That is the hazard.',
          'Open “Show mismatch” to see NC wiring with an XIO contact: the motor can never start.'] },
      usedFor: 'Use [[NC]] field wiring + [[XIC]] in the program for STOP buttons, overload (OL) contacts, limit or guard “OK” signals, and anything where losing the signal must stop the machine — you get [[fail-safe]] behaviour and [[wire-break]] detection. [[NO]] wiring + [[XIO]] is acceptable only for non-safety, non-critical signals where a broken wire does not create a hazard, or when you cannot change existing field wiring (document it). Real [[E-stops|e-stop]] are hardwired [[safety relays|safety-relay]] (or a safety PLC), not just a normal input and a rung.',
      analogy: 'A fire-alarm loop is closed all the time: cut the wire and the alarm sounds (or the machine stops). A doorbell is the opposite: cut the wire and you can never ring it — and you might not notice until you need it.',
      dos: ['Match the contact to the bit you want: XIC when the safe/healthy state is bit = 1, XIO when it is bit = 0.',
        'Wire STOP, overloads and guard “OK” signals NC, and use XIC, so a broken wire stops the machine and you notice immediately.',
        'If you must keep existing NO wiring and an XIO contact, write it down so the next person is not surprised.'],
      donts: ['Don’t pick XIO just because the button is labelled STOP. XIO means “pass when the bit is 0”, not “this is a stop”.',
        'Don’t use NO + XIO for a stop or any signal where a broken wire would leave a hazard: the machine can keep running, and pressing STOP will do nothing.',
        'Don’t treat a regular PLC STOP input as a real [[E-stop|e-stop]]. Emergency stops go through certified safety hardware.'],
      note: 'This slide is a first look. Lesson 2 goes deeper on XIO; Lesson 6 covers overloads, auto-restart and E-stop hardware.',
      terms: ['xic', 'xio', 'nc', 'no', 'fail-safe', 'wire-break', 'e-stop', 'safety-relay'] },

    { id: 'recap', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: you know the basics',
      lead: 'Everything from this lesson in one place. Next: a short quiz (8 questions, you need 7), then you build the rung yourself in the simulator.',
      keyPoints: [
        'A [[PLC]] reads [[inputs|input]], runs your rungs, and sets [[outputs|output]] — over and over. That loop is the [[scan]].',
        'Every input and output is a [[bit]]: 1 = ON = TRUE, 0 = OFF = FALSE. Its name is a [[tag]].',
        'Ladder logic sits between two [[power rails|power-rail]]. Each [[rung]] is one IF … THEN rule.',
        '[[XIC]] ‑| |‑ passes power when its bit is 1. [[OTE]] ‑( )‑ turns its bit on while power reaches it.',
        '[[NO]] = open at rest (bit 0). [[NC]] = closed at rest (bit 1). [[XIO]] ‑|/|‑ is the “NOT” contact.',
        'A STOP is wired [[NC]] and programmed with [[XIC]] so a [[wire-break]] stops the machine ([[fail-safe]]). Don’t pick XIO just because the button says STOP.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>PLC</td><td>Programmable Logic Controller</td></tr><tr><td>I/O</td><td>Inputs / Outputs</td></tr><tr><td>CPU</td><td>Central Processing Unit</td></tr>' +
        '<tr><td>HMI</td><td>Human-Machine Interface</td></tr><tr><td>PB</td><td>PushButton</td></tr><tr><td>NO / NC</td><td>Normally Open / Normally Closed</td></tr>' +
        '<tr><td>XIC</td><td>Examine If Closed</td></tr><tr><td>XIO</td><td>Examine If Open</td></tr><tr><td>OTE</td><td>Output Energize</td></tr><tr><td>ms</td><td>millisecond</td></tr></table>' +
        '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>',
      terms: ['plc', 'io', 'scan', 'bit', 'tag', 'power-rail', 'rung', 'xic', 'ote', 'xio', 'no', 'nc', 'hmi', 'fail-safe'] }
  ],

  quiz: {
    questions: [
      { type: 'mcq', prompt: 'What does <b>PLC</b> stand for?', answer: 'Programmable Logic Controller',
        wrong: ['Power Line Circuit', 'Personal Logic Computer', 'Programmed Lamp Controller'],
        explain: 'A [[PLC]] is a Programmable Logic Controller: a tough little computer that reads inputs, runs your program and sets outputs.' },
      { type: 'symbol', symbol: 'XIC', answer: 'XIC — Examine If Closed (passes power when its bit is 1)',
        wrong: ['OTE — Output Energize (a coil)', 'XIO — Examine If Open (passes power when its bit is 0)', 'A power rail'],
        explain: 'Two plain bars ‑| |‑ = [[XIC]]. Add a slash ‑|/|‑ and it becomes XIO. Round brackets ‑( )‑ are a coil (OTE).' },
      { type: 'symbol', symbol: 'OTE', answer: 'OTE — Output Energize (a coil)',
        wrong: ['XIC — Examine If Closed (a contact)', 'XIO — Examine If Open (a contact)', 'A pushbutton'],
        explain: 'Round brackets ‑( )‑ = the [[OTE]] coil. It sits at the right end of the rung and turns its bit on while power reaches it.' },
      { type: 'run', prompt: 'Rung: <code>XIC START_PB</code> → <code>OTE LAMP</code>. Someone is holding START, so <code>START_PB</code> = 1. Will the lamp turn on?',
        rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }], bits: { START_PB: 1 }, target: 'LAMP', show: ['START_PB'],
        explainYes: 'START_PB is 1, so the XIC passes power, the OTE energizes, and LAMP = 1.', explainNo: 'Look again: XIC passes power when its bit is 1.' },
      { type: 'mcq', prompt: 'What does the PLC do, over and over, during its <b>scan</b>?', answer: 'Read the inputs → solve the rungs → write the outputs',
        wrong: ['Write the outputs → read the inputs → sleep', 'Solve the rungs once, when it powers up', 'Only runs a rung when a button is pressed'],
        explain: 'The [[scan]] is an endless loop: READ inputs, SOLVE rungs top to bottom and left to right, WRITE outputs. Then repeat — every few milliseconds.' },
      { type: 'mcq', prompt: 'Nobody is touching a <b>normally open (NO)</b> pushbutton. What is its input bit?', answer: '0 — its contacts are open at rest',
        wrong: ['1 — its contacts are closed at rest', '1, but only while the PLC is in STOP', 'It has no bit until it is pressed'],
        explain: '“Normally” = at rest. A [[NO]] button is open at rest, so no current flows and its bit is 0. Press it and the bit becomes 1. (An NC button is the opposite.)' },
      { type: 'mcq', prompt: 'Why is a STOP button usually wired <b>NC</b> (normally closed) and programmed with an <b>XIC</b> contact?',
        answer: 'If the wire breaks, the input bit goes to 0 and the machine stops (fail-safe)',
        wrong: ['Because XIC means “stop”', 'So the motor can never start until STOP is pressed', 'NC buttons only work with XIC, even on a START'],
        explain: 'An [[NC]] STOP is closed at rest, so its bit is 1 and [[XIC]] passes. Pressing STOP — or a [[wire-break]] — makes the bit 0, the XIC blocks, and the machine stops. That is [[fail-safe]]. The contact matches the bit you want to see (1 = healthy), not the label on the button.' },
      { type: 'mcq', prompt: 'A STOP is wired <b>NO</b> and the rung uses <b>XIO</b>. The wire to the button breaks. What happens?',
        answer: 'The machine keeps running, and pressing STOP does nothing — dangerous',
        wrong: ['The machine stops immediately (fail-safe)', 'The PLC shuts itself off', 'The bit becomes 1, so XIO stops the motor'],
        explain: 'A broken wire leaves the input at 0. [[XIO]] passes when the bit is 0, so the rung stays true. Pressing STOP cannot change a cut wire, so the button is dead. This pairing is only acceptable for non-critical signals, and must be documented. Use NC + XIC for stops.' }
    ]
  },

  build: {
    title: 'Wire START_PB to the LAMP',
    intro: '<p class="lesson-intro"><b>Lesson 1 build:</b> place an <b>XIC</b> contact, tag it <code>START_PB</code>; place an <b>OTE</b> coil in the output slot, tag it <code>LAMP</code>. Press <b>▶ RUN</b>, hold START to test, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l1-lamp', title: 'Lesson 1 · Build: one button, one lamp', tab: 'L1 · First rung',
      palette: ['XIC', 'XIO', 'OTE'],
      io: {
        inputs: [{ tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', key: 's', desc: 'NO pushbutton · 1 while held' }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green', desc: 'pilot light (output)' }]
      },
      brief: '<p class="goal"><b>Goal:</b> build one rung so that the <b>lamp is on while START is held</b> and off when it is released.</p>' +
        '<table class="iotable"><thead><tr><th>Tag</th><th>Device</th><th>Bit is 1 when…</th></tr></thead><tbody>' +
        '<tr><td><code>START_PB</code></td><td>Momentary pushbutton, <b>NO</b> (input)</td><td>the button is <b>held</b></td></tr>' +
        '<tr><td><code>LAMP</code></td><td>Green pilot light (output)</td><td>the rung energizes the coil</td></tr></tbody></table>' +
        '<p class="why-nc"><b>How:</b> pick <b>XIC</b> in the palette and click the <b>+</b> on the rung, then choose <code>START_PB</code> in its tag box. Pick <b>OTE</b> and click the output slot at the right, then choose <code>LAMP</code>. Stuck? “Show solution” is always there.</p>',
      checks: [
        { id: 'idle', title: 'Lamp is OFF when nothing is pressed', steps: [{ label: 'Nothing pressed', set: {}, expect: { LAMP: false } }] },
        { id: 'press', title: 'Holding START turns the lamp ON', steps: [{ label: 'Press and hold START', set: { START_PB: true }, expect: { LAMP: true } }] },
        { id: 'release', title: 'Letting go of START turns the lamp OFF', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { LAMP: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { LAMP: false } }] },
        { id: 'again', title: 'It works every time (press again)', steps: [
          { label: 'Press START', set: { START_PB: true }, expect: { LAMP: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { LAMP: false }, setup: true },
          { label: 'Press START again', set: { START_PB: true }, expect: { LAMP: true } }] }
      ],
      hints: {
        idle: (a) => a.contacts.some((c) => c.tag === 'START_PB' && c.type === 'XIO')
          ? 'The lamp is ON with nothing pressed because your contact is an <b>XIO</b> (it has a slash). XIO passes power when the bit is 0 — and START_PB is 0 at rest. Click the contact symbol to flip it to <b>XIC</b>.'
          : a.emptyLogicRungs ? 'The lamp is ON with nothing pressed because the rung has an output but <b>no condition</b> in front of it. Add an <b>XIC</b> tagged <code>START_PB</code> before the coil.'
          : 'The lamp is ON with nothing pressed. Run the PLC and look for where the green power gets through.',
        press: (a) => !a.coils.some((c) => c.tag === 'LAMP') ? 'Nothing turns the lamp on yet. Put an <b>OTE</b> in the output slot at the right end of the rung and tag it <code>LAMP</code>.'
          : !a.contacts.some((c) => c.tag === 'START_PB') ? 'Your rung doesn\u2019t look at the button. Add an <b>XIC</b> contact and pick <code>START_PB</code> in its tag box.'
          : a.unassigned ? 'One of your parts has no tag yet (it shows “— tag —”). Pick a tag from its dropdown.'
          : 'Holding START should light the lamp. Check the contact is an <b>XIC</b> on <code>START_PB</code> and the coil is <code>LAMP</code>.',
        release: 'The lamp should go out when START is released. An OTE follows the rung, so check nothing else is keeping power on.',
        again: 'The lamp should come back on when START is pressed again.'
      },
      solution: [{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }],
      broken: [{ logic: ['XIO:START_PB'], outputs: ['OTE:LAMP'] }],
      solTitle: 'Solution: one button, one lamp',
      solHTML: '<ul class="why-list"><li><b>XIC START_PB</b> — passes power only while START is held (bit = 1).</li><li><b>OTE LAMP</b> — turns the lamp on while power reaches it, and off the moment it doesn\u2019t.</li></ul>',
      solNote: 'Shown with START held: power flows through the contact to the coil.',
      okTail: 'your first rung works!',
      next: 'Lesson complete. Next up: <b>Lesson 2 — normally closed devices and the XIO contact</b>.'
    }
  }
};
