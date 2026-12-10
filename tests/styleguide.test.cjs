// Style guide v1.1 conformance checks. ctx = { browser, ok, url, errors, root }
const fs = require('fs'), path = require('path');
module.exports = async function (ctx) {
  const { browser, ok, url, errors, root } = ctx;
  // ---- static: no mirror links, no retired brand lockup in visible text ----
  const textFiles = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.git', 'screenshots-demo', 'dist'].includes(f.name)) continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else if (/\.(js|css|html|md|json|yml)$/.test(f.name)) textFiles.push(p);
  } })(root);
  const needle = 'git' + 'hack';
  const hits = textFiles.filter((f) => !/tests[\\/](styleguide|verify)\.test?\.js$|tests[\\/]styleguide\.test\.js$/.test(f) && fs.readFileSync(f, 'utf8').toLowerCase().includes(needle)).map((f) => path.relative(root, f));
  ok(hits.length === 0, 'no ' + needle + ' links anywhere (README, app, docs)' + (hits.length ? ': ' + hits.join(', ') : ''));
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8');
  ok(/<title>Ladder Lab/.test(html) && /<h1>Ladder Lab<\/h1>/.test(appSrc) && !/LADDER<span>/.test(html + appSrc), 'title and header say "Ladder Lab" (no LADDER//LAB lockup)');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  ok(/^# Ladder Lab/.test(readme) && !/LADDER\/\/LAB/.test(readme), 'README is titled Ladder Lab');
  ok(!textFiles.some((f) => !/tests[\\/]/.test(f) && /LADDER\/\/LAB/.test(fs.readFileSync(f, 'utf8'))), 'no LADDER//LAB left in any source or doc file');
  const fmtDoc = fs.readFileSync(path.join(root, 'curriculum/LESSON_FORMAT.md'), 'utf8');
  ok(/exactly 8 questions, 7 correct to pass/.test(fmtDoc) && !/5–8 items/.test(fmtDoc) && !/5–8\s+items|§6, 5–8/.test(fmtDoc), 'LESSON_FORMAT.md states 8 questions / 7 to pass');
  const plan = fs.readFileSync(path.join(root, 'curriculum/PLAN.md'), 'utf8');
  ok(/\| 2 \| 2026-12-06 \|/.test(plan) && /\| 4 \| 2026-12-10 \|/.test(plan) && /\| 5 \| 2026-12-13 \|/.test(plan) && /\| 20 \| 2027-01-27 \|/.test(plan) && /## Lesson 2 — .* · 2026-12-06/.test(plan) && /## Lesson 5 — .* · 2026-12-13/.test(plan) && /## Lesson 20 — .* · 2027-01-27/.test(plan), 'PLAN.md: Lesson 2 on 2026-12-06, Lesson 4 on 2026-12-10, then every 3 days from Lesson 5 (2026-12-13), Lesson 20 on 2027-01-27');

  const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('styleguide: ' + m.text()); });
  pg.on('pageerror', (e) => errors.push('styleguide pageerror: ' + e.message));

  // ---- quiz: 8 questions, 7 to pass ----
  await pg.goto(url); await pg.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  const q = await pg.evaluate(() => ({ n: window.LadderLessons.get(1).quiz.questions.length, len: window.LadderTrainer.quiz.QUIZ_LENGTH, mark: window.LadderTrainer.quiz.PASS_MARK }));
  ok(q.n === 8 && q.len === 8 && q.mark === 7, 'quiz rule: Lesson 1 has 8 questions; engine pass mark is 7 of 8');

  // ---- tags and red ----
  await pg.goto(url + '#lesson/1/s/no-nc'); await pg.waitForSelector('#lessonBody .wgt-device');
  const cls = await pg.evaluate(() => ({ stop: document.querySelector('#lessonBody .wpb[data-tag="STOP_PB"]').className, start: document.querySelector('#lessonBody .wpb[data-tag="START_PB"]').className }));
  ok(/\bstop\b/.test(cls.stop) && /\bstart\b/.test(cls.start), 'STOP_PB is the red (stop) button, START_PB is green');
  await pg.goto(url + '#lesson/1/s/flip'); await pg.waitForSelector('#lessonBody .wgt-ladder');
  ok(await pg.locator('#lessonBody .wpb.stop').count() === 0, 'slide 12: no red button — the NC guard switch is not a stop button, so it is not red');
  await pg.goto(url + '#lesson/1/s/stop-wiring'); await pg.waitForSelector('#lessonBody .wgt-stopcmp');
  ok(await pg.locator('#lessonBody .wside .wpb[data-tag="STOP_PB"]').count() === 2, 'STOP wiring widget uses the tag STOP_PB (not bare STOP)');
  const tags = await pg.evaluate(() => {
    const bare = new Set(['START', 'STOP', 'ESTOP']), found = [];
    const L = window.LadderLessons.get(1);
    const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.tag === 'string' && bare.has(o.tag)) found.push(o.tag); Object.values(o).forEach(walk); };
    walk(L); return found;
  });
  ok(tags.length === 0, 'no bare START / STOP / ESTOP tags in Lesson 1 data');
  await pg.goto(url + '#lesson/1/s/inputs'); await pg.waitForSelector('#lessonBody .scard.donts h4');
  const donts = await pg.$eval('#lessonBody .scard.donts h4', (e) => getComputedStyle(e).color);
  const [r, g] = donts.match(/\d+/g).map(Number);
  ok(!(r > 200 && g < 140), '“Don’t” cards are amber, not red (red is for stop / fault only): ' + donts);

  // ---- "Some brands call this" notes on instruction slides ----
  const brands = await pg.evaluate(() => { const S = window.LadderLessons.get(1).slides; const g = (id) => (S.find((s) => s.id === id) || {}).note || '';
    return { xic: g('xic'), ote: g('ote'), flip: g('flip') }; });
  ok(/Some brands call this/.test(brands.xic) && /Some brands call this/.test(brands.ote) && /Some brands call XIO/.test(brands.flip), 'XIC, OTE and XIO slides carry a “Some brands call this …” note');

  // ---- field note + glossary terms ----
  await pg.goto(url + '#lesson/1/s/outputs'); await pg.waitForSelector('#lessonBody .fieldnote');
  const fn = await pg.textContent('#lessonBody .fieldnote');
  ok(/Field note/.test(fn) && /inductive/i.test(fn) && /relay coils, solenoids and contactor coils/i.test(fn) && /flyback diode/i.test(fn) && /snubber/i.test(fn) && /MOV/.test(fn) && /bouncy|noisy/i.test(fn) && /decoupling capacitor/i.test(fn), 'Field note covers inductive loads (relay coils, solenoids, contactors), noisy/bouncy inputs and supply decoupling');
  const href = await pg.getAttribute('#lessonBody .fieldnote a', 'href');
  ok(href === 'https://snydergj.github.io/automation-lab/' && (await pg.getAttribute('#lessonBody .fieldnote a', 'target')) === '_blank', 'Field note links to Automation Lab (opens in a new tab)');
  ok(await pg.locator('#lessonBody .fieldnote .gl-missing').count() === 0 && await pg.locator('#lessonBody .fieldnote .gl[data-term="flyback-diode"]').count() === 1, 'Field note glossary links resolve');
  const wc = await pg.evaluate(() => (window.getComputedStyle(document.querySelector('.fieldnote h4')).color));
  ok(!!wc, 'Field note renders');
  await pg.locator('#lessonBody .fieldnote .gl[data-term="snubber"]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await pg.waitForTimeout(300);
  await pg.waitForTimeout(300);
  { const bb = await pg.locator('#lessonBody .fieldnote .gl[data-term="snubber"]').boundingBox(); await pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }   // plain click, no extra scroll (a scroll closes the popover by design)
  await pg.waitForSelector('#glossPop');
  ok(/RC snubber/i.test(await pg.textContent('#glossPop')) && /resistor and capacitor/.test(await pg.textContent('#glossPop')), 'tapping “RC snubber” opens its glossary popover');
  await pg.keyboard.press('Escape');
  const gl = await pg.evaluate(() => ['snubber', 'flyback-diode', 'mov', 'decoupling-capacitor'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(1)); }));
  ok(gl.every(Boolean), 'glossary has snubber, flyback diode, MOV and decoupling capacitor (taught in Lesson 1)');
  ok(await pg.evaluate(() => window.LadderGlossary.get('MOV').expand) === 'Metal Oxide Varistor', 'MOV is spelled out: Metal Oxide Varistor');

  // ---- embedded calculator (timer-preset) ----
  await pg.goto(url + '#horn'); await pg.waitForSelector('.calc[data-calc="timer-preset"]');
  const c = '.calc[data-calc="timer-preset"]';
  ok((await pg.inputValue(c + ' input[type="number"] >> nth=1')) === '300' && /3 s/.test(await pg.textContent(c + ' .calc-result')), 'calculator: default example 3 s at 0.01 s per count = preset 300');
  await pg.fill(c + ' input >> nth=0', '5'); await pg.waitForTimeout(50);
  await pg.fill(c + ' input >> nth=1', '2500'); await pg.waitForTimeout(50);
  ok((await pg.inputValue(c + ' input >> nth=0')) === '25', 'calculator: typing a preset (2500 × 0.01 s) fills in 25 s');
  await pg.fill(c + ' input >> nth=1', '-4'); await pg.waitForTimeout(50);
  ok(await pg.locator(c + ' .calc-result.calc-invalid').count() === 1, 'calculator: invalid input is flagged with .calc-invalid');
  await pg.click(c + ' [data-act="calc-reset"]'); await pg.waitForTimeout(50);
  ok((await pg.inputValue(c + ' input >> nth=1')) === '300', 'calculator: Reset restores the example');
  ok(await pg.evaluate(() => { const m = window.LadderCalcs.math.timerPreset; return m.fromSeconds(0.001, 3) === 3000 && m.fromPreset(0.01, 300) === 3; }), 'calculator maths: 3 s @ 1 ms = 3000; 300 × 0.01 s = 3 s');
  await pg.close();
};
