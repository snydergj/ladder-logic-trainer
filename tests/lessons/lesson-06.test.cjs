// Lesson 6 specific checks: every slide widget reacts (STOP recap via the shared stopcmp widget, OL in series, XIO mistake,
// trip / cut wire, reset without restart, auto-restart hazard, hardwired E-stop), idle churn + iPad touch, quiz, and the build via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/6/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); await page.waitForTimeout(120); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const attr = (sel, a) => page.getAttribute(sel, a);
  const B = '#lessonBody ';
  const out = (t) => attr(B + '.wout[data-tag="' + t + '"]', 'data-v');
  const bitv = (t) => attr(B + '.wbit[data-bit="' + t + '"]', 'data-v');
  const chal = () => attr(B + '.wchal', 'data-done');
  const pb = (t) => B + '.wpb[data-tag="' + t + '"]';
  const sw = async (t) => { await page.locator(B + '.wsw[data-tag="' + t + '"]').scrollIntoViewIfNeeded(); await page.click(B + '.wsw[data-tag="' + t + '"] .track'); await page.waitForTimeout(200); };
  const instr = (n) => page.locator(B + '.wrungs .cell.contact .instr').nth(n || 0).textContent();

  const L = await page.evaluate(() => window.LadderLessons.get(6));
  const ids = L.slides.map((s) => s.id);
  ok(ids.join(',') === 'welcome,stop-recap,stop-rung,ol-what,ol-contact,ol-xio,ol-wire,no-restart,auto-restart,estop-hardware,recap-end',
    'L6 slides build up in order: goal → STOP recap → STOP on a rung → what an OL is → OL in series → XIO mistake → trip/cut wire → reset, no restart → auto-restart → hardwired E-stop → recap');
  ok(L.slides.filter((s) => s.widget).length === 10, 'L6: 10 of 11 slides have an interactive widget');
  ok(L.slides.find((s) => s.id === 'stop-recap').widget.type === 'stopcmp' && /#lesson\/1\/s\/stop-wiring/.test(JSON.stringify(L.slides.find((s) => s.id === 'stop-recap'))), 'L6 reuses the Lesson 1 stopcmp widget and links back to #lesson/1/s/stop-wiring (not rebuilt)');
  ok(/certified/i.test(L.slides.find((s) => s.id === 'estop-hardware').donts.concat(L.slides.find((s) => s.id === 'estop-hardware').dos).join(' ')), 'L6 safety honesty: the E-stop slide says real E-stops use certified hardware');
  ok(L.slides.every((s) => !JSON.stringify(s).match(/\b(START|STOP|ESTOP)_(?!PB)/)) && !/'(START|STOP|ESTOP)'/.test(JSON.stringify(L.slides.map((s) => s.widget && s.widget.inputs))), 'L6: standard tags are START_PB / STOP_PB / ESTOP_PB (no bare START/STOP/ESTOP tags)');

  // s1: the finished rung
  await go(1);
  ok((await out('MOTOR')) === '0', 'L6 s1: at rest the motor is off');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L6 s1: START tapped and released → motor sealed in');
  await sw('MOTOR_OL');
  ok((await out('MOTOR')) === '0' && (await bitv('MOTOR_OL')) === '0' && (await chal()) === '1', 'L6 s1: OL flipped to TRIPPED → bit 0, motor off; challenge done');
  await sw('MOTOR_OL');
  ok((await out('MOTOR')) === '0' && (await bitv('MOTOR_OL')) === '1', 'L6 s1: OL reset → bit 1, motor still off (needs a fresh START)');
  ok(await page.locator(B + '.wpb.stop').count() === 1 && await page.locator(B + '.wpb.stop[data-tag="STOP_PB"]').count() === 1, 'L6 s1: only the STOP button is red (OL is a switch, START is green)');

  // s2: shared stopcmp widget
  await go(2);
  ok(await page.locator(B + '.wgt-stopcmp').count() === 1 && await page.locator(B + '.wside').count() >= 2, 'L6 s2: the Lesson 1 STOP-wiring comparison widget is embedded');
  await page.click(B + '.wside[data-kind="nc-xic"] [data-act="cut"]'); await page.waitForTimeout(250);
  ok((await attr(B + '.wside[data-kind="nc-xic"]', 'data-out')) === '0' && (await attr(B + '.wside[data-kind="nc-xic"]', 'data-broken')) === '1', 'L6 s2: cut the wire on the NC + XIC side → motor stops (fail-safe)');
  await page.click(B + '.wside[data-kind="no-xio"] [data-act="cut"]'); await page.waitForTimeout(250);
  ok((await attr(B + '.wside[data-kind="no-xio"]', 'data-out')) === '1' && (await chal()) === '1', 'L6 s2: cut the wire on the NO + XIO side → motor keeps running; challenge done');
  ok(await page.locator(B + 'a[href="#lesson/1/s/stop-wiring"]').count() === 1, 'L6 s2: link back to Lesson 1 STOP wiring slide');

  // s3: STOP on the seal-in rung
  await go(3);
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L6 s3: START → sealed in');
  await hold(pb('STOP_PB'));
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L6 s3: STOP held → motor off; challenge done');
  await up();

  // s4: OL device
  await go(4);
  ok((await attr(B + '.wdev[data-tag="MOTOR_OL"]', 'data-v')) === '1', 'L6 s4: a healthy NC overload contact reads bit 1');
  await sw('MOTOR_OL');
  ok((await attr(B + '.wdev[data-tag="MOTOR_OL"]', 'data-v')) === '0' && (await chal()) === '1', 'L6 s4: tripped → contacts open → bit 0; challenge done');

  // s5: OL in series
  await go(5);
  await sw('MOTOR_OL');
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L6 s5: OL tripped + START held → motor stays off; challenge done');
  await up(); await sw('MOTOR_OL');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L6 s5: OL healthy → START runs the motor');
  await sw('MOTOR_OL');
  ok((await out('MOTOR')) === '0', 'L6 s5: trip while running → motor drops out');

  // s6: XIO mistake
  await go(6);
  ok(await page.locator(B + '.wrungs .cell.flippable').count() === 1, 'L6 s6: only the MOTOR_OL contact is flippable');
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '0' && (await instr(1)) === 'XIO', 'L6 s6: buggy rung (XIO MOTOR_OL) — START does nothing');
  await up();
  await page.locator(B + '.wrungs .cell.flippable').first().click(); await page.waitForTimeout(150);
  ok((await instr(1)) === 'XIC', 'L6 s6: tapping the contact flips it to XIC');
  await hold(pb('START_PB'));
  ok((await out('MOTOR')) === '1' && (await chal()) === '1', 'L6 s6: with XIC, START runs the motor; challenge done');
  await up();

  // s7: trip or cut wire (io widget)
  await go(7);
  ok(await page.locator(B + '.wgt-io').count() === 1 && (await attr(B + '.wgt-io', 'data-out')) === '1', 'L6 s7: big-picture widget, healthy OL → motor on');
  await sw('MOTOR_OL');
  ok((await attr(B + '.wgt-io', 'data-out')) === '0', 'L6 s7: trip (= broken wire) → input LED off, motor stops');

  // s8: reset does not restart
  await go(8);
  ok((await out('MOTOR')) === '1' && (await chal()) === '0', 'L6 s8: starts with the motor already running');
  await sw('MOTOR_OL');
  ok((await out('MOTOR')) === '0', 'L6 s8: trip → motor off');
  await sw('MOTOR_OL');
  ok((await out('MOTOR')) === '0' && (await chal()) === '1', 'L6 s8: reset → motor STAYS off; challenge done');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR')) === '1', 'L6 s8: a fresh START runs it again');

  // s9: auto-restart hazard
  await go(9);
  await sw('RUN_SW'); await hold(pb('START_PB')); await up();
  ok((await out('SAFE_MTR')) === '1' && (await out('RISKY_MTR')) === '1', 'L6 s9: RUN on + START → both motors run');
  await sw('MOTOR_OL');
  ok((await out('SAFE_MTR')) === '0' && (await out('RISKY_MTR')) === '0', 'L6 s9: OL trip → both stop');
  await sw('MOTOR_OL');
  ok((await out('SAFE_MTR')) === '0' && (await out('RISKY_MTR')) === '1' && (await chal()) === '1', 'L6 s9: reset → motor 2 (RUN switch) restarts by itself, motor 1 (seal-in) stays off; challenge done');

  // s10: hardwired E-stop
  await go(10);
  ok(await page.locator(B + '.wpb.stop').count() === 1 && await page.locator(B + '.wpb.stop[data-tag="ESTOP_PB"]').count() === 1, 'L6 s10: only the E-STOP button is red');
  await hold(pb('START_PB')); await up();
  ok((await out('MOTOR_1')) === '1' && (await out('MOTOR_2')) === '1', 'L6 s10: START → both motors run');
  await hold(pb('ESTOP_PB'));
  ok((await out('MOTOR_1')) === '1' && (await out('MOTOR_2')) === '0' && (await chal()) === '1', 'L6 s10: E-STOP → the hardwired path stops motor 2, the program-only motor 1 does not; challenge done');
  await up();
  ok(await page.locator(B + '.fieldnote, ' + B + '[class*="field"]').count() >= 1, 'L6 s10: field note about safety relays is shown');

  // s11: recap
  await go(11);
  ok(/Take the quiz/.test(await page.textContent('#slideNext')) && await page.locator(B + '.abbr-table').count() === 1, 'L6 s11: recap with abbreviation table; Next = "Take the quiz"');
  ok(await page.locator(B + 'a[href*="raw"], ' + B + 'a[href*="cdn"], ' + B + 'a[href*="githack"]').count() === 0, 'L6 s11: see-also links are Pages URLs only');

  // glossary
  const g = await page.evaluate(() => ['ol', 'trip', 'ol-reset', 'auto-restart', 'hardwired', 'fail-safe', 'wire-break', 'e-stop', 'safety-relay'].map((k) => { const e = window.LadderGlossary.get(k); return !!(e && e.def && e.lessons.includes(6)); }));
  ok(g.every(Boolean), 'L6 glossary: OL, trip, OL reset, auto-restart, hardwired, fail-safe, wire-break, E-stop, safety relay (all list Lesson 6)');
  ok(await page.evaluate(() => window.LadderGlossary.get('overload relay').id === 'ol' && window.LadderGlossary.get('tripped').id === 'trip' && window.LadderGlossary.get('automatic restart').id === 'auto-restart'), 'L6 glossary: “overload relay”, “tripped”, “automatic restart” resolve to their entries');
  await go(4);
  await page.locator(B + '.lead .gl[data-term="ol"]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400);
  { const bb = await page.locator(B + '.lead .gl[data-term="ol"]').first().boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const popTxt = await page.waitForSelector('#glossPop').then((el) => el.textContent());
  ok(/Overload/i.test(popTxt) && /see Lesson 6/.test(popTxt), 'L6 glossary popover for “OL” says “see Lesson 6”');
  await page.keyboard.press('Escape');

  // idle churn guard on every slide
  const bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.goto(url + '#lesson/6/s/' + ids[i]); await page.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 800); }));
    if (n > 0) bad.push(ids[i] + ':' + n);
  }
  ok(bad.length === 0, 'L6 touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + ids.length + ' checked') + ')');

  // iPad touch
  const browser = page.context().browser();
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const tctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const tp = await tctx.newPage();
  const terr = []; tp.on('pageerror', (e) => terr.push(e.message)); tp.on('console', (m) => { if (m.type() === 'error') terr.push(m.text()); });
  await tp.goto(url + '#lesson/6/s/ol-xio'); await tp.waitForSelector(B + '.wgt-ladder');
  let tapsOK = true;
  for (let i = 0; i < 6; i++) {
    await tp.locator(B + '.wrungs .cell.flippable').first().tap(); await tp.waitForTimeout(60);
    if ((await tp.locator(B + '.wrungs .cell.contact .instr').nth(1).textContent()) !== (i % 2 === 0 ? 'XIC' : 'XIO')) tapsOK = false;
  }
  ok(tapsOK, 'L6 touch (iPad): 6 taps on the MOTOR_OL contact flip XIO ⇄ XIC exactly once each');
  await tp.goto(url + '#lesson/6/s/ol-contact'); await tp.waitForSelector(B + '.wsw[data-tag="MOTOR_OL"]');
  await tp.locator(pb('START_PB')).tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '1' && !(await tp.getAttribute(pb('START_PB'), 'class')).includes('pressed'), 'L6 touch (iPad): a quick tap on START seals the motor in and releases cleanly');
  await tp.locator(B + '.wsw[data-tag="MOTOR_OL"] .track').tap(); await tp.waitForTimeout(150);
  ok((await tp.getAttribute(B + '.wout[data-tag="MOTOR"]', 'data-v')) === '0' && (await tp.getAttribute(B + '.wbit[data-bit="MOTOR_OL"]', 'data-v')) === '0', 'L6 touch (iPad): one tap on the OL switch trips it and drops the motor');
  await tp.goto(url + '#lesson/6/s/stop-recap'); await tp.waitForSelector(B + '.wgt-stopcmp');
  await tp.locator(B + '.wside[data-kind="nc-xic"] [data-act="cut"]').tap(); await tp.waitForTimeout(250);
  ok((await tp.getAttribute(B + '.wside[data-kind="nc-xic"]', 'data-broken')) === '1', 'L6 touch (iPad): tap “Cut the wire” on the recap widget');
  ok(await tp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await tp.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'L6 touch (iPad): no horizontal overflow, page not zoomed');
  ok(terr.length === 0, 'L6 touch (iPad): no console errors' + (terr.length ? ': ' + terr.join(' | ') : ''));
  await tctx.close();

  // screenshots
  await go(5);
  await hold(pb('START_PB')); await up(); await sw('MOTOR_OL');
  await page.locator(B + '.slide-widget').scrollIntoViewIfNeeded();
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '54-lesson6-slide-ol-tripped.png') });
  await go(10);
  await hold(pb('START_PB')); await up(); await hold(pb('ESTOP_PB'));
  await page.locator(B + '.slide-widget').scrollIntoViewIfNeeded();
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '55-lesson6-slide-hardwired-estop.png') });
  await up();

  // quiz
  await page.goto(url + '#lesson/6/quiz'); await page.waitForSelector('#lessonQuiz .qcard');
  const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
  await page.click('#lessonQuiz .qopt[data-i="' + ci + '"]');
  ok(await page.locator('#lessonQuiz .qfb.good').count() === 1 && /Quiz · Lesson 6/.test(await page.textContent('#lessonQuiz .qhead')), 'L6 quiz renders inside the lesson with instant feedback');
  const qt = L.quiz.questions.map((q) => q.type);
  ok(qt.length === 8 && qt.filter((t) => t === 'run').length === 3 && qt.includes('symbol') && qt.filter((t) => t === 'mcq').length === 4, 'L6 quiz: 8 questions mixing run / symbol / mcq');

  // build via the UI: XIC STOP_PB, XIC MOTOR_OL, [XIC START_PB | XIC MOTOR] → OTE MOTOR
  await page.goto(url + '#lesson/6/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '6' && window.LadderTrainer.getScenario() === 'l6-safe-motor'), 'L6 build opens the simulator in lesson mode (scenario l6-safe-motor)');
  ok(/Lesson 6/.test(await page.textContent('#briefBody')) && /overload/i.test(await page.textContent('#briefBody')), 'L6 brief explains the overload build');
  await page.evaluate(() => { window.LadderTrainer.tips.setChance(0); });
  const place = async (tool, slot) => { await page.click('.chip[data-tool="' + tool + '"]'); await slot.click(); };
  await place('XIC', page.locator('#rungs .series.logic > .slot').first());
  await place('XIC', page.locator('#rungs .series.logic > .slot').nth(1));
  await place('BRANCH', page.locator('#rungs .series.logic > .slot').nth(2));
  await place('XIC', page.locator('#rungs .bpaths .series.path').nth(0).locator('.slot').first());
  await place('XIC', page.locator('#rungs .bpaths .series.path').nth(1).locator('.slot').first());
  await place('OTE', page.locator('#rungs .outslot'));
  const sels = page.locator('#rungs select.tag');
  await sels.nth(0).selectOption('STOP_PB'); await sels.nth(1).selectOption('MOTOR_OL'); await sels.nth(2).selectOption('START_PB'); await sels.nth(3).selectOption('MOTOR');
  const coil = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coil !== 'MOTOR') await sels.nth(4).selectOption('MOTOR');
  const built = await page.evaluate(() => { const r = window.LadderTrainer.getProgram().rungs[0];
    const paths = (n) => n.paths ? n.paths.map((p) => p.nodes) : n.branch;
    return r.logic.map((n) => paths(n) ? '[' + paths(n).map((p) => p.map((x) => x.type + ':' + x.tag).join()).join('|') + ']' : n.type + ':' + n.tag).join(' ') + ' -> ' + r.outputs.map((o) => o.tag).join(); });
  ok(built === 'XIC:STOP_PB XIC:MOTOR_OL [XIC:START_PB|XIC:MOTOR] -> MOTOR', 'L6 build: hand-placed rung XIC STOP_PB, XIC MOTOR_OL, [XIC START_PB | XIC MOTOR] → OTE MOTOR (' + built + ')');
  await page.click('#runBtn'); await page.waitForTimeout(250);
  const motor = () => page.evaluate(() => window.LadderTrainer.getBits().MOTOR);
  const olTog = async () => { await page.click('#ioDyn .io-row:has(input[data-tag="MOTOR_OL"]) .track'); await page.waitForTimeout(250); };
  ok((await motor()) === false, 'L6 build live: idle → motor off');
  await hold('#ioDyn .pb[data-tag="START_PB"]'); await up();
  ok((await motor()) === true, 'L6 build live: START tapped → motor sealed in');
  await olTog();
  ok((await motor()) === false, 'L6 build live: OL tripped → motor off');
  await olTog();
  ok((await motor()) === false, 'L6 build live: OL reset → motor stays off');
  await hold('#ioDyn .pb[data-tag="START_PB"]'); await up();
  ok((await motor()) === true, 'L6 build live: a fresh START runs it again');
  await hold('#ioDyn .pb[data-tag="STOP_PB"]'); await up();
  ok((await motor()) === false, 'L6 build live: STOP → motor off');
  await page.click('#runBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForFunction(() => /8 \/ 8/.test(document.querySelector('#score').textContent));
  ok((await page.textContent('#score')).includes('8 / 8') && await page.locator('#lbDone').isVisible(), 'L6 build: hand-built rung passes 8 / 8 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[6]);
  ok(prog.build.passed && prog.complete, 'L6 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '56-lesson6-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-trip').dataset.s === 'fail');
  ok(/overload|OL/i.test(await page.textContent('#chk-trip')), 'L6 build broken demo (no OL contact): the “trip” check fails with a plain-language hint');
  const gr = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models;
    const st = (p) => T.gradeProgram({ rungs: [p] }, 'l6-safe-motor').results.map((r) => r.id + ':' + r.status).join(',');
    const sealB = () => M.mkBranch([[M.mkContact('XIC', 'START_PB')], [M.mkContact('XIC', 'MOTOR')]]);
    return {
      olInPath: st(M.mkRung([M.mkContact('XIC', 'STOP_PB'), M.mkBranch([[M.mkContact('XIC', 'MOTOR_OL'), M.mkContact('XIC', 'START_PB')], [M.mkContact('XIC', 'MOTOR')]])], [M.mkCoil('MOTOR')])),
      xioOl: st(M.mkRung([M.mkContact('XIC', 'STOP_PB'), M.mkContact('XIO', 'MOTOR_OL'), sealB()], [M.mkCoil('MOTOR')])),
      good: st(M.mkRung([M.mkContact('XIC', 'STOP_PB'), M.mkContact('XIC', 'MOTOR_OL'), sealB()], [M.mkCoil('MOTOR')])) }; });
  ok(/trip:fail/.test(gr.olInPath) && /start:fail/.test(gr.xioOl) && !/fail/.test(gr.good), 'L6 grader: OL only in the START path fails “trip”; XIO on the OL fails “start”; the correct rung passes');

  // vertical 540x960
  const mv = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
  await mv.goto(url + '#lesson/6/s/no-restart'); await mv.waitForSelector('#deck[data-slide="8"]');
  let ovf = false;
  for (let k = 1; k <= ids.length; k++) { await mv.evaluate((k) => window.LadderLessons.show(k - 1), k); await mv.waitForTimeout(60); if (!(await mv.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))) ovf = k; }
  ok(!ovf, 'L6 vertical: no slide overflows horizontally' + (ovf ? ' (slide ' + ovf + ')' : ''));
  await mv.evaluate(() => window.LadderLessons.show(7)); await mv.waitForSelector('#deck[data-slide="8"]');
  await mv.locator('#lessonBody .wsw[data-tag="MOTOR_OL"] .track').tap(); await mv.waitForTimeout(150);
  await mv.locator('#lessonBody .slide-widget').scrollIntoViewIfNeeded();
  await quiet(mv); await mv.waitForTimeout(200);
  await mv.screenshot({ path: path.join(shots, '57-lesson6-vertical-540x960.png') });
  await mv.close();

  // leave Lesson 6 progress as a fresh learner would find it
  await page.goto(url + '#home');
  await page.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); delete p.lessons[6]; localStorage.setItem(k, JSON.stringify(p)); });
  await page.reload(); await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  ok(await page.evaluate(() => { const p = window.LadderLessons.progress().lessons[6]; return !p || (!p.complete && !p.quiz.passed && !p.build.passed); }), 'L6 test leaves Lesson 6 progress reset (fresh learner state)');
};
