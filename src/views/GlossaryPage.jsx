import React, { useLayoutEffect, useRef } from 'react';
import { G } from '../course.js';

/* Full-page glossary (#glossary, #glossary/<id>). The searchable list itself is the shared glossary package's renderer. */
export default function GlossaryPage({ focus }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    ref.current.replaceChildren();
    G.renderInto(ref.current, { focus });
    window.scrollTo(0, 0);
  }, [focus]);
  return (
    <>
      <div className="gpage-head"><h2>📖 Glossary</h2><p className="muted">Every symbol, abbreviation and term used in the lessons, in plain English. Tap “see Lesson N” to jump to where it is taught.</p></div>
      <div className="gpage" ref={ref} />
    </>
  );
}
