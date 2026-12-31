/* Lesson 11 — Timers III: RTO retentive timer & RES.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: export default { n, id, title, slides, quiz, build }.
   Uses the RTO and RES instructions added to the scan engine for this lesson.
   Build = data scenario l11-service-reminder (MOTOR_RUN → RTO T1 10 s → T1.DN → SERVICE_LAMP; RESET_PB → RES T1). */
const MOTOR_RUN = { tag: 'MOTOR_RUN', label: 'Motor running', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' };
const RESET_PB = { tag: 'RESET_PB', label: 'RESET', device: 'pb', wiring: 'NO', color: 'green' };
const SERVICE = { tag: 'SERVICE_LAMP', label: 'Service lamp', show: 'lamp', color: 'amber' };

const SERVICE_10S = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:10s'] },
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }
];
const RTO_3S = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:3s'] },
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }
];
const TON_3S = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['TON:T2:3s'] },
  { logic: ['XIC:T2.DN'], outputs: ['OTE:SERVICE_LAMP'] }
];
const COMPARE_3S = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['TON:T2:3s'] },
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:3s'] },
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] }
];
const TT_3S = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:3s'] },
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] },
  { logic: ['XIC:T1.TT'], outputs: ['OTE:COUNT_LAMP'] }
];
const SAFE_RESET = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:2s'] },
  { logic: ['XIC:RESET_PB', 'XIO:MOTOR_RUN'], outputs: ['RES:T1'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }
];
const BROKEN = [
  { logic: ['XIC:MOTOR_RUN'], outputs: ['TON:T1:10s'] },
  { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }
];

const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Program it</b> — <a href="#lesson/12">Lesson 12 — conveyor start warning horn</a> · <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

/* Static timing diagram. Example preset: 4 s. x = 100 + t*36. */
const X = (t) => 100 + t * 36;
function digital(low, rises) {
  const pts = [X(0) + ',' + low];
  rises.forEach(([a, b]) => pts.push(X(a) + ',' + low, X(a) + ',' + (low - 18), X(b) + ',' + (low - 18), X(b) + ',' + low));
  pts.push(X(12) + ',' + low);
  return pts.join(' ');
}
const line = (pts, color) => '<polyline fill="none" stroke="var(' + color + ')" stroke-width="2.5" points="' + pts + '"/>';
const TIMING_SVG =
  '<svg viewBox="0 0 560 262" width="100%" role="img" aria-label="RTO timing diagram: ACC keeps its value during pauses, DN turns on after 4 seconds of total runtime, and RES clears the timer" style="display:block;max-width:560px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;margin:8px 0 10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">' +
  '<g stroke="var(--line)" stroke-width="1" stroke-dasharray="3,3">' +
  Array.from({ length: 13 }, (_, t) => '<line x1="' + X(t) + '" y1="8" x2="' + X(t) + '" y2="232"/>').join('') +
  '</g><g font-size="11" fill="var(--text)">' +
  '<text x="10" y="35">MOTOR_RUN</text><text x="10" y="71">T1.TT</text><text x="10" y="107">T1.DN</text><text x="10" y="143">RESET_PB</text><text x="10" y="218">T1.ACC</text></g>' +
  line(digital(38, [[1, 3], [5, 8]]), '--cyan') +
  line(digital(74, [[1, 3], [5, 7]]), '--amber') +
  line(digital(110, [[7, 10]]), '--green') +
  line(digital(146, [[10, 11]]), '--cyan') +
  '<line x1="' + X(0) + '" y1="224" x2="' + X(12) + '" y2="224" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4,4"/>' +
  '<line x1="' + X(0) + '" y1="176" x2="' + X(12) + '" y2="176" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4,4"/>' +
  '<text x="' + X(0) + '" y="169" font-size="10" fill="var(--muted)">PRE 4 s (example)</text>' +
  line([[0, 224], [1, 224], [3, 200], [5, 200], [7, 176], [10, 176], [10, 224], [12, 224]].map(([t, y]) => X(t) + ',' + y).join(' '), '--text') +
  '<text x="' + X(4) + '" y="215" font-size="10" fill="var(--text)" text-anchor="middle">hold 2 s</text>' +
  '<g font-size="10" fill="var(--muted)" text-anchor="middle">' +
  [0, 2, 4, 6, 8, 10, 12].map((t) => '<text x="' + X(t) + '" y="250">' + t + ' s</text>').join('') +
  '</g></svg>';

const hasReset = (a) => a.coils.some((c) => c.type === 'RES' && c.tag === 'T1');
const timerHint = (a) => !a.timers.length ? 'No timer found. Place an <b>RTO</b> box (<code>T1</code>) in the output slot of rung 1.'
  : a.timers.some((t) => t.type === 'TON') ? 'You placed a <b>TON</b>. A TON forgets its time when the motor stops. Replace it with an <b>RTO</b>.'
  : a.timers.some((t) => t.type !== 'RTO') ? 'This exercise needs an <b>RTO</b>. An RTO adds up the time the motor runs.'
  : '';

