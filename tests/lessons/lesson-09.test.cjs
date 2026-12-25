// Lesson 9 specific checks: TON on-delay, embedded timer-preset calculator, EN/TT/DN bits,
// release-early reset rule, static SVG timing diagram, choice mini-quiz, quiz (8/8),
// and l9-delay-lamp build via the UI (including live T1 timer row and broken EN-vs-DN check).
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const B = '#lessonBody ';
  const bit = (t) => page.getAttribute(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const chalDone = () => page.getAttribute(B + '.wchal', 'data-done');
  const flipSw = (tag) => page.click(B + '.wsw[data-tag="' + tag + '"] .track');

  // 1) Slide 3: embedded timer-preset calculator (zero timers / idle churn check)
  await page.goto(url + '#lesson/9/s/pre-acc');
  await page.waitForSelector(B + '.calc[data-calc="timer-preset"]');
  const idleCalc = await page.evaluate(() => new Promise((res) => {
    const el = document.querySelector('#lessonBody .calc'); let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 350);
  }));
  ok(idleCalc === 0, 'L9 s3: timer-preset calculator is quiet while idle');
  ok((await page.textContent(B + '.calc-result')).includes('T1.PRE = 300'), 'L9 s3: default 3 s @ 0.01 s base shows T1.PRE = 300');
  await page.selectOption(B + '.calc select', '0.001');
  ok((await page.textContent(B + '.calc-result')).includes('T1.PRE = 3000'), 'L9 s3: switching to 0.001 s base gives T1.PRE = 3000');
  await page.click(B + '[data-act="calc-reset"]');
  ok((await page.textContent(B + '.calc-result')).includes('T1.PRE = 300'), 'L9 s3: Reset restores T1.PRE = 300');

  // 2) Slide 8: EN / TT / DN all three bits side by side (capture screenshot mid-count + verify handoff to DN)
  await page.goto(url + '#lesson/9/s/all-three');
  await page.waitForSelector('#deck[data-slide="8"]');
  await flipSw('DELAY_SW');
  await page.waitForTimeout(900);
  ok(await bit('T1.EN') === '1' && await bit('T1.TT') === '1' && await bit('T1.DN') === '0', 'L9 s8: mid-delay shows EN=1, TT=1, DN=0');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '66-lesson9-en-tt-dn.png') });
  await page.waitForTimeout(2500);
  ok(await bit('T1.EN') === '1' && await bit('T1.TT') === '0' && await bit('T1.DN') === '1' && await chalDone() === '1', 'L9 s8: after 3 s handoff gives EN=1, TT=0, DN=1');

  // 3) Slide 9: release-early reset rule with momentary START_PB
  await page.goto(url + '#lesson/9/s/reset-rule');
  await page.waitForSelector('#deck[data-slide="9"]');
  const btn = page.locator(B + '.wpb[data-tag="START_PB"]');
  await btn.scrollIntoViewIfNeeded();
  const box = await btn.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(800);
  ok(await bit('T1.TT') === '1' && await bit('T1.DN') === '0', 'L9 s9: holding START_PB starts timing (TT=1, DN=0)');
  await page.mouse.up();
  await page.waitForTimeout(200);
  const accAfterRelease = await page.textContent(B + '.tacc-t');
  ok(await bit('T1.TT') === '0' && /0\.0s/.test(accAfterRelease || ''), 'L9 s9: releasing early resets TON ACC to 0.0s (' + accAfterRelease + ')');

  // 4) Slide 10: static timing diagram SVG (zero timers)
  await page.goto(url + '#lesson/9/s/timing-diagram');
  await page.waitForSelector(B + 'svg[aria-label*="timing diagram"]');
  const idleSvg = await page.evaluate(() => new Promise((res) => {
    const el = document.querySelector('#lessonBody .slide'); let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 350);
  }));
  ok(idleSvg === 0, 'L9 s10: timing diagram slide has zero DOM churn while idle');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '67-lesson9-timing-diagram.png') });

  // 5) Slide 11: choice mini-quiz (zero timers)
  await page.goto(url + '#lesson/9/s/pick-the-bit');
  await page.waitForSelector(B + '.wgt-choice');
  for (let i = 0; i < 4; i++) {
    await page.locator(B + '.wch-item[data-idx="' + i + '"] .wch-opt[data-ok="1"]').click();
  }
  ok(await page.getAttribute(B + '.wgt-choice', 'data-solved') === '4' && await chalDone() === '1', 'L9 s11: picking all 4 timer bits completes challenge');

  // 6) Quiz 8/8 passes and unlocks build
  await page.goto(url + '#lesson/9/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  for (let i = 0; i < 8; i++) {
    const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
    await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
    await page.click('#qNext');
  }
  ok(await page.locator('#qResult.pass').count() === 1, 'L9 quiz: 8/8 passes and unlocks build');

  // 7) Build l9-delay-lamp via UI (checks visible T1 timer row, broken EN bug, and full passing grade)
  await page.goto(url + '#lesson/9/build');
  await page.waitForSelector('#ioDyn .switch.dyn .track');
  const tmrHidden = await page.evaluate(() => {
    const r = document.querySelector('#tmrLabel')?.closest('.io-row');
    return !r || r.hidden;
  });
  ok(!tmrHidden, 'L9 build: live T1 timer readout row is visible in Live I/O');

  // Verify broken program (T1.EN instead of T1.DN) fails wait check with helpful hint
  const brkRes = await page.evaluate(() => {
    const S = window.LadderCore.SCENARIOS['l9-delay-lamp'];
    const g = window.LadderTrainer.gradeProgram(S.broken(), 'l9-delay-lamp');
    return { ok: g.feedback.ok, wait: g.results.find((r) => r.id === 'wait')?.status, hint: g.feedback.items.find((i) => i.checkId === 'wait')?.text || '' };
  });
  ok(!brkRes.ok && brkRes.wait === 'fail' && /T1\.EN/.test(brkRes.hint), 'L9 build: broken T1.EN program fails timing check with T1.EN hint');

  // Wire solution via UI: Rung 1 XIC DELAY_SW -> TON T1 (3 s); Rung 2 XIC T1.DN -> OTE LAMP
  await page.click('#clearBtn');
  const r0 = page.locator('#rungs .rung').nth(0);
  await page.click('.chip[data-tool="XIC"]'); await r0.locator('.series.logic > .slot').first().click();
  await r0.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption('DELAY_SW');
  await page.click('.chip[data-tool="TON"]'); await r0.locator('.outslot').click();
  await r0.locator('.cell.timer .presetrow input').fill('3');
  await r0.locator('.cell.timer .presetrow input').press('Tab');
  await r0.locator('.cell.timer .presetrow select').selectOption('s');

  await page.click('#addRungBtn');
  const r1 = page.locator('#rungs .rung').nth(1);
  await page.click('.chip[data-tool="XIC"]'); await r1.locator('.series.logic > .slot').first().click();
  await r1.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption('T1.DN');
  await page.click('.chip[data-tool="OTE"]'); await r1.locator('.outslot').click();
  await r1.locator('.outs select.tag').selectOption('LAMP');

  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score:not([hidden])');
  const states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.length === 6 && states.every((s) => s === 'pass'), 'L9 build: all 6 checks PASS (' + states.join(',') + ')');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '68-lesson9-build-pass.png') });

  // 8) 540x960 vertical overflow check + screenshot (on its own page so shared viewport stays 1280x900)
  const mv = await page.context().browser().newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/9/s/1'); await mv.waitForSelector('#deck[data-slide="1"]');
  let ovf = false;
  for (let k = 1; k <= 14; k++) {
    await mv.evaluate((i) => window.LadderLessons.show(i), k - 1);
    await mv.waitForTimeout(60);
    if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k;
  }
  ok(!ovf, 'L9 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(0)); await mv.waitForSelector('#deck[data-slide="1"]');
  await quiet(mv); await mv.waitForTimeout(150);
  await mv.screenshot({ path: path.join(shots, '69-lesson9-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 9 progress fresh (matches lesson-08.test.cjs)
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[9]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[9]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L9 test leaves Lesson 9 progress reset (fresh learner state)');
};
