import React, { useCallback, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import LessonHeader from '../packages/lesson-engine/LessonHeader.jsx';
import SlideDeck from '../packages/lesson-engine/SlideDeck.jsx';
import QuizHost from '../packages/lesson-engine/QuizHost.jsx';
import { LadderSymbols } from '../packages/glossary/glossary-ui.js';
import { slideHash } from '../routes.js';
import { C, G, W, Quiz, LK, lp, progress, updateComplete, cur } from '../course.js';

/* One lesson: Slides or Quiz (the Build step opens the simulator island instead, see App). */
export default function LessonPage({ L, step, start, go }) {
  const N = L.slides.length;
  const clamp = (i) => Math.max(0, Math.min(N - 1, i));
  const record = (k) => {          // progress + address bar for slide k (no hashchange: replaceState)
    const q = lp(L.n); q.slide = k; q.maxSlide = Math.max(q.maxSlide || 0, k); if (k === N - 1) q.slidesDone = true; progress.save();
    try { history.replaceState(null, '', slideHash(L.n, k)); } catch (_) {}
  };
  const [i, setI] = useState(() => { const k = clamp(start); if (step === 'slides') record(k); return k; });
  const [, bump] = useState(0);
  const p = lp(L.n);
  const show = useCallback((k) => {
    k = clamp(k);
    cur.i = k;
    record(k);
    flushSync(() => setI(k));      // synchronous, like the plain-JS deck (tests and the keyboard read the DOM right after)
    const top = document.getElementById('lessonView'); if (top && top.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L]);

  useLayoutEffect(() => {
    Object.assign(cur, { n: L.n, L, step, i: step === 'slides' ? i : 0, show: step === 'slides' ? show : null });
    return () => { if (cur.L === L) Object.assign(cur, { show: null }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, step]);

  return (
    <>
      <LessonHeader L={L} p={p} step={step} go={go} slide={step === 'slides' ? i + 1 : undefined} />
      {step === 'quiz'
        ? <QuizHost quiz={Quiz} bankId={'lesson-' + L.n} hasQuiz={!!L.quiz}
            onFinish={(r) => { const q = lp(L.n); q.quiz.attempts++; q.quiz.best = Math.max(q.quiz.best || 0, r.score); if (r.passed) q.quiz.passed = true; progress.save(); updateComplete(L.n); flushSync(() => bump((x) => x + 1)); }}
            onOpenSim={() => { if (L.build) go(L.n, 'build'); else location.hash = '#home'; }}
            onReview={() => { location.hash = '#lesson/' + L.n; }} />
        : <SlideDeck L={L} i={i} maxSlide={p.maxSlide || 0} show={show} onQuiz={() => go(L.n, 'quiz')} LK={LK} glossary={G} symbols={LadderSymbols}
            createWidget={W.create} onWidget={(w) => { cur.widget = w; }} />}
    </>
  );
}
export { C };
