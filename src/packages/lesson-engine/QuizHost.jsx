import React, { useLayoutEffect, useRef } from 'react';

/* Hosts the quiz engine (8 questions, 7 to pass) for one lesson. The engine renders its own cards into the mount;
   React only owns the mount, so answering never re-renders the page. */
export default function QuizHost({ quiz, bankId, hasQuiz, onFinish, onOpenSim, onReview }) {
  const ref = useRef(null);
  const cbs = useRef({}); cbs.current = { onFinish, onOpenSim, onReview };
  useLayoutEffect(() => {
    if (!hasQuiz) return;
    quiz.start(bankId, {
      mount: ref.current,
      onFinish: (r) => cbs.current.onFinish(r),
      onOpenSim: () => cbs.current.onOpenSim(),
      onReview: () => cbs.current.onReview(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankId]);
  return <div className="lquiz" id="lessonQuiz" ref={ref}>{hasQuiz ? null : <p>This lesson has no quiz.</p>}</div>;
}
