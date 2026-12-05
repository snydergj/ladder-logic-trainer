// Touch / iPad regression tests (style guide touch rules). ctx = { browser, ok, url, errors, shots, path, quiet }
// Root cause being guarded: the STOP-wiring widget used to rewrite the Cut/Repair button text and the status box 20 times a second
// (setInterval 50 ms) inside CSS `zoom` containers. On iPad Safari a DOM change under the finger between touchstart and touchend can swallow the tap,
// and the churn can saturate the main thread, so the slide appeared to lock up after "Repair the wire".
module.exports = async function (ctx) {
  const { browser, ok, url, errors } = ctx;
  const ipadUA = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const context = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: ipadUA });
  const pg = await context.newPage();
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('touch: ' + m.text()); });
  pg.on('pageerror', (e) => errors.push('touch pageerror: ' + e.message));
  const attr = (sel, a) => pg.getAttribute(sel, a);
  const B = '#lessonBody ';
  const L = B + '.wside[data-kind="nc-xic"]', R = B + '.wside[data-kind="no-xio"]';

  await pg.goto(url + '#lesson/1/s/stop-wiring');
  await pg.waitForSelector(B + '.wgt-stopcmp');
  await pg.waitForTimeout(300);

  // 1. the widget is quiet: nothing in it changes while idle (no 20 Hz rewrites), and the button/text nodes stay the same objects
  await pg.evaluate(() => { const b = document.querySelector('#lessonBody .wside[data-kind="nc-xic"] .wcut'); b.__mark = 'same'; b.__text = b.firstChild; });
  const idle = await pg.evaluate(() => new Promise((res) => {
    let n = 0; const mo = new MutationObserver((l) => { n += l.length; });
    mo.observe(document.querySelector('#lessonBody .wgt-stopcmp'), { subtree: true, childList: true, characterData: true, attributes: true });
    setTimeout(() => { mo.disconnect(); res(n); }, 1500);   // 30 old ticks
  }));
  ok(idle === 0, 'touch: STOP wiring widget makes 0 DOM changes while idle (was ~1000 per second)');
  ok(await pg.evaluate(() => { const b = document.querySelector('#lessonBody .wside[data-kind="nc-xic"] .wcut'); return b.__mark === 'same' && b.firstChild === b.__text; }), 'touch: Cut button and its text node are untouched while idle');

  // 2. layout does not move between taps (a shifting button makes the second tap miss)
  const top = () => pg.evaluate(() => { const b = document.querySelector('#lessonBody .wside[data-kind="nc-xic"] .wcut'); return b.offsetTop + ':' + b.offsetHeight + ':' + b.offsetWidth + ':' + b.closest('.wside').offsetHeight; });   // layout position (ignores the :active press transform)
  const y0 = await top();
  const hs0 = await pg.evaluate(() => document.documentElement.scrollHeight);

  // 3. tap cut / repair repeatedly with real touch events
  let flips = true;
  for (let i = 0; i < 12; i++) {
    await pg.locator(L + ' .wcut').tap(); await pg.waitForTimeout(40);
    const want = i % 2 === 0 ? '1' : '0';
    if ((await attr(L, 'data-broken')) !== want) flips = false;
    if (i % 2 === 0 && (await pg.textContent(L + ' .wcut')).indexOf('Repair') < 0) flips = false;
    await pg.locator(R + ' .wcut').tap(); await pg.waitForTimeout(40);
    if ((await attr(R, 'data-broken')) !== want) flips = false;
  }
  ok(flips, 'touch: 12 × tap Cut / Repair on both sides — every tap registers exactly once (no double-fire, no dropped taps)');
  ok((await attr(L, 'data-broken')) === '0' && (await attr(R, 'data-broken')) === '0', 'touch: after an even number of taps both wires are repaired');
  const y1 = await top();
  ok(y1 === y0 && Math.abs((await pg.evaluate(() => document.documentElement.scrollHeight)) - hs0) < 1, 'touch: the Cut / Repair button does not move or resize between taps');

  // 4. cut → STOP tap → repair behaves, and the STOP button is not stuck pressed
  await pg.locator(R + ' .wcut').tap(); await pg.waitForTimeout(80);
  ok((await attr(R, 'data-broken')) === '1' && (await attr(R, 'data-out')) === '1' && (await attr(R, 'data-hazard')) === '1', 'touch: tap Cut on NO+XIO → motor keeps running (hazard shown)');
  await pg.locator(R + ' .wpb').tap(); await pg.waitForTimeout(80);
  ok((await attr(R, 'data-pressed')) === '0' && (await attr(R, 'data-out')) === '1', 'touch: tapping STOP on the cut NO+XIO side does nothing and releases cleanly');
  await pg.locator(R + ' .wcut').tap(); await pg.waitForTimeout(80);
  ok((await attr(R, 'data-broken')) === '0', 'touch: tap Repair → wire repaired');
  await pg.locator(L + ' .wpb').tap(); await pg.waitForTimeout(80);
  ok((await attr(L, 'data-pressed')) === '0', 'touch: a quick tap on STOP (pointerdown + pointerup) is not left stuck pressed');
  await pg.locator(B + '.wgt-stopcmp [data-act="mismatch"]').tap(); await pg.waitForTimeout(80);
  ok((await attr(B + '.wgt-stopcmp', 'data-mismatch')) === '1', 'touch: tap "Show mismatch" works');
  await pg.locator(B + '.wgt-stopcmp [data-act="mismatch"]').tap(); await pg.waitForTimeout(80);
  ok((await attr(B + '.wgt-stopcmp', 'data-mismatch')) === '0', 'touch: tap "Hide the mismatch" works');

  // 5. the deck still navigates, nothing is stuck on top, page not zoomed
  const covered = await pg.evaluate(() => { const b = document.querySelector('#slideNext').getBoundingClientRect(); const e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !!e && !!e.closest('#slideNext'); });
  ok(covered, 'touch: no overlay covers the Next button');
  ok(await pg.evaluate(() => (window.visualViewport ? window.visualViewport.scale : 1)) === 1, 'touch: page is not zoomed after the taps');
  await pg.locator('#slideNext').tap(); await pg.waitForSelector('#deck[data-slide="14"]');
  ok(true, 'touch: tap Next → slide 14 (the recap)');
  await pg.locator('#slidePrev').tap(); await pg.waitForSelector('#deck[data-slide="13"]');
  ok(await pg.locator(B + '.wgt-stopcmp').count() === 1, 'touch: tap Back → STOP wiring slide again, widget renders');
  await pg.locator('.dots .dot:nth-child(12)').tap(); await pg.waitForSelector('#deck[data-slide="12"]');
  ok(true, 'touch: tap dot 12 → slide 12');
  // swipe still works on text (not on controls)
  await pg.dispatchEvent('#deckStage .slide-title', 'pointerdown', { pointerType: 'touch', clientX: 600, clientY: 300, isPrimary: true });
  await pg.dispatchEvent('#deckStage .slide-title', 'pointerup', { pointerType: 'touch', clientX: 300, clientY: 305, isPrimary: true });
  await pg.waitForSelector('#deck[data-slide="13"]');
  ok(true, 'touch: swipe on the slide text still moves to the next slide');

  // 6. other touch controls on slide 12 (flip contact, NC guard switch) and the simulator hold buttons
  await pg.goto(url + '#lesson/1/s/flip'); await pg.waitForSelector(B + '.wgt-ladder');
  await pg.locator('#lessonBody .wrungs .cell.flippable').first().tap(); await pg.waitForTimeout(120);
  ok((await pg.textContent('#lessonBody .wrungs .cell.contact .instr')) === 'XIO', 'touch: tap a contact on slide 12 → flips to XIO');
  await pg.locator(B + '.wsw[data-tag="GUARD_SW"]').tap(); await pg.waitForTimeout(120);
  ok((await attr(B + '.wout[data-tag="READY_LAMP"]', 'data-v')) === '0', 'touch: tap the NC guard switch → opens it, ready lamp drops');
  ok(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'touch: slide 12 has no horizontal overflow on iPad');

  await context.close();

  // 7. idle churn guard on every Lesson 1 slide (desktop): steady widgets must not rewrite the DOM while nothing changes
  const dctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const dp = await dctx.newPage();
  dp.on('pageerror', (e) => errors.push('churn pageerror: ' + e.message));
  const slides = await (async () => { await dp.goto(url + '#lesson/1'); await dp.waitForSelector('#deck'); return dp.evaluate(() => window.LadderLessons.get(1).slides.map((s) => ({ id: s.id, scan: !!(s.widget && s.widget.type === 'scan') }))); })();
  const bad = [];
  for (let i = 0; i < slides.length; i++) {
    if (slides[i].scan) continue;   // the scan widget animates by design (READ → SOLVE → WRITE)
    await dp.goto(url + '#lesson/1/s/' + slides[i].id); await dp.waitForSelector('#deck[data-slide="' + (i + 1) + '"]'); await dp.waitForTimeout(200);
    const n = await dp.evaluate(() => new Promise((res) => { let c = 0; const mo = new MutationObserver((l) => { c += l.length; });
      mo.observe(document.querySelector('.slide-widget') || document.body, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { mo.disconnect(); res(c); }, 1000); }));
    if (n > 0) bad.push(slides[i].id + ':' + n);
  }
  ok(bad.length === 0, 'touch: no slide widget rewrites the DOM while idle (' + (bad.length ? bad.join(', ') : 'all ' + slides.filter((s) => !s.scan).length + ' checked') + ')');
  await dctx.close();
};
