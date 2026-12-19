/* Lesson 7 — Latch & unlatch (OTL / OTU) vs seal-in.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: export default { n, id, title, slides, quiz, build }.
   Builds on Lessons 5–6 (seal-in, STOP wins, no surprise restarts, power cycle).
   Needs the OTL / OTU coils added to ladder-core (tokens 'OTL:TAG' / 'OTU:TAG').
   Build = data scenario l7-alarm (HIGH_TEMP switch → OTL ALARM_LAMP; ACK_PB + XIO HIGH_TEMP → OTU ALARM_LAMP). */
const START = { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green' };
const STOP = { tag: 'STOP_PB', label: 'STOP', device: 'pb', wiring: 'NC', color: 'red' };
const SET = { tag: 'SET_PB', label: 'SET', device: 'pb', wiring: 'NO', color: 'green' };
const RESET = { tag: 'RESET_PB', label: 'RESET', device: 'pb', wiring: 'NO' };
const ACK = { tag: 'ACK_PB', label: 'ACK', device: 'pb', wiring: 'NO' };
const TEMP = { tag: 'HIGH_TEMP', label: 'HIGH TEMP', device: 'switch', wiring: 'NO', onText: 'HIGH', offText: 'NORMAL' };
const MOTOR = { tag: 'MOTOR', label: 'Motor', show: 'motor' };
const LAMP = { tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' };
const SEAL_RUNG = { logic: ['XIC:STOP_PB', { or: [['XIC:START_PB'], ['XIC:MOTOR']] }], outputs: ['OTE:MOTOR'] };
const OTL_RUNG = { logic: ['XIC:SET_PB'], outputs: ['OTL:LAMP'] };
const OTU_RUNG = { logic: ['XIC:RESET_PB'], outputs: ['OTU:LAMP'] };
const PAIR = [OTL_RUNG, OTU_RUNG];
const ALARM = [
  { logic: ['XIC:HIGH_TEMP'], outputs: ['OTL:ALARM_LAMP'] },
  { logic: ['XIC:ACK_PB', 'XIO:HIGH_TEMP'], outputs: ['OTU:ALARM_LAMP'] }];
const ALARM_LAMP = { tag: 'ALARM_LAMP', label: 'Alarm lamp', show: 'lamp', color: 'red' };
const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

export default {
  n: 7,
  id: 'lesson-07',
  title: 'Latch & unlatch (OTL / OTU) vs seal-in',
  subtitle: 'Two new coils that remember: OTL sets a bit, OTU clears it. And why a seal-in is still the safer choice for motors.',
  minutes: 25,
  objectives: [
    'Read and use the OTL (Output Latch) and OTU (Output Unlatch) coils',
    'Build a set / reset pair with OTL and OTU on the same tag',
    'Explain “last rung wins” when the OTL and OTU rungs are both true',
    'Compare a seal-in and an OTL bit after a power cycle or PLC STOP → RUN',
    'Choose a seal-in for motors and latches for alarms, faults and step bits',
    'Build an alarm that stays on until it is acknowledged after the fault has cleared'
  ],
  terms: ['otl', 'otu', 'retentive', 'alarm-ack', 'latch', 'power-cycle', 'seal-in', 'alarm'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Today: an alarm that stays on until someone says “I saw it”',
      lead: 'A temperature switch goes HIGH for one second, then goes back to NORMAL. The red alarm lamp comes on and <b>stays</b> on. It only goes off when someone presses ACK (acknowledge). Try it.',
      widget: { type: 'ladder', rungs: ALARM, inputs: [TEMP, ACK], outputs: [ALARM_LAMP],
        tryIt: ['Flip HIGH TEMP to HIGH. The alarm lamp comes on.', 'Flip it back to NORMAL. The lamp stays on.', 'Hold ACK. The lamp goes off.', 'Flip HIGH TEMP to HIGH, and hold ACK while it is still HIGH. The lamp stays on.'],
        challenge: { text: 'Make the alarm come on, let the temperature go back to NORMAL, then clear it with ACK.', expect: { ALARM_LAMP: false, HIGH_TEMP: false, ACK_PB: true }, doneText: 'Cleared. The lamp remembered the alarm until a person acknowledged it.' } },
      keyPoints: ['Two new coils: [[OTL]] sets a bit, [[OTU]] clears it.',
        'A [[seal-in]] keeps things on too. You will see how the two differ.',
        'The big difference shows up after a [[power cycle|power-cycle]].'],
      terms: ['otl', 'otu', 'alarm'] },

    { id: 'seal-recap', short: 'Seal-in recap',
      title: 'Recap: the seal-in from Lesson 5',
      abbr: [['OTE', 'Output Energize'], ['XIC', 'Examine If Closed'], ['PB', 'Pushbutton']],
      lead: 'A [[seal-in]] keeps a motor running after START is released. It uses an [[OTE]] coil. The MOTOR contact sits beside START and holds the rung true. It works only while power keeps flowing through the rung.',
      widget: { type: 'ladder', rungs: [SEAL_RUNG], inputs: [START, STOP], outputs: [MOTOR],
        tryIt: ['Tap START and let go. The motor keeps running.', 'Hold STOP. The motor stops and stays off.'],
        challenge: { text: 'Start the motor, let go of START, then stop it.', expect: { MOTOR: false, STOP_PB: false }, doneText: 'The seal-in held the motor on. STOP broke it.' } },
      usedFor: 'Start/stop control of motors, pumps and conveyors.',
      analogy: 'A door held open by a doorstop. Take the doorstop away and the door swings shut.',
      dos: ['Remember: the seal-in needs the rung to stay true.'],
      donts: ['Don’t think of a seal-in as memory. It is just power flowing in a loop.'],
      terms: ['seal-in', 'ote'] },

    { id: 'ote-vs-otl', short: 'OTE forgets',
      title: 'The problem: an OTE forgets',
      abbr: [['OTE', 'Output Energize']],
      lead: 'An [[OTE]] coil copies its rung. Rung true: lamp on. Rung false: lamp off. A short press gives only a short flash. To keep the lamp on, you needed a seal-in. Today you meet a coil that remembers by itself.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:SET_PB'], outputs: ['OTE:LAMP'] }], inputs: [SET], outputs: [LAMP],
        tryIt: ['Hold SET. The lamp is on.', 'Let go. The lamp goes off at once.'],
        challenge: { text: 'Hold SET, then let go and watch the lamp.', expect: { SET_PB: false, LAMP: false }, doneText: 'An OTE follows its rung. It has no memory.' } },
      usedFor: 'Outputs that should follow their rung exactly, like a lamp that shows “button pressed”.',
      analogy: 'A doorbell. It rings only while you press it.',
      dos: ['Use OTE when the output should match the rung right now.'],
      donts: ['Don’t expect an OTE to remember a short pulse.'],
      terms: ['ote', 'coil'] },

    { id: 'otl', type: 'symbol', short: 'OTL coil', symbol: 'OTL',
      title: 'OTL: the latch coil',
      abbr: [['OTL', 'Output Latch']],
      lead: 'An [[OTL]] (Output Latch) looks like a coil with an <b>L</b> inside: ‑(L)‑. When its rung is true, it sets its bit to 1. When the rung goes false, it does <b>nothing</b>. The bit stays 1.',
      widget: { type: 'ladder', rungs: [OTL_RUNG], inputs: [SET], outputs: [LAMP],
        tryIt: ['Tap SET for a moment and let go. The lamp comes on and stays on.', 'Tap SET again. Nothing changes. The lamp is already latched.'],
        challenge: { text: 'Latch the lamp on with a short tap of SET.', expect: { SET_PB: false, LAMP: true }, doneText: 'Latched. The OTL keeps the bit at 1 after SET is released.' } },
      usedFor: 'Remembering that something happened, even if it lasted only one scan. Alarms, faults and sequence steps.',
      analogy: 'A light switch with a sticky “on” side. A quick flick turns it on, and it stays on.',
      dos: ['Use OTL when a short signal must be remembered.', 'Give the bit a name that says what it remembers, like <code>ALARM_LAMP</code>.'],
      donts: ['Don’t expect the OTL to turn off by itself. It needs an OTU.'],
      note: 'Some brands call this a <b>set</b> coil (IEC 61131-3: <b>S</b>, set).',
      terms: ['otl', 'latch'] },

    { id: 'otu', type: 'symbol', short: 'OTU coil', symbol: 'OTU',
      title: 'OTU: the unlatch coil',
      abbr: [['OTU', 'Output Unlatch']],
      lead: 'An [[OTU]] (Output Unlatch) is a coil with a <b>U</b> inside: ‑(U)‑. When its rung is true, it clears its bit to 0. When the rung is false, it does nothing. Here the lamp starts latched on, so you can try it.',
      widget: { type: 'ladder', bits: { LAMP: true }, rungs: [OTU_RUNG], inputs: [RESET], outputs: [LAMP],
        tryIt: ['The lamp starts on.', 'Tap RESET. The lamp goes off and stays off.', 'Tap RESET again. Nothing changes. It is already 0.'],
        challenge: { text: 'Unlatch the lamp with RESET.', expect: { RESET_PB: false, LAMP: false }, doneText: 'Cleared. The OTU sets the bit to 0, and it stays 0.' } },
      usedFor: 'Clearing a latched bit: resetting an alarm, a fault or a step.',
      analogy: 'The “off” side of the same sticky light switch.',
      dos: ['Put the OTU on its own rung, with the conditions that should clear the bit.'],
      donts: ['Don’t use an OTU to turn something on. It can only clear.'],
      note: 'Some brands call this a <b>reset</b> coil (IEC 61131-3: <b>R</b>, reset).',
      terms: ['otu'] },

    { id: 'pair', short: 'Set / reset',
      title: 'The set / reset pair: OTL and OTU together',
      abbr: [['OTL', 'Output Latch'], ['OTU', 'Output Unlatch']],
      lead: 'OTL and OTU work as a pair on the <b>same tag</b>. Rung 1: SET latches the lamp. Rung 2: RESET unlatches it. This is not a [[double coil|double-coil]] mistake. It is how latch coils are meant to be used.',
      widget: { type: 'ladder', rungs: PAIR, inputs: [SET, RESET], outputs: [LAMP],
        tryIt: ['Tap SET and let go. The lamp latches on.', 'Wait. The lamp stays on with no button held.', 'Tap RESET. The lamp goes off.'],
        challenge: { text: 'Latch the lamp with SET, then unlatch it with RESET.', expect: { RESET_PB: true, LAMP: false }, doneText: 'Set, then reset. One coil turns it on, the other turns it off.' } },
      usedFor: 'Any memory bit with a clear “turn on” event and a clear “turn off” event.',
      analogy: 'A hotel key card. The front desk turns it on. Checkout turns it off. In between it keeps working.',
      dos: ['Use the same tag on the OTL and the OTU.', 'Keep the two rungs easy to find, often one under the other.'],
      donts: ['Don’t add a seal-in contact for a bit that is already latched by OTL.'],
      terms: ['otl', 'otu', 'double-coil'] },

    { id: 'last-wins', short: 'Last rung wins',
      title: 'Both true at once: the last rung wins',
      abbr: [['OTL', 'Output Latch'], ['OTU', 'Output Unlatch'], ['PLC', 'Programmable Logic Controller']],
      lead: 'What if SET and RESET are pressed together? The [[PLC]] solves rungs from top to bottom. Here the OTL rung comes first and sets the bit to 1. Then the OTU rung runs and clears it to 0. The <b>last rung wins</b>. So RESET wins here.',
      widget: { type: 'ladder', rungs: PAIR, inputs: [SET, RESET], outputs: [LAMP], showBits: ['SET_PB', 'RESET_PB', 'LAMP'],
        tryIt: ['Hold SET and, while holding it, hold RESET. The lamp is off.', 'Let go of both. The lamp stays off.', 'Release RESET first, then SET. Watch what happens.'],
        challenge: { text: 'Hold SET and RESET at the same time.', expect: { SET_PB: true, RESET_PB: true, LAMP: false }, doneText: 'Both rungs were true. The OTU is on the lower rung, so it won. The lamp is off.' } },
      usedFor: 'Knowing what happens when a set and a reset arrive together.',
      analogy: 'Two notes on a whiteboard, written one after the other. Only the last note counts.',
      dos: ['Put the rung that must win <b>lower</b> in the program.', 'For alarms, make the OTU win only when it is safe (see the alarm slide).'],
      donts: ['Don’t assume OTL always wins. Rung order decides.'],
      terms: ['scan', 'double-coil'] },

    { id: 'power-cycle', short: 'Power cycle',
      title: 'After a power cycle: seal-in vs latch',
      abbr: [['OTL', 'Output Latch'], ['OTE', 'Output Energize'], ['PLC', 'Programmable Logic Controller']],
      lead: 'Power goes off and comes back. Or the PLC goes from STOP to RUN. This is a [[power cycle|power-cycle]]. An OTE bit is cleared to 0, so a [[seal-in]] drops out and stays off. A bit set by OTL is [[retentive]]: it is still 1. Try both with one PLC mode switch.',
      widget: { type: 'ladder', runSwitch: true, startRunning: true, rungs: [
        { logic: ['XIC:STOP_PB', { or: [['XIC:START_PB'], ['XIC:SEAL_MTR']] }], outputs: ['OTE:SEAL_MTR'] },
        { logic: ['XIC:SET_PB'], outputs: ['OTL:LATCH_LAMP'] },
        { logic: ['XIC:RESET_PB'], outputs: ['OTU:LATCH_LAMP'] }],
        inputs: [START, STOP, SET, RESET],
        outputs: [{ tag: 'SEAL_MTR', label: 'Motor (seal-in, OTE)', show: 'motor' }, { tag: 'LATCH_LAMP', label: 'Lamp (OTL / OTU)', show: 'lamp', color: 'green' }],
        showBits: ['SEAL_MTR', 'LATCH_LAMP'],
        tryIt: ['Tap START. The motor runs on its seal-in.', 'Tap SET. The lamp latches on.', 'Switch the PLC mode to STOP, then back to RUN. That is a power cycle.', 'The motor stays off. The lamp is on again.'],
        challenge: { text: 'Run the motor and latch the lamp. Then switch the PLC to STOP.', expect: { SEAL_MTR: false, LATCH_LAMP: true }, running: false, doneText: 'In STOP the seal-in motor is off, but the latched lamp bit is still 1. Switch back to RUN: the motor stays off, the lamp is on again. Retentive means “keeps its value”.' } },
      usedFor: 'Predicting what a machine does when power returns.',
      analogy: 'A seal-in is like holding a door open with your hand. Let go and it closes. A latch is like a light switch. It stays where you left it.',
      dos: ['Check every latched bit after a restart. Ask: “Should this still be on?”'],
      donts: ['Don’t assume a latched bit is cleared by a power cycle.'],
      note: 'Some PLCs let you choose which bits are retentive. Check the manual of the PLC you use.',
      terms: ['power-cycle', 'retentive', 'run-mode'] },

    { id: 'which', short: 'Which one?',
      title: 'When to use which',
      abbr: [['OTL', 'Output Latch'], ['OTU', 'Output Unlatch']],
      lead: 'Use a [[seal-in]] for motors, pumps and conveyors. After a power loss they stay off, and a person must press START. Use [[OTL]] / [[OTU]] for things that should be remembered: alarms, faults and step bits. Below, the latched lamp drives a motor. After a restart the motor starts by itself.',
      widget: { type: 'ladder', runSwitch: true, startRunning: true, rungs: [
        { logic: ['XIC:SET_PB'], outputs: ['OTL:RUN_LATCH'] },
        { logic: ['XIC:RESET_PB'], outputs: ['OTU:RUN_LATCH'] },
        { logic: ['XIC:RUN_LATCH'], outputs: ['OTE:MOTOR'] }],
        inputs: [SET, RESET], outputs: [MOTOR, { tag: 'RUN_LATCH', label: 'RUN_LATCH bit', show: 'lamp', color: 'amber' }],
        tryIt: ['Tap SET. The bit latches and the motor runs.', 'Switch the PLC to STOP, then back to RUN.', 'The motor starts again by itself. Nobody pressed anything.'],
        challenge: { text: 'Latch the motor on with SET, then switch the PLC to STOP and back to RUN.', expect: { MOTOR: false, RUN_LATCH: true }, running: false, doneText: 'In STOP the motor is off, but the latched bit is still 1. Switch back to RUN: the motor starts again by itself. That is an auto-restart hazard, and why motors use a seal-in.' } },
      usedFor: 'Choosing the safe kind of memory for each output.',
      analogy: 'A fan that starts again by itself when the power comes back. Fine for a fan in an empty room. Not fine for a saw.',
      dos: ['Use seal-ins for anything that moves and could hurt someone.', 'Use OTL / OTU for alarms, fault memory and sequence steps.'],
      donts: ['Don’t run a motor from a latched bit unless the machine design and a safety review say it is safe.', 'Don’t treat this simulator as a safety design tool. It is training only.'],
      terms: ['auto-restart', 'seal-in', 'retentive'] },

    { id: 'alarm-ack', short: 'Alarm ack',
      title: 'The alarm acknowledge pattern',
      abbr: [['OTL', 'Output Latch'], ['OTU', 'Output Unlatch'], ['ACK', 'Acknowledge'], ['PB', 'Pushbutton']],
      lead: 'An [[alarm acknowledge|alarm-ack]] lets a person say “I saw it”. HIGH_TEMP latches the alarm lamp with OTL. ACK_PB unlatches it with OTU, but <b>only if</b> the temperature is back to normal. The XIO HIGH_TEMP contact makes sure of that.',
      widget: { type: 'ladder', rungs: ALARM, inputs: [TEMP, ACK], outputs: [ALARM_LAMP], showBits: ['HIGH_TEMP', 'ACK_PB', 'ALARM_LAMP'],
        tryIt: ['Flip HIGH TEMP to HIGH. The alarm latches.', 'Hold ACK while it is still HIGH. The lamp stays on.', 'Flip HIGH TEMP back to NORMAL. The lamp still stays on.', 'Hold ACK now. The lamp goes off.'],
        challenge: { text: 'Try to clear the alarm with ACK while HIGH TEMP is still HIGH.', expect: { HIGH_TEMP: true, ACK_PB: true, ALARM_LAMP: true }, doneText: 'ACK did nothing while the fault was still there. The alarm can only be cleared after the cause is gone.' } },
      usedFor: 'Alarm lamps and horns on ovens, tanks, pumps and packaging machines.',
      analogy: 'A smoke alarm. You can silence it, but only once the smoke is gone.',
      dos: ['Keep the alarm on until the cause is gone <b>and</b> a person has acknowledged it.', 'Put the “cause cleared” contact in series on the OTU rung.'],
      donts: ['Don’t let an alarm clear by itself when the fault goes away. Nobody may have seen it.'],
      terms: ['alarm-ack', 'alarm', 'xio'] },

    { id: 'recap-end', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: latch & unlatch vs seal-in',
      lead: 'Next: the quiz (8 questions, you need 7). Then you build the alarm with OTL and OTU.',
      keyPoints: [
        '[[OTL]] (Output Latch): rung true sets the bit to 1. Rung false does nothing.',
        '[[OTU]] (Output Unlatch): rung true clears the bit to 0. Rung false does nothing.',
        'OTL and OTU on the same tag are a set / reset pair. This is not a double-coil mistake.',
        'If both rungs are true at once, the <b>last rung wins</b>.',
        'After a [[power cycle|power-cycle]], a seal-in is off. A latched bit keeps its value ([[retentive]]).',
        'Motors and conveyors use a seal-in, so they do not restart by themselves. Alarms, faults and steps can use OTL / OTU.',
        'An [[alarm acknowledge|alarm-ack]] clears the alarm only when the cause is gone and a person presses ACK.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>OTL</td><td>Output Latch</td></tr><tr><td>OTU</td><td>Output Unlatch</td></tr>' +
        '<tr><td>OTE</td><td>Output Energize</td></tr><tr><td>ACK</td><td>Acknowledge</td></tr>' +
        '<tr><td>XIC</td><td>Examine If Closed (passes on 1)</td></tr>' +
        '<tr><td>XIO</td><td>Examine If Open (passes on 0)</td></tr>' +
        '<tr><td>PB</td><td>Pushbutton</td></tr>' +
        '<tr><td>PLC</td><td>Programmable Logic Controller</td></tr></table>' + NEXT_SEE,
      terms: ['otl', 'otu', 'retentive', 'alarm-ack'] }
  ],

  quiz: {
    questions: [
      { type: 'mcq', prompt: 'What does <b>OTL</b> stand for?',
        answer: 'Output Latch',
        wrong: ['Output Test Lamp', 'Only True Logic', 'Output Timer Latch'],
        explain: '[[OTL]] means <b>Output Latch</b>. It is the coil ‑(L)‑ that sets a bit and leaves it set.' },
      { type: 'symbol', symbol: 'OTL', prompt: 'Which instruction is this symbol?',
        answer: 'OTL — Output Latch', wrong: ['OTU — Output Unlatch', 'OTE — Output Energize', 'A timer (TON)'],
        explain: 'A coil with an <b>L</b> inside is an [[OTL]]. A <b>U</b> inside would be an OTU. A plain coil is an OTE.' },
      { type: 'symbol', symbol: 'OTU', prompt: 'Which instruction is this symbol?',
        answer: 'OTU — Output Unlatch', wrong: ['OTL — Output Latch', 'OTE — Output Energize', 'RES — Reset'],
        explain: 'A coil with a <b>U</b> inside is an [[OTU]]. When its rung is true, it clears its bit to 0.' },
      { type: 'run', prompt: 'Rung: <code>XIC SET_PB</code> → <code>OTL LAMP</code>. The lamp was latched on earlier (<code>LAMP</code> = 1). Now SET is released (<code>SET_PB</code> = 0), so the rung is false. Will the lamp stay on?',
        rungs: [OTL_RUNG], bits: { SET_PB: 0, LAMP: 1 }, target: 'LAMP', show: ['SET_PB', 'LAMP'],
        explainYes: 'Right. A false OTL rung does nothing. The bit keeps its value, so the lamp stays on.',
        explainNo: 'Look again: an [[OTL]] only acts when its rung is true. When the rung is false it leaves the bit unchanged.' },
      { type: 'run', prompt: 'Rung 1: <code>XIC SET_PB</code> → <code>OTL LAMP</code>. Rung 2: <code>XIC RESET_PB</code> → <code>OTU LAMP</code>. SET and RESET are both pressed (1). Will the lamp be on?',
        rungs: PAIR, bits: { SET_PB: 1, RESET_PB: 1, LAMP: 0 }, target: 'LAMP', show: ['SET_PB', 'RESET_PB', 'LAMP'],
        explainYes: 'Look again: the OTL rung sets the lamp, but the OTU rung below it runs later and clears it. The last rung wins.',
        explainNo: 'Right. The PLC solves top to bottom. The OTU is on the lower rung, so it wins and the lamp is off.' },
      { type: 'mcq', prompt: 'A seal-in motor and an OTL-latched lamp are both ON. The PLC is switched to STOP and back to RUN. What happens?',
        answer: 'The seal-in motor stays OFF; the latched lamp is ON again',
        wrong: ['Both are ON again', 'Both stay OFF', 'The seal-in motor is ON again; the latched lamp stays OFF'],
        explain: 'OTE bits are cleared when the PLC stops, so the [[seal-in]] drops out. A bit set by OTL is [[retentive]]: it keeps its value through the [[power cycle|power-cycle]].' },
      { type: 'mcq', prompt: 'Why do motors and conveyors usually use a seal-in instead of OTL / OTU?',
        answer: 'So they do not start again by themselves after a power loss',
        wrong: ['Because OTL coils cannot drive motors', 'Because seal-ins are faster', 'Because OTL needs a timer'],
        explain: 'A [[seal-in]] is lost when power goes, so the motor stays off until someone presses START. A latched bit would come back on and could cause an [[auto-restart]].' },
      { type: 'run', prompt: 'Alarm: rung 1 <code>XIC HIGH_TEMP</code> → <code>OTL ALARM_LAMP</code>. Rung 2 <code>XIC ACK_PB</code>, <code>XIO HIGH_TEMP</code> → <code>OTU ALARM_LAMP</code>. The alarm is on (<code>ALARM_LAMP</code> = 1). HIGH_TEMP is still HIGH (1) and ACK is pressed (1). Will the alarm lamp stay on?',
        rungs: ALARM, bits: { HIGH_TEMP: 1, ACK_PB: 1, ALARM_LAMP: 1 }, target: 'ALARM_LAMP', show: ['HIGH_TEMP', 'ACK_PB', 'ALARM_LAMP'],
        explainYes: 'Right. XIO HIGH_TEMP passes only when the bit is 0. The temperature is still high, so the OTU rung is false and the alarm stays on.',
        explainNo: 'Look again: the OTU rung needs ACK <b>and</b> XIO HIGH_TEMP. While HIGH_TEMP is 1, the XIO blocks, so the alarm cannot be [[acknowledged|alarm-ack]].' }
    ]
  },

  build: {
    title: 'Build the alarm: latch on HIGH_TEMP, acknowledge with ACK_PB',
    intro: '<p class="lesson-intro"><b>Lesson 7 build:</b> on <b>rung 1</b>, place an <b>XIC</b> tagged <code>HIGH_TEMP</code> and an <b>OTL</b> tagged <code>ALARM_LAMP</code>. Press <b>+ Add rung</b>. On <b>rung 2</b>, place an <b>XIC</b> tagged <code>ACK_PB</code>, then an <b>XIO</b> tagged <code>HIGH_TEMP</code>, and an <b>OTU</b> tagged <code>ALARM_LAMP</code>. Press <b>▶ RUN</b>. Try the HIGH TEMP switch and ACK. Then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l7-alarm', title: 'Lesson 7 · Build: alarm latch with acknowledge', tab: 'L7 · Alarm latch',
      palette: ['XIC', 'XIO', 'OTL', 'OTU', 'OTE', 'BRANCH'],
      contactTags: ['HIGH_TEMP', 'ACK_PB', 'ALARM_LAMP'], coilTags: ['ALARM_LAMP'],
      io: {
        inputs: [
          { tag: 'HIGH_TEMP', label: 'High temp', device: 'switch', wiring: 'NO', onText: 'HIGH', offText: 'NORMAL', key: 't', desc: 'temperature switch, NO · ON = HIGH (bit 1); OFF = normal (bit 0)' },
          { tag: 'ACK_PB', label: 'ACK', device: 'pb', wiring: 'NO', key: 'a', desc: 'acknowledge pushbutton, NO · 1 while held' }],
        outputs: [{ tag: 'ALARM_LAMP', label: 'Alarm', show: 'lamp', color: 'red', desc: 'red alarm lamp' }]
      },
      brief: '<p class="goal"><b>Goal:</b> a high temperature turns on the red alarm lamp, and it <b>stays</b> on after the temperature goes back to normal. Pressing ACK turns it off only when the temperature is normal again.</p>' +
        '<table class="iotable"><tr><th>Tag</th><th>What it is</th></tr>' +
        '<tr><td><code>HIGH_TEMP</code></td><td>temperature switch (NO). Bit 1 when HIGH.</td></tr>' +
        '<tr><td><code>ACK_PB</code></td><td>acknowledge pushbutton (NO). Bit 1 while held.</td></tr>' +
        '<tr><td><code>ALARM_LAMP</code></td><td>red alarm lamp (output).</td></tr></table>' +
        '<p>Use two rungs: one with an <b>OTL</b> to latch the alarm, one with an <b>OTU</b> to clear it.</p>',
      checks: [
        { id: 'idle', title: 'Idle: alarm is OFF at the start', steps: [
          { label: 'Nothing switched, nothing pressed', set: {}, expect: { ALARM_LAMP: false } }] },
        { id: 'latch', title: 'HIGH_TEMP turns the alarm ON', steps: [
          { label: 'Switch HIGH TEMP to HIGH', set: { HIGH_TEMP: true }, expect: { ALARM_LAMP: true } }] },
        { id: 'hold', title: 'Alarm stays ON after HIGH_TEMP goes back to NORMAL', steps: [
          { label: 'Switch HIGH TEMP to HIGH', set: { HIGH_TEMP: true }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Switch HIGH TEMP back to NORMAL', set: { HIGH_TEMP: false }, expect: { ALARM_LAMP: true } }] },
        { id: 'ack-hot', title: 'ACK while HIGH_TEMP is still HIGH does NOT clear the alarm', steps: [
          { label: 'Switch HIGH TEMP to HIGH', set: { HIGH_TEMP: true }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Hold ACK while still HIGH', set: { ACK_PB: true }, expect: { ALARM_LAMP: true } },
          { label: 'Release ACK (still HIGH)', set: { ACK_PB: false }, expect: { ALARM_LAMP: true } }] },
        { id: 'ack', title: 'ACK after HIGH_TEMP is NORMAL turns the alarm OFF', steps: [
          { label: 'Switch HIGH TEMP to HIGH', set: { HIGH_TEMP: true }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Switch HIGH TEMP back to NORMAL', set: { HIGH_TEMP: false }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Hold ACK', set: { ACK_PB: true }, expect: { ALARM_LAMP: false } }] },
        { id: 'ack-release', title: 'Alarm stays OFF after ACK is released', steps: [
          { label: 'Switch HIGH TEMP to HIGH', set: { HIGH_TEMP: true }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Switch HIGH TEMP back to NORMAL', set: { HIGH_TEMP: false }, expect: { ALARM_LAMP: true }, setup: true },
          { label: 'Hold ACK', set: { ACK_PB: true }, expect: { ALARM_LAMP: false } },
          { label: 'Release ACK', set: { ACK_PB: false }, expect: { ALARM_LAMP: false } }] }
      ],
      hints: {
        idle: 'The alarm is on at the start. Check for an empty branch path, a rung with no conditions, or an XIO HIGH_TEMP that passes while the temperature is normal.',
        latch: (a) => !a.coils.some((c) => c.tag === 'ALARM_LAMP' && (c.type === 'OTL' || c.type === 'OTE'))
          ? 'Nothing turns the alarm on. Put an <b>OTL ALARM_LAMP</b> at the right end of rung 1.'
          : !a.contacts.some((c) => c.tag === 'HIGH_TEMP' && c.type === 'XIC') ? 'Rung 1 needs an <b>XIC HIGH_TEMP</b> contact, so the alarm turns on when the temperature is high.'
          : 'The alarm did not turn on when HIGH_TEMP went HIGH. Check that the OTL is tagged ALARM_LAMP and that the XIC HIGH_TEMP is on the same rung.',
        hold: (a) => a.coils.some((c) => c.tag === 'ALARM_LAMP' && c.type === 'OTE') && !a.coils.some((c) => c.type === 'OTL')
          ? 'The alarm went off when the temperature went back to normal. An <b>OTE</b> follows its rung. Use an <b>OTL</b> so the bit stays 1.'
          : 'The alarm did not stay on. Only an <b>OTL</b> keeps the bit at 1 after its rung goes false. Also check that the OTU rung is not true while ACK is not pressed.',
        'ack-hot': (a) => !a.contacts.some((c) => c.tag === 'HIGH_TEMP' && c.type === 'XIO')
          ? 'ACK cleared the alarm while the temperature was still high. Put an <b>XIO HIGH_TEMP</b> in series with <b>XIC ACK_PB</b> on the OTU rung. It passes only when the temperature is normal.'
          : 'ACK cleared the alarm while HIGH_TEMP was still HIGH. The XIO HIGH_TEMP must be in <b>series</b> with ACK_PB on the OTU rung, not in a parallel branch.',
        ack: (a) => !a.coils.some((c) => c.tag === 'ALARM_LAMP' && c.type === 'OTU') ? 'Nothing can clear the alarm. Add a second rung with an <b>OTU ALARM_LAMP</b>.'
          : !a.contacts.some((c) => c.tag === 'ACK_PB') ? 'The OTU rung never looks at <b>ACK_PB</b>. Add an <b>XIC ACK_PB</b>.'
          : a.contacts.some((c) => c.tag === 'ACK_PB' && c.type === 'XIO') ? '<b>ACK_PB</b> is an XIO. It passes when ACK is not pressed. Use <b>XIC</b>.'
          : a.contacts.some((c) => c.tag === 'HIGH_TEMP' && c.type === 'XIC' && c.rung > 0) ? 'The unlatch rung uses XIC HIGH_TEMP, which passes only while the temperature is high. Use <b>XIO HIGH_TEMP</b> so ACK works after it is normal.'
          : 'ACK did not clear the alarm. Check the OTU rung: XIC ACK_PB and XIO HIGH_TEMP in series, then OTU ALARM_LAMP.',
        'ack-release': 'The alarm came back after ACK was released. Something turns it on again without HIGH_TEMP. Check that only HIGH_TEMP drives the OTL rung.'
      },
      solution: ALARM,
      broken: [
        { logic: ['XIC:HIGH_TEMP'], outputs: ['OTL:ALARM_LAMP'] },
        { logic: ['XIC:ACK_PB'], outputs: ['OTU:ALARM_LAMP'] }],
      solTitle: 'Solution: alarm latch with acknowledge',
      solHTML: '<ul class="why-list"><li><b>Rung 1: XIC HIGH_TEMP → OTL ALARM_LAMP</b> — a high temperature latches the alarm on. When the temperature drops, the OTL does nothing, so the alarm stays on.</li><li><b>Rung 2: XIC ACK_PB, XIO HIGH_TEMP → OTU ALARM_LAMP</b> — ACK clears the alarm only when the temperature is back to normal.</li><li>OTL and OTU share the tag <code>ALARM_LAMP</code>. That is a set / reset pair, not a double coil.</li></ul>',
      solNote: 'Shown with HIGH TEMP switched to HIGH: the alarm is latched on.',
      solPhys: { HIGH_TEMP: true },
      okTail: 'your alarm latch and acknowledge work!',
      next: 'Lesson complete. Next up: <b>Lesson 8 — Internal bits, memory &amp; the one-coil rule</b>.'
    }
  }
};
