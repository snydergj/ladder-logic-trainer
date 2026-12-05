import React, { memo, useCallback, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { parseHash, lessonHash } from './routes.js';
import { initSimulator, LadderTrainer } from './simulator/simulator.js';
import SIM_MARKUP from './simulator/simulator-markup.html?raw';
import Home from './views/Home.jsx';
import LessonPage from './views/LessonPage.jsx';
import GlossaryPage from './views/GlossaryPage.jsx';
import { C, G, registry, lp, progress, MANIFEST, openBuild, cur, clearCur } from './course.js';
import { slideIndex, PASS } from './packages/lesson-engine/registry.js';
import { installHooks } from './testHooks.js';

/* Static header. The simulator writes into #subTitle, #scenarioTabs, #scanInfo, #modeBadge and #runBtn, so this
   component never re-renders (memo with no props). */
const Header = memo(function Header() {
  return (
    <header className="top">
      <div className="brand">
        <div className="logo" aria-hidden="true"><span></span><span></span></div>
        <div>
          <h1>Ladder Lab</h1>
          <p className="sub" id="subTitle">Learn PLC ladder logic</p>
        </div>
      </div>
      <nav className="appnav" aria-label="App">
        <a href="#home" className="navbtn" id="navHome">🏠 <span>Lessons</span></a>
        <button type="button" className="navbtn" id="glossBtn" aria-label="Open the glossary" onClick={() => G.openPanel()}>📖 <span>Glossary</span></button>
      </nav>
      <nav className="tabs" id="scenarioTabs" aria-label="Scenario picker"></nav>
      <div className="runbar">
        <div className="scan" id="scanInfo">Scan —</div>
        <span className="mode stop" id="modeBadge">PLC STOP</span>
        <button id="runBtn" className="btn run" title="Start/stop the scan loop">▶ RUN</button>
      </div>
    </header>
  );
});

/* The simulator island: rendered once from static markup, then owned by simulator.js (imperative, event-driven). */
const SimulatorIsland = memo(function SimulatorIsland() {
  return <div className="sim-island" style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: SIM_MARKUP }} />;
});

const subtitleFor = (r) => r.view === 'home' ? 'Learn PLC ladder logic · beginner course' : r.view === 'glossary' ? 'Glossary'
  : r.view === 'lesson' && r.L ? 'Lesson ' + r.L.n + ' · ' + r.L.title : '';

export default function App() {
  const [route, setRoute] = useState({ view: 'boot', nonce: 0 });
  const [, setTick] = useState(0);

  /* resolve the hash into a view; returns null when it redirected (location.replace fires another hashchange) */
  const resolve = useCallback(() => {
    const r = parseHash(location.hash);
    G.closePop();
    if (r.view === 'home' || r.view === 'glossary') { C.lessonCtx = null; return r; }
    if (r.view === 'lesson') {
      const L = registry.get(r.n);
      if (!L) { C.toast(MANIFEST().some((m) => m.n === r.n) ? 'Lesson ' + r.n + ' is not ready yet — it arrives on its date.' : 'No such lesson.'); location.replace('#home'); return null; }
      if (r.step === 'build') {
        if (!L.build) { location.replace(lessonHash(r.n)); return null; }
        if (!lp(r.n).quiz.passed) { C.toast('🔒 Pass the quiz (7 of 8) to unlock the build exercise.'); location.replace(lessonHash(r.n, 'quiz')); return null; }
        return { view: 'sim', build: true, L, n: r.n };
      }
      C.lessonCtx = null;
      return { view: 'lesson', L, n: r.n, step: r.step, start: r.slideTok != null ? slideIndex(L, r.slideTok) : (lp(r.n).slide || 0) };
    }
    if (C.SCENARIOS[r.id]) return { view: 'sim', id: r.id };
    location.replace('#home');
    return null;
  }, []);

  const apply = useCallback((sync) => {
    const r = resolve(); if (!r) return;
    const prev = document.body.dataset.view;
    if (prev === 'sim' && r.view !== 'sim') {           // leaving the simulator: stop the scan and the Learn page widgets
      if (C.isRunning()) C.setRunning(false);
      const learn = document.getElementById('learnBody'); if (learn) learn.replaceChildren();
    }
    if (r.view !== 'sim') delete document.body.dataset.lesson;
    if (r.view !== 'lesson') clearCur();
    document.body.dataset.view = r.view;
    const commit = () => setRoute((old) => ({ ...r, nonce: old.nonce + 1 }));
    if (sync) flushSync(commit); else commit();
    const sub = document.getElementById('subTitle');
    if (r.view === 'sim' && r.build) {
      Object.assign(cur, { n: r.n, L: r.L, i: lp(r.n).slide || 0, step: 'build', widget: null, show: null });
      openBuild(r.L);
    } else if (r.view === 'sim') {
      const wasLesson = !!C.lessonCtx;
      C.lessonCtx = null;
      if (C.getScenario() !== r.id || wasLesson) C.setScenario(r.id, { noHash: true });
      if (sub) sub.textContent = C.SCENARIOS[r.id].title;
    } else {
      if (sub) sub.textContent = subtitleFor(r);
      if (r.view !== 'glossary') window.scrollTo(0, 0);
    }
  }, [resolve]);

  useLayoutEffect(() => {
    initSimulator();
    installHooks({ route: () => apply(true), show: (i) => cur.show && cur.show(i), refresh: () => flushSync(() => setTick((t) => t + 1)) });
    apply(false);
    const onHash = () => apply(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [apply]);

  const go = useCallback((n, step) => {
    if (step === 'build' && !lp(n).quiz.passed) { C.toast('🔒 Pass the quiz (7 of 8) to unlock the build exercise.'); return; }
    location.hash = lessonHash(n, step);
  }, []);

  return (
    <>
      <Header />
      <section id="homeView" className="view" aria-label="Lessons">
        <div id="homeBody">{route.view === 'home' ? <Home key={route.nonce} onReset={() => flushSync(() => setTick((t) => t + 1))} /> : null}</div>
      </section>
      <section id="lessonView" className="view" aria-label="Lesson">
        <div id="lessonBody">{route.view === 'lesson' ? <LessonPage key={route.nonce} L={route.L} step={route.step} start={route.start} go={go} /> : null}</div>
      </section>
      <section id="glossaryView" className="view" aria-label="Glossary">
        <div id="glossaryBody">{route.view === 'glossary' ? <GlossaryPage key={route.nonce} focus={route.focus} /> : null}</div>
      </section>
      <SimulatorIsland />
    </>
  );
}
export { PASS, LadderTrainer, progress };
