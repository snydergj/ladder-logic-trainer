// Lesson 5 specific checks: every slide widget reacts (seal-in, STOP in series, STOP wins, two stops, two mistakes, power loss),
// idle-churn + iPad touch, quiz feedback, and the build via the UI (seal-in rung placed by hand on the existing `seal` scenario).
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/5/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const tap = async (sel) => { await hold(sel, 200); await up(); };
  const attr = (sel, a) => page.getAttribute(sel, a);
  const B = '#lessonBody ';
  const out = (t) => attr(B + '.wout[data-tag="' + t + '"]', 'data-v');
  const chal = () => attr(B + '.wchal', 'data-done');
  const pb = (t) => B + '.wpb[data-tag="' + t + '"]';
  const instr = (n) => page.locator(B + '.wrungs .cell.contact .instr').nth(n || 0).textContent();

  const L = await page.evaluate(() => window.LadderLessons.get(5));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,problem,idea,own-bit,add-stop,stop-wins,two-stops,stop-in-branch,stop-xio,contactor,power-loss,recap-end',
    'L5 slides build up in order: goal → problem → idea → holding contact → add STOP → STOP wins → two stops → mistake 1 → mistake 2 → contactor → power loss → recap');
  ok(L.slides.filter((s) => s.widget).length === 11, 'L5: 11 of 12 slides have an interactive widget');
  ok(/certified/i.test(L.slides.find((s) => s.id === 'two-stops').donts.join(' ')), 'L5 safety honesty: the two-stops slide says a real E-stop uses certified hardware');
  ok(L.slides.every((s) => !JSON.stringify(s).match(/\b(START|STOP|ESTOP)_(?!PB)/)) && !/'(START|STOP|ESTOP)'/.test(JSON.stringify(L.slides.map((s) => s.widget && s.widget.inputs))), 'L5: standard tags are START_PB / STOP_PB / ESTOP_PB (no bare START/STOP/ESTOP tags)');

  // s1: the finished start/stop rung
  await go(1);
  ok((await out('MOTOR')) === '0', 'L5 s1: at rest the motor is off');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L5 s1: START tapped and released → motor stays on (sealed in); challenge done');
  await hold(pb('STOP_PB')); await up();
  ok((await out('MOTOR')) === '0', 'L5 s1: STOP → motor off, and it stays off after STOP is released');
  ok(await page.locator(B + '.wpb.stop').count() === 1 && await page.locator(B + '.wpb.stop[data-tag="STOP_PB"]').count() === 1, 'L5 s1: only the STOP button is red (red is for stop only)');

  // s2: problem — no seal-in
  await go(2);
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L5 s2: while START is held the motor runs; challenge done');
  await up();
  ok((await out('MOTOR')) === '0', 'L5 s2: START released → motor drops out (no seal-in)');

  // s3: the idea — seal-in, no STOP
  await go(3);
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L5 s3: seal-in holds the motor after START is released; challenge done');
  ok(await page.locator(B + '.wrungs .branch').count() === 1, 'L5 s3: the rung is drawn with a branch');

  // s4: holding contact symbol
  await go(4);
  ok(await page.locator(B + '.slide-sym svg').count() === 1 && /normally open contact/.test(await page.textContent(B)), 'L5 s4: XIC symbol drawn next to the title; “some brands” note shown');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L5 s4: only the MOTOR path is left carrying power; challenge done');
  ok(await page.locator(B + '.wrungs .cell.contact[data-closed="1"]').count() === 1, 'L5 s4: after release only the holding contact is closed');

  // s5: add STOP
  await go(5);
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L5 s5: START → sealed in');
  await hold(pb('STOP_PB'));
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L5 s5: STOP held → motor off; challenge done');
  await up();
  ok((await out('MOTOR')) === '0', 'L5 s5: STOP released (no START) → motor stays off');

  // s6: STOP wins
  await go(6);
  await hold(pb('STOP_PB'));
  await page.locator(pb('START_PB')).scrollIntoViewIfNeeded();
  const sb = await page.locator(pb('START_PB')).boundingBox();
  await page.mouse.up();
  await page.locator(pb('STOP_PB')).evaluate((e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, pointerType: 'touch', isPrimary: false })));
  await page.locator(pb('START_PB')).evaluate((e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 12, pointerType: 'touch', isPrimary: false })));
  await page.waitForTimeout(250);
  ok((await attr(B + '.wbit[data-bit="START_PB"]', 'data-v')) === '1' && (await attr(B + '.wbit[data-bit="STOP_PB"]', 'data-v')) === '0', 'L5 s6: START and STOP both held (START bit 1, STOP bit 0)');
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L5 s6: STOP wins — motor stays off; challenge done');
  await page.locator(pb('STOP_PB')).evaluate((e) => e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, pointerType: 'touch' })));
  await page.waitForTimeout(200);
  ok((await out('MOTOR')) === '1', 'L5 s6: STOP released while START is still held → motor starts');
  await page.locator(pb('START_PB')).evaluate((e) => e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 12, pointerType: 'touch' })));
  void sb;

  // s7: two stop buttons
  await go(7);
  ok(await page.locator(B + '.wpb.stop').count() === 2 && await page.locator(B + '.wpb.stop[data-tag="ESTOP_PB"]').count() === 1, 'L5 s7: STOP and E-STOP buttons are red; START is not');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L5 s7: START → motor sealed in');
  await hold(pb('STOP_PB')); await up();
  ok((await out('MOTOR')) === '0', 'L5 s7: STOP stops it');
  await hold(pb('START_PB')); await up();
  await hold(pb('ESTOP_PB'));
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L5 s7: E-STOP stops it too; challenge done');
  await up();

  // s8: mistake 1 — STOP inside the START path
  await go(8);
  await hold(pb('START_PB')); await up();
  ok((await out('RIGHT_MTR')) === '1' && (await out('WRONG_MTR')) === '1', 'L5 s8: START → both motors sealed in');
  await hold(pb('STOP_PB'));
  ok((await out('RIGHT_MTR')) === '0' && (await out('WRONG_MTR')) === '1' && (await chal()) === '1', 'L5 s8: STOP stops motor 1 but motor 2 ignores it; challenge done');
  await up();

  // s9: mistake 2 — XIO on NC STOP; flip it
  await go(9);
  ok(await page.locator(B + '.wrungs .cell.flippable').count() === 1, 'L5 s9: only the STOP_PB contact is flippable');
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '0' && (await instr(0)) === 'XIO', 'L5 s9: buggy rung (XIO STOP_PB) — START does nothing');
  await up();
  await page.locator(B + '.wrungs .cell.flippable').first().click(); await page.waitForTimeout(150);
  ok((await instr(0)) === 'XIC', 'L5 s9: tapping the contact flips it to XIC');
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L5 s9: with XIC, START runs the motor; challenge done');
  await up();

  // s10: contactor (io widget)
  await go(10);
  ok(await page.locator(B + '.wgt-io').count() === 1 && await page.locator(B + '.fieldnote, ' + B + '[class*="field"]').count() >= 1, 'L5 s10: big-picture I/O widget and the hard-wired start/stop field note');
  await hold(pb('START_PB')); await up();
  ok((await attr(B + '.wgt-io', 'data-out')) === '1', 'L5 s10: START tapped and released → output stays on (seal-in inside the PLC)');

  // s11: power loss — PLC STOP/RUN
  await go(11);
  ok((await out('MOTOR')) === '1' && (await chal()) === '0', 'L5 s11: starts with the motor already running (held by the seal-in)');
  await page.click(B + '.wsw.wrun .track'); await page.waitForTimeout(200);
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L5 s11: PLC switched to STOP → motor off; challenge done');
  await page.click(B + '.wsw.wrun .track'); await page.waitForTimeout(250);
  ok((await attr(B + '.wgt-ladder', 'data-running')) === '1' && (await out('MOTOR')) === '0', 'L5 s11: PLC back in RUN → motor stays off until START');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L5 s11: START → runs again');

  // s12: recap
  await go(12);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L5 s12: recap with abbreviation table; Next = "Take the quiz"');
  ok(await page.locator(B + 'a[href*="raw"], ' + B + 'a[href*="cdn"], ' + B + 'a[href*="githack"]').count() === 0, 'L5 s12: see-also links are Pages URLs only');

  // glossary: new Lesson 5 terms
  const g = await page.evaluate(() => ['seal-in', 'latch', 'contactor', 'stop-wins', 'auxiliary-contact', 'power-cycle'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(5)); }));
  ok(g.every(Boolean), 'L5 glossary: seal-in, latch, contactor, STOP wins, auxiliary contact, power cycle (all list Lesson 5)');
  ok(await page.evaluate(() => window.LadderGlossary.get('holding contact').id === 'seal-in' && window.LadderGlossary.get('aux contact').id === 'auxiliary-contact' && window.LadderGlossary.get('power loss').id === 'power-cycle'), 'L5 glossary: “holding contact”, “aux contact”, “power loss” resolve to their entries');
  await go(3);
  await page.locator(B + '.lead .gl[data-term="seal-in"]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="seal-in"]').first().boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/Seal-in/i.test(popTxt) && /see Lesson 5/.test(popTxt), 'L5 glossary popover for “seal-in” says “see Lesson 5”');
  await page.keyboard.press('Escape');

  // idle churn guard on every Lesson 5 slide
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/5/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L5 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch: flip the STOP contact, RUN switch, quick taps on START / STOP
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/5/s/stop-xio'); await tp.waitForSelector(B + '.wgt-ladder');
  let tapsOK = true;
  for (let i = 0; i < 6; i++) {
    await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
    if ((await tp.locator(B + '.wrungs .cell.contact .instr').nth(0).textContent()) !== (i % 2 === 0 ? 'XIC' : 'XIO')) tapsOK = false;
  }
  ok(tapsOK, 'L5 touch (iPad): 6 taps on the STOP_PB contact flip XIO ⇄ XIC exactly once each');
  await tp.goto(url + '#lesson/5/s/power-loss'); await tp.waitForSelector(B + '.wsw.wrun');
  await tp.locator(B + '.wsw.wrun .track').tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wgt-ladder', 'data-running')) === '0' && (await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '0', 'L5 touch (iPad): tap the RUN switch → PLC stops, motor drops out');
  await tp.goto(url + '#lesson/5/s/add-stop'); await tp.waitForSelector(pb('START_PB'));
  await tp.locator(pb('START_PB')).tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '1' && !(await tp.getAttribute(pb('START_PB'), 'class')).includes('pressed'), 'L5 touch (iPad): a quick tap on START seals the motor in and releases cleanly');
  await tp.locator(pb('STOP_PB')).tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '0' && !(await tp.getAttribute(pb('STOP_PB'), 'class')).includes('pressed'), 'L5 touch (iPad): a quick tap on STOP stops the motor and releases cleanly');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L5 touch (iPad): no horizontal overflow, page not zoomed');
  ok(terr.length === 0, 'L5 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // screenshots of slides with the widget active
  await go(5);
  await hold(pb('START_PB')); await up();
  await page.locator(B + '.slide-widget').scrollIntoViewIfNeeded();
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '50-lesson5-slide-seal-in-stop.png') });
  await go(8);
  await hold(pb('START_PB')); await up(); await hold(pb('STOP_PB'));
  await page.locator(B + '.slide-widget').scrollIntoViewIfNeeded();
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '51-lesson5-slide-stop-in-start-path-bug.png') });
  await up();

  // quiz: instant feedback (already passed by the generic checks)
  await page.goto(url + '#lesson/5/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 5/.test(await page.textContent('#lessonQuiz .qhead')), 'L5 quiz renders inside the lesson with instant feedback');
  const qt = L.quiz.questions.map((q) => q.type);
  ok(qt.filter((t) => t === 'run').length === 4 && qt.includes('symbol') && qt.includes('mcq'), 'L5 quiz mixes run / symbol / mcq questions');

  // build exercise via the UI: the seal-in rung placed by hand on the existing `seal` scenario
  await page.goto(url + '#lesson/5/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '5' && window.LadderTrainer.getScenario() === 'seal'), 'L5 build opens the simulator in lesson mode (scenario seal)');
  ok(/Lesson 5 build/.test(await page.textContent('#briefBody')), 'L5 brief shows the lesson build instructions');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(0); });
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .series.logic > .slot').first().click();
  await page.click('.chip[data-tool="BRANCH"]'); await page.locator('#rungs .series.logic > .slot').nth(1).click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .bpaths .series.path').nth(0).locator('.slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .bpaths .series.path').nth(1).locator('.slot').first().click();
  await page.click('.chip[data-tool="OTE"]'); await page.locator('#rungs .outslot').click();
  const sels = page.locator('#rungs select.tag');
  await sels.nth(0).selectOption('STOP_PB'); await sels.nth(1).selectOption('START_PB'); await sels.nth(2).selectOption('MOTOR');
  const coil = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coil !== 'MOTOR') await sels.nth(3).selectOption('MOTOR');
  const built = await page.evaluate(() => { const r = window.LadderTrainer.getProgram().rungs[0];
    const paths = (n) => n.paths ? n.paths.map((p) => p.nodes) : n.branch;
    return r.logic.map((n) => paths(n) ? '[' + paths(n).map((p) => p.map((x) => x.type + ':' + x.tag).join()).join('|') + ']' : n.type + ':' + n.tag).join(' ') + ' -> ' + r.outputs.map((o) => o.tag).join(); });
  ok(built === 'XIC:STOP_PB [XIC:START_PB|XIC:MOTOR] -> MOTOR', 'L5 build: hand-placed rung XIC STOP_PB [XIC START_PB | XIC MOTOR] → OTE MOTOR (' + built + ')');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  const motor = () => page.evaluate(() => window.LadderTrainer.getBits().MOTOR);
  ok((await motor()) === false, 'L5 build live: idle → motor off');
  await hold('#startBtn');
  ok((await motor()) === true, 'L5 build live: START held → motor on');
  await up();
  ok((await motor()) === true, 'L5 build live: START released → motor still on (sealed in)');
  await hold('#stopBtn');
  ok((await motor()) === false, 'L5 build live: STOP held → motor off');
  await up();
  ok((await motor()) === false, 'L5 build live: STOP released → motor stays off');
  await page.click('#runBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForFunction(() => /5 \/ 5/.test(document.querySelector('#score').textContent));
  ok((await page.textContent('#score')).includes('5 / 5') && await page.locator('#lbDone').isVisible(), 'L5 build: hand-built seal-in passes 5 / 5 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[5]);
  ok(prog.build.passed && prog.complete, 'L5 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '52-lesson5-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-seal').dataset.s === 'fail');
  ok(/seal-in/i.test(await page.textContent('#chk-seal')), 'L5 build broken demo (no seal-in): the “seal-in” check fails with a plain-language hint');
  const gr = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models;
    const st = (p) => T.gradeProgram({ rungs: [p] }, 'seal').results.map((r) => r.id + ':' + r.status).join(',');
    const sealB = (a) => M.mkBranch([[M.mkContact(a, 'START_PB')], [M.mkContact('XIC', 'MOTOR')]]);
    return {
      stopInPath: st(M.mkRung([M.mkBranch([[M.mkContact('XIC', 'STOP_PB'), M.mkContact('XIC', 'START_PB')], [M.mkContact('XIC', 'MOTOR')]])], [M.mkCoil('MOTOR')])),
      xio: st(M.mkRung([M.mkContact('XIO', 'STOP_PB'), sealB('XIC')], [M.mkCoil('MOTOR')])),
      good: st(M.mkRung([M.mkContact('XIC', 'STOP_PB'), sealB('XIC')], [M.mkCoil('MOTOR')])) }; });
  ok(/stop:fail/.test(gr.stopInPath) && /start:fail/.test(gr.xio) && !/fail/.test(gr.good), 'L5 grader: STOP in the START path fails “stop”; XIO on NC STOP fails “start”; the correct rung passes');

  // vertical 540x960 screenshot of the add-STOP slide
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/5/s/add-stop'); await mv.waitForSelector('#deck[data-slide="5"]');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L5 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(4)); await mv.waitForSelector('#deck[data-slide="5"]');
  await mv.locator('#lessonBody .wpb[data-tag="START_PB"]').tap(); await mv.waitForTimeout(150);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '53-lesson5-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 5 progress as a fresh learner would find it
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[5]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[5]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L5 test leaves Lesson 5 progress reset (fresh learner state)');
};
