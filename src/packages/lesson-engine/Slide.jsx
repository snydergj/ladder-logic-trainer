import React, { useLayoutEffect, useRef } from 'react';
import { Html, DomNode } from '../ui/dom.jsx';

/* One slide. Text fields may hold <b>/<i>/<code> and [[glossary links]] (linkify = LK).
   The interactive widget is created imperatively (WidgetHost) so its 50 ms scan never re-renders React. */
function CardList({ title, items, cls, LK }) {
  if (!items || !items.length) return null;
  return <div className={'scard ' + cls}><h4>{title}</h4><ul>{items.map((t, k) => <Html as="li" key={k} html={LK(t)} />)}</ul></div>;
}
/* "Field note" callout: a short real-world aside. spec = { title, html, link?: { href, text }, more? } */
function FieldNote({ f, slideId, LK }) {
  return (
    <aside className="fieldnote" data-fieldnote={slideId || ''} role="note" aria-label={f.title}>
      <h4>{'🛠 '}{f.title}</h4>
      <Html className="fn-body" html={LK(f.html)} />
      {f.link ? <p className="fn-more">{'More: '}<a href={f.link.href} target="_blank" rel="noopener">{f.link.text}</a></p>
        : (f.more ? <Html as="p" className="fn-more" html={LK(f.more)} /> : null)}
    </aside>
  );
}

/* Widget host: create on mount, start, stop + remove on unmount. onWidget(w|null) reports it for the test hooks. */
function WidgetHost({ spec, create, onWidget, slideNo }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    let w = null;
    try { w = create(spec); ref.current.append(w.el); } catch (e) { console.error('Slide ' + slideNo + ' widget failed:', e); w = null; }
    onWidget && onWidget(w);
    if (w) w.start();
    return () => { if (w) { try { w.stop(); } catch (_) {} w.el.remove(); } onWidget && onWidget(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec]);
  // The widget element is appended after the label; React never re-renders this box, so the widget DOM is left alone.
  return <div className="slide-widget" ref={ref}><div className="wlabel">🖐 Try it</div></div>;
}

export default function Slide({ S, i, N, LK, glossary, symbols, createWidget, onWidget }) {
  const G = glossary;
  const hasWidget = !!S.widget;
  return (
    <article className={'slide t-' + (S.type || 'concept') + (hasWidget ? ' has-widget' : '')} data-slide={i + 1} data-id={S.id || ''}
      aria-roledescription="slide" aria-label={(i + 1) + ' of ' + N + ': ' + (S.short || '')}>
      <header className="slide-head">
        <div className="slide-kicker"><span>{'Slide ' + (i + 1) + ' of ' + N}</span>{S.short ? <span className="kchip">{S.short}</span> : null}</div>
        <div className="slide-titlerow">
          {S.symbol ? <DomNode className="slide-sym" make={() => symbols.svg(S.symbol)} deps={[S.symbol]} /> : null}
          <div>
            <Html as="h3" className="slide-title" html={LK(S.title)} />
            {S.abbr && S.abbr.length ? (
              <div className="abbrs">{S.abbr.map(([a, full], k) => {
                const g = G.get(a);
                return g ? <button key={k} type="button" className="abbr gl" data-term={g.id}><b>{a}</b>{' = ' + full}</button>
                  : <span key={k} className="abbr"><b>{a}</b>{' = ' + full}</span>;
              })}</div>
            ) : null}
          </div>
        </div>
      </header>
      <div className="slide-main">
        <div className="slide-text">
          {S.lead ? <Html as="p" className="lead" html={LK(S.lead)} /> : null}
          {S.body ? <Html className="sbody" html={LK(S.body)} /> : null}
          <div className="scards">
            {S.usedFor ? <div className="scard used"><h4>🔧 What it’s used for</h4><Html as="p" html={LK(S.usedFor)} /></div> : null}
            {S.analogy ? <div className="scard analogy"><h4>🏠 Real-world analogy</h4><Html as="p" html={LK(S.analogy)} /></div> : null}
            <CardList title="✓ Do" items={S.dos} cls="dos" LK={LK} />
            <CardList title="✗ Don’t" items={S.donts} cls="donts" LK={LK} />
            {S.keyPoints ? <CardList title="🧠 Remember" items={S.keyPoints} cls="keys" LK={LK} /> : null}
          </div>
          {S.terms && S.terms.length ? (
            <div className="sterms"><span className="muted small">Words on this slide: </span>{S.terms.map((id) => {
              const g = G.get(id);
              return g ? <button key={id} type="button" className="gl tchip" data-term={g.id}>{g.term}</button> : <span key={id} className="gl gl-missing">{id}</span>;
            })}</div>
          ) : null}
          {S.fieldNote ? <FieldNote f={S.fieldNote} slideId={S.id} LK={LK} /> : null}
          {S.note ? <Html as="p" className="snote muted small" html={LK(S.note)} /> : null}
        </div>
        {hasWidget ? <WidgetHost spec={S.widget} create={createWidget} onWidget={onWidget} slideNo={i + 1} /> : null}
      </div>
    </article>
  );
}
