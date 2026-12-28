// Lesson 10 specific checks: TOF off-delay engine behaviour, TOF symbol + palette, fan run-down widget,
// EN / TT bits, restart, timing diagram, choice mini-quiz, flipped XIO mistake, quiz, and the
// l10-fan-rundown build via the UI (broken TON demo fails).
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const B = '#lessonBody ';
  const bit = (t) => page.getAttribute(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const chalDone = () => page.getAttribute(B + '.wchal', 'data-done');
  const flipSw = (tag) => page.click(B + '.wsw[data-tag="' + tag + '"] .track');
  const slide = async (id) => { await page.goto(url + '#lesson/10/s/' + id); await page.waitForSelector('#deck[data-slide]'); await page.waitForSelector(B + '.wgt'); };

  // 0) Engine: TOF behaviour through the registered build scenario's grader (solution passes, broken TON fails)
  const eng = await page.evaluate(() => {
    const S = window.LadderCore.SCENARIOS['l10-fan-rundown'];
    const sol = window.LadderTrainer.gradeProgram(S.solution(), 'l10-fan-rundown');
    const brk = window.LadderTrainer.gradeProgram(S.broken(), 'l10-fan-rundown');
    return { sol: sol.results.map((r) => r.id + ':' + r.status), solOk: sol.feedback.ok, brkOk: brk.feedback.ok,
      brk: brk.results.map((r) => r.id + ':' + r.status), hint: brk.feedback.items.filter((i) => i.status === 'fail').map((i) => i.text).join(' | '),
      types: S.solution().rungs.map((r) => r.outputs.map((o) => o.type).join('+')) };
  });
  ok(eng.solOk && eng.types.join(',') === 'TOF,OTE', 'L10 engine: TOF solution passes all checks (' + eng.sol.join(',') + '; ' + eng.types.join(',') + ')');
  ok(!eng.brkOk && /TON/.test(eng.hint), 'L10 engine: broken TON program fails with a TON hint (' + eng.brk.join(',') + ')');

  // 1) Slide 1: finished fan run-down
  await slide('welcome');
  ok(await page.locator(B + '.cell.timer').count() === 1 && /TOF/.test(await page.textContent(B + '.cell.timer')), 'L10 s1: TOF timer box is drawn and labelled TOF');
  ok(await bit('FAN') === '0' && await bit('T1.DN') === '0', 'L10 s1: at start fan OFF and T1.DN = 0');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await bit('FAN') === '1' && await bit('T1.DN') === '1', 'L10 s1: heater ON starts the fan right away');
  await flipSw('HEATER_SW'); await page.waitForTimeout(1500);
  ok(await bit('FAN') === '1' && await bit('T1.TT') === '1' && await chalDone() === '1', 'L10 s1: heater OFF, fan still running during run-down (challenge done)');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '70-lesson10-fan-rundown.png') });
  await page.waitForTimeout(4200);
  ok(await bit('FAN') === '0' && await bit('T1.DN') === '0', 'L10 s1: fan stops about 5 s after the heater turns OFF');

  // 2) Slide 2: TON cannot do it
  await slide('ton-recap');
  await flipSw('HEATER_SW'); await page.waitForTimeout(600);
  ok(await bit('FAN') === '0', 'L10 s2: with a TON the fan does not start right away');
  await page.waitForTimeout(5000);
  ok(await bit('FAN') === '1' && await chalDone() === '1', 'L10 s2: TON fan starts only after 5 s');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await bit('FAN') === '0', 'L10 s2: TON fan stops as soon as the heater turns OFF');

  // 3) Slide 3: TOF symbol
  await slide('tof');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await bit('T1.DN') === '1' && await bit('T1.EN') === '1', 'L10 s3: TOF DN = 1 as soon as the rung is TRUE');

  // 4) Slide 4
  await slide('dn-on');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await bit('FAN') === '1' && await chalDone() === '1', 'L10 s4: DN drives the fan immediately');

  // 5) Slide 5: off-delay
  await slide('off-delay');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  await flipSw('HEATER_SW'); await page.waitForTimeout(1000);
  ok(await bit('HEATER_SW') === '0' && await bit('FAN') === '1' && await chalDone() === '1', 'L10 s5: off-delay keeps the fan ON after the heater is OFF');

  // 6) Slide 6: calculator
  await page.goto(url + '#lesson/10/s/acc'); await page.waitForSelector(B + '.calc[data-calc="timer-preset"]');
  const inputs = page.locator(B + '.calc input[type="number"]');
  await inputs.nth(0).fill('5'); await page.waitForTimeout(100);
  ok(/T1\.PRE = 500\b/.test(await page.textContent(B + '.calc-result')), 'L10 s6: calculator 5 s @ 0.01 s = T1.PRE 500 (' + (await page.textContent(B + '.calc-result')).trim().slice(0, 60) + ')');

  // 7) Slide 7: EN
  await slide('en-bit');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await bit('EN_LAMP') === '1', 'L10 s7: EN lamp ON while heater ON');
  await flipSw('HEATER_SW'); await page.waitForTimeout(500);
  ok(await bit('EN_LAMP') === '0' && await bit('T1.DN') === '1' && await chalDone() === '1', 'L10 s7: EN drops with the heater while DN stays ON');

  // 8) Slide 8: TT
  await slide('tt-bit');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  ok(await page.getAttribute(B + '.wout[data-tag="COOL_LAMP"]', 'data-v') === '0', 'L10 s8: cooling lamp OFF while heater ON');
  await flipSw('HEATER_SW'); await page.waitForTimeout(500);
  ok(await page.getAttribute(B + '.wout[data-tag="COOL_LAMP"]', 'data-v') === '1' && await chalDone() === '1', 'L10 s8: cooling lamp ON during the off-delay');

  // 9) Slide 9: after run-down
  await slide('after-rundown');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  await flipSw('HEATER_SW'); await page.waitForTimeout(5600);
  ok(await bit('FAN') === '0' && await bit('DONE_LAMP') === '1' && await chalDone() === '1', 'L10 s9: after the run-down DN = 0 and the cooled lamp is ON');

  // 10) Slide 10: restart
  await slide('restart');
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  await flipSw('HEATER_SW'); await page.waitForTimeout(1500);
  await flipSw('HEATER_SW'); await page.waitForTimeout(300);
  const acc = await page.textContent(B + '.tacc-t');
  ok(/0\.0s/.test(acc || '') && await bit('FAN') === '1' && await chalDone() === '1', 'L10 s10: heater back ON resets ACC to 0.0s, fan stays ON (' + acc + ')');

  // 11) Slide 11: timing diagram quiet
  await page.goto(url + '#lesson/10/s/timing-diagram'); await page.waitForSelector(B + 'svg[aria-label*="timing diagram"]');
  const idleSvg = await page.evaluate(() => new Promise((res) => {
    const el = document.querySelector('#lessonBody .slide'); let n = 0;
    const mo = new MutationObserver((ms) => { n += ms.length; });
    mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 350);
  }));
  ok(idleSvg === 0, 'L10 s11: timing diagram slide has zero DOM churn while idle');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '71-lesson10-timing-diagram.png') });

  // 12) Slide 12: choice
  await slide('ton-or-tof');
  for (let i = 0; i < 4; i++) await page.locator(B + '.wch-item[data-idx="' + i + '"] .wch-opt[data-ok="1"]').click();
  ok(await page.getAttribute(B + '.wgt-choice', 'data-solved') === '4' && await chalDone() === '1', 'L10 s12: picking TON/TOF for all 4 jobs completes challenge');

  // 13) Slide 13: flip DN contact
  await slide('mistakes');
  await page.click(B + '.wrungs .cell.flippable'); await page.waitForTimeout(200);
  ok((await page.textContent(B + '.wrungs .cell.flippable .instr')).trim() === 'XIO' && await chalDone() === '1', 'L10 s13: flipping T1.DN to XIO completes the challenge');

  // 14) Quiz 8/8
  await page.goto(url + '#lesson/10/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  for (let i = 0; i < 8; i++) {
    const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
    await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
    await page.click('#qNext');
  }
  ok(await page.locator('#qResult.pass').count() === 1, 'L10 quiz: 8/8 passes and unlocks build');

  // 15) Build via UI
  await page.goto(url + '#lesson/10/build');
  await page.waitForSelector('#ioDyn .switch.dyn .track');
  ok(await page.locator('.chip[data-tool="TOF"]').count() === 1, 'L10 build: TOF chip is in the palette');
  ok(!(await page.evaluate(() => { const r = document.querySelector('#tmrLabel')?.closest('.io-row'); return !r || r.hidden; })), 'L10 build: live T1 timer row is visible');
  await page.click('#loadBrokenBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  let states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.some((s) => s === 'fail'), 'L10 build: broken TON demo fails (' + states.join(',') + ')');

  await page.click('#clearBtn');
  const r0 = page.locator('#rungs .rung').nth(0);
  await page.click('.chip[data-tool="XIC"]'); await r0.locator('.series.logic > .slot').first().click();
  await r0.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption('HEATER_SW');
  await page.click('.chip[data-tool="TOF"]'); await r0.locator('.outslot').click();
  ok(/TOF/.test(await page.textContent('#rungs .cell.timer')), 'L10 build: placed timer is labelled TOF');
  await r0.locator('.cell.timer .presetrow input').fill('5');
  await r0.locator('.cell.timer .presetrow input').press('Tab');
  await r0.locator('.cell.timer .presetrow select').selectOption('s');
  await page.click('#addRungBtn');
  const r1 = page.locator('#rungs .rung').nth(1);
  await page.click('.chip[data-tool="XIC"]'); await r1.locator('.series.logic > .slot').first().click();
  await r1.locator('.series.logic > .cell.contact select.tag').nth(0).selectOption('T1.DN');
  await page.click('.chip[data-tool="OTE"]'); await r1.locator('.outslot').click();
  await r1.locator('.outs select.tag').selectOption('FAN');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.length === 5 && states.every((s) => s === 'pass'), 'L10 build: all 5 checks PASS (' + states.join(',') + ')');
  ok(/TOF/.test(await page.textContent('#tmrLabel')), 'L10 build: timer row label says TOF (' + (await page.textContent('#tmrLabel')) + ')');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '72-lesson10-build-pass.png') });

  // 16) vertical
  const mv = await page.context().browser().newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/10/s/1'); await mv.waitForSelector('#deck[data-slide="1"]');
  let ovf = false;
  for (let k = 1; k <= 14; k++) {
    await mv.evaluate((i) => window.LadderLessons.show(i), k - 1);
    await mv.waitForTimeout(60);
    if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k;
  }
  ok(!ovf, 'L10 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(0)); await mv.waitForSelector('#deck[data-slide="1"]');
  await quiet(mv); await mv.waitForTimeout(150);
  await mv.screenshot({ path: path.join(shots, '73-lesson10-vertical-540x960.png') });
  await mv.close();

  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[10]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[10]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L10 test leaves Lesson 10 progress reset (fresh learner state)');
};
