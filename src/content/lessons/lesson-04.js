/* Lesson 4 — OR logic: parallel branches.
   Format reference: curriculum/LESSON_FORMAT.md. Plain data: `export default { n, id, title, slides, quiz, build }`.
   Builds on Lesson 3 (series = AND, interlocks) — adds a second path (branch = OR), the empty-path trap, and AND + OR on one rung. */
const A_SW = { tag: 'A_SW', label: 'A', device: 'switch', wiring: 'NO' };
const B_SW = { tag: 'B_SW', label: 'B', device: 'switch', wiring: 'NO' };
const CALL_A = { tag: 'CALL_A_PB', label: 'CALL A', device: 'pb', wiring: 'NO' };
const CALL_B = { tag: 'CALL_B_PB', label: 'CALL B', device: 'pb', wiring: 'NO' };
const CALL_LAMP = { tag: 'CALL_LAMP', label: 'Call lamp', show: 'lamp' };
const DOOR = { tag: 'DOOR_CLOSED', label: 'Guard door', device: 'switch', wiring: 'NO', onText: 'CLOSED', offText: 'OPEN' };
const OR_AB = { or: [['XIC:A_SW'], ['XIC:B_SW']] };
const OR_CALL = { or: [['XIC:CALL_A_PB'], ['XIC:CALL_B_PB']] };

