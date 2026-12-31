/* Ladder Lab — LESSON MANIFEST. One entry per lesson in the 20-lesson course (curriculum/PLAN.md).
   status: 'ready'   -> `file` is loaded and the lesson is playable
           'planned' -> shown on the home screen as "Coming <date>"
   To publish a lesson: add src/content/lessons/lesson-NN.js (it does `export default { ... }`), then set
   status:'ready' and file:'lesson-NN.js' here. Keep n, date and title in sync with PLAN.md.
   build: id of the simulator scenario used as the lesson's build exercise (null = none / not decided). */
export const LESSON_MANIFEST = [
  { n: 1,  id: 'lesson-01', date: '2026-12-03', status: 'ready',   file: 'lesson-01.js', build: 'l1-lamp',
    title: 'What is a PLC? Your first rung', summary: 'Inputs, outputs, the scan, rails and rungs — one button lights one lamp.' },
  { n: 2,  id: 'lesson-02', date: '2026-12-06', status: 'ready',   file: 'lesson-02.js', build: 'l2-stopped-lamp',
    title: 'Normally closed devices & the XIO contact', summary: 'Why an NC button reads 1 at rest, and the contact that passes power when a bit is 0.' },
  { n: 3,  id: 'lesson-03', date: '2026-12-07', status: 'ready',   file: 'lesson-03.js', build: 'l3-guarded-start',
    title: 'AND logic: contacts in series', summary: 'Two conditions that must BOTH be true — guard door closed AND start pressed.' },
  { n: 4,  id: 'lesson-04', date: '2026-12-10', status: 'ready',   file: 'lesson-04.js', build: 'l4-two-stations',
    title: 'OR logic: parallel branches', summary: 'Either button can do the job — branches, and the empty-branch trap.' },
  { n: 5,  id: 'lesson-05', date: '2026-12-13', status: 'ready',   file: 'lesson-05.js', build: 'seal',
    title: 'Start/Stop with a seal-in', summary: 'Make a motor keep running after START is released. Build: the seal-in scenario.' },
  { n: 6,  id: 'lesson-06', date: '2026-12-16', status: 'ready',   file: 'lesson-06.js', build: 'l6-safe-motor',
    title: 'Stop buttons, overloads & fail-safe wiring', summary: 'Why STOP is wired NC and examined with XIC; overload protection; e-stops are hardware.' },
  { n: 7,  id: 'lesson-07', date: '2026-12-19', status: 'ready', file: 'lesson-07.js', build: 'l7-alarm',
    title: 'Latch & unlatch (OTL / OTU) vs seal-in', summary: 'Outputs that remember — and why seal-ins are often safer after a power loss.' },
  { n: 8,  id: 'lesson-08', date: '2026-12-22', status: 'ready', file: 'lesson-08.js', build: 'l8-run-request',
    title: 'Internal bits, memory & the one-coil rule', summary: 'Bits with no wires, notes-to-self like RUN_REQ, and the double-coil bug.' },
  { n: 9,  id: 'lesson-09', date: '2026-12-25', status: 'ready',   file: 'lesson-09.js', build: 'l9-delay-lamp',
    title: 'Timers I: TON on-delay', summary: 'PRE, ACC, EN, TT and DN — wait a few seconds before doing something.' },
  { n: 10, id: 'lesson-10', date: '2026-12-28', status: 'ready',   file: 'lesson-10.js', build: 'l10-fan-rundown',
    title: 'Timers II: TOF off-delay', summary: 'Keep something running for a while after the signal goes away.' },
  { n: 11, id: 'lesson-11', date: '2026-12-31', status: 'ready',   file: 'lesson-11.js', build: 'l11-service-reminder',
    title: 'Timers III: RTO retentive timer & RES', summary: 'A timer that remembers — runtime hours and maintenance reminders.' },
  { n: 12, id: 'lesson-12', date: '2027-01-03', status: 'planned', file: null, build: 'horn',
    title: 'Project: conveyor start warning horn', summary: 'Put it together: seal-in + TON + TT/DN bits. Build: the warning-horn scenario.' },
  { n: 13, id: 'lesson-13', date: '2027-01-06', status: 'planned', file: null, build: null,
    title: 'Counters: CTU, CTD and RES', summary: 'Count parts, reach a batch size, reset.' },
  { n: 14, id: 'lesson-14', date: '2027-01-09', status: 'planned', file: null, build: null,
    title: 'One-shots (ONS) & signal edges', summary: '“Just pressed” vs “held down” — one press, one action.' },
  { n: 15, id: 'lesson-15', date: '2027-01-12', status: 'planned', file: null, build: null,
    title: 'Compare instructions (EQU, NEQ, GRT, LES…)', summary: 'Contacts that check numbers instead of bits.' },
  { n: 16, id: 'lesson-16', date: '2027-01-15', status: 'planned', file: null, build: null,
    title: 'Analog basics & scaling', summary: '4–20 mA, raw counts and engineering units (0–100 %).' },
  { n: 17, id: 'lesson-17', date: '2027-01-18', status: 'planned', file: null, build: null,
    title: 'Tank level control with hysteresis', summary: 'Pump on at low, off at high — no chattering.' },
  { n: 18, id: 'lesson-18', date: '2027-01-21', status: 'planned', file: null, build: null,
    title: 'Sequencing: steps & state logic', summary: 'Do things in order: fill → mix → drain, one step at a time.' },
  { n: 19, id: 'lesson-19', date: '2027-01-24', status: 'planned', file: null, build: null,
    title: 'Troubleshooting & reading someone else’s ladder', summary: 'Follow the power, find the blocking contact, cross-reference tags.' },
  { n: 20, id: 'lesson-20', date: '2027-01-27', status: 'planned', file: null, build: null,
    title: 'Capstone: a mini sorting machine', summary: 'Everything together: start/stop, sensors, timers, counters and a sequence.' }
];
