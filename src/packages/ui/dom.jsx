/* Small bridges between React and the imperative (DOM-building) parts. */
import React, { useLayoutEffect, useRef } from 'react';

/* Renders a trusted HTML string (lesson text after glossary linkify). Lesson text is authored in the repo, never user input. */
export function Html({ as: Tag = 'div', html, ...rest }) {
  return <Tag {...rest} dangerouslySetInnerHTML={{ __html: html || '' }} />;
}

/* Mounts a DOM node produced by `make()` (an SVG symbol, a widget). Re-created only when `deps` change. */
export function DomNode({ make, deps = [], as: Tag = 'div', ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = make();
    if (el && ref.current) ref.current.replaceChildren(el);
    return () => { if (ref.current) ref.current.replaceChildren(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <Tag ref={ref} {...rest} />;
}
