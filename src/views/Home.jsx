import React, { useState } from 'react';
import { MANIFEST, registry, progress, lp, isReady, fmtDate, G } from '../course.js';

export default function Home({ onReset }) {
  const [armed, setArmed] = useState(false);
  const man = MANIFEST();
  const ready = man.filter((m) => isReady(m.n));
  const done = ready.filter((m) => lp(m.n).complete).length;
  const nextUp = ready.find((m) => !lp(m.n).complete && progress.unlocked(m.n));
  const scen = (id, n, title, desc) => (
    <a className="hcard" href={'#' + id} data-scn={id}><b>{title}</b><span className="muted small">{desc}</span><span className="lbadge open">{'Lesson ' + n + ' build'}</span></a>
  );
  return (
    <>
      <section className="home-hero">
        <div>
          <p className="kicker">Ladder Lab · beginner PLC course</p>
          <h2>Learn ladder logic one small lesson at a time</h2>
          <p className="muted">Each lesson is a short interactive slide deck — press the buttons and watch what happens — then a quick quiz, then you build it yourself in the simulator. Tap any underlined word for a plain-English definition.</p>
          <div className="home-cta">
            {nextUp ? <a className="btn primary" href={'#lesson/' + nextUp.n} id="homeContinue">{(lp(nextUp.n).maxSlide > 0 ? 'Continue' : 'Start') + ' Lesson ' + nextUp.n + ' →'}</a> : null}
            <button type="button" className="btn" onClick={() => G.openPanel()}>📖 Open the glossary</button>
          </div>
        </div>
        <div className="home-meter">
          <div className="meter-num"><b id="homeDone">{String(done)}</b>{' / '}{String(man.length)}</div>
          <div className="muted small">lessons complete</div>
          <div className="meter"><i style={{ width: Math.round((done / Math.max(1, man.length)) * 100) + '%' }} /></div>
          <div className="muted small">{ready.length + ' ready · a new lesson each day'}</div>
        </div>
      </section>
      <div className="home-grid">
        <section>
          <h2 className="sec-h">Lessons</h2>
          <ol className="lesson-list" id="lessonList">
            {man.map((m) => {
              const L = registry.get(m.n), p = progress.peek(m.n), isR = !!L;
              let status, label, cls;
              if (!isR) { status = 'planned'; label = '📅 Coming ' + fmtDate(m.date); cls = 'planned'; }
              else if (p && p.complete) { status = 'complete'; label = '✓ Complete'; cls = 'complete'; }
              else if (!progress.unlocked(m.n)) { status = 'locked'; label = '🔒 Finish Lesson ' + (m.n - 1) + ' first'; cls = 'locked'; }
              else if (p && (p.maxSlide > 0 || p.quiz.attempts)) { status = 'progress'; label = p.quiz.passed ? '▶ Build exercise next' : '▶ Continue · slide ' + (p.slide + 1) + ' / ' + L.slides.length; cls = 'progress'; }
              else { status = 'open'; label = '▶ Start'; cls = 'open'; }
              return (
                <li key={m.n} className={'lcard-l ' + cls} data-n={m.n} data-status={status}>
                  <div className="lnum">{String(m.n)}</div>
                  <div className="lmain">
                    <h3>{m.title}</h3>
                    <p className="muted small">{isR ? (L.subtitle || '') : (m.summary || '')}</p>
                    {isR ? (
                      <div className="lmeta">
                        <span>{'🖼 ' + L.slides.length + ' slides'}</span>
                        <span>{'❓ ' + (L.quiz ? L.quiz.questions.length : 0) + ' quiz Qs'}</span>
                        {L.build ? <span>🛠 build exercise</span> : null}
                        {L.minutes ? <span>{'⏱ ~' + L.minutes + ' min'}</span> : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="lstat">
                    <span className={'lbadge ' + cls}>{label}</span>
                    {isR && status !== 'locked' ? <a className={'btn sm ' + (status === 'complete' ? 'ghost' : 'primary')} href={'#lesson/' + m.n}>{status === 'complete' ? 'Review' : status === 'progress' ? 'Continue' : 'Open'}</a> : null}
                    {isR && status === 'locked' ? <a className="peek small" href={'#lesson/' + m.n}>peek anyway</a> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <aside className="home-side">
          <div className="hcard glossary-card" role="button" tabIndex={0} id="homeGlossary" onClick={() => { location.hash = '#glossary'; }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = '#glossary'; } }}>
            <b>📖 Glossary</b><span className="muted small">{G.count() + ' terms, symbols and abbreviations — searchable, with drawings.'}</span><span className="lbadge open">Open</span>
          </div>
          <h2 className="sec-h">Practice scenarios</h2>
          <p className="muted small">The original two simulator challenges. They become the build exercises for Lessons 5 and 12 — you can try them any time.</p>
          {scen('seal', 5, '1 · Start/Stop motor with seal-in', 'START runs a conveyor motor, it keeps running, STOP always wins.')}
          {scen('horn', 12, '2 · Conveyor warning horn (TON)', 'Sound a 3-second horn before the conveyor starts.')}
          <button type="button" className="btn sm ghost reset" id="resetLessons" onBlur={() => setArmed(false)}
            onClick={() => { if (!armed) { setArmed(true); return; } setArmed(false); progress.reset(); onReset(); }}>
            {armed ? 'Tap again to reset your progress on this device' : 'Reset lesson progress'}
          </button>
        </aside>
      </div>
    </>
  );
}
