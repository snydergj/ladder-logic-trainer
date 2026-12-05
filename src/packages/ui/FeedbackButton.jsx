import React, { useState } from 'react';
import CONFIG from '../../config.json';

/* "Report an issue" (style guide v1.1 §10). Built now, rendered only when config.json feedback.enabled is true.
   Submissions go to the shared worker in feedback.endpoint; no GitHub token ever ships in this app. */
export default function FeedbackButton({ lesson, step, slide }) {
  const F = CONFIG.feedback || {};
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('idle');
  if (!F.enabled) return null;
  const submit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setStatus('sending');
    try {
      if (F.endpoint) {
        const res = await fetch(F.endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ course: F.course, lessonId: lesson ? 'lesson-' + String(lesson).padStart(2, '0') : '', lessonNumber: lesson || '', step: step || '', slide: slide || '',
            pageUrl: window.location.href, browser: navigator.userAgent, comment: comment.trim(), testerName: name.trim() }),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      }
      setStatus('sent'); setComment('');
    } catch (_) { setStatus('error'); }
  };
  return (
    <div className="feedback">
      <button type="button" className="btn sm ghost" id="reportIssue" aria-expanded={open} onClick={() => { setOpen(!open); setStatus('idle'); }}>Report an issue</button>
      {open && (
        <form className="feedback-form" onSubmit={submit}>
          <label>What went wrong?<textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} required /></label>
          <label>Your name (optional)<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button type="submit" className="btn sm primary" disabled={status === 'sending'}>Send</button>
          {status === 'sent' && <span className="muted small"> Thanks — sent.</span>}
          {status === 'error' && <span className="muted small"> Could not send. Try again later.</span>}
        </form>
      )}
    </div>
  );
}
