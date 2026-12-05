// Lesson 1 specific checks: interactive widgets on the slides, glossary popover, and the build exercise via the UI.
// ctx = { page, ok, url, shots, path, quiet }
module.exports = async function (ctx) {
  const { page, ok, url, shots, path, quiet } = ctx;
  const go = async (k) => { await page.goto(url + '#lesson/1/s/' + k); await page.waitForSelector('#deck[data-slide="' + k + '"]'); };
  const hold = async (sel, ms) => { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms || 250); };
  const up = async () => { await page.mouse.up(); await page.waitForTimeout(200); };
  const attr = (sel, a) => page.getAttribute(sel, a);

  // slide 1: live rung
  await go(1);
  ok((await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0' && (await attr('.wchal', 'data-done')) === '0', 'L1 s1: lamp off at rest, challenge open');
  await hold('.wpb[data-tag="START_PB"]');
  ok((await attr('.wout[data-tag="LAMP"]', 'data-v')) === '1' && await page.locator('#lessonBody .wrungs .cell.coil[data-out="1"]').count() === 1 && await page.locator('#lessonBody .wrungs .cell.contact[data-closed="1"]').count() === 1,
    'L1 s1: holding START → contact closes, coil energizes, lamp lights (real scan engine)');
  await up();
  ok((await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0' && (await attr('.wchal', 'data-done')) === '1', 'L1 s1: release → lamp off; challenge marked done');

  // slide 2: io big picture
  await go(2);
  await hold('.wgt-io .wpb');
  ok((await attr('.wgt-io', 'data-out')) === '1' && await page.locator('.wgt-io .wwire.on').count() === 2 && await page.locator('.wgt-io .wled.on').count() === 2, 'L1 s2 (io widget): START lights input card, output card, wires and lamp');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '18-lesson1-slide-plc-io.png') });
  await up();
  ok((await attr('.wgt-io', 'data-out')) === '0', 'L1 s2: release → all off');

  // slide 3: devices (momentary vs maintained)
  await go(3);
  await hold('.wdev[data-tag="START_PB"] .wpb');
  ok((await attr('.wdev[data-tag="START_PB"]', 'data-v')) === '1' && /CLOSED/.test(await page.textContent('.wdev[data-tag="START_PB"] .wstate')), 'L1 s3: pressing a NO pushbutton closes its contacts → bit 1');
  await up();
  ok((await attr('.wdev[data-tag="START_PB"]', 'data-v')) === '0', 'L1 s3: momentary button springs back → bit 0');
  await page.click('.wdev[data-tag="AUTO_SW"] .wsw .track');
  await page.waitForTimeout(150);
  ok((await attr('.wdev[data-tag="AUTO_SW"]', 'data-v')) === '1', 'L1 s3: maintained switch stays ON → bit 1');

  // slide 4: outputs
  await go(4);
  await page.click('.wdev[data-tag="LAMP"] .wsw .track'); await page.click('.wdev[data-tag="MOTOR"] .wsw .track');
  ok(await page.locator('.wdev .wout.on').count() === 2, 'L1 s4: flipping output bits lights the lamp and spins the motor');

  // slide 5: scan in slow motion
  await go(5);
  ok((await attr('.wgt-scan', 'data-phase')) === 'read', 'L1 s5: scan widget starts at READ');
  await page.click('.wgt-scan [data-act="pause"]');
  const stepScan = () => page.evaluate(() => { document.querySelector('.wgt-scan [data-act="step"]').click(); const w = document.querySelector('.wgt-scan'); return w.dataset.phase + ':' + w.dataset.out; });
  for (let i = 0; i < 3 && (await attr('.wgt-scan', 'data-phase')) !== 'read'; i++) await stepScan();
  await page.focus('.wgt-scan .wpb'); await page.keyboard.down('Space');      // hold START (keyboard hold, so clicks elsewhere don't release it)
  const phases = []; for (let i = 0; i < 5; i++) phases.push(await stepScan());
  ok(phases.join(',') === 'solve:0,write:0,read:0,solve:0,write:1', 'L1 s5: a press after READ waits for the next scan: READ picks it up, the real lamp only changes at WRITE (' + phases.join(',') + ')');
  ok(/START_PB = 1/.test(await page.textContent('.wgt-scan .wscan-mem')), 'L1 s5: input memory captured START_PB = 1 at READ');
  await page.keyboard.up('Space');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '19-lesson1-slide-scan.png') });

  // slide 6: rails + run switch
  await go(6);
  ok((await attr('.wgt-ladder', 'data-running')) === '0' && (await attr('.wrungs .rail.l', 'data-p')) === '0', 'L1 s6: PLC in STOP → rails dark');
  await page.click('.wrun .track');
  await page.waitForTimeout(150);
  ok((await attr('.wgt-ladder', 'data-running')) === '1' && (await attr('.wrungs .rail.l', 'data-p')) === '1' && (await attr('.wchal', 'data-done')) === '1', 'L1 s6: RUN → left rail powered, challenge done');

  // slide 9: OTE follows the rung
  await go(9);
  await page.click('.wgt-ladder .wsw .track'); await page.waitForTimeout(150);
  const on9 = await attr('.wout[data-tag="LAMP"]', 'data-v');
  await page.click('.wgt-ladder .wsw .track'); await page.waitForTimeout(150);
  ok(on9 === '1' && (await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0', 'L1 s9: rung TRUE → OTE on; rung FALSE → OTE off (no memory)');

  // slide 10: first rung — screenshot with the lamp lit
  await go(10);
  await hold('.wpb[data-tag="START_PB"]');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '20-lesson1-slide-first-rung-interactive.png') });
  await up();

  // slide 11: NO vs NC
  await go(11);
  ok((await attr('.wdev[data-tag="START_PB"]', 'data-v')) === '0' && (await attr('.wdev[data-tag="STOP_PB"]', 'data-v')) === '1', 'L1 s11: at rest NO bit = 0, NC bit = 1');
  await hold('.wdev[data-tag="STOP_PB"] .wpb');
  ok((await attr('.wdev[data-tag="STOP_PB"]', 'data-v')) === '0', 'L1 s11: pressing the NC button opens it → bit 0');
  await up();

  // slide 12: flip XIC <-> XIO
  await go(12);
  ok((await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0', 'L1 s12: XIC, nothing pressed → lamp off');
  await page.click('#lessonBody .wrungs .cell.flippable'); await page.waitForTimeout(150);
  ok((await page.textContent('.wrungs .cell.contact .instr')) === 'XIO' && (await attr('.wout[data-tag="LAMP"]', 'data-v')) === '1', 'L1 s12: tap the contact → flips to XIO; lamp turns ON with nothing pressed');
  await hold('.wpb[data-tag="START_PB"]');
  ok((await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0' && (await attr('.wchal', 'data-done')) === '1', 'L1 s12: XIO + START held → lamp OFF; challenge done');
  await quiet(page); await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(shots, '21-lesson1-slide-flip-xio.png') });
  await up();
  await page.click('#lessonBody .wrungs .cell.flippable'); await page.waitForTimeout(100);
  ok((await page.textContent('.wrungs .cell.contact .instr')) === 'XIC', 'L1 s12: tap again → back to XIC');

  // slide 12 (continued): the normally closed guard switch on rung 2
  await go(12);
  ok(await page.locator('#lessonBody .wrungs .rung').count() === 2 || await page.locator('#lessonBody .wrungs .cell.coil').count() === 2, 'L1 s12: the example now has two rungs (NO START button + NC guard switch)');
  ok((await attr('.wsw[data-tag="GUARD_SW"]', 'data-tag')) === 'GUARD_SW' && /NC/.test(await page.textContent('.wctl:has(.wsw[data-tag="GUARD_SW"]) .wcap')), 'L1 s12: the guard switch is labelled as an NC switch');
  ok((await attr('.wout[data-tag="READY_LAMP"]', 'data-v')) === '1' && (await attr('.wbit[data-bit="GUARD_SW"]', 'data-v')) === '1' && (await attr('.wout[data-tag="LAMP"]', 'data-v')) === '0', 'L1 s12: NC switch at rest → bit 1 → XIC passes → ready lamp ON (START lamp off)');
  ok(/CLOSED/.test(await page.textContent('.wsw[data-tag="GUARD_SW"]')), 'L1 s12: the switch reads CLOSED at rest');
  await page.click('.wsw[data-tag="GUARD_SW"]'); await page.waitForTimeout(150);
  ok((await attr('.wbit[data-bit="GUARD_SW"]', 'data-v')) === '0' && (await attr('.wout[data-tag="READY_LAMP"]', 'data-v')) === '0' && /OPEN/.test(await page.textContent('.wsw[data-tag="GUARD_SW"]')), 'L1 s12: open the guard → NC contacts open → bit 0 → ready lamp OFF');
  await page.click('#lessonBody .wrungs .cell.flippable >> nth=1'); await page.waitForTimeout(150);
  ok((await page.locator('.wrungs .cell.contact .instr').nth(1).textContent()) === 'XIO' && (await attr('.wout[data-tag="READY_LAMP"]', 'data-v')) === '1', 'L1 s12: flip rung 2 to XIO → with the guard open the ready lamp is ON (opposite of XIC)');
  await page.click('.wsw[data-tag="GUARD_SW"]'); await page.waitForTimeout(150);
  ok((await attr('.wout[data-tag="READY_LAMP"]', 'data-v')) === '0', 'L1 s12: XIO + guard closed → ready lamp OFF');
  await page.click('#lessonBody .wrungs .cell.flippable >> nth=1'); await page.waitForTimeout(100);
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '34-lesson1-slide12-nc-guard-switch.png') });

  // slide 4 (Outputs): the Field note callout
  await go(4);
  ok(await page.locator('#lessonBody .fieldnote').count() === 1, 'L1 s4: Field note callout is on the Outputs slide');
  await quiet(page); await page.evaluate(() => { const n = document.querySelector('.stepbar'); const d = document.querySelector('.deck-nav'); [n, d].forEach((e) => e && (e.style.visibility = 'hidden')); });   // sticky bars would cover the element in the capture
  await page.waitForTimeout(150);
  await page.locator('#lessonBody .slide').screenshot({ path: path.join(shots, '35-lesson1-field-note-protecting-io.png') });
  await page.evaluate(() => { [document.querySelector('.stepbar'), document.querySelector('.deck-nav')].forEach((e) => e && (e.style.visibility = '')); });
  await go(4);

  // slide 13: STOP wiring comparison (NC+XIC vs NO+XIO, cut the wire, mismatch)
  await go(13);
  const left = '#lessonBody .wside[data-kind="nc-xic"]', right = '#lessonBody .wside[data-kind="no-xio"]';
  ok(await page.locator('#lessonBody .wgt-stopcmp').count() === 1 && (await attr('#lessonBody .wgt-stopcmp', 'data-mismatch')) === '0', 'L1 s13: side-by-side STOP comparison widget is on the slide');
  ok((await attr(left, 'data-bit')) === '1' && (await attr(left, 'data-out')) === '1', 'L1 s13: NC+XIC at rest → bit 1, motor ON');
  ok((await attr(right, 'data-bit')) === '0' && (await attr(right, 'data-out')) === '1', 'L1 s13: NO+XIO at rest → bit 0, motor ON (same behaviour)');
  await hold(left + ' .wpb');
  ok((await attr(left, 'data-bit')) === '0' && (await attr(left, 'data-out')) === '0' && (await attr(right, 'data-out')) === '1', 'L1 s13: press left STOP → that motor drops; the other side still runs');
  await up();
  ok((await attr(left, 'data-out')) === '1', 'L1 s13: release left STOP → motor back ON');
  await hold(right + ' .wpb');
  ok((await attr(right, 'data-bit')) === '1' && (await attr(right, 'data-out')) === '0' && (await attr(left, 'data-out')) === '1', 'L1 s13: press right STOP → that motor drops; the left side still runs');
  await up();
  await page.click(left + ' [data-act="cut"]'); await page.waitForTimeout(100);
  ok((await attr(left, 'data-broken')) === '1' && (await attr(left, 'data-bit')) === '0' && (await attr(left, 'data-out')) === '0', 'L1 s13: cut the NC+XIC wire → bit 0, motor stops (fail-safe)');
  await hold(left + ' .wpb');
  ok((await attr(left, 'data-out')) === '0', 'L1 s13: after the NC wire is cut, pressing STOP cannot start the motor');
  await up();
  await page.click(right + ' [data-act="cut"]'); await page.waitForTimeout(100);
  ok((await attr(right, 'data-broken')) === '1' && (await attr(right, 'data-bit')) === '0' && (await attr(right, 'data-out')) === '1' && (await attr(right, 'data-hazard')) === '1', 'L1 s13: cut the NO+XIO wire → motor keeps running (dangerous)');
  await hold(right + ' .wpb');
  ok((await attr(right, 'data-out')) === '1', 'L1 s13: after the NO wire is cut, pressing STOP does nothing — motor stays on');
  await up();
  ok((await attr('#lessonBody .wchal', 'data-done')) === '1', 'L1 s13: cutting both wires completes the challenge');
  await quiet(page); await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(shots, '30-lesson1-slide-stop-wiring.png') });
  await page.click('#lessonBody .wgt-stopcmp [data-act="mismatch"]'); await page.waitForTimeout(100);
  const mis = '#lessonBody .wside[data-kind="mismatch"]';
  ok((await attr('.wgt-stopcmp', 'data-mismatch')) === '1' && (await attr(mis, 'data-bit')) === '1' && (await attr(mis, 'data-out')) === '0', 'L1 s13: mismatch (NC+XIO) at rest → bit 1, motor can never start');
  await hold(mis + ' .wpb');
  ok((await attr(mis, 'data-bit')) === '0' && (await attr(mis, 'data-out')) === '1', 'L1 s13: mismatch — pressing STOP actually starts the motor (contact does not match the wiring)');
  await up();

  // glossary popover on a slide
  await go(8);
  await page.click('.slide .lead .gl[data-term="xic"]');
  await page.waitForSelector('#glossPop');
  const popTxt = await page.textContent('#glossPop');
  ok(/XIC/.test(popTxt) && /Examine If Closed/.test(popTxt) && await page.locator('#glossPop svg').count() === 1 && /see Lesson 1/.test(popTxt), 'L1 glossary popover: term, expansion, symbol drawing, "see Lesson 1"');
  await quiet(page); await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(shots, '22-glossary-popover.png') });
  await page.keyboard.press('Escape');
  ok(await page.locator('#glossPop').count() === 0, 'Escape closes the popover');
  await page.click('.abbrs .gl[data-term="xic"]'); await page.waitForSelector('#glossPop');
  await page.click('#glossPop .gpop-more');
  ok(await page.locator('#glossPanel:not([hidden]) #g-xic.flash').count() === 1, '"Open in glossary" opens the panel scrolled to the term');
  await page.click('#glossClose');
  ok(await page.locator('#glossPanel[hidden]').count() === 1, 'glossary panel closes');

  // build exercise via the UI (quiz already passed by the generic checks)
  await page.goto(url + '#lesson/1/build');
  await page.waitForSelector('#rungs .rung');
  ok(await page.evaluate(() => document.body.dataset.view === 'sim' && document.body.dataset.lesson === '1' && window.LadderTrainer.getScenario() === 'l1-lamp'), 'L1 build opens the simulator in lesson mode (scenario l1-lamp)');
  ok(await page.locator('#lessonBar').isVisible() && !(await page.locator('#stepper').isVisible()) && !(await page.locator('#scenarioTabs').isVisible()) && await page.locator('#tipsToggle').count() === 1, 'lesson bar shown; scenario tabs + old stepper hidden; pro-tips switch kept');
  ok(await page.locator('#palette .chip').count() === 3 && await page.locator('#ioDyn .io-row').count() === 2 && !(await page.locator('#stopBtn').isVisible()), 'L1 palette XIC/XIO/OTE; Live I/O shows only START_PB and LAMP');
  ok(/START_PB/.test(await page.textContent('#briefBody')) && /Lesson 1 build/.test(await page.textContent('#briefBody')), 'brief explains the build goal');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.reset(); t.setChance(1); t.setCooldown(0); });
  await page.click('.chip[data-tool="XIC"]'); await page.locator('#rungs .series.logic > .slot').first().click();
  ok(await page.waitForSelector('#tipToast.show', { timeout: 3000 }).then(() => true, () => false), 'pro tips still pop up while building a lesson exercise');
  await page.evaluate(() => { const t = window.LadderTrainer.tips; t.setChance(0); document.querySelector('#tipToast').classList.remove('show'); });
  await page.locator('#rungs select.tag').first().selectOption('START_PB');
  await page.click('.chip[data-tool="OTE"]'); await page.locator('#rungs .outslot').click();
  const coilTag = await page.evaluate(() => window.LadderTrainer.getProgram().rungs[0].outputs[0].tag);
  if (coilTag !== 'LAMP') await page.locator('#rungs select.tag').nth(1).selectOption('LAMP');
  await page.click('#runBtn');
  await hold('#ioDyn .pb[data-tag="START_PB"]', 300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().LAMP)) === true && await page.locator('#plantDyn .pdev.on').count() === 1, 'L1 build live: hold START → LAMP on, panel lamp glows');
  await up();
  ok((await page.evaluate(() => window.LadderTrainer.getBits().LAMP)) === false, 'L1 build live: release → LAMP off');
  await page.keyboard.down('s'); await page.waitForTimeout(250);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().LAMP)) === true, 'L1 build live: keyboard S holds START');
  await page.keyboard.up('s'); await page.waitForTimeout(150);
  await page.click('#runBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn'); await page.waitForSelector('#score:not([hidden])');
  ok((await page.textContent('#score')).includes('4 / 4') && await page.locator('#lbDone').isVisible(), 'L1 build: hand-built rung passes 4/4 → "Lesson complete!"');
  const prog = await page.evaluate(() => window.LadderLessons.progress().lessons[1]);
  ok(prog.build.passed && prog.complete, 'L1 marked complete in progress (localStorage)');
  await quiet(page); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, '26-lesson1-build-pass.png') });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-idle').dataset.s === 'fail');
  ok(/XIO/.test(await page.textContent('#chk-idle')), 'L1 build broken demo (XIO): idle check fails with a plain-language XIO hint');
  const g = await page.evaluate(() => { const T = window.LadderTrainer, M = T.models; return {
    none: T.gradeProgram({ rungs: [M.mkRung([], [M.mkCoil('LAMP')])] }, 'l1-lamp').results.map((r) => r.id + ':' + r.status).join(','),
    nocoil: T.gradeProgram({ rungs: [M.mkRung([M.mkContact('XIC', 'START_PB')], [])] }, 'l1-lamp').results.map((r) => r.id + ':' + r.status).join(',') }; });
  ok(/idle:fail/.test(g.none) && /press:fail/.test(g.nocoil), 'L1 grader: no-condition rung fails idle; missing coil fails press');
};
