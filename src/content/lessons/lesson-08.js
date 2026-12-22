/* Lesson 8 — Internal bits, memory & the one-coil rule.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: export default { n, id, title, slides, quiz, build }.
   Builds on Lessons 5–7 (seal-in, STOP wins, OTL/OTU).
   Uses io.internal in dynamic I/O, stepOnly single-scan mode, and choice mini-quiz widget.
   Build = data scenario l8-run-request (START_PB/STOP_PB seal-in RUN_REQ; RUN_REQ drives MOTOR and GREEN_LAMP). */
const START = { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green' };
const STOP = { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', color: 'red' };
const BTN_A = { tag: 'BTN_A', label: 'BTN A', device: 'pb', wiring: 'NO', color: 'green' };
const BTN_B = { tag: 'BTN_B', label: 'BTN B', device: 'pb', wiring: 'NO', color: 'green' };
const GO_SW = { tag: 'GO_SW', label: 'GO', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' };
const SET = { tag: 'SET_PB', label: 'SET', device: 'pb', wiring: 'NO', color: 'green' };
const RESET = { tag: 'RESET_PB', label: 'RESET', device: 'pb', wiring: 'NO' };
const MOTOR = { tag: 'MOTOR', label: 'Motor', show: 'motor' };
const GREEN_LAMP = { tag: 'GREEN_LAMP', label: 'Green lamp', show: 'lamp', color: 'green' };
const LAMP = { tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' };
const ALARM_LAMP = { tag: 'ALARM_LAMP', label: 'Alarm lamp', show: 'lamp', color: 'red' };

const RUN_REQ_PROG = [
  { logic: ['XIC:STOP_PB', { or: [['XIC:START_PB'], ['XIC:RUN_REQ']] }], outputs: ['OTE:RUN_REQ'] },
  { logic: ['XIC:RUN_REQ'], outputs: ['OTE:MOTOR'] },
  { logic: ['XIC:RUN_REQ'], outputs: ['OTE:GREEN_LAMP'] }
];
const DOUBLE_COIL = [
  { logic: ['XIC:BTN_A'], outputs: ['OTE:LAMP'] },
  { logic: ['XIC:BTN_B'], outputs: ['OTE:LAMP'] }
];
const OR_FIX = [
  { logic: [{ or: [['XIC:BTN_A'], ['XIC:BTN_B']] }], outputs: ['OTE:LAMP'] }
];
const OTL_PAIR = [
  { logic: ['XIC:SET_PB'], outputs: ['OTL:ALARM_LAMP'] },
  { logic: ['XIC:RESET_PB'], outputs: ['OTU:ALARM_LAMP'] }
];
const ORDER_GOOD = [
  { logic: ['XIC:GO_SW'], outputs: ['OTE:RUN_REQ'] },
  { logic: ['XIC:RUN_REQ'], outputs: ['OTE:LAMP'] }
];
const ORDER_LAG = [
  { logic: ['XIC:RUN_REQ'], outputs: ['OTE:LAMP'] },
  { logic: ['XIC:GO_SW'], outputs: ['OTE:RUN_REQ'] }
];
const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

export default {
  n: 8,
  id: 'lesson-08',
  title: 'Internal bits, memory & the one-coil rule',
  subtitle: 'Bits with no wires, notes-to-self like RUN_REQ, the double-coil bug, and top-down scan order.',
  minutes: 25,
  objectives: [
    'Use internal (memory) bits to store a decision with no field wire',
    'Write clear, consistent tag names using UPPER_SNAKE_CASE and suffixes',
    'Spot and fix a double-coil bug using the one-coil rule',
    'Explain why an OTL / OTU pair is allowed on the same tag',
    'Read rungs top to bottom and spot a one-scan delay',
    'Build a 3-rung program where RUN_REQ drives both MOTOR and GREEN_LAMP'
  ],
  terms: ['internal-bit', 'double-coil', 'one-coil-rule', 'scan-order', 'tag-naming', 'lint', 'tag', 'scan', 'ote', 'seal-in'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Today: one note-to-self drives two outputs',
      lead: 'Press START once. A memory bit called <code>RUN_REQ</code> latches on. That one bit turns on both the motor and the green lamp. Press STOP and all three turn off. Try it.',
      widget: { type: 'ladder', rungs: RUN_REQ_PROG, inputs: [START, STOP], outputs: [MOTOR, GREEN_LAMP],
        showBits: ['START_PB', 'STOP_PB', 'RUN_REQ', 'MOTOR', 'GREEN_LAMP'],
        tryIt: ['Hold START, then let go. RUN_REQ stays 1.', 'Both MOTOR and GREEN_LAMP stay ON.', 'Hold STOP. All three drop to 0.'],
        challenge: { text: 'Start the motor and lamp with START, then let go so RUN_REQ holds them on.', expect: { START_PB: false, RUN_REQ: true, MOTOR: true, GREEN_LAMP: true }, doneText: 'Nice! One internal bit holds the decision for both outputs.' } },
      keyPoints: [
        'An [[internal bit|internal-bit]] lives only inside the [[PLC|plc]] — no wire goes to it.',
        'Good [[tag naming|tag-naming]] makes rungs read like plain English.',
        'The [[one-coil rule|one-coil-rule]] prevents the sneaky [[double coil|double-coil]] bug.',
        '[[Scan order|scan-order]] matters because the PLC reads rungs top to bottom.'
      ],
      terms: ['internal-bit', 'double-coil', 'scan-order'] },

    { id: 'what-is-internal', type: 'concept', short: 'Memory bit',
      title: 'What is an internal bit?',
      abbr: [['PLC', 'Programmable Logic Controller'], ['I/O', 'Inputs / Outputs'], ['OTE', 'Output Energize']],
      lead: 'An [[internal bit|internal-bit]] is a 1 or 0 stored only inside PLC memory. No wire leaves the cabinet. No screw terminal connects to it. You can still turn it on with a coil and read it with a contact.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:START_PB'], outputs: ['OTE:RUN_REQ'] }],
        inputs: [START], outputs: [], showBits: ['START_PB', 'RUN_REQ'],
        tryIt: ['Hold START. The RUN_REQ coil turns green and the bit reads 1.', 'Notice there is no lamp or motor box below — no wire is needed.'],
        challenge: { text: 'Turn the internal bit RUN_REQ on.', expect: { RUN_REQ: true }, doneText: 'Yes! You just energized a memory bit with no real output wired to it.' } },
      usedFor: 'Storing a decision, a mode (AUTO or MANUAL), a step number, or a “ready” flag.',
      analogy: 'A sticky note on your desk that says “we are running”. It does not move the motor by itself. You look at it before doing the next job.',
      dos: ['Use an internal bit when one decision feeds several rungs.', 'Give it a clear name like <code>RUN_REQ</code>, <code>AUTO_MODE</code> or <code>CYCLE_DONE</code>.'],
      donts: ['Don’t waste a spare real output terminal just to store a memory flag.', 'Don’t expect an internal bit to light a real lamp until a rung drives a real output.'],
      terms: ['internal-bit', 'ote', 'tag'] },

    { id: 'note-to-self', type: 'concept', short: 'RUN_REQ',
      title: 'Save the decision once, reuse it anywhere',
      abbr: [['PB', 'Pushbutton'], ['NC', 'Normally Closed'], ['NO', 'Normally Open']],
      lead: 'Without a memory bit, you might copy the whole Start/Stop network onto every output rung. Instead, rung 1 calculates <code>RUN_REQ</code> once. Rungs 2 and 3 just read <code>RUN_REQ</code> to drive the motor and lamp.',
      widget: { type: 'ladder', rungs: RUN_REQ_PROG, inputs: [START, STOP], outputs: [MOTOR, GREEN_LAMP],
        showBits: ['START_PB', 'STOP_PB', 'RUN_REQ', 'MOTOR', 'GREEN_LAMP'],
        tryIt: ['Hold START to turn RUN_REQ, MOTOR and GREEN_LAMP on.', 'Now hold STOP. One contact drops RUN_REQ and stops both outputs.'],
        challenge: { text: 'Turn everything on, then stop both outputs with STOP.', expect: { STOP_PB: false, RUN_REQ: false, MOTOR: false, GREEN_LAMP: false }, doneText: 'Clean! One STOP press clears RUN_REQ, which turns off both outputs together.' } },
      usedFor: 'Keeping programs short, readable and easy to change later.',
      analogy: 'One main light switch controlling two ceiling fixtures. Change the switch rule once and both lights follow.',
      dos: ['Put the [[seal-in]] logic on the internal bit when multiple outputs must follow the same start/stop rule.', 'Keep each output rung simple: “if RUN_REQ, drive this output”.'],
      donts: ['Don’t copy the same long Start/Stop branch onto five different rungs. You will forget one when you edit it.'],
      terms: ['internal-bit', 'seal-in'] },

    { id: 'no-wires', type: 'concept', short: 'Real vs mem',
      title: 'Real I/O vs memory bits',
      abbr: [['I/O', 'Inputs / Outputs'], ['CPU', 'Central Processing Unit'], ['LED', 'Light-Emitting Diode']],
      lead: 'Real [[I/O|io]] bits connect to wires, screw terminals and card [[LEDs|led]]. Internal bits live strictly inside the [[CPU|cpu]]. In this trainer’s Live I/O panel, internal bits have a dashed row that says <b>no wire · inside PLC</b>.',
      widget: { type: 'device',
        devices: [
          { kind: 'pb', wiring: 'NO', label: 'START', tag: 'START_PB', title: 'Real input · wired to a card', note: 'Has a field wire, a screw terminal and an input LED.' },
          { kind: 'motor', tag: 'MOTOR', label: 'Motor', title: 'Real output · wired to a contactor', note: 'Drives a real field device. Memory bits like RUN_REQ have no card or wire.' }
        ],
        challenge: { text: 'Flip the MOTOR output bit on to simulate the PLC energizing a real output.', expect: { MOTOR: true }, doneText: 'Right — real outputs switch real hardware; memory bits only store 1 or 0 in RAM.' } },
      usedFor: 'Knowing which tags you can check with a meter in the panel and which ones only exist on screen.',
      analogy: 'Your phone contacts vs the people standing in the room. The memory bit is an entry in the phone; the motor is the real person.',
      dos: ['Check real inputs and outputs with a meter or card LED.', 'Watch internal bits on the PLC screen (or Live I/O panel here).'],
      donts: ['Don’t look in the cabinet for a wire labelled <code>RUN_REQ</code>. It does not exist.'],
      terms: ['internal-bit', 'io', 'cpu'] },

    { id: 'tag-naming', type: 'concept', short: 'Tag names',
      title: 'Good tag names make ladder easy to read',
      abbr: [['PB', 'Pushbutton'], ['SW', 'Switch'], ['LS', 'Limit Switch'], ['OL', 'Overload']],
      lead: 'Follow the [[tag naming|tag-naming]] rules: use <code>UPPER_SNAKE_CASE</code> (letters, digits, underscores), start with a letter, and stay at 24 characters or fewer. Name <b>what it does</b> — not the wire address or NO/NC state.',
      widget: { type: 'choice',
        items: [
          { prompt: '1. Green pushbutton that starts a conveyor:',
            options: [
              { label: 'CONV_START_PB', ok: true, why: 'Clear function plus the standard _PB suffix. Under 24 characters.' },
              { label: 'I:1/0', ok: false, why: 'That is a hardware address, not a tag name.' },
              { label: 'START_NO', ok: false, why: 'Avoid putting wiring state (NO/NC) in the tag name.' }
            ] },
          { prompt: '2. Red mushroom or stop pushbutton:',
            options: [
              { label: 'STOP', ok: false, why: 'Avoid bare STOP — add the device-type suffix.' },
              { label: 'STOP_PB', ok: true, why: 'Standard course tag name: clear function plus _PB.' },
              { label: 'button2', ok: false, why: 'Lowercase and vague — nobody knows what button 2 does.' }
            ] },
          { prompt: '3. Internal memory bit saying “a run was requested”:',
            options: [
              { label: 'M1', ok: false, why: 'Too vague. Use a meaningful name so the next tech understands it.' },
              { label: 'RUN_REQ', ok: true, why: 'Short, UPPER_SNAKE_CASE, and says exactly what the bit means.' },
              { label: 'RUN_REQ_LAMP', ok: false, why: 'Do not use _LAMP on a memory bit — it is not a real light.' }
            ] },
          { prompt: '4. Maintained selector switch for Auto mode:',
            options: [
              { label: 'AUTO_SW', ok: true, why: 'Clear function plus _SW for a maintained switch.' },
              { label: 'AUTO_PB', ok: false, why: '_PB is for momentary pushbuttons, not selector switches.' },
              { label: 'SW_AUTO_MODE_SELECTOR_ON', ok: false, why: '25 characters — too long (keep tags at 24 characters or fewer).' }
            ] }
        ],
        challenge: { text: 'Pick the best tag name for all four items.', doneText: 'All four right! Clear names save hours when troubleshooting.' } },
      usedFor: 'Helping you and the next technician read rungs quickly without guessing.',
      analogy: 'Labelling kitchen jars “SUGAR” and “SALT” instead of “JAR_1” and “WHITE_STUFF”.',
      dos: ['Use standard suffixes: <code>_PB</code>, <code>_SW</code>, <code>_LS</code>, <code>_LAMP</code>, <code>_MTR</code>, <code>_OL</code>, <code>_REQ</code>, <code>_RUN</code>, <code>_FLT</code>.', 'Keep tags in <code>UPPER_SNAKE_CASE</code> and ≤ 24 characters.'],
      donts: ['Don’t use bare <code>START</code>, <code>STOP</code> or <code>ESTOP</code>. Use <code>START_PB</code>, <code>STOP_PB</code>, <code>ESTOP_PB</code>.', 'Don’t put wire numbers, addresses or NO/NC inside the tag name.'],
      terms: ['tag-naming', 'tag'] },

    { id: 'double-coil-intro', type: 'concept', short: 'Double coil',
      title: 'The double-coil bug: why did rung 1 fail?',
      abbr: [['OTE', 'Output Energize'], ['BTN', 'Button']],
      lead: 'Both rungs below drive the same coil, <code>LAMP</code>. That is a [[double coil|double-coil]]. Hold <b>BTN A</b> alone. Rung 1 lights up green — <b>yet the lamp stays OFF!</b>',
      widget: { type: 'ladder', rungs: DOUBLE_COIL, inputs: [BTN_A, BTN_B], outputs: [LAMP],
        showBits: ['BTN_A', 'BTN_B', 'LAMP'],
        tryIt: ['Hold BTN A alone. Rung 1 turns green, yet LAMP stays 0!', 'Hold BTN B alone. Now LAMP turns on.', 'Hold both together. LAMP turns on.'],
        challenge: { text: 'Hold BTN A only and watch rung 1 glow while LAMP stays OFF.', expect: { BTN_A: true, BTN_B: false, LAMP: false }, doneText: 'You caught the bug! Rung 1 turned LAMP on, then rung 2 turned it right back off.' } },
      usedFor: 'Recognizing the single most common beginner ladder bug.',
      analogy: 'Two people arguing over one light switch. First person flips it ON. Second person walks past a split second later and flips it OFF. The second person always wins.',
      dos: ['Search for duplicate coil tags whenever an output stays off even though its rung looks green.'],
      donts: ['Don’t drive the same tag with two plain <code>OTE</code> coils on different rungs.'],
      terms: ['double-coil', 'ote'] },

    { id: 'why-last-wins', type: 'concept', short: 'Last wins',
      title: 'Watch one scan: why the last rung wins',
      abbr: [['OTE', 'Output Energize'], ['PLC', 'Programmable Logic Controller']],
      lead: 'In a [[scan]], the PLC solves rung 1, then rung 2. Turn <b>BTN A</b> on and tap <b>Run 1 scan</b>. Rung 1 sets <code>LAMP = 1</code>, then rung 2 sees <code>BTN_B = 0</code> and overwrites <code>LAMP = 0</code>.',
      widget: { type: 'ladder', stepOnly: true, rungs: DOUBLE_COIL,
        inputs: [{ tag: 'BTN_A', label: 'BTN A', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' },
                 { tag: 'BTN_B', label: 'BTN B', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' }],
        outputs: [LAMP], showBits: ['BTN_A', 'BTN_B', 'LAMP'],
        tryIt: ['Flip BTN A to ON (leave BTN B OFF).', 'Tap “Run 1 scan”. Rung 1 turns green, yet LAMP is 0!', 'Now flip BTN B to ON and tap “Run 1 scan”. LAMP becomes 1.'],
        challenge: { text: 'Turn BTN A on (leave BTN B off) and tap “Run 1 scan”.', expect: { BTN_A: true, BTN_B: false, LAMP: false }, doneText: 'Rung 2 ran last, so its FALSE result overwrote rung 1.' } },
      usedFor: 'Explaining why double coils look “broken” even when the upper rung shows green.',
      analogy: 'Writing “YES” on a whiteboard on line 1, then erasing it and writing “NO” on line 2 before anyone walks into the room.',
      dos: ['Trace rungs strictly top to bottom.', 'Remember a plain OTE coil writes BOTH 1 (when true) and 0 (when false) on every scan.'],
      donts: ['Don’t assume a green coil on an upper rung guarantees the real output is ON.'],
      terms: ['double-coil', 'scan', 'scan-order'] },

    { id: 'fix-double-coil', type: 'concept', short: 'One-coil fix',
      title: 'The fix: the one-coil rule',
      abbr: [['OTE', 'Output Energize'], ['OR', 'Either condition works']],
      lead: 'Follow the [[one-coil rule|one-coil-rule]]: give each tag <b>one</b> plain OTE coil. Put every reason to turn it on into a parallel [[branch]] (OR) feeding that single coil. Now either button works.',
      widget: { type: 'ladder', rungs: OR_FIX, inputs: [BTN_A, BTN_B], outputs: [LAMP],
        showBits: ['BTN_A', 'BTN_B', 'LAMP'],
        tryIt: ['Hold BTN A alone. LAMP turns on!', 'Hold BTN B alone. LAMP turns on!'],
        challenge: { text: 'Light the lamp with BTN A alone.', expect: { BTN_A: true, LAMP: true }, doneText: 'Fixed! One coil means nothing later can overwrite it.' } },
      usedFor: 'Combining two or more commands cleanly onto one output.',
      analogy: 'Two hallways leading into the same room door, instead of two competing people fighting over one switch.',
      dos: ['Combine conditions with a parallel branch into one coil.', 'Or put each condition on its own internal bit (like <code>AUTO_CMD</code>, <code>MAN_CMD</code>) and OR them onto the one output coil.'],
      donts: ['Don’t split an output across two OTE rungs just to “keep rungs short”.'],
      terms: ['one-coil-rule', 'double-coil', 'branch'] },

    { id: 'otl-exception', type: 'concept', short: 'OTL / OTU',
      title: 'The one exception: OTL and OTU share a tag',
      abbr: [['OTL', 'Output Latch'], ['OTU', 'Output Unlatch'], ['OTE', 'Output Energize']],
      lead: 'Remember Lesson 7? An [[OTL]] and an [[OTU]] on the same tag are a <b>set / reset pair</b>, not a double-coil bug. When their rung is false, they do nothing — they never overwrite the other rung.',
      widget: { type: 'ladder', rungs: OTL_PAIR, inputs: [SET, RESET], outputs: [ALARM_LAMP],
        showBits: ['SET_PB', 'RESET_PB', 'ALARM_LAMP'],
        tryIt: ['Hold SET, then let go. The alarm lamp stays on.', 'Hold RESET. The lamp goes off.'],
        challenge: { text: 'Latch the alarm lamp on with SET, then release SET.', expect: { SET_PB: false, ALARM_LAMP: true }, doneText: 'Right — OTL + OTU work together cleanly, so the lint check allows them.' } },
      usedFor: 'Knowing when two coils with the same tag are normal and when they are a bug.',
      analogy: 'One “SET” button and one “CLEAR” button for a scoreboard. Neither button erases the other’s job when you are not pressing it.',
      dos: ['Use one OTL + one OTU as a pair when you truly need retentive latching (like alarms).', 'Keep the one-coil rule for all plain OTE coils.'],
      donts: ['Don’t mix a plain OTE with an OTL or OTU on the same tag. That breaks retentive behavior and causes bugs.'],
      terms: ['one-coil-rule', 'otl', 'otu', 'double-coil'] },

    { id: 'scan-order-good', type: 'concept', short: 'Order: good',
      title: 'Scan order: write first, read second',
      abbr: [['SW', 'Switch'], ['OTE', 'Output Energize']],
      lead: 'Because the PLC scans top to bottom, a later rung sees the <b>new</b> value of any coil above it. Here rung 1 writes <code>RUN_REQ</code>, and rung 2 reads <code>RUN_REQ</code>. Both update on <b>Scan 1</b>.',
      widget: { type: 'ladder', stepOnly: true, rungs: ORDER_GOOD, inputs: [GO_SW], outputs: [LAMP],
        showBits: ['GO_SW', 'RUN_REQ', 'LAMP'],
        tryIt: ['Flip GO to ON.', 'Tap “Run 1 scan”.', 'Both RUN_REQ and LAMP become 1 right away on Scan 1!'],
        challenge: { text: 'Flip GO on and tap “Run 1 scan” to turn both RUN_REQ and LAMP on in one scan.', expect: { GO_SW: true, RUN_REQ: true, LAMP: true }, doneText: 'Scan 1 updated RUN_REQ, then rung 2 read the new 1 immediately!' } },
      usedFor: 'Writing clean, predictable programs with zero hidden lag.',
      analogy: 'Cooking a recipe in order: chop the onions on step 1, fry them on step 2. Everything finishes on the first pass.',
      dos: ['Put rungs that compute internal bits (like <code>RUN_REQ</code>) <b>above</b> the rungs that use them.'],
      donts: ['Don’t scatter helper rungs randomly at the bottom of the program if upper rungs depend on them.'],
      terms: ['scan-order', 'internal-bit', 'scan'] },

    { id: 'scan-order-lag', type: 'concept', short: 'Order: lag',
      title: 'Scan order reversed: the one-scan delay',
      abbr: [['SW', 'Switch'], ['ms', 'millisecond']],
      lead: 'Now the two rungs are flipped. Rung 1 reads <code>RUN_REQ</code> <b>before</b> rung 2 writes it. Flip <b>GO</b> on and tap <b>Run 1 scan</b> once: <code>RUN_REQ</code> turns 1, <b>yet LAMP is still 0!</b> Tap again for Scan 2.',
      widget: { type: 'ladder', stepOnly: true, rungs: ORDER_LAG, inputs: [GO_SW], outputs: [LAMP],
        showBits: ['GO_SW', 'RUN_REQ', 'LAMP'],
        tryIt: ['Flip GO to ON.', 'Tap “Run 1 scan” ONCE. RUN_REQ = 1, but LAMP = 0!', 'Tap “Run 1 scan” a SECOND time. Now LAMP = 1 (one scan late).'],
        challenge: { text: 'Flip GO on and step once to catch the lag (RUN_REQ = 1 while LAMP is still 0).', expect: { GO_SW: true, RUN_REQ: true, LAMP: false }, doneText: 'Caught! Rung 1 saw the OLD value (0). In real machines, a 1-scan lag causes weird race bugs.' } },
      usedFor: 'Understanding why swapping two rungs can change timing by one scan (50 ms in this trainer).',
      analogy: 'Putting “fry the onions” on step 1 and “chop the onions” on step 2. You have to wait until tomorrow’s run to have chopped onions ready.',
      dos: ['Order rungs in the direction the signal flows: inputs → internal bits → outputs.'],
      donts: ['Don’t assume rung order never matters because “the PLC is fast”. One scan can break a sequence or counter.'],
      terms: ['scan-order', 'scan', 'internal-bit'] },

    { id: 'lint-checks', type: 'concept', short: 'Lint checks',
      title: 'Let lint checks catch bugs before you run',
      abbr: [['OTE', 'Output Energize'], ['OTL', 'Output Latch'], ['OTU', 'Output Unlatch']],
      lead: 'When you press <b>Grade my circuit</b>, this trainer runs a [[lint check|lint]] along with the tests. Read those warnings — they point straight at common structural mistakes.',
      body: '<table class="abbr-table"><tr><th>Warning / smell</th><th>Why it hurts</th><th>How to fix</th></tr>' +
        '<tr><td><b>Double coil</b> (two OTEs on one tag)</td><td>Only the last rung wins; upper rungs lie.</td><td>Combine conditions with a parallel branch into one OTE.</td></tr>' +
        '<tr><td><b>Unassigned tag</b></td><td>Element has no address or bit to read/write.</td><td>Pick a tag from the dropdown above the symbol.</td></tr>' +
        '<tr><td><b>Empty branch path</b></td><td>Acts like a bare wire that bypasses contacts.</td><td>Put a contact in the path or delete the extra path.</td></tr>' +
        '<tr><td><b>Vague tag name</b> (<code>M1</code>, <code>bit2</code>)</td><td>Hard to read during a breakdown.</td><td>Rename it with function + suffix (<code>RUN_REQ</code>, <code>START_PB</code>).</td></tr></table>',
      usedFor: 'Finding hidden mistakes even when a quick test seems to pass.',
      analogy: 'Spell-check for your ladder program. It does not prove your story makes sense, but it catches obvious typos immediately.',
      dos: ['Fix every lint warning before you finish a build.', 'In the Lesson 8 build, check that there are zero double-coil warnings.'],
      donts: ['Don’t ignore a double-coil warning just because the lamp blinked on during one test.'],
      terms: ['lint', 'double-coil', 'one-coil-rule'] },

    { id: 'recap-end', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: internal bits, memory & the one-coil rule',
      lead: 'Next: the quiz (8 questions, you need 7). Then you build a 3-rung program using <code>RUN_REQ</code>.',
      keyPoints: [
        'An [[internal bit|internal-bit]] lives only inside the PLC — no wire, no terminal, no card LED.',
        'Save a decision once (like <code>RUN_REQ</code>) and reuse it to drive multiple outputs.',
        'Name tags in <code>UPPER_SNAKE_CASE</code> (≤ 24 chars) describing function + suffix (<code>START_PB</code>, <code>STOP_PB</code>, <code>RUN_REQ</code>).',
        '[[One-coil rule|one-coil-rule]]: one plain [[OTE]] coil per tag. Two OTE coils = [[double coil|double-coil]] (last rung wins).',
        'An [[OTL]] + [[OTU]] pair on the same tag is a set / reset pair — not a double coil.',
        '[[Scan order|scan-order]] is top to bottom: write internal bits above the rungs that read them.',
        'Always read [[lint checks|lint]] warnings before declaring a program done.'
      ],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>PLC</td><td>Programmable Logic Controller</td></tr>' +
        '<tr><td>I/O</td><td>Inputs / Outputs</td></tr>' +
        '<tr><td>CPU</td><td>Central Processing Unit</td></tr>' +
        '<tr><td>OTE</td><td>Output Energize</td></tr>' +
        '<tr><td>OTL / OTU</td><td>Output Latch / Output Unlatch</td></tr>' +
        '<tr><td>PB / SW / LS</td><td>Pushbutton / Switch / Limit Switch</td></tr>' +
        '<tr><td>NO / NC</td><td>Normally Open / Normally Closed</td></tr>' +
        '<tr><td>OL</td><td>Overload (relay)</td></tr></table>' + NEXT_SEE,
      terms: ['internal-bit', 'double-coil', 'one-coil-rule', 'scan-order', 'tag-naming', 'lint'] }
  ],

  quiz: {
    questions: [
      { type: 'mcq', prompt: 'What is an <b>internal (memory) bit</b>?',
        answer: 'A 1 or 0 stored only inside the PLC, with no wire going to it',
        wrong: ['A spare screw terminal on the input card', 'A wire that connects two pushbuttons together', 'A lamp on the outside of the cabinet'],
        explain: 'An [[internal bit|internal-bit]] lives strictly in PLC memory. You use it as a note-to-self like <code>RUN_REQ</code>.' },
      { type: 'mcq', prompt: 'Which tag name follows the course [[tag naming|tag-naming]] rules best?',
        answer: 'CONV_START_PB',
        wrong: ['I:1/0', 'start', 'CONVEYOR_START_NO_GREEN_PB'],
        explain: 'Good tags use <code>UPPER_SNAKE_CASE</code>, stay ≤ 24 characters, describe function + suffix, and avoid addresses or NO/NC.' },
      { type: 'mcq', prompt: 'What is a <b>double coil</b>?',
        answer: 'Driving the same tag with two plain OTE coils on different rungs',
        wrong: ['Using two contacts on the same rung', 'Using one OTL and one OTU on the same tag', 'Driving two different lamps from one RUN_REQ bit'],
        explain: 'Two plain [[OTE]] coils on the same tag create a [[double coil|double-coil]] — the last rung overwrites the earlier one.' },
      { type: 'run', prompt: 'Double-coil demo: rung 1 <code>XIC BTN_A</code> → <code>OTE LAMP</code>. Rung 2 <code>XIC BTN_B</code> → <code>OTE LAMP</code>. <code>BTN_A = 1</code> and <code>BTN_B = 0</code>. Will <code>LAMP</code> be ON after the scan?',
        rungs: DOUBLE_COIL, bits: { BTN_A: 1, BTN_B: 0, LAMP: 0 }, target: 'LAMP', show: ['BTN_A', 'BTN_B', 'LAMP'],
        explainYes: 'Look again: rung 1 sets LAMP to 1, but rung 2 below it sees BTN_B = 0 and overwrites LAMP to 0. Last rung wins.',
        explainNo: 'Right. Because of the [[double coil|double-coil]], rung 2 runs last and forces LAMP off.' },
      { type: 'run', prompt: 'Fixed OR rung: parallel branch <code>XIC BTN_A</code> OR <code>XIC BTN_B</code> → single <code>OTE LAMP</code>. <code>BTN_A = 1</code> and <code>BTN_B = 0</code>. Will <code>LAMP</code> be ON?',
        rungs: OR_FIX, bits: { BTN_A: 1, BTN_B: 0, LAMP: 0 }, target: 'LAMP', show: ['BTN_A', 'BTN_B', 'LAMP'],
        explainYes: 'Right. Following the [[one-coil rule|one-coil-rule]], either branch powers the single coil.',
        explainNo: 'Look again: BTN_A is 1, so the top branch path passes power to the single OTE coil.' },
      { type: 'mcq', prompt: 'Which pair of coils is <b>allowed</b> on the same tag without breaking the one-coil rule?',
        answer: 'One OTL and one OTU',
        wrong: ['Two plain OTE coils', 'One OTE and one OTL', 'Three plain OTE coils'],
        explain: 'An [[OTL]] and [[OTU]] pair is a set / reset pair. When their rung is false, they leave the bit alone.' },
      { type: 'mcq', prompt: 'Rung 1 reads <code>RUN_REQ</code> to drive <code>LAMP</code>. Rung 2 writes <code>RUN_REQ</code> from <code>GO_SW</code>. When <code>GO_SW</code> flips ON, when does <code>LAMP</code> turn ON?',
        answer: 'On the next scan (one-scan delay)',
        wrong: ['Before GO_SW is flipped', 'Never — the program stops', 'Halfway through rung 2'],
        explain: 'In [[scan order|scan-order]], rung 1 ran before rung 2 updated <code>RUN_REQ</code>, so rung 1 sees the old value until the next scan.' },
      { type: 'run', prompt: 'Good order: rung 1 seals in <code>RUN_REQ</code>, rung 2 reads <code>RUN_REQ → MOTOR</code>, rung 3 reads <code>RUN_REQ → GREEN_LAMP</code>. <code>STOP_PB = 1</code> (rest), <code>START_PB = 1</code> (pressed). Will <code>GREEN_LAMP</code> be ON after 1 scan?',
        rungs: RUN_REQ_PROG, bits: { STOP_PB: 1, START_PB: 1, RUN_REQ: 0, MOTOR: 0, GREEN_LAMP: 0 }, target: 'GREEN_LAMP', show: ['STOP_PB', 'START_PB', 'RUN_REQ', 'GREEN_LAMP'],
        explainYes: 'Right. Rung 1 sets RUN_REQ = 1 first, so rung 3 sees the new 1 right away in the same scan.',
        explainNo: 'Look again: rungs run top to bottom. Rung 1 turns RUN_REQ on first, then rungs 2 and 3 turn on MOTOR and GREEN_LAMP.' }
    ]
  },

  build: {
    title: 'Use RUN_REQ to drive MOTOR and GREEN_LAMP (no double coils)',
    intro: '<p class="lesson-intro"><b>Lesson 8 build:</b> on <b>rung 1</b>, build a Start/Stop seal-in (<code>XIC STOP_PB</code> in series with a branch of <code>XIC START_PB</code> / <code>XIC RUN_REQ</code>) driving <code>OTE RUN_REQ</code>. Press <b>+ Add rung</b> twice. On <b>rung 2</b>, put <code>XIC RUN_REQ → OTE MOTOR</code>. On <b>rung 3</b>, put <code>XIC RUN_REQ → OTE GREEN_LAMP</code>. Press <b>▶ RUN</b>, test START and STOP, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l8-run-request', title: 'Lesson 8 · Build: RUN_REQ drives two outputs', tab: 'L8 · RUN_REQ',
      palette: ['XIC', 'XIO', 'OTE', 'BRANCH'],
      contactTags: ['START_PB', 'STOP_PB', 'RUN_REQ', 'MOTOR', 'GREEN_LAMP'],
      coilTags: ['RUN_REQ', 'MOTOR', 'GREEN_LAMP'],
      io: {
        inputs: [
          { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green', key: 's', desc: 'pushbutton, NO · 1 while held' },
          { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', color: 'red', key: 'x', desc: 'pushbutton, NC · 1 at rest, 0 while held' }
        ],
        internal: [
          { tag: 'RUN_REQ', desc: 'internal memory bit · run request', note: 'no wire · inside PLC' }
        ],
        outputs: [
          { tag: 'MOTOR', label: 'Motor', show: 'motor', desc: 'motor starter output' },
          { tag: 'GREEN_LAMP', label: 'Green lamp', show: 'lamp', color: 'green', desc: 'green running pilot light' }
        ]
      },
      brief: '<p class="goal"><b>Goal:</b> press START to latch the internal memory bit <code>RUN_REQ</code> (with a seal-in). <code>RUN_REQ</code> then drives both <code>MOTOR</code> and <code>GREEN_LAMP</code>. Pressing STOP turns all three off. Use only one OTE coil per tag (no double coils).</p>' +
        '<table class="iotable"><tr><th>Tag</th><th>What it is</th></tr>' +
        '<tr><td><code>START_PB</code></td><td>NO pushbutton. Bit 1 while held.</td></tr>' +
        '<tr><td><code>STOP_PB</code></td><td>NC pushbutton (fail-safe). Bit 1 at rest, 0 while pressed.</td></tr>' +
        '<tr><td><code>RUN_REQ</code></td><td>Internal memory bit — no wire, lives inside the PLC.</td></tr>' +
        '<tr><td><code>MOTOR</code></td><td>Motor output.</td></tr>' +
        '<tr><td><code>GREEN_LAMP</code></td><td>Green pilot light output.</td></tr></table>' +
        '<p>Put the <code>RUN_REQ</code> rung <b>first</b> (above the two output rungs) so there is zero scan-order delay.</p>',
      checks: [
        { id: 'idle', title: 'Idle: RUN_REQ, MOTOR and GREEN_LAMP are all OFF', steps: [
          { label: 'Nothing pressed', set: {}, expect: { RUN_REQ: false, MOTOR: false, GREEN_LAMP: false } }] },
        { id: 'start', title: 'Pressing START turns RUN_REQ, MOTOR and GREEN_LAMP ON', steps: [
          { label: 'Hold START', set: { START_PB: true }, expect: { RUN_REQ: true, MOTOR: true, GREEN_LAMP: true } }] },
        { id: 'hold', title: 'All three stay ON after START is released (seal-in)', steps: [
          { label: 'Hold START', set: { START_PB: true }, expect: { RUN_REQ: true, MOTOR: true, GREEN_LAMP: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { RUN_REQ: true, MOTOR: true, GREEN_LAMP: true } }] },
        { id: 'stop', title: 'Pressing STOP turns RUN_REQ, MOTOR and GREEN_LAMP OFF', steps: [
          { label: 'Hold START', set: { START_PB: true }, expect: { RUN_REQ: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { RUN_REQ: true }, setup: true },
          { label: 'Hold STOP', set: { STOP_PB: true }, expect: { RUN_REQ: false, MOTOR: false, GREEN_LAMP: false } }] },
        { id: 'stay-off', title: 'All three stay OFF after STOP is released', steps: [
          { label: 'Hold START', set: { START_PB: true }, expect: { RUN_REQ: true }, setup: true },
          { label: 'Release START', set: { START_PB: false }, expect: { RUN_REQ: true }, setup: true },
          { label: 'Hold STOP', set: { STOP_PB: true }, expect: { RUN_REQ: false, MOTOR: false, GREEN_LAMP: false }, setup: true },
          { label: 'Release STOP', set: { STOP_PB: false }, expect: { RUN_REQ: false, MOTOR: false, GREEN_LAMP: false } }] },
        { id: 'stop-wins', title: 'STOP wins when START and STOP are held together', steps: [
          { label: 'Hold START and STOP together', set: { START_PB: true, STOP_PB: true }, expect: { RUN_REQ: false, MOTOR: false, GREEN_LAMP: false } }] }
      ],
      hints: {
        idle: 'Something is on at idle. Make sure RUN_REQ is only turned on by START_PB (with its own seal-in), and there is no empty branch path.',
        start: (a) => !a.coils.some((c) => c.tag === 'RUN_REQ')
          ? 'No coil drives <code>RUN_REQ</code>. Put <b>OTE RUN_REQ</b> at the right end of rung 1.'
          : !a.coils.some((c) => c.tag === 'MOTOR') ? 'Add a rung with <b>OTE MOTOR</b>.'
          : !a.coils.some((c) => c.tag === 'GREEN_LAMP') ? 'Add a rung with <b>OTE GREEN_LAMP</b>.'
          : a.contacts.some((c) => c.tag === 'STOP_PB' && c.type === 'XIO') ? '<b>STOP_PB</b> is NC (1 at rest). Use <b>XIC STOP_PB</b>, not XIO.'
          : 'Check rung 1: XIC STOP_PB and XIC START_PB → OTE RUN_REQ, then rungs 2 and 3 reading XIC RUN_REQ.',
        hold: 'All three dropped when START was released. Add a parallel branch around <b>XIC START_PB</b> with <b>XIC RUN_REQ</b> so RUN_REQ seals itself in.',
        stop: (a) => !a.contacts.some((c) => c.tag === 'STOP_PB')
          ? 'STOP_PB is missing from your rung. Put <b>XIC STOP_PB</b> in series before the START/RUN_REQ branch.'
          : 'STOP did not drop all three. Make sure <b>XIC STOP_PB</b> is in series with the whole branch, not inside one path.',
        'stay-off': 'Something turned back on after STOP was released. Check that the seal-in uses XIC RUN_REQ (not XIO).',
        'stop-wins': 'With STOP and START held together, the outputs stayed on. Put <b>XIC STOP_PB</b> in series outside the START/RUN_REQ branch so STOP always wins.'
      },
      lint: (a) => {
        const l = [], seen = {};
        a.coils.forEach((c) => { if (c.tag && (c.type || 'OTE') === 'OTE') seen[c.tag] = (seen[c.tag] || 0) + 1; });
        Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil"). Only the last one evaluated wins.'); });
        const mRung = a.rungs.find((r) => r.outs.some((o) => o.tag === 'MOTOR'));
        if (mRung && !mRung.logic.some((c) => c.tag === 'RUN_REQ')) l.push('Drive <code>MOTOR</code> from <code>XIC RUN_REQ</code> so one memory bit controls both outputs.');
        const gRung = a.rungs.find((r) => r.outs.some((o) => o.tag === 'GREEN_LAMP'));
        if (gRung && !gRung.logic.some((c) => c.tag === 'RUN_REQ')) l.push('Drive <code>GREEN_LAMP</code> from <code>XIC RUN_REQ</code> so one memory bit controls both outputs.');
        return l;
      },
      solution: RUN_REQ_PROG,
      broken: [
        { logic: ['XIC:START_PB'], outputs: ['OTE:MOTOR'] },
        { logic: ['XIC:STOP_PB'], outputs: ['OTE:MOTOR'] }
      ],
      solTitle: 'Solution: RUN_REQ drives MOTOR and GREEN_LAMP',
      solHTML: '<ul class="why-list"><li><b>Rung 1:</b> <code>XIC STOP_PB</code> in series with (<code>XIC START_PB</code> OR <code>XIC RUN_REQ</code>) → <code>OTE RUN_REQ</code>.</li><li><b>Rung 2:</b> <code>XIC RUN_REQ</code> → <code>OTE MOTOR</code>.</li><li><b>Rung 3:</b> <code>XIC RUN_REQ</code> → <code>OTE GREEN_LAMP</code>.</li><li>Zero double coils: each tag has exactly one OTE coil, and <code>RUN_REQ</code> sits above the rungs that read it.</li></ul>',
      solNote: 'Shown with START pressed: RUN_REQ is 1, driving both MOTOR and GREEN_LAMP.',
      solPhys: { START_PB: true },
      okTail: 'your RUN_REQ memory bit drives both outputs cleanly with zero double coils!',
      next: 'Lesson complete. Next up: <b>Lesson 9 — Timers I: TON on-delay</b>.'
    }
  }
};
