// React 19 + Vite 7 port checks: React owns the shell, the scan never re-renders React, every old deep link still works,
// the build uses the Pages base path, folder boundaries, storage adapter, hidden Report-an-issue flag.
// ctx = { browser, ok, url, errors, shots, path, quiet, root }
const fs = require('fs'), path = require('path');
module.exports = async function (ctx) {
  const { browser, ok, url, errors, shots, quiet, root } = ctx;

  /* ---------- static source checks ---------- */
  const walk = (d, out = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p, out); else out.push(p); } return out; };
  const src = walk(path.join(root, 'src')).filter((f) => /\.(js|jsx|css|json|html)$/.test(f));
  const read = (f) => fs.readFileSync(f, 'utf8');
  const pkg = JSON.parse(read(path.join(root, 'package.json')));
  ok(/^\^?19\./.test(pkg.dependencies.react) && /^\^?19\./.test(pkg.dependencies['react-dom']) && /^\^?7\./.test(pkg.devDependencies.vite), 'stack: React 19 + Vite 7 (package.json)');
  ok(/'\/ladder-logic-trainer\/'/.test(read(path.join(root, 'vite.config.js'))), 'vite.config.js builds for the /ladder-logic-trainer/ Pages subpath');
  const wf = path.join(root, '.github/workflows/deploy.yml');
  const wft = fs.existsSync(wf) ? read(wf) : '';
  ok(/push:\s*\n\s*branches: \[main\]/.test(wft) && /workflow_dispatch/.test(wft) && /npm ci/.test(wft) && /upload-pages-artifact/.test(wft) && /deploy-pages/.test(wft) && /path: dist/.test(wft),
    'Actions workflow: push to main + workflow_dispatch → npm ci, vite build, upload-pages-artifact (dist), deploy-pages');
  ok(!fs.existsSync(path.join(root, '.github/workflows/pages.yml')), 'old incomplete pages.yml workflow is gone');
  const lsHits = src.filter((f) => !/packages[\\/]progress[\\/]storage\.js$/.test(f) && /localStorage\s*\./.test(read(f)));
  ok(lsHits.length === 0, 'no direct localStorage calls outside the storage adapter' + (lsHits.length ? ': ' + lsHits.map((f) => path.relative(root, f)).join(', ') : ''));
  const zoomHits = src.filter((f) => /\.css$/.test(f) && /(^|[;{\s])zoom\s*:/.test(read(f).replace(/\/\*[\s\S]*?\*\//g, '')));
  ok(zoomHits.length === 0, 'no CSS zoom anywhere (transform: scale instead)');
  const pkgFiles = src.filter((f) => /src[\\/]packages[\\/]/.test(f) && /\.(js|jsx)$/.test(f));
  const badImports = pkgFiles.filter((f) => /from '(\.\.\/)+(content|views|course\.js|App\.jsx)/.test(read(f)) || /from '\.\.\/\.\.\/(content|views)\//.test(read(f)));
  ok(pkgFiles.length >= 10 && badImports.length === 0, 'packages never import course content or views (' + pkgFiles.length + ' package files)' + (badImports.length ? ': ' + badImports.map((f) => path.relative(root, f)).join(', ') : ''));
  for (const d of ['ladder-core', 'lesson-engine', 'calculators', 'progress', 'glossary', 'widgets', 'ui']) ok(fs.existsSync(path.join(root, 'src/packages', d)), 'monorepo-ready folder src/packages/' + d);
  ok(!/document\.|window\./.test(read(path.join(root, 'src/packages/ladder-core/engine.js')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'ladder-core engine has no DOM access');
  const cfg = JSON.parse(read(path.join(root, 'src/config.json')));
  ok(cfg.feedback && cfg.feedback.enabled === false && cfg.llm.apiKey === '' && !/gh[pousr]_[A-Za-z0-9]{20,}|github_pat_/.test(read(path.join(root, 'src/config.json'))), 'config.json: Report-an-issue flag off, LLM apiKey empty, no tokens');
  const lessonFiles = fs.readdirSync(path.join(root, 'src/content/lessons')).filter((f) => /^lesson-\d\d\.js$/.test(f));
  ok(lessonFiles.length >= 1 && lessonFiles.every((f) => /^export default \{/m.test(read(path.join(root, 'src/content/lessons', f)))), 'lessons are plain data files: src/content/lessons/lesson-NN.js with export default {…}');

  /* ---------- runtime: React shell + render counting through the DevTools hook ---------- */
  const pg = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('react-port: ' + m.text()); });
  pg.on('pageerror', (e) => errors.push('react-port pageerror: ' + e.message));
  await pg.addInitScript(() => {
    window.__commits = 0;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject() { return 1; }, onCommitFiberRoot() { window.__commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {}, isDisabled: false };
    // track live intervals so we can prove the STOP wiring slide runs no timer
    const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window); window.__iv = new Set();
    window.setInterval = (f, t, ...a) => { const id = si(f, t, ...a); window.__iv.add(id); return id; };
    window.clearInterval = (id) => { window.__iv.delete(id); return ci(id); };
  });
  await pg.goto(url + '#home'); await pg.waitForSelector('#lessonList li');
  ok(await pg.evaluate(() => Object.keys(document.getElementById('root')).some((k) => k.startsWith('__reactContainer'))), 'the page is rendered by React (#root is a React root)');
  ok(await pg.evaluate(() => [...document.querySelectorAll('script[type="module"]')].some((s) => /\/assets\/index-[\w-]+\.js$/.test(s.src))), 'served from the Vite build (hashed /assets/ bundle)');
  if (/\/ladder-logic-trainer\//.test(url)) ok(await pg.evaluate(() => [...document.querySelectorAll('script[type="module"]')].every((s) => s.src.includes('/ladder-logic-trainer/assets/'))), 'assets load from the /ladder-logic-trainer/ base path');
  ok(await pg.evaluate(() => document.querySelector('header.top h1').textContent) === 'Ladder Lab', 'rendered header says Ladder Lab');
  ok(await pg.evaluate(() => window.__commits) > 0, 'render counter is attached (React commits seen: ' + await pg.evaluate(() => window.__commits) + ')');

  // ladder widget slide: the 50 ms scan runs, React must not commit while idle or while a button is held
  await pg.goto(url + '#lesson/1/s/flip'); await pg.waitForSelector('.slide[data-id="flip"] .wgt-ladder, .slide[data-id="flip"] .wgt');
  await pg.waitForTimeout(300);
  let c0 = await pg.evaluate(() => window.__commits);
  await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => window.__commits) === c0, 'slide 12 widget: 0 React renders in 1.5 s idle (scan runs outside React)');
  const pb = pg.locator('#lessonBody .wpb[data-tag="START_PB"]').first();
  await pb.scrollIntoViewIfNeeded(); const bb = await pb.boundingBox();
  c0 = await pg.evaluate(() => window.__commits);
  await pg.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await pg.mouse.down(); await pg.waitForTimeout(300);
  const lampOn = await pg.getAttribute('#lessonBody .wout[data-tag="LAMP"]', 'data-v');
  await pg.mouse.up(); await pg.waitForTimeout(300);
  ok(lampOn === '1' && await pg.evaluate(() => window.__commits) === c0, 'slide 12: holding START lights the lamp with 0 React renders (only the changed bits are written)');
  c0 = await pg.evaluate(() => window.__commits);
  await pg.click('#slideNext'); await pg.waitForSelector('#deck[data-slide="13"]');
  ok(await pg.evaluate(() => window.__commits) > c0, 'changing slide is a React render (state changes only on navigation)');

  // STOP wiring slide: event-driven, no interval timers, no DOM churn while idle
  await pg.goto(url + '#home'); await pg.waitForSelector('#lessonList');
  await pg.goto(url + '#lesson/1/s/stop-wiring'); await pg.waitForSelector('.slide[data-id="stop-wiring"] .wgt-stopcmp');
  await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => window.__iv.size) === 0, 'STOP wiring slide: no setInterval running');
  c0 = await pg.evaluate(() => window.__commits);
  const muts = await pg.evaluate(() => new Promise((res) => { let n = 0; const mo = new MutationObserver((l) => { n += l.length; }); mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); setTimeout(() => { mo.disconnect(); res(n); }, 1200); }));
  ok(muts === 0 && await pg.evaluate(() => window.__commits) === c0, 'STOP wiring slide: 0 DOM mutations and 0 React renders while idle');
  await pg.click('#lessonBody .wside[data-kind="nc-xic"] [data-act="cut"]');
  await pg.waitForTimeout(100);
  ok(await pg.getAttribute('#lessonBody .wside[data-kind="nc-xic"]', 'data-out') === '0' && await pg.evaluate(() => window.__commits) === c0, 'STOP wiring: cutting the wire updates the widget without a React render');

  // simulator: RUN scan for 1.5 s with nothing changing → no React commits
  await pg.goto(url + '#seal'); await pg.waitForSelector('#learnView .lcard');
  ok(await pg.locator('#reportIssue').count() === 0, 'Report-an-issue button stays hidden (config flag off)');
  await pg.evaluate(() => { window.LadderTrainer.flow.skip(); window.LadderTrainer.loadSolution(false); window.LadderTrainer.setRunning(true); });
  await pg.waitForTimeout(300); c0 = await pg.evaluate(() => window.__commits);
  await pg.waitForTimeout(1500);
  const scanCount = await pg.textContent('#scanInfo');
  ok(await pg.evaluate(() => window.__commits) === c0 && /\d/.test(scanCount), 'simulator RUN: the 50 ms scan loop causes 0 React renders (' + scanCount.trim() + ')');
  await pg.evaluate(() => window.LadderTrainer.setRunning(false));

  /* ---------- deep links (fresh loads and in-app hash changes) ---------- */
  const st = () => pg.evaluate(() => ({ view: document.body.dataset.view, hash: location.hash, slide: (document.querySelector('#deck') || {}).dataset ? document.querySelector('#deck') && document.querySelector('#deck').dataset.slide : null,
    id: document.querySelector('.slide') && document.querySelector('.slide').dataset.id, lesson: document.body.dataset.lesson, scn: window.LadderTrainer.getScenario() }));
  const fresh = async (h) => { const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 } }); p2.on('pageerror', (e) => errors.push('deeplink pageerror: ' + e.message)); await p2.goto(url + h); await p2.waitForFunction(() => document.body.dataset.lessonsLoaded === '1' && document.body.dataset.view && document.body.dataset.view !== 'boot'); await p2.waitForTimeout(150); return p2; };
  const view = (p2) => p2.evaluate(() => ({ view: document.body.dataset.view, hash: location.hash, slide: document.querySelector('#deck') ? document.querySelector('#deck').dataset.slide : null,
    id: document.querySelector('#lessonBody .slide') ? document.querySelector('#lessonBody .slide').dataset.id : null, lesson: document.body.dataset.lesson || null, scn: window.LadderTrainer.getScenario(),
    quiz: !!document.querySelector('#lessonQuiz .qcard'), gflash: !!document.querySelector('#glossaryView .gentry.flash'), gcount: document.querySelectorAll('#glossaryView .gentry').length, fn: !!document.querySelector('#lessonBody .fieldnote'), list: document.querySelectorAll('#lessonList li').length }));
  const cases = [
    ['', (v) => v.view === 'home' && v.list === 20],
    ['#home', (v) => v.view === 'home' && v.list === 20],
    ['#lesson/1', (v) => v.view === 'lesson' && !!v.slide],
    ['#lesson/1/s/1', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],
    ['#lesson/1/s/12', (v) => v.slide === '12' && v.id === 'flip'],
    ['#lesson/1/s/flip', (v) => v.slide === '12' && v.id === 'flip' && v.hash === '#lesson/1/s/12'],
    ['#lesson/1/s/stop-wiring', (v) => v.slide === '13' && v.id === 'stop-wiring'],
    ['#lesson/1/s/13', (v) => v.slide === '13' && v.id === 'stop-wiring'],
    ['#lesson/1/s/outputs', (v) => v.slide === '4' && v.id === 'outputs' && v.fn],
    ['#lesson/1/s/recap', (v) => v.slide === '14' && v.id === 'recap'],
    ['#lesson/1/quiz', (v) => v.view === 'lesson' && v.quiz],
    ['#lesson/1/build', (v) => v.view === 'lesson' && v.quiz && v.hash === '#lesson/1/quiz'],
    ['#glossary', (v) => v.view === 'glossary' && v.gcount > 50],
    ['#glossary/xic', (v) => v.view === 'glossary' && v.gflash],
    ['#glossary/snubber', (v) => v.view === 'glossary' && v.gflash],
    ['#seal', (v) => v.view === 'sim' && v.scn === 'seal'],
    ['#horn', (v) => v.view === 'sim' && v.scn === 'horn'],
    ['#l1-lamp', (v) => v.view === 'sim' && v.scn === 'l1-lamp'],
    ['#l2-stopped-lamp', (v) => v.view === 'sim' && v.scn === 'l2-stopped-lamp'],
    ['#lesson/2', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 2 is ready since 2026-12-06 (opens even while locked: "peek")
    ['#lesson/2/s/xio', (v) => v.view === 'lesson' && v.id === 'xio'],
    ['#l3-guarded-start', (v) => v.view === 'sim' && v.scn === 'l3-guarded-start'],
    ['#lesson/3', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 3 is ready since 2026-12-07
    ['#lesson/3/s/interlock', (v) => v.view === 'lesson' && v.id === 'interlock'],
    ['#l4-two-stations', (v) => v.view === 'sim' && v.scn === 'l4-two-stations'],
    ['#lesson/4', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 4 is ready since 2026-12-10
    ['#lesson/4/s/empty-path', (v) => v.view === 'lesson' && v.id === 'empty-path'],
    ['#lesson/5', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 5 is ready since 2026-12-13
    ['#lesson/5/s/stop-wins', (v) => v.view === 'lesson' && v.id === 'stop-wins'],
    ['#l6-safe-motor', (v) => v.view === 'sim' && v.scn === 'l6-safe-motor'],
    ['#lesson/6', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 6 is ready since 2026-12-16
    ['#lesson/6/s/auto-restart', (v) => v.view === 'lesson' && v.id === 'auto-restart'],
    ['#l7-alarm', (v) => v.view === 'sim' && v.scn === 'l7-alarm'],
    ['#lesson/7', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 7 is ready since 2026-12-19
    ['#lesson/7/s/power-cycle', (v) => v.view === 'lesson' && v.id === 'power-cycle'],
    ['#l8-run-request', (v) => v.view === 'sim' && v.scn === 'l8-run-request'],
    ['#lesson/8', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 8 is ready since 2026-12-22
    ['#lesson/8/s/double-coil-intro', (v) => v.view === 'lesson' && v.id === 'double-coil-intro'],
    ['#lesson/9', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],   // Lesson 9 is ready since 2026-12-25
    ['#lesson/10', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],  // Lesson 10 is ready since 2026-12-28
    ['#lesson/10/s/off-delay', (v) => v.view === 'lesson' && v.id === 'off-delay'],
    ['#l10-fan-rundown', (v) => v.view === 'sim' && v.scn === 'l10-fan-rundown'],
    ['#lesson/11', (v) => v.view === 'lesson' && v.slide === '1' && v.id === 'welcome'],  // Lesson 11 is ready since 2026-12-31
    ['#lesson/11/s/res', (v) => v.view === 'lesson' && v.id === 'res'],
    ['#l11-service-reminder', (v) => v.view === 'sim' && v.scn === 'l11-service-reminder'],
    ['#lesson/12', (v) => v.view === 'home' && v.hash === '#home'],  // a planned (not ready) lesson still returns home
    ['#nope', (v) => v.view === 'home' && v.hash === '#home'],
  ];
  const badFresh = [];
  for (const [h, test] of cases) { const p2 = await fresh(h); const v = await view(p2); if (!test(v)) badFresh.push(h + ' → ' + JSON.stringify(v)); await p2.close(); }
  ok(badFresh.length === 0, 'deep links open correctly on a fresh load (' + cases.length + ' links)' + (badFresh.length ? ': ' + badFresh.join(' | ') : ''));
  // in-app hash changes on one page (no reload)
  const p3 = await fresh('#home'); const badNav = [];
  for (const [h, test] of cases) { if (!h) continue; await p3.evaluate((x) => { location.hash = x; }, h); await p3.waitForTimeout(250); const v = await view(p3); if (!test(v)) badNav.push(h + ' → ' + JSON.stringify(v)); }
  ok(badNav.length === 0, 'the same links work as in-app hash changes' + (badNav.length ? ': ' + badNav.join(' | ') : ''));
  // build deep link once the quiz is passed (progress written through the storage key the app uses)
  await p3.evaluate(() => { const k = 'ladderlab.lessons.v1'; const p = JSON.parse(localStorage.getItem(k) || '{"lessons":{}}'); p.lessons[1] = Object.assign(p.lessons[1] || { slide: 0, maxSlide: 0, slidesDone: false, build: { passed: false }, complete: false }, { quiz: { passed: true, best: 8, attempts: 1 } }); localStorage.setItem(k, JSON.stringify(p)); });
  await p3.reload(); await p3.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  await p3.evaluate(() => { location.hash = '#lesson/1/build'; }); await p3.waitForFunction(() => document.body.dataset.view === 'sim'); await p3.waitForTimeout(200);
  const p4 = p3; const vb = await view(p4);
  ok(vb.view === 'sim' && vb.lesson === '1' && vb.scn === 'l1-lamp' && await p4.locator('#lessonBar #lbBack').count() === 1, '#lesson/1/build opens the simulator build exercise once the quiz is passed');
  await p4.evaluate(() => localStorage.removeItem('ladderlab.lessons.v1'));
  await p3.close();

  /* ---------- optional: refreshed screenshots of the live site (LIVE_SHOTS=1) ---------- */
  if (process.env.LIVE_SHOTS) {
    const sp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const shot = async (h, sel, file) => { await sp.goto(url + h); await sp.waitForSelector(sel); await sp.waitForTimeout(400); await quiet(sp); await sp.waitForTimeout(200); await sp.screenshot({ path: path.join(shots, file) }); };
    await shot('#home', '#lessonList li', '36-react-live-home.png');
    await shot('#lesson/1/s/flip', '.slide[data-id="flip"]', '37-react-live-lesson1-slide12-nc-guard.png');
    await shot('#lesson/1/s/stop-wiring', '.slide[data-id="stop-wiring"] .wgt-stopcmp', '38-react-live-lesson1-stop-wiring.png');
    await sp.close();
    ok(['36-react-live-home.png', '37-react-live-lesson1-slide12-nc-guard.png', '38-react-live-lesson1-stop-wiring.png'].every((f) => fs.existsSync(path.join(shots, f))), 'live screenshots 36–38 saved');
  }
  await pg.close();
};
