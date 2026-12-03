// Generic checks that EVERY ready lesson must pass. verify.js runs this for each lesson in lessons/manifest.js,
// then runs tests/lessons/lesson-NN.test.js (lesson-specific interactive checks) if that file exists.
// ctx = { page, ok, url, shots, path }
module.exports = async function checkLesson(ctx, n) {
  const { page, ok, url } = ctx;
  const tag = 'L' + n + ': ';
  await page.goto(url + '#home');
  await page.waitForFunction(() => document.body.dataset.lessonsLoaded === '1');
  const info = await page.evaluate((n) => {
    const L = window.LadderLessons.get(n), M = window.LadderLessons.manifest().find((m) => m.n === n), G = window.LadderGlossary;
    if (!L) return { missing: true };
    const concept = L.slides.filter((s) => !s.type || s.type === 'concept' || s.type === 'symbol');
    const strs = []; const walk = (x) => { if (typeof x === 'string') strs.push(x); else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
    walk(L);
    const links = strs.flatMap((t) => [...t.matchAll(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g)].map((m) => m[2] || m[1]));
    const scnId = L.build ? (typeof L.build.scenario === 'string' ? L.build.scenario : L.build.scenario.id) : null;
    let sol = null, brk = null;
    if (scnId) {
      const S = window.LadderCore.SCENARIOS[scnId];
      if (S) {
        const g1 = window.LadderTrainer.gradeProgram(S.solution(false), scnId); sol = g1.feedback.ok;
        if (S.broken && S.broken !== S.solution) brk = window.LadderTrainer.gradeProgram(S.broken(), scnId).feedback.ok;
      }
    }
    return {
      manifestOK: !!M && M.status === 'ready' && M.title === L.title && !!M.date && (M.build || null) === (scnId || null),
      slides: L.slides.length, ids: L.slides.map((s) => s.id),
      everyTitled: L.slides.every((s) => s.title && s.short),
      conceptComplete: concept.every((s) => s.lead && s.usedFor && s.analogy && (s.dos || []).length && (s.donts || []).length),
      conceptCount: concept.length,
      widgets: L.slides.filter((s) => s.widget).length,
      widgetTypesOK: L.slides.every((s) => !s.widget || window.LadderWidgets.types.includes(s.widget.type)),
      badLinks: links.filter((k) => !G.get(k)),
      termsMissing: (L.terms || []).filter((t) => !G.get(t)),
      termsNotTagged: (L.terms || []).filter((t) => G.get(t) && !(G.get(t).lessons || []).includes(n)),
      quizN: L.quiz ? L.quiz.questions.length : 0,
      objectives: (L.objectives || []).length,
      scnId, scnRegistered: scnId ? !!window.LadderCore.SCENARIOS[scnId] : null, sol, brk
    };
  }, n);
  if (info.missing) { ok(false, tag + 'lesson registered'); return; }
  ok(info.manifestOK, tag + 'manifest entry matches (status ready, title, date, build id)');
  ok(info.slides >= 6 && info.everyTitled && new Set(info.ids).size === info.ids.length, tag + info.slides + ' slides, all with title + short label + unique id');
  ok(info.conceptComplete && info.conceptCount >= 4, tag + 'every concept slide has lead, used-for, analogy, do\'s and don\'ts (' + info.conceptCount + ' concept slides)');
  ok(info.widgets >= Math.ceil(info.slides * 0.7) && info.widgetTypesOK, tag + info.widgets + '/' + info.slides + ' slides have a known interactive widget');
  ok(info.badLinks.length === 0, tag + 'all [[glossary]] links resolve' + (info.badLinks.length ? ': ' + info.badLinks.join(', ') : ''));
  ok(info.termsMissing.length === 0 && info.termsNotTagged.length === 0, tag + 'every lesson term is in glossary.js and lists this lesson' + (info.termsMissing.concat(info.termsNotTagged).length ? ': ' + info.termsMissing.concat(info.termsNotTagged).join(', ') : ''));
  ok(info.objectives >= 3, tag + 'has learning objectives');
  ok(info.quizN >= 5 && info.quizN <= 8, tag + 'quiz has 5–8 questions (' + info.quizN + ')');
  if (info.scnId) {
    ok(info.scnRegistered, tag + 'build scenario "' + info.scnId + '" is registered');
    ok(info.sol === true, tag + 'build solution passes all required checks');
    if (info.brk !== null) ok(info.brk === false, tag + 'build "broken" example fails at least one check');
  }
  // render every slide in the browser: widget mounts, no missing links, nav counter correct
  let renderOK = true, missingUI = 0;
  for (let k = 1; k <= info.slides; k++) {
    await page.goto(url + '#lesson/' + n + '/s/' + k);
    await page.waitForSelector('#deck[data-slide="' + k + '"]');
    const r = await page.evaluate((k) => ({ counter: document.querySelector('#slideCounter').textContent, w: !!document.querySelector('.slide-widget .wgt'), miss: document.querySelectorAll('.gl-missing').length }), k);
    const spec = await page.evaluate(([n, k]) => !!window.LadderLessons.get(n).slides[k - 1].widget, [n, k]);
    if (r.counter !== k + ' / ' + info.slides || r.w !== spec) renderOK = false;
    missingUI += r.miss;
  }
  ok(renderOK, tag + 'every slide renders with the right counter and its widget');
  ok(missingUI === 0, tag + 'no unresolved glossary links on screen');
  // quiz threshold: need = ceil(80%) right
  const need = Math.ceil(info.quizN * 0.8 - 1e-9);
  await page.evaluate((n) => { const p = JSON.parse(localStorage.getItem('ladderlab.lessons.v1') || '{"lessons":{}}'); delete p.lessons[n]; localStorage.setItem('ladderlab.lessons.v1', JSON.stringify(p)); }, n);
  await page.goto(url + '#lesson/' + n + '/quiz'); await page.reload();
  await page.waitForSelector('#lessonQuiz .qcard');
  const runQuiz = async (rights) => {
    for (let i = 0; i < info.quizN; i++) {
      const ci = await page.evaluate(() => window.LadderTrainer.quiz.correctIndex());
      const cnt = await page.locator('#lessonQuiz .qopt').count();
      await page.click('#lessonQuiz .qopt[data-i="' + (i < rights ? ci : (ci + 1) % cnt) + '"]');
      await page.click('#qNext');
    }
  };
  await runQuiz(need - 1);
  ok(await page.locator('#qResult.fail').count() === 1, tag + 'quiz: ' + (need - 1) + '/' + info.quizN + ' fails (below 80%)');
  await page.click('#qRetry'); await page.waitForSelector('#lessonQuiz .qcard');
  await runQuiz(need);
  ok(await page.locator('#qResult.pass').count() === 1, tag + 'quiz: ' + need + '/' + info.quizN + ' passes (80% rule)');
  const p = await page.evaluate((n) => window.LadderLessons.progress().lessons[n], n);
  ok(p && p.quiz.passed && p.quiz.attempts === 2, tag + 'quiz result saved to progress');
};
