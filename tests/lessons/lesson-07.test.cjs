// Lesson 7 specific checks: engine-backed OTL/OTU widgets on every slide (latch, hold, unlatch, last rung wins,
// power cycle seal-in vs latch, auto-restart hazard, alarm acknowledge), idle churn + iPad touch, simulator palette
// for OTL/OTU (tap-to-arm + drag), the quiz, and the l7-alarm build via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/7/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const attr = (sel, a) => page.getAttribute(sel, a);
  const B = '#lessonBody ';
  const out = (t) => attr(B + '.wout[data-tag="' + t + '"]', 'data-v');
  const chal = () => attr(B + '.wchal', 'data-done');
  const pb = (t) => B + '.wpb[data-tag="' + t + '"]';
  const sw = async (t) => { await page.locator(B + '.wsw[data-tag="' + t + '"]').scrollIntoViewIfNeeded(); await page.click(B + '.wsw[data-tag="' + t + '"] .track'); await page.waitForTimeout(200); };
  const plc = async () => { await page.locator(B + '.wsw.wrun').scrollIntoViewIfNeeded(); await page.click(B + '.wsw.wrun .track'); await page.waitForTimeout(200); };
  const running = () => attr(B + '.wgt-ladder', 'data-running');
  const coils = () => page.$$eval(B + '.wrungs .cell.coil', (l) => l.map((c) => c.dataset.type + ':' + (c.querySelector('.taglabel') || {}).textContent));

  const L = await page.evaluate(() => window.LadderLessons.get(7));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,seal-recap,ote-vs-otl,otl,otu,pair,last-wins,power-cycle,which,alarm-ack,recap-end',
    'L7 slides build up in order: alarm goal → seal-in recap → OTE forgets → OTL → OTU → set/reset pair → last rung wins → power cycle → which to use → alarm acknowledge → recap');
  ok(L.slides.filter((s) => s.widget).length === 10, 'L7: 10 of 11 slides have an interactive widget');
  const which = JSON.stringify(L.slides.find((s) => s.id === 'which'));
  ok(/seal-in/.test(which) && /auto-restart|by itself/.test(which) && /training only/.test(which), 'L7 safety honesty: motors/conveyors use a seal-in (no auto-restart); simulator is training only');

  // s1: finished alarm
  await go(1);
  ok((await out('ALARM_LAMP')) === '0' && (await coils()).join(',') === 'OTL:ALARM_LAMP,OTU:ALARM_LAMP', 'L7 s1: alarm off at rest; rungs show an OTL and an OTU coil on ALARM_LAMP');
  await sw('HIGH_TEMP');
  ok((await out('ALARM_LAMP')) === '1', 'L7 s1: HIGH_TEMP → alarm latched');
  await sw('HIGH_TEMP');
  ok((await out('ALARM_LAMP')) === '1', 'L7 s1: temperature back to NORMAL → alarm stays on');
  await hold(pb('ACK_PB')); await up();
  ok((await out('ALARM_LAMP')) === '0' && (await chal()) === '1', 'L7 s1: ACK → alarm off; challenge done');

  // s2: seal-in recap
  await go(2);
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L7 s2: seal-in recap — START tapped → motor sealed in');
  await hold(pb('STOP_PB'));
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L7 s2: STOP → motor off; challenge done');
  await up();

  // s3: OTE forgets
  await go(3);
  await hold(pb('SET_PB'));
  ok((await out('LAMP')) === '1', 'L7 s3: OTE — SET held → lamp on');
  await up();
  ok((await out('LAMP')) === '0' && (await chal()) === '1', 'L7 s3: OTE — SET released → lamp off (no memory); challenge done');

  // s4: OTL
  await go(4);
  ok((await coils()).join(',') === 'OTL:LAMP' && await page.locator(B + '.wrungs .cell.coil text.coil-letter').textContent() === 'L', 'L7 s4: the OTL coil is drawn with an L inside and labelled OTL');
  await hold(pb('SET_PB')); await up();
  ok((await out('LAMP')) === '1' && (await chal()) === '1', 'L7 s4: OTL — short tap of SET → lamp latched on after release; challenge done');
  await hold(pb('SET_PB')); await up();
  ok((await out('LAMP')) === '1', 'L7 s4: OTL — tapping SET again changes nothing');

  // s5: OTU
  await go(5);
  ok((await out('LAMP')) === '1' && (await coils()).join(',') === 'OTU:LAMP' && await page.locator(B + '.wrungs .cell.coil text.coil-letter').textContent() === 'U', 'L7 s5: lamp starts latched; the OTU coil is drawn with a U inside');
  await page.waitForTimeout(300);
  ok((await out('LAMP')) === '1', 'L7 s5: OTU rung false → lamp stays on');
  await hold(pb('RESET_PB')); await up();
  ok((await out('LAMP')) === '0' && (await chal()) === '1', 'L7 s5: OTU — RESET → lamp off and stays off; challenge done');

  // s6: set / reset pair
  await go(6);
  await hold(pb('SET_PB')); await up();
  ok((await out('LAMP')) === '1', 'L7 s6: pair — SET → latched on');
  await page.waitForTimeout(300);
  ok((await out('LAMP')) === '1', 'L7 s6: pair — stays on with no button held');
  await hold(pb('RESET_PB'));
  ok((await out('LAMP')) === '0' && (await chal()) === '1', 'L7 s6: pair — RESET → off; challenge done');
  await up();
  ok((await out('LAMP')) === '0', 'L7 s6: pair — stays off after RESET released');

  // s7: last rung wins
  await go(7);
  // two buttons held at once: one mouse can only hold one, so press SET with the keyboard (Space) and hold RESET with the mouse
  await page.locator(pb('SET_PB')).focus(); await page.keyboard.down(' '); await page.waitForTimeout(250);
  ok((await out('LAMP')) === '1', 'L7 s7: SET held → lamp on');
  await hold(pb('RESET_PB'));
  ok((await out('LAMP')) === '0' && (await chal()) === '1', 'L7 s7: SET + RESET held → OTU (lower rung) wins, lamp off; challenge done');
  await page.mouse.up(); await page.keyboard.up(' '); await page.waitForTimeout(200);

  // s8: power cycle — seal-in vs latch
  await go(8);
  ok((await running()) === '1', 'L7 s8: PLC starts in RUN');
  await hold(pb('START_PB')); await up(); await hold(pb('SET_PB')); await up();
  ok((await out('SEAL_MTR')) === '1' && (await out('LATCH_LAMP')) === '1', 'L7 s8: START → seal-in motor on; SET → latched lamp on');
  await plc();
  ok((await running()) === '0' && (await out('SEAL_MTR')) === '0' && (await out('LATCH_LAMP')) === '1' && (await chal()) === '1', 'L7 s8: PLC → STOP: seal-in motor off, latched lamp bit still 1; challenge done');
  await plc();
  ok((await running()) === '1' && (await out('SEAL_MTR')) === '0' && (await out('LATCH_LAMP')) === '1', 'L7 s8: PLC → RUN again: motor stays off, latched lamp is on (retentive)');
  await hold(pb('RESET_PB')); await up();
  ok((await out('LATCH_LAMP')) === '0', 'L7 s8: RESET unlatches the lamp');

  // s9: which one — auto-restart hazard
  await go(9);
  await hold(pb('SET_PB')); await up();
  ok((await out('MOTOR')) === '1' && (await out('RUN_LATCH')) === '1', 'L7 s9: SET → latched bit on → motor on');
  await plc();
  ok((await out('MOTOR')) === '0' && (await out('RUN_LATCH')) === '1' && (await chal()) === '1', 'L7 s9: STOP → motor off (OTE), latched bit kept; challenge done');
  await plc();
  ok((await out('MOTOR')) === '1', 'L7 s9: RUN again → motor restarts by itself (auto-restart hazard)');
  await hold(pb('RESET_PB')); await up();
  ok((await out('MOTOR')) === '0', 'L7 s9: RESET → motor off');

  // s10: alarm acknowledge
  await go(10);
  await sw('HIGH_TEMP');
  ok((await out('ALARM_LAMP')) === '1', 'L7 s10: HIGH_TEMP → alarm latched');
  await hold(pb('ACK_PB'));
  ok((await out('ALARM_LAMP')) === '1' && (await chal()) === '1', 'L7 s10: ACK while still HIGH → alarm stays on; challenge done');
  await up();
  await sw('HIGH_TEMP');
  ok((await out('ALARM_LAMP')) === '1', 'L7 s10: back to NORMAL → alarm still on');
  await hold(pb('ACK_PB')); await up();
  ok((await out('ALARM_LAMP')) === '0', 'L7 s10: ACK after NORMAL → alarm off');

  // s11: recap
  await go(11);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L7 s11: recap with abbreviation table; Next = "Take the quiz"');
  ok(await page.locator(B + 'a[href*="raw"], ' + B + 'a[href*="cdn"], ' + B + 'a[href*="githack"]').count() === 0, 'L7 s11: see-also links are Pages URLs only');

  // glossary
  const g = await page.evaluate(() => ['otl', 'otu', 'retentive', 'alarm-ack', 'latch', 'power-cycle', 'seal-in', 'alarm'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(7)); }));
  ok(g.every(Boolean), 'L7 glossary: OTL, OTU, retentive, alarm acknowledge, latch, power cycle, seal-in, alarm (all list Lesson 7)');
  ok(await page.evaluate(() => window.LadderGlossary.get('OTL').expand === 'Output Latch' && window.LadderGlossary.get('acknowledge').id === 'alarm-ack' && window.LadderGlossary.get('retentive bit').id === 'retentive'), 'L7 glossary: OTL expands to Output Latch; “acknowledge” and “retentive bit” resolve');
  await go(4);
  await page.locator(B + '.lead .gl[data-term="otl"]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="otl"]').first().boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/Output Latch/i.test(popTxt) && /see Lesson 7/.test(popTxt), 'L7 glossary popover for “OTL” says “see Lesson 7”');
  await page.keyboard.press('Escape');

  // idle churn guard on every slide
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/7/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L7 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/7/s/otl'); await tp.waitForSelector(B + '.wgt-ladder');
  await tp.locator(pb('SET_PB')).tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wout[data-tag="LAMP"]', 'data-v')) === '1' && !(await tp.getAttribute(pb('SET_PB'), 'class')).includes('pressed'), 'L7 touch (iPad): a quick tap on SET latches the lamp and releases cleanly');
  await tp.goto(url + '#lesson/7/s/power-cycle'); await tp.waitForSelector(B + '.wsw.wrun');
  await tp.locator(pb('START_PB')).tap(); await tp.waitForTimeout(120);
  await tp.locator(pb('SET_PB')).tap(); await tp.waitForTimeout(120);
  await tp.locator(B + '.wsw.wrun .track').tap(); await tp.waitForTimeout(200);
  ok((await tp.getAttribute(B + '.wgt-ladder', 'data-running')) === '0' && (await tp.getAttribute(B + '.wout[data-tag="SEAL_MTR"]', 'data-v')) === '0' && (await tp.getAttribute(B + '.wout[data-tag="LATCH_LAMP"]', 'data-v')) === '1', 'L7 touch (iPad): one tap on the PLC mode switch → STOP: seal-in off, latched lamp kept');
  await tp.locator(B + '.wsw.wrun .track').tap(); await tp.waitForTimeout(200);
  ok((await tp.getAttribute(B + '.wgt-ladder', 'data-running')) === '1' && (await tp.getAttribute(B + '.wout[data-tag="SEAL_MTR"]', 'data-v')) === '0' && (await tp.getAttribute(B + '.wout[data-tag="LATCH_LAMP"]', 'data-v')) === '1', 'L7 touch (iPad): tap back to RUN: motor stays off, latched lamp on');
  await tp.goto(url + '#lesson/7/s/alarm-ack'); await tp.waitForSelector(B + '.wsw[data-tag="HIGH_TEMP"]');
  await tp.locator(B + '.wsw[data-tag="HIGH_TEMP"] .track').tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wout[data-tag="ALARM_LAMP"]', 'data-v')) === '1', 'L7 touch (iPad): tap HIGH TEMP → alarm latched');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L7 touch (iPad): no horizontal overflow, page not zoomed');
  ok(terr.length === 0, 'L7 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // screenshots: power-cycle slide in STOP (seal-in off, latch kept)
  await go(8);
  await hold(pb('START_PB')); await up(); await hold(pb('SET_PB')); await up(); await plc();
  await page.locator(B + '.slide-widget').scrollIntoViewIfNeeded();
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '58-lesson7-slide-power-cycle.png') });

  // quiz
  await page.goto(url + '#lesson/7/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 7/.test(await page.textContent('#lessonQuiz .qhead')), 'L7 quiz renders inside the lesson with instant feedback');
  const qt = L.quiz.questions.map((q) => q.type);
  ok(qt.length === 8 && qt.filter((t) => t === 'run').length === 3 && qt.filter((t) => t === 'symbol').length === 2 && qt.filter((t) => t === 'mcq').length === 3, 'L7 quiz: 8 questions mixing run / symbol / mcq');
  ok(L.quiz.questions.every((q) => q.type === 'run' ? (q.explainYes && q.explainNo) : !!q.explain), 'L7 quiz: every question has an explanation (why) for its options');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '59-lesson7-quiz.png') });

  // build via the UI: rung 1 XIC HIGH_TEMP → OTL ALARM_LAMP; rung 2 XIC ACK_PB, XIO HIGH_TEMP → OTU ALARM_LAMP
  await page.goto(url + '#lesson/7/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '7' && window.LadderTrainer.getScenario() === 'l7-alarm'), 'L7 build opens the simulator in lesson mode (scenario l7-alarm)');
  ok(/Lesson 7/.test(await page.textContent('#briefBody')) && /OTL/.test(await page.textContent('#briefBody')), 'L7 brief explains the alarm latch build');
  const pal = await page.$$eval('#palette .chip', (l) => l.map((c) => c.dataset.tool));
  ok(pal.includes('OTL') && pal.includes('OTU') && (await page.locator('#palette .chip[data-tool="OTL"] text.coil-letter').textContent()) === 'L' && (await page.locator('#palette .chip[data-tool="OTU"] text.coil-letter').textContent()) === 'U', 'L7 build: palette has OTL ‑(L)‑ and OTU ‑(U)‑ (' + pal.join(', ') + ')');
  await page.evaluate(() => { window.LadderTrainer.tips.setChance(0); });
  const place = async (tool, slot) => { await page.click('.chip[data-tool="' + tool + '"]'); await slot.click(); };
  // tap-to-arm OTL into the logic area is refused; then place it in the output slot
  await page.click('.chip[data-tool="OTL"]');
  ok((await page.getAttribute('body', 'data-armed')) === 'OTL', 'L7 build: tapping the OTL chip arms it (tap-to-arm)');
  await page.locator('#rungs .series.logic > .slot').first().click();
  ok(/right end/.test(await page.textContent('#toast')) && (await page.locator('#rungs .cell.coil').count()) === 0, 'L7 build: OTL dropped in the logic area is refused with a hint');
  await place('XIC', page.locator('#rungs .series.logic > .slot').first());
  await place('OTL', page.locator('#rungs .outslot'));
  await page.click('#addRungBtn');
  await place('XIC', page.locator('#rungs .rung').nth(1).locator('.series.logic > .slot').first());
  await page.locator('.chip[data-tool="XIO"]').dragTo(page.locator('#rungs .rung').nth(1).locator('.series.logic > .slot').nth(1));
  await page.locator('.chip[data-tool="OTU"]').dragTo(page.locator('#rungs .rung').nth(1).locator('.outslot'));
  const sels = page.locator('#rungs select.tag');
  await sels.nth(0).selectOption('HIGH_TEMP'); await sels.nth(1).selectOption('ALARM_LAMP');
  await sels.nth(2).selectOption('ACK_PB'); await sels.nth(4).selectOption('ALARM_LAMP');
  // flip the second contact to XIO if the drag placed an XIC
  const progStr = () => page.evaluate(() => window.LadderTrainer.getProgram().rungs.map((r) => r.logic.map((n) => n.type + ':' + n.tag).join(' ') + ' -> ' + r.outputs.map((o) => o.type + ':' + o.tag).join()).join(' | '));
  if (/XIC:null|XIC: \|/.test(await progStr()) || (await page.locator('#rungs .rung').nth(1).locator('.cell.contact .instr').nth(1).textContent()) === 'XIC') {
    await sels.nth(3).selectOption('HIGH_TEMP');
    if ((await page.locator('#rungs .rung').nth(1).locator('.cell.contact .instr').nth(1).textContent()) === 'XIC') { await page.locator('#rungs .rung').nth(1).locator('.cell.contact svg').nth(1).click(); }
  } else await sels.nth(3).selectOption('HIGH_TEMP');
  const built = await progStr();
  ok(built === 'XIC:HIGH_TEMP -> OTL:ALARM_LAMP | XIC:ACK_PB XIO:HIGH_TEMP -> OTU:ALARM_LAMP', 'L7 build: hand-placed rungs (' + built + ')');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  const alarm = () => page.evaluate(() => window.LadderTrainer.getBits().ALARM_LAMP);
  const temp = async () => { await page.click('#ioDyn .io-row:has(input[data-tag="HIGH_TEMP"]) .track'); await page.waitForTimeout(250); };
  ok(!(await alarm()), 'L7 build live: idle → alarm off');
  await temp();
  ok((await alarm()) === true, 'L7 build live: HIGH_TEMP → alarm latched');
  await temp();
  ok((await alarm()) === true, 'L7 build live: back to NORMAL → alarm stays on');
  await temp(); await hold('#ioDyn .pb[data-tag="ACK_PB"]');
  ok((await alarm()) === true, 'L7 build live: ACK while still HIGH → alarm stays on');
  await up(); await temp();
  await hold('#ioDyn .pb[data-tag="ACK_PB"]');
  ok((await alarm()) === false, 'L7 build live: ACK after NORMAL → alarm off');
  await up();
  ok(!(await alarm()), 'L7 build live: ACK released → alarm stays off');
  await page.click('#runBtn'); await page.waitForTimeout(150);
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForFunction(() => /6 \/ 6/.test(document.querySelector('#score').textContent));
  ok((await page.textContent('#score')).includes('6 / 6') && await page.locator('#lbDone').isVisible(), 'L7 build: hand-built rungs pass 6 / 6 → "Lesson complete!"');
  ok(!/double coil/.test(await page.textContent('#tutor')), 'L7 build: OTL + OTU on the same tag is not flagged as a double coil');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[7]);
  ok(prog.build.passed && prog.complete, 'L7 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '60-lesson7-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-ack-hot').dataset.s === 'fail');
  ok(/XIO HIGH_TEMP/.test(await page.textContent('#chk-ack-hot')), 'L7 build broken demo (no XIO HIGH_TEMP on the OTU rung): “ACK while HIGH” fails with a plain-language hint');
  // simulator STOP → RUN keeps a latched alarm
  await page.click('#loadSolBtn'); await page.click('#runBtn'); await page.waitForTimeout(200);
  await temp(); await temp();
  await page.click('#runBtn'); await page.waitForTimeout(150);
  const inStop = await alarm();
  await page.click('#runBtn'); await page.waitForTimeout(200);
  ok(inStop === true && (await alarm()) === true, 'L7 simulator: STOP → RUN keeps the latched ALARM_LAMP (retentive)');
  await page.click('#runBtn');

  // vertical 540x960
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/7/s/power-cycle'); await mv.waitForSelector('#deck[data-slide="8"]');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L7 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(7)); await mv.waitForSelector('#deck[data-slide="8"]');
  await mv.locator('#lessonBody .wpb[data-tag="START_PB"]').tap(); await mv.waitForTimeout(120);
  await mv.locator('#lessonBody .wpb[data-tag="SET_PB"]').tap(); await mv.waitForTimeout(120);
  await mv.locator('#lessonBody .wsw.wrun .track').tap(); await mv.waitForTimeout(200);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '61-lesson7-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 7 progress as a fresh learner would find it
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[7]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[7]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L7 test leaves Lesson 7 progress reset (fresh learner state)');
};