export default {
  n: 4,
  id: 'lesson-04',
  title: 'OR logic: parallel branches',
  subtitle: 'Either button can do the job — branches, and the empty-branch trap.',
  minutes: 18,
  objectives: [
    'Draw a branch: a second path in parallel with the first',
    'Read a branch rung out loud with the word “OR”',
    'Fill in the OR truth table for two inputs',
    'Light one lamp from two operator stations',
    'Spot the empty-path trap: an empty path is a bare wire that is always ON',
    'Combine AND and OR on one rung, and keep an interlock in series before the branch'
  ],
  terms: ['branch', 'parallel', 'or-logic', 'branch-start-end', 'empty-path', 'operator-station', 'lamp-test', 'nested-branch', 'truth-table', 'interlock'],

  slides: [
    { id: 'welcome', type: 'intro', short: 'Start', trail: false,
      title: 'Welcome back! Today: two ways to say yes',
      lead: 'Here is today’s goal: a <b>call lamp</b> that lights from <b>station A OR station B</b>. The rung has two paths, one above the other. That is called a [[branch]]. Hold either CALL button.',
      widget: { type: 'ladder', rungs: [{ logic: [OR_CALL], outputs: ['OTE:CALL_LAMP'] }],
        inputs: [CALL_A, CALL_B], outputs: [CALL_LAMP],
        tryIt: ['Hold CALL A. The lamp lights through the top path.', 'Let go, then hold CALL B. The lamp lights through the bottom path.'],
        challenge: { text: 'Light the lamp from station B.', expect: { CALL_B_PB: true, CALL_LAMP: true }, doneText: 'Station B alone was enough. That is OR. By the end you will build this rung yourself.' } },
      keyPoints: ['Lesson 3 put contacts in series: ALL must be true (AND).',
        'Today a rung gets a second path: ANY ONE path is enough (OR).',
        'Tap any <u>underlined word</u> for a plain-English definition.',
        'Every slide has something to press, flip or switch. Poke at it!'],
      terms: ['branch', 'or-logic'] },

    { id: 'recap-and', short: 'AND recap',
      title: 'Quick recap: series means AND',
      abbr: [['XIC', 'Examine If Closed'], ['OTE', 'Output Energize'], ['SW', 'Switch']],
      lead: 'This is the rung from Lesson 3. Two [[XIC]] contacts sit in [[series]] on one line. Power must pass <b>both</b>. One open contact blocks the lamp.',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:A_SW', 'XIC:B_SW'], outputs: ['OTE:LAMP'] }],
        inputs: [A_SW, B_SW], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Switch on only A. The lamp stays off.', 'Switch on B as well. Now it lights.'],
        challenge: { text: 'Switch on only ONE input. Does the lamp light?', expect: { A_SW: true, B_SW: false, LAMP: false }, doneText: 'No. In series one “yes” is not enough. Today we fix that with a second path.' } },
      usedFor: 'Remembering the starting point. Today’s rungs are this rung with the contacts moved onto two paths.',
      analogy: 'Two doors in a row in one hallway. Both must be open to get through.',
      dos: ['Read a series rung with AND: “IF A AND B, THEN LAMP.”'],
      donts: ['Don’t use series when any one input should be enough. That needs a branch.'],
      terms: ['series', 'and-logic', 'xic'] },

    { id: 'parallel', short: 'Second path',
      title: 'The idea: a second path for power',
      abbr: [['SW', 'Switch']],
      lead: 'Now contact B sits on its <b>own path</b>, under contact A. Two paths side by side are called [[parallel]]. [[Power flow|power-flow]] can take the top path <b>or</b> the bottom path to reach the lamp.',
      widget: { type: 'ladder', rungs: [{ logic: [OR_AB], outputs: ['OTE:LAMP'] }],
        inputs: [A_SW, B_SW], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Switch on only A. Follow the green: it takes the top path.', 'Switch A off and B on. Now it takes the bottom path.'],
        challenge: { text: 'Light the lamp using ONLY input A.', expect: { A_SW: true, B_SW: false, LAMP: true }, doneText: 'One path closed is enough. The other path can stay open.' } },
      usedFor: 'Any rule where one of several things is enough: “start from the front OR the back”, “alarm if tank A OR tank B is high”.',
      analogy: 'A road with a bypass. If the main road is closed, you can still get to town on the bypass.',
      dos: ['Trace each path from the left with your finger. If one path is all closed, the output turns on.'],
      donts: ['Don’t think both paths must be closed. In parallel, one is enough.'],
      terms: ['parallel', 'power-flow', 'or-logic'] },

    { id: 'branch', type: 'symbol', short: 'Branch', symbol: 'BRANCH',
      title: 'The branch symbol: split, then join',
      abbr: [['XIC', 'Examine If Closed']],
      lead: 'A [[branch]] is drawn as a box of lines around the contacts. The rung <b>splits</b> at the [[branch start|branch-start-end]] (left) and <b>joins</b> again at the branch end (right). Everything between them is one path or the other.',
      widget: { type: 'ladder', rungs: [{ logic: [{ or: [['XIC:TOP_SW'], ['XIC:BOTTOM_SW']] }], outputs: ['OTE:LAMP'] }],
        inputs: [{ tag: 'TOP_SW', label: 'Top path', device: 'switch', wiring: 'NO' }, { tag: 'BOTTOM_SW', label: 'Bottom path', device: 'switch', wiring: 'NO' }],
        outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Switch on the top path. See the power split at the branch start and join at the branch end.', 'Switch on the bottom path too. Both paths glow. The lamp is still just ON.'],
        challenge: { text: 'Close BOTH paths at once.', expect: { TOP_SW: true, BOTTOM_SW: true, LAMP: true }, doneText: 'Both paths pass. The output is not “more on” — it is simply ON.' } },
      usedFor: 'Drawing OR logic on a rung. The simulator’s <b>Branch</b> part (Build step) adds one with two empty paths for you to fill.',
      analogy: 'A river that splits around an island and joins again below it. The water can go either side.',
      dos: ['Put at least one contact on every path.', 'Keep the branch before the coil. The coil sits after the branch end.'],
      donts: ['Don’t draw a coil inside a branch path in this course. Contacts go in the paths; the coil goes at the right end.'],
      note: 'Some brands call this a parallel connection (IEC 61131-3). In text form some brands write the branch start, next path and branch end as <code>BST</code>, <code>NXB</code>, <code>BND</code>.',
      terms: ['branch', 'branch-start-end', 'parallel'] },

    { id: 'or-table', short: 'OR table',
      title: 'The OR truth table',
      abbr: [['OR', 'any one is enough']],
      lead: 'A branch makes [[OR logic|or-logic]]. The [[truth table|truth-table]] for two bits has four rows. The output is 0 in only <b>one</b> row: when A is 0 <b>and</b> B is 0. Every other row is 1.',
      widget: { type: 'ladder', rungs: [{ logic: [OR_AB], outputs: ['OTE:LAMP'] }],
        inputs: [A_SW, B_SW], outputs: [{ tag: 'LAMP', label: 'Lamp', show: 'lamp' }],
        tryIt: ['Try all four rows: 0 0, 0 1, 1 0, 1 1.', 'Only the first row keeps the lamp dark.'],
        challenge: { text: 'Show the row where A = 0 and B = 1.', expect: { A_SW: false, B_SW: true, LAMP: true }, doneText: '0 OR 1 = 1. One TRUE input is enough to make the whole OR TRUE.' } },
      body: '<table class="abbr-table"><tr><th>A_SW</th><th>B_SW</th><th>LAMP</th></tr>' +
        '<tr><td><b>0</b></td><td><b>0</b></td><td><b>0 (off)</b></td></tr><tr><td>0</td><td>1</td><td>1 (on)</td></tr>' +
        '<tr><td>1</td><td>0</td><td>1 (on)</td></tr><tr><td>1</td><td>1</td><td>1 (on)</td></tr></table>',
      usedFor: 'Checking a branch rung before you build it. Write the table, then test each row in the simulator.',
      analogy: 'A room with two light switches, one at each door: flip either one and the light can come on. (Real two-way switches are wired differently, but the idea is “either one”.)',
      dos: ['Say every branch with “OR”: “IF A OR B, THEN LAMP.”', 'Test the 0 0 row on purpose. It is the only row that must stay OFF.'],
      donts: ['Don’t mix up the tables. AND: 1 in one row only. OR: 0 in one row only.'],
      terms: ['or-logic', 'truth-table', 'true-false'] },

    { id: 'stations', short: 'Two stations',
      title: 'Real use: two operator stations',
      abbr: [['PB', 'Pushbutton'], ['NO', 'Normally Open']],
      lead: 'A long machine often has an [[operator station|operator-station]] at each end. Each station has its own [[pushbutton|pb]] with its own tag. Put one [[XIC]] per station on its own path. Now a press at <b>either</b> end works.',
      widget: { type: 'ladder', rungs: [{ logic: [OR_CALL], outputs: ['OTE:CALL_LAMP'] }],
        inputs: [CALL_A, CALL_B], outputs: [CALL_LAMP],
        tryIt: ['Hold CALL A at the left end of the machine.', 'Hold CALL B at the right end. Same lamp, same result.'],
        challenge: { text: 'Light the lamp from station A.', expect: { CALL_A_PB: true, CALL_LAMP: true }, doneText: 'Each station has its own contact on its own path. Either one lights the lamp.' } },
      usedFor: 'Long conveyors, big presses and packing lines: a call lamp, a START, or a jog button at more than one place.',
      analogy: 'A bus with a STOP-request button at every seat. Any one press rings the same bell for the driver.',
      dos: ['Give every station its own tag, like <code>CALL_A_PB</code> and <code>CALL_B_PB</code>, so you can tell which one was pressed.'],
      donts: ['Don’t wire two buttons to one input to save a wire. You lose the chance to see which station was used.',
        'Don’t put extra START buttons in parallel without thinking about STOP. Every station must be able to stop the machine (Lessons 5 and 6).'],
      terms: ['operator-station', 'pb', 'or-logic'] },

    { id: 'empty-path', short: 'Empty path',
      title: 'The trap: an empty path is a bare wire',
      abbr: [['PB', 'Pushbutton'], ['XIC', 'Examine If Closed']],
      lead: 'Rung 1 has an [[empty path|empty-path]]: a branch path with no contact on it. An empty path is just a wire. Power always flows through it, so the lamp is on all the time. Rung 2 is correct. Put the PLC in RUN and compare.',
      widget: { type: 'ladder', runSwitch: true, startRunning: false, rungs: [
        { logic: [{ or: [['XIC:CALL_A_PB'], []] }], outputs: ['OTE:BUG_LAMP'] },
        { logic: [OR_CALL], outputs: ['OTE:GOOD_LAMP'] }],
        inputs: [CALL_A, CALL_B],
        outputs: [{ tag: 'BUG_LAMP', label: 'Lamp 1 (empty path)', show: 'lamp', color: 'amber' }, { tag: 'GOOD_LAMP', label: 'Lamp 2 (correct)', show: 'lamp' }],
        tryIt: ['Switch the PLC to RUN. Do not press anything.', 'Lamp 1 lights at once. The empty path carries power around CALL A.', 'Lamp 2 waits for a button, as it should.'],
        challenge: { text: 'Switch to RUN with no button pressed. Which lamp is wrongly on?', running: true, expect: { CALL_A_PB: false, CALL_B_PB: false, BUG_LAMP: true, GOOD_LAMP: false }, doneText: 'Lamp 1. Its empty path is a bare wire, so the button no longer matters. Fill the path or delete the branch.' } },
      usedFor: 'Spotting a very common beginner bug. It happens when you add a branch and forget to put a contact on one of its paths.',
      analogy: 'A fence with a gate, and a big hole in the fence right next to the gate. Locking the gate does nothing.',
      dos: ['After adding a branch, check that every path has a contact.', 'Test the “nothing pressed” case. An empty path shows up there.'],
      donts: ['Don’t leave a branch path empty “for later”. Delete the branch until you need it.'],
      note: 'The simulator’s grader warns you: “A branch has an empty path — that’s a bare wire.”',
      terms: ['empty-path', 'branch', 'run-mode'] },

    { id: 'and-or', short: 'AND + OR',
      title: 'AND + OR on one rung',
      abbr: [['XIC', 'Examine If Closed'], ['PB', 'Pushbutton'], ['MTR', 'Motor']],
      lead: 'Now mix both ideas. An [[interlock]] sits in [[series]] first: <code>XIC DOOR_CLOSED</code>. Then a branch with two START buttons. Read it: “IF the door is closed AND (START A OR START B), THEN run.”',
      widget: { type: 'ladder', rungs: [{ logic: ['XIC:DOOR_CLOSED', { or: [['XIC:START_A_PB'], ['XIC:START_B_PB']] }], outputs: ['OTE:MOTOR'] }],
        inputs: [DOOR, { tag: 'START_A_PB', label: 'START A', device: 'pb', wiring: 'NO' }, { tag: 'START_B_PB', label: 'START B', device: 'pb', wiring: 'NO' }],
        outputs: [{ tag: 'MOTOR', label: 'Motor', show: 'motor' }],
        tryIt: ['Door open: hold START A or START B. Nothing happens.', 'Close the door. Now either START runs the motor.'],
        challenge: { text: 'Close the door and run the motor from station B.', expect: { DOOR_CLOSED: true, START_B_PB: true, MOTOR: true }, doneText: '1 AND (0 OR 1) = 1. The door contact guards BOTH paths because it sits before the branch.' } },
      usedFor: 'Real machines: “run if it is safe AND someone pressed START at any station”. Permissives in series, the choices in a branch.',
      analogy: 'You can enter a building by the front OR the side door, but only if the building is open. “Open” is the series part.',
      dos: ['Put interlocks and permissives in series <b>before</b> the branch, so they guard every path.', 'Use brackets when you say it: “A AND (B OR C)”.'],
      donts: ['Don’t rely on this rung to protect people. A guard that keeps people safe needs certified safety hardware.'],
      terms: ['interlock', 'series', 'or-logic', 'and-logic'] },

    { id: 'bypass', short: 'Bypass bug',
      title: 'Don’t let a branch bypass the interlock',
      abbr: [['MTR', 'Motor']],
      lead: 'Rung 1 is right: the door contact sits before the branch. Rung 2 is wrong: the door contact is inside the <b>top path only</b>. Now START B takes the bottom path and goes <b>around</b> the door check.',
      widget: { type: 'ladder', rungs: [
        { logic: ['XIC:DOOR_CLOSED', { or: [['XIC:START_A_PB'], ['XIC:START_B_PB']] }], outputs: ['OTE:RIGHT_MTR'] },
        { logic: [{ or: [['XIC:DOOR_CLOSED', 'XIC:START_A_PB'], ['XIC:START_B_PB']] }], outputs: ['OTE:WRONG_MTR'] }],
        inputs: [DOOR, { tag: 'START_A_PB', label: 'START A', device: 'pb', wiring: 'NO' }, { tag: 'START_B_PB', label: 'START B', device: 'pb', wiring: 'NO' }],
        outputs: [{ tag: 'RIGHT_MTR', label: 'Motor 1 (door before branch)', show: 'motor' }, { tag: 'WRONG_MTR', label: 'Motor 2 (door in top path)', show: 'motor' }],
        tryIt: ['Leave the door OPEN. Hold START A: both motors stay off.', 'Still door open: hold START B. Motor 2 runs! The bottom path skips the door.'],
        challenge: { text: 'Find the bypass: with the door OPEN, make motor 2 run while motor 1 stays off.', expect: { DOOR_CLOSED: false, WRONG_MTR: true, RIGHT_MTR: false }, doneText: 'That is the bypass bug. A contact inside one path only guards that path. Move it before the branch.' } },
      usedFor: 'Checking any rung you read or write. Ask: “Which contacts guard every path, and which guard only one?”',
      analogy: 'A security guard at the front door while the back door is wide open.',
      dos: ['For each path, list every contact power must pass from the left rail to the coil.', 'Test each station with the interlock NOT OK. It must do nothing.'],
      donts: ['Don’t put an interlock inside just one path. It must be in series with the whole branch.'],
      terms: ['interlock', 'branch', 'series'] },

    { id: 'lamp-test', short: 'XIO in a branch',
      title: 'Any contact can go in a path: the lamp test',
      abbr: [['XIC', 'Examine If Closed'], ['XIO', 'Examine If Open'], ['PB', 'Pushbutton'], ['SW', 'Switch']],
      lead: 'This amber lamp should light IF the air pressure is <b>NOT</b> OK, OR someone holds [[LAMP TEST|lamp-test]]. But the air contact is an [[XIC]], so the lamp lights when the air is fine! Tap it to make it an [[XIO]].',
      widget: { type: 'ladder', flip: ['AIR_SW'], rungs: [{ logic: [{ or: [['XIC:AIR_SW'], ['XIC:LAMP_TEST_PB']] }], outputs: ['OTE:AIR_LOW_LAMP'] }],
        inputs: [{ tag: 'AIR_SW', label: 'Air pressure', device: 'switch', wiring: 'NO', onText: 'OK', offText: 'LOW' }, { tag: 'LAMP_TEST_PB', label: 'LAMP TEST', device: 'pb', wiring: 'NO' }],
        outputs: [{ tag: 'AIR_LOW_LAMP', label: 'Air low lamp', show: 'lamp', color: 'amber' }],
        tryIt: ['Air is LOW but the lamp is dark. That is the bug.', 'Tap the AIR_SW contact to flip it to XIO. The lamp lights: air low.', 'Set the air to OK, then hold LAMP TEST. The lamp still lights, so you know the bulb works.'],
        challenge: { text: 'Fix the rung so the lamp warns while the air is LOW.', flipped: true, expect: { AIR_SW: false, AIR_LOW_LAMP: true }, doneText: '“IF NOT AIR_SW OR LAMP_TEST_PB, THEN AIR_LOW_LAMP.” XIC and XIO both work inside a branch path.' } },
      usedFor: 'Warning lamps with a lamp-test button, and any “do it if this is off OR that is on” rule.',
      analogy: 'A smoke alarm with a TEST button. It sounds if there is smoke OR you press TEST.',
      dos: ['Read each path with its own words: XIC = “is”, XIO = “is NOT”. Join the paths with OR.'],
      donts: ['Don’t forget which way each contact reads. A wrong XIC/XIO in one path can make the lamp light at the wrong time.'],
      terms: ['lamp-test', 'xio', 'xic', 'or-logic'] },

    { id: 'more-paths', short: 'More paths',
      title: 'More than two paths (but no nesting)',
      abbr: [['PB', 'Pushbutton']],
      lead: 'A branch can have three or more paths. Add a path for each new station. A branch drawn <b>inside</b> another branch is a [[nested branch|nested-branch]]. Real PLCs allow it, but this simulator keeps branches flat.',
      widget: { type: 'ladder', rungs: [{ logic: [{ or: [['XIC:CALL_A_PB'], ['XIC:CALL_B_PB'], ['XIC:CALL_C_PB']] }], outputs: ['OTE:CALL_LAMP'] }],
        inputs: [CALL_A, CALL_B, { tag: 'CALL_C_PB', label: 'CALL C', device: 'pb', wiring: 'NO' }], outputs: [CALL_LAMP],
        tryIt: ['Hold each CALL button in turn. Any one lights the lamp.'],
        challenge: { text: 'Light the lamp from the new station C.', expect: { CALL_C_PB: true, CALL_LAMP: true }, doneText: 'Three paths, one OR: A OR B OR C. In the simulator, press “+ path” on a branch to add one.' } },
      usedFor: 'Machines with three or more stations, or several sensors that can each raise the same warning.',
      analogy: 'A shop with three checkout lanes. Any open lane gets you out the door.',
      dos: ['Keep branches flat and short, so the rung is easy to read.', 'Split a huge rung into smaller rungs with memory bits (Lesson 8).'],
      donts: ['Don’t nest branches here. The simulator stops you, and on real PLCs deep nesting is hard to read.'],
      note: 'Some brands limit how deep branches can be nested. Check the manual of the PLC you use.',
      terms: ['nested-branch', 'branch', 'operator-station'] },

    { id: 'recap-end', type: 'summary', short: 'Recap', trail: false,
      title: 'Recap: OR logic and parallel branches',
      lead: 'Everything from this lesson in one place. Next: the quiz (8 questions, you need 7), then you build the two-station call lamp yourself.',
      keyPoints: [
        'A [[branch]] gives power a second path, in [[parallel]] with the first. It splits at the branch start and joins at the branch end.',
        'A branch is [[OR logic|or-logic]]: “IF A OR B, THEN output.” Any one closed path is enough.',
        'OR truth table: the output is 0 only when every input is 0.',
        'Two [[operator stations|operator-station]]: one XIC per station, each on its own path.',
        'An [[empty path|empty-path]] is a bare wire: the output is always on. Fill it or delete the branch.',
        'AND + OR: put interlocks in series <b>before</b> the branch, so they guard every path.',
        'XIC and XIO both work inside a path, like a warning lamp with a [[lamp test|lamp-test]].',
        'Keep branches flat. A [[nested branch|nested-branch]] is not supported in this simulator.'],
      body: '<table class="abbr-table"><tr><th>Short</th><th>Stands for</th></tr>' +
        '<tr><td>XIC</td><td>Examine If Closed (passes on 1)</td></tr><tr><td>XIO</td><td>Examine If Open (passes on 0)</td></tr>' +
        '<tr><td>OTE</td><td>Output Energize (coil)</td></tr><tr><td>AND</td><td>all inputs must be true (series)</td></tr><tr><td>OR</td><td>any one input is enough (branch)</td></tr>' +
        '<tr><td>PB</td><td>Pushbutton</td></tr><tr><td>SW</td><td>Switch</td></tr><tr><td>MTR</td><td>Motor</td></tr><tr><td>NO</td><td>Normally Open</td></tr></table>' +
        '<p class="seealso muted small"><b>See also:</b> <b>Wire it</b> — <a href="https://snydergj.github.io/control-cabinet-trainer/" target="_blank" rel="noopener">Cabinet Lab</a> · <b>Pick or understand the device</b> — <a href="https://snydergj.github.io/automation-lab/" target="_blank" rel="noopener">Automation Lab</a></p>',
      terms: ['branch', 'parallel', 'or-logic', 'empty-path', 'operator-station', 'nested-branch'] }
  ],

  quiz: {
    questions: [
      { type: 'symbol', symbol: 'BRANCH', prompt: 'What is this drawing on a rung?',
        answer: 'A branch — two paths in parallel, so power can pass either one (OR)',
        wrong: ['Two contacts in series — power must pass both (AND)', 'A coil that turns two outputs on', 'A broken rung that the PLC cannot scan'],
        explain: 'The lines split at the branch start and join at the branch end. Each contact sits on its own path. That is a [[branch]], and a branch is [[OR logic|or-logic]].' },
      { type: 'run', prompt: 'Rung: branch with <code>XIC CALL_A_PB</code> on the top path and <code>XIC CALL_B_PB</code> on the bottom path → <code>OTE CALL_LAMP</code>. A is pressed (1), B is not (0). Will the lamp light?',
        rungs: [{ logic: [OR_CALL], outputs: ['OTE:CALL_LAMP'] }], bits: { CALL_A_PB: 1, CALL_B_PB: 0 }, target: 'CALL_LAMP', show: ['CALL_A_PB', 'CALL_B_PB'],
        explainYes: 'Right. The top path passes (bit 1). One closed path is enough: 1 OR 0 = 1.', explainNo: 'Look again: the top path’s XIC sees a 1 and passes. In a branch, one path is enough.' },
      { type: 'run', prompt: 'Same rung. Nobody presses anything (<code>CALL_A_PB</code> = 0, <code>CALL_B_PB</code> = 0). Will the lamp light?',
        rungs: [{ logic: [OR_CALL], outputs: ['OTE:CALL_LAMP'] }], bits: { CALL_A_PB: 0, CALL_B_PB: 0 }, target: 'CALL_LAMP', show: ['CALL_A_PB', 'CALL_B_PB'],
        explainYes: 'Look again: both XIC contacts see 0, so both paths are open. 0 OR 0 = 0.', explainNo: 'Right. Both paths are open. The 0 0 row is the only row of the OR table that stays off.' },
      { type: 'run', prompt: 'Rung: <code>XIC DOOR_CLOSED</code>, then a branch (<code>XIC START_A_PB</code> OR <code>XIC START_B_PB</code>) → <code>OTE MOTOR</code>. The door is open (0) and START B is pressed (1). Will the motor run?',
        rungs: [{ logic: ['XIC:DOOR_CLOSED', { or: [['XIC:START_A_PB'], ['XIC:START_B_PB']] }], outputs: ['OTE:MOTOR'] }], bits: { DOOR_CLOSED: 0, START_A_PB: 0, START_B_PB: 1 }, target: 'MOTOR', show: ['DOOR_CLOSED', 'START_A_PB', 'START_B_PB'],
        explainYes: 'Look again: the door contact is in series before the branch, and its bit is 0. It blocks power before it reaches either path.', explainNo: 'Right. 0 AND (0 OR 1) = 0. The interlock sits before the branch, so it guards both stations.' },
      { type: 'mcq', prompt: 'You add a branch around <code>XIC CALL_A_PB</code> but leave the bottom path <b>empty</b>. What happens in RUN?',
        answer: 'The lamp is on all the time — the empty path is a bare wire around the contact',
        wrong: ['The lamp never lights — an empty path blocks power', 'Nothing changes — the PLC ignores empty paths', 'The lamp lights only while CALL_A_PB is pressed twice'],
        explain: 'An [[empty path|empty-path]] has no contact to open, so power always flows through it. Put a contact on it or delete the branch.' },
      { type: 'mcq', prompt: 'Which rung lights the lamp when <b>either</b> of two buttons is pressed?',
        answer: 'One XIC per button, each on its own path of a branch, then the coil',
        wrong: ['Two XIC contacts one after the other on the same line, then the coil', 'One XIO per button on the same line, then the coil', 'Two coils, one per button, both tagged LAMP'],
        explain: 'Either one = OR = a [[branch]]. Two contacts on one line are [[series]] (AND). Two coils with the same tag is the double-coil bug (Lesson 8).' },
      { type: 'run', prompt: 'Rung: branch with <code>XIO AIR_SW</code> on the top path and <code>XIC LAMP_TEST_PB</code> on the bottom path → <code>OTE AIR_LOW_LAMP</code>. The air is LOW (<code>AIR_SW</code> = 0) and nobody presses LAMP TEST (0). Will the lamp light?',
        rungs: [{ logic: [{ or: [['XIO:AIR_SW'], ['XIC:LAMP_TEST_PB']] }], outputs: ['OTE:AIR_LOW_LAMP'] }], bits: { AIR_SW: 0, LAMP_TEST_PB: 0 }, target: 'AIR_LOW_LAMP', show: ['AIR_SW', 'LAMP_TEST_PB'],
        explainYes: 'Right. XIO passes when its bit is 0, so the top path passes. NOT AIR_SW OR LAMP_TEST_PB = 1.', explainNo: 'Look again: the top contact is an XIO, and XIO passes on 0. AIR_SW is 0, so that path passes.' },
      { type: 'mcq', prompt: 'A rung reads: branch (<code>XIC DOOR_CLOSED</code>, <code>XIC START_A_PB</code> on the top path | <code>XIC START_B_PB</code> on the bottom path) → <code>OTE MOTOR</code>. What is wrong?',
        answer: 'START B bypasses the door check — move XIC DOOR_CLOSED out, in series before the branch',
        wrong: ['Nothing — the door contact is on the rung, so it guards both buttons', 'START A can no longer run the motor', 'The motor now needs both START buttons at once'],
        explain: 'A contact inside one path only guards that path. The bottom path goes around the door. An [[interlock]] must sit in [[series]] with the whole branch.' }
    ]
  },

  build: {
    title: 'Build the two-station call lamp',
    intro: '<p class="lesson-intro"><b>Lesson 4 build:</b> pick <b>Branch</b> and click the <b>+</b> on the rung. Put an <b>XIC</b> tagged <code>CALL_A_PB</code> on the top path and an <b>XIC</b> tagged <code>CALL_B_PB</code> on the bottom path. Place an <b>OTE</b> in the output slot, tagged <code>CALL_LAMP</code>. Press <b>▶ RUN</b>, try each button, then press <b>✓ Grade my circuit</b>.</p>',
    scenario: {
      id: 'l4-two-stations', title: 'Lesson 4 · Build: two-station call lamp', tab: 'L4 · Two stations',
      palette: ['XIC', 'XIO', 'OTE', 'BRANCH'],
      io: {
        inputs: [{ tag: 'CALL_A_PB', label: 'CALL A', device: 'pb', wiring: 'NO', key: 'a', desc: 'station A pushbutton, NO · 1 while held' },
          { tag: 'CALL_B_PB', label: 'CALL B', device: 'pb', wiring: 'NO', key: 'b', desc: 'station B pushbutton, NO · 1 while held' }],
        outputs: [{ tag: 'CALL_LAMP', label: 'Call lamp', show: 'lamp', desc: 'call lamp seen from both stations' }]
      },
      brief: '<p class="goal"><b>Goal:</b> build one rung so the <b>call lamp lights while CALL A OR CALL B is held</b>.</p>' +
        '<table class="iotable"><thead><tr><th>Tag</th><th>Device</th><th>Bit is 1 when…</th></tr></thead><tbody>' +
        '<tr><td><code>CALL_A_PB</code></td><td>Pushbutton, <b>NO</b>, station A (input)</td><td>CALL A is <b>held</b></td></tr>' +
        '<tr><td><code>CALL_B_PB</code></td><td>Pushbutton, <b>NO</b>, station B (input)</td><td>CALL B is <b>held</b></td></tr>' +
        '<tr><td><code>CALL_LAMP</code></td><td>Call lamp (output)</td><td>the rung energizes the coil</td></tr></tbody></table>' +
        '<p class="why-nc"><b>How:</b> either button is enough, so use a <b>branch</b> (OR): one XIC per path. Do not put the two contacts on one line — that is series (AND). Make sure no path is left empty. Stuck? “Show solution” is always there.</p>',
      checks: [
        { id: 'idle', title: 'Lamp is OFF when nothing is pressed', steps: [{ label: 'Nothing pressed', set: {}, expect: { CALL_LAMP: false } }] },
        { id: 'a-only', title: 'CALL A alone lights the lamp', steps: [{ label: 'Hold CALL A', set: { CALL_A_PB: true }, expect: { CALL_LAMP: true } }] },
        { id: 'b-only', title: 'CALL B alone lights the lamp', steps: [{ label: 'Hold CALL B', set: { CALL_B_PB: true }, expect: { CALL_LAMP: true } }] },
        { id: 'both', title: 'Both held → lamp on', steps: [{ label: 'Hold CALL A and CALL B', set: { CALL_A_PB: true, CALL_B_PB: true }, expect: { CALL_LAMP: true } }] },
        { id: 'release', title: 'Letting go of every button turns the lamp OFF', steps: [
          { label: 'Hold CALL A', set: { CALL_A_PB: true }, expect: { CALL_LAMP: true }, setup: true },
          { label: 'Release all buttons', set: { CALL_A_PB: false, CALL_B_PB: false }, expect: { CALL_LAMP: false } }] }
      ],
      hints: {
        idle: (a) => !a.coils.some((c) => c.tag === 'CALL_LAMP') ? 'Nothing drives the lamp yet. Put an <b>OTE</b> in the output slot at the right end of the rung and tag it <code>CALL_LAMP</code>.'
          : a.emptyPaths ? 'A branch path is <b>empty</b>. An empty path is a bare wire, so the lamp is always on. Put an <b>XIC</b> on every path, or delete the extra path.'
          : a.emptyLogicRungs ? 'Your rung has <b>no conditions</b>, so the lamp is always on. Add a branch with one <b>XIC</b> per button.'
          : a.unassigned ? 'One of your parts has no tag yet (it shows “— tag —”). Pick a tag from its dropdown.'
          : a.contacts.some((c) => c.type === 'XIO') ? 'An <b>XIO</b> passes power when its bit is 0, so the lamp lights with nothing pressed. Click the contact to flip it to <b>XIC</b>.'
          : 'The lamp should be OFF with nothing pressed. Check both contacts are XIC and every path has a contact.',
        'a-only': (a) => !a.contacts.some((c) => c.tag === 'CALL_A_PB') ? 'The rung doesn\u2019t look at CALL A. Put an <b>XIC</b> tagged <code>CALL_A_PB</code> on one path of the branch.'
          : !a.branches.length ? 'Your contacts are on one line (<b>series</b> = AND), so CALL A alone is not enough. Use a <b>branch</b>: put each button on its own path.'
          : a.contacts.some((c) => c.tag === 'CALL_A_PB' && c.type === 'XIO') ? 'The CALL A contact is an <b>XIO</b>, so it blocks while CALL A is held. Flip it to <b>XIC</b>.'
          : 'CALL A alone should light the lamp. Put <code>XIC CALL_A_PB</code> alone on its own path, with nothing else in series on that path.',
        'b-only': (a) => !a.contacts.some((c) => c.tag === 'CALL_B_PB') ? 'The rung doesn\u2019t look at CALL B. Put an <b>XIC</b> tagged <code>CALL_B_PB</code> on the other path of the branch.'
          : !a.branches.length ? 'Your contacts are on one line (<b>series</b> = AND), so CALL B alone is not enough. Use a <b>branch</b>: put each button on its own path.'
          : a.contacts.some((c) => c.tag === 'CALL_B_PB' && c.type === 'XIO') ? 'The CALL B contact is an <b>XIO</b>, so it blocks while CALL B is held. Flip it to <b>XIC</b>.'
          : 'CALL B alone should light the lamp. Put <code>XIC CALL_B_PB</code> alone on its own path, with nothing else in series on that path.',
        both: 'With both buttons held the lamp must be on. Check each path has one XIC with the right tag.',
        release: (a) => a.emptyPaths ? 'An <b>empty path</b> keeps the lamp on after you let go. Fill it or delete it.' : 'Letting go of every button should turn the lamp off. An OTE follows the rung, so check no path stays closed by itself (no XIO, no empty path).'
      },
      solution: [{ logic: [{ or: [['XIC:CALL_A_PB'], ['XIC:CALL_B_PB']] }], outputs: ['OTE:CALL_LAMP'] }],
      broken: [{ logic: ['XIC:CALL_A_PB', 'XIC:CALL_B_PB'], outputs: ['OTE:CALL_LAMP'] }],
      solTitle: 'Solution: the two-station call lamp',
      solHTML: '<ul class="why-list"><li><b>Branch</b> — splits the rung into two paths in parallel. Power can take either one: OR.</li><li><b>XIC CALL_A_PB</b> on the top path — passes while station A’s button is held.</li><li><b>XIC CALL_B_PB</b> on the bottom path — passes while station B’s button is held.</li><li><b>OTE CALL_LAMP</b> — after the branch end, lights while either path passes. Read it: “IF CALL A OR CALL B, THEN CALL_LAMP.”</li></ul>',
      solNote: 'Shown with only CALL B held: power takes the bottom path and the lamp is on.',
      solPhys: { CALL_B_PB: true },
      okTail: 'your two-station call lamp works!',
      next: 'Lesson complete. Next up: <b>Lesson 5 — Start/Stop with a seal-in</b>.'
    }
  }
};
