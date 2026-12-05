import React, { useEffect, useRef } from 'react';
import Slide from './Slide.jsx';

/* Slide deck: trail, the current slide, dots, Back/Next, swipe and keyboard. The current index lives in the parent
   (LessonPage) so a hash change, a dot, a key or the test hook all go through one show(i). */
export default function SlideDeck({ L, i, maxSlide, show, onQuiz, LK, glossary, symbols, createWidget, onWidget }) {
  const N = L.slides.length, last = i === N - 1;
  const swipe = useRef({ x0: null, y0: 0, t0: 0 });
  const interactive = (t) => t.closest && t.closest('button, a, input, label, select, .flippable, .pb, .switch, .gl');
  const onPointerDown = (e) => { const s = swipe.current; if (e.pointerType === 'mouse' || interactive(e.target)) { s.x0 = null; return; } s.x0 = e.clientX; s.y0 = e.clientY; s.t0 = Date.now(); };
  const onPointerUp = (e) => {
    const s = swipe.current; if (s.x0 == null) return;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0; s.x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - s.t0 < 900) show(i + (dx < 0 ? 1 : -1));
  };
  // keyboard: ← → PageUp PageDown Home End (ignored in form fields, with modifiers, or while the glossary panel is open)
  const live = useRef({ i, N }); live.current = { i, N };
  useEffect(() => {
    const onKey = (e) => {
      if (document.body.dataset.view !== 'lesson') return;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.body.classList.contains('gpanel-open')) return;
      const { i: ci, N: cn } = live.current;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (ci < cn - 1) show(ci + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(ci - 1); }
      else if (e.key === 'Home') { e.preventDefault(); show(0); }
      else if (e.key === 'End') { e.preventDefault(); show(cn - 1); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show]);
  const S = L.slides[i];
  return (
    <div className="deck" id="deck" data-lesson={L.n} data-slide={i + 1}>
      <ol className="trail" aria-label="What this lesson builds, step by step">
        {L.slides.map((x, k) => (x.short && x.trail !== false
          ? <li key={k} className={k < i ? 'past' : k === i ? 'now' : 'next'}><button type="button" onClick={() => show(k)} tabIndex={-1}>{x.short}</button></li> : null))}
      </ol>
      <div className="deck-stage" id="deckStage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current.x0 = null; }}>
        {/* key = lesson + slide: a new slide gets a fresh subtree (and a fresh widget), like the plain-JS deck */}
        <Slide key={L.n + ':' + i} S={S} i={i} N={N} LK={LK} glossary={glossary} symbols={symbols} createWidget={createWidget} onWidget={onWidget} />
      </div>
      <nav className="deck-nav" aria-label="Slide navigation">
        <button type="button" className="btn" id="slidePrev" disabled={i === 0} onClick={() => show(i - 1)} aria-label="Previous slide">‹ Back</button>
        <div className="deck-mid">
          <div className="dots" role="tablist" aria-label="Slides">
            {L.slides.map((x, k) => <button key={k} type="button" role="tab" className={'dot' + (k === i ? ' on' : k <= maxSlide ? ' seen' : '')}
              aria-label={'Go to slide ' + (k + 1)} aria-selected={k === i ? 'true' : 'false'} onClick={() => show(k)} />)}
          </div>
          <span className="counter" id="slideCounter">{(i + 1) + ' / ' + N}</span>
        </div>
        {last ? <button type="button" className="btn primary" id="slideNext" onClick={onQuiz}>Take the quiz →</button>
          : <button type="button" className="btn primary" id="slideNext" onClick={() => show(i + 1)} aria-label="Next slide">Next ›</button>}
      </nav>
    </div>
  );
}
