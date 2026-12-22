// Lesson 8 specific checks: internal bits (RUN_REQ), choice tag-naming mini-quiz, double-coil bug & last-rung-wins,
// one-coil OR fix, OTL/OTU exception, stepOnly scan order (good vs 1-scan lag), io.internal row in dynamic I/O,
// double-coil lint check, quiz, and l8-run-request build via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const B = '#lessonBody ';
  const holdBtn = async (tag, ms) => {
    const loc = page.locator(B + '.wpb[data-tag="' + tag + '"]');
    await loc.scrollIntoViewIfNeeded();
    const box = await loc.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(ms || 180);
  };
  const release = async () => { await page.mouse.up(); await page.waitForTimeout(160); };
  const bit = (t) => page.getAttribute(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const chalDone = () => page.getAttribute(B + '.wchal', 'data-done');

  // 1) Slide 1: RUN_REQ drives MOTOR and GREEN_LAMP together
  await page.goto(url + '#lesson/8/s/welcome');
  await page.waitForSelector('#deck[data-slide="1"]');
  await holdBtn('START_PB', 220);
  ok(await bit('RUN_REQ') === '1' && await bit('MOTOR') === '1' && await bit('GREEN_LAMP') === '1', 'L8 s1: START sets RUN_REQ, MOTOR and GREEN_LAMP together');
  await release();
  ok(await bit('RUN_REQ') === '1' && await bit('MOTOR') === '1' && await bit('GREEN_LAMP') === '1' && await chalDone() === '1', 'L8 s1: releasing START holds all three via RUN_REQ seal-in');
  await holdBtn('STOP_PB', 220);
  ok(await bit('RUN_REQ') === '0' && await bit('MOTOR') === '0' && await bit('GREEN_LAMP') === '0', 'L8 s1: STOP drops RUN_REQ, MOTOR and GREEN_LAMP');
  await release();

  // 2) Slide 5: choice widget (tag naming mini-quiz) — zero timers / idle churn check
  await page.goto(url + '#lesson/8/s/tag-naming');
  await page.waitForSelector(B + '.wgt-choice');
  const idleChoice = await page.evaluate(() => new Promise((res) => {
    const el = document.querySelector('#lessonBody .wgt-choice'); let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 350);
  }));
  ok(idleChoice === 0, 'L8 s5: choice widget is quiet while idle (no DOM churn)');
  const wrongOpt = page.locator(B + '.wch-item[data-idx="0"] .wch-opt[data-ok="0"]').first();
  await wrongOpt.click();
  ok(await page.locator(B + '.wch-item[data-idx="0"] .wch-fb.bad').count() === 1, 'L8 s5: wrong tag shows bad feedback');
  for (let i = 0; i < 4; i++) {
    await page.locator(B + '.wch-item[data-idx="' + i + '"] .wch-opt[data-ok="1"]').click();
  }
  ok(await page.getAttribute(B + '.wgt-choice', 'data-solved') === '4' && await chalDone() === '1', 'L8 s5: picking all 4 good tags completes challenge');
  await quiet(page); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shots, '63-lesson8-tag-naming.png') });

  // 3) Slide 6: double-coil demo (BTN_A lights rung 1, LAMP stays OFF)
  await page.goto(url + '#lesson/8/s/double-coil-intro');
  await page.waitForSelector('#deck[data-slide="6"]');
  await holdBtn('BTN_A', 240);
  const dcCheck = await page.evaluate(() => ({
    lamp: document.querySelector('#lessonBody .wbit[data-bit="LAMP"]')?.getAttribute('data-v'),
    r1CoilOn: document.querySelectorAll('#lessonBody .wrungs .rung')[0]?.querySelector('.cell.coil')?.dataset.out === '1',
    r2CoilOn: document.querySelectorAll('#lessonBody .wrungs .rung')[1]?.querySelector('.cell.coil')?.dataset.out === '1',
    done: document.querySelector('#lessonBody .wchal')?.getAttribute('data-done')
  }));
  ok(dcCheck.lamp === '0' && dcCheck.r1CoilOn && !dcCheck.r2CoilOn && dcCheck.done === '1', 'L8 s6: double coil — BTN_A lights rung 1 yet LAMP stays 0 (last rung wins)');
  await quiet(page); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shots, '62-lesson8-double-coil.png') });
  await release();

  // 4) Slide 7: stepOnly double-coil single-scan
  await page.goto(url + '#lesson/8/s/why-last-wins');
  await page.waitForSelector(B + '.wstep');
  const idleStep = await page.evaluate(() => new Promise((res) => {
    const el = document.querySelector('#lessonBody .wgt-ladder'); let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 350);
  }));
  ok(idleStep === 0, 'L8 s7: stepOnly ladder is quiet while idle (zero timers)');
  await page.click(B + '.wsw[data-tag="BTN_A"] .track');
  await page.click(B + '.wstep');
  ok(await page.getAttribute(B + '.wgt-ladder', 'data-scans') === '1' && await bit('LAMP') === '0' && await chalDone() === '1', 'L8 s7: step 1 with BTN_A ON leaves LAMP 0');

  // 5) Slide 8: OR fix (one-coil rule)
  await page.goto(url + '#lesson/8/s/fix-double-coil');
  await page.waitForSelector('#deck[data-slide="8"]');
  await holdBtn('BTN_A', 220);
  ok(await bit('LAMP') === '1' && await chalDone() === '1', 'L8 s8: OR fix — BTN_A lights single LAMP coil');
  await release();

  // 6) Slide 10: scan order good (1 scan updates both RUN_REQ and LAMP)
  await page.goto(url + '#lesson/8/s/scan-order-good');
  await page.waitForSelector(B + '.wstep');
  await page.click(B + '.wsw[data-tag="GO_SW"] .track');
  await page.click(B + '.wstep');
  ok(await bit('RUN_REQ') === '1' && await bit('LAMP') === '1' && await chalDone() === '1', 'L8 s10: good scan order updates RUN_REQ and LAMP on Scan 1');

  // 7) Slide 11: scan order reversed (1-scan lag)
  await page.goto(url + '#lesson/8/s/scan-order-lag');
  await page.waitForSelector(B + '.wstep');
  await page.click(B + '.wsw[data-tag="GO_SW"] .track');
  await page.click(B + '.wstep');
  ok(await page.getAttribute(B + '.wgt-ladder', 'data-scans') === '1' && await bit('RUN_REQ') === '1' && await bit('LAMP') === '0' && await chalDone() === '1', 'L8 s11: reversed order lags — Scan 1 sets RUN_REQ=1 while LAMP is still 0');
  await page.click(B + '.wstep');
  ok(await page.getAttribute(B + '.wgt-ladder', 'data-scans') === '2' && await bit('LAMP') === '1', 'L8 s11: Scan 2 catches LAMP up to 1');

  // 8) Quiz + build via UI (also checks io.internal row & double-coil lint)
  await page.goto(url + '#lesson/8/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  for (let i = 0; i < 8; i++) {
    const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
    await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
    await page.click('#qNext');
  }
  ok(await page.locator('#qResult.pass').count() === 1, 'L8 quiz: 8/8 passes and unlocks build');

  await page.goto(url + '#lesson/8/build');
  await page.waitForSelector('#ioDyn .io-row.mem.dyn[data-internal="RUN_REQ"]');
  ok(await page.locator('#plantDyn .pdev[data-out="RUN_REQ"]').count() === 0, 'L8 build: internal bit RUN_REQ appears in Live I/O only (no plant device)');

  // Check broken demo triggers double-coil lint warning
  const brkLint = await page.evaluate(() => {
    const S = window.LadderCore.SCENARIOS['l8-run-request'];
    return window.LadderTrainer.gradeProgram(S.broken(), 'l8-run-request').feedback.lint;
  });
  ok(brkLint.some((x) => /double coil/i.test(x) && /MOTOR/.test(x)), 'L8 build: broken program triggers double-coil lint warning on MOTOR');

  // Build the 3-rung solution via UI
  await page.click('#clearBtn');
  // Rung 1: XIC STOP_PB, BRANCH(XIC START_PB | XIC RUN_REQ), OTE RUN_REQ
  const r0 = page.locator('#rungs .rung').nth(0);
  await page.click('.chip[data-tool="XIC"]'); await r0.locator('.series.logic > .slot').first().click();
  await r0.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption('STOP_PB');
  await page.click('.chip[data-tool="BRANCH"]'); await r0.locator('.series.logic > .slot').last().click();
  await page.click('.chip[data-tool="XIC"]'); await r0.locator('.bpaths .series.path').nth(0).locator('.slot').first().click();
  await r0.locator('.bpaths .series.path').nth(0).locator('select.tag').selectOption('START_PB');
  await page.click('.chip[data-tool="XIC"]'); await r0.locator('.bpaths .series.path').nth(1).locator('.slot').first().click();
  await r0.locator('.bpaths .series.path').nth(1).locator('select.tag').selectOption('RUN_REQ');
  await page.click('.chip[data-tool="OTE"]'); await r0.locator('.outslot').click();
  await r0.locator('.outs select.tag').selectOption('RUN_REQ');

  // Rung 2: XIC RUN_REQ -> OTE MOTOR
  await page.click('#addRungBtn');
  const r1 = page.locator('#rungs .rung').nth(1);
  await page.click('.chip[data-tool="XIC"]'); await r1.locator('.series.logic > .slot').first().click();
  await r1.locator('.series.logic > .cell.contact select.tag').selectOption('RUN_REQ');
  await page.click('.chip[data-tool="OTE"]'); await r1.locator('.outslot').click();
  await r1.locator('.outs select.tag').selectOption('MOTOR');

  // Rung 3: XIC RUN_REQ -> OTE GREEN_LAMP
  await page.click('#addRungBtn');
  const r2 = page.locator('#rungs .rung').nth(2);
  await page.click('.chip[data-tool="XIC"]'); await r2.locator('.series.logic > .slot').first().click();
  await r2.locator('.series.logic > .cell.contact select.tag').selectOption('RUN_REQ');
  await page.click('.chip[data-tool="OTE"]'); await r2.locator('.outslot').click();
  await r2.locator('.outs select.tag').selectOption('GREEN_LAMP');

  if (!(await page.textContent('#runBtn')).includes('STOP')) await page.click('#runBtn');
  await page.waitForTimeout(200);
  const startLoc = page.locator('#ioDyn .pb[data-tag="START_PB"]');
  await startLoc.scrollIntoViewIfNeeded(); await page.waitForTimeout(120);
  const sBox = await startLoc.boundingBox();
  await page.mouse.move(sBox.x + sBox.width / 2, sBox.y + sBox.height / 2);
  await page.mouse.down(); await page.waitForTimeout(280);
  const during = await page.evaluate(() => { const b = window.LadderTrainer.getBits(); return { S: b.START_PB, X: b.STOP_PB, R: b.RUN_REQ, M: b.MOTOR, G: b.GREEN_LAMP, btn: document.querySelector('#runBtn').textContent }; });
  await page.mouse.up(); await page.waitForTimeout(240);
  const liveBits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(liveBits.RUN_REQ && liveBits.MOTOR && liveBits.GREEN_LAMP, 'L8 build UI: START latches RUN_REQ and drives MOTOR + GREEN_LAMP (during=' + JSON.stringify(during) + ', after=' + JSON.stringify({ R: liveBits.RUN_REQ, M: liveBits.MOTOR, G: liveBits.GREEN_LAMP }) + ')');

  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score');
  ok(/6 \/ 6/.test(await page.textContent('#score')) && await page.locator('#lbDone').isVisible(), 'L8 build UI: 6 / 6 checks pass with zero lint errors');
  // Dismiss any floating pro tip so the ladder + RUN_REQ row are unobstructed in the screenshot
  await page.evaluate(() => document.querySelectorAll('.tip-toast .x, .tiptoast .x, .tipx').forEach((b) => b.click()));
  await page.evaluate(() => window.scrollTo(0, 0));
  await quiet(page); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shots, '64-lesson8-build-pass.png') });

  // 9) Vertical 540x960 overflow check + screenshot
  const mv = await page.context().browser().newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/8/s/1'); await mv.waitForSelector('#deck[data-slide="1"]');
  let ovf = false;
  for (let k = 1; k <= 13; k++) {
    await mv.evaluate((i) => window.LadderLessons.show(i), k - 1);
    await mv.waitForTimeout(60);
    if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k;
  }
  ok(!ovf, 'L8 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(5)); await mv.waitForSelector('#deck[data-slide="6"]');
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '65-lesson8-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 8 progress fresh
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[8]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[8]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L8 test leaves Lesson 8 progress reset (fresh learner state)');
};
