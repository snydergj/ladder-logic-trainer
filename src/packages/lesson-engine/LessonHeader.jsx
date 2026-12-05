import React from 'react';
import FeedbackButton from '../ui/FeedbackButton.jsx';

/* Lesson header: back link, title and the Slides › Quiz › Build stepper. p = this lesson's progress record. */
export default function LessonHeader({ L, p, step, go, slide }) {
  const stepBtn = (k, label, num) => {
    const locked = k === 'build' && !p.quiz.passed;
    const doneK = k === 'slides' ? p.slidesDone : k === 'quiz' ? p.quiz.passed : p.build.passed;
    return (
      <li key={k}>
        <button type="button" data-step={k} className={((k === step ? 'active ' : '') + (doneK && k !== step ? 'done ' : '') + (locked ? 'locked' : '')) || undefined}
          aria-current={k === step ? 'step' : 'false'} aria-disabled={locked ? 'true' : 'false'}
          title={locked ? 'Pass the quiz (7 of 8) to unlock the build exercise' : ''} onClick={() => go(L.n, k)}>
          <i>{doneK && k !== step ? '✓' : num}</i><span>{label}</span>
        </button>
      </li>
    );
  };
  return (
    <div className="lesson-top">
      <a href="#home" className="back">← Lessons</a>
      <div className="lt-title"><span className="kicker">{'Lesson ' + L.n + (p.complete ? ' · ✓ complete' : '')}</span><h2>{L.title}</h2></div>
      <ol className="stepper lstepper" id="lessonStepper" aria-label="Lesson progress">
        {stepBtn('slides', 'Slides', '1')}
        <li className="sep" aria-hidden="true">›</li>
        {stepBtn('quiz', 'Quiz', '2')}
        {L.build ? <li className="sep" aria-hidden="true">›</li> : null}
        {L.build ? stepBtn('build', 'Build', '3') : null}
      </ol>
      <FeedbackButton lesson={L.n} step={step} slide={slide} />
    </div>
  );
}
