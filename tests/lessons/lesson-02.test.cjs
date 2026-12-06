// Lesson 2 specific checks: every slide widget reacts, idle-churn + iPad touch on the new slides, quiz feedback, and the build via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/2/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const attr = (sel, a) => page.getAttribute(sel, a);
  const B = '#lessonBody ';
  const out = (t) => attr(B + '.wout[data-tag="' + t + '"]', 'data-v');
  const bit = (t) => attr(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const sw = async (t) => { await page.click(B + '.wsw[data-tag="' + t + '"]'); await page.waitForTimeout(150); };
  const flip = async (n) => { await page.locator(B + '.wrungs .cell.flippable').nth(n || 0).click(); await page.waitForTimeout(150); };
  const instr = (n) => page.locator(B + '.wrungs .cell.contact .instr').nth(n || 0).textContent();
  const chal = () => attr(B + '.wchal', 'data-done');

  const L = await page.evaluate(() => window.LadderLessons.get(2));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,l1-recap,nc-wiring,bit-at-rest,xio,xio-no,truth-table,not-logic,double-negative,machine-stopped,door-alarm,recap',
    'L2 slides build up in order: recap → NC wiring → bit 1 at rest → XIO → XIO+NO → truth table → NOT → double negative → real uses → recap');
  ok(L.slides.filter((s) => s.widget && s.widget.type === 'stopcmp').length === 1 && ids.indexOf('l1-recap') === 1, 'L2 reuses the Lesson 1 STOP-wiring widget exactly once, as a short recap (no rebuilt fail-safe lesson)');
  ok(/Some brands call this/.test(L.slides.find((s) => s.id === 'xio').note), 'L2 XIO slide carries a “Some brands call this …” note (IEC name)');

  // s1: machine-stopped lamp
  await go(1);
  ok((await out('STOPPED_LAMP')) === '1' && (await chal()) === '0', 'L2 s1: RUN off → XIO passes → red stopped lamp ON at rest');
  ok(await page.locator(B + '.wout.c-red[data-tag="STOPPED_LAMP"]').count() === 1, 'L2 s1: the stopped lamp is red (stop indication)');
  await sw('RUN_SW');
  ok((await out('STOPPED_LAMP')) === '0' && (await chal()) === '1', 'L2 s1: RUN on → bit 1 → XIO blocks → lamp OFF; challenge done');

  // s2: stopcmp recap + link back to Lesson 1
  await go(2);
  ok(await page.locator(B + '.wgt-stopcmp').count() === 1 && await page.locator(B + 'a[href="#lesson/1/s/stop-wiring"]').count() >= 1, 'L2 s2: STOP-wiring recap widget + relative link back to #lesson/1/s/stop-wiring');
  await page.click(B + '.wside[data-kind="nc-xic"] [data-act="cut"]'); await page.click(B + '.wside[data-kind="no-xio"] [data-act="cut"]'); await page.waitForTimeout(150);
  ok((await attr(B + '.wside[data-kind="nc-xic"]', 'data-out')) === '0' && (await attr(B + '.wside[data-kind="no-xio"]', 'data-out')) === '1' && (await chal()) === '1', 'L2 s2: cut both wires → NC+XIC stops, NO+XIO runs; refresher challenge done');

  // s3: io widget with an NC STOP button
  await go(3);
  ok((await attr('.wgt-io', 'data-out')) === '1' && await page.locator('.wgt-io .wled.on').count() === 2 && await page.locator('.wgt-io .wwire.on').count() === 2, 'L2 s3: NC button at rest → current flows: wire + input LED already ON');
  ok(await page.locator(B + '.wgt-io .wpb.stop').count() === 1, 'L2 s3: the STOP button is red (stop-type)');
  await hold('.wgt-io .wpb');
  ok((await attr('.wgt-io', 'data-out')) === '0' && await page.locator('.wgt-io .wled.on').count() === 0, 'L2 s3: press the NC button → contacts open → input LED off');
  await up();
  ok((await attr('.wgt-io', 'data-out')) === '1', 'L2 s3: release → current flows again');

  // s4: NC pushbutton + NC limit switch
  await go(4);
  ok((await attr('.wdev[data-tag="STOP_PB"]', 'data-v')) === '1' && (await attr('.wdev[data-tag="END_LS"]', 'data-v')) === '1', 'L2 s4: both NC devices read bit 1 at rest');
  await hold('.wdev[data-tag="END_LS"] .wpb');
  ok((await attr('.wdev[data-tag="END_LS"]', 'data-v')) === '0' && /OPEN/.test(await page.textContent('.wdev[data-tag="END_LS"] .wstate')), 'L2 s4: limit switch pushed → contacts OPEN → bit 0');
  await up();
  ok((await attr('.wdev[data-tag="END_LS"]', 'data-v')) === '1' && (await chal()) === '1', 'L2 s4: release → bit back to 1; challenge done');
  ok(await page.locator(B + '.wdev[data-tag="END_LS"] .wpb.stop').count() === 0 && await page.locator(B + '.wdev[data-tag="STOP_PB"] .wpb.stop').count() === 1, 'L2 s4: only STOP_PB is red; the limit switch is not');

  // s5: XIO on its own
  await go(5);
  ok((await bit('TEST_SW')) === '0' && await page.locator(B + '.wrungs .cell.contact[data-closed="1"]').count() === 1, 'L2 s5: bit 0 → XIO passes power');
  ok((await instr(0)) === 'XIO', 'L2 s5: contact is drawn as XIO');
  await sw('TEST_SW');
  ok((await bit('TEST_SW')) === '1' && await page.locator(B + '.wrungs .cell.contact[data-closed="1"]').count() === 0 && (await chal()) === '1', 'L2 s5: bit 1 → XIO blocks; challenge done');

  // s6: XIO + NO pushbutton
  await go(6);
  ok((await out('FEED_MTR')) === '1', 'L2 s6: XIO + NO button at rest → feeder runs');
  await hold(B + '.wpb[data-tag="PAUSE_PB"]');
  ok((await out('FEED_MTR')) === '0' && (await chal()) === '1', 'L2 s6: hold PAUSE (bit 1) → feeder stops; challenge done');
  await up();
  ok((await out('FEED_MTR')) === '1', 'L2 s6: release → feeder runs again');

  // s7: truth table — XIC and XIO on the same bit
  await go(7);
  ok(await page.locator(B + '.sbody table').count() === 1 && /passes \(TRUE\)/.test(await page.textContent(B + '.sbody')), 'L2 s7: truth table shown on the slide');
  ok((await out('LAMP_A')) === '0' && (await out('LAMP_B')) === '1', 'L2 s7: bit 0 → XIC lamp A off, XIO lamp B on');
  await sw('TEST_SW');
  ok((await out('LAMP_A')) === '1' && (await out('LAMP_B')) === '0' && (await chal()) === '1', 'L2 s7: bit 1 → they swap (never on together); challenge done');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '39-lesson2-slide-truth-table.png') });

  // s8: NOT logic — fix the empty lamp by flipping
  await go(8);
  await sw('PART_EYE');
  ok((await out('EMPTY_LAMP')) === '1', 'L2 s8: XIC + part present → empty lamp ON (the backwards rung)');
  await sw('PART_EYE');
  await flip(0);
  ok((await instr(0)) === 'XIO' && (await out('EMPTY_LAMP')) === '1' && (await chal()) === '1', 'L2 s8: flip to XIO → lamp on only with NO part; challenge done');
  await sw('PART_EYE');
  ok((await out('EMPTY_LAMP')) === '0', 'L2 s8: XIO + part present → empty lamp OFF');

  // s9: double negative (NC + XIO)
  await go(9);
  ok((await out('STOP_LAMP')) === '1' && (await bit('STOP_PB')) === '1', 'L2 s9: NC + XIC at rest → bit 1 → lamp ON');
  await flip(0);
  ok((await instr(0)) === 'XIO' && (await out('STOP_LAMP')) === '0', 'L2 s9: flip to XIO → lamp OFF at rest');
  await hold(B + '.wpb[data-tag="STOP_PB"]');
  ok((await bit('STOP_PB')) === '0' && (await out('STOP_LAMP')) === '1' && (await chal()) === '1', 'L2 s9: NC + XIO, STOP held → lamp ON only while pressed (double negative); challenge done');
  await quiet(page); await page.waitForTimeout(100);
  await up();

  // s10: machine stopped lamp + conveyor
  await go(10);
  ok((await out('RUN_MTR')) === '0' && (await out('STOPPED_LAMP')) === '1', 'L2 s10: RUN off → conveyor stopped, red lamp ON');
  await sw('RUN_SW');
  ok((await out('RUN_MTR')) === '1' && (await out('STOPPED_LAMP')) === '0' && (await chal()) === '1', 'L2 s10: RUN on → conveyor runs, red lamp OFF; challenge done');

  // s11: door-open alarm (NC switch, fix with XIO)
  await go(11);
  ok((await bit('DOOR_SW')) === '1' && (await out('DOOR_ALARM')) === '1' && /CLOSED/.test(await page.textContent(B + '.wsw[data-tag="DOOR_SW"]')), 'L2 s11: NC door switch closed → bit 1 → XIC sounds the alarm (the bug to fix)');
  await flip(0);
  ok((await instr(0)) === 'XIO' && (await out('DOOR_ALARM')) === '0' && (await chal()) === '1', 'L2 s11: flip to XIO → alarm quiet with the door closed; challenge done');
  await sw('DOOR_SW');
  ok((await bit('DOOR_SW')) === '0' && (await out('DOOR_ALARM')) === '1', 'L2 s11: open the door → bit 0 → XIO passes → alarm sounds');

  // s12: recap
  await go(12);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L2 s12: recap with abbreviation table; Next = "Take the quiz"');

  // glossary: new Lesson 2 terms
  const g = await page.evaluate(() => ['truth-table', 'not-logic', 'examine-on-off', 'double-negative', 'limit-switch', 'alarm'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(2)); }));
  ok(g.every(Boolean), 'L2 glossary: truth table, NOT logic, examine on/off, double negative, limit switch, alarm (all list Lesson 2)');
  ok(await page.evaluate(() => { const x = window.LadderGlossary.get('xio'); return x.lessons.includes(2) && !x.planned; }), 'L2 glossary: XIO is now taught in Lesson 2 (no longer "coming in Lesson 2")');
  await go(7);
  await page.locator(B + '.lead .gl[data-term="truth-table"]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="truth-table"]').boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }   // plain click, no extra scroll (a scroll closes the popover by design)
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/Truth table/.test(popTxt) && /see Lesson 2/.test(popTxt), 'L2 glossary popover for “truth table” says “see Lesson 2”');
  await page.keyboard.press('Escape');

  // idle churn guard on every Lesson 2 slide: steady widgets must not rewrite the DOM while nothing changes
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/2/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L2 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch: tap flip + tap switch + hold on the new slides
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/2/s/door-alarm'); await tp.waitForSelector(B + '.wgt-ladder');
  let tapsOK = true;
  for (let i = 0; i < 6; i++) {
    await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
    if ((await tp.locator(B + '.wrungs .cell.contact .instr').first().textContent()) !== (i % 2 === 0 ? 'XIO' : 'XIC')) tapsOK = false;
  }
  ok(tapsOK, 'L2 touch (iPad): 6 taps on the contact flip XIC ⇄ XIO exactly once each');
  await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
  await tp.locator(B + '.wsw[data-tag="DOOR_SW"]').tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="DOOR_ALARM"]', 'data-v')) === '1' && (await tp.getAttribute(B + '.wbit[data-bit="DOOR_SW"]', 'data-v')) === '0', 'L2 touch (iPad): tap the door switch → door OPEN → XIO alarm sounds');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L2 touch (iPad): no horizontal overflow, page not zoomed');
  await tp.goto(url + '#lesson/2/s/xio-no'); await tp.waitForSelector(B + '.wpb[data-tag="PAUSE_PB"]');
  await tp.locator(B + '.wpb[data-tag="PAUSE_PB"]').tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="FEED_MTR"]', 'data-v')) === '1' && !(await tp.getAttribute(B + '.wpb[data-tag="PAUSE_PB"]', 'class')).includes('pressed'), 'L2 touch (iPad): a quick tap on PAUSE releases cleanly (not stuck pressed)');
  ok(terr.length === 0, 'L2 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // quiz: instant feedback + screenshot (already passed by the generic checks)
  await page.goto(url + '#lesson/2/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 2/.test(await page.textContent('#lessonQuiz .qhead')), 'L2 quiz renders inside the lesson with instant feedback');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '40-lesson2-quiz.png') });

  // build exercise via the UI
  await page.goto(url + '#lesson/2/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '2' && window.LadderTrainer.getScenario() === 'l2-stopped-lamp'), 'L2 build opens the simulator in lesson mode (scenario l2-stopped-lamp)');
  ok(await page.locator('#palette .chip').count() === 3 && await page.locator('#ioDyn .io-row').count() === 2, 'L2 palette XIC/XIO/OTE; Live I/O shows only RUN_SW and STOPPED_LAMP');
  ok(/RUN_SW/.test(await page.textContent('#briefBody')) && /Lesson 2 build/.test(await page.textContent('#briefBody')), 'L2 brief explains the build goal');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(0); });
  await page.click('.chip[data-tool="XIO"]'); await page.locator('#rungs .series.logic > .slot').first().click();
  await page.locator('#rungs select.tag').first().selectOption('RUN_SW');
  await page.click('.chip[data-tool="OTE"]'); await page.locator('#rungs .outslot').click();
  const coilTag = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coilTag !== 'STOPPED_LAMP') await page.locator('#rungs select.tag').nth(1).selectOption('STOPPED_LAMP');
  ok(await page.evaluate(() => { const r = window.LadderTrainer.getProgram().rungs[0]; return r.logic[0].type === 'XIO' && r.logic[0].tag === 'RUN_SW' && r.outputs[0].tag === 'STOPPED_LAMP'; }), 'L2 build: hand-placed XIO RUN_SW → OTE STOPPED_LAMP');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().STOPPED_LAMP)) === true && await page.locator('#plantDyn .pdev.on').count() === 1, 'L2 build live: RUN off → stopped lamp ON, panel lamp glows');
  const runSw = page.locator('#ioDyn .io-row:has(input[data-tag="RUN_SW"]) .track');
  await runSw.click(); await page.waitForTimeout(250);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().STOPPED_LAMP)) === false, 'L2 build live: switch RUN on → lamp OFF');
  await runSw.click(); await page.waitForTimeout(250);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().STOPPED_LAMP)) === true, 'L2 build live: switch RUN off → lamp back ON');
  await page.click('#runBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  ok((await page.textContent('#score')).includes('3 / 3') && await page.locator('#lbDone').isVisible(), 'L2 build: hand-built rung passes 3/3 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[2]);
  ok(prog.build.passed && prog.complete, 'L2 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '41-lesson2-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-idle').dataset.s === 'fail');
  ok(/XIO/.test(await page.textContent('#chk-idle')), 'L2 build broken demo (XIC): idle check fails with a plain-language “flip it to XIO” hint');
  const gr = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models; return {
    none: T.gradeProgram({ rungs: [M.mkRung([], [M.mkCoil('STOPPED_LAMP')])] }, 'l2-stopped-lamp').results.map((r) => r.id + ':' + r.status).join(','),
    nocoil: T.gradeProgram({ rungs: [M.mkRung([M.mkContact('XIO', 'RUN_SW')], [])] }, 'l2-stopped-lamp').results.map((r) => r.id + ':' + r.status).join(',') }; });
  ok(/run:fail/.test(gr.none) && /idle:fail/.test(gr.nocoil), 'L2 grader: no-condition rung fails "run"; missing coil fails "idle"');

  // vertical 540x960 screenshot of a widget slide
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/2/s/double-negative'); await mv.waitForSelector('.slide[data-id="double-negative"] .wgt-ladder');
  ok(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'L2 vertical: no horizontal overflow');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L2 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(8)); await mv.waitForSelector('#deck[data-slide="9"]');
  await mv.locator('#lessonBody .wrungs .cell.flippable').first().tap(); await mv.waitForTimeout(150);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '42-lesson2-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 2 progress as a fresh learner would find it, so the later home checks (Lesson 1 complete, 1 / 20 done) stay meaningful
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[2]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');   // hash-only goto keeps the in-memory store; reload so it re-reads storage
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[2]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L2 test leaves Lesson 2 progress reset (fresh learner state)');
};
