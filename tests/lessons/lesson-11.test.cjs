// Lesson 11 checks: RTO + RES widgets, power cycle, calculator, choice, quiz, and l11-service-reminder build.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const B = '#lessonBody ';
  const bit = (t) => page.getAttribute(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const chalDone = () => page.getAttribute(B + '.wchal', 'data-done');
  const sw = (tag = 'MOTOR_RUN') => page.click(B + '.wsw[data-tag="' + tag + '"] .track');
  const wait = (ms) => page.waitForTimeout(ms);
  const acc = async (i = 0) => parseFloat((await page.locator(B + '.tacc-t').nth(i).textContent()).replace('ACC ', ''));
  const slide = async (id) => {
    await page.goto(url + '#lesson/11/s/' + id);
    await page.waitForSelector('#deck[data-slide]');
    await page.waitForSelector(B + '.slide[data-id="' + id + '"]');
    if (id !== 'timing-diagram' && id !== 'recap') await page.waitForSelector(B + '.wgt');
  };
  const resetSel = B + '.wpb[data-tag="RESET_PB"]';
  async function resetDown() {
    const l = page.locator(resetSel); await l.scrollIntoViewIfNeeded();
    const bb = await l.boundingBox();
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.mouse.down(); await wait(200);
  }
  async function reset() { await resetDown(); await page.mouse.up(); await wait(100); }
  async function until(fn, ms = 6000) {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (await fn()) return true; await wait(100); }
    return false;
  }

  const eng = await page.evaluate(() => {
    const S = window.LadderCore.SCENARIOS['l11-service-reminder'];
    const sol = window.LadderTrainer.gradeProgram(S.solution(), S.id);
    const brk = window.LadderTrainer.gradeProgram(S.broken(), S.id);
    const noReset = S.solution(); noReset.rungs.splice(1, 1);
    const nr = window.LadderTrainer.gradeProgram(noReset, S.id);
    return { solOk: sol.feedback.ok, sol: sol.results.map((r) => r.id + ':' + r.status), brkOk: brk.feedback.ok,
      hint: brk.feedback.items.filter((i) => i.status === 'fail').map((i) => i.text).join(' | '),
      nrOk: nr.feedback.ok, nrHint: nr.feedback.items.filter((i) => i.status === 'fail').map((i) => i.text).join(' | ') };
  });
  ok(eng.solOk, 'L11 engine: RTO + RES solution passes all checks (' + eng.sol.join(',') + ')');
  ok(!eng.brkOk && /TON/.test(eng.hint), 'L11 engine: broken TON program fails with a TON hint');
  ok(!eng.nrOk && /RES T1/.test(eng.nrHint), 'L11 engine: missing reset fails with a RES hint');

  // 1) welcome
  await slide('welcome');
  ok(/RTO/.test(await page.textContent(B + '.cell.timer')) && await page.locator(B + '.cell.coil[data-type="RES"]').count() === 1, 'L11 s1: RTO timer and RES coil are drawn');
  await sw(); ok(await until(async () => (await bit('SERVICE_LAMP')) === '1'), 'L11 s1: motor runtime turns the service lamp on');
  await sw(); await wait(200);
  ok(await bit('SERVICE_LAMP') === '1' && await chalDone() === '1', 'L11 s1: service lamp stays on after the motor stops (challenge done)');
  await reset();
  ok(await bit('SERVICE_LAMP') === '0' && await acc() === 0, 'L11 s1: RESET clears timer and lamp');

  // 2) TON recap
  await slide('ton-recap');
  await sw(); await wait(600); await sw(); await wait(150);
  ok(await acc() === 0, 'L11 s2: TON forgets its time when the motor stops');
  await sw(); ok(await until(async () => (await chalDone()) === '1'), 'L11 s2: uninterrupted TON finishes the challenge');

  // 3) RTO symbol
  await slide('rto');
  await sw(); await wait(400);
  ok(await bit('T1.EN') === '1' && await bit('T1.TT') === '1', 'L11 s3: RTO counts while the rung is true');
  ok(await until(async () => (await chalDone()) === '1'), 'L11 s3: RTO reaches its preset');

  // 4) pause comparison
  await slide('pause');
  await sw(); await wait(900); await sw(); await wait(150);
  const held = await acc(1);
  await wait(600);
  ok(held > 0 && await acc(1) === held && await acc(0) === 0 && await chalDone() === '1', 'L11 s4: RTO holds (' + held + ' s) while TON clears');
  const idle = await page.evaluate(() => new Promise((res) => {
    let n = 0; const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(document.querySelector('#lessonBody .slide'), { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 400);
  }));
  ok(idle === 0, 'L11 s4: paused RTO widget has zero DOM churn while idle (' + idle + ')');
  await quiet(page); await wait(150);
  await page.screenshot({ path: path.join(shots, '74-lesson11-rto-holds.png') });
  await sw(); await wait(400); await sw(); await wait(100);
  ok(await acc(1) > held, 'L11 s4: RTO continues from its saved time');

  // 5) TT
  await slide('tt-bit');
  await sw(); await wait(300);
  ok(await bit('T1.TT') === '1' && await chalDone() === '1', 'L11 s5: TT is on while counting');
  await sw(); await wait(150);
  ok(await bit('T1.TT') === '0' && await acc() > 0, 'L11 s5: TT is off during a pause, time remains');

  // 6) DN
  await slide('dn-bit');
  await sw(); ok(await until(async () => (await bit('SERVICE_LAMP')) === '1'), 'L11 s6: RTO finishes from its saved time');
  await sw(); await wait(200);
  ok(await bit('T1.DN') === '1' && await chalDone() === '1', 'L11 s6: DN stays on after the motor stops');

  // 7) RES
  await slide('res');
  await wait(150);
  ok(await bit('SERVICE_LAMP') === '1', 'L11 s7: example starts with the service lamp on');
  await resetDown();
  ok(await chalDone() === '1' && await bit('SERVICE_LAMP') === '0', 'L11 s7: holding RESET clears the finished timer');
  await page.mouse.up(); await wait(150);
  ok(await acc() === 0, 'L11 s7: releasing RESET leaves the timer at 0');

  // 8) conditional reset
  await slide('reset-order');
  await sw(); await resetDown();
  ok(await bit('SERVICE_LAMP') === '1' && await chalDone() === '1', 'L11 s8: reset is blocked while the motor runs');
  await page.mouse.up(); await sw(); await reset();
  ok(await bit('SERVICE_LAMP') === '0', 'L11 s8: reset works when the motor is off');

  // 9) PLC stop
  await slide('power-cycle');
  await sw(); await wait(700); await sw(); await wait(100);
  const before = await acc(1);
  await page.click(B + '.wrun .track'); await wait(200);
  ok(before > 0 && await acc(1) === before && await chalDone() === '1', 'L11 s9: PLC STOP keeps the RTO time and shows it');
  await page.click(B + '.wrun .track'); await wait(200);
  ok(await acc(1) === before, 'L11 s9: RTO time is still there after PLC returns to RUN');

  // 10) calculator
  await slide('preset');
  await page.locator(B + '.calc input[type="number"]').nth(0).fill('10'); await wait(100);
  ok(/T1\.PRE = 1000\b/.test(await page.textContent(B + '.calc-result')), 'L11 s10: calculator 10 s @ 0.01 s = T1.PRE 1000');

  // 11) timing diagram
  await slide('timing-diagram');
  ok(await page.locator(B + 'svg[aria-label*="RTO timing diagram"]').count() === 1, 'L11 s11: RTO timing diagram is shown');

  // 12) choice
  await slide('choose-timer');
  for (let i = 0; i < 4; i++) await page.locator(B + '.wch-item[data-idx="' + i + '"] .wch-opt[data-ok="1"]').click();
  ok(await page.getAttribute(B + '.wgt-choice', 'data-solved') === '4' && await chalDone() === '1', 'L11 s12: choosing the timer for all 4 jobs completes challenge');

  // 13) mistakes
  await slide('mistakes');
  await page.click(B + '.wrungs .cell.flippable'); await wait(200);
  ok(await bit('SERVICE_LAMP') === '1' && await chalDone() === '1', 'L11 s13: flipping T1.DN to XIO shows the backwards lamp');

  // 14) quiz
  await page.goto(url + '#lesson/11/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  for (let i = 0; i < 8; i++) {
    const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
    await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
    await page.click('#qNext');
  }
  ok(await page.locator('#qResult.pass').count() === 1, 'L11 quiz: 8/8 passes and unlocks build');

  // 15) build via UI
  await page.goto(url + '#lesson/11/build');
  await page.waitForSelector('#ioDyn .switch.dyn .track');
  ok(await page.locator('.chip[data-tool="RTO"]').count() === 1 && await page.locator('.chip[data-tool="RES"]').count() === 1, 'L11 build: RTO and RES chips are in the palette');
  await page.click('#loadBrokenBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  let states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.some((s) => s === 'fail'), 'L11 build: broken TON demo fails (' + states.join(',') + ')');

  await page.click('#clearBtn');
  await page.click('#addRungBtn'); await page.click('#addRungBtn');
  const parts = [
    ['MOTOR_RUN', 'RTO', null],
    ['RESET_PB', 'RES', null],
    ['T1.DN', 'OTE', 'SERVICE_LAMP']
  ];
  for (let i = 0; i < parts.length; i++) {
    const r = page.locator('#rungs .rung').nth(i);
    await page.click('.chip[data-tool="XIC"]'); await r.locator('.series.logic > .slot').first().click();
    await r.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption(parts[i][0]);
    await page.click('.chip[data-tool="' + parts[i][1] + '"]'); await r.locator('.outslot').click();
    if (parts[i][2]) await r.locator('.outs select.tag').selectOption(parts[i][2]);
  }
  const r0 = page.locator('#rungs .rung').nth(0);
  ok(/RTO/.test(await r0.locator('.cell.timer').textContent()), 'L11 build: placed timer is labelled RTO');
  ok(JSON.stringify(await page.locator('#rungs .cell.coil[data-type="RES"] option').evaluateAll((o) => o.map((x) => x.value))) === JSON.stringify(['', 'T1']), 'L11 build: RES offers the timer tag T1');
  await r0.locator('.cell.timer .presetrow input').fill('10');
  await r0.locator('.cell.timer .presetrow input').press('Tab');
  await r0.locator('.cell.timer .presetrow select').selectOption('s');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.length === 6 && states.every((s) => s === 'pass'), 'L11 build: all 6 checks PASS (' + states.join(',') + ')');
  ok(/RTO/.test(await page.textContent('#tmrLabel')), 'L11 build: timer row label says RTO');
  ok(await page.locator('#lbDone').isVisible(), 'L11 build: lesson completion is shown');
  await quiet(page); await wait(150);
  await page.screenshot({ path: path.join(shots, '75-lesson11-build-pass.png') });

  // live simulator run / stop keeps RTO time
  await page.click('#runBtn');
  await page.click('#ioDyn .switch.dyn .track'); await wait(600);
  await page.click('#ioDyn .switch.dyn .track'); await wait(100);
  await page.click('#runBtn'); await wait(100);
  const stopped = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(stopped['T1.ACC'] > 0, 'L11 build: simulator STOP keeps RTO accumulated time (' + stopped['T1.ACC'] + ' ms)');

  // 16) vertical touch
  const mv = await page.context().browser().newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/11/s/1'); await mv.waitForSelector('#deck[data-slide="1"]');
  let ovf = false;
  for (let k = 1; k <= 14; k++) {
    await mv.evaluate((i) => window.LadderLessons.show(i), k - 1);
    await mv.waitForTimeout(60);
    if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k;
  }
  ok(!ovf, 'L11 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(6)); await mv.waitForSelector('#deck[data-slide="7"]');
  const touch = await mv.locator(B + '.wsw[data-tag="MOTOR_RUN"] .track').evaluate((e) => getComputedStyle(e.closest('label')).touchAction);
  await mv.locator(B + '.wsw[data-tag="MOTOR_RUN"] .track').tap(); await mv.waitForTimeout(300);
  ok(touch === 'manipulation' && await mv.locator(B + '.wsw[data-tag="MOTOR_RUN"] input').isChecked(), 'L11 touch: switch works by tap and uses touch-action manipulation');
  await mv.locator(B + '.wsw[data-tag="MOTOR_RUN"] .track').tap();
  ok(await mv.locator(B + '.wsw[data-tag="MOTOR_RUN"]').count() === 1, 'L11 touch: controls remain in place');
  await mv.evaluate(() => window.LadderLessons.show(5)); await mv.waitForSelector('#deck[data-slide="6"]');
  await quiet(mv); await mv.waitForTimeout(150);
  await mv.screenshot({ path: path.join(shots, '76-lesson11-vertical-540x960.png') });
  await mv.close();

  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[11]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[11]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L11 test leaves Lesson 11 progress reset (fresh learner state)');
};
