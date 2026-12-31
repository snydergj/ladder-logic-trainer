// Headless verification: lessons (home, slide decks, widgets, glossary, quiz, build), both practice scenarios, learning flow.
// Usage: node tests/verify.js
// Requires playwright-core (npm i playwright-core) and a Chrome/Chromium binary (CHROME=/path to override).
const path = require('path');
const fs = require('fs');
const checkLesson = require('./lesson-checks.cjs');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/workspace/pw-tools/node_modules/playwright-core'); }
const root = path.resolve(__dirname, '..');
const shots = process.env.SHOTS_DIR || path.join(root, 'screenshots-demo');
const exe = process.env.CHROME || '/usr/bin/google-chrome';
// Runs against the BUILT app: `npm run build && npm run preview` serves dist at http://localhost:4173/ladder-logic-trainer/
// (the default). APP_URL=https://snydergj.github.io/ladder-logic-trainer/ runs the same suite against the live site.
const url = process.env.APP_URL || 'http://localhost:4173/ladder-logic-trainer/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const quiet = (pg) => pg.evaluate(() => { document.querySelector('#toast').classList.remove('show'); window.scrollTo(0, 0); });
const ensureBuild = async (pg) => { if (await pg.locator('#skipBuild').isVisible()) await pg.click('#skipBuild'); await pg.waitForSelector('#rungs .rung'); };
// answer the current quiz question; mode 'right' | 'wrong'. Returns the question type.
const answerQ = async (pg, mode) => {
  const type = await pg.evaluate(() => document.querySelector('.qcard').dataset.qtype);
  const ci = await pg.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  const n = await pg.locator('.qopt').count();
  await pg.click('.qopt[data-i="' + (mode === 'right' ? ci : (ci + 1) % n) + '"]');
  return type;
};
// run a whole quiz attempt answering `rights` questions correctly (first N), the rest wrongly
const runQuiz = async (pg, rights, shotAt) => {
  const types = []; let n = (await pg.evaluate(() => window.LadderTrainer.quiz.state())).total;
  for (let i = 0; i < n; i++) {
    const ty = await answerQ(pg, i < rights ? 'right' : 'wrong'); types.push(ty);
    if (shotAt && ty === 'run' && shotAt.pending) { shotAt.pending = false; await pg.waitForTimeout(250); await quiet(pg); await pg.waitForTimeout(400); await pg.screenshot({ path: shotAt.file }); }
    await pg.click('#qNext');
  }
  return types;
};

