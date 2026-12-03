/* LADDER//LAB — Pro tips: small, dismissible, random toasts with practical advice.
   - fires on triggers (place contact/coil, branch, TON, tag set, PLC run)
   - ~33% chance, >= 25 s cooldown, no repeats per trigger until the whole pool has been shown
   - on/off toggle (persisted by flow.js). Randomness is replaceable/seedable so tests can control it.
   Generic, vendor-neutral advice. Exposes window.LadderRand and window.LadderTips. */
(function () {
'use strict';

/* ---- randomness (seedable) ---- */
const Rand = {
  fn: Math.random,
  next() { return Rand.fn(); },
  seed(n) { let a = (n >>> 0) || 1; Rand.fn = function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  unseed() { Rand.fn = Math.random; },
  shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Rand.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
};
window.LadderRand = Rand;

/* ---- the pool: { id, on:[triggers], cat, text } ---- */
const TIPS = [
  /* placing contacts */
  { id: 'led', on: ['place_contact', 'run'], cat: 'Troubleshooting', text: 'Troubleshooting a "dead" input? Check the input LED on the PLC card first. LED on = the signal reached the PLC; LED off = go look at the wiring, the device or the power, not the logic.' },
  { id: 'bitnotdevice', on: ['place_contact'], cat: 'Basics', text: 'A contact asks about a <b>bit</b>, not about the physical device. How the device is wired (NO or NC) decides what that bit means. Always check the wiring before choosing XIC or XIO.' },
  { id: 'readable', on: ['place_contact', 'branch'], cat: 'Style', text: 'Keep rungs short enough to read in a few seconds. If a rung gets crowded, split the logic with an internal bit (like RUN_REQ) and use that bit in the next rung.' },
  { id: 'xio_use', on: ['place_contact'], cat: 'Basics', text: 'XIO is great for "only when this is NOT happening": fault bits, interlocks, "other motor not running". Read it as "if this is false".' },
  { id: 'comments', on: ['place_contact', 'tag', 'place_coil'], cat: 'Style', text: 'Add a short description to every tag and a comment on every rung. The person troubleshooting at 3 a.m. may well be you in six months.' },
  { id: 'click_flip', on: ['place_contact'], cat: 'Editor', text: 'Click the symbol of a placed contact to flip XIC ⇄ XIO. Real programming software lets you do the same with one keystroke. Always re-read the rung afterwards.' },
  /* placing coils */
  { id: 'one_ote', on: ['place_coil'], cat: 'Gotcha', text: 'Use only <b>one OTE per output bit</b>. Two coils for the same bit means the last one scanned wins — a classic, hard-to-find bug. Combine the conditions with a branch (OR) in one rung instead.' },
  { id: 'ote_nomem', on: ['place_coil'], cat: 'Basics', text: 'An OTE has no memory: it drops the instant its rung goes false. If you need it to stay on, build a seal-in on purpose (or use a latch instruction deliberately).' },
  { id: 'hardwired_estop', on: ['place_coil', 'run'], cat: 'Safety', text: 'Emergency stops are <b>hardwired</b> to cut power to the load, independent of the PLC program. A STOP button in your logic is a normal stop, not a safety function.' },
  { id: 'scan_order', on: ['place_coil', 'run'], cat: 'Scan', text: 'Scan order matters. A contact placed <i>after</i> a coil in the program sees the new value this scan; one placed <i>before</i> it sees the value from the previous scan.' },
  { id: 'output_card', on: ['place_coil'], cat: 'Hardware', text: 'A PLC output is not a power supply. Check the output card rating (current, AC/DC, relay vs transistor) and use a contactor or interposing relay for motors and big loads.' },
  { id: 'safe_state', on: ['place_coil', 'run'], cat: 'Safety', text: 'Ask "what should this output do when the PLC stops or faults?" Design so the answer is the safe state — usually motor off, valve closed, brake applied.' },
  /* tags */
  { id: 'naming', on: ['tag', 'place_contact'], cat: 'Style', text: 'Name tags by function, not address: <code>CONV1_MOTOR_RUN</code> tells a story; <code>O:2/0</code> does not. Equipment + function is a good pattern.' },
  { id: 'prefix', on: ['tag'], cat: 'Style', text: 'A consistent prefix pays off: PB_ for push buttons, LS_ for limit switches, PE_ for photo-eyes, M_ for motor outputs. Tag lists become searchable and self-documenting.' },
  { id: 'spare', on: ['tag'], cat: 'Style', text: 'Label unused I/O points SPARE and never reuse a tag for two jobs. Everyone should be able to trust that one name means one thing.' },
  { id: 'polarity', on: ['tag', 'tag_stop'], cat: 'Safety', text: 'Pick one convention for safety-type inputs: 1 = healthy / OK (stops, overloads, guard doors). Then the logic reads the same everywhere and a broken wire reads as "not OK".' },
  { id: 'nc_stop', on: ['tag_stop', 'tag'], cat: 'Wiring', text: 'STOP buttons are wired <b>NC</b> so a broken wire or loose terminal stops the machine (fail-safe). The input bit is 1 at rest, so the rung uses <b>XIC</b>. If the motor never starts, check you did not use XIO.' },
  { id: 'stop_series', on: ['tag_stop'], cat: 'Basics', text: 'STOP belongs in <b>series</b> with the whole start/seal-in group. If you put it inside a branch, the other path can keep the motor running.' },
  { id: 'seal_own_bit', on: ['tag_seal'], cat: 'Basics', text: 'The seal-in contact uses the <b>output\'s own bit</b> (the same tag as the coil) in parallel with START. That is how the output "holds itself on" after the button is released.' },
  { id: 'seal_internal', on: ['tag_seal'], cat: 'Style', text: 'Sealing with an internal bit like RUN_REQ (instead of the physical output) lets you add interlocks and permissives without touching the output rung. Many real programs do it this way.' },
  /* branches */
  { id: 'branch_or', on: ['branch'], cat: 'Basics', text: 'A branch is OR logic: any path that passes power energizes the rung. Typical uses: two start stations, auto OR manual, and the seal-in.' },
  { id: 'empty_leg', on: ['branch'], cat: 'Gotcha', text: 'An empty branch leg is a jumper wire! Power flows right past it, so the rung is always true. Fill the leg or delete it.' },
  { id: 'branch_stop', on: ['branch'], cat: 'Gotcha', text: 'Keep the branch around only the <b>start conditions</b> (START OR seal-in). STOP, overloads and interlocks go in series after or before it so nothing can bypass them.' },
  { id: 'branch_simplify', on: ['branch'], cat: 'Style', text: 'If a branch turns into a maze of paths, you are probably doing too much in one rung. Create an internal bit for the "OR" part and use that bit in the main rung.' },
  /* timers */
  { id: 'ton_reset', on: ['ton'], cat: 'Timers', text: 'A TON only counts while its rung is true. When the rung goes false, ACC resets to 0 and DN drops — it forgets. To <i>keep</i> the time, you want a retentive timer (RTO) instead.' },
  { id: 'units', on: ['ton'], cat: 'Timers', text: 'Check the time units when setting the PRE! Some PLCs use ms, others a time base (0.01 s, 1 s). "3" and "3000" is the difference between a blink and a long wait.' },
  { id: 'tt_dn', on: ['ton'], cat: 'Timers', text: 'Use <code>.TT</code> for "while waiting" actions (warning horn, flashing light) and <code>.DN</code> for "after the wait" actions (start the motor). Both come free with every timer.' },
  { id: 'horn_safety', on: ['ton'], cat: 'Safety', text: 'A start-up warning horn or beacon is good practice on conveyors that can start without warning. Timers are logic, though — check your local safety standards for what is actually required.' },
  { id: 'self_dn', on: ['ton'], cat: 'Gotcha', text: 'Do not feed a timer\'s own <code>.DN</code> back into its own rung. When it finishes, the rung drops, the timer resets, and it chatters on and off.' },
  { id: 'timer_bits', on: ['ton', 'tag'], cat: 'Timers', text: 'Timer bits are tags too. <code>T1.EN</code>, <code>T1.TT</code> and <code>T1.DN</code> can be used as contacts anywhere, and ACC is the running count you can watch online.' },
  /* running */
  { id: 'mode_key', on: ['run'], cat: 'Troubleshooting', text: 'On a real controller, check the mode key / mode switch first: RUN, PROG or REMOTE. A PLC in PROG does not scan, and its outputs are off.' },
  { id: 'clear_area', on: ['run'], cat: 'Safety', text: 'Before switching a real PLC to RUN, make sure the area is clear and that the outputs cannot start something unexpectedly. Lock out and tag out when working on the machine.' },
  { id: 'online_green', on: ['run'], cat: 'Troubleshooting', text: 'Online monitoring (the green power flow) is a technician\'s best friend. Find the rung that should be true, then walk left to right until you find the first contact that is not passing power.' },
  { id: 'scan_time', on: ['run'], cat: 'Scan', text: 'Scan time is how long one loop takes. Keep programs lean: a very long scan makes the machine slow to react, and a watchdog fault trips if it takes too long.' },
  { id: 'force_careful', on: ['run'], cat: 'Troubleshooting', text: 'Forcing I/O on a real machine overrides your logic and can defeat safeguards. Use it sparingly, tell everyone nearby, and always remove forces when you are done.' }
];

/* ---- state & config ---- */
const cfg = { chance: 0.33, cooldownMs: 25000, autoHideMs: 16000, enabled: true };
const shown = {};           // trigger -> Set of tip ids shown since the pool was last exhausted
let lastTs = -Infinity, last = null, forceNext = false, timer = null, count = 0;
const log = [];

const poolFor = (trigger) => TIPS.filter((t) => t.on.includes(trigger));
const $ = (q) => document.querySelector(q);

function hide() { const el = $('#tipToast'); if (el) el.classList.remove('show'); clearTimeout(timer); }
function render(tip) {
  const el = $('#tipToast'); if (!el) return;
  el.querySelector('.tip-cat').textContent = tip.cat;
  el.querySelector('.tip-text').innerHTML = tip.text;
  el.dataset.tip = tip.id;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(timer); timer = setTimeout(hide, cfg.autoHideMs);
}

/* trigger(name) -> the tip shown, or null */
function trigger(name, opts) {
  opts = opts || {};
  if (!cfg.enabled) return null;
  const pool = poolFor(name); if (!pool.length) return null;
  const now = Date.now();
  const forced = forceNext || opts.force; forceNext = false;
  if (!forced) {
    if (now - lastTs < cfg.cooldownMs) return null;
    if (Rand.next() >= cfg.chance) return null;
  }
  const seen = shown[name] || (shown[name] = new Set());
  let fresh = pool.filter((t) => !seen.has(t.id));
  if (!fresh.length) { seen.clear(); fresh = pool.slice(); }     // whole pool shown -> start a new round
  const tip = fresh[Math.floor(Rand.next() * fresh.length)];
  seen.add(tip.id);
  lastTs = now; last = tip; count++;
  log.push({ trigger: name, id: tip.id });
  render(tip);
  return tip;
}

function init() {
  const el = $('#tipToast'); if (!el || el._bound) return; el._bound = true;
  el.querySelector('.tip-x').addEventListener('click', hide);
}

window.LadderTips = {
  TIPS, cfg, init, trigger, hide, poolFor,
  setEnabled(on) { cfg.enabled = !!on; if (!on) hide(); },
  isEnabled: () => cfg.enabled,
  setChance(p) { cfg.chance = p; }, setCooldown(ms) { cfg.cooldownMs = ms; },
  forceNext() { forceNext = true; },
  reset() { Object.keys(shown).forEach((k) => delete shown[k]); lastTs = -Infinity; last = null; count = 0; log.length = 0; hide(); },
  resetCooldown() { lastTs = -Infinity; },
  last: () => last, count: () => count, log: () => log.slice(),
  shownCount: (name) => (shown[name] ? shown[name].size : 0)
};
})();
