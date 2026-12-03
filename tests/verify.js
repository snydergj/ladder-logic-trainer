// Headless verification for both scenarios. Usage: node tests/verify.js
// Requires playwright-core (npm i playwright-core) and a Chrome/Chromium binary (CHROME=/path to override).
const path = require('path');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/workspace/pw-tools/node_modules/playwright-core'); }
const root = path.resolve(__dirname, '..');
const shots = path.join(root, 'screenshots-demo');
const exe = process.env.CHROME || '/usr/bin/google-chrome';
const url = process.env.APP_URL || ('file://' + path.join(root, 'index.html'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const quiet = (pg) => pg.evaluate(() => { document.querySelector('#toast').classList.remove('show'); window.scrollTo(0, 0); });

(async () => {
  const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(url);
  await page.waitForSelector('#rungs .rung');
  ok(errors.length === 0, 'page loads with no console errors (' + url + ')');
  ok((await page.evaluate(() => window.LadderTrainer.LLM_CONFIG)).enabled === false &&
     (await page.evaluate(() => window.LadderTrainer.LLM_CONFIG.apiKey)) === '', 'LLM_CONFIG is off and apiKey is empty');
  ok(await page.locator('#scenarioTabs button').count() === 2, 'scenario picker shows 2 scenarios');

  /* =============== SCENARIO 1: seal-in (regression) =============== */
  console.log('\n--- Scenario 1: seal-in ---');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.click('.chip[data-tool="BRANCH"]'); await page.locator('.series.logic > .slot').nth(1).click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.bpaths .series.path').nth(0).locator('.slot').first().click();
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.bpaths .series.path').nth(1).locator('.slot').first().click();
  await page.click('.chip[data-tool="OTE"]'); await page.locator('.outslot').click();
  const sels = page.locator('select.tag');
  ok(await sels.count() === 4, 'hand-built rung has 4 taggable elements');
  await sels.nth(0).selectOption('STOP_PB'); await sels.nth(1).selectOption('START_PB'); await sels.nth(2).selectOption('MOTOR');
  let g = await page.evaluate(() => window.LadderTrainer.grade());
  ok(g.feedback.ok, 'hand-built (UI) rung grades as correct: ' + g.feedback.passed + '/' + g.feedback.required);

  await page.click('#clearBtn');
  await page.locator('.chip[data-tool="XIC"]').dragTo(page.locator('.series.logic > .slot').first());
  ok(await page.locator('.series.logic .cell.contact').count() === 1, 'drag-and-drop: XIC dropped onto rung slot');

  await page.click('#loadSolBtn');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score:not([hidden])');
  let states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.slice(0, 5).every((s) => s === 'pass') && states.length === 7, 'solution: all 5 required checks PASS (' + states.join(',') + ')');
  ok(states[5] === 'skipped' && states[6] === 'skipped', 'solution (no OL): bonus checks skipped');
  ok((await page.textContent('#score')).includes('5 / 5'), 'score shows 5 / 5');
  await page.evaluate(() => window.LadderTrainer.loadSolution(true));
  g = await page.evaluate(() => window.LadderTrainer.grade());
  ok(g.results.every((r) => r.status === 'pass'), 'solution + OL: all 7 checks pass');

  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-seal').dataset.s === 'fail');
  const seal = await page.textContent('#chk-seal');
  ok(/missing the seal-in branch around START/.test(seal), 'broken: seal check fails with "missing the seal-in branch around START"');
  ok((await page.getAttribute('#chk-stop', 'data-s')) === 'blocked' && (await page.getAttribute('#chk-start', 'data-s')) === 'pass', 'broken: STOP check blocked, START check passes');

  const c1 = await page.evaluate(() => {
    const T = window.LadderTrainer, M = T.models, res = {};
    const key = (r) => r.results.map((x) => x.id + ':' + x.status).join(',');
    const a = M.solutionSeal(); a.rungs[0].logic[0].type = 'XIO';
    const b = M.solutionSeal(); b.rungs[0].logic[1].paths[1].nodes = [];
    const c = M.solutionSeal(); const stop = c.rungs[0].logic.shift(); c.rungs[0].logic[0].paths[0].nodes.unshift(stop);
    res.xioStop = key(T.gradeProgram(a, 'seal')); res.emptyPath = key(T.gradeProgram(b, 'seal')); res.stopInStartPath = key(T.gradeProgram(c, 'seal'));
    return res;
  });
  ok(/start:fail/.test(c1.xioStop), 'STOP as XIO: START check fails');
  ok(/idle:fail/.test(c1.emptyPath), 'empty branch path: idle check fails');
  ok(/stop:fail/.test(c1.stopInStartPath), 'STOP only in START path: STOP check fails');

  await page.click('#loadSolBtn'); await page.click('#runBtn');
  const box = await page.locator('#startBtn').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === true, 'live: START held -> MOTOR on');
  await page.mouse.up(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === true, 'live: START released -> MOTOR latched');
  ok(await page.locator('#plant.running').count() === 1 && await page.locator('.cell.contact[data-out="1"]').count() >= 2, 'live: plant animating and energized contacts highlighted');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '01-editor-solution-running.png') });
  const sb = await page.locator('#stopBtn').boundingBox();
  await page.mouse.move(sb.x + 20, sb.y + 20); await page.mouse.down(); await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.LadderTrainer.getBits().MOTOR)) === false, 'live: STOP held -> MOTOR off');
  await page.mouse.up();
  await page.click('#runBtn');
  await page.click('#loadSolBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-stopwins').dataset.s === 'pass');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '02-grader-all-pass.png'), fullPage: true });
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-seal').dataset.s === 'fail');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '03-grader-broken-no-sealin.png'), fullPage: true });
  await page.check('#replayChk'); await page.selectOption('#replaySpeed', '4'); await page.click('#loadSolBtn'); await page.click('#gradeBtn');
  await page.waitForSelector('#plant.running', { timeout: 8000 });
  await page.waitForFunction(() => !document.querySelector('#gradeBtn').disabled, null, { timeout: 30000 });
  ok((await page.textContent('#score')).includes('5 / 5'), 'scenario 1 replay mode finishes with 5 / 5');
  await page.uncheck('#replayChk');
  await page.click('#showSolBtn');
  ok(await page.locator('#solModal:not([hidden]) .cell.contact').count() === 3 && await page.locator('#solLoadOL').isVisible(), 'scenario 1 solution modal renders (with OL option)');
  await page.click('#solClose');

  /* =============== SCENARIO 2: warning horn (TON) =============== */
  console.log('\n--- Scenario 2: conveyor start warning horn (TON) ---');
  await page.click('#scenarioTabs button[data-id="horn"]');
  ok(await page.evaluate(() => window.LadderTrainer.getScenario()) === 'horn' && page.url().endsWith('#horn'), 'scenario picker switches to horn (URL #horn)');
  ok(await page.locator('.chip[data-tool="TON"]').count() === 1, 'TON appears in the palette');
  ok(await page.locator('.chip[data-tool="TON"]').count() === 1 && await page.locator('#ioPanel [data-bit="T1.DN"]').isVisible() && !(await page.locator('#olToggle').isVisible()), 'horn I/O panel (timer row) shown, OL toggle hidden');

  // hand-build the TON rung through the UI: RUN_REQ contact -> TON, preset 3 s
  await page.click('#clearBtn');
  await page.click('.chip[data-tool="XIC"]'); await page.locator('.series.logic > .slot').first().click();
  await page.locator('select.tag').nth(0).selectOption('RUN_REQ');
  await page.click('.chip[data-tool="TON"]'); await page.locator('.outslot').click();
  ok(await page.locator('#rungs .cell.timer').count() === 1, 'TON placed into the output slot via UI');
  await page.locator('.cell.timer .presetrow input').fill('3'); await page.locator('.cell.timer .presetrow input').press('Tab');
  await page.locator('.cell.timer .presetrow select').selectOption('s');
  let prog = await page.evaluate(() => window.LadderTrainer.getProgram());
  const ton = prog.rungs[0].outputs[0];
  ok(ton.type === 'TON' && ton.tag === 'T1' && ton.preset_ms === 3000, 'TON preset entered as 3 s => 3000 ms, tag T1 auto-assigned (' + JSON.stringify(ton) + ')');
  await page.locator('.cell.timer .presetrow select').selectOption('ms');
  await page.locator('.cell.timer .presetrow input').fill('2500'); await page.locator('.cell.timer .presetrow input').press('Tab');
  prog = await page.evaluate(() => window.LadderTrainer.getProgram());
  ok(prog.rungs[0].outputs[0].preset_ms === 2500, 'TON preset in ms accepted (2500 ms)');
  await page.click('.chip[data-tool="TON"]'); await page.locator('.series.logic > .slot').first().click();
  ok(await page.locator('#toast.show').count() === 1 && await page.locator('#rungs .cell.timer').count() === 1, 'TON refused in the logic area (timers are outputs)');

  // solution through the grader UI
  await page.click('#loadSolBtn');
  ok(await page.locator('#rungs .rung').count() === 4 && await page.locator('#rungs .cell.timer').count() === 1, 'horn solution loads 4 rungs incl. a TON');
  await page.uncheck('#replayChk');
  await page.click('#gradeBtn');
  await page.waitForSelector('#score:not([hidden])');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states.length === 7 && states.every((s) => s === 'pass'), 'horn solution: all 7 checks PASS (' + states.join(',') + ')');
  ok((await page.textContent('#score')).includes('7 / 7'), 'horn score shows 7 / 7');

  // broken demo: motor not gated by timer
  await page.click('#loadBrokenBtn'); await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#chk-warn').dataset.s === 'fail');
  const warn = await page.textContent('#chk-warn');
  console.log('  warn text:', warn.replace(/\s+/g, ' ').slice(0, 300));
  ok(/isn't gated by the timer done bit/.test(warn), 'broken: "motor isn\'t gated by the timer done bit" explanation');
  states = await page.$$eval('#checks li', (l) => l.map((x) => x.dataset.s));
  ok(states[0] === 'pass' && states[1] === 'fail' && states[2] === 'fail' && states[3] === 'pass', 'broken: warn + delay fail, idle + run pass (' + states.join(',') + ')');
  ok(/started <b>0\.\d s|started 0\.\d s/.test((await page.textContent('#chk-delay')).replace(/\s+/g, ' ')) || /started 0\./.test(await page.textContent('#chk-delay')), 'broken: delay check reports the motor started in <1 s');
  await quiet(page); await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, '08-horn-grader-broken-motor-not-gated.png'), fullPage: true });

  // variants
  const v = await page.evaluate(() => {
    const T = window.LadderTrainer, M = T.models, out = {};
    const X = (t) => M.mkContact('XIC', t), O = (t) => M.mkContact('XIO', t);
    const st = (r) => r.results.map((x) => x.id + ':' + x.status + (x.key ? '(' + x.key + ')' : '')).join(',');
    const run = (p) => T.gradeProgram(p, 'horn');
    // a) horn stays on while running (HORN from RUN_REQ)
    let p = M.solutionHorn(); p.rungs[2].logic = [X('RUN_REQ')]; out.hornStays = run(p);
    // b) timer not reset on STOP: latch has no STOP; STOP only gates the motor rung
    p = M.solutionHorn(); p.rungs[0].logic = [M.mkBranch([[X('START_PB')], [X('RUN_REQ')]])]; p.rungs[3].logic = [X('STOP_PB'), X('T1.DN')]; out.noReset = run(p);
    // c) preset 5 s
    p = M.solutionHorn(); p.rungs[1].outputs[0].preset = 5000; out.preset5 = run(p);
    // d) no latch: START directly enables the timer
    p = M.solutionHorn(); p.rungs[1].logic = [X('START_PB')]; out.noLatch = run(p);
    // e) alternative correct design: preset in ms, horn = RUN_REQ AND NOT DN, MOTOR = DN
    p = M.solutionHorn(); p.rungs[1].outputs[0].preset = 3000; p.rungs[1].outputs[0].unit = 'ms'; p.rungs[2].logic = [X('RUN_REQ'), O('T1.DN')]; out.altOk = run(p);
    // f) empty program
    out.empty = run({ rungs: [M.mkRung([], [])] });
    // g) STOP missing entirely
    p = M.solutionHorn(); p.rungs[0].logic = [M.mkBranch([[X('START_PB')], [X('RUN_REQ')]])]; out.noStop = run(p);
    return Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { s: st(r), ok: r.feedback.ok, texts: r.feedback.items.map((i) => i.text).join(' | ') }]));
  });
  for (const k in v) console.log('  ' + k + ': ' + v[k].s);
  ok(/run:fail\(horn_off\)/.test(v.hornStays.s) && /keeps sounding while the motor runs/.test(v.hornStays.texts), 'variant horn-stays-on: run check fails with "horn keeps sounding while the motor runs"');
  ok(/stop_run:fail\(timer_reset\)/.test(v.noReset.s) && /didn't reset when STOP was pressed/.test(v.noReset.texts), 'variant timer-not-reset-on-STOP: fails with timer reset explanation');
  ok(/delay:fail/.test(v.preset5.s) && /preset is 5 s/.test(v.preset5.texts), 'variant preset 5 s: delay check fails and names the preset');
  ok(/warn:fail\(horn_release\)/.test(v.noLatch.s) && /isn't <b>latched<\/b>/.test(v.noLatch.texts), 'variant no latch: fails with "run request isn\'t latched"');
  ok(v.altOk.ok, 'alternative correct design (ms preset, RUN_REQ + XIO T1.DN horn) is accepted: ' + v.altOk.s);
  ok(!v.empty.ok, 'empty program grades without errors (and fails)');
  ok(/stop_run:fail|stop_during:fail/.test(v.noStop.s), 'variant no STOP in latch: stop checks fail');

  // live sim, real time
  await page.click('#loadSolBtn'); await page.click('#runBtn');
  await page.keyboard.down('s'); await page.waitForTimeout(250); await page.keyboard.up('s');
  await page.waitForTimeout(1300);
  let bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.HORN === true && bits.MOTOR === false && bits['T1.TT'] === true && bits['T1.ACC'] > 800 && bits['T1.ACC'] < 2200, 'live: ~1.5 s after START: horn sounding, motor waiting, timing, ACC=' + Math.round(bits['T1.ACC']) + ' ms');
  ok(await page.locator('#plant.horn-on').count() === 1 && await page.locator('#plant.running').count() === 0, 'live: plant shows horn/beacon, conveyor still');
  ok((await page.textContent('#tmrAcc')).includes('/ 3.0 s') && await page.locator('.cell.timer[data-tt="1"]').count() === 1, 'live: accumulator shown in I/O panel and on the TON element');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '05-horn-warning-sounding.png') });
  await page.waitForTimeout(2200);
  bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.MOTOR === true && bits.HORN === false && bits['T1.DN'] === true, 'live: after ~3.7 s: motor running, horn off, T1.DN set');
  ok(await page.locator('#plant.running').count() === 1 && await page.locator('#plant.horn-on').count() === 0, 'live: plant shows conveyor running, horn silent');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '06-horn-motor-running.png') });
  await page.keyboard.down('x'); await page.waitForTimeout(300); await page.keyboard.up('x'); await page.waitForTimeout(200);
  bits = await page.evaluate(() => window.LadderTrainer.getBits());
  ok(bits.MOTOR === false && bits.HORN === false && bits['T1.ACC'] === 0 && bits.RUN_REQ === false, 'live: STOP drops motor/horn/RUN_REQ and resets ACC');
  await page.click('#runBtn');

  // grader all-pass screenshot + replay
  await page.click('#loadSolBtn'); await page.check('#replayChk'); await page.selectOption('#replaySpeed', '4');
  await page.click('#gradeBtn');
  await page.waitForFunction(() => document.querySelector('#testBar') && !document.querySelector('#testBar').hidden, null, { timeout: 5000 });
  await page.waitForFunction(() => !document.querySelector('#gradeBtn').disabled, null, { timeout: 60000 });
  ok((await page.textContent('#score')).includes('7 / 7'), 'horn replay mode finishes with 7 / 7');
  await quiet(page); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, '07-horn-grader-all-pass.png'), fullPage: true });
  await page.click('#showSolBtn');
  ok(await page.locator('#solModal:not([hidden]) .cell.timer').count() === 1 && !(await page.locator('#solLoadOL').isVisible()), 'horn solution modal renders (no OL option)');
  await page.click('#solClose');

  // scenario switching keeps each scenario's work
  await page.click('#scenarioTabs button[data-id="seal"]');
  await page.click('#loadSolBtn');
  await page.click('#scenarioTabs button[data-id="horn"]');
  ok(await page.locator('#rungs .rung').count() === 4, 'switching back to horn keeps its 4 rungs');
  await page.click('#scenarioTabs button[data-id="seal"]');
  ok(await page.locator('#rungs .rung').count() === 1 && await page.locator('#rungs .cell.contact').count() === 3, 'switching back to seal keeps its solution');

  // vertical viewport (horn)
  const m = await browser.newPage({ viewport: { width: 540, height: 960 } });
  m.on('console', (x) => { if (x.type() === 'error') errors.push('mobile: ' + x.text()); });
  await m.goto(url + (url.includes('#') ? '' : '#horn'));
  await m.click('#loadSolBtn'); await m.click('#runBtn');
  await m.keyboard.down('s'); await m.waitForTimeout(250); await m.keyboard.up('s'); await m.waitForTimeout(1400);
  await quiet(m); await m.waitForTimeout(300);
  await m.screenshot({ path: path.join(shots, '09-horn-vertical-540x960.png') });
  await m.goto(url + '#seal'); await m.reload();
  await m.click('#loadSolBtn'); await m.click('#runBtn');
  await m.keyboard.down('s'); await m.waitForTimeout(300); await m.keyboard.up('s'); await m.waitForTimeout(300);
  await quiet(m); await m.waitForTimeout(300);
  await m.screenshot({ path: path.join(shots, '04-vertical-540x960.png') });

  ok(errors.length === 0, 'no console errors during whole run' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL VERIFICATION CHECKS PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
