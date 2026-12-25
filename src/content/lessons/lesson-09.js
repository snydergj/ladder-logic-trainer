/* Lesson 9 — Timers I: TON on-delay.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: export default { n, id, title, slides, quiz, build }.
   Uses existing TON engine support, embedded timer-preset calculator (style guide §8), event-driven choice mini-quiz,
   and a static inline SVG timing diagram.
   Build = data scenario l9-delay-lamp (DELAY_SW switch → TON T1 3 s → T1.DN → LAMP; waitFor timing check). */
const DELAY_SW = { tag: 'DELAY_SW', label: 'Switch', device: 'switch', wiring: 'NO', onText: 'ON', offText: 'OFF' };
const START_PB = { tag: 'START_PB', label: 'START', device: 'pb', wiring: 'NO', color: 'green' };
const PART_EYE = { tag: 'PART_EYE', label: 'SENSOR', device: 'pb', wiring: 'NO', color: 'green' };
const LAMP = { tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green' };
const EN_LAMP = { tag: 'EN_LAMP', label: 'EN lamp', show: 'lamp', color: 'green' };
const WAIT_LAMP = { tag: 'WAIT_LAMP', label: 'Timing lamp', show: 'lamp', color: 'amber' };

const TON_BASIC_3S = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:3s'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }
];
const TON_ONLY_2S = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:2s'] }
];
const TON_ONLY_500MS = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:500'] }
];
const TON_EN_3S = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:3s'] },
  { logic: ['XIC:T1.EN'], outputs: ['OTE:EN_LAMP'] }
];
const TON_TT_3S = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:3s'] },
  { logic: ['XIC:T1.TT'], outputs: ['OTE:WAIT_LAMP'] }
];
const TON_ALL_3S = [
  { logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:3s'] },
  { logic: ['XIC:T1.EN'], outputs: ['OTE:EN_LAMP'] },
  { logic: ['XIC:T1.TT'], outputs: ['OTE:WAIT_LAMP'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }
];
const TON_RESET_PB = [
  { logic: ['XIC:START_PB'], outputs: ['TON:T1:3s'] },
  { logic: ['XIC:T1.TT'], outputs: ['OTE:WAIT_LAMP'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }
];
const TON_DEBOUNCE = [
  { logic: ['XIC:PART_EYE'], outputs: ['TON:T1:2s'] },
  { logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }
];

const NEXT_SEE = '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>';

/* Crisp, static, dark-theme SVG timing diagram (zero timers; uses shared design tokens). */
const TIMING_SVG =
  '<svg viewBox="0 0 560 225" width="100%" role="img" aria-label="TON timing diagram showing a short reset pulse and a full 3 second delay" style="display:block;max-width:560px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;margin:8px 0 10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">' +
  /* gridlines: t = 0..8 s, x = 96 + t*55 */
  '<g stroke="var(--line)" stroke-width="1" stroke-dasharray="3,3">' +
  '<line x1="96" y1="16" x2="96" y2="196"/>' +
  '<line x1="151" y1="16" x2="151" y2="196"/>' +
  '<line x1="206" y1="16" x2="206" y2="196"/>' +
  '<line x1="261" y1="16" x2="261" y2="196"/>' +
  '<line x1="316" y1="16" x2="316" y2="196"/>' +
  '<line x1="371" y1="16" x2="371" y2="196"/>' +
  '<line x1="426" y1="16" x2="426" y2="196"/>' +
  '<line x1="481" y1="16" x2="481" y2="196"/>' +
  '<line x1="536" y1="16" x2="536" y2="196"/>' +
  '</g>' +
  /* labels */
  '<g font-size="11" fill="var(--text)">' +
  '<text x="12" y="38">DELAY_SW</text>' +
  '<text x="12" y="76">T1.EN</text>' +
  '<text x="12" y="114">T1.TT</text>' +
  '<text x="12" y="152">T1.DN</text>' +
  '<text x="12" y="188">T1.ACC</text>' +
  '</g>' +
  /* DELAY_SW: ON 0.5-1.5 s (reset early), ON 3.0-7.0 s (full run) */
  '<polyline fill="none" stroke="var(--cyan)" stroke-width="2.5" points="96,42 123.5,42 123.5,24 178.5,24 178.5,42 261,42 261,24 481,24 481,42 536,42"/>' +
  /* T1.EN: mirrors DELAY_SW */
  '<polyline fill="none" stroke="var(--green)" stroke-width="2.5" points="96,80 123.5,80 123.5,62 178.5,62 178.5,80 261,80 261,62 481,62 481,80 536,80"/>' +
  /* T1.TT: ON 0.5-1.5 s and 3.0-6.0 s */
  '<polyline fill="none" stroke="var(--amber)" stroke-width="2.5" points="96,118 123.5,118 123.5,100 178.5,100 178.5,118 261,118 261,100 426,100 426,118 536,118"/>' +
  /* T1.DN: ON 6.0-7.0 s */
  '<polyline fill="none" stroke="var(--green)" stroke-width="2.5" points="96,156 426,156 426,138 481,138 481,156 536,156"/>' +
  /* T1.ACC: ramps 0->1 s (0.5-1.5), drops to 0, ramps 0->3 s (3.0-6.0), holds 3 s (6.0-7.0), drops to 0 */
  '<line x1="96" y1="170" x2="536" y2="170" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4,4"/>' +
  '<text x="532" y="167" font-size="9" fill="var(--muted)" text-anchor="end">PRE 3 s</text>' +
  '<polyline fill="none" stroke="var(--text)" stroke-width="2.2" points="96,192 123.5,192 178.5,184.7 178.5,192 261,192 426,170 481,170 481,192 536,192"/>' +
  /* annotations */
  '<text x="151" y="14" font-size="9.5" fill="var(--amber)" text-anchor="middle">reset early</text>' +
  '<text x="343.5" y="14" font-size="9.5" fill="var(--green)" text-anchor="middle">3 s delay</text>' +
  '<text x="453.5" y="14" font-size="9.5" fill="var(--cyan)" text-anchor="middle">done</text>' +
  /* time axis labels */
  '<g font-size="10" fill="var(--muted)" text-anchor="middle">' +
  '<text x="96" y="213">0 s</text><text x="151" y="213">1 s</text><text x="206" y="213">2 s</text><text x="261" y="213">3 s</text>' +
  '<text x="316" y="213">4 s</text><text x="371" y="213">5 s</text><text x="426" y="213">6 s</text><text x="481" y="213">7 s</text><text x="536" y="213">8 s</text>' +
  '</g>' +
  '</svg>';

export default {
  n: 9,
  id: 'lesson-09',
  title: 'Timers I: TON on-delay',
  subtitle: 'PRE, ACC, EN, TT and DN — wait a few seconds before turning something on.',
  minutes: 25,
  objectives: [
    'Add a TON on-delay timer to a rung and explain PRE and ACC (including ms vs s).',
    'Read the three TON timer bits: EN (enable), TT (timing) and DN (done).',
    'Explain what happens when a TON rung goes FALSE before time is up (reset rule).',
    'Build a 3-second delayed lamp and filter out short sensor bumps.'
  ],
  terms: ['ton', 'pre', 'acc', 'en', 'tt', 'dn', 'ms', 'timing-diagram', 'time-base', 'contact-bounce'],
  slides: [
    /* 1. Welcome */
    {
      id: 'welcome', type: 'intro', short: 'Welcome',
      title: 'Wait a few seconds, then turn it ON',
      lead: 'Real machines do not always act right away. A warning horn sounds before a conveyor moves. A pump waits for pressure to settle. A [[TON]] (Timer On-Delay) lets a [[PLC]] wait before turning an output on.',
      keyPoints: [
        'Flip <code>DELAY_SW</code> ON and watch the <code>TON</code> box count from <code>0.0 s</code> up to <code>3.0 s</code>.',
        'Notice <code>T1.EN</code> and <code>T1.TT</code> turn on right away. <code>T1.DN</code> waits until time is up.',
        'Flip <code>DELAY_SW</code> OFF anytime and the timer resets back to <code>0</code>.'
      ],
      widget: {
        type: 'ladder',
        caption: 'Two rungs: <code>DELAY_SW</code> feeds timer <code>T1</code> (3 s). When <code>T1.DN</code> turns ON, <code>LAMP</code> lights.',
        rungs: TON_BASIC_3S,
        inputs: [DELAY_SW],
        outputs: [LAMP],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN', 'LAMP'],
        tryIt: ['Flip <b>Switch</b> ON.', 'Watch <b>ACC</b> count up to <b>3.0 s</b> while <code>T1.TT = 1</code>.', 'When <code>T1.DN</code> turns <b>1</b>, the lamp lights.', 'Flip <b>Switch</b> OFF to reset <code>T1</code> to 0.'],
        challenge: { text: 'Flip Switch ON and wait 3 seconds until <b>LAMP</b> turns ON.', expect: { 'T1.DN': true, LAMP: true }, doneText: 'You did it! That 3-second wait is an on-delay timer in action.' }
      }
    },

    /* 2. What is a TON? */
    {
      id: 'ton', type: 'concept', short: 'TON symbol', symbol: 'TON',
      title: 'The TON box (Timer On-Delay)',
      abbr: [['TON', 'Timer On-Delay']],
      lead: 'A [[TON]] sits at the right end of a [[rung]], just like a [[coil]]. While its rung stays TRUE, it counts up. When it reaches its goal, its done [[bit]] turns ON.',
      usedFor: 'Delaying a start (warning before motion), ignoring short sensor blips, or waiting for a valve to finish opening.',
      analogy: 'Like a microwave or kitchen countdown set to 3 seconds — it only starts ticking while you hold the door closed and power on. Let go early and it jumps back to zero.',
      dos: [
        'Put a [[TON]] in the output slot at the right end of a rung.',
        'Give each timer its own [[tag]], like <code>T1</code>.'
      ],
      donts: [
        'Don’t expect a [[TON]] to remember its time when the rung turns FALSE. It resets to 0.',
        'Don’t place two [[TON]] boxes with the same tag <code>T1</code>. They overwrite each other.'
      ],
      terms: ['ton', 'rung', 'bit', 'tag'],
      note: 'Some brands call this: <b>on-delay timer</b> (IEC 61131-3).',
      widget: {
        type: 'ladder',
        caption: 'One rung with just <code>DELAY_SW</code> and a 2-second <code>TON</code>. Watch the box turn from timing to done.',
        rungs: TON_ONLY_2S,
        inputs: [DELAY_SW],
        outputs: [],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Switch</b> ON and watch the <code>ACC</code> line inside the <code>TON</code> box.', 'When <code>ACC</code> hits <code>2.0 s</code>, <code>T1.DN</code> turns 1.'],
        challenge: { text: 'Start <code>T1</code> and wait until <b>T1.DN = 1</b>.', expect: { 'T1.DN': true }, doneText: 'Done! Notice how T1.DN stays 1 as long as the switch stays ON.' }
      }
    },

    /* 3. PRE and ACC + embedded shared calculator */
    {
      id: 'pre-acc', type: 'concept', short: 'PRE & ACC',
      title: 'PRE and ACC: the goal and the stopwatch',
      abbr: [['PRE', 'Preset'], ['ACC', 'Accumulated value']],
      lead: 'Every [[TON]] has two numbers inside it. [[PRE]] is the target wait time you choose. [[ACC]] is the stopwatch showing how much time has passed so far.',
      usedFor: 'Setting how long the delay lasts (<code>T1.PRE</code>) and checking live progress while troubleshooting (<code>T1.ACC</code>).',
      analogy: 'On an egg timer, <code>PRE</code> is the 3 minutes you dial in. <code>ACC</code> is the counter climbing 0, 1, 2, 3 while you watch it.',
      dos: [
        'Use a clear, sensible [[PRE]] greater than 0.',
        'Check <code>T1.ACC</code> first when a delayed machine seems “stuck” — you can see if it is counting.'
      ],
      donts: [
        'Don’t set <code>PRE = 0</code> when you want a delay. It finishes on the very first [[scan]].',
        'Don’t confuse <code>PRE</code> (the target) with <code>ACC</code> (the running count).'
      ],
      terms: ['pre', 'acc', 'time-base', 'scan'],
      widget: {
        type: 'calc',
        calc: 'timer-preset',
        options: { tag: 'T1' },
        caption: 'Try changing the <b>time base</b>, <b>desired time</b> or <b>preset</b>. Example: 3 s at 0.01 s per count = <code>T1.PRE = 300</code>.',
        tryIt: ['Type <b>5</b> in Desired time to see the new <code>T1.PRE</code>.', 'Switch Time base to <b>0.001 s (1 ms)</b> and see <code>T1.PRE</code> jump to <b>5000</b>.', 'Press <b>Reset</b> to go back to the 3 s example.']
      }
    },

    /* 4. ms vs s */
    {
      id: 'ms-vs-s', type: 'concept', short: 'ms vs s',
      title: 'Milliseconds (ms) vs seconds (s)',
      abbr: [['ms', 'millisecond']],
      lead: 'PLCs love whole numbers. One [[millisecond|ms]] is one thousandth of a second, so <code>1000 ms = 1 s</code>. A 3-second delay is <code>3000 ms</code>.',
      body: '<table class="abbr-table"><tr><th>Seconds (s)</th><th>Milliseconds (ms)</th><th>At 0.01 s base</th></tr>' +
        '<tr><td>0.25 s</td><td>250 ms</td><td>PRE = 25</td></tr>' +
        '<tr><td>0.5 s</td><td>500 ms</td><td>PRE = 50</td></tr>' +
        '<tr><td>1 s</td><td>1000 ms</td><td>PRE = 100</td></tr>' +
        '<tr><td>3 s</td><td>3000 ms</td><td>PRE = 300</td></tr>' +
        '<tr><td>10 s</td><td>10000 ms</td><td>PRE = 1000</td></tr></table>',
      usedFor: 'Avoiding the classic “10× or 1000× too fast” bug. Typing <code>3</code> into a millisecond timer gives 0.003 s — blink and you miss it.',
      analogy: 'Like measuring a plank in millimeters instead of meters. 3000 mm and 3 m are the same length, just different units.',
      dos: [
        'Always check the unit (<code>s</code>, <code>ms</code> or [[time base|time-base]]) before typing a preset.'
      ],
      donts: [
        'Don’t type <code>3</code> when a timer expects milliseconds — you meant <code>3000</code>.'
      ],
      terms: ['ms', 'time-base', 'pre'],
      note: 'Some brands use milliseconds (1 ms [[time base|time-base]]); others let you choose 0.01 s, 0.1 s or 1 s.',
      widget: {
        type: 'ladder',
        caption: 'This timer uses <code>PRE = 500 ms</code> (0.5 s). Feel how quick half a second is compared to 3 s.',
        rungs: TON_ONLY_500MS,
        inputs: [DELAY_SW],
        outputs: [],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Switch</b> ON and watch <code>T1.DN</code> turn 1 in just half a second.', 'Flip it OFF to reset.'],
        challenge: { text: 'Flip Switch ON and reach <b>T1.DN = 1</b> in 500 ms.', expect: { 'T1.DN': true }, doneText: 'Fast! 500 ms is half a second — great for quick checks or sensor filtering.' }
      }
    },

    /* 5. EN bit */
    {
      id: 'en-bit', type: 'concept', short: 'T1.EN',
      title: 'T1.EN — the Enable bit',
      abbr: [['EN', 'Enable bit']],
      lead: '[[T1.EN|en]] means “is the timer’s rung TRUE right now?” It turns ON the instant power hits the [[TON]], and stays ON until power leaves.',
      usedFor: 'Knowing a timer is powered — even after it finishes counting. Helpful on status lamps or HMI diagnostics.',
      analogy: 'Like the little “power” LED on a coffee maker. It lights as soon as you switch it on and stays lit even after brewing ends.',
      dos: [
        'Use <code>T1.EN</code> when you want something ON the entire time the timer rung is TRUE.'
      ],
      donts: [
        'Don’t use <code>T1.EN</code> when you want a delay. It turns ON with zero waiting.'
      ],
      terms: ['en', 'ton', 'bit'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.EN</code> drives <code>EN_LAMP</code>. Watch it turn ON right away — no 3-second wait.',
        rungs: TON_EN_3S,
        inputs: [DELAY_SW],
        outputs: [EN_LAMP],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Switch</b> ON. Notice <code>EN_LAMP</code> lights immediately.', 'Wait past 3.0 s. Notice <code>EN_LAMP</code> stays ON even when <code>T1.TT</code> drops to 0.'],
        challenge: { text: 'Turn <b>EN_LAMP</b> ON by enabling T1.', expect: { 'T1.EN': true, EN_LAMP: true }, doneText: 'Nice! T1.EN stays 1 during timing AND after T1 is done.' }
      }
    },

    /* 6. TT bit */
    {
      id: 'tt-bit', type: 'concept', short: 'T1.TT',
      title: 'T1.TT — the Timer Timing bit',
      abbr: [['TT', 'Timer Timing bit']],
      lead: '[[T1.TT|tt]] is ON <b>only while the timer is actively counting</b>. That means the rung is TRUE (<code>EN = 1</code>) and the time is not up yet (<code>DN = 0</code>).',
      usedFor: 'Warning horns, amber “starting soon” lamps, or pre-heat indicators that run during the wait and then stop automatically.',
      analogy: 'Like the pulsing amber “crossing” light at a crosswalk during the countdown. Once the timer hits zero, it turns off.',
      dos: [
        'Use <code>T1.TT</code> for anything that should run <b>only during</b> the delay.'
      ],
      donts: [
        'Don’t expect <code>T1.TT</code> to stay on after <code>ACC</code> reaches <code>PRE</code>. It drops to 0 the instant <code>T1.DN</code> turns 1.'
      ],
      terms: ['tt', 'en', 'dn', 'acc', 'pre'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.TT</code> drives the amber <code>WAIT_LAMP</code>. Watch it light during the 3 s count, then go out automatically.',
        rungs: TON_TT_3S,
        inputs: [DELAY_SW],
        outputs: [WAIT_LAMP],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Switch</b> ON.', 'Watch <b>Timing lamp</b> glow amber while <code>ACC</code> climbs.', 'At <code>3.0 s</code>, <code>T1.TT</code> drops to 0 and the lamp turns off!'],
        challenge: { text: 'Catch <b>T1.TT = 1</b> while T1 is counting.', expect: { 'T1.TT': true, WAIT_LAMP: true }, doneText: 'Got it! T1.TT is 1 only while counting (EN = 1 and DN = 0).' }
      }
    },

    /* 7. DN bit */
    {
      id: 'dn-bit', type: 'concept', short: 'T1.DN',
      title: 'T1.DN — the Done bit',
      abbr: [['DN', 'Done bit']],
      lead: '[[T1.DN|dn]] turns ON the moment <code>ACC</code> reaches <code>PRE</code>. It stays ON for as long as the timer’s rung stays TRUE.',
      usedFor: 'Delaying a motor start, triggering the next step of a machine, or turning on a lamp after a steady wait.',
      analogy: 'Like the oven’s “preheated” buzzer light. It stays off while warming up, then lights up when it reaches temperature.',
      dos: [
        'Use <code>XIC T1.DN</code> to turn something ON <b>after</b> the delay.',
        'Use <code>XIO T1.DN</code> if something should stay ON only <b>until</b> the delay finishes.'
      ],
      donts: [
        'Don’t assume <code>T1.DN</code> stays on when the switch turns OFF. When the rung goes FALSE, <code>DN</code> drops to 0 too.'
      ],
      terms: ['dn', 'acc', 'pre', 'xic', 'xio'],
      widget: {
        type: 'ladder',
        caption: '<code>T1.DN</code> drives <code>LAMP</code>. It stays OFF for 3 full seconds, then turns ON.',
        rungs: TON_BASIC_3S,
        inputs: [DELAY_SW],
        outputs: [LAMP],
        showBits: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN', 'LAMP'],
        tryIt: ['Flip <b>Switch</b> ON.', 'Notice <code>LAMP</code> stays OFF while <code>T1.TT = 1</code>.', 'At <code>3.0 s</code>, <code>T1.DN</code> turns 1 and <code>LAMP</code> lights.'],
        challenge: { text: 'Wait until <b>T1.DN = 1</b> and <b>LAMP</b> lights.', expect: { 'T1.DN': true, LAMP: true }, doneText: 'Perfect! T1.DN stays 1 until you turn Switch OFF.' }
      }
    },

    /* 8. All three bits side by side */
    {
      id: 'all-three', type: 'concept', short: 'EN · TT · DN',
      title: 'EN, TT and DN side by side',
      lead: 'One [[TON]] gives you all three bits for free. You can read them on as many rungs as you like.',
      body: '<table class="abbr-table"><tr><th>Moment</th><th>EN</th><th>TT</th><th>DN</th></tr>' +
        '<tr><td>Rung FALSE (idle)</td><td>0</td><td>0</td><td>0</td></tr>' +
        '<tr><td>Rung TRUE, counting (ACC &lt; PRE)</td><td><b>1</b></td><td><b>1</b></td><td>0</td></tr>' +
        '<tr><td>Rung TRUE, finished (ACC = PRE)</td><td><b>1</b></td><td>0</td><td><b>1</b></td></tr></table>',
      keyPoints: [
        '<code>T1.TT</code> and <code>T1.DN</code> are never both 1 at the same time.',
        'At any instant while enabled, <code>EN = TT OR DN</code>.',
        'Reading <code>T1.DN</code> on two different rungs is fine — only writing to a coil twice breaks the [[one-coil rule|one-coil-rule]].'
      ],
      usedFor: 'Picking the exact moment to drive a lamp, horn or motor from one timer without extra timers.',
      analogy: 'Like a relay race: EN holds the track open, TT runs the first leg (counting), then hands the baton to DN for the finish.',
      dos: ['Reuse T1.EN, T1.TT and T1.DN across as many rungs as you need.'],
      donts: ['Don’t add a second TON just to get a different bit — one timer gives you all three.'],
      terms: ['en', 'tt', 'dn', 'one-coil-rule'],
      widget: {
        type: 'ladder',
        caption: 'Watch the handoff: <b>EN lamp</b> stays on, <b>Timing lamp</b> (amber) turns off at 3 s, and <b>Lamp</b> turns on at 3 s.',
        rungs: TON_ALL_3S,
        inputs: [DELAY_SW],
        outputs: [EN_LAMP, WAIT_LAMP, LAMP],
        showBits: ['T1.EN', 'T1.TT', 'T1.DN'],
        tryIt: ['Flip <b>Switch</b> ON.', 'Watch which two lamps glow during 0–3 s (EN + Timing).', 'Watch the handoff at 3.0 s (EN + Lamp).'],
        challenge: { text: 'Watch all three bits until <b>T1.DN = 1</b> (EN and Lamp ON, Timing lamp OFF).', expect: { 'T1.EN': true, 'T1.TT': false, 'T1.DN': true }, doneText: 'Awesome handoff! You can now read EN, TT and DN like a pro.' }
      }
    },

    /* 9. Reset rule */
    {
      id: 'reset-rule', type: 'concept', short: 'Reset rule',
      title: 'Release early: a TON resets to 0',
      lead: 'A [[TON]] is <b>not</b> retentive. The very [[scan]] its rung turns FALSE, <code>ACC</code> snaps back to <code>0</code> and all three bits (<code>EN</code>, <code>TT</code>, <code>DN</code>) go to <code>0</code>.',
      usedFor: 'Safety and predictability. If a start drops out halfway through a warning horn, the next start gives the full warning time again.',
      analogy: 'Like a microwave you unplug at 1 second left — next time you plug it in, you start fresh from 0.',
      dos: [
        'Use a maintained switch or a [[seal-in]] bit if you want a [[TON]] to finish after a momentary button press.'
      ],
      donts: [
        'Don’t expect a momentary [[PB]] alone to finish a 3-second [[TON]] unless someone holds it the whole time.',
        'Don’t confuse [[TON]] with [[RTO]] (retentive timer, Lesson 11) — only [[RTO]] remembers time and needs [[RES]].'
      ],
      terms: ['ton', 'acc', 'seal-in', 'rto', 'res', 'pb'],
      widget: {
        type: 'ladder',
        caption: '<code>START_PB</code> is momentary (press and hold). Let go after 1 s and watch <code>ACC</code> snap straight to 0!',
        rungs: TON_RESET_PB,
        inputs: [START_PB],
        outputs: [WAIT_LAMP, LAMP],
        showBits: ['START_PB', 'T1.TT', 'T1.DN', 'LAMP'],
        tryIt: ['Hold <b>START</b> for ~1 second, then let go. Watch <code>ACC</code> snap back to <code>0.0 s</code>.', 'Now hold <b>START</b> for a full 3 seconds until <b>Lamp</b> turns ON.', 'Let go — <code>Lamp</code> turns OFF right away.'],
        challenge: { text: 'Hold <b>START</b> until <b>Lamp</b> turns ON after 3 seconds.', expect: { 'T1.DN': true, LAMP: true }, doneText: 'Nice! Next time someone only taps START, nothing happens — Lesson 12 adds a seal-in to solve that.' }
      }
    },

    /* 10. Timing diagram (static inline SVG, zero timers) */
    {
      id: 'timing-diagram', type: 'concept', short: 'Timing chart',
      title: 'Reading a timing diagram',
      lead: 'A [[timing diagram|timing-diagram]] stacks signals one above another, with time running left to right. High means <b>1 (ON)</b>; low means <b>0 (OFF)</b>.',
      body: TIMING_SVG +
        '<p class="muted small">Example for a 3 s TON (<code>T1.PRE = 3000 ms</code>). First pulse (0.5–1.5 s): switch turns off early, so <code>T1.ACC</code> drops to 0 and <code>T1.DN</code> never turns on. Second pulse (3.0–7.0 s): switch stays on long enough, so at 6.0 s <code>T1.TT</code> drops and <code>T1.DN</code> turns on until the switch turns off at 7.0 s.</p>',
      keyPoints: [
        'Line up signals vertically to see what happens at the exact same moment.',
        'At <code>t = 6 s</code>, watch <code>T1.TT</code> fall right as <code>T1.DN</code> rises.',
        'The bottom line (<code>T1.ACC</code>) is a ramp up to <code>PRE</code>, then a flat shelf while done.'
      ],
      usedFor: 'Explaining a sequence to teammates, checking a timer bug on paper, or reading a manual.',
      analogy: 'Like sheet music for a PLC: each row is one signal, and reading left to right shows who plays when.',
      dos: ['Always check the time axis units (s vs ms) and trace down vertically at key edges.'],
      donts: ['Don’t forget that a TON line drops back to 0 the instant the input falls.'],
      terms: ['timing-diagram', 'en', 'tt', 'dn', 'acc', 'pre']
    },

    /* 11. Event-driven choice mini-quiz (zero timers!) */
    {
      id: 'pick-the-bit', type: 'concept', short: 'Pick the bit',
      title: 'Which timer bit fits the job?',
      lead: 'Before you build, match each real job to the right [[TON]] bit: <code>T1.EN</code>, <code>T1.TT</code> or <code>T1.DN</code>.',
      usedFor: 'Choosing the right bit before you drop a contact on a rung.',
      analogy: 'Like picking the right light switch in a kitchen: always-on power, warming-up indicator, or ready-to-serve bell.',
      dos: ['Ask “should this run during the wait, after the wait, or the whole time?” before picking a bit.'],
      donts: ['Don’t guess T1.EN out of habit — it gives zero delay.'],
      terms: ['en', 'tt', 'dn', 'ton'],
      widget: {
        type: 'choice',
        caption: 'Tap the best bit for each job.',
        items: [
          {
            prompt: 'Sound a warning horn <b>only during</b> a 3-second delay, then silence it.',
            options: [
              { label: 'T1.TT', ok: true, why: 'Right! TT (Timer Timing) is 1 only while counting, then drops to 0 when done.' },
              { label: 'T1.EN', ok: false, why: 'EN stays 1 even after the delay finishes, so the horn would never stop.' },
              { label: 'T1.DN', ok: false, why: 'DN waits until the 3 s delay ends — the horn would sound too late!' }
            ]
          },
          {
            prompt: 'Start a conveyor motor <b>after</b> a 3-second delay finishes.',
            options: [
              { label: 'T1.DN', ok: true, why: 'Right! DN (Done) waits until ACC reaches PRE, then stays 1 while enabled.' },
              { label: 'T1.TT', ok: false, why: 'TT is ON during the wait and OFF when the wait ends.' },
              { label: 'T1.EN', ok: false, why: 'EN turns ON immediately — zero delay!' }
            ]
          },
          {
            prompt: 'Light a status indicator whenever the timer rung is TRUE (counting <b>and</b> finished).',
            options: [
              { label: 'T1.EN', ok: true, why: 'Right! EN (Enable) follows the timer’s rung condition directly.' },
              { label: 'T1.TT', ok: false, why: 'TT turns off once ACC hits PRE.' },
              { label: 'T1.DN', ok: false, why: 'DN is off during the entire countdown.' }
            ]
          },
          {
            prompt: 'Ignore a quick 0.5 s sensor bump so a machine only reacts if held for 2 s.',
            options: [
              { label: 'TON + T1.DN', ok: true, why: 'Right! A short bump resets ACC back to 0, so T1.DN only fires after a full 2 s.' },
              { label: 'TON + T1.EN', ok: false, why: 'EN turns ON immediately on a bump — no filtering at all.' },
              { label: 'No timer needed', ok: false, why: 'Without a timer, every brief bump trips the output.' }
            ]
          }
        ],
        challenge: { text: 'Pick the right timer bit for all 4 jobs.', doneText: '4 out of 4! You know when to reach for EN, TT and DN.' }
      }
    },

    /* 12. Common mistakes */
    {
      id: 'traps', type: 'concept', short: 'Common bugs',
      title: 'Common TON mistakes',
      lead: 'Almost every beginner hits one of these timer bugs. Knowing them saves hours on the plant floor.',
      body: '<table class="abbr-table"><tr><th>Bug</th><th>What you see</th><th>Fix</th></tr>' +
        '<tr><td>Using <code>T1.EN</code></td><td>Output turns ON right away (no delay)</td><td>Switch the contact to <code>T1.DN</code></td></tr>' +
        '<tr><td><code>PRE = 0</code></td><td>Timer is done instantly</td><td>Enter a real delay &gt; 0</td></tr>' +
        '<tr><td>Wrong unit</td><td>3 ms instead of 3000 ms (or 3 s)</td><td>Check <code>s</code> vs <code>ms</code> vs [[time base|time-base]]</td></tr>' +
        '<tr><td>Same tag twice</td><td>Two <code>TON T1</code> boxes fight each other</td><td>Give each timer its own tag (<code>T1</code>, <code>T2</code>…)</td></tr></table>',
      usedFor: 'Spotting the four bugs that trip up almost every first timer rung.',
      analogy: 'Like a pilot’s pre-flight checklist: a quick glance catches 90 % of mistakes before start-up.',
      dos: [
        'Check the live <code>ACC / PRE</code> values and the <code>EN / TT / DN</code> bits when testing.',
        'Name timers clearly in big programs (e.g. <code>WARN_TMR</code>).'
      ],
      donts: [
        'Don’t assume a timer’s rung stays true during a momentary press unless you seal it in.'
      ],
      fieldNote: {
        title: 'Field note: nuisance trips and debounce',
        html: 'In real panels, photo-eyes see dust, flying chips or vibration. A short [[TON]] (say 100–500 [[ms]]) filters those quick flickers — a trick called [[debounce|contact-bounce]]. Only a real part sitting in front of the beam long enough reaches <code>DN</code>.',
        more: 'Real safety interlocks still use certified safety hardware, never just a PLC timer.'
      },
      terms: ['ton', 'en', 'dn', 'pre', 'acc', 'ms', 'time-base', 'contact-bounce']
    },

    /* 13. Real-world preview: debounce a bumpy sensor */
    {
      id: 'contact-bounce', type: 'concept', short: 'Debounce',
      title: 'Filter out a bumpy sensor',
      lead: 'A [[TON]] is not just for big machines. It also lets you [[debounce|contact-bounce]] a noisy [[sensor]] so short blips do nothing.',
      usedFor: 'Confirming a part is really present at a station, or that a tank float is really high before sounding an alarm.',
      analogy: 'Like waiting for a doorbell to be held for two full seconds instead of jumping at every tap from a squirrel or branch.',
      dos: [
        'Keep the debounce time short enough that the process stays responsive (example: 2 s here so you can watch it clearly).'
      ],
      donts: [
        'Don’t hide a loose wire or broken sensor forever with a huge timer — fix the field device too.'
      ],
      terms: ['contact-bounce', 'sensor', 'ton', 'dn'],
      widget: {
        type: 'ladder',
        caption: 'Tap <b>SENSOR</b> quickly to fake a bump — <code>LAMP</code> ignores it. Hold <b>SENSOR</b> for 2 s to confirm a real part!',
        rungs: TON_DEBOUNCE,
        inputs: [PART_EYE],
        outputs: [LAMP],
        showBits: ['PART_EYE', 'T1.TT', 'T1.DN', 'LAMP'],
        tryIt: ['Tap <b>SENSOR</b> for half a second and release. <code>LAMP</code> stays OFF.', 'Now hold <b>SENSOR</b> steady for 2 seconds until <code>LAMP</code> turns ON.'],
        challenge: { text: 'Hold <b>SENSOR</b> steady for 2 seconds until <b>LAMP</b> turns ON.', expect: { 'T1.DN': true, LAMP: true }, doneText: 'Confirmed! Quick bumps are ignored; a steady 2 s signal turns LAMP on.' }
      }
    },

    /* 14. Recap */
    {
      id: 'recap', type: 'recap', short: 'Recap',
      title: 'What you learned',
      lead: 'You can now read, calculate and wire a [[TON]] on-delay timer.',
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>TON</td><td>Timer On-Delay</td></tr>' +
        '<tr><td>PRE</td><td>Preset (target wait time)</td></tr>' +
        '<tr><td>ACC</td><td>Accumulated value (time so far)</td></tr>' +
        '<tr><td>EN</td><td>Enable bit (rung is TRUE)</td></tr>' +
        '<tr><td>TT</td><td>Timer Timing bit (counting: EN=1, DN=0)</td></tr>' +
        '<tr><td>DN</td><td>Done bit (ACC reached PRE)</td></tr>' +
        '<tr><td>ms / s</td><td>millisecond (1/1000 s) / second</td></tr></table>' + NEXT_SEE,
      keyPoints: [
        '<b>TON</b> counts up while its rung is TRUE, and resets to 0 the instant its rung turns FALSE.',
        '<b>PRE</b> is the goal; <b>ACC</b> is the live stopwatch. <code>1000 ms = 1 s</code>.',
        '<b>EN</b> = rung TRUE · <b>TT</b> = counting · <b>DN</b> = finished.',
        'Use <b>T1.TT</b> for “during the wait” and <b>T1.DN</b> for “after the wait”.',
        'Next: take the 8-question quiz (7 to pass), then build <b>l9-delay-lamp</b>.'
      ],
      terms: ['ton', 'pre', 'acc', 'en', 'tt', 'dn', 'ms', 'timing-diagram', 'time-base', 'contact-bounce']
    }
  ],

  quiz: {
    questions: [
      { type: 'symbol', prompt: 'Which symbol is a <b>Timer On-Delay</b> (TON)?', answer: 'TON', wrong: ['OTL', 'OTU', 'OTE'],
        explain: 'A [[TON]] box sits at the right end of a rung and shows <code>TON</code>, <code>PRE</code> and <code>ACC</code>.' },
      { type: 'mcq', prompt: 'What does <b>TON</b> stand for?', answer: 'Timer On-Delay',
        wrong: ['Timer Off-Delay', 'Timer Only-Once', 'Timed Output Normal'],
        explain: '<b>TON</b> = Timer On-Delay: it waits before turning its [[DN]] bit ON.' },
      { type: 'mcq', prompt: 'Timer <code>T1</code> has <code>PRE = 3000 ms</code> (3 s). Its rung is TRUE and <code>ACC = 1200 ms</code> (1.2 s). Which bits are ON?',
        answer: 'T1.EN and T1.TT only',
        wrong: ['T1.DN only', 'T1.EN and T1.DN only', 'All three: EN, TT and DN'],
        explain: 'The rung is TRUE (<code>EN = 1</code>) and it is still counting (<code>ACC &lt; PRE</code>), so <code>TT = 1</code> and <code>DN = 0</code>.' },
      { type: 'run', prompt: 'Rung: <code>XIC T1.DN → OTE LAMP</code>. The timer is 1.2 s into a 3.0 s count (<code>EN = 1, TT = 1, DN = 0</code>). Will <code>LAMP</code> be ON?',
        rungs: [{ logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }],
        bits: { 'T1.EN': 1, 'T1.TT': 1, 'T1.DN': 0, 'T1.ACC': 1200, LAMP: 0 }, target: 'LAMP', show: ['T1.EN', 'T1.TT', 'T1.DN', 'LAMP'],
        explainYes: 'Right. <code>T1.DN</code> is 0 until <code>ACC</code> reaches <code>PRE</code> (3.0 s), so <code>LAMP</code> stays OFF.',
        explainNo: 'Look at <code>T1.DN</code>: it is 0 while counting, so <code>XIC T1.DN</code> does not pass power yet.' },
      { type: 'run', prompt: 'Rung: <code>XIC T1.TT → OTE WAIT_LAMP</code>. Same timer, 1.2 s into a 3.0 s count (<code>EN = 1, TT = 1, DN = 0</code>). Will <code>WAIT_LAMP</code> be ON?',
        rungs: [{ logic: ['XIC:T1.TT'], outputs: ['OTE:WAIT_LAMP'] }],
        bits: { 'T1.EN': 1, 'T1.TT': 1, 'T1.DN': 0, 'T1.ACC': 1200, WAIT_LAMP: 0 }, target: 'WAIT_LAMP', show: ['T1.EN', 'T1.TT', 'T1.DN', 'WAIT_LAMP'],
        explainYes: 'Right. While counting, [[T1.TT|tt]] is 1, so the timing lamp glows.',
        explainNo: 'Check <code>T1.TT</code>: it is 1 whenever the timer is counting (<code>EN = 1</code> and <code>DN = 0</code>).' },
      { type: 'run', prompt: 'Rung: <code>XIC T1.DN → OTE LAMP</code>. The timer has finished counting (<code>EN = 1, TT = 0, DN = 1, ACC = 3000</code>). Will <code>LAMP</code> be ON?',
        rungs: [{ logic: ['XIC:T1.DN'], outputs: ['OTE:LAMP'] }],
        bits: { 'T1.EN': 1, 'T1.TT': 0, 'T1.DN': 1, 'T1.ACC': 3000, LAMP: 0 }, target: 'LAMP', show: ['T1.EN', 'T1.TT', 'T1.DN', 'LAMP'],
        explainYes: 'Right. Once <code>ACC</code> hits <code>PRE</code>, [[T1.DN|dn]] turns 1 and stays 1 while the rung is TRUE.',
        explainNo: 'Check <code>T1.DN</code>: it is 1 now that the 3.0 s count is done, so <code>LAMP</code> turns ON.' },
      { type: 'mcq', prompt: '<code>DELAY_SW</code> flips OFF when <code>T1.ACC</code> is 2.1 s out of 3.0 s. What happens to a <b>TON</b> timer?',
        answer: 'T1.ACC resets straight back to 0',
        wrong: ['T1.ACC pauses at 2.1 s and resumes later', 'T1.ACC keeps counting until 3.0 s', 'T1.DN turns on briefly'],
        explain: 'A [[TON]] is not retentive. Whenever its rung goes FALSE, <code>ACC</code>, <code>EN</code>, <code>TT</code> and <code>DN</code> all reset to 0.' },
      { type: 'mcq', prompt: 'With a <b>0.01 s (10 ms)</b> time base, what preset (<code>T1.PRE</code>) gives a <b>3 second</b> delay?',
        answer: '300 counts',
        wrong: ['3 counts', '30 counts', '3000 counts'],
        explain: 'Preset = time ÷ time base = 3 ÷ 0.01 = <b>300 counts</b>. Check it with the Timer preset calculator on slide 3!' }
    ]
  },

  build: {
    title: 'Delay a lamp by 3 seconds with TON',
    intro: '<p class="lesson-intro"><b>Lesson 9 build:</b> on <b>rung 1</b>, place <code>XIC DELAY_SW</code> driving <code>TON T1</code> with preset <b>3 s</b> (or <b>3000 ms</b>). Press <b>+ Add rung</b>. On <b>rung 2</b>, place <code>XIC T1.DN → OTE LAMP</code>. Press <b>▶ RUN</b>, flip the switch ON and wait 3 s, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l9-delay-lamp', title: 'Lesson 9 · Build: 3-second delayed lamp', tab: 'L9 · Delay lamp',
      palette: ['XIC', 'XIO', 'OTE', 'TON'],
      timerTags: ['T1'],
      contactTags: ['DELAY_SW', 'T1.EN', 'T1.TT', 'T1.DN'],
      coilTags: ['LAMP'],
      io: {
        inputs: [
          { tag: 'DELAY_SW', label: 'Switch', device: 'switch', wiring: 'NO', key: 's', desc: 'maintained switch, NO · 1 when ON' }
        ],
        outputs: [
          { tag: 'LAMP', label: 'Lamp', show: 'lamp', color: 'green', desc: 'green pilot light (turns on after 3 s)' }
        ]
      },
      brief: '<p class="goal"><b>Goal:</b> flip <code>DELAY_SW</code> ON and wait <b>3 seconds</b> before <code>LAMP</code> turns ON. Flip <code>DELAY_SW</code> OFF and <code>LAMP</code> turns OFF right away while <code>T1</code> resets to 0.</p>' +
        '<table class="iotable"><tr><th>Tag</th><th>What it is</th></tr>' +
        '<tr><td><code>DELAY_SW</code></td><td>Maintained NO switch. Bit 1 when ON.</td></tr>' +
        '<tr><td><code>T1</code></td><td>On-delay timer (TON), preset <b>3 s</b> (3000 ms).</td></tr>' +
        '<tr><td><code>T1.EN / TT / DN</code></td><td>Timer bits — pick the one that turns ON <b>after</b> the delay.</td></tr>' +
        '<tr><td><code>LAMP</code></td><td>Green pilot light output.</td></tr></table>',
      checks: [
        { id: 'idle', title: 'Idle: lamp is OFF and timer is at 0', steps: [
          { label: 'Switch OFF', set: {}, expect: { LAMP: false, 'T1.ACC': 0 }, ms: 500 }] },
        { id: 'wait', title: 'Timing: after 1.5 s, lamp is still OFF (T1.TT = 1)', steps: [
          { label: 'Switch ON for 1.5 s', set: { DELAY_SW: true }, expect: { LAMP: false, 'T1.TT': true }, ms: 1500 }] },
        { id: 'delay', title: 'Lamp turns ON after 3 seconds (±0.5 s)', steps: [
          { label: 'Switch ON, wait for LAMP', set: { DELAY_SW: true }, waitFor: { tag: 'LAMP', val: true, maxMs: 8000, minTotal: 2500, maxTotal: 3500, offset: 0 } }] },
        { id: 'stay-on', title: 'Lamp stays ON while switch stays ON past 3 s', steps: [
          { label: 'Switch ON for 4 s', set: { DELAY_SW: true }, expect: { LAMP: true, 'T1.DN': true }, ms: 4000 }] },
        { id: 'reset-early', title: 'Turning switch OFF early resets T1 to 0', steps: [
          { label: 'Switch ON for 1.5 s', set: { DELAY_SW: true }, expect: { 'T1.TT': true, LAMP: false }, ms: 1500, setup: true },
          { label: 'Switch OFF immediately', set: { DELAY_SW: false }, expect: { LAMP: false, 'T1.ACC': 0 }, ms: 400 },
          { label: 'Leave OFF for 2 s', set: { DELAY_SW: false }, expect: { LAMP: false }, ms: 2000 }] },
        { id: 'off-after-done', title: 'Turning switch OFF after done turns lamp OFF and resets T1', steps: [
          { label: 'Switch ON for 4 s', set: { DELAY_SW: true }, expect: { LAMP: true }, ms: 4000, setup: true },
          { label: 'Switch OFF', set: { DELAY_SW: false }, expect: { LAMP: false, 'T1.ACC': 0 }, ms: 400 }] }
      ],
      hints: {
        idle: 'Something is on while the switch is OFF. Check that <code>XIC DELAY_SW</code> feeds <code>TON T1</code> and <code>XIC T1.DN</code> feeds <code>OTE LAMP</code>.',
        wait: (a) => !a.timers.length
          ? 'No timer found. Place a <b>TON</b> box (<code>T1</code>) in the output slot of rung 1.'
          : a.rungs.some((r) => r.outs.some((o) => o.tag === 'LAMP') && r.logic.some((c) => c.tag === 'T1.EN'))
          ? 'You used <b>T1.EN</b> on the lamp rung — EN turns on immediately with zero delay. Use <b>T1.DN</b> instead.'
          : 'LAMP turned on too early or T1 is not timing. Make sure <code>T1</code> preset is <b>3 s</b> (3000 ms) and the lamp reads <b>XIC T1.DN</b>.',
        delay: (a) => !a.timers.length
          ? 'Add a <b>TON</b> timer (<code>T1</code>) with preset <b>3 s</b> on rung 1.'
          : 'Check the preset on <code>TON T1</code>: it should be <b>3 s</b> (or <b>3000 ms</b>), not ' + (a.timers[0].preset) + ' ms.',
        'stay-on': 'Make sure the lamp rung uses <b>XIC T1.DN</b> (not <code>T1.TT</code>, which turns OFF when the timer finishes).',
        'reset-early': 'The timer did not reset cleanly. Verify <code>XIC DELAY_SW</code> directly drives <code>TON T1</code>.',
        'off-after-done': 'LAMP stayed on after turning the switch OFF. Verify <code>LAMP</code> is driven by <code>XIC T1.DN → OTE LAMP</code>.'
      },
      lint: (a) => {
        const l = [], seen = {};
        if (a.timers.some((t) => t.preset === 0)) l.push('A TON has a preset of 0 — it finishes instantly and gives no delay.');
        if (a.timers.length > 1) l.push('This exercise uses one timer, <code>T1</code>. Extra timers with the same name overwrite each other.');
        a.coils.forEach((c) => { if (c.tag && (c.type || 'OTE') === 'OTE') seen[c.tag] = (seen[c.tag] || 0) + 1; });
        Object.keys(seen).forEach((t) => { if (seen[t] > 1) l.push('<code>' + t + '</code> is driven by more than one coil ("double coil").'); });
        return l;
      },
      solution: TON_BASIC_3S,
      broken: [{ logic: ['XIC:DELAY_SW'], outputs: ['TON:T1:3s'] }, { logic: ['XIC:T1.EN'], outputs: ['OTE:LAMP'] }],
      solTitle: 'Solution: 3-second delayed lamp',
      solHTML: '<ul class="why-list"><li><b>Rung 1:</b> <code>XIC DELAY_SW</code> → <code>TON T1</code> with preset <b>3 s</b> (3000 ms).</li><li><b>Rung 2:</b> <code>XIC T1.DN</code> → <code>OTE LAMP</code>.</li><li>Using <code>T1.DN</code> waits the full 3 s. Turning the switch OFF drops the rung and resets <code>T1.ACC</code> to 0 immediately.</li></ul>',
      solNote: 'Shown with the switch ON and the 3 s delay complete (T1.DN = 1, LAMP ON).',
      solPhys: { DELAY_SW: true },
      okTail: 'your 3-second TON on-delay lamp works perfectly!',
      next: 'Lesson complete. Next up: <b>Lesson 10 — Timers II: TOF off-delay</b>.'
    }
  }
};
