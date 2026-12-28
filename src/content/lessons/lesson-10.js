/* Lesson 10 — Timers II: TOF off-delay.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: export default { n, id, title, slides, quiz, build }.
   Uses the TOF instruction added to the scan engine for this lesson, the embedded timer-preset calculator,
   an event-driven choice mini-quiz and a static inline SVG timing diagram.
   Build = data scenario l10-fan-rundown (HEATER_SW switch → TOF T1 5 s → T1.DN → FAN; waitFor timing check). */
const HEATER_SW = { tag: 'HEATER_SW', label: 'Heater', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' };
const FAN = { tag: 'FAN', label: 'Fan', show: 'motor' };
const EN_LAMP = { tag: 'EN_LAMP', label: 'EN lamp', show: 'lamp', color: 'green' };
const COOL_LAMP = { tag: 'COOL_LAMP', label: 'Cooling lamp', show: 'lamp', color: 'amber' };
const DONE_LAMP = { tag: 'DONE_LAMP', label: 'Cooled lamp', show: 'lamp', color: 'green' };

const TOF_FAN_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TOF:T1:5s'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:FAN'] }
];
const TON_FAN_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TON:T1:5s'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:FAN'] }
];
const TOF_ONLY_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TOF:T1:5s'] }
];
const TOF_EN_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TOF:T1:5s'] },
  { logic: ['XIC:T1.EN'], outputs: ['OTE:EN_LAMP'] }
];
const TOF_TT_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TOF:T1:5s'] },
  { logic: ['XIC:T1.TT'], outputs: ['OTE:COOL_LAMP'] }
];
const TOF_NOT_DN_5S = [
  { logic: ['XIC:HEATER_SW'], outputs: ['TOF:T1:5s'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:FAN'] },
  { logic: ['XIO:T1.DN'], outputs: ['OTE:DONE_LAMP'] }
];

const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

/* Crisp, static, dark-theme SVG timing diagram (zero timers; uses shared design tokens). t = 0..12 s, x = 96 + t*36. */
const X = (t) => 96 + t * 36;
const TIMING_SVG =
  '<svg viewBox="0 0 560 225" width="100%" role="img" aria-label="TOF timing diagram: the fan stays on for 5 seconds after the heater turns off, and a restart resets the off-delay" style="display:block;max-width:560px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;margin:8px 0 10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">' +
  '<g stroke="var(--line)" stroke-width="1" stroke-dasharray="3,3">' +
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((t) => '<line x1="' + X(t) + '" y1="16" x2="' + X(t) + '" y2="196"/>').join('') +
  '</g>' +
  '<g font-size="11" fill="var(--text)">' +
  '<text x="12" y="38">HEATER_SW</text>' +
  '<text x="12" y="76">T1.EN</text>' +
  '<text x="12" y="114">T1.TT</text>' +
  '<text x="12" y="152">T1.DN (= FAN)</text>' +
  '<text x="12" y="188">T1.ACC</text>' +
  '</g>' +
  /* HEATER_SW: ON 1-3, OFF 3-6 (full 3 s rundown? no: 5 s preset -> off at 8) */
  '<polyline fill="none" stroke="var(--cyan)" stroke-width="2.5" points="' + X(0) + ',42 ' + X(1) + ',42 ' + X(1) + ',24 ' + X(3) + ',24 ' + X(3) + ',42 ' + X(9) + ',42 ' + X(9) + ',24 ' + X(10) + ',24 ' + X(10) + ',42 ' + X(12) + ',42"/>' +
  /* T1.EN mirrors HEATER_SW */
  '<polyline fill="none" stroke="var(--green)" stroke-width="2.5" points="' + X(0) + ',80 ' + X(1) + ',80 ' + X(1) + ',62 ' + X(3) + ',62 ' + X(3) + ',80 ' + X(9) + ',80 ' + X(9) + ',62 ' + X(10) + ',62 ' + X(10) + ',80 ' + X(12) + ',80"/>' +
  /* T1.TT: ON 3-8 (off-delay running), ON 10-12 (restarted off-delay, still running at 12) */
  '<polyline fill="none" stroke="var(--amber)" stroke-width="2.5" points="' + X(0) + ',118 ' + X(3) + ',118 ' + X(3) + ',100 ' + X(8) + ',100 ' + X(8) + ',118 ' + X(10) + ',118 ' + X(10) + ',100 ' + X(12) + ',100"/>' +
  /* T1.DN: ON 1-8, ON 9-12 */
  '<polyline fill="none" stroke="var(--green)" stroke-width="2.5" points="' + X(0) + ',156 ' + X(1) + ',156 ' + X(1) + ',138 ' + X(8) + ',138 ' + X(8) + ',156 ' + X(9) + ',156 ' + X(9) + ',138 ' + X(12) + ',138"/>' +
  /* ACC: 0 until 3, ramp 3->8 to PRE, hold 8-9, 0 at 9, ramp 10->12 (2 s of 5) */
  '<line x1="' + X(0) + '" y1="170" x2="' + X(12) + '" y2="170" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4,4"/>' +
  '<text x="' + (X(12) - 4) + '" y="167" font-size="9" fill="var(--muted)" text-anchor="end">PRE 5 s</text>' +
  '<polyline fill="none" stroke="var(--text)" stroke-width="2.2" points="' + X(0) + ',192 ' + X(3) + ',192 ' + X(8) + ',170 ' + X(9) + ',170 ' + X(9) + ',192 ' + X(10) + ',192 ' + X(12) + ',183.2"/>' +
  '<text x="' + X(2) + '" y="14" font-size="9.5" fill="var(--green)" text-anchor="middle">heater ON</text>' +
  '<text x="' + X(5.5) + '" y="14" font-size="9.5" fill="var(--amber)" text-anchor="middle">5 s off-delay</text>' +
  '<text x="' + X(9.5) + '" y="14" font-size="9.5" fill="var(--cyan)" text-anchor="middle">restart</text>' +
  '<g font-size="10" fill="var(--muted)" text-anchor="middle">' +
  [0, 2, 4, 6, 8, 10, 12].map((t) => '<text x="' + X(t) + '" y="213">' + t + ' s</text>').join('') +
  '</g>' +
  '</svg>';

export default {
  n: 10,
  id: 'lesson-10',
  title: 'Timers II: TOF off-delay',
  subtitle: 'Keep something running for a while after the signal goes away — like a fan that cools a heater.',
  minutes: 25,
  objectives: [
    'Explain what a TOF (Timer Off-Delay) does and how it differs from a TON.',
    'Read the TOF bits EN, TT and DN, and know when ACC counts.',
    'Predict what happens when the signal comes back ON during the off-delay.',
    'Build a fan run-down: the fan runs while the heater is on and for 5 s after it turns off.'
  ],
  terms: ['tof', 'off-delay', 'run-down', 'ton', 'pre', 'acc', 'en', 'tt', 'dn', 'timing-diagram'],
  slides: [
    /* 1. Welcome */
    {
      id: 'welcome', type: 'intro', short: 'Welcome',
      title: 'Keep it running after the signal goes away',
      lead: 'Lesson 9 used a [[TON]] to wait <b>before</b> turning something on. This lesson does the opposite. A [[TOF]] (Timer Off-Delay) keeps something on for a while <b>after</b> its signal turns off.',
      keyPoints: [
        'Flip <code>HEATER_SW</code> ON. The <code>FAN</code> starts right away.',
        'Flip <code>HEATER_SW</code> OFF. The fan keeps running for <b>5 seconds</b>, then stops.',
        'That extra 5 seconds is called a [[run-down]]. It lets the fan cool the heater.'
      ],
      widget: {
        type: 'ladder',
        caption: 'Two rungs: <code>HEATER_SW</code> feeds a <code>TOF</code> timer <code>T1</code> (5 s). <code>T1.DN</code> drives the <code>FAN</code>.',
        rungs: TOF_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.EN', 'T1.TT', 'T1.DN', 'FAN'],
        tryIt: ['Flip <b>Heater</b> ON. The fan starts at once.', 'Flip <b>Heater</b> OFF. Watch <code>ACC</code> climb to <code>5.0 s</code> while the fan keeps running.', 'At <code>5.0 s</code>, <code>T1.DN</code> turns 0 and the fan stops.'],
        challenge: { text: 'Turn the heater ON, then OFF, and watch the fan keep running during the 5 s run-down (<b>T1.TT = 1</b>).', expect: { 'T1.TT': true, FAN: true }, doneText: 'There it is! The heater is off, but the fan is still running.' }
      }
    },

    /* 2. Recap TON vs the new need */
    {
      id: 'ton-recap', type: 'concept', short: 'TON recap',
      title: 'Why a TON cannot do this job',
      lead: 'A [[TON]] waits before it acts, and it resets the moment its rung goes FALSE. So a TON cannot keep a fan running after the heater turns off.',
      usedFor: 'Choosing the right timer. Use a TON for “wait, then turn on”. Use a TOF for “stay on, then turn off later”.',
      analogy: 'A TON is like a microwave: it starts after you press the button and stops the moment you open the door. A bathroom fan is different. It keeps going for a while after you leave.',
      dos: ['Ask first: should the delay happen at the <b>start</b> or at the <b>end</b>?'],
      donts: ['Don’t try to force a TON to hold an output after its rung drops. It resets to 0.'],
      terms: ['ton', 'tof'],
      widget: {
        type: 'ladder',
        caption: 'This is the same fan, but with a <b>TON</b>. Flip the heater ON and wait. Then flip it OFF.',
        rungs: TON_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.TT', 'T1.DN', 'FAN'],
        tryIt: ['Flip <b>Heater</b> ON. The fan waits 5 s before it starts. That is too late.', 'Flip <b>Heater</b> OFF. The fan stops at once and <code>ACC</code> resets. There is no run-down.'],
        challenge: { text: 'Flip the heater ON and wait until the TON finishes (<b>T1.DN = 1</b>).', expect: { 'T1.DN': true, FAN: true }, doneText: 'See? With a TON the fan starts late and stops as soon as the heater turns off.' }
      }
    },

    /* 3. TOF symbol */
    {
      id: 'tof', type: 'symbol', short: 'TOF symbol', symbol: 'TOF',
      title: 'The TOF box (Timer Off-Delay)',
      abbr: [['TOF', 'Timer Off-Delay']],
      lead: 'A [[TOF]] is a timer box. It sits at the right end of a [[rung]], just like a [[coil]] or a TON. It has the same two numbers inside: [[PRE]] and [[ACC]].',
      usedFor: 'Keeping an output ON for a set time after its input turns OFF: cooling fans, pump run-downs, lights that stay on after you leave.',
      analogy: 'Like the light inside a car. It stays on for a few seconds after you close the door, then fades out.',
      dos: ['Put a TOF in the output slot at the right end of a rung.', 'Give each timer its own [[tag]], like <code>T1</code>.'],
      donts: ['Don’t mix up the letters. <b>TON</b> = on-delay. <b>TOF</b> = off-delay.', 'Don’t put two timers with the same tag <code>T1</code> in one program.'],
      terms: ['tof', 'pre', 'acc', 'tag'],
      note: 'Some brands call this: <b>off-delay timer</b> (IEC 61131-3).',
      widget: {
        type: 'ladder',
        caption: 'One rung with just <code>HEATER_SW</code> and a 5-second <code>TOF</code>. Watch the bits under the rung.',
        rungs: TOF_ONLY_5S,
        inputs: [HEATER_SW],
        outputs: [],
        showBits: ['HEATER_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Heater</b> ON. <code>T1.DN</code> turns 1 right away. <code>ACC</code> stays at <code>0.0 s</code>.', 'Flip <b>Heater</b> OFF. Now <code>ACC</code> starts counting.', 'At <code>5.0 s</code>, <code>T1.DN</code> turns 0.'],
        challenge: { text: 'Turn the heater ON, then OFF, and catch <b>T1.TT = 1</b> while the off-delay counts.', expect: { 'T1.TT': true }, doneText: 'Good! The TOF only counts after its rung turns OFF.' }
      }
    },

    /* 4. DN turns on immediately */
    {
      id: 'dn-on', type: 'concept', short: 'DN turns on',
      title: 'T1.DN turns ON as soon as the rung is TRUE',
      abbr: [['DN', 'Done bit']],
      lead: 'On a TOF, the [[done bit|dn]] <code>T1.DN</code> turns ON the moment the timer’s rung turns TRUE. There is no wait at the start.',
      usedFor: 'Starting the fan, pump or light right away, together with the machine that needs it.',
      analogy: 'Like a stairwell light that comes on the instant you press the button. The delay only matters later, when you leave.',
      dos: ['Use <code>XIC T1.DN</code> on the rung that drives the output you want to keep on.'],
      donts: ['Don’t expect a TOF to delay the start. For a delayed start, use a [[TON]].'],
      terms: ['dn', 'tof', 'ton', 'xic'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.DN</code> drives the <code>FAN</code>. Flip the heater ON and watch the fan.',
        rungs: TOF_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.DN', 'FAN'],
        tryIt: ['Flip <b>Heater</b> ON. The fan starts immediately.', 'Notice <code>ACC</code> stays at <code>0.0 s</code> while the heater is ON.'],
        challenge: { text: 'Turn the heater ON and start the <b>FAN</b> right away.', expect: { HEATER_SW: true, 'T1.DN': true, FAN: true }, doneText: 'Instant! A TOF turns DN on as soon as its rung is TRUE.' }
      }
    },

    /* 5. The off-delay */
    {
      id: 'off-delay', type: 'concept', short: 'Off-delay',
      title: 'The off-delay: DN stays ON after the rung goes FALSE',
      lead: 'When the TOF’s rung turns FALSE, <code>T1.DN</code> does <b>not</b> turn off yet. It stays ON for the preset time. Only then does it turn OFF. This wait is the [[off-delay]].',
      usedFor: 'A fan [[run-down]] after a heater or motor stops, a pump that clears a pipe, or a light that stays on after a door closes.',
      analogy: 'Like a bathroom extractor fan with a run-on timer. You switch the light off, and the fan keeps humming for a few minutes.',
      dos: ['Set [[PRE]] to the run-down time you need. Here it is 5 s, as an example.'],
      donts: ['Don’t use a TOF for a safety stop. Real safety functions use certified hardware, not a PLC timer.'],
      terms: ['off-delay', 'run-down', 'dn', 'pre'],
      widget: {
        type: 'ladder',
        caption: 'Turn the heater ON, then OFF. Count how long the fan keeps running.',
        rungs: TOF_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.TT', 'T1.DN', 'FAN'],
        tryIt: ['Flip <b>Heater</b> ON, then OFF.', 'The fan keeps running while <code>ACC</code> climbs.', 'After 5 s the fan stops.'],
        challenge: { text: 'Turn the heater OFF and catch the fan still running (<b>HEATER_SW = 0</b>, <b>FAN = 1</b>).', expect: { HEATER_SW: false, FAN: true, 'T1.TT': true }, doneText: 'That is the off-delay: heater OFF, fan still ON.' }
      }
    },

    /* 6. ACC */
    {
      id: 'acc', type: 'concept', short: 'ACC counts',
      title: 'ACC counts only while the rung is FALSE',
      abbr: [['ACC', 'Accumulated value'], ['PRE', 'Preset']],
      lead: 'A TOF’s [[ACC]] is held at 0 while its rung is TRUE. It starts counting up when the rung turns FALSE. It stops at [[PRE]].',
      usedFor: 'Checking how much run-down time has passed while you troubleshoot.',
      analogy: 'Like a parking meter that only ticks after you drive away. While you are parked, it waits at zero.',
      dos: ['Watch <code>T1.ACC</code> on the timer box to see the run-down progress.', 'Check the unit: <code>5 s</code> = <code>5000 ms</code>.'],
      donts: ['Don’t expect ACC to climb while the heater is ON. A TOF counts only after the rung drops.'],
      terms: ['acc', 'pre', 'ms', 'tof'],
      widget: {
        type: 'calc',
        calc: 'timer-preset',
        options: { tag: 'T1' },
        caption: 'Timer preset calculator. Work out the preset for a <b>5 s</b> run-down (example value).',
        tryIt: ['Type <b>5</b> in Desired time. At a 0.01 s time base, <code>T1.PRE = 500</code>.', 'Switch the time base to <b>0.001 s (1 ms)</b>. Now <code>T1.PRE = 5000</code>.', 'Press <b>Reset</b> to go back to the example.']
      }
    },

    /* 7. EN */
    {
      id: 'en-bit', type: 'concept', short: 'T1.EN',
      title: 'T1.EN — the Enable bit follows the rung',
      abbr: [['EN', 'Enable bit']],
      lead: '[[T1.EN|en]] is ON while the TOF’s rung is TRUE, just like on a TON. When the rung turns FALSE, EN turns OFF right away, even while DN is still ON.',
      usedFor: 'Showing that the heater (or other input) is ON right now.',
      analogy: 'Like the power switch on a heater. It is off as soon as you flip it, even though the fan is still cooling.',
      dos: ['Use <code>T1.EN</code> to show “the input is ON now”.'],
      donts: ['Don’t drive the fan from <code>T1.EN</code>. The fan would stop the moment the heater turns off, with no run-down.'],
      terms: ['en', 'dn', 'tof'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.EN</code> drives <code>EN_LAMP</code>. Compare it with the heater switch.',
        rungs: TOF_EN_5S,
        inputs: [HEATER_SW],
        outputs: [EN_LAMP],
        showBits: ['HEATER_SW', 'T1.EN', 'T1.DN', 'EN_LAMP'],
        tryIt: ['Flip <b>Heater</b> ON. <code>EN_LAMP</code> and <code>T1.DN</code> both turn 1.', 'Flip <b>Heater</b> OFF. <code>EN_LAMP</code> goes out at once, but <code>T1.DN</code> stays 1 for 5 s.'],
        challenge: { text: 'Turn the heater OFF and catch <b>T1.EN = 0</b> while <b>T1.DN = 1</b>.', expect: { 'T1.EN': false, 'T1.DN': true, 'T1.TT': true }, doneText: 'Right! EN follows the rung. DN stays on during the off-delay.' }
      }
    },

    /* 8. TT */
    {
      id: 'tt-bit', type: 'concept', short: 'T1.TT',
      title: 'T1.TT — ON only while the off-delay is counting',
      abbr: [['TT', 'Timer Timing bit']],
      lead: '[[T1.TT|tt]] is ON only while a TOF is counting its off-delay. That means the rung is FALSE and <code>ACC</code> has not reached <code>PRE</code> yet.',
      usedFor: 'A “cooling down” lamp that glows only during the run-down.',
      analogy: 'Like the “cooling” light on an oven. It glows after you switch the oven off, until the fan finishes.',
      dos: ['Use <code>T1.TT</code> for something that should run <b>only during</b> the run-down.'],
      donts: ['Don’t use <code>T1.TT</code> to drive the fan. It is OFF while the heater is ON, so the fan would not start with the heater.'],
      terms: ['tt', 'acc', 'pre', 'tof'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.TT</code> drives the amber <code>COOL_LAMP</code>.',
        rungs: TOF_TT_5S,
        inputs: [HEATER_SW],
        outputs: [COOL_LAMP],
        showBits: ['HEATER_SW', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Heater</b> ON. The cooling lamp stays OFF.', 'Flip <b>Heater</b> OFF. The cooling lamp glows while <code>ACC</code> climbs.', 'At <code>5.0 s</code> it goes out.'],
        challenge: { text: 'Make the <b>Cooling lamp</b> glow by starting the off-delay.', expect: { 'T1.TT': true, COOL_LAMP: true }, doneText: 'Nice! T1.TT is 1 only during the off-delay.' }
      }
    },

    /* 9. DN off + XIO */
    {
      id: 'after-rundown', type: 'concept', short: 'After run-down',
      title: 'When the off-delay ends, DN turns OFF',
      lead: 'When <code>ACC</code> reaches <code>PRE</code>, <code>T1.DN</code> turns OFF. It stays OFF until the rung turns TRUE again. An [[XIO]] contact on <code>T1.DN</code> can show “run-down finished”.',
      usedFor: 'A “cooled” or “ready” lamp, or allowing the next step after a run-down.',
      analogy: 'Like a laptop fan that finally goes quiet. The quiet tells you it has cooled down.',
      dos: ['Remember: at power-up, before the rung has ever been TRUE, a TOF’s DN is OFF.'],
      donts: ['Don’t forget that <code>XIO T1.DN</code> is also TRUE before the heater has ever been on.'],
      terms: ['dn', 'xio', 'acc', 'pre'],
      widget: {
        type: 'ladder',
        caption: '<code>XIC T1.DN</code> drives the <code>FAN</code>. <code>XIO T1.DN</code> drives the <code>DONE_LAMP</code>.',
        rungs: TOF_NOT_DN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN, DONE_LAMP],
        showBits: ['HEATER_SW', 'T1.DN', 'FAN', 'DONE_LAMP'],
        tryIt: ['At the start, the cooled lamp is ON because DN is 0.', 'Flip <b>Heater</b> ON, then OFF. The fan runs for 5 s.', 'When the fan stops, the cooled lamp turns ON again.'],
        challenge: { text: 'Run the heater, turn it OFF, and wait until the run-down ends (<b>FAN</b> stopped, <b>ACC</b> at 5 s).', expect: { 'T1.DN': false, DONE_LAMP: true, 'T1.ACC': 5000 }, doneText: 'Done! After 5 s, DN turns OFF and the cooled lamp comes back.' }
      }
    },

    /* 10. Restart */
    {
      id: 'restart', type: 'concept', short: 'Restart',
      title: 'Turning the rung TRUE again restarts the off-delay',
      lead: 'If the rung turns TRUE again during the off-delay, the TOF resets <code>ACC</code> to 0. <code>T1.DN</code> stays ON. The next time the rung turns FALSE, the full off-delay starts again.',
      usedFor: 'A heater that is switched off and back on quickly. The fan keeps running and gets a fresh full run-down.',
      analogy: 'Like a motion-sensor light. If you move again before it turns off, the countdown starts over.',
      dos: ['Expect a full new run-down every time the input turns off.'],
      donts: ['Don’t expect the TOF to “remember” time from an earlier run-down. It starts from 0 each time.'],
      terms: ['tof', 'acc', 'dn'],
      widget: {
        type: 'ladder',
        caption: 'Start a run-down, then turn the heater back ON before 5 s is up.',
        rungs: TOF_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.TT', 'T1.DN', 'FAN'],
        tryIt: ['Flip <b>Heater</b> ON, then OFF. Watch <code>ACC</code> climb.', 'Before 5 s, flip <b>Heater</b> ON again. <code>ACC</code> jumps back to <code>0.0 s</code>. The fan never stopped.', 'Flip <b>Heater</b> OFF again. The fan runs for a full 5 s.'],
        challenge: { text: 'Start a run-down, then turn the heater back ON so <b>ACC</b> resets while the fan stays on.', expect: { HEATER_SW: true, 'T1.DN': true, FAN: true, 'T1.ACC': 0 }, doneText: 'Reset! Turning the rung TRUE again clears ACC and keeps DN on.' }
      }
    },

    /* 11. Timing diagram */
    {
      id: 'timing-diagram', type: 'concept', short: 'Timing chart',
      title: 'See the off-delay on a timing diagram',
      lead: 'A [[timing diagram|timing-diagram]] stacks signals over time. Read it left to right. It shows when each TOF bit is ON.',
      body: TIMING_SVG +
        '<ul class="why-list"><li><b>1–3 s:</b> heater ON. <code>EN</code> and <code>DN</code> are 1. <code>ACC</code> stays 0.</li>' +
        '<li><b>3–8 s:</b> heater OFF. <code>TT</code> is 1 and <code>DN</code> stays 1 while <code>ACC</code> climbs to 5 s.</li>' +
        '<li><b>8 s:</b> <code>ACC</code> reaches <code>PRE</code>. <code>DN</code> and <code>TT</code> turn 0. The fan stops.</li>' +
        '<li><b>9–10 s:</b> heater ON again, then OFF. A new off-delay starts.</li></ul>',
      usedFor: 'Checking timer behaviour on paper or in a manual before you test on a machine.',
      analogy: 'Like a music timeline: each line is one instrument, and you can see who plays when.',
      dos: ['Follow one vertical line down to see all the bits at the same moment.'],
      donts: ['Don’t read <code>DN</code> like a TON. On a TOF, DN is ON during the count, not after it.'],
      terms: ['timing-diagram', 'en', 'tt', 'dn', 'acc']
    },

    /* 12. Choice: TON or TOF */
    {
      id: 'ton-or-tof', type: 'concept', short: 'TON or TOF?',
      title: 'Pick the right timer for the job',
      lead: 'Before you build, decide for each job: does it need a [[TON]] (delay before ON) or a [[TOF]] (stay ON after OFF)?',
      usedFor: 'Choosing the timer before you place it on a rung.',
      analogy: 'Like choosing between a kettle that clicks off when it boils, and a fan that keeps going after you switch it off.',
      dos: ['Ask: “When should the delay happen — at the start or at the end?”'],
      donts: ['Don’t pick by the output name. Pick by when the delay happens.'],
      terms: ['ton', 'tof', 'off-delay'],
      widget: {
        type: 'choice',
        caption: 'Tap the best timer for each job.',
        items: [
          { prompt: 'A fan keeps running for 5 s <b>after</b> a heater turns off.', options: [
            { label: 'TOF', ok: true, why: 'Right! The fan stays on after the signal goes away. That is an off-delay.' },
            { label: 'TON', ok: false, why: 'A TON waits before turning on, and resets when its rung goes FALSE.' }] },
          { prompt: 'A warning horn sounds for 3 s <b>before</b> a conveyor starts.', options: [
            { label: 'TON', ok: true, why: 'Right! Wait first, then start. That is an on-delay.' },
            { label: 'TOF', ok: false, why: 'A TOF turns on right away and delays turning off.' }] },
          { prompt: 'A stairwell light stays on for 2 minutes <b>after</b> the last person leaves.', options: [
            { label: 'TOF', ok: true, why: 'Right! It stays on after the signal is gone.' },
            { label: 'TON', ok: false, why: 'A TON would turn the light off as soon as the signal goes away.' }] },
          { prompt: 'Ignore a sensor blip shorter than 0.5 s.', options: [
            { label: 'TON', ok: true, why: 'Right! A TON only turns DN on if the signal stays on for the full time (debounce, Lesson 9).' },
            { label: 'TOF', ok: false, why: 'A TOF turns DN on at once, so a short blip would still get through.' }] }
        ],
        challenge: { text: 'Pick the right timer for all 4 jobs.', doneText: '4 out of 4! You can tell an on-delay from an off-delay.' }
      }
    },

    /* 13. Common mistakes */
    {
      id: 'mistakes', type: 'concept', short: 'Mistakes',
      title: 'Common TOF mistakes',
      lead: 'Most TOF bugs come from treating it like a TON, or from using the wrong bit to drive the output.',
      body: '<table class="abbr-table"><tr><th>Mistake</th><th>What you see</th><th>Fix</th></tr>' +
        '<tr><td>Using a <code>TON</code></td><td>Fan starts late and stops with the heater</td><td>Use a <code>TOF</code></td></tr>' +
        '<tr><td>Fan driven by <code>T1.EN</code></td><td>Fan stops the moment the heater turns off</td><td>Drive the fan from <code>T1.DN</code></td></tr>' +
        '<tr><td>Fan driven by <code>T1.TT</code></td><td>Fan runs only during the run-down</td><td>Drive the fan from <code>T1.DN</code></td></tr>' +
        '<tr><td>Wrong unit</td><td>5 ms instead of 5 s</td><td>Check <code>s</code> vs <code>ms</code></td></tr></table>',
      usedFor: 'Troubleshooting a run-down that is too short, missing, or starts late.',
      analogy: 'Like plugging headphones into the wrong socket: everything is connected, but you hear nothing at the right time.',
      dos: ['Drive the run-down output from <code>XIC T1.DN</code>.'],
      donts: ['Don’t use a TOF to delay a safety stop. Safety functions need certified hardware.'],
      terms: ['tof', 'ton', 'en', 'tt', 'dn'],
      widget: {
        type: 'ladder',
        flip: ['T1.DN'],
        caption: 'Tap the <code>T1.DN</code> contact to flip it to <code>XIO</code>. Watch what the fan does. Tap again to fix it.',
        rungs: TOF_FAN_5S,
        inputs: [HEATER_SW],
        outputs: [FAN],
        showBits: ['HEATER_SW', 'T1.DN', 'FAN'],
        tryIt: ['Tap the <code>T1.DN</code> contact to make it <code>XIO</code>. Now the fan runs only when DN is 0.', 'Flip the heater ON. The fan stops. That is backwards.', 'Tap the contact again to go back to <code>XIC</code>.'],
        challenge: { text: 'Flip the <code>T1.DN</code> contact to <code>XIO</code> and see the backwards fan.', flipped: true, doneText: 'Seen it! With XIO T1.DN the fan runs when it should be stopped. Keep it XIC.' }
      }
    },

    /* 14. Recap */
    {
      id: 'recap', type: 'summary', short: 'Recap',
      title: 'What you learned',
      lead: 'You can now read and use a [[TOF]] off-delay timer.',
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>TOF</td><td>Timer Off-Delay</td></tr>' +
        '<tr><td>TON</td><td>Timer On-Delay</td></tr>' +
        '<tr><td>PRE</td><td>Preset (off-delay time)</td></tr>' +
        '<tr><td>ACC</td><td>Accumulated value (time counted so far)</td></tr>' +
        '<tr><td>EN</td><td>Enable bit (rung is TRUE)</td></tr>' +
        '<tr><td>TT</td><td>Timer Timing bit (off-delay counting)</td></tr>' +
        '<tr><td>DN</td><td>Done bit (ON while rung TRUE and during the off-delay)</td></tr></table>' + NEXT_SEE,
      keyPoints: [
        '<b>TOF</b>: <code>DN</code> turns ON as soon as the rung is TRUE.',
        'When the rung turns FALSE, <code>ACC</code> counts up and <code>DN</code> stays ON for <code>PRE</code>.',
        'When <code>ACC</code> reaches <code>PRE</code>, <code>DN</code> turns OFF.',
        '<code>EN</code> follows the rung. <code>TT</code> is ON only during the off-delay.',
        'Turning the rung TRUE again resets <code>ACC</code> to 0 and keeps <code>DN</code> ON.',
        'Next: take the 8-question quiz (7 to pass), then build <b>l10-fan-rundown</b>.'
      ],
      terms: ['tof', 'off-delay', 'run-down', 'ton', 'pre', 'acc', 'en', 'tt', 'dn', 'timing-diagram']
    }
  ],

  quiz: {
    questions: [
      { type: 'symbol', symbol: 'TOF', prompt: 'Which instruction is this symbol?', answer: 'TOF — Timer Off-Delay',
        wrong: ['TON — Timer On-Delay', 'OTL — Output Latch', 'OTE — Output Energize'],
        explain: 'A [[TOF]] box sits at the right end of a rung and is labelled <code>TOF</code>. A TON box looks the same but is labelled <code>TON</code>.' },
      { type: 'mcq', prompt: 'What does a <b>TOF</b> do?', answer: 'Keeps DN ON for the preset time after its rung goes FALSE',
        wrong: ['Turns DN ON after its rung has been TRUE for the preset time', 'Counts how many times its rung turns TRUE', 'Keeps ACC when its rung goes FALSE'],
        explain: 'A [[TOF]] turns <code>DN</code> ON right away. When the rung goes FALSE, <code>DN</code> stays ON for [[PRE]], then turns OFF.' },
      { type: 'mcq', prompt: 'A TOF <code>T1</code> has <code>PRE = 5 s</code>. <code>HEATER_SW</code> has been ON for 2 s. What is <code>T1.ACC</code>?',
        answer: '0 s — a TOF does not count while its rung is TRUE',
        wrong: ['2 s', '5 s', '3 s'],
        explain: 'A TOF holds [[ACC]] at 0 while its rung is TRUE. It only counts after the rung turns FALSE.' },
      { type: 'run', prompt: 'Rung: <code>XIC T1.DN → OTE FAN</code>. The heater turned OFF 2 s ago. The TOF preset is 5 s. Will <code>FAN</code> be ON?',
        rungs: [{ logic: ['XIC:T1.DN'], outputs: ['OTE:FAN'] }],
        bits: { 'T1.EN': 0, 'T1.TT': 1, 'T1.DN': 1, 'T1.ACC': 2000, FAN: 0 }, target: 'FAN', show: ['T1.EN', 'T1.TT', 'T1.DN', 'FAN'],
        explainYes: 'Right. During the off-delay, [[T1.DN|dn]] stays 1, so the fan keeps running.',
        explainNo: 'Look at <code>T1.DN</code>: it is still 1 during the 5 s off-delay, so the fan is ON.' },
      { type: 'run', prompt: 'Same rung. The heater turned OFF 6 s ago. The TOF preset is 5 s. Will <code>FAN</code> be ON?',
        rungs: [{ logic: ['XIC:T1.DN'], outputs: ['OTE:FAN'] }],
        bits: { 'T1.EN': 0, 'T1.TT': 0, 'T1.DN': 0, 'T1.ACC': 5000, FAN: 0 }, target: 'FAN', show: ['T1.EN', 'T1.TT', 'T1.DN', 'FAN'],
        explainYes: 'The off-delay ended at 5 s, so DN is 0.',
        explainNo: 'Right. After 5 s the off-delay is over. <code>T1.DN</code> is 0, so the fan is OFF.' },
      { type: 'mcq', prompt: 'During a TOF off-delay, which bit is ON?', answer: 'T1.TT (and T1.DN)',
        wrong: ['T1.EN only', 'None of them', 'T1.EN and T1.TT'],
        explain: 'During the off-delay the rung is FALSE, so [[EN|en]] is 0. [[TT|tt]] is 1 while counting, and [[DN|dn]] stays 1 until time is up.' },
      { type: 'mcq', prompt: 'A TOF is 3 s into a 5 s off-delay when its rung turns TRUE again. What happens?',
        answer: 'ACC resets to 0 and DN stays ON',
        wrong: ['ACC keeps counting to 5 s', 'DN turns OFF at once', 'ACC holds at 3 s'],
        explain: 'Turning the rung TRUE again resets a [[TOF]]: <code>ACC</code> goes back to 0 and <code>DN</code> stays ON. The next OFF starts a full new off-delay.' },
      { type: 'mcq', prompt: 'With a <b>0.01 s</b> time base, what preset gives a <b>5 second</b> off-delay?', answer: '500 counts',
        wrong: ['5 counts', '50 counts', '5000 counts'],
        explain: 'Preset = time ÷ [[time base|time-base]] = 5 ÷ 0.01 = <b>500 counts</b>. Check it with the calculator on slide 6.' }
    ]
  },

  build: {
    title: 'Fan run-down: keep the fan on 5 s after the heater stops',
    intro: '<p class="lesson-intro"><b>Lesson 10 build:</b> on <b>rung 1</b>, place <code>XIC HEATER_SW</code> driving <code>TOF T1</code> with preset <b>5 s</b> (or <b>5000 ms</b>). Press <b>+ Add rung</b>. On <b>rung 2</b>, place <code>XIC T1.DN → OTE FAN</code>. Press <b>▶ RUN</b>, flip the heater ON and OFF, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l10-fan-rundown', title: 'Lesson 10 · Build: fan run-down after heater', tab: 'L10 · Fan run-down',
      palette: ['XIC', 'XIO', 'OTE', 'TOF'],
      timerTags: ['T1'],
      contactTags: ['HEATER_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
      coilTags: ['FAN'],
      io: {
        inputs: [{ tag: 'HEATER_SW', label: 'Heater', device: 'switch', wiring: 'NO', key: 'h', desc: 'maintained switch, NO · 1 when ON' }],
        outputs: [{ tag: 'FAN', label: 'Fan', show: 'motor', desc: 'cooling fan motor' }]
      },
      brief: '<p class="goal"><b>Goal:</b> the <code>FAN</code> runs while <code>HEATER_SW</code> is ON, and keeps running for <b>5 seconds</b> after the heater turns OFF. If the heater turns back ON during the run-down, the fan keeps running and the next run-down lasts a full 5 s.</p>' +
        '<table class="iotable"><tr><th>Tag</th><th>What it is</th></tr>' +
        '<tr><td><code>HEATER_SW</code></td><td>Maintained NO switch. Bit 1 when ON.</td></tr>' +
        '<tr><td><code>T1</code></td><td>Off-delay timer (TOF), preset <b>5 s</b> (5000 ms).</td></tr>' +
        '<tr><td><code>T1.EN / TT / DN</code></td><td>Timer bits — pick the one that stays ON during the run-down.</td></tr>' +
        '<tr><td><code>FAN</code></td><td>Cooling fan motor output.</td></tr></table>',
      checks: [
        { id: 'idle', title: 'Idle: fan is OFF before the heater has ever been on', steps: [
          { label: 'Heater OFF', set: {}, expect: { FAN: false, 'T1.DN': false }, ms: 500 }] },
        { id: 'on', title: 'Heater ON: fan starts right away', steps: [
          { label: 'Heater ON for 1 s', set: { HEATER_SW: true }, expect: { FAN: true, 'T1.DN': true }, ms: 1000 }] },
        { id: 'rundown', title: 'Heater OFF: fan still runs 2 s later', steps: [
          { label: 'Heater ON', set: { HEATER_SW: true }, expect: { FAN: true }, ms: 800, setup: true },
          { label: 'Heater OFF for 2 s', set: { HEATER_SW: false }, expect: { FAN: true, 'T1.TT': true }, ms: 2000 }] },
        { id: 'stops', title: 'Fan stops 5 seconds (±0.5 s) after the heater turns OFF', steps: [
          { label: 'Heater ON', set: { HEATER_SW: true }, expect: { FAN: true }, ms: 800, setup: true },
          { label: 'Heater OFF, wait for FAN to stop', set: { HEATER_SW: false }, waitFor: { tag: 'FAN', val: false, maxMs: 9000, minTotal: 4500, maxTotal: 5500, offset: 0 } }] },
        { id: 'restart', title: 'Heater back ON during the run-down: fan keeps running, next run-down is a full 5 s', steps: [
          { label: 'Heater ON', set: { HEATER_SW: true }, expect: { FAN: true }, ms: 800, setup: true },
          { label: 'Heater OFF for 3 s', set: { HEATER_SW: false }, expect: { FAN: true }, ms: 3000 },
          { label: 'Heater ON again', set: { HEATER_SW: true }, expect: { FAN: true, 'T1.ACC': 0 }, ms: 500 },
          { label: 'Heater OFF for 3 s', set: { HEATER_SW: false }, expect: { FAN: true }, ms: 3000 },
          { label: 'Still OFF at 4 s', set: { HEATER_SW: false }, expect: { FAN: true }, ms: 1000 },
          { label: 'OFF past 5 s', set: { HEATER_SW: false }, expect: { FAN: false }, ms: 1500 }] }
      ],
      hints: {
        idle: 'The fan is ON while the heater has never been on. Drive <code>FAN</code> from <code>XIC T1.DN</code>, not <code>XIO T1.DN</code>.',
        on: (a) => !a.timers.length ? 'No timer found. Place a <b>TOF</b> box (<code>T1</code>) in the output slot of rung 1.'
          : a.timers.some((t) => t.type !== 'TOF') ? 'You placed a <b>TON</b>. A TON waits before turning on. Use a <b>TOF</b> so the fan starts right away.'
          : 'The fan did not start with the heater. Drive <code>FAN</code> from <code>XIC T1.DN</code> — on a TOF, DN is ON as soon as the rung is TRUE.',
        rundown: (a) => a.timers.some((t) => t.type !== 'TOF') ? 'You placed a <b>TON</b>. A TON resets when its rung goes FALSE, so the fan stops at once. Use a <b>TOF</b>.'
          : a.rungs.some((r) => r.outs.some((o) => o.tag === 'FAN') && r.logic.some((c) => c.tag === 'T1.EN')) ? 'The fan is driven by <b>T1.EN</b>, which turns OFF with the heater. Use <b>T1.DN</b>.'
          : 'The fan stopped too soon after the heater turned OFF. Drive <code>FAN</code> from <code>XIC T1.DN</code> of a <b>TOF</b>.',
        stops: (a) => a.timers.length ? 'Check the preset on <code>TOF T1</code>: it should be <b>5 s</b> (or <b>5000 ms</b>), not ' + a.timers[0].preset + ' ms. Also check the fan stops after the run-down.' : 'Add a <b>TOF</b> timer (<code>T1</code>) with preset <b>5 s</b>.',
        restart: 'Turning the heater back ON should reset <code>T1.ACC</code> to 0, so the next run-down lasts a full 5 s. Make sure <code>XIC HEATER_SW</code> drives the <code>TOF</code> directly.'
      },
      lint: (a) => {
        const l = [], seen = {};
        if (a.timers.some((t) => t.preset === 0)) l.push('A timer has a preset of 0 — it gives no run-down time.');
        if (a.timers.length > 1) l.push('This exercise uses one timer, <code>T1</code>. Extra timers with the same name overwrite each other.');
        a.coils.forEach((c) => { if (c.tag && (c.type || 'OTE') === 'OTE') seen[c.tag] = (seen[c.tag] || 0) + 1; });
        Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil").'); });
        return l;
      },
      solution: TOF_FAN_5S,
      broken: TON_FAN_5S,
      solTitle: 'Solution: fan run-down with a TOF',
      solHTML: '<ul class="why-list"><li><b>Rung 1:</b> <code>XIC HEATER_SW</code> → <code>TOF T1</code> with preset <b>5 s</b> (5000 ms).</li><li><b>Rung 2:</b> <code>XIC T1.DN</code> → <code>OTE FAN</code>.</li><li>On a TOF, <code>DN</code> turns ON with the heater and stays ON for 5 s after the heater turns OFF.</li></ul>',
      solNote: 'Shown with the heater ON (T1.DN = 1, FAN running).',
      solPhys: { HEATER_SW: true },
      okTail: 'your fan run-down works!',
      next: 'Lesson complete. Next up: <b>Lesson 11 — Timers III: RTO retentive timer &amp; RES</b>.'
    }
  }
};
