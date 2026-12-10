// Lesson 4 specific checks: every slide widget reacts (branch = OR, empty path, AND + OR, bypass, XIO in a path),
// idle-churn + iPad touch, quiz feedback, and the build via the UI (branch placed by hand).
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/4/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const attr = (sel, a) => page.getAttribute(sel, a);
  const B = '#lessonBody ';
  const out = (t) => attr(B + '.wout[data-tag="' + t + '"]', 'data-v');
  const sw = async (t) => { await page.click(B + '.wsw[data-tag="' + t + '"]'); await page.waitForTimeout(150); };
  const flip = async (n) => { await page.locator(B + '.wrungs .cell.flippable').nth(n || 0).click(); await page.waitForTimeout(150); };
  const instr = (n) => page.locator(B + '.wrungs .cell.contact .instr').nth(n || 0).textContent();
  const chal = () => attr(B + '.wchal', 'data-done');
  const pb = (t) => B + '.wpb[data-tag="' + t + '"]';

  const L = await page.evaluate(() => window.LadderLessons.get(4));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,recap-and,parallel,branch,or-table,stations,empty-path,and-or,bypass,lamp-test,more-paths,recap-end',
    'L4 slides build up in order: AND recap → second path → branch symbol → OR table → two stations → empty path → AND + OR → bypass bug → XIO in a branch → more paths → recap');
  ok(L.slides.filter((s) => s.widget).length === 11, 'L4: 11 of 12 slides have an interactive widget');
  ok(/certified/i.test(L.slides.find((s) => s.id === 'and-or').donts.join(' ')), 'L4 safety honesty: the AND + OR interlock slide says real guards need certified hardware');

  // s1: the finished two-station call lamp
  await go(1);
  ok((await out('CALL_LAMP')) === '0', 'L4 s1: at rest the call lamp is off');
  await hold(pb('CALL_A_PB'));
  ok((await out('CALL_LAMP')) === '1', 'L4 s1: CALL A lights the lamp');
  await up();
  await hold(pb('CALL_B_PB'));
  ok((await out('CALL_LAMP')) === '1' && (await chal()) === '1', 'L4 s1: CALL B lights the lamp; challenge done');
  await up();
  ok((await out('CALL_LAMP')) === '0', 'L4 s1: release → lamp off');
  ok(await page.locator(B + '.wrungs .branch').count() === 1, 'L4 s1: the rung is drawn with a branch');
  ok(await page.locator(B + '.wpb.stop').count() === 0, 'L4 s1: CALL buttons are not red (red is for stop only)');

  // s2: AND recap
  await go(2);
  await sw('A_SW');
  ok((await out('LAMP')) === '0' && (await chal()) === '1', 'L4 s2: series recap — only A on → lamp off; challenge done');
  await sw('B_SW');
  ok((await out('LAMP')) === '1', 'L4 s2: A and B on → lamp on');

  // s3: second path
  await go(3);
  await sw('A_SW');
  ok((await out('LAMP')) === '1' && (await chal()) === '1', 'L4 s3: A alone lights the lamp through the top path; challenge done');
  ok(await page.locator(B + '.wrungs .cell.contact[data-closed="1"]').count() === 1, 'L4 s3: only the top contact is closed');
  await sw('A_SW'); await sw('B_SW');
  ok((await out('LAMP')) === '1', 'L4 s3: B alone lights the lamp through the bottom path');

  // s4: branch symbol
  await go(4);
  ok(await page.locator(B + '.slide-sym svg').count() === 1 && /BST/.test(await page.textContent(B)), 'L4 s4: BRANCH symbol drawn next to the title; “some brands” note shown');
  await sw('TOP_SW');
  ok((await out('LAMP')) === '1' && (await chal()) === '0', 'L4 s4: top path → lamp on; challenge waits for both paths');
  await sw('BOTTOM_SW');
  ok((await out('LAMP')) === '1' && (await chal()) === '1', 'L4 s4: both paths → lamp simply on; challenge done');

  // s5: OR truth table — all four rows
  await go(5);
  ok(await page.locator(B + '.sbody table').count() === 1 && /0 \(off\)/.test(await page.textContent(B + '.sbody')), 'L4 s5: OR truth table shown on the slide');
  const rows = [];
  rows.push(await out('LAMP'));
  await sw('B_SW'); rows.push(await out('LAMP'));
  const chal01 = await chal();
  await sw('B_SW'); await sw('A_SW'); rows.push(await out('LAMP'));
  await sw('B_SW'); rows.push(await out('LAMP'));
  ok(rows.join('') === '0111' && chal01 === '1', 'L4 s5: rows 00/01/10/11 → lamp 0/1/1/1 (OR); challenge (0 OR 1) done');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '46-lesson4-slide-or-truth-table.png') });

  // s6: two operator stations
  await go(6);
  await hold(pb('CALL_A_PB'));
  ok((await out('CALL_LAMP')) === '1' && (await chal()) === '1', 'L4 s6: station A lights the lamp; challenge done');
  await up();
  await hold(pb('CALL_B_PB'));
  ok((await out('CALL_LAMP')) === '1', 'L4 s6: station B lights the same lamp');
  await up();

  // s7: the empty-path trap (PLC starts in STOP)
  await go(7);
  ok((await attr(B + '.wgt-ladder', 'data-running')) === '0' && (await out('BUG_LAMP')) === '0', 'L4 s7: PLC starts in STOP, both lamps off');
  await page.click(B + '.wsw.wrun .track'); await page.waitForTimeout(200);
  ok((await attr(B + '.wgt-ladder', 'data-running')) === '1' && (await out('BUG_LAMP')) === '1' && (await out('GOOD_LAMP')) === '0' && (await chal()) === '1',
    'L4 s7: RUN with nothing pressed → empty-path lamp ON (bare wire), correct lamp OFF; challenge done');
  await hold(pb('CALL_B_PB'));
  ok((await out('GOOD_LAMP')) === '1', 'L4 s7: CALL B lights the correct lamp');
  await up();
  ok((await out('BUG_LAMP')) === '1' && (await out('GOOD_LAMP')) === '0', 'L4 s7: after release the empty-path lamp is still on, the correct lamp is off');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '47-lesson4-slide-empty-path-trap.png') });

  // s8: AND + OR
  await go(8);
  await hold(pb('START_B_PB'));
  ok((await out('MOTOR')) === '0', 'L4 s8: door open + START B → motor off (interlock before the branch)');
  await up();
  await sw('DOOR_CLOSED');
  await hold(pb('START_A_PB'));
  ok((await out('MOTOR')) === '1', 'L4 s8: door closed + START A → motor runs');
  await up();
  await hold(pb('START_B_PB'));
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L4 s8: door closed + START B → motor runs; challenge done');
  await up();

  // s9: bypass bug
  await go(9);
  await hold(pb('START_A_PB'));
  ok((await out('RIGHT_MTR')) === '0' && (await out('WRONG_MTR')) === '0', 'L4 s9: door open + START A → both motors off');
  await up();
  await hold(pb('START_B_PB'));
  ok((await out('RIGHT_MTR')) === '0' && (await out('WRONG_MTR')) === '1' && (await chal()) === '1', 'L4 s9: door open + START B → wrong rung bypasses the door; challenge done');
  await up();

  // s10: XIO in a branch (lamp test), flip only AIR_SW
  await go(10);
  ok(await page.locator(B + '.wrungs .cell.flippable').count() === 1, 'L4 s10: only the AIR_SW contact is flippable');
  ok((await out('AIR_LOW_LAMP')) === '0', 'L4 s10: buggy rung (XIC AIR_SW) — air LOW but lamp dark');
  await flip(0);
  ok((await instr(0)) === 'XIO' && (await out('AIR_LOW_LAMP')) === '1' && (await chal()) === '1', 'L4 s10: flip to XIO → lamp warns air LOW; challenge done');
  await sw('AIR_SW');
  ok((await out('AIR_LOW_LAMP')) === '0', 'L4 s10: air OK → lamp off');
  await hold(pb('LAMP_TEST_PB'));
  ok((await out('AIR_LOW_LAMP')) === '1', 'L4 s10: LAMP TEST lights the lamp through the other path');
  await up();
  ok(await page.locator(B + '.wout.c-red').count() === 0, 'L4 s10: warning lamp is amber, not red');

  // s11: three paths
  await go(11);
  ok(await page.locator(B + '.wrungs .branch .series.path').count() === 3, 'L4 s11: one branch with three paths');
  await hold(pb('CALL_C_PB'));
  ok((await out('CALL_LAMP')) === '1' && (await chal()) === '1', 'L4 s11: station C lights the lamp; challenge done');
  await up();

  // s12: recap
  await go(12);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L4 s12: recap with abbreviation table; Next = "Take the quiz"');
  ok(await page.locator(B + 'a[href*="raw"], ' + B + 'a[href*="cdn"]').count() === 0, 'L4 s12: see-also links are Pages URLs only');

  // glossary: new Lesson 4 terms
  const g = await page.evaluate(() => ['branch', 'parallel', 'or-logic', 'branch-start-end', 'empty-path', 'operator-station', 'lamp-test', 'nested-branch'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(4) && !e.planned); }));
  ok(g.every(Boolean), 'L4 glossary: branch, parallel, OR logic, branch start/end, empty path, operator station, lamp test, nested branch (all list Lesson 4)');
  ok(await page.evaluate(() => window.LadderGlossary.get('OR').id === 'or-logic' && window.LadderGlossary.get('parallel').id === 'parallel' && window.LadderGlossary.get('AND').id === 'and-logic'), 'L4 glossary: “OR” and “parallel” resolve to their own entries (“AND” unchanged)');
  await go(5);
  await page.locator(B + '.lead .gl[data-term="or-logic"]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="or-logic"]').boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/OR logic/.test(popTxt) && /see Lesson 4/.test(popTxt), 'L4 glossary popover for “OR logic” says “see Lesson 4”');
  await page.keyboard.press('Escape');

  // idle churn guard on every Lesson 4 slide
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/4/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L4 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch: taps on the flippable contact in a branch, the RUN switch, and quick taps on CALL buttons
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/4/s/lamp-test'); await tp.waitForSelector(B + '.wgt-ladder');
  let tapsOK = true;
  for (let i = 0; i < 6; i++) {
    await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
    if ((await tp.locator(B + '.wrungs .cell.contact .instr').nth(0).textContent()) !== (i % 2 === 0 ? 'XIO' : 'XIC')) tapsOK = false;
  }
  ok(tapsOK, 'L4 touch (iPad): 6 taps on the AIR_SW contact inside a branch flip XIC ⇄ XIO exactly once each');
  await tp.goto(url + '#lesson/4/s/empty-path'); await tp.waitForSelector(B + '.wsw.wrun');
  await tp.locator(B + '.wsw.wrun .track').tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wgt-ladder', 'data-running')) === '1' && (await tp.getAttribute(B + '.wout[data-tag="BUG_LAMP"]', 'data-v')) === '1', 'L4 touch (iPad): tap the RUN switch → PLC runs, empty-path lamp on');
  await tp.goto(url + '#lesson/4/s/stations'); await tp.waitForSelector(pb('CALL_A_PB'));
  await tp.locator(pb('CALL_A_PB')).tap(); await tp.waitForTimeout(80);
  await tp.locator(pb('CALL_B_PB')).tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="CALL_LAMP"]', 'data-v')) === '0' && !(await tp.getAttribute(pb('CALL_A_PB'), 'class')).includes('pressed') && !(await tp.getAttribute(pb('CALL_B_PB'), 'class')).includes('pressed'), 'L4 touch (iPad): quick taps on CALL A and CALL B release cleanly (not stuck pressed)');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L4 touch (iPad): no horizontal overflow, page not zoomed');
  ok(terr.length === 0, 'L4 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // quiz: instant feedback (already passed by the generic checks)
  await page.goto(url + '#lesson/4/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 4/.test(await page.textContent('#lessonQuiz .qhead')), 'L4 quiz renders inside the lesson with instant feedback');
  const qt = L.quiz.questions.map((q) => q.type);
  ok(qt.filter((t) => t === 'run').length === 4 && qt.includes('symbol') && qt.includes('mcq'), 'L4 quiz mixes run / symbol / mcq questions');

  // build exercise via the UI: branch placed by hand
  await page.goto(url + '#lesson/4/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '4' && window.LadderTrainer.getScenario() === 'l4-two-stations'), 'L4 build opens the simulator in lesson mode (scenario l4-two-stations)');
  ok(await page.locator('#palette .chip').count() === 4 && await page.locator('#palette .chip[data-tool="BRANCH"]').count() === 1 && await page.locator('#ioDyn .io-row').count() === 3, 'L4 palette XIC/XIO/OTE/BRANCH; Live I/O shows CALL_A_PB, CALL_B_PB and CALL_LAMP');
  ok(/CALL_B_PB/.test(await page.textContent('#briefBody')) && /Lesson 4 build/.test(await page.textContent('#briefBody')), 'L4 brief explains the build goal');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(0); });
  await page.click('.chip[data-tool="BRANCH"]'); await page.locator('#rungs .series.logic > .slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .bpaths .series.path').nth(0).locator('.slot').first().click();
  await page.locator('#rungs .bpaths .series.path').nth(0).locator('select.tag').selectOption('CALL_A_PB');
  // grade once with the bottom path still empty: the empty-path hint must show
  await page.click('.chip[data-tool="OTE"]'); await page.locator('#rungs .outslot').click();
  const coilTag = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coilTag !== 'CALL_LAMP') await page.locator('#rungs .outslot select.tag, #rungs select.tag').last().selectOption('CALL_LAMP');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  await page.waitForFunction(() => document.querySelector('#chk-idle') && document.querySelector('#chk-idle').dataset.s === 'fail');
  ok(/empty/i.test(await page.textContent('#chk-idle')), 'L4 build: a branch with an empty path fails “idle” with the empty-path (bare wire) hint');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .bpaths .series.path').nth(1).locator('.slot').first().click();
  await page.locator('#rungs .bpaths .series.path').nth(1).locator('select.tag').selectOption('CALL_B_PB');
  const built = await page.evaluate(() => { const r = window.LadderTrainer.getProgram().rungs[0];
    const paths = (n) => n.paths ? n.paths.map((p) => p.nodes) : n.branch;
    return r.logic.map((n) => paths(n) ? '[' + paths(n).map((p) => p.map((x) => x.type + ':' + x.tag).join()).join('|') + ']' : n.type + ':' + n.tag).join(' ') + ' -> ' + r.outputs.map((o) => o.tag).join(); });
  ok(built === '[XIC:CALL_A_PB|XIC:CALL_B_PB] -> CALL_LAMP', 'L4 build: hand-placed branch (XIC CALL_A_PB | XIC CALL_B_PB) → OTE CALL_LAMP (' + built + ')');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  const lamp = () => page.evaluate(() => window.LadderTrainer.getBits().CALL_LAMP);
  ok((await lamp()) === false, 'L4 build live: idle → lamp off');
  await hold('#ioDyn .pb[data-tag="CALL_A_PB"]');
  ok((await lamp()) === true, 'L4 build live: CALL A → lamp on');
  await up();
  ok((await lamp()) === false, 'L4 build live: release → lamp off');
  await hold('#ioDyn .pb[data-tag="CALL_B_PB"]');
  ok((await lamp()) === true && await page.locator('#plantDyn .pdev.on').count() === 1, 'L4 build live: CALL B → lamp on, panel lamp lit');
  await up();
  await page.click('#runBtn');
  await page.click('#gradeBtn'); await page.waitForFunction(() => /5 \/ 5/.test(document.querySelector('#score').textContent));
  ok((await page.textContent('#score')).includes('5 / 5') && await page.locator('#lbDone').isVisible(), 'L4 build: hand-built branch passes 5/5 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[4]);
  ok(prog.build.passed && prog.complete, 'L4 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '48-lesson4-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-a-only').dataset.s === 'fail');
  ok(/branch/.test(await page.textContent('#chk-a-only')) && /series/.test(await page.textContent('#chk-a-only')), 'L4 build broken demo (series): “CALL A alone” fails with a plain-language “use a branch, not series” hint');
  const gr = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models, id = 'l4-two-stations';
    const st = (p) => T.gradeProgram({ rungs: [p] }, id).results.map((r) => r.id + ':' + r.status).join(',');
    return {
      ser: st(M.mkRung([M.mkContact('XIC', 'CALL_A_PB'), M.mkContact('XIC', 'CALL_B_PB')], [M.mkCoil('CALL_LAMP')])),
      empty: st(M.mkRung([M.mkBranch([[M.mkContact('XIC', 'CALL_A_PB')], []])], [M.mkCoil('CALL_LAMP')])),
      xio: st(M.mkRung([M.mkBranch([[M.mkContact('XIO', 'CALL_A_PB')], [M.mkContact('XIC', 'CALL_B_PB')]])], [M.mkCoil('CALL_LAMP')])),
      rev: st(M.mkRung([M.mkBranch([[M.mkContact('XIC', 'CALL_B_PB')], [M.mkContact('XIC', 'CALL_A_PB')]])], [M.mkCoil('CALL_LAMP')])) }; });
  ok(/a-only:fail/.test(gr.ser) && /b-only:fail/.test(gr.ser) && /idle:fail/.test(gr.empty) && /idle:fail/.test(gr.xio) && !/fail/.test(gr.rev),
    'L4 grader: series fails A-only/B-only; empty path and XIO fail idle; swapped paths pass');

  // vertical 540x960 screenshot of the two-stations slide
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/4/s/stations'); await mv.waitForSelector('.slide[data-id="stations"] .wgt-ladder');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L4 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(7)); await mv.waitForSelector('#deck[data-slide="8"]');
  await mv.locator('#lessonBody .wsw[data-tag="DOOR_CLOSED"]').tap(); await mv.waitForTimeout(150);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '49-lesson4-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 4 progress as a fresh learner would find it
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[4]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[4]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L4 test leaves Lesson 4 progress reset (fresh learner state)');
};