export default {
  n: 11,
  id: 'lesson-11',
  title: 'Timers III: RTO retentive timer & RES',
  subtitle: 'Add up the time a machine runs, even across pauses — and clear it with RES.',
  minutes: 25,
  objectives: [
    'Explain how an RTO (Retentive Timer On) differs from a TON and a TOF.',
    'Read the EN, TT and DN bits of an RTO while it counts, pauses and finishes.',
    'Use RES (Reset) to clear a retentive timer.',
    'Build a service reminder that turns on after 10 s of total motor runtime.'
  ],
  terms: ['rto', 'res', 'runtime', 'runtime-counter', 'service-reminder', 'scan-order', 'retentive', 'ton', 'tof', 'pre', 'acc', 'en', 'tt', 'dn', 'timing-diagram'],
  slides: [
    {
      id: 'welcome', type: 'intro', short: 'Welcome',
      title: 'Remember how long a motor has run',
      abbr: [['PLC', 'Programmable Logic Controller'], ['RTO', 'Retentive Timer On'], ['RES', 'Reset'], ['s', 'Seconds']],
      lead: 'A motor may start and stop many times during a day. Machines often need service after a total amount of running time. That total is called [[runtime]]. An [[RTO]] adds it up, and a [[RES]] clears it.',
      keyPoints: [
        'Turn <code>MOTOR_RUN</code> ON and OFF a few times. The timer keeps its total when the motor stops.',
        'After <b>3 seconds</b> of total runtime (a short example), the amber <code>SERVICE_LAMP</code> turns on.',
        'Press and hold <code>RESET_PB</code> to clear the timer. Use <b>Next</b> and <b>Back</b> to move between slides.'
      ],
      widget: {
        type: 'ladder',
        caption: 'Rung 1 times the motor. Rung 2 clears the timer. Rung 3 lights the service lamp.',
        rungs: RTO_3S, inputs: [MOTOR_RUN, RESET_PB], outputs: [SERVICE],
        showBits: ['MOTOR_RUN', 'T1.TT', 'T1.DN', 'SERVICE_LAMP'],
        tryIt: ['Turn <b>Motor running</b> ON for about 1 second, then OFF. The time stays.', 'Turn it ON again until the total reaches 3 s. The service lamp lights.', 'Turn the motor OFF and hold <b>RESET</b>. The timer clears and the lamp turns off.'],
        challenge: { text: 'Get the service lamp ON, then turn the motor OFF without clearing the lamp.', expect: { MOTOR_RUN: false, SERVICE_LAMP: true }, doneText: 'The motor is off, but the service lamp still remembers.' }
      }
    },
    {
      id: 'ton-recap', type: 'concept', short: 'TON recap',
      title: 'Why a TON cannot add up runtime',
      abbr: [['TON', 'Timer On-Delay'], ['TOF', 'Timer Off-Delay'], ['ACC', 'Accumulated value'], ['DN', 'Done bit']],
      lead: 'A [[TON]] forgets its time when its [[rung]] goes FALSE (0). Its [[ACC]], the time counted so far, goes back to 0.',
      usedFor: 'A TON is right when something must stay on without a break, like a 3-second delay before a motor starts.',
      analogy: 'Like a video that jumps back to the beginning every time you press pause.',
      dos: ['Use a TON when the whole delay must happen without a break.', 'Remember Lesson 10: a [[TOF]] keeps an output on after its signal turns off.'],
      donts: ['Don’t use a TON to add up runtime across several starts and stops. It loses the earlier time.'],
      terms: ['ton', 'acc', 'rung'],
      widget: {
        type: 'ladder', caption: 'This reminder uses a <b>TON</b> named <code>T2</code>, set to 3 s (example).',
        rungs: TON_3S, inputs: [MOTOR_RUN], outputs: [SERVICE], showBits: ['MOTOR_RUN', 'T2.DN', 'SERVICE_LAMP'],
        tryIt: ['Turn <b>Motor running</b> ON. Watch <code>ACC</code> climb.', 'Turn it OFF before 3 s. <code>ACC</code> drops to 0.', 'Turn it ON again. The TON starts from 0.'],
        challenge: { text: 'Turn the motor ON and wait until the TON finishes (<b>T2.DN = 1</b>).', expect: { 'T2.DN': true }, doneText: 'It finished only because the motor stayed on for 3 s. Now turn the motor OFF and see the TON forget.' }
      }
    },
    {
      id: 'rto', type: 'symbol', short: 'RTO symbol', symbol: 'RTO',
      title: 'The RTO box (Retentive Timer On)',
      abbr: [['RTO', 'Retentive Timer On'], ['XIC', 'Examine If Closed'], ['PRE', 'Preset'], ['ACC', 'Accumulated value'], ['IEC', 'International Electrotechnical Commission']],
      lead: 'An [[RTO]] is a timer that remembers its time. <b>[[Retentive|retentive]]</b> means “keeps its value”. The RTO box sits at the right end of a rung. It counts from 0 while its rung is TRUE (1), until [[ACC]] reaches [[PRE]], the time you set.',
      usedFor: 'Building a [[runtime counter|runtime-counter]] for motors, pumps, fans and filters.',
      analogy: 'Like the trip meter in a car. It adds up every drive until you press its reset button.',
      dos: ['Place an RTO in the output slot at the right end of a rung.', 'Give the timer a [[tag]] (a name), such as <code>T1</code>.'],
      donts: ['Don’t give two timers the same tag. They would overwrite each other’s values.'],
      note: 'Some brands call this: <b>retentive on-delay timer</b> (IEC 61131-3, the international standard for PLC programming).',
      terms: ['rto', 'retentive', 'pre', 'acc', 'runtime-counter'],
      widget: {
        type: 'ladder', caption: '<code>XIC MOTOR_RUN</code> passes power when <code>MOTOR_RUN</code> is 1. It drives <code>RTO T1</code>, set to 3 s (example).',
        rungs: [{ logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:3s'] }],
        inputs: [MOTOR_RUN], outputs: [], showBits: ['MOTOR_RUN', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Turn <b>Motor running</b> ON. <code>ACC</code> starts counting.', 'Wait for 3 s. <code>ACC</code> stops at the preset.'],
        challenge: { text: 'Let the RTO count all the way to 3 s.', expect: { 'T1.DN': true }, doneText: 'Done! While its rung is TRUE, an RTO counts just like a TON.' }
      }
    },
    {
      id: 'pause', type: 'concept', short: 'ACC holds',
      title: 'RTO ACC holds its value during a pause',
      abbr: [['RTO', 'Retentive Timer On'], ['TON', 'Timer On-Delay'], ['ACC', 'Accumulated value']],
      lead: 'When an RTO’s rung goes FALSE, its [[ACC]] <b>stays</b> where it is. When the rung goes TRUE again, the RTO continues from that value.',
      usedFor: 'Adding up many short runs. For example, a pump runs for 1 s, pauses, then runs for 2 s more.',
      analogy: 'Like a stopwatch at a sports practice. Pause keeps the time. Pressing start again continues from there.',
      dos: ['Drive the RTO from the signal that is TRUE only while the machine is running.'],
      donts: ['Don’t turn the input OFF expecting an RTO to clear. Pausing is not clearing.'],
      terms: ['acc', 'rto', 'ton'],
      widget: {
        type: 'ladder', caption: 'The same switch drives two timers. The top one, <code>T2</code>, is a TON. The bottom one, <code>T1</code>, is an RTO. Both are set to 3 s (example).',
        rungs: COMPARE_3S, inputs: [MOTOR_RUN, RESET_PB], outputs: [], showBits: ['MOTOR_RUN', 'T2.DN', 'T1.DN'],
        tryIt: ['Turn <b>Motor running</b> ON for 1 second.', 'Turn it OFF. <code>T2</code> goes back to 0. <code>T1</code> keeps its time.', 'Turn it ON and OFF in short bursts. Only the RTO finishes without a full 3 s run.'],
        challenge: { text: 'Count a little time, then turn the motor OFF before either timer finishes.', expect: { MOTOR_RUN: false, 'T1.ACC': true, 'T1.DN': false }, doneText: 'Paused! The RTO kept its time. Turn the motor ON to continue.' }
      }
    },
    {
      id: 'tt-bit', type: 'concept', short: 'Counting bit',
      title: 'T1.TT is ON only while the RTO is counting',
      abbr: [['TT', 'Timer Timing bit'], ['EN', 'Enable bit']],
      lead: '[[T1.TT|tt]] is 1 only while the RTO is <b>counting right now</b>. During a pause it is 0, even though the saved time remains. [[T1.EN|en]] also follows the rung: it is 1 while the rung is TRUE.',
      usedFor: 'A green lamp that shows “the runtime counter is adding time now”.',
      analogy: 'Like the blinking light on a recorder. It blinks only while recording, and stops when you pause.',
      dos: ['Use <code>T1.TT</code> to show that time is being added now.'],
      donts: ['Don’t read <code>TT = 0</code> as “the timer is empty”. Look at <code>ACC</code> to see the saved time.'],
      terms: ['tt', 'en', 'acc'],
      widget: {
        type: 'ladder', caption: '<code>T1.TT</code> drives the green <code>COUNT_LAMP</code>. The RTO is set to 3 s (example).',
        rungs: TT_3S, inputs: [MOTOR_RUN, RESET_PB], outputs: [{ tag: 'COUNT_LAMP', label: 'Counting lamp', show: 'lamp', color: 'green' }],
        showBits: ['MOTOR_RUN', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Turn <b>Motor running</b> ON. The counting lamp lights.', 'Turn it OFF early. The counting lamp goes off, but <code>ACC</code> stays.', 'Finish the count. The counting lamp goes off at 3 s too.'],
        challenge: { text: 'Make the counting lamp light.', expect: { 'T1.TT': true, COUNT_LAMP: true }, doneText: 'TT = 1: the RTO is adding time now.' }
      }
    },
    {
      id: 'dn-bit', type: 'concept', short: 'Done bit',
      title: 'T1.DN stays ON after the RTO finishes',
      abbr: [['DN', 'Done bit'], ['PRE', 'Preset'], ['ACC', 'Accumulated value'], ['XIC', 'Examine If Closed'], ['OTE', 'Output Energize']],
      lead: 'When <code>ACC</code> reaches <code>PRE</code>, the [[done bit|dn]] <code>T1.DN</code> turns 1. It stays 1 even when the motor turns OFF. This makes a good [[service reminder|service-reminder]].',
      usedFor: 'Turning on a lamp to tell an operator that a machine needs oil, a new filter or a check.',
      analogy: 'Like the oil-change light in a car. It is still on the next morning when you start the car.',
      dos: ['Drive the service lamp from <code>XIC T1.DN → OTE SERVICE_LAMP</code>.', 'Use amber for a reminder that needs attention.'],
      donts: ['Don’t drive a service lamp from <code>T1.TT</code>. TT turns off when the timer finishes.', 'Don’t treat a service reminder as a safety stop. Real safety functions use certified hardware.'],
      terms: ['dn', 'service-reminder', 'pre'],
      widget: {
        type: 'ladder', caption: 'This example RTO is set to 2 s and already has 1.5 s saved. Turn the motor ON briefly to finish.',
        rungs: [
          { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:2s'] },
          { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }
        ],
        bits: { 'T1.ACC': 1500 },
        inputs: [MOTOR_RUN], outputs: [SERVICE], showBits: ['MOTOR_RUN', 'T1.TT', 'T1.DN', 'SERVICE_LAMP'],
        tryIt: ['This example RTO (2 s) already has 1.5 s saved.', 'Turn <b>Motor running</b> ON for 1 second. The service lamp lights.', 'Turn the motor OFF. The service lamp stays ON.'],
        challenge: { text: 'Finish the timer, then turn the motor OFF. Keep the service lamp ON.', expect: { MOTOR_RUN: false, 'T1.DN': true, SERVICE_LAMP: true }, doneText: 'DN remembers. The service lamp stays on after the motor stops.' }
      }
    },
    {
      id: 'res', type: 'symbol', short: 'RES symbol', symbol: 'RES',
      title: 'The RES coil (Reset) clears the timer',
      abbr: [['RES', 'Reset'], ['OTU', 'Output Unlatch'], ['PB', 'Pushbutton'], ['NO', 'Normally Open'], ['RTO', 'Retentive Timer On']],
      lead: '[[RES]] is an output instruction drawn as <b>‑(RES)‑</b>. When its rung is TRUE, it clears the timer named above it. <code>ACC</code> goes to 0, and <code>EN</code>, <code>TT</code> and <code>DN</code> go to 0. When its rung is FALSE, RES does nothing.',
      usedFor: 'Clearing a service reminder after someone finishes the service. Later you will also use RES to clear counters, which count events such as boxes.',
      analogy: 'Like pressing the reset button on a trip meter at the start of a new trip.',
      dos: ['Give RES the <b>same tag</b> as the timer, such as <code>T1</code>.', 'Use a [[momentary]] pushbutton. It is 1 only while you hold it.'],
      donts: ['Don’t use [[OTU]] to clear a timer. OTU clears a single bit to 0. RES clears the whole timer.', 'Don’t put RES on a rung with no contacts. That rung is always TRUE, so the timer would stay at 0.'],
      note: 'Some brands call this: <b>reset</b> (IEC 61131-3).',
      terms: ['res', 'rto', 'otu', 'pb'],
      widget: {
        type: 'ladder', caption: 'Example: the RTO starts finished, at 3 s. <code>RES T1</code> clears it.',
        rungs: RTO_3S, bits: { 'T1.ACC': 3000, 'T1.DN': true },
        inputs: [MOTOR_RUN, RESET_PB], outputs: [SERVICE], showBits: ['RESET_PB', 'T1.DN', 'SERVICE_LAMP'],
        tryIt: ['The service lamp starts ON.', 'Hold <b>RESET</b> briefly. <code>ACC</code>, <code>DN</code> and the lamp all clear.', 'Let go of RESET. The timer stays at 0.', 'Turn the motor ON. A fresh count starts.'],
        challenge: { text: 'Hold RESET to clear the finished timer and turn the service lamp off.', expect: { RESET_PB: true, 'T1.ACC': false, 'T1.DN': false, SERVICE_LAMP: false }, doneText: 'Cleared! RES set ACC and DN back to 0.' }
      }
    },
    {
      id: 'reset-order', type: 'concept', short: 'Reset rules',
      title: 'Choose when a reset is allowed',
      abbr: [['XIO', 'Examine If Open'], ['XIC', 'Examine If Closed'], ['RES', 'Reset'], ['RTO', 'Retentive Timer On']],
      lead: 'The [[PLC]] reads rungs from top to bottom on every [[scan]], or pass through the program. If RES is below the timer, it clears what the timer just counted. This follows [[scan order|scan-order]]. You can also add an [[XIO]] contact, which passes power when its bit is 0, so reset works only while the motor is off.',
      usedFor: 'Making sure a technician stops the motor before clearing its service reminder.',
      analogy: 'Like a car that only lets you reset a service message after you park.',
      dos: ['Put the reset rung below the RTO rung.', 'Put the lamp rung below both, so the lamp sees the latest value.'],
      donts: ['Don’t hold RES on all the time. The timer cannot add up any time while it keeps being cleared.', 'Don’t use this logic as a safety device. Servicing a real machine needs certified safety hardware and your site’s lockout steps.'],
      terms: ['scan-order', 'scan-order', 'xio', 'res'],
      widget: {
        type: 'ladder', caption: 'Example: the 2 s timer starts finished. Reset works only when <code>MOTOR_RUN</code> is 0.',
        rungs: SAFE_RESET, bits: { 'T1.ACC': 2000, 'T1.DN': true },
        inputs: [MOTOR_RUN, RESET_PB], outputs: [SERVICE], showBits: ['MOTOR_RUN', 'RESET_PB', 'T1.DN', 'SERVICE_LAMP'],
        tryIt: ['Turn <b>Motor running</b> ON and hold <b>RESET</b>. The lamp stays ON.', 'Turn the motor OFF and hold <b>RESET</b> again. Now the lamp clears.'],
        challenge: { text: 'Try to reset while the motor is running.', expect: { MOTOR_RUN: true, RESET_PB: true, SERVICE_LAMP: true }, doneText: 'The reset was blocked because the motor is running. Turn the motor off to clear it.' }
      }
    },
    {
      id: 'power-cycle', type: 'concept', short: 'PLC stop',
      title: 'An RTO keeps its time when the PLC stops',
      abbr: [['PLC', 'Programmable Logic Controller'], ['RTO', 'Retentive Timer On'], ['TON', 'Timer On-Delay']],
      lead: 'Stop the PLC and run it again. In this simulator, an RTO still has its saved time. A TON loses its time. This is like the [[retentive]] memory from Lesson 7.',
      usedFor: 'Counting runtime over many days, even if the machine is switched off at night.',
      analogy: 'Like a bookmark. Close the book, and the bookmark is still on the same page tomorrow.',
      dos: ['Check your PLC manual to see which values survive a [[power cycle|power-cycle]].'],
      donts: ['Don’t assume every brand keeps timer values the same way. Some brands let you choose.'],
      terms: ['retentive', 'power-cycle', 'rto'],
      widget: {
        type: 'ladder', runSwitch: true, startRunning: true,
        caption: 'Both timers count while the motor runs. <code>T2</code> is a TON. <code>T1</code> is an RTO. Each is set to 3 s (example).',
        rungs: COMPARE_3S, inputs: [MOTOR_RUN, RESET_PB], outputs: [], showBits: ['MOTOR_RUN', 'T2.DN', 'T1.DN'],
        tryIt: ['Turn <b>Motor running</b> ON for about 1 second.', 'Turn the motor OFF, then set <b>PLC mode</b> to STOP.', 'Set PLC mode back to RUN. <code>T1</code> still has its time.'],
        challenge: { text: 'Save some time in the RTO, then switch the PLC to STOP.', expect: { 'T1.ACC': true }, running: false, doneText: 'The PLC is stopped, and the RTO still holds its time.' }
      }
    },
    {
      id: 'preset', type: 'concept', short: 'Set PRE',
      title: 'Set the preset for a total runtime',
      abbr: [['PRE', 'Preset'], ['ACC', 'Accumulated value'], ['ms', 'Milliseconds'], ['s', 'Seconds']],
      lead: '[[PRE]] sets the total runtime an RTO allows. The RTO stops counting when <code>ACC</code> reaches <code>PRE</code>. Use the same [[time base|time-base]] math as in Lessons 9 and 10. A time base is how much real time one count equals.',
      body: '<p>Example: 10 s ÷ 0.01 s = <b>1000 counts</b>. In the simulator you can type the preset directly as <b>10 s</b> or <b>10000 ms</b> (1 s = 1000 ms).</p>',
      usedFor: 'Setting a service interval. Real machines often use many hours. This course uses short example times so you can watch them finish.',
      analogy: 'Like choosing how many kilometres a car can drive between oil changes.',
      dos: ['Divide the wanted time by the time base: <code>PRE = time ÷ time base</code>.', 'Label the units so nobody confuses s and ms.'],
      donts: ['Don’t set 10 ms when you mean 10 s. The reminder would turn on almost at once.'],
      terms: ['pre', 'time-base', 'ms'],
      widget: {
        type: 'calc', calc: 'timer-preset', options: { tag: 'T1' },
        caption: 'Timer preset calculator. Work out the preset for a <b>10 s</b> service reminder (example value).',
        tryIt: ['Type <b>10</b> in Desired time. At a 0.01 s time base, <code>T1.PRE = 1000</code>.', 'Switch the time base to <b>0.001 s (1 ms)</b>. Now <code>T1.PRE = 10000</code>.', 'Press <b>Reset</b> to go back to the starting example.']
      }
    },
    {
      id: 'timing-diagram', type: 'concept', short: 'Timing chart',
      title: 'See a retentive timer on a timing diagram',
      abbr: [['RTO', 'Retentive Timer On'], ['RES', 'Reset'], ['TT', 'Timer Timing bit'], ['DN', 'Done bit'], ['ACC', 'Accumulated value'], ['PRE', 'Preset'], ['PB', 'Pushbutton']],
      lead: 'A [[timing diagram|timing-diagram]] stacks signals over time. Read this example from left to right. The RTO preset is 4 s.',
      body: TIMING_SVG +
        '<ul class="why-list"><li><b>1–3 s:</b> motor ON. <code>ACC</code> climbs from 0 to 2 s.</li>' +
        '<li><b>3–5 s:</b> motor OFF. <code>ACC</code> holds at 2 s. <code>TT</code> is 0.</li>' +
        '<li><b>5–7 s:</b> motor ON again. At 7 s, <code>ACC</code> reaches 4 s and <code>DN</code> turns 1.</li>' +
        '<li><b>8–10 s:</b> motor OFF. <code>DN</code> stays 1.</li>' +
        '<li><b>10 s:</b> <code>RESET_PB</code> turns 1. RES clears <code>ACC</code> and <code>DN</code>.</li></ul>',
      usedFor: 'Checking how a timer should behave before testing it on a machine.',
      analogy: 'Like a daily work log: you can see the working periods and the breaks, and the total keeps growing.',
      dos: ['Look for flat steps in <code>ACC</code>. A flat step above 0 means the timer is holding its time.'],
      donts: ['Don’t confuse a paused RTO with a reset RTO. Only a reset drops <code>ACC</code> to 0.'],
      terms: ['timing-diagram', 'rto', 'res']
    },
    {
      id: 'choose-timer', type: 'concept', short: 'Choose timer',
      title: 'Choose between TON, TOF and RTO',
      abbr: [['TON', 'Timer On-Delay'], ['TOF', 'Timer Off-Delay'], ['RTO', 'Retentive Timer On']],
      lead: 'Use a [[TON]] to wait before turning something on. Use a [[TOF]] to keep something on after a signal ends. Use an [[RTO]] to add up time across pauses.',
      usedFor: 'Picking the right timer before you place it on a rung.',
      analogy: 'A TON is a microwave countdown. A TOF is a car’s dome light that fades after you leave. An RTO is a stopwatch with a pause button.',
      dos: ['Ask: “Should a pause erase the time, or should the timer keep it?”'],
      donts: ['Don’t choose a timer only because its name looks similar.'],
      terms: ['ton', 'tof', 'rto'],
      widget: {
        type: 'choice', caption: 'Tap the best timer for each job.',
        items: [
          { prompt: 'Turn on a lamp after a pump has run for 100 hours in total.', options: [
            { label: 'RTO', ok: true, why: 'Right! The pump stops and starts, so the timer must keep its total.' },
            { label: 'TON', ok: false, why: 'A TON goes back to 0 every time the pump stops.' },
            { label: 'TOF', ok: false, why: 'A TOF delays turning off. It does not add up runtime.' }] },
          { prompt: 'Sound a horn for 3 s before a conveyor starts.', options: [
            { label: 'RTO', ok: false, why: 'An RTO would remember an interrupted warning. A new warning should start from 0.' },
            { label: 'TON', ok: true, why: 'Right! Wait first, then start.' },
            { label: 'TOF', ok: false, why: 'A TOF is used to delay turning something off.' }] },
          { prompt: 'Keep a cooling fan on for 5 s after a heater turns off.', options: [
            { label: 'RTO', ok: false, why: 'An RTO counts while its input is on and needs a reset.' },
            { label: 'TON', ok: false, why: 'A TON clears when its input turns off.' },
            { label: 'TOF', ok: true, why: 'Right! A TOF is an off-delay.' }] },
          { prompt: 'Add up the time a filter runs, spread over many short cycles.', options: [
            { label: 'RTO', ok: true, why: 'Right! An RTO adds each cycle to the time already saved.' },
            { label: 'TON', ok: false, why: 'A TON starts from 0 on every new cycle.' },
            { label: 'TOF', ok: false, why: 'A TOF clears its time whenever its input turns on.' }] }
        ],
        challenge: { text: 'Pick the right timer for all 4 jobs.', doneText: '4 out of 4! You can choose the right timer.' }
      }
    },
    {
      id: 'mistakes', type: 'concept', short: 'Mistakes',
      title: 'Common RTO and RES mistakes',
      abbr: [['RTO', 'Retentive Timer On'], ['RES', 'Reset'], ['TON', 'Timer On-Delay'], ['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open'], ['DN', 'Done bit']],
      lead: 'Common mistakes are using the wrong timer, giving RES the wrong tag, or using the wrong contact for the lamp.',
      body: '<table class="abbr-table"><tr><th>Mistake</th><th>What you see</th><th>Fix</th></tr>' +
        '<tr><td>Using a <code>TON</code></td><td>Time goes to 0 whenever the motor stops</td><td>Use an <code>RTO</code></td></tr>' +
        '<tr><td><code>RES T2</code> with <code>RTO T1</code></td><td>Pressing reset does not clear <code>T1</code></td><td>Use <code>RES T1</code></td></tr>' +
        '<tr><td>No RES rung</td><td>The service lamp never turns off</td><td>Add a reset rung</td></tr>' +
        '<tr><td>Lamp driven by <code>XIO T1.DN</code></td><td>The lamp is on before service is needed</td><td>Use <code>XIC T1.DN</code></td></tr></table>',
      usedFor: 'Troubleshooting a runtime counter that forgets its time or will not clear.',
      analogy: 'Like pressing the reset button on the wrong stopwatch. Something resets, but not the one you are watching.',
      dos: ['Check that RES and the RTO name the same timer.', 'Trace the rung that drives the lamp.'],
      donts: ['Don’t clear a service reminder before the service is done. The machine would lose its record of use.'],
      terms: ['rto', 'res', 'xio', 'xic'],
      widget: {
        type: 'ladder', flip: ['T1.DN'],
        caption: 'The example timer starts at 0. Tap the <code>T1.DN</code> contact to flip it between <code>XIC</code> and <code>XIO</code>.',
        rungs: RTO_3S, inputs: [MOTOR_RUN, RESET_PB], outputs: [SERVICE], showBits: ['T1.DN', 'SERVICE_LAMP'],
        tryIt: ['At the start, the service lamp is OFF.', 'Tap the <code>T1.DN</code> contact to make it <code>XIO</code>. The lamp turns ON too early.', 'Tap it again to go back to <code>XIC</code>.'],
        challenge: { text: 'Flip <code>T1.DN</code> to <code>XIO</code> and see the backwards service lamp.', flipped: true, expect: { 'T1.DN': false, SERVICE_LAMP: true }, doneText: 'With XIO, the lamp is on before any service is due. Keep this contact XIC.' }
      }
    },
    {
      id: 'recap', type: 'summary', short: 'Recap',
      title: 'What you learned',
      abbr: [['RTO', 'Retentive Timer On'], ['RES', 'Reset']],
      lead: 'You can now add up [[runtime]] with an [[RTO]] and clear it with [[RES]].',
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>PLC</td><td>Programmable Logic Controller</td></tr>' +
        '<tr><td>IEC</td><td>International Electrotechnical Commission</td></tr>' +
        '<tr><td>RTO / TON / TOF</td><td>Retentive Timer On / Timer On-Delay / Timer Off-Delay</td></tr>' +
        '<tr><td>RES</td><td>Reset</td></tr>' +
        '<tr><td>PRE / ACC</td><td>Preset / Accumulated value</td></tr>' +
        '<tr><td>EN / TT / DN</td><td>Enable bit / Timer Timing bit / Done bit</td></tr>' +
        '<tr><td>XIC / XIO</td><td>Examine If Closed / Examine If Open</td></tr>' +
        '<tr><td>OTE / OTU</td><td>Output Energize / Output Unlatch</td></tr>' +
        '<tr><td>PB / NO</td><td>Pushbutton / Normally Open</td></tr>' +
        '<tr><td>s / ms</td><td>Seconds / Milliseconds</td></tr></table>' + NEXT_SEE,
      keyPoints: [
        '<b>RTO</b>: <code>ACC</code> counts while the rung is TRUE and holds its value when the rung is FALSE.',
        '<code>TT</code> is 1 only while counting. <code>DN</code> turns 1 at the preset and stays 1.',
        '<b>RES</b> with the same tag clears <code>ACC</code>, <code>EN</code>, <code>TT</code> and <code>DN</code>.',
        'In this simulator, an RTO also keeps its time when the PLC is stopped.',
        'Next: take the 8-question quiz (7 to pass), then build <b>l11-service-reminder</b>.'
      ],
      terms: ['rto', 'res', 'runtime', 'runtime-counter', 'service-reminder']
    }
  ],

  quiz: {
    questions: [
      { type: 'symbol', symbol: 'RTO', prompt: 'Which instruction is this symbol?', answer: 'RTO — Retentive Timer On',
        wrong: ['TON — Timer On-Delay', 'TOF — Timer Off-Delay', 'RES — Reset'],
        explain: 'The [[RTO]] is drawn as a box labelled <code>RTO</code>. It adds up time and keeps it when its rung goes FALSE.' },
      { type: 'symbol', symbol: 'RES', prompt: 'Which instruction is this symbol?', answer: 'RES — Reset',
        wrong: ['OTU — Output Unlatch', 'OTE — Output Energize', 'RTO — Retentive Timer On'],
        explain: '[[RES]] is drawn as ‑(RES)‑. It clears the accumulated time and the status bits of the timer or counter with the same tag.' },
      { type: 'mcq', prompt: 'Example: an RTO is set to 10 s. The motor runs for 3 s, stops for 5 s, then runs for 2 s. What is <code>ACC</code> now?',
        answer: '5 s', wrong: ['2 s', '0 s', '10 s'],
        explain: 'An RTO adds only the time its rung is TRUE: 3 s + 2 s = <b>5 s</b>. The pause does not clear it and does not add time.' },
      { type: 'run', prompt: 'Rung 1: <code>XIC MOTOR_RUN → RTO T1</code> (10 s). Rung 2: <code>XIC T1.DN → OTE SERVICE_LAMP</code>. The timer already finished, and the motor is now OFF. Is <code>SERVICE_LAMP</code> ON?',
        rungs: [{ logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:10s'] }, { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }],
        bits: { MOTOR_RUN: 0, 'T1.EN': 0, 'T1.TT': 0, 'T1.DN': 1, 'T1.ACC': 10000, SERVICE_LAMP: 1 }, target: 'SERVICE_LAMP', show: ['MOTOR_RUN', 'T1.DN', 'SERVICE_LAMP'],
        explainYes: 'Right. An RTO keeps [[DN|dn]] at 1 after its rung goes FALSE. Only RES clears it.',
        explainNo: 'An RTO does not clear <code>DN</code> when its rung goes FALSE. <code>T1.DN</code> is still 1, so the lamp is ON.' },
      { type: 'run', prompt: 'Rung 1: <code>XIC RESET_PB → RES T1</code>. Rung 2: <code>XIC T1.DN → OTE SERVICE_LAMP</code>. The timer finished earlier. <code>RESET_PB</code> = 1. Is <code>SERVICE_LAMP</code> ON?',
        rungs: [{ logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] }, { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] }],
        bits: { RESET_PB: 1, 'T1.EN': 0, 'T1.TT': 0, 'T1.DN': 1, 'T1.ACC': 10000, SERVICE_LAMP: 1 }, target: 'SERVICE_LAMP', show: ['RESET_PB', 'T1.DN', 'SERVICE_LAMP'],
        explainYes: '<code>RESET_PB</code> is 1, so RES clears <code>T1</code>. The next rung sees <code>T1.DN</code> = 0.',
        explainNo: 'Right. RES clears <code>T1.ACC</code> and <code>T1.DN</code>. The lamp rung below sees <code>DN</code> = 0.' },
      { type: 'run', prompt: 'The RTO has saved 4 s of its 10 s preset. The motor is OFF. Will <code>COUNT_LAMP</code>, driven by <code>XIC T1.TT</code>, be ON?',
        rungs: [{ logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:10s'] }, { logic: ['XIC:T1.TT'], outputs: ['OTE:COUNT_LAMP'] }],
        bits: { MOTOR_RUN: 0, 'T1.EN': 1, 'T1.TT': 1, 'T1.DN': 0, 'T1.ACC': 4000, COUNT_LAMP: 1 }, target: 'COUNT_LAMP', show: ['MOTOR_RUN', 'T1.TT', 'COUNT_LAMP'],
        explainYes: 'The timer still holds 4 s, but it is paused. TT is 1 only while the timer is counting.',
        explainNo: 'Right. During a pause, [[TT|tt]] is 0. The RTO still keeps its 4 s in <code>ACC</code>.' },
      { type: 'mcq', prompt: 'A service lamp driven by <code>RTO T1</code> never turns off. The reset rung is <code>XIC RESET_PB → RES T2</code>. What should you fix?',
        answer: 'Change the reset instruction to RES T1',
        wrong: ['Change the RTO to a TOF', 'Change the lamp contact to XIO T1.DN', 'Set the preset to 0'],
        explain: 'RES clears only the timer or counter named in its own tag. <code>RES T2</code> does not affect <code>T1</code>.' },
      { type: 'mcq', prompt: 'With a <b>0.01 s</b> time base, what preset gives an RTO a total of <b>10 seconds</b>?',
        answer: '1000 counts', wrong: ['10 counts', '100 counts', '10000 counts'],
        explain: 'Preset = time ÷ [[time base|time-base]] = 10 ÷ 0.01 = <b>1000 counts</b>. Check it with the calculator on slide 10.' }
    ]
  },

  build: {
    title: 'Service reminder: light a lamp after 10 s of total runtime',
    intro: '<p class="lesson-intro"><b>Lesson 11 build:</b> on <b>rung 1</b>, place <code>XIC MOTOR_RUN</code> driving <code>RTO T1</code> with preset <b>10 s</b> (or <b>10000 ms</b>). Press <b>+ Add rung</b>. On <b>rung 2</b>, place <code>XIC RESET_PB → RES T1</code>. Add <b>rung 3</b>: <code>XIC T1.DN → OTE SERVICE_LAMP</code>. Press <b>▶ RUN</b> to try it, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l11-service-reminder', title: 'Lesson 11 · Build: service reminder with reset', tab: 'L11 · Service reminder',
      palette: ['XIC', 'XIO', 'OTE', 'RTO', 'RES', 'TON'],
      timerTags: ['T1'],
      contactTags: ['MOTOR_RUN', 'RESET_PB', 'T1.EN', 'T1.TT', 'T1.DN'],
      coilTags: ['SERVICE_LAMP'],
      io: {
        inputs: [
          { tag: 'MOTOR_RUN', label: 'Motor running', device: 'switch', wiring: 'NO', key: 'm', desc: 'simulated motor-running signal · 1 while running' },
          { tag: 'RESET_PB', label: 'RESET', device: 'pb', wiring: 'NO', color: 'green', key: 'r', desc: 'momentary pushbutton, NO · 1 while held' }
        ],
        outputs: [{ tag: 'SERVICE_LAMP', label: 'Service', show: 'lamp', color: 'amber', desc: 'amber service reminder lamp' }]
      },
      brief: '<p class="goal"><b>Goal:</b> add up the time <code>MOTOR_RUN</code> is ON. After <b>10 seconds</b> of total runtime (example), turn on <code>SERVICE_LAMP</code>. The lamp must stay on when the motor stops. <code>RESET_PB</code> clears the timer and the lamp. <i>Short names: RTO = Retentive Timer On, RES = Reset, XIC = Examine If Closed, OTE = Output Energize, DN = Done bit, NO = Normally Open.</i></p>' +
        '<table class="iotable"><tr><th>Tag</th><th>What it is</th></tr>' +
        '<tr><td><code>MOTOR_RUN</code></td><td>TRUE (1) while the motor is running. Use the switch to simulate it.</td></tr>' +
        '<tr><td><code>RESET_PB</code></td><td>Reset pushbutton. Bit 1 while held.</td></tr>' +
        '<tr><td><code>T1</code></td><td>Retentive timer (RTO), preset <b>10 s</b> (10000 ms).</td></tr>' +
        '<tr><td><code>T1.EN / TT / DN</code></td><td>Enable bit / Timer Timing bit / Done bit.</td></tr>' +
        '<tr><td><code>SERVICE_LAMP</code></td><td>Amber lamp that says service is due.</td></tr></table>',
      checks: [
        { id: 'idle', title: 'Idle: service lamp is OFF before the motor runs', steps: [
          { label: 'Motor OFF', set: {}, expect: { SERVICE_LAMP: false, 'T1.ACC': 0 }, ms: 500 }] },
        { id: 'pause', title: 'Motor stops: the timer holds its accumulated time', steps: [
          { label: 'Motor ON for 4 s', set: { MOTOR_RUN: true }, expect: { 'T1.ACC': 4000, SERVICE_LAMP: false }, ms: 4000 },
          { label: 'Motor OFF for 3 s', set: { MOTOR_RUN: false }, expect: { 'T1.ACC': 4000, 'T1.TT': false, SERVICE_LAMP: false }, ms: 3000 }] },
        { id: 'total', title: 'Service lamp turns ON after 10 s of total runtime', steps: [
          { label: 'First run: 4 s', set: { MOTOR_RUN: true }, expect: { SERVICE_LAMP: false }, ms: 4000 },
          { label: 'Pause: 2 s', set: { MOTOR_RUN: false }, expect: {}, ms: 2000 },
          { label: 'Second run: 5.5 s (9.5 s total)', set: { MOTOR_RUN: true }, expect: { SERVICE_LAMP: false }, ms: 5500 },
          { label: 'Wait for SERVICE_LAMP', set: { MOTOR_RUN: true }, waitFor: { tag: 'SERVICE_LAMP', val: true, maxMs: 6000, minTotal: 9800, maxTotal: 10500, offset: 9500 } }] },
        { id: 'hold', title: 'Service lamp stays ON after the motor stops', steps: [
          { label: 'Motor ON for 10.5 s', set: { MOTOR_RUN: true }, expect: { SERVICE_LAMP: true, 'T1.DN': true }, ms: 10500, setup: true },
          { label: 'Motor OFF for 2 s', set: { MOTOR_RUN: false }, expect: { SERVICE_LAMP: true, 'T1.DN': true, 'T1.ACC': 10000 }, ms: 2000 }] },
        { id: 'reset', title: 'RESET_PB clears the finished timer and turns the lamp OFF', steps: [
          { label: 'Motor ON for 10.5 s', set: { MOTOR_RUN: true }, expect: { SERVICE_LAMP: true }, ms: 10500, setup: true },
          { label: 'Motor OFF', set: { MOTOR_RUN: false }, expect: { SERVICE_LAMP: true }, ms: 500 },
          { label: 'Hold RESET_PB', set: { RESET_PB: true }, expect: { SERVICE_LAMP: false, 'T1.DN': false, 'T1.ACC': 0 }, ms: 300 },
          { label: 'Release RESET_PB', set: { RESET_PB: false }, expect: { SERVICE_LAMP: false, 'T1.ACC': 0 }, ms: 500 }] },
        { id: 'again', title: 'Reset clears a partial count, and the next count starts fresh', steps: [
          { label: 'Motor ON for 3 s', set: { MOTOR_RUN: true }, expect: { 'T1.ACC': 3000 }, ms: 3000 },
          { label: 'Motor OFF, hold RESET_PB', set: { MOTOR_RUN: false, RESET_PB: true }, expect: { 'T1.ACC': 0, SERVICE_LAMP: false }, ms: 300 },
          { label: 'Release RESET_PB, motor ON for 8 s', set: { MOTOR_RUN: true, RESET_PB: false }, expect: { 'T1.ACC': 8000, SERVICE_LAMP: false }, ms: 8000 },
          { label: 'Motor ON for 2.5 s more', set: { MOTOR_RUN: true }, expect: { 'T1.ACC': 10000, SERVICE_LAMP: true }, ms: 2500 }] }
      ],
      hints: {
        idle: 'The service lamp should be OFF and the timer at 0 before the motor starts. Drive <code>SERVICE_LAMP</code> from <code>XIC T1.DN</code>, and drive the <b>RTO</b> from <code>XIC MOTOR_RUN</code>.',
        pause: (a) => timerHint(a) || 'After 4 s of running and 3 s stopped, <code>T1.ACC</code> should still be 4000 ms. Check that <code>XIC MOTOR_RUN</code> drives <b>RTO T1</b> with a preset of <b>10 s</b>.',
        total: (a) => timerHint(a) || 'The lamp must turn ON after <b>10 s</b> of total runtime. Your timer preset is ' + a.timers[0].preset + ' ms. Set <b>10 s</b> (10000 ms) and drive <code>SERVICE_LAMP</code> from <code>XIC T1.DN</code>.',
        hold: (a) => timerHint(a) || 'The service lamp must stay ON after the motor stops. Drive it from <code>XIC T1.DN</code> only.',
        reset: (a) => timerHint(a) || (!hasReset(a) ? 'No reset found for <code>T1</code>. Add a rung <code>XIC RESET_PB → RES T1</code>.' : 'Pressing RESET_PB should clear <code>T1</code> and turn the lamp OFF. Use <code>XIC RESET_PB → RES T1</code> and drive the lamp from <code>XIC T1.DN</code>.'),
        again: (a) => timerHint(a) || (!hasReset(a) ? 'Add <code>XIC RESET_PB → RES T1</code> to clear the timer.' : 'RES must clear the timer at any time, even before it finishes. After you release RESET_PB, the timer should count from 0 again.')
      },
      lint: (a) => {
        const l = [], seen = {};
        if (a.timers.some((t) => t.preset === 0)) l.push('A timer has a preset of 0 — it is done at once.');
        if (a.timers.length > 1) l.push('This exercise uses one timer, <code>T1</code>. Extra timers with the same name overwrite each other.');
        if (a.timers.some((t) => t.type === 'RTO') && !hasReset(a)) l.push('The RTO has no <code>RES T1</code>, so it can never be cleared.');
        a.coils.forEach((c) => { if (c.tag && (c.type || 'OTE') === 'OTE') seen[c.tag] = (seen[c.tag] || 0) + 1; });
        Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil").'); });
        return l;
      },
      solution: SERVICE_10S,
      broken: BROKEN,
      solTitle: 'Solution: service reminder with an RTO and RES',
      solHTML: '<ul class="why-list"><li><b>Rung 1:</b> <code>XIC MOTOR_RUN</code> → <code>RTO T1</code> with preset <b>10 s</b> (10000 ms).</li><li><b>Rung 2:</b> <code>XIC RESET_PB</code> → <code>RES T1</code>.</li><li><b>Rung 3:</b> <code>XIC T1.DN</code> → <code>OTE SERVICE_LAMP</code>.</li><li>The RTO adds up runtime across pauses. RES clears everything.</li></ul>',
      solNote: 'Shown with the motor OFF and the reset button released.',
      solPhys: { MOTOR_RUN: false, RESET_PB: false },
      okTail: 'your service reminder works!',
      next: 'Lesson complete. Next up: <b>Lesson 12 — Project: conveyor start warning horn</b>.'
    }
  }
};