(async () => {
  const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(url + '#seal');     // practice scenario 1 (the app home is now the lesson list; tested in the LESSONS section)
  await page.waitForSelector('#learnView .lcard');
  ok(errors.length === 0, 'page loads with no console errors (' + url + ')');
  const cfg0 = await page.evaluate(() => ({ chance: window.LadderTrainer.tips.cfg.chance, cd: window.LadderTrainer.tips.cfg.cooldownMs }));
  await page.evaluate(() => window.LadderTrainer.tips.setChance(0));   // deterministic: no random tips except in the tips section
  ok((await page.evaluate(() => window.LadderTrainer.LLM_CONFIG)).enabled === false &&
     (await page.evaluate(() => window.LadderTrainer.LLM_CONFIG.apiKey)) === '', 'LLM_CONFIG is off and apiKey is empty');
  ok(await page.locator('#scenarioTabs button').count() === 2, 'scenario picker shows 2 scenarios');

  /* =============== LEARNING FLOW: Learn > Quiz > Build =============== */
  console.log('\n--- Learning flow (scenario 1) ---');
  const stepNow = () => page.evaluate(() => document.body.dataset.step);
  ok(await stepNow() === 'learn', 'first visit opens on the Learn step');
  ok(await page.locator('#stepper button').count() === 3 && (await page.textContent('#stepper')).replace(/\s+/g, '').includes('1Learn›2Quiz›3Build'), 'stepper shows Learn › Quiz › Build');
  ok((await page.getAttribute('#stepper button[data-step="learn"]', 'aria-current')) === 'step' && (await page.getAttribute('#stepper button[data-step="build"]', 'aria-disabled')) === 'true', 'Learn is the current step, Build is locked');
  ok(!(await page.locator('main.grid').isVisible()) && !(await page.locator('#runBtn').isVisible()), 'simulator + RUN button hidden until unlocked');
  const titles = await page.$$eval('#learnBody .lcard h3', (l) => l.map((x) => x.textContent));
  const need1 = ['Power rails', 'Rungs', 'scan', 'XIC', 'XIO', 'OTE', 'Series', 'Branches', 'Seal-in', 'NO vs NC', 'STOP is XIC'];
  ok(need1.every((k) => titles.some((x) => x.includes(k))) && titles.length === 11, 'learn page covers all 11 basics: ' + titles.length + ' cards');
  ok(await page.locator('#learnBody .lcard svg.fsvg').count() >= 11 && await page.locator('#learnBody .lanalogy').count() === 11, 'every card has an SVG figure and an analogy');
  ok(!(titles.some((x) => x.includes('TON'))), 'scenario 1 reading has no timer content');
  const learnTxt = await page.textContent('#learnBody');
  ok(/Examine If Closed/.test(learnTxt) && /Examine If Open/.test(learnTxt) && /NC \(normally closed\)/.test(learnTxt) && /fail-safe/.test(learnTxt), 'reading explains XIC/XIO wording, NC devices and fail-safe STOP');
  ok(await page.locator('#learnBody .lcard[data-sec="stopxic"] .wgt-stopcmp').count() === 1, 'seal learn page embeds the live STOP wiring comparison next to the existing explanation');
  ok(await page.locator('#learnBody .lcard[data-sec="stopxic"] a[href="#lesson/1/s/stop-wiring"]').count() === 1, 'seal learn page links to the Lesson 1 STOP wiring slide');
  ok((await page.getAttribute('#learnBody .wside[data-kind="nc-xic"]', 'data-out')) === '1' && (await page.getAttribute('#learnBody .wside[data-kind="no-xio"]', 'data-out')) === '1', 'learn-page widget: both motors ON at rest');
  await page.click('#learnBody .wside[data-kind="nc-xic"] [data-act="cut"]'); await page.waitForTimeout(100);
  ok((await page.getAttribute('#learnBody .wside[data-kind="nc-xic"]', 'data-out')) === '0' && (await page.getAttribute('#learnBody .wside[data-kind="nc-xic"]', 'data-broken')) === '1', 'learn-page widget: cut NC+XIC wire → motor stops (fail-safe)');
  await page.click('#learnBody .wside[data-kind="no-xio"] [data-act="cut"]'); await page.waitForTimeout(100);
  ok((await page.getAttribute('#learnBody .wside[data-kind="no-xio"]', 'data-out')) === '1' && (await page.getAttribute('#learnBody .wside[data-kind="no-xio"]', 'data-hazard')) === '1', 'learn-page widget: cut NO+XIO wire → motor keeps running (dangerous)');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '10-learn-seal-infographic.png'), fullPage: true });
  await page.click('#stepper button[data-step="build"]', { force: true });   // aria-disabled, but still clickable
  ok(await stepNow() === 'learn' && await page.locator('#toast.show').count() === 1, 'clicking locked Build stays on Learn and shows a lock message');

  // --- fail the quiz ---
  await page.click('#toQuiz');
  ok(await stepNow() === 'quiz' && (await page.textContent('#qCount')) === 'Question 1 of 8', 'Take the quiz → quiz step, "Question 1 of 8"');
  const qCounts = await page.evaluate(() => window.LadderTrainer.scenarios.map((s) => window.LadderTrainer.quiz.count(s)));
  ok(qCounts.every((n) => n >= 5 && n <= 8), 'each scenario has 5–8 quiz questions: ' + qCounts.join(', '));
  await page.evaluate(() => window.LadderTrainer.rand.seed(5)); await page.evaluate(() => window.LadderTrainer.quiz.start('seal'));
  const sA = await page.evaluate(() => JSON.stringify([window.LadderTrainer.quiz.order(), window.LadderTrainer.quiz.optionOrder()]));
  await page.evaluate(() => window.LadderTrainer.rand.seed(5)); await page.evaluate(() => window.LadderTrainer.quiz.start('seal'));
  const sB = await page.evaluate(() => JSON.stringify([window.LadderTrainer.quiz.order(), window.LadderTrainer.quiz.optionOrder()]));
  await page.evaluate(() => window.LadderTrainer.rand.seed(6)); await page.evaluate(() => window.LadderTrainer.quiz.start('seal'));
  const sC = await page.evaluate(() => JSON.stringify([window.LadderTrainer.quiz.order(), window.LadderTrainer.quiz.optionOrder()]));
  ok(sA === sB && sA !== sC, 'quiz shuffle is seedable: same seed → same order, different seed → different order');
  await page.evaluate(() => window.LadderTrainer.rand.unseed());
  // wrong answer shows red feedback + explanation, right answer is highlighted
  await answerQ(page, 'wrong');
  ok(await page.locator('.qfb.bad').count() === 1 && await page.locator('.qopt.wrong').count() === 1 && await page.locator('.qopt.right').count() === 1 && (await page.textContent('.qfb')).length > 60, 'wrong answer: red feedback, right option highlighted, explanation shown');
  ok(await page.locator('.qopt:disabled').count() === await page.locator('.qopt').count(), 'options lock after answering');
  await page.click('#qNext');
  for (let i = 1; i < 8; i++) { await answerQ(page, 'wrong'); await page.click('#qNext'); }
  ok(await page.locator('#qResult.fail').count() === 1 && (await page.textContent('#qResult')).includes('0 / 8') && /need 7 of 8/.test(await page.textContent('#qResult')), 'all wrong → fail result "0 / 8" (needs 7 of 8)');
  ok(await page.locator('#qResult .qmiss').count() === 8, 'fail result lists the 8 missed questions with answers');
  await page.click('#stepper button[data-step="build"]', { force: true });
  ok(await stepNow() === 'quiz' && !(await page.locator('main.grid').isVisible()), 'failed quiz: simulator stays locked');
  let pr = await page.evaluate(() => window.LadderTrainer.flow.progress());
  ok(pr.seal.passed === false && pr.seal.attempts === 1 && pr.seal.learn === true, 'progress saved: attempts=1, not passed');
  await page.click('#qReviewBtn');
  ok(await stepNow() === 'learn', '"Review the reading" returns to Learn');
  await page.click('#toQuiz'); await page.waitForSelector('.qcard');

  // --- pass the quiz (also exercises all question types) ---
  const sh = { pending: true, file: path.join(shots, '11-quiz-question-feedback.png') };
  const tys = await runQuiz(page, 8, sh);
  ok(['symbol', 'mcq', 'run'].every((k) => tys.includes(k)), 'scenario 1 quiz mixes question types: ' + [...new Set(tys)].join(', '));
  ok(await page.locator('#qResult.pass').count() === 1 && (await page.textContent('#qResult')).includes('8 / 8'), '8/8 → pass result');
  await page.waitForTimeout(250); await quiet(page);
  await page.screenshot({ path: path.join(shots, '16-quiz-passed.png') });
  ok((await page.getAttribute('#stepper button[data-step="build"]', 'aria-disabled')) === 'false', 'Build step unlocks after passing');
  await page.click('#qOpenSim');
  await page.waitForSelector('#rungs .rung');
  await page.waitForSelector('#runBtn', { state: 'visible' });
  ok(await stepNow() === 'build' && await page.locator('main.grid').isVisible() && await page.locator('#runBtn').isVisible(), 'Open the simulator → Build step with editor visible');
  pr = await page.evaluate(() => window.LadderTrainer.flow.progress());
  ok(pr.seal.passed === true && pr.seal.best === 8 && pr.seal.attempts === 2, 'progress saved: passed, best 8, attempts 2');
  await page.reload(); await page.waitForSelector('#rungs .rung');
  ok(await stepNow() === 'build', 'after reload the passed scenario opens straight on Build (localStorage)');
  ok((await page.textContent('#stepNote')).includes('Quiz passed'), 'stepper note says "Quiz passed"');
  await page.evaluate(() => window.LadderTrainer.tips.setChance(0));
  await page.click('#stepper button[data-step="learn"]');
  ok(await stepNow() === 'learn' && await page.locator('#learnBody .lcard').count() === 11, 'can revisit Learn from Build');
  await page.click('#stepper button[data-step="build"]'); await page.waitForSelector('#rungs .rung');

  console.log('\n--- Learning flow (scenario 2: timers) ---');
  await page.click('#scenarioTabs button[data-id="horn"]');
  ok(await stepNow() === 'learn' && (await page.getAttribute('#stepper button[data-step="build"]', 'aria-disabled')) === 'true', 'horn scenario has its own gate (locked, starts on Learn)');
  const hTitles = await page.$$eval('#learnBody .lcard h3', (l) => l.map((x) => x.textContent));
  ok(['TON', 'PRE and ACC', 'EN, TT and DN', 'Timing diagram', 'reset rule', 'warning horn'].every((k) => hTitles.some((x) => x.includes(k))), 'horn reading adds TON, PRE/ACC, EN/TT/DN, timing diagram, reset rule, horn walkthrough');
  ok(await page.locator('#learnBody .lgrid.recap .lcard.compact').count() === 7, 'horn reading recaps 7 basics in compact cards');
  const hTxt = await page.textContent('#learnBody');
  ok(/EN/.test(hTxt) && /\bTT\b/.test(hTxt) && /\bDN\b/.test(hTxt) && /\bPRE\b/.test(hTxt) && /\bACC\b/.test(hTxt), 'timer bits EN/TT/DN/PRE/ACC explained');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '15-horn-learn-timers.png'), fullPage: true });
  // threshold: 6/8 = 75% fails, 7/8 = 87.5% passes
  await page.click('#toQuiz'); await page.waitForSelector('.qcard');
  const hty = await runQuiz(page, 6);
  ok(await page.locator('#qResult.fail').count() === 1 && (await page.textContent('#qResult')).includes('6 / 8'), 'horn quiz: 6/8 (75%) fails');
  ok(['symbol', 'mcq', 'run'].every((k) => hty.includes(k)), 'horn quiz mixes question types: ' + [...new Set(hty)].join(', '));
  await page.click('#qRetry'); await page.waitForSelector('.qcard');
  await runQuiz(page, 7);
  ok(await page.locator('#qResult.pass').count() === 1 && (await page.textContent('#qResult')).includes('7 / 8'), 'horn quiz: 7/8 (87.5%) passes (threshold 80%)');
  await page.click('#qOpenSim'); await page.waitForSelector('#rungs .rung');
  ok(await stepNow() === 'build', 'horn simulator unlocked after passing');
  await page.click('#scenarioTabs button[data-id="seal"]'); await page.waitForSelector('#rungs .rung');
  ok(await stepNow() === 'build', 'switching back to scenario 1 → Build (still unlocked)');

  /* =============== SCENARIO 1: seal-in (regression) =============== */
  console.log('\n--- Scenario 1: seal-in ---');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.click('.chip[data-tool="BRANCH"]'); await page.locator('.series.logic > .slot').nth(1).click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.bpaths .series.path').nth(0).locator('.slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.bpaths .series.path').nth(1).locator('.slot').first().click();
  await page.click('.chip[data-tool="OTE"]'); await page.locator('.outslot').click();
  const sels = page.locator('select.tag');
  ok(await sels.count() === 4, 'hand-built rung has 4 taggable elements');
  await sels.nth(0).selectOption('STOP_PB'); await sels.nth(1).selectOption('START_PB'); await sels.nth(2).selectOption('MOTOR');
  let g = await page.evaluate(() => window.LadderTrainer.grade());
  ok(g.feedback.ok, 'hand-built (UI) rung grades as correct: ' + g.feedback.passed + '/' + g.feedback.required);

  await page.click('#clearBtn');
  await page.locator('.chip[data-tool="XIC"]').dragTo(page.locator('.series.logic > .slot').first());
  ok(await page.locator('.series.logic .cell.contact').count() === 1, 'drag-and-drop: XIC dropped onto rung slot');

  await page.click('#loadSolBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score:not([hidden])');
  let states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.slice(0, 5).every((s) => s === 'pass') && states.length === 7, 'solution: all 5 required checks PASS (' + states.join(',') + ')');
  ok(states[5] === 'skipped' && states[6] === 'skipped', 'solution (no OL): bonus checks skipped');
  ok((await page.textContent('#score')).includes('5 / 5'), 'score shows 5 / 5');
  await page.evaluate(() => window.LadderTrainer.loadSolution(true));
  g = await page.evaluate(() => window.LadderTrainer.grade());
  ok(g.results.every((r) => r.status === 'pass'), 'solution + OL: all 7 checks pass');

  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-seal').dataset.s === 'fail');
  const seal = await page.textContent('#chk-seal');
  ok(/missing the seal-in branch around START/.test(seal), 'broken: seal check fails with "missing the seal-in branch around START"');
  ok((await page.getAttribute('#chk-stop', 'data-s')) === 'blocked' && (await page.getAttribute('#chk-start', 'data-s')) === 'pass', 'broken: STOP check blocked, START check passes');

  const c1 = await page.evaluate(() => {
    const T = window.LadderTrainer, M = T.models, res = {};
    const key = (r) => r.results.map((x) => x.id + ':' + x.status).join(',');
    const a = M.solutionSeal(); a.rungs[0].logic[0].type = 'XIO';
    const b = M.solutionSeal(); b.rungs[0].logic[1].paths[1].nodes = [];
    const c = M.solutionSeal(); const stop = c.rungs[0].logic.shift(); c.rungs[0].logic[0].paths[0].nodes.unshift(stop);
    res.xioStop = key(T.gradeProgram(a, 'seal')); res.emptyPath = key(T.gradeProgram(b, 'seal')); res.stopInStartPath = key(T.gradeProgram(c, 'seal'));
    return res;
  });
  ok(/start:fail/.test(c1.xioStop), 'STOP as XIO: START check fails');
  ok(/idle:fail/.test(c1.emptyPath), 'empty branch path: idle check fails');
  ok(/stop:fail/.test(c1.stopInStartPath), 'STOP only in START path: STOP check fails');

  await page.click('#loadSolBtn'); await page.click('#runBtn');
  const box = await page.locator('#startBtn').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === true, 'live: START held -> MOTOR on');
  await page.mouse.up(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === true, 'live: START released -> MOTOR latched');
  ok(await page.locator('#plant.running').count() === 1 && await page.locator('.cell.contact[data-out="1"]').count() >= 2, 'live: plant animating and energized contacts highlighted');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '01-editor-solution-running.png') });
  const sb = await page.locator('#stopBtn').boundingBox();
  await page.mouse.move(sb.x + 20, sb.y + 20); await page.mouse.down(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === false, 'live: STOP held -> MOTOR off');
  await page.mouse.up();
  await page.click('#runBtn');
  await page.click('#loadSolBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-stopwins').dataset.s === 'pass');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '02-grader-all-pass.png'), fullPage: true });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-seal').dataset.s === 'fail');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '03-grader-broken-no-sealin.png'), fullPage: true });
  await page.check('#replayChk'); await page.selectOption('#replaySpeed', '4'); await page.click('#loadSolBtn'); await page.click('#gradeBtn');
  await page.waitForSelector('#plant.running', { timeout: 8000 });
  await page.waitForFunction(() => !document.querySelector('#gradeBtn').disabled, null, { timeout: 30000 });
  ok((await page.textContent('#score')).includes('5 / 5'), 'scenario 1 replay mode finishes with 5 / 5');
  await page.uncheck('#replayChk');
  await page.click('#showSolBtn');
  ok(await page.locator('#solModal:not([hidden]) .cell.contact').count() === 3 && await page.locator('#solLoadOL').isVisible(), 'scenario 1 solution modal renders (with OL option)');
  await page.click('#solClose');

  /* =============== SCENARIO 2: warning horn (TON) =============== */
  console.log('\n--- Scenario 2: conveyor start warning horn (TON) ---');
  await page.click('#scenarioTabs button[data-id="horn"]');
  ok(await page.evaluate(() => window.LadderTrainer.getScenario()) === 'horn' && page.url().endsWith('#horn'), 'scenario picker switches to horn (URL #horn)');
  ok(await page.locator('.chip[data-tool="TON"]').count() === 1, 'TON appears in the palette');
  ok(await page.locator('.chip[data-tool="TON"]').count() === 1 && await page.locator('#ioPanel [data-bit="T1.DN"]').isVisible() && !(await page.locator('#olToggle').isVisible()), 'horn I/O panel (timer row) shown, OL toggle hidden');

  // hand-build the TON rung through the UI: RUN_REQ contact -> TON, preset 3 s
  await page.click('#clearBtn');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.locator('select.tag').nth(0).selectOption('RUN_REQ');
  await page.click('.chip[data-tool="TON"]'); await page.locator('.outslot').click();
  ok(await page.locator('#rungs .cell.timer').count() === 1, 'TON placed into the output slot via UI');
  await page.locator('.cell.timer .presetrow input').fill('3'); await page.locator('.cell.timer .presetrow input').press('Tab');
  await page.locator('.cell.timer .presetrow select').selectOption('s');
  let prog = await page.evaluate(() => window.LadderTrainer.getProgram());
  const ton = prog.rungs[0].outputs[0];
  ok(ton.type === 'TON' && ton.tag === 'T1' && ton.preset_ms === 3000, 'TON preset entered as 3 s => 3000 ms, tag T1 auto-assigned (' + JSON.stringify(ton) + ')');
  await page.locator('.cell.timer .presetrow select').selectOption('ms');
  await page.locator('.cell.timer .presetrow input').fill('2500'); await page.locator('.cell.timer .presetrow input').press('Tab');
  prog = await page.evaluate(() => window.LadderTrainer.getProgram());
  ok(prog.rungs[0].outputs[0].preset_ms === 2500, 'TON preset in ms accepted (2500 ms)');
  await page.click('.chip[data-tool="TON"]'); await page.locator('.series.logic > .slot').first().click();
  ok(await page.locator('#toast.show').count() === 1 && await page.locator('#rungs .cell.timer').count() === 1, 'TON refused in the logic area (timers are outputs)');

  // solution through the grader UI
  await page.click('#loadSolBtn');
  ok(await page.locator('#rungs .rung').count() === 4 && await page.locator('#rungs .cell.timer').count() === 1, 'horn solution loads 4 rungs incl. a TON');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score:not([hidden])');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.length === 7 && states.every((s) => s === 'pass'), 'horn solution: all 7 checks PASS (' + states.join(',') + ')');
  ok((await page.textContent('#score')).includes('7 / 7'), 'horn score shows 7 / 7');

  // broken demo: motor not gated by timer
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-warn').dataset.s === 'fail');
  const warn = await page.textContent('#chk-warn');
  console.log('  warn text:', warn.replace(/\s+/g, ' ').slice(0, 300));
  ok(/isn't gated by the timer done bit/.test(warn), 'broken: "motor isn\'t gated by the timer done bit" explanation');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states[0] === 'pass' && states[1] === 'fail' && states[2] === 'fail' && states[3] === 'pass', 'broken: warn + delay fail, idle + run pass (' + states.join(',') + ')');
  ok(/started <b>0\.\d s|started 0\.\d s/.test((await page.textContent('#chk-delay')).replace(/\s+/g, ' ')) || /started 0\./.test(await page.textContent('#chk-delay')), 'broken: delay check reports the motor started in <1 s');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '08-horn-grader-broken-motor-not-gated.png'), fullPage: true });

  // variants
  const v = await page.evaluate(() => {
    const T = window.LadderTrainer, M = T.models, out = {};
    const X = (t) => M.mkContact('XIC', t), O = (t) => M.mkContact('XIO', t);
    const st = (r) => r.results.map((x) => x.id + ':' + x.status + (x.key ? '(' + x.key + ')' : '')).join(',');
    const run = (p) => T.gradeProgram(p, 'horn');
    // a) horn stays on while running (HORN from RUN_REQ)
    let p = M.solutionHorn(); p.rungs[2].logic = [X('RUN_REQ')]; out.hornStays = run(p);
    // b) timer not reset on STOP: latch has no STOP; STOP only gates the motor rung
    p = M.solutionHorn(); p.rungs[0].logic = [M.mkBranch([[X('START_PB')], [X('RUN_REQ')]])]; p.rungs[3].logic = [X('STOP_PB'), X('T1.DN')]; out.noReset = run(p);
    // c) preset 5 s
    p = M.solutionHorn(); p.rungs[1].outputs[0].preset = 5000; out.preset5 = run(p);
    // d) no latch: START directly enables the timer
    p = M.solutionHorn(); p.rungs[1].logic = [X('START_PB')]; out.noLatch = run(p);
    // e) alternative correct design: preset in ms, horn = RUN_REQ AND NOT DN, MOTOR = DN
    p = M.solutionHorn(); p.rungs[1].outputs[0].preset = 3000; p.rungs[1].outputs[0].unit = 'ms'; p.rungs[2].logic = [X('RUN_REQ'), O('T1.DN')]; out.altOk = run(p);
    // f) empty program
    out.empty = run({ rungs: [M.mkRung([], [])] });
    // g) STOP missing entirely
    p = M.solutionHorn(); p.rungs[0].logic = [M.mkBranch([[X('START_PB')], [X('RUN_REQ')]])]; out.noStop = run(p);
    return Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { s: st(r), ok: r.feedback.ok, texts: r.feedback.items.map((i) => i.text).join(' | ') }]));
  });
  for (const k in v) console.log('  ' + k + ': ' + v[k].s);
  ok(/run:fail\(horn_off\)/.test(v.hornStays.s) && /keeps sounding while the motor runs/.test(v.hornStays.texts), 'variant horn-stays-on: run check fails with "horn keeps sounding while the motor runs"');
  ok(/stop_run:fail\(timer_reset\)/.test(v.noReset.s) && /didn't reset when STOP was pressed/.test(v.noReset.texts), 'variant timer-not-reset-on-STOP: fails with timer reset explanation');
  ok(/delay:fail/.test(v.preset5.s) && /preset is 5 s/.test(v.preset5.texts), 'variant preset 5 s: delay check fails and names the preset');
  ok(/warn:fail\(horn_release\)/.test(v.noLatch.s) && /isn't <b>latched<\/b>/.test(v.noLatch.texts), 'variant no latch: fails with "run request isn\'t latched"');
  ok(v.altOk.ok, 'alternative correct design (ms preset, RUN_REQ + XIO T1.DN horn) is accepted: ' + v.altOk.s);
  ok(!v.empty.ok, 'empty program grades without errors (and fails)');
  ok(/stop_run:fail|stop_during:fail/.test(v.noStop.s), 'variant no STOP in latch: stop checks fail');

  // live sim, real time
  await page.click('#loadSolBtn'); await page.click('#runBtn');
  await page.keyboard.down('s'); await page.waitForTimeout(250); await page.keyboard.up('s');
  await page.waitForTimeout(1300);
  let bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.HORN === true && bits.MOTOR === false && bits['T1.TT'] === true && bits['T1.ACC'] > 800 && bits['T1.ACC'] < 2200, 'live: ~1.5 s after START: horn sounding, motor waiting, timing, ACC=' + Math.round(bits['T1.ACC']) + ' ms');
  ok(await page.locator('#plant.horn-on').count() === 1 && await page.locator('#plant.running').count() === 0, 'live: plant shows horn/beacon, conveyor still');
  ok((await page.textContent('#tmrAcc')).includes('/ 3.0 s') && await page.locator('.cell.timer[data-tt="1"]').count() === 1, 'live: accumulator shown in I/O panel and on the TON element');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '05-horn-warning-sounding.png') });
  await page.waitForTimeout(2200);
  bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.MOTOR === true && bits.HORN === false && bits['T1.DN'] === true, 'live: after ~3.7 s: motor running, horn off, T1.DN set');
  ok(await page.locator('#plant.running').count() === 1 && await page.locator('#plant.horn-on').count() === 0, 'live: plant shows conveyor running, horn silent');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '06-horn-motor-running.png') });
  await page.keyboard.down('x'); await page.waitForTimeout(300); await page.keyboard.up('x'); await page.waitForTimeout(200);
  bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.MOTOR === false && bits.HORN === false && bits['T1.ACC'] === 0 && bits.RUN_REQ === false, 'live: STOP drops motor/horn/RUN_REQ and resets ACC');
  await page.click('#runBtn');

  // grader all-pass screenshot + replay
  await page.click('#loadSolBtn'); await page.check('#replayChk'); await page.selectOption('#replaySpeed', '4');
  await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#testBar') && !document.querySelector('#testBar').hidden, null, { timeout: 5000 });
  await page.waitForFunction(() => !document.querySelector('#gradeBtn').disabled, null, { timeout: 60000 });
  ok((await page.textContent('#score')).includes('7 / 7'), 'horn replay mode finishes with 7 / 7');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '07-horn-grader-all-pass.png'), fullPage: true });
  await page.click('#showSolBtn');
  ok(await page.locator('#solModal:not([hidden]) .cell.timer').count() === 1 && !(await page.locator('#solLoadOL').isVisible()), 'horn solution modal renders (no OL option)');
  await page.click('#solClose');

  // scenario switching keeps each scenario's work
  await page.click('#scenarioTabs button[data-id="seal"]');
  await page.click('#loadSolBtn');
  await page.click('#scenarioTabs button[data-id="horn"]');
  ok(await page.locator('#rungs .rung').count() === 4, 'switching back to horn keeps its 4 rungs');
  await page.click('#scenarioTabs button[data-id="seal"]');
  ok(await page.locator('#rungs .rung').count() === 1 && await page.locator('#rungs .cell.contact').count() === 3, 'switching back to seal keeps its solution');

  /* =============== PRO TIPS =============== */
  console.log('\n--- Pro tips ---');
  const T = (fn, arg) => page.evaluate(([f, a]) => { const t = window.LadderTrainer.tips; return typeof t[f] === 'function' ? t[f](a) : t[f]; }, [fn, arg]);
  const tipShown = () => page.evaluate(() => document.querySelector('#tipToast').classList.contains('show'));
  const tipsLog = () => page.evaluate(() => window.LadderTrainer.tips.log());
  const pool = await page.evaluate(() => window.LadderTrainer.tips.TIPS.map((x) => ({ id: x.id, on: x.on, text: x.text })));
  ok(pool.length >= 25 && new Set(pool.map((x) => x.id)).size === pool.length, 'tip pool has ' + pool.length + ' unique tips (≥ 25)');
  const trigs = ['place_contact', 'place_coil', 'branch', 'ton', 'tag', 'tag_stop', 'tag_seal', 'run'];
  const per = Object.fromEntries(trigs.map((k) => [k, pool.filter((x) => x.on.includes(k)).length]));
  ok(trigs.every((k) => per[k] >= 2) && per.place_contact >= 5 && per.run >= 5 && per.ton >= 5, 'every trigger has a pool of tips: ' + JSON.stringify(per));
  const cfg = cfg0;
  ok(cfg.chance >= 0.3 && cfg.chance <= 0.35 && cfg.cd >= 20000 && cfg.cd <= 30000, 'defaults: chance ' + cfg.chance + ', cooldown ' + cfg.cd + ' ms');
  ok(['NC', 'duplicate|one OTE', 'descriptive|function, not address', 'input LED', 'hardwired', 'resets', 'own bit'].every((k) => pool.some((x) => new RegExp(k, 'i').test(x.text.replace(/<[^>]+>/g, '')))), 'pool covers NC stops, duplicate OTE, tag naming, input LED, hardwired E-stop, TON reset, seal-in own bit');

  await page.click('#clearBtn');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(0); t.setCooldown(0); });
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  ok(!(await tipShown()) && (await tipsLog()).length === 0, 'chance 0 → placing an element shows no tip');
  await page.evaluate(() => window.LadderTrainer.tips.setChance(1));
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.waitForSelector('#tipToast.show');
  ok((await page.textContent('#tipToast .tip-text')).length > 30 && (await tipsLog())[0].trigger === 'place_contact', 'chance 1 → placing a contact shows a pro tip toast');
  await page.click('#tipToast .tip-x');
  ok(!(await tipShown()), 'tip toast is dismissible (×)');

  // every trigger from the real UI (chance 1, no cooldown)
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(0); });
  await page.click('.chip[data-tool="BRANCH"]'); await page.locator('.series.logic > .slot').nth(1).click();
  await page.click('.chip[data-tool="OTE"]'); await page.locator('.outslot').click();
  await page.locator('select.tag').nth(0).selectOption('STOP_PB');
  await page.locator('select.tag').nth(1).selectOption('MOTOR');
  await page.locator('select.tag').last().selectOption('MOTOR');
  await page.click('#runBtn');
  const seen = (await tipsLog()).map((x) => x.trigger);
  ok(['branch', 'place_coil', 'tag_stop', 'tag_seal', 'tag', 'run'].every((k) => seen.includes(k)), 'tips fire from: branch, coil, STOP tag, seal-in tag, tag, run → ' + [...new Set(seen)].join(', '));
  await page.click('#runBtn');
  await page.click('#scenarioTabs button[data-id="horn"]');
  await page.click('#clearBtn'); await page.evaluate(() => window.LadderTrainer.tips.reset());
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(1); t.setCooldown(0); });
  await page.click('.chip[data-tool="TON"]'); await page.locator('.outslot').click();
  ok((await tipsLog()).some((x) => x.trigger === 'ton'), 'placing a TON triggers a timer tip');
  await page.click('#scenarioTabs button[data-id="seal"]'); await page.waitForSelector('#rungs .rung');

  // cooldown
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(60000); });
  await page.click('#clearBtn');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  ok((await tipsLog()).length === 1, 'cooldown: 3 placements within the cooldown window → only 1 tip');
  // no repeats until the whole pool for a trigger has shown
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(0); });
  const n = await page.evaluate(() => window.LadderTrainer.tips.poolFor('place_contact').length);
  const ids = [];
  for (let i = 0; i < n; i++) ids.push((await page.evaluate(() => window.LadderTrainer.tips.trigger('place_contact').id)));
  ok(new Set(ids).size === n, 'no repeats: ' + n + ' triggers → ' + n + ' different tips');
  const nxt = await page.evaluate(() => window.LadderTrainer.tips.trigger('place_contact').id);
  ok(ids.includes(nxt), 'after the pool is exhausted a new round starts');
  // seeded randomness + realistic chance
  const runSeq = (seed) => page.evaluate((s) => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(0.33); t.setCooldown(0); window.LadderTrainer.rand.seed(s); const seq = []; for (let i = 0; i < 300; i++) seq.push(t.trigger('run') ? 1 : 0); window.LadderTrainer.rand.unseed(); return seq; }, seed);
  const s1 = await runSeq(42), s2 = await runSeq(42), s3 = await runSeq(43);
  const rate = s1.reduce((a, b) => a + b, 0) / s1.length;
  ok(JSON.stringify(s1) === JSON.stringify(s2) && JSON.stringify(s1) !== JSON.stringify(s3), 'seeded randomness is reproducible (same seed → same tip pattern)');
  ok(rate > 0.25 && rate < 0.41, 'observed show-rate at chance 0.33: ' + rate.toFixed(2));
  // toggle
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(0); });
  await page.click('.tipsw'); // the visible switch (label)
  ok(!(await page.isChecked('#tipsToggle')), 'Pro tips switch turned off');
  await page.click('#clearBtn'); await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  ok(!(await tipShown()) && (await tipsLog()).length === 0 && (await page.evaluate(() => window.LadderTrainer.flow.progress().tips)) === false, 'Pro tips toggle OFF → no tips (and the choice is saved)');
  await page.click('.tipsw');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  ok(await page.waitForSelector('#tipToast.show', { timeout: 3000 }).then(() => true, () => false), 'Pro tips toggle back ON → tips again');
  // screenshot with a good rung behind it
  await page.click('#tipToast .tip-x');
  await page.click('#loadSolBtn');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(0); t.trigger('tag_seal'); });
  await page.waitForSelector('#tipToast.show'); await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('show'); window.scrollTo(0, 0); });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(shots, '12-pro-tip-toast.png') });
  await page.click('#tipToast .tip-x');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(0); });
  await page.click('#clearBtn');

  // vertical viewport (learn page, then horn)
  const m = await browser.newPage({ viewport: { width: 540, height: 960 } });
  m.on('console', (x) => { if (x.type() === 'error') errors.push('mobile: ' + x.text()); });
  await m.goto(url + '#seal');
  await m.waitForSelector('#learnView .lcard');
  ok(await m.evaluate(() => document.body.dataset.step) === 'learn' && await m.locator('#skipBuild').isVisible(), 'vertical: fresh visit opens Learn and shows the "skip to build" link');
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'vertical learn page has no horizontal overflow');
  await quiet(m); await m.waitForTimeout(300);
  await m.screenshot({ path: path.join(shots, '13-learn-vertical-540x960.png') });
  await m.evaluate(() => document.querySelector('.lcard[data-sec="seal"]').scrollIntoView());
  await m.waitForTimeout(200);
  await m.screenshot({ path: path.join(shots, '14-learn-vertical-sealin-540x960.png') });
  // skip link (unlocks without a quiz, remembered)
  await m.goto(url + '#horn');
  await m.waitForSelector('#learnView .lcard');
  await m.click('#skipBuild'); await m.waitForSelector('#rungs .rung');
  const mp = await m.evaluate(() => window.LadderTrainer.flow.progress());
  ok(await m.evaluate(() => document.body.dataset.step) === 'build' && mp.horn.skipped === true && mp.horn.passed === false && !mp.seal.skipped, 'skip link → Build, remembered as "skipped" for that scenario only');
  ok((await m.textContent('#stepNote')).includes('skipped'), 'stepper note says "Quiz skipped"');
  await m.click('#loadSolBtn'); await m.click('#runBtn');
  await m.keyboard.down('s'); await m.waitForTimeout(250); await m.keyboard.up('s'); await m.waitForTimeout(1400);
  await quiet(m); await m.waitForTimeout(300);
  await m.screenshot({ path: path.join(shots, '09-horn-vertical-540x960.png') });
  await m.goto(url + '#seal'); await m.reload(); await ensureBuild(m);
  await m.click('#loadSolBtn'); await m.click('#runBtn');
  await m.keyboard.down('s'); await m.waitForTimeout(300); await m.keyboard.up('s'); await m.waitForTimeout(300);
  await quiet(m); await m.waitForTimeout(300);
  await m.screenshot({ path: path.join(shots, '04-vertical-540x960.png') });

  /* =============== LESSONS: home, deck, widgets, glossary, quiz, build =============== */
  console.log('\n--- Lessons: home + manifest ---');
  const lpg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  lpg.on('console', (x) => { if (x.type() === 'error') errors.push('lessons: ' + x.text()); });
  lpg.on('pageerror', (e) => errors.push('lessons pageerror: ' + e.message));
  await lpg.goto(url);
  await lpg.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  await lpg.waitForSelector('#lessonList li[data-n="1"] a.btn');
  const man = await lpg.evaluate(() => window.LadderLessons.manifest().map((m) => ({ n: m.n, status: m.status, date: m.date, build: m.build })));
  const readyNs = man.filter((m) => m.status === 'ready').map((m) => m.n);
  ok(await lpg.evaluate(() => document.body.dataset.view) === 'home', 'app opens on the lesson list (home view)');
  ok(man.length === 20 && man.every((m, i) => m.n === i + 1) && man[0].date === '2026-12-03' && man[19].date === '2027-01-27' && man[1].date === '2026-12-06' && man[3].date === '2026-12-10' && man[4].date === '2026-12-13' && man[11].date === '2027-01-03', 'manifest lists 20 lessons, dated 2026-12-03 … Lesson 4 on 2026-12-10, then every 3 days from Lesson 5 (2026-12-13) to Lesson 20 (2027-01-27)');
  ok(man.find((m) => m.n === 5).build === 'seal' && man.find((m) => m.n === 12).build === 'horn', 'existing scenarios mapped: seal-in → Lesson 5, warning horn → Lesson 12');
  ok(JSON.stringify(await lpg.evaluate(() => window.LadderLessons.lessons())) === JSON.stringify(readyNs), 'every "ready" manifest lesson loaded from its file: ' + readyNs.join(', '));
  ok(await lpg.locator('#lessonList > li').count() === 20, 'home shows all 20 lessons');
  ok((await lpg.getAttribute('#lessonList li[data-n="1"]', 'data-status')) === 'open' && (await lpg.getAttribute('#lessonList li[data-n="2"]', 'data-status')) === (readyNs.includes(2) ? 'locked' : 'planned'), 'Lesson 1 open; Lesson 2 locked/planned');
  ok(/Coming/.test(await lpg.textContent('#lessonList li[data-n="20"]')), 'planned lessons show their "Coming <date>"');
  ok(await lpg.locator('a.hcard[href="#seal"]').count() === 1 && await lpg.locator('a.hcard[href="#horn"]').count() === 1 && await lpg.locator('#homeGlossary').count() === 1, 'home links to the glossary and both practice scenarios');
  ok(!(await lpg.locator('main.grid').isVisible()) && !(await lpg.locator('#runBtn').isVisible()) && !(await lpg.locator('#stepbar').isVisible()), 'simulator hidden on the home view');
  await quiet(lpg); await lpg.waitForTimeout(250);
  await lpg.screenshot({ path: path.join(shots, '17-home-lesson-list.png'), fullPage: true });

  console.log('\n--- Lessons: deck navigation ---');
  await lpg.click('#lessonList li[data-n="1"] a.btn');
  await lpg.waitForSelector('#deck[data-slide="1"]');
  const nSlides = await lpg.evaluate(() => window.LadderLessons.get(1).slides.length);
  const curSlide = () => lpg.evaluate(() => +document.querySelector('#deck').dataset.slide);
  ok(await lpg.evaluate(() => document.body.dataset.view) === 'lesson' && (await lpg.textContent('#slideCounter')) === '1 / ' + nSlides && await lpg.locator('.dots .dot').count() === nSlides, 'lesson opens on slide 1 with counter "1 / ' + nSlides + '" and ' + nSlides + ' progress dots');
  ok(await lpg.locator('#slidePrev').isDisabled(), 'Back is disabled on the first slide');
  await lpg.click('#slideNext'); ok(await curSlide() === 2 && lpg.url().endsWith('#lesson/1/s/2'), 'Next → slide 2 (URL #lesson/1/s/2)');
  await lpg.keyboard.press('ArrowRight'); ok(await curSlide() === 3, 'ArrowRight → slide 3');
  await lpg.keyboard.press('ArrowLeft'); ok(await curSlide() === 2, 'ArrowLeft → slide 2');
  await lpg.click('.dots .dot:nth-child(6)'); ok(await curSlide() === 6, 'clicking dot 6 → slide 6');
  await lpg.click('.trail li:nth-child(1) button'); ok(await curSlide() === 2, 'clicking the build-up trail jumps to that concept (PLC = slide 2)');
  await lpg.keyboard.press('End'); ok(await curSlide() === nSlides && /Take the quiz/.test(await lpg.textContent('#slideNext')), 'End → last slide; Next becomes "Take the quiz →"');
  await lpg.keyboard.press('Home'); ok(await curSlide() === 1, 'Home → slide 1');
  await lpg.dispatchEvent('#deckStage', 'pointerdown', { pointerType: 'touch', clientX: 700, clientY: 400, isPrimary: true });
  await lpg.dispatchEvent('#deckStage', 'pointerup', { pointerType: 'touch', clientX: 450, clientY: 410, isPrimary: true });
  ok(await curSlide() === 2, 'swipe left → next slide');
  await lpg.dispatchEvent('#deckStage', 'pointerdown', { pointerType: 'touch', clientX: 300, clientY: 400, isPrimary: true });
  await lpg.dispatchEvent('#deckStage', 'pointerup', { pointerType: 'touch', clientX: 600, clientY: 395, isPrimary: true });
  ok(await curSlide() === 1, 'swipe right → previous slide');
  const titlesL1 = await lpg.evaluate(() => window.LadderLessons.get(1).slides.map((s) => s.short));
  const order = ['PLC', 'Inputs', 'Outputs', 'Scan', 'Power rails', 'Rung', 'XIC contact', 'OTE coil', 'First rung'].map((k) => titlesL1.indexOf(k));
  ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), 'Lesson 1 slides flow like a program builds: PLC → inputs → outputs → scan → rails → rung → XIC → OTE → first rung');
  const stopAt = titlesL1.indexOf('STOP wiring'), noNcAt = titlesL1.indexOf('NO vs NC'), flipAt = titlesL1.indexOf('Flip it');
  ok(stopAt > noNcAt && stopAt > flipAt && stopAt < titlesL1.length - 1, 'STOP wiring slide sits after NO vs NC and Flip it, before the recap');
  await lpg.click('#lessonStepper button[data-step="build"]', { force: true });
  ok(await curSlide() === 1 && await lpg.locator('#toast.show').count() === 1, 'Build step locked until the quiz is passed');
  await lpg.goto(url + '#lesson/1/s/stop-wiring');
  await lpg.waitForSelector('#lessonBody .slide[data-id="stop-wiring"]');
  ok(await curSlide() === stopAt + 1 && await lpg.locator('#lessonBody .wgt-stopcmp').count() === 1, 'deep link #lesson/1/s/stop-wiring opens that slide');
  await lpg.goto(url + '#lesson/1/build');
  await lpg.waitForFunction(() => location.hash === '#lesson/1/quiz');
  ok(await lpg.evaluate(() => document.body.dataset.view) === 'lesson', 'deep link to a locked build redirects to the quiz');
  await lpg.goto(url + '#lesson/2');
  await lpg.waitForFunction(() => document.body.dataset.view === 'home' || document.body.dataset.view === 'lesson');
  ok(readyNs.includes(2) || await lpg.evaluate(() => document.body.dataset.view) === 'home', 'a planned (not ready) lesson link returns to home');

  console.log('\n--- Lessons: glossary ---');
  const gd = await lpg.evaluate(() => {
    const G = window.LADDER_GLOSSARY, ids = G.map((e) => e.id);
    return { n: G.length, unique: new Set(ids).size === ids.length, fields: G.every((e) => e.id && e.term && e.def && ['symbol', 'abbr', 'device', 'concept'].includes(e.cat)),
      symbols: G.filter((e) => e.symbol).every((e) => window.LadderSymbols.has(e.symbol)), symCount: G.filter((e) => e.symbol).length,
      abbrOK: G.filter((e) => e.cat === 'abbr').every((e) => e.expand),
      need: ['plc', 'io', 'xic', 'xio', 'ote', 'pb', 'no', 'nc', 'hmi', 'scan', 'rung', 'power-rail', 'ton', 'pre', 'acc', 'en', 'tt', 'dn', 'seal-in', 'branch', 'ol', 'fail-safe', 'internal-bit'].filter((k) => !window.LadderGlossary.get(k)) };
  });
  ok(gd.n >= 50 && gd.unique && gd.fields, 'glossary.js: ' + gd.n + ' entries, unique ids, required fields');
  ok(gd.abbrOK && gd.symbols && gd.symCount >= 20, 'every abbreviation has its expansion; ' + gd.symCount + ' entries have a valid SVG symbol');
  ok(gd.need.length === 0, 'glossary seeded with Lesson 1 + both scenarios\' terms (XIC/XIO/OTE/PB/NO/NC/HMI/TON/PRE/ACC/EN/TT/DN/seal-in/OL…)' + (gd.need.length ? ' missing: ' + gd.need.join(',') : ''));
  await lpg.goto(url + '#glossary');
  await lpg.waitForSelector('#glossaryView .gentry');
  ok(await lpg.locator('#glossaryView .gentry').count() === gd.n, 'glossary page lists every term');
  await lpg.fill('#glossaryView .gsearch', 'XIC');
  ok((await lpg.getAttribute('#glossaryView .gentry >> nth=0', 'data-id')) === 'xic', 'search "XIC" → XIC first');
  await lpg.fill('#glossaryView .gsearch', 'normally');
  const normIds = await lpg.$$eval('#glossaryView .gentry', (l) => l.map((x) => x.dataset.id));
  ok(['no', 'nc', 'normally'].every((k) => normIds.includes(k)), 'search "normally" finds NO, NC and “Normally”');
  await lpg.fill('#glossaryView .gsearch', 'examine if open');
  ok((await lpg.getAttribute('#glossaryView .gentry >> nth=0', 'data-id')) === 'xio', 'search by expansion "examine if open" → XIO');
  await lpg.fill('#glossaryView .gsearch', 'zzqx');
  ok(await lpg.locator('#glossaryView .gentry').count() === 0 && await lpg.locator('#glossaryView .gnone').count() === 1, 'no-match search shows a friendly message');
  await lpg.fill('#glossaryView .gsearch', '');
  await lpg.click('#glossaryView .gchip[data-cat="symbol"]');
  const cats = await lpg.$$eval('#glossaryView .gentry', (l) => l.map((x) => x.dataset.cat));
  ok(cats.length > 10 && cats.every((c) => c === 'symbol') && await lpg.locator('#glossaryView .gentry svg.gsym').count() === cats.length, 'category filter "Ladder symbols": ' + cats.length + ' entries, each with an SVG drawing');
  await lpg.click('#glossaryView .gchip[data-cat="all"]');
  await lpg.fill('#glossaryView .gsearch', 'rung');
  await quiet(lpg); await lpg.waitForTimeout(150);
  await lpg.screenshot({ path: path.join(shots, '23-glossary-page-search.png') });
  await lpg.goto(url + '#glossary/ote');
  await lpg.waitForSelector('#g-ote.flash');
  ok(true, '#glossary/<id> deep link highlights the term');
  await lpg.click('#g-ote .glink[href="#lesson/1"]');
  await lpg.waitForSelector('#deck');
  ok(await lpg.evaluate(() => document.body.dataset.view) === 'lesson', '"see Lesson 1" link opens the lesson');
  await lpg.goto(url + '#seal'); await lpg.waitForSelector('#learnView .lcard');
  await lpg.click('#glossBtn');
  ok(await lpg.locator('#glossPanel:not([hidden]) .gentry').count() === gd.n, 'header 📖 Glossary opens the panel from the simulator too (accessible from anywhere)');
  await lpg.fill('#glossPanel .gsearch', 'TON');
  ok((await lpg.getAttribute('#glossPanel .gentry >> nth=0', 'data-id')) === 'ton', 'panel search works ("TON" → TON)');
  await quiet(lpg); await lpg.waitForTimeout(150);
  await lpg.screenshot({ path: path.join(shots, '24-glossary-panel.png') });
  await lpg.keyboard.press('Escape');
  ok(await lpg.locator('#glossPanel[hidden]').count() === 1, 'Escape closes the glossary panel');

  console.log('\n--- Engine: OTL / OTU latch coils (Lesson 7) ---');
  {
    const R = await lpg.evaluate(() => {
      const C = window.LadderCore, M = C.models, W = window.LadderWidgets;
      const prog = (rungs) => W.buildProgram(rungs);
      const run = (p, bits, n) => { for (let i = 0; i < (n || 1); i++) C.scanProgram(p, bits, 50); return bits; };
      const out = {};
      // OTL: latch on TRUE, hold when FALSE
      let p = prog([{ logic: ['XIC:SET_PB'], outputs: ['OTL:LAMP'] }]);
      let b = C.newBits(); b.SET_PB = true; run(p, b); out.otlSet = b.LAMP === true;
      b.SET_PB = false; run(p, b, 3); out.otlHold = b.LAMP === true;
      // OTL never set: stays 0
      b = C.newBits(); b.SET_PB = false; run(p, b, 3); out.otlIdle = !b.LAMP;
      // OTU: unlatch on TRUE, hold when FALSE
      p = prog([{ logic: ['XIC:RESET_PB'], outputs: ['OTU:LAMP'] }]);
      b = C.newBits(); b.LAMP = true; b.RESET_PB = false; run(p, b, 3); out.otuHold = b.LAMP === true;
      b.RESET_PB = true; run(p, b); out.otuClear = b.LAMP === false;
      b.RESET_PB = false; run(p, b, 3); out.otuStaysOff = b.LAMP === false;
      // pair: set, hold, reset
      const pair = prog([{ logic: ['XIC:SET_PB'], outputs: ['OTL:LAMP'] }, { logic: ['XIC:RESET_PB'], outputs: ['OTU:LAMP'] }]);
      b = C.newBits(); b.SET_PB = true; run(pair, b); b.SET_PB = false; run(pair, b, 2); out.pairSet = b.LAMP === true;
      b.RESET_PB = true; run(pair, b); b.RESET_PB = false; run(pair, b, 2); out.pairReset = b.LAMP === false;
      // both true: last rung wins
      b = C.newBits(); b.SET_PB = true; b.RESET_PB = true; run(pair, b, 3); out.bothOtuLast = b.LAMP === false;
      const pairRev = prog([{ logic: ['XIC:RESET_PB'], outputs: ['OTU:LAMP'] }, { logic: ['XIC:SET_PB'], outputs: ['OTL:LAMP'] }]);
      b = C.newBits(); b.SET_PB = true; b.RESET_PB = true; run(pairRev, b, 3); out.bothOtlLast = b.LAMP === true;
      // old instructions unchanged: OTE still follows its rung
      p = prog([{ logic: ['XIC:START_PB'], outputs: ['OTE:LAMP'] }]);
      b = C.newBits(); b.START_PB = true; run(p, b); const on = b.LAMP === true; b.START_PB = false; run(p, b); out.oteSame = on && b.LAMP === false;
      // retentive tags + STOP bits
      const mixed = prog([
        { logic: ['XIC:STOP_PB', { or: [['XIC:START_PB'], ['XIC:SEAL_MTR']] }], outputs: ['OTE:SEAL_MTR'] },
        { logic: ['XIC:SET_PB'], outputs: ['OTL:LATCH_LAMP'] },
        { logic: ['XIC:RESET_PB'], outputs: ['OTU:LATCH_LAMP'] }]);
      out.retTags = JSON.stringify(C.retentiveTags(mixed)) === JSON.stringify(['LATCH_LAMP']) && C.retentiveTags(prog([{ logic: [], outputs: ['OTE:MOTOR'] }])).length === 0;
      b = C.newBits(); b.STOP_PB = true; b.START_PB = true; b.SET_PB = true; run(mixed, b, 2); b.START_PB = false; b.SET_PB = false; run(mixed, b, 2);
      const before = b.SEAL_MTR === true && b.LATCH_LAMP === true;
      const stopped = C.stopBits(mixed, b, C.newBits());
      out.stopKeepsLatch = before && stopped.LATCH_LAMP === true && !stopped.SEAL_MTR;
      // back to RUN with nothing pressed: seal stays off, latch still on
      stopped.STOP_PB = true; run(mixed, stopped, 3);
      out.runAfter = stopped.SEAL_MTR === false && stopped.LATCH_LAMP === true;
      // a latched bit that was unlatched stays 0 through STOP
      b = C.newBits(); b.LATCH_LAMP = false; out.stopKeepsOff = C.stopBits(mixed, b, C.newBits()).LATCH_LAMP === false;
      // programs without latches: stopBits == newBits (old behaviour)
      const plain = prog([{ logic: ['XIC:START_PB'], outputs: ['OTE:MOTOR'] }]);
      b = C.newBits(); b.MOTOR = true; const sb = C.stopBits(plain, b, C.newBits()); out.plainCleared = sb.MOTOR === false;
      // tokens parse to latch coils
      out.tokens = mixed.rungs[1].outputs[0].type === 'OTL' && mixed.rungs[2].outputs[0].type === 'OTU' && mixed.rungs[1].outputs[0].kind === 'coil';
      // lint: OTL + OTU on the same tag is not a double coil

      return out;
    });
    ok(R.tokens, 'engine: widget tokens OTL:TAG / OTU:TAG build latch coils');
    ok(R.otlSet && R.otlHold && R.otlIdle, 'engine: OTL sets its bit when the rung is true and leaves it unchanged (1 or 0) when false');
    ok(R.otuHold && R.otuClear && R.otuStaysOff, 'engine: OTU clears its bit when the rung is true and leaves it unchanged when false');
    ok(R.pairSet && R.pairReset, 'engine: OTL / OTU pair on one tag — SET latches, RESET unlatches');
    ok(R.bothOtuLast && R.bothOtlLast, 'engine: both latch rungs true → the last rung wins (OTU last → 0, OTL last → 1)');
    ok(R.oteSame, 'engine: OTE behaviour unchanged (follows its rung)');
    ok(R.retTags && R.stopKeepsLatch && R.runAfter && R.stopKeepsOff, 'engine: STOP clears the OTE seal-in (stays off in RUN) but keeps the OTL-latched bit (retentive)');
    ok(R.plainCleared, 'engine: a program without OTL/OTU is cleared on STOP exactly as before');
  }

  console.log('\n--- Engine: io.internal + double-coil lint (Lesson 8) ---');
  {
    const R = await lpg.evaluate(() => {
      const C = window.LadderCore;
      const { S, E } = C.dsl;
      const tmp = C.registerScenario({
        id: '_tmp-mem-test', title: 'tmp', io: { inputs: [{ tag: 'A_PB', wiring: 'NO' }], internal: [{ tag: 'MEM_FLAG', desc: 'flag' }], outputs: [{ tag: 'OUT_L' }] },
        checks: [{ id: 'c1', title: 'c1', steps: [S('go', 'go', { A_PB: true }, [E('MEM_FLAG', true), E('OUT_L', true)])] }],
        solution: [{ logic: ['XIC:A_PB'], outputs: ['OTE:MEM_FLAG'] }, { logic: ['XIC:MEM_FLAG'], outputs: ['OTE:OUT_L'] }]
      });
      const okProg = window.LadderWidgets.buildProgram(tmp.solution);
      const dupProg = window.LadderWidgets.buildProgram([{ logic: ['XIC:A_PB'], outputs: ['OTE:OUT_L'] }, { logic: ['XIC:MEM_FLAG'], outputs: ['OTE:OUT_L'] }]);
      const gOk = window.LadderTrainer.gradeProgram(okProg, '_tmp-mem-test');
      const gDup = window.LadderTrainer.gradeProgram(dupProg, '_tmp-mem-test');
      delete C.SCENARIOS['_tmp-mem-test'];
      return {
        hasInternal: tmp.io.internal.length === 1 && tmp.contactTags.includes('MEM_FLAG') && tmp.coilTags.includes('MEM_FLAG'),
        okPass: gOk.feedback.ok && gOk.feedback.lint.length === 0,
        dupLint: gDup.feedback.lint.some((x) => /double coil/i.test(x) && /OUT_L/.test(x))
      };
    });
    ok(R.hasInternal && R.okPass, 'engine: registerScenario supports io.internal tags as contacts and coils');
    ok(R.dupLint, 'engine: default lint flags duplicate OTE coils (double coil)');
  }

  console.log('\n--- Engine: RTO retentive timer + RES (Lesson 11) ---');
  {
    const R = await lpg.evaluate(() => {
      const C = window.LadderCore, W = window.LadderWidgets, out = {};
      const p = W.buildProgram([
        { logic: ['XIC:MOTOR_RUN'], outputs: ['RTO:T1:1s'] },
        { logic: ['XIC:RESET_PB'], outputs: ['RES:T1'] },
        { logic: ['XIC:T1.DN'], outputs: ['OTE:SERVICE_LAMP'] },
        { logic: ['XIC:MOTOR_RUN'], outputs: ['TON:T2:1000'] },
        { logic: ['XIC:MOTOR_RUN'], outputs: ['TOF:T3:500'] }
      ]);
      let b = C.newBits();
      const run = (n) => { let P; for (let i = 0; i < n; i++) P = C.scanProgram(p, b, 50); return P; };
      out.tokens = p.rungs[0].outputs[0].type === 'RTO' && p.rungs[0].outputs[0].preset === 1000 &&
        p.rungs[1].outputs[0].kind === 'coil' && p.rungs[1].outputs[0].type === 'RES' &&
        W.buildProgram([{ logic: [], outputs: ['RTO:T1:250'] }]).rungs[0].outputs[0].preset === 250 &&
        C.analyze && true;
      run(4); out.idle = !b['T1.ACC'] && !b['T1.DN'] && !b.SERVICE_LAMP;
      b.MOTOR_RUN = true; run(8);
      out.count = b['T1.ACC'] === 400 && b['T1.EN'] && b['T1.TT'] && !b['T1.DN'];
      b.MOTOR_RUN = false; run(10);
      out.pause = b['T1.ACC'] === 400 && !b['T1.EN'] && !b['T1.TT'] && !b['T1.DN'];
      out.legacy = b['T2.ACC'] === 0 && b['T3.DN'] === false;
      b = C.stopBits(p, b, C.newBits());
      out.stopPartial = b['T1.ACC'] === 400 && !b['T1.DN'];
      b.MOTOR_RUN = true; run(11);
      out.resume = b['T1.ACC'] === 950 && !b['T1.DN'];
      run(1);
      out.done = b['T1.ACC'] === 1000 && b['T1.DN'] && !b['T1.TT'] && b.SERVICE_LAMP;
      run(10);
      b.MOTOR_RUN = false; run(2);
      out.hold = b['T1.ACC'] === 1000 && b['T1.DN'] && b.SERVICE_LAMP;
      b = C.stopBits(p, b, C.newBits());
      out.stopDone = b['T1.ACC'] === 1000 && b['T1.DN'] && !b.SERVICE_LAMP;
      b.MOTOR_RUN = true; b.RESET_PB = true;
      const P = run(1);
      out.reset = b['T1.ACC'] === 0 && !b['T1.DN'] && !b['T1.EN'] && !b['T1.TT'] && !b.SERVICE_LAMP &&
        P.nodes[p.rungs[0].outputs[0].id].acc === 0;
      out.other = b['T2.ACC'] === 50 && b['T3.DN'] === true;
      b.RESET_PB = false; run(2);
      out.restart = b['T1.ACC'] === 100;
      const counter = W.buildProgram([{ logic: ['XIC:RESET_PB'], outputs: ['RES:C1'] }]);
      const cb = C.newBits(); Object.assign(cb, { RESET_PB: false, 'C1.ACC': 5, 'C1.DN': true });
      C.scanProgram(counter, cb, 50); const unchanged = cb['C1.ACC'] === 5;
      cb.RESET_PB = true; C.scanProgram(counter, cb, 50);
      out.counter = unchanged && cb['C1.ACC'] === 0 && cb['C1.DN'] === false;
      const A = window.LadderTrainer.analyze(p);
      out.analysis = A.timers[0].type === 'RTO' && A.coils.some((c) => c.type === 'RES');
      delete out.tokens; 
      out.token = p.rungs[0].outputs[0].type === 'RTO' && p.rungs[0].outputs[0].preset === 1000 &&
        p.rungs[1].outputs[0].kind === 'coil' && p.rungs[1].outputs[0].type === 'RES' &&
        W.buildProgram([{ logic: [], outputs: ['RTO:T1:250'] }]).rungs[0].outputs[0].preset === 250;
      return out;
    });
    ok(R.token && R.analysis, 'engine: RTO (s and ms) and RES tokens parse, and analysis keeps their types');
    ok(R.idle && R.count && R.pause, 'engine: RTO counts while true and holds ACC while false');
    ok(R.resume && R.done && R.hold, 'engine: RTO resumes, stops at PRE, and DN stays on after the rung goes false');
    ok(R.stopPartial && R.stopDone, 'engine: RTO keeps ACC and DN across PLC STOP');
    ok(R.reset && R.other && R.restart, 'engine: RES clears only its named timer, and counting restarts from 0');
    ok(R.counter, 'engine: RES leaves values unchanged when false and clears a counter');
    ok(R.legacy, 'engine: TON still clears when false and TOF still turns off after its delay');
  }

  console.log('\n--- Lessons: per-lesson checks (generic pattern, every ready lesson) ---');
  for (const n of readyNs) {
    await checkLesson({ page: lpg, ok, url, shots, path }, n);
    const specific = path.join(__dirname, 'lessons', 'lesson-' + String(n).padStart(2, '0') + '.test.cjs');
    if (fs.existsSync(specific)) { console.log('  (lesson-specific: ' + path.basename(specific) + ')'); await require(specific)({ page: lpg, ok, url, shots, path, quiet }); }
  }
  // quiz screenshot (retake) + home after completing
  await lpg.goto(url + '#lesson/1/quiz'); await lpg.waitForSelector('#lessonQuiz .qcard');
  const ci1 = await lpg.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await lpg.click('#lessonQuiz .qopt[data-i="' + ci1 + '"]');
  ok(await lpg.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 1/.test(await lpg.textContent('#lessonQuiz .qhead')), 'lesson quiz renders inside the lesson with instant feedback');
  await quiet(lpg); await lpg.waitForTimeout(250);
  await lpg.screenshot({ path: path.join(shots, '25-lesson1-quiz.png') });
  await lpg.goto(url + '#home'); await lpg.waitForSelector('#lessonList li[data-n="1"][data-status="complete"]');
  ok((await lpg.textContent('#homeDone')) === String(readyNs.length >= 1 ? 1 : 0), 'home shows Lesson 1 ✓ complete and 1 / 20 done');
  ok((await lpg.getAttribute('#lessonList li[data-n="2"]', 'data-status')) === (readyNs.includes(2) ? 'open' : 'planned'), 'completing Lesson 1 unlocks Lesson 2 (or shows it as planned)');
  await lpg.reload(); await lpg.waitForSelector('#lessonList li[data-n="1"][data-status="complete"]');
  ok(true, 'lesson progress survives a reload (localStorage)');
  await lpg.click('a.hcard[href="#seal"]'); await lpg.waitForSelector('#learnView .lcard, #rungs .rung');
  ok(await lpg.evaluate(() => document.body.dataset.view === 'sim' && !document.body.dataset.lesson && window.LadderTrainer.getScenario() === 'seal') && await lpg.locator('#scenarioTabs').isVisible() && await lpg.locator('#stepper').isVisible(), 'practice scenario link opens the original seal-in flow (tabs + Learn/Quiz/Build)');
  await lpg.click('#navHome'); await lpg.waitForSelector('#lessonList');
  ok(await lpg.evaluate(() => document.body.dataset.view) === 'home', 'header 🏠 Lessons returns home');
  await lpg.close();

  console.log('\n--- Lessons: vertical / mobile ---');
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  mv.on('console', (x) => { if (x.type() === 'error') errors.push('lessons-mobile: ' + x.text()); });
  await mv.goto(url);
  await mv.waitForSelector('#lessonList li[data-n="1"] a.btn');
  ok(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'vertical home has no horizontal overflow');
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '29-home-vertical-540x960.png') });
  await mv.goto(url + '#lesson/1/s/2'); await mv.waitForSelector('#deck[data-slide="2"]');
  let overflow = false;
  for (let k = 1; k <= nSlides; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) overflow = k; }
  ok(!overflow, 'vertical: no slide overflows horizontally' + (overflow ? ' (slide ' + overflow + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(1)); await mv.waitForTimeout(150);
  ok(await mv.locator('#slideNext').isVisible() && await mv.locator('#slidePrev').isVisible(), 'vertical: Back/Next nav visible');
  const wTop = await mv.evaluate(() => document.querySelector('.slide-widget').getBoundingClientRect().top), cTop = await mv.evaluate(() => document.querySelector('.scards').getBoundingClientRect().top);
  ok(wTop < cTop, 'vertical: the interactive widget comes before the detail cards (see-and-poke first)');
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '27-lesson-vertical-540x960.png') });
  await mv.evaluate(() => window.LadderLessons.show(9)); await mv.waitForSelector('#deck[data-slide="10"]');
  await mv.locator('.wpb[data-tag="START_PB"]').scrollIntoViewIfNeeded();
  const pbx = await mv.locator('.wpb[data-tag="START_PB"]').boundingBox();
  await mv.mouse.move(pbx.x + 30, pbx.y + 20); await mv.mouse.down(); await mv.waitForTimeout(250);
  ok((await mv.getAttribute('.wout[data-tag="LAMP"]', 'data-v')) === '1', 'vertical: press-and-hold works on the slide widget');
  await quiet(mv); await mv.waitForTimeout(150);
  await mv.screenshot({ path: path.join(shots, '28-lesson-vertical-widget-540x960.png') });
  await mv.mouse.up();
  await mv.goto(url + '#lesson/1/s/stop-wiring');
  await mv.waitForSelector('.slide[data-id="stop-wiring"] .wgt-stopcmp');
  await mv.click('.wside[data-kind="nc-xic"] [data-act="cut"]');
  await mv.click('.wside[data-kind="no-xio"] [data-act="cut"]');
  await mv.waitForTimeout(150);
  ok((await mv.getAttribute('.wside[data-kind="nc-xic"]', 'data-out')) === '0' && (await mv.getAttribute('.wside[data-kind="no-xio"]', 'data-out')) === '1', 'vertical: cut-the-wire — NC+XIC stops, NO+XIO keeps running');
  ok(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'vertical: STOP wiring slide has no horizontal overflow');
  await quiet(mv); await mv.waitForTimeout(150);
  await mv.screenshot({ path: path.join(shots, '31-lesson1-stop-wiring-vertical-540x960.png') });
  await mv.close();

  console.log('\n--- Touch / iPad regression ---');
  await require('./touch.test.cjs')({ browser, ok, url, errors, shots, path, quiet });

  console.log('\n--- React port (React 19 + Vite 7) ---');
  await require('./react-port.test.cjs')({ browser, ok, url, errors, shots, path, quiet, root });

  console.log('\n--- Style guide v1.1 rules ---');
  await require('./styleguide.test.cjs')({ browser, ok, url, errors, shots, path, quiet, root });

  ok(errors.length === 0, 'no console errors during whole run' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL VERIFICATION CHECKS PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
