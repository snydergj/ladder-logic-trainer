// Lesson 3 specific checks: every slide widget reacts (series = AND), idle-churn + iPad touch, quiz feedback, and the build via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/3/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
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
  const START = B + '.wpb[data-tag="START_PB"]';

  const L = await page.evaluate(() => window.LadderLessons.get(3));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,recap,series,both,and-table,guard-door,interlock,order,three,mixed,and-vs-or,two-hand,recap-end',
    'L3 slides build up in order: recap → series → pass both → AND table → guard door → interlock → order → three in a row → XIC+XIO → AND vs OR → two-hand → recap');
  ok(L.slides.filter((s) => s.widget).length === 12, 'L3: 12 of 13 slides have an interactive widget');
  ok(/certified/i.test(L.slides.find((s) => s.id === 'interlock').donts.join(' ')) && /certified/i.test(L.slides.find((s) => s.id === 'two-hand').donts.join(' ')), 'L3 safety honesty: interlock and two-hand slides say real safety needs certified hardware');

  // s1: the finished guarded start
  await go(1);
  ok((await out('MOTOR')) === '0' && (await bit('DOOR_CLOSED')) === '0', 'L3 s1: at rest the door is open and the motor is off');
  await hold(START);
  ok((await out('MOTOR')) === '0', 'L3 s1: START with the door open → motor stays off');
  await up();
  await sw('DOOR_CLOSED');
  await hold(START);
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L3 s1: door closed AND START held → motor runs; challenge done');
  await up();
  ok((await out('MOTOR')) === '0', 'L3 s1: release START → motor stops');
  ok(await page.locator(B + '.wpb.stop').count() === 0, 'L3 s1: START is green (no red button on a non-stop rung)');

  // s2: one-contact recap
  await go(2);
  await hold(START);
  ok((await out('LAMP')) === '1' && (await chal()) === '1', 'L3 s2: recap rung — START lights the lamp');
  await up();

  // s3: two contacts in series
  await go(3);
  ok(await page.locator(B + '.wrungs .cell.contact').count() === 2, 'L3 s3: two contacts drawn on one rung');
  await sw('A_SW');
  ok((await out('LAMP')) === '0' && await page.locator(B + '.wrungs .cell.contact[data-closed="1"]').count() === 1, 'L3 s3: A on only → power passes A, stops at B → lamp off');
  await sw('B_SW');
  ok((await out('LAMP')) === '1' && (await chal()) === '1', 'L3 s3: A and B on → lamp on; challenge done');

  // s4: power must pass both (key switch + test button)
  await go(4);
  await hold(B + '.wpb[data-tag="TEST_PB"]');
  ok((await out('TEST_LAMP')) === '0', 'L3 s4: TEST held, key off → lamp off');
  await up();
  await sw('KEY_SW');
  ok((await out('TEST_LAMP')) === '0' && (await chal()) === '1', 'L3 s4: key on, TEST released → lamp off; challenge done');
  await hold(B + '.wpb[data-tag="TEST_PB"]');
  ok((await out('TEST_LAMP')) === '1', 'L3 s4: key on AND TEST held → lamp on');
  await up();

  // s5: AND truth table — all four rows
  await go(5);
  ok(await page.locator(B + '.sbody table').count() === 1 && /1 \(on\)/.test(await page.textContent(B + '.sbody')), 'L3 s5: AND truth table shown on the slide');
  const rows = [];
  rows.push(await out('LAMP'));
  await sw('B_SW'); rows.push(await out('LAMP'));
  await sw('B_SW'); await sw('A_SW'); rows.push(await out('LAMP'));
  const chal10 = await chal();
  await sw('B_SW'); rows.push(await out('LAMP'));
  ok(rows.join('') === '0001' && chal10 === '1', 'L3 s5: rows 00/01/10/11 → lamp 0/0/0/1 (AND); challenge (1 AND 0) done');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '43-lesson3-slide-and-truth-table.png') });

  // s6: guard door switch device
  await go(6);
  ok((await attr('.wdev[data-tag="DOOR_CLOSED"]', 'data-v')) === '0', 'L3 s6: guard door open → bit 0');
  await sw('DOOR_CLOSED');
  ok((await attr('.wdev[data-tag="DOOR_CLOSED"]', 'data-v')) === '1' && (await chal()) === '1', 'L3 s6: close the door → contacts closed → bit 1; challenge done');

  // s7: interlock
  await go(7);
  await hold(START);
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L3 s7: START with door open → interlock blocks; challenge done');
  await up();
  await sw('DOOR_CLOSED');
  await hold(START);
  ok((await out('MOTOR')) === '1', 'L3 s7: door closed + START → motor runs');
  await sw('DOOR_CLOSED');
  ok((await out('MOTOR')) === '0', 'L3 s7: open the door while running → motor stops at once');
  await up();

  // s8: order does not matter
  await go(8);
  let same = true;
  for (const [d, s] of [[false, false], [true, false], [false, true], [true, true]]) {
    if (d) await sw('DOOR_CLOSED');
    if (s) await hold(START);
    const a = await out('LAMP_A'), b = await out('LAMP_B');
    if (a !== b || a !== (d && s ? '1' : '0')) same = false;
    if (d && s && (await chal()) !== '1') same = false;
    if (s) await up();
    if (d) await sw('DOOR_CLOSED');
  }
  ok(same, 'L3 s8: door-first and START-first rungs agree in all four combinations; challenge done');

  // s9: three permissives in series
  await go(9);
  await sw('DOOR_CLOSED');
  await hold(START);
  ok((await out('MOTOR')) === '0', 'L3 s9: door closed + START but air LOW → motor off');
  await up();
  await sw('AIR_SW');
  ok(/OK/.test(await page.textContent(B + '.wsw[data-tag="AIR_SW"]')), 'L3 s9: air switch reads OK');
  await hold(START);
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L3 s9: all three true → motor runs; challenge done');
  await up();

  // s10: XIC + XIO mixed (flip only FULL_LS)
  await go(10);
  ok(await page.locator(B + '.wrungs .cell.flippable').count() === 1, 'L3 s10: only the FULL_LS contact is flippable');
  await hold(B + '.wpb[data-tag="FILL_PB"]');
  ok((await out('FILL_SOL')) === '0', 'L3 s10: buggy rung (XIC FULL_LS) — FILL with tank not full → valve shut');
  await up();
  await flip(0);
  ok((await instr(1)) === 'XIO', 'L3 s10: tap flips FULL_LS to XIO');
  await hold(B + '.wpb[data-tag="FILL_PB"]');
  ok((await out('FILL_SOL')) === '1' && (await chal()) === '1', 'L3 s10: FILL AND NOT FULL → valve open; challenge done');
  await sw('FULL_LS');
  ok((await out('FILL_SOL')) === '0', 'L3 s10: tank full → XIO blocks → valve closes even with FILL held');
  await up();

  // s11: AND vs OR
  await go(11);
  await sw('A_SW');
  ok((await out('OR_LAMP')) === '1' && (await out('AND_LAMP')) === '0' && (await chal()) === '1', 'L3 s11: one input → OR lamp on, AND lamp off; challenge done');
  await sw('B_SW');
  ok((await out('OR_LAMP')) === '1' && (await out('AND_LAMP')) === '1', 'L3 s11: both inputs → both lamps on');
  ok(await page.locator(B + '.wout.c-red').count() === 0, 'L3 s11: no red lamps (red is for stop / fault only)');

  // s12: two-hand idea
  await go(12);
  await sw('LEFT_PB');
  ok((await out('PRESS_SOL')) === '0', 'L3 s12: one hand only → press does not move');
  await sw('RIGHT_PB');
  ok((await out('PRESS_SOL')) === '1' && (await chal()) === '1', 'L3 s12: both hands → press moves; challenge done');
  await sw('LEFT_PB');
  ok((await out('PRESS_SOL')) === '0', 'L3 s12: let go of one hand → press stops');

  // s13: recap
  await go(13);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L3 s13: recap with abbreviation table; Next = "Take the quiz"');
  ok(await page.locator(B + 'a[href*="raw"], ' + B + 'a[href*="cdn"]').count() === 0, 'L3 s13: see-also links are Pages URLs only');

  // glossary: new Lesson 3 terms
  const g = await page.evaluate(() => ['series', 'and-logic', 'interlock', 'permissive', 'guard-door', 'two-hand-control', 'sol'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(3) && !e.planned); }));
  ok(g.every(Boolean), 'L3 glossary: series, AND logic, interlock, permissive, guard door switch, two-hand control, SOL (all list Lesson 3)');
  ok(await page.evaluate(() => window.LadderGlossary.get('AND').id === 'and-logic' && window.LadderGlossary.get('permissive').id === 'permissive'), 'L3 glossary: “AND” and “permissive” resolve to their own entries');
  await go(5);
  await page.locator(B + '.lead .gl[data-term="and-logic"]').evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="and-logic"]').boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/AND logic/.test(popTxt) && /see Lesson 3/.test(popTxt), 'L3 glossary popover for “AND logic” says “see Lesson 3”');
  await page.keyboard.press('Escape');

  // idle churn guard on every Lesson 3 slide
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/3/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L3 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch: taps on switches, START and the flippable contact
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/3/s/mixed'); await tp.waitForSelector(B + '.wgt-ladder');
  let tapsOK = true;
  for (let i = 0; i < 6; i++) {
    await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
    if ((await tp.locator(B + '.wrungs .cell.contact .instr').nth(1).textContent()) !== (i % 2 === 0 ? 'XIO' : 'XIC')) tapsOK = false;
  }
  ok(tapsOK, 'L3 touch (iPad): 6 taps on the FULL_LS contact flip XIC ⇄ XIO exactly once each');
  await tp.goto(url + '#lesson/3/s/two-hand'); await tp.waitForSelector(B + '.wsw[data-tag="LEFT_PB"]');
  await tp.locator(B + '.wsw[data-tag="LEFT_PB"]').tap(); await tp.waitForTimeout(80);
  await tp.locator(B + '.wsw[data-tag="RIGHT_PB"]').tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="PRESS_SOL"]', 'data-v')) === '1', 'L3 touch (iPad): tap both hand buttons → press moves');
  await tp.goto(url + '#lesson/3/s/interlock'); await tp.waitForSelector(START);
  await tp.locator(B + '.wsw[data-tag="DOOR_CLOSED"]').tap(); await tp.waitForTimeout(80);
  await tp.locator(START).tap(); await tp.waitForTimeout(120);
  ok((await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '0' && !(await tp.getAttribute(START, 'class')).includes('pressed') && (await tp.getAttribute(B + '.wbit[data-bit="DOOR_CLOSED"]', 'data-v')) === '1', 'L3 touch (iPad): door tap closes it; a quick tap on START releases cleanly (not stuck pressed)');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L3 touch (iPad): no horizontal overflow, page not zoomed');
  ok(terr.length === 0, 'L3 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // quiz: instant feedback (already passed by the generic checks)
  await page.goto(url + '#lesson/3/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 3/.test(await page.textContent('#lessonQuiz .qhead')), 'L3 quiz renders inside the lesson with instant feedback');
  const qt = L.quiz.questions.map((q) => q.type);
  ok(qt.filter((t) => t === 'run').length === 3 && qt.includes('symbol') && qt.includes('mcq'), 'L3 quiz mixes run / symbol / mcq questions');

  // build exercise via the UI
  await page.goto(url + '#lesson/3/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '3' && window.LadderTrainer.getScenario() === 'l3-guarded-start'), 'L3 build opens the simulator in lesson mode (scenario l3-guarded-start)');
  ok(await page.locator('#palette .chip').count() === 3 && await page.locator('#ioDyn .io-row').count() === 3, 'L3 palette XIC/XIO/OTE; Live I/O shows START_PB, DOOR_CLOSED and MOTOR');
  ok(/DOOR_CLOSED/.test(await page.textContent('#briefBody')) && /Lesson 3 build/.test(await page.textContent('#briefBody')), 'L3 brief explains the build goal');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(0); });
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .series.logic > .slot').first().click();
  await page.locator('#rungs select.tag').first().selectOption('DOOR_CLOSED');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .series.logic > .slot').last().click();
  await page.locator('#rungs .series.logic select.tag').nth(1).selectOption('START_PB');
  await page.click('.chip[data-tool="OTE"]'); await page.locator('#rungs .outslot').click();
  const coilTag = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coilTag !== 'MOTOR') await page.locator('#rungs select.tag').nth(2).selectOption('MOTOR');
  ok(await page.evaluate(() => { const r = window.LadderTrainer.getProgram().rungs[0]; return r.logic.length === 2 && r.logic.every((c) => c.type === 'XIC') && r.logic.map((c) => c.tag).sort().join() === 'DOOR_CLOSED,START_PB' && r.outputs[0].tag === 'MOTOR'; }), 'L3 build: hand-placed XIC DOOR_CLOSED + XIC START_PB in series → OTE MOTOR');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  const motor = () => page.evaluate(() => window.LadderTrainer.getBits().MOTOR);
  ok((await motor()) === false, 'L3 build live: idle → motor off');
  await hold('#ioDyn .pb[data-tag="START_PB"]');
  ok((await motor()) === false, 'L3 build live: START with the door open → motor off (interlock)');
  await up();
  const door = page.locator('#ioDyn .io-row:has(input[data-tag="DOOR_CLOSED"]) .track');
  await door.click(); await page.waitForTimeout(200);
  await hold('#ioDyn .pb[data-tag="START_PB"]');
  ok((await motor()) === true && await page.locator('#plantDyn .pdev.on').count() === 1, 'L3 build live: door closed + START → motor runs, panel motor on');
  await quiet(page); await page.waitForTimeout(150);
  await up();
  ok((await motor()) === false, 'L3 build live: release START → motor stops');
  await page.click('#runBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  ok((await page.textContent('#score')).includes('4 / 4') && await page.locator('#lbDone').isVisible(), 'L3 build: hand-built rung passes 4/4 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[3]);
  ok(prog.build.passed && prog.complete, 'L3 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '44-lesson3-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-door-open').dataset.s === 'fail');
  ok(/DOOR_CLOSED/.test(await page.textContent('#chk-door-open')) && /series/.test(await page.textContent('#chk-door-open')), 'L3 build broken demo (START only): interlock check fails with a plain-language “add XIC DOOR_CLOSED in series” hint');
  const gr = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models, id = 'l3-guarded-start';
    const st = (p) => T.gradeProgram({ rungs: [p] }, id).results.map((r) => r.id + ':' + r.status).join(',');
    return {
      or: st(M.mkRung([M.mkBranch ? M.mkBranch([[M.mkContact('XIC', 'DOOR_CLOSED')], [M.mkContact('XIC', 'START_PB')]]) : M.mkContact('XIC', 'START_PB')], [M.mkCoil('MOTOR')])),
      xio: st(M.mkRung([M.mkContact('XIO', 'DOOR_CLOSED'), M.mkContact('XIC', 'START_PB')], [M.mkCoil('MOTOR')])),
      rev: st(M.mkRung([M.mkContact('XIC', 'START_PB'), M.mkContact('XIC', 'DOOR_CLOSED')], [M.mkCoil('MOTOR')])),
      none: st(M.mkRung([], [M.mkCoil('MOTOR')])) }; });
  ok(/door-open:fail/.test(gr.or) && /door-open:fail/.test(gr.xio) && !/fail/.test(gr.rev) && /idle:fail/.test(gr.none), 'L3 grader: OR branch and XIO door fail the interlock check; reversed order passes; empty rung fails idle');

  // vertical 540x960 screenshot of the interlock slide
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/3/s/interlock'); await mv.waitForSelector('.slide[data-id="interlock"] .wgt-ladder');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L3 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(6)); await mv.waitForSelector('#deck[data-slide="7"]');
  await mv.locator('#lessonBody .wsw[data-tag="DOOR_CLOSED"]').tap(); await mv.waitForTimeout(150);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '45-lesson3-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 3 progress as a fresh learner would find it
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[3]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[3]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L3 test leaves Lesson 3 progress reset (fresh learner state)');
};
