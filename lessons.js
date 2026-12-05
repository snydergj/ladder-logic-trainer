/* Ladder Lab — lesson engine: router, home (lesson list), slide-deck player, lesson quiz + build glue, progress.
   Lessons are data files in lessons/ registered through lessons/manifest.js (see curriculum/LESSON_FORMAT.md).
   Routes (location.hash):
     #home (or empty)          lesson list
     #lesson/N                 lesson N slides (resumes the last slide)     #lesson/N/s/K  slide K (1-based)
     #lesson/N/quiz            lesson N quiz                                 #lesson/N/build  build exercise in the simulator
     #glossary  #glossary/<id> full-page glossary
     #seal  #horn              practice scenarios (old Learn › Quiz › Build flow, unchanged)
   Exposes window.LadderLessons. Loaded after app.js, quiz.js, flow.js, widgets.js, glossary(-ui).js. */
(function () {
'use strict';
const C = window.LadderCore, Quiz = window.LadderQuiz, W = window.LadderWidgets, G = window.LadderGlossary;
if (!C) return;
const $ = C.$, $$ = C.$$;
const h = (t, props, ...kids) => {
  const e = document.createElement(t);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
};
const LK = (x) => (G ? G.linkify(x) : x);
const MANIFEST = () => window.LADDER_LESSON_MANIFEST || [];
const LESSONS = {};          // n -> lesson data (registered by lesson files)
const KEY = 'ladderlab.lessons.v1';
const PASS = 7 / 8;   // 8 questions, 7 to pass

/* ---------------- progress ---------------- */
let mem = null;
function loadProg() { try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (_) {} return mem || { lessons: {} }; }
let prog = loadProg();
function save() { mem = prog; try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (_) {} }
const lp = (n) => prog.lessons[n] || (prog.lessons[n] = { slide: 0, maxSlide: 0, slidesDone: false, quiz: { passed: false, best: 0, attempts: 0 }, build: { passed: false }, complete: false });
function updateComplete(n) {
  const L = LESSONS[n], p = lp(n);
  const was = p.complete;
  p.complete = !!(p.quiz.passed && (!L || !L.build || p.build.passed));
  if (p.complete && !was) p.completedAt = new Date().toISOString();
  save();
  return p.complete && !was;
}
const isReady = (n) => !!LESSONS[n];
const unlocked = (n) => n === 1 || !!(prog.lessons[n - 1] && prog.lessons[n - 1].complete);

/* ---------------- registration + loading ---------------- */
function register(L) {
  if (!L || !L.n || !Array.isArray(L.slides) || !L.slides.length) throw new Error('LadderLessons.register: lesson needs n and slides');
  LESSONS[L.n] = L;
  if (L.quiz && L.quiz.questions) {
    Quiz.registerBank('lesson-' + L.n, L.quiz.questions, {
      title: 'Quiz · Lesson ' + L.n, unlockText: L.build ? 'unlock the build exercise' : 'finish the lesson',
      passTitle: L.build ? '🎉 Passed — the build exercise is unlocked' : '🎉 Passed — lesson complete',
      passText: L.build ? 'Now build it for real in the simulator. The tutor will check your rung.' : 'Nice work. On to the next lesson.',
      failText: 'Look back over the slides, then retry — the questions and answers are reshuffled.',
      openLabel: L.build ? 'Open the build exercise →' : 'Back to the lessons →', reviewLabel: '← Back to the slides', backLabel: '← back to the slides'
    });
  }
  if (L.build && L.build.scenario && typeof L.build.scenario === 'object') C.registerScenario(scenarioFromData(L.n, L.build.scenario));
  return L;
}
/* Lesson build scenarios may be written as plain data:
     checks: [{ id, title, optional?, steps: [{ label, set:{TAG:true}, expect:{TAG:bool}, ms?, setup? }] }]
     solution / broken: compact rung arrays (same format as widgets) or functions returning a program. */
function scenarioFromData(n, d) {
  const D = C.dsl;
  const prog = (x) => (typeof x === 'function' ? x : Array.isArray(x) ? () => W.buildProgram(x) : undefined);
  const checks = d.checks.map((c) => Array.isArray(c.steps) && c.steps.length && !('expects' in c.steps[0])
    ? Object.assign({}, c, { steps: c.steps.map((st, k) => D.S(st.key || (c.id + '_' + (k + 1)), st.label, st.set || {},
        Object.keys(st.expect || {}).map((t) => D.E(t, st.expect[t])), Object.assign({}, st.ms != null ? { ms: st.ms } : {}, st.setup ? { setup: true } : {}))) })
    : c);
  const out = Object.assign({ lesson: n }, d, { checks, solution: prog(d.solution) });
  if (d.broken) out.broken = prog(d.broken);
  return out;
}
let loaded = false;
const loadedCbs = [];
function loadAll() {
  const ready = MANIFEST().filter((m) => m.status === 'ready' && m.file);
  let left = ready.length;
  const done = () => {
    loaded = true;
    ready.forEach((m) => { if (!LESSONS[m.n]) console.error('Lesson ' + m.n + ' (' + m.file + ') did not register itself'); });
    document.body.dataset.lessonsLoaded = '1';
    if (document.body.dataset.view === 'home') renderHome();
    loadedCbs.splice(0).forEach((f) => f());
  };
  if (!left) return done();
  ready.forEach((m) => {
    if (LESSONS[m.n]) { if (--left === 0) done(); return; }          // already included by a <script> tag
    const sc = document.createElement('script');
    sc.src = m.file;
    sc.onload = () => { if (--left === 0) done(); };
    sc.onerror = () => { console.error('Could not load ' + m.file); if (--left === 0) done(); };
    document.body.append(sc);
  });
}

/* ---------------- views ---------------- */
function setView(v) {
  const prev = document.body.dataset.view;
  document.body.dataset.view = v;
  if (prev === 'sim' && v !== 'sim') {
    if (C.isRunning()) C.setRunning(false);
    if (window.LadderLearn && window.LadderLearn.stopAll) window.LadderLearn.stopAll();
    const learn = $('#learnBody'); if (learn) learn.replaceChildren();
  }
  if (v !== 'lesson') { stopWidget(); const lb = $('#lessonBody'); if (lb) lb.replaceChildren(); }   // no stale slide/quiz DOM (ids) behind other views
  if (v !== 'sim') delete document.body.dataset.lesson;
  const sub = $('#subTitle');
  if (sub) sub.textContent = v === 'home' ? 'Learn PLC ladder logic · beginner course' : v === 'glossary' ? 'Glossary' : v === 'lesson' && cur ? 'Lesson ' + cur.n + ' · ' + cur.L.title : (C.SCENARIOS[C.getScenario()] || {}).title || '';
}

/* ---- home ---- */
function fmtDate(d) { try { return new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); } catch (_) { return d; } }
function renderHome() {
  const root = $('#homeBody'); root.replaceChildren();
  const man = MANIFEST();
  const ready = man.filter((m) => isReady(m.n));
  const done = ready.filter((m) => lp(m.n).complete).length;
  const nextUp = ready.find((m) => !lp(m.n).complete && unlocked(m.n));
  root.append(h('section', { class: 'home-hero' },
    h('div', {}, h('p', { class: 'kicker' }, 'Ladder Lab · beginner PLC course'),
      h('h2', {}, 'Learn ladder logic one small lesson at a time'),
      h('p', { class: 'muted' }, 'Each lesson is a short interactive slide deck — press the buttons and watch what happens — then a quick quiz, then you build it yourself in the simulator. Tap any underlined word for a plain-English definition.'),
      h('div', { class: 'home-cta' },
        nextUp ? h('a', { class: 'btn primary', href: '#lesson/' + nextUp.n, id: 'homeContinue' }, (lp(nextUp.n).maxSlide > 0 ? 'Continue' : 'Start') + ' Lesson ' + nextUp.n + ' →') : null,
        h('button', { type: 'button', class: 'btn', onclick: () => G.openPanel() }, '📖 Open the glossary'))),
    h('div', { class: 'home-meter' }, h('div', { class: 'meter-num' }, h('b', { id: 'homeDone' }, String(done)), ' / ', String(man.length)), h('div', { class: 'muted small' }, 'lessons complete'),
      h('div', { class: 'meter' }, h('i', { style: 'width:' + Math.round((done / Math.max(1, man.length)) * 100) + '%' })),
      h('div', { class: 'muted small' }, ready.length + ' ready · a new lesson each day'))));
  const list = h('ol', { class: 'lesson-list', id: 'lessonList' });
  man.forEach((m) => {
    const L = LESSONS[m.n], p = prog.lessons[m.n], ready = !!L;
    let status, label, cls;
    if (!ready) { status = 'planned'; label = '📅 Coming ' + fmtDate(m.date); cls = 'planned'; }
    else if (p && p.complete) { status = 'complete'; label = '✓ Complete'; cls = 'complete'; }
    else if (!unlocked(m.n)) { status = 'locked'; label = '🔒 Finish Lesson ' + (m.n - 1) + ' first'; cls = 'locked'; }
    else if (p && (p.maxSlide > 0 || p.quiz.attempts)) { status = 'progress'; label = p.quiz.passed ? '▶ Build exercise next' : '▶ Continue · slide ' + (p.slide + 1) + ' / ' + L.slides.length; cls = 'progress'; }
    else { status = 'open'; label = '▶ Start'; cls = 'open'; }
    const li = h('li', { class: 'lcard-l ' + cls, 'data-n': m.n, 'data-status': status },
      h('div', { class: 'lnum' }, String(m.n)),
      h('div', { class: 'lmain' }, h('h3', {}, m.title), h('p', { class: 'muted small' }, ready ? (L.subtitle || '') : (m.summary || '')),
        ready ? h('div', { class: 'lmeta' }, h('span', {}, '🖼 ' + L.slides.length + ' slides'), h('span', {}, '❓ ' + (L.quiz ? L.quiz.questions.length : 0) + ' quiz Qs'), L.build ? h('span', {}, '🛠 build exercise') : null, L.minutes ? h('span', {}, '⏱ ~' + L.minutes + ' min') : null) : null),
      h('div', { class: 'lstat' }, h('span', { class: 'lbadge ' + cls }, label),
        ready && status !== 'locked' ? h('a', { class: 'btn sm ' + (status === 'complete' ? 'ghost' : 'primary'), href: '#lesson/' + m.n }, status === 'complete' ? 'Review' : status === 'progress' ? 'Continue' : 'Open') : null,
        ready && status === 'locked' ? h('a', { class: 'peek small', href: '#lesson/' + m.n }, 'peek anyway') : null));
    list.append(li);
  });
  const scen = (id, n, title, desc) => h('a', { class: 'hcard', href: '#' + id, 'data-scn': id }, h('b', {}, title), h('span', { class: 'muted small' }, desc), h('span', { class: 'lbadge open' }, 'Lesson ' + n + ' build'));
  root.append(h('div', { class: 'home-grid' },
    h('section', {}, h('h2', { class: 'sec-h' }, 'Lessons'), list),
    h('aside', { class: 'home-side' },
      h('div', { class: 'hcard glossary-card', role: 'button', tabindex: '0', id: 'homeGlossary', onclick: () => { location.hash = '#glossary'; } },
        h('b', {}, '📖 Glossary'), h('span', { class: 'muted small' }, G.count() + ' terms, symbols and abbreviations — searchable, with drawings.'), h('span', { class: 'lbadge open' }, 'Open')),
      h('h2', { class: 'sec-h' }, 'Practice scenarios'),
      h('p', { class: 'muted small' }, 'The original two simulator challenges. They become the build exercises for Lessons 5 and 12 — you can try them any time.'),
      scen('seal', 5, '1 · Start/Stop motor with seal-in', 'START runs a conveyor motor, it keeps running, STOP always wins.'),
      scen('horn', 12, '2 · Conveyor warning horn (TON)', 'Sound a 3-second horn before the conveyor starts.'),
      h('button', { type: 'button', class: 'btn sm ghost reset', id: 'resetLessons', onclick: () => { if (window.confirm('Reset your lesson progress on this device?')) { prog = { lessons: {} }; save(); renderHome(); } } }, 'Reset lesson progress'))));
}

/* ---- glossary page ---- */
function renderGlossaryPage(focus) {
  const root = $('#glossaryBody');
  root.replaceChildren(h('div', { class: 'gpage-head' }, h('h2', {}, '📖 Glossary'), h('p', { class: 'muted' }, 'Every symbol, abbreviation and term used in the lessons, in plain English. Tap “see Lesson N” to jump to where it is taught.')));
  const mount = h('div', { class: 'gpage' }); root.append(mount);
  G.renderInto(mount, { focus });
}

/* ---- lesson: slides ---- */
let cur = null;      // { n, L, i, widget }
function stopWidget() { if (cur && cur.widget) { try { cur.widget.stop(); } catch (_) {} cur.widget = null; } }
function lessonHeader(L, step) {
  const p = lp(L.n);
  const stepBtn = (k, label, num) => {
    const locked = k === 'build' && !p.quiz.passed;
    const doneK = k === 'slides' ? p.slidesDone : k === 'quiz' ? p.quiz.passed : p.build.passed;
    return h('li', {}, h('button', { type: 'button', 'data-step': k, class: (k === step ? 'active ' : '') + (doneK && k !== step ? 'done ' : '') + (locked ? 'locked' : ''), 'aria-current': k === step ? 'step' : 'false', 'aria-disabled': locked ? 'true' : 'false',
      title: locked ? 'Pass the quiz (7 of 8) to unlock the build exercise' : '', onclick: () => go(L.n, k) }, h('i', {}, doneK && k !== step ? '✓' : num), h('span', {}, label)));
  };
  const steps = [stepBtn('slides', 'Slides', '1'), h('li', { class: 'sep', 'aria-hidden': 'true' }, '›'), stepBtn('quiz', 'Quiz', '2')];
  if (L.build) steps.push(h('li', { class: 'sep', 'aria-hidden': 'true' }, '›'), stepBtn('build', 'Build', '3'));
  return h('div', { class: 'lesson-top' },
    h('a', { href: '#home', class: 'back' }, '← Lessons'),
    h('div', { class: 'lt-title' }, h('span', { class: 'kicker' }, 'Lesson ' + L.n + (p.complete ? ' · ✓ complete' : '')), h('h2', {}, L.title)),
    h('ol', { class: 'stepper lstepper', id: 'lessonStepper', 'aria-label': 'Lesson progress' }, steps));
}
function go(n, step) {
  if (step === 'build' && !lp(n).quiz.passed) { C.toast('🔒 Pass the quiz (7 of 8) to unlock the build exercise.'); return; }
  location.hash = '#lesson/' + n + (step === 'slides' ? '' : '/' + step);
}
function cardList(title, items, cls) {
  if (!items || !items.length) return null;
  return h('div', { class: 'scard ' + cls }, h('h4', {}, title), h('ul', {}, items.map((t) => h('li', { html: LK(t) }))));
}
/* "Field note" callout: a short real-world aside. spec = { title, html, link?: { href, text } }. Data-driven, no state. */
function fieldNoteBox(f, slideId) {
  return h('aside', { class: 'fieldnote', 'data-fieldnote': slideId || '', role: 'note', 'aria-label': f.title },
    h('h4', {}, '🛠 ', f.title), h('div', { class: 'fn-body', html: LK(f.html) }),
    f.link ? h('p', { class: 'fn-more' }, 'More: ', h('a', { href: f.link.href, target: '_blank', rel: 'noopener' }, f.link.text)) : (f.more ? h('p', { class: 'fn-more', html: LK(f.more) }) : null));
}
function renderSlide(L, i) {
  stopWidget();
  const S = L.slides[i], N = L.slides.length;
  const view = $('#lessonBody');
  view.replaceChildren(lessonHeader(L, 'slides'));
  // trail: the program "builds up" one concept per slide
  const trail = h('ol', { class: 'trail', 'aria-label': 'What this lesson builds, step by step' });
  L.slides.forEach((x, k) => { if (x.short && x.trail !== false) trail.append(h('li', { class: k < i ? 'past' : k === i ? 'now' : 'next' }, h('button', { type: 'button', onclick: () => show(k), tabindex: '-1' }, x.short))); });
  const head = h('header', { class: 'slide-head' },
    h('div', { class: 'slide-kicker' }, h('span', {}, 'Slide ' + (i + 1) + ' of ' + N), S.short ? h('span', { class: 'kchip' }, S.short) : null),
    h('div', { class: 'slide-titlerow' }, S.symbol ? h('div', { class: 'slide-sym' }, window.LadderSymbols.svg(S.symbol)) : null,
      h('div', {}, h('h3', { class: 'slide-title', html: LK(S.title) }),
        S.abbr && S.abbr.length ? h('div', { class: 'abbrs' }, S.abbr.map(([a, full]) => {
          const g = G && G.get(a);
          return g ? h('button', { type: 'button', class: 'abbr gl', 'data-term': g.id }, h('b', {}, a), ' = ' + full) : h('span', { class: 'abbr' }, h('b', {}, a), ' = ' + full);
        })) : null)));
  const text = h('div', { class: 'slide-text' },
    S.lead ? h('p', { class: 'lead', html: LK(S.lead) }) : null,
    S.body ? h('div', { class: 'sbody', html: LK(S.body) }) : null,
    h('div', { class: 'scards' },
      S.usedFor ? h('div', { class: 'scard used' }, h('h4', {}, '🔧 What it’s used for'), h('p', { html: LK(S.usedFor) })) : null,
      S.analogy ? h('div', { class: 'scard analogy' }, h('h4', {}, '🏠 Real-world analogy'), h('p', { html: LK(S.analogy) })) : null,
      cardList('✓ Do', S.dos, 'dos'), cardList('✗ Don’t', S.donts, 'donts'),
      S.keyPoints ? cardList('🧠 Remember', S.keyPoints, 'keys') : null),
    S.terms && S.terms.length ? h('div', { class: 'sterms' }, h('span', { class: 'muted small' }, 'Words on this slide: '), S.terms.map((id) => { const g = G.get(id); return g ? h('button', { type: 'button', class: 'gl tchip', 'data-term': g.id }, g.term) : h('span', { class: 'gl gl-missing' }, id); })) : null,
    S.fieldNote ? fieldNoteBox(S.fieldNote, S.id) : null,
    S.note ? h('p', { class: 'snote muted small', html: LK(S.note) }) : null);
  let wbox = null;
  if (S.widget) {
    try { cur.widget = W.create(S.widget); wbox = h('div', { class: 'slide-widget' }, h('div', { class: 'wlabel' }, '🖐 Try it'), cur.widget.el); }
    catch (e) { console.error('Slide ' + (i + 1) + ' widget failed:', e); }
  }
  const slide = h('article', { class: 'slide t-' + (S.type || 'concept') + (wbox ? ' has-widget' : ''), 'data-slide': i + 1, 'data-id': S.id || '' , 'aria-roledescription': 'slide', 'aria-label': (i + 1) + ' of ' + N + ': ' + (S.short || '') }, head, h('div', { class: 'slide-main' }, text, wbox));
  const dots = h('div', { class: 'dots', role: 'tablist', 'aria-label': 'Slides' }, L.slides.map((x, k) => h('button', { type: 'button', role: 'tab', class: 'dot' + (k === i ? ' on' : k <= lp(L.n).maxSlide ? ' seen' : ''), 'aria-label': 'Go to slide ' + (k + 1), 'aria-selected': k === i ? 'true' : 'false', onclick: () => show(k) })));
  const last = i === N - 1;
  const nav = h('nav', { class: 'deck-nav', 'aria-label': 'Slide navigation' },
    h('button', { type: 'button', class: 'btn', id: 'slidePrev', disabled: i === 0, onclick: () => show(i - 1), 'aria-label': 'Previous slide' }, '‹ Back'),
    h('div', { class: 'deck-mid' }, dots, h('span', { class: 'counter', id: 'slideCounter' }, (i + 1) + ' / ' + N)),
    last ? h('button', { type: 'button', class: 'btn primary', id: 'slideNext', onclick: () => go(L.n, 'quiz') }, 'Take the quiz →')
      : h('button', { type: 'button', class: 'btn primary', id: 'slideNext', onclick: () => show(i + 1), 'aria-label': 'Next slide' }, 'Next ›'));
  const stage = h('div', { class: 'deck-stage', id: 'deckStage' }, slide);
  view.append(h('div', { class: 'deck', id: 'deck', 'data-lesson': L.n, 'data-slide': i + 1 }, trail, stage, nav));
  bindSwipe(stage);
  if (cur.widget) cur.widget.start();
}
function slideIndex(L, tok) {
  if (tok == null || tok === '') return 0;
  const n = parseInt(tok, 10);
  if (String(n) === String(tok) && n > 0) return n - 1;
  const i = L.slides.findIndex((s) => s.id === tok);
  return i >= 0 ? i : 0;
}
function show(i) {
  if (!cur) return;
  const N = cur.L.slides.length;
  i = Math.max(0, Math.min(N - 1, i));
  cur.i = i;
  const p = lp(cur.n); p.slide = i; p.maxSlide = Math.max(p.maxSlide || 0, i); if (i === N - 1) p.slidesDone = true; save();
  try { history.replaceState(null, '', '#lesson/' + cur.n + (i ? '/s/' + (i + 1) : '')); } catch (_) {}
  renderSlide(cur.L, i);
  const top = $('#lessonView'); if (top && top.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
}
function bindSwipe(el) {
  let x0 = null, y0 = 0, t0 = 0;
  const interactive = (t) => t.closest && t.closest('button, a, input, label, select, .flippable, .pb, .switch, .gl');
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || interactive(e.target)) { x0 = null; return; } x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
  el.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - t0 < 900) show(cur.i + (dx < 0 ? 1 : -1));
  });
  el.addEventListener('pointercancel', () => { x0 = null; });
}
document.addEventListener('keydown', (e) => {
  if (document.body.dataset.view !== 'lesson' || !cur || cur.step !== 'slides') return;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.body.classList.contains('gpanel-open')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); if (cur.i < cur.L.slides.length - 1) show(cur.i + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(cur.i - 1); }
  else if (e.key === 'Home') { e.preventDefault(); show(0); }
  else if (e.key === 'End') { e.preventDefault(); show(cur.L.slides.length - 1); }
});

/* ---- lesson: quiz ---- */
function renderLessonQuiz(L) {
  stopWidget();
  const view = $('#lessonBody');
  const mount = h('div', { class: 'lquiz', id: 'lessonQuiz' });
  view.replaceChildren(lessonHeader(L, 'quiz'), mount);
  if (!L.quiz) { mount.append(h('p', {}, 'This lesson has no quiz.')); return; }
  Quiz.start('lesson-' + L.n, {
    mount,
    onFinish: (r) => { const p = lp(L.n); p.quiz.attempts++; p.quiz.best = Math.max(p.quiz.best || 0, r.score); if (r.passed) p.quiz.passed = true; save(); updateComplete(L.n);
      const st = $('#lessonStepper'); if (st) st.replaceWith(lessonHeader(L, 'quiz').querySelector('ol')); },
    onOpenSim: () => { if (L.build) go(L.n, 'build'); else location.hash = '#home'; },
    onReview: () => { location.hash = '#lesson/' + L.n; }
  });
}

/* ---- lesson: build (opens the simulator with lesson context) ---- */
function buildScenarioId(L) { const b = L.build; return typeof b.scenario === 'string' ? b.scenario : b.scenario.id; }
function renderLessonBar(L, justPassed) {
  const bar = $('#lessonBar'); if (!bar) return;
  const p = lp(L.n);
  const nextM = MANIFEST().find((m) => m.n === L.n + 1);
  bar.replaceChildren(
    h('a', { href: '#lesson/' + L.n, class: 'btn sm ghost', id: 'lbBack' }, '← Slides'),
    h('div', { class: 'lb-t' }, h('span', { class: 'kicker' }, 'Lesson ' + L.n + ' · build exercise'), h('b', { html: LK(L.build.title || L.title) })),
    p.build.passed ? h('span', { class: 'lbadge complete', id: 'lbDone' }, justPassed ? '🎉 Lesson complete!' : '✓ Passed') : h('span', { class: 'lbadge progress' }, 'Build it, then press “Grade my circuit”'),
    p.build.passed ? (nextM && isReady(nextM.n) ? h('a', { href: '#lesson/' + nextM.n, class: 'btn sm primary' }, 'Next: Lesson ' + nextM.n + ' →')
      : h('a', { href: '#home', class: 'btn sm primary' }, nextM ? 'Lesson ' + nextM.n + ' arrives ' + fmtDate(nextM.date) + ' · back to lessons' : 'Back to lessons')) : null);
}
function openBuild(L) {
  const id = buildScenarioId(L);
  if (!C.SCENARIOS[id]) { console.error('Lesson ' + L.n + ' build scenario "' + id + '" is not registered'); return; }
  C.lessonCtx = { n: L.n, scenario: id };
  setView('sim');
  document.body.dataset.lesson = String(L.n);
  C.setScenario(id, { noHash: true });
  $('#subTitle').textContent = 'Lesson ' + L.n + ' · build exercise';
  if (L.build.intro) { const b = $('#briefBody'); b.innerHTML = LK(L.build.intro) + b.innerHTML; }
  renderLessonBar(L, false);
  window.scrollTo(0, 0);
}
C.hooks.onGraded = (r) => {
  const ctx = C.lessonCtx;
  if (!ctx || document.body.dataset.view !== 'sim' || r.scenario !== ctx.scenario) return;
  const L = LESSONS[ctx.n]; if (!L) return;
  if (r.ok) {
    const p = lp(L.n); const first = !p.build.passed; p.build.passed = true; save();
    const newly = updateComplete(L.n);
    renderLessonBar(L, newly || first);
    if (newly) C.toast('🎉 Lesson ' + L.n + ' complete!');
  }
};

/* ---------------- router ---------------- */
function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/');
  G && G.closePop();
  if (!raw || parts[0] === 'home') { C.lessonCtx = null; setView('home'); cur = null; renderHome(); return; }
  if (parts[0] === 'glossary') { C.lessonCtx = null; setView('glossary'); cur = null; renderGlossaryPage(parts[1]); window.scrollTo(0, 0); return; }
  if (parts[0] === 'lesson') {
    if (!loaded) { loadedCbs.push(route); return; }
    const n = parseInt(parts[1], 10), L = LESSONS[n];
    if (!L) { C.toast(MANIFEST().some((m) => m.n === n) ? 'Lesson ' + n + ' is not ready yet — it arrives on its date.' : 'No such lesson.'); location.replace('#home'); return; }
    const step = parts[2] === 'quiz' ? 'quiz' : parts[2] === 'build' ? 'build' : 'slides';
    if (step === 'build') {
      if (!L.build) { location.replace('#lesson/' + n); return; }
      if (!lp(n).quiz.passed) { C.toast('🔒 Pass the quiz (7 of 8) to unlock the build exercise.'); location.replace('#lesson/' + n + '/quiz'); return; }
      cur = { n, L, i: lp(n).slide || 0, widget: null, step }; openBuild(L); return;
    }
    C.lessonCtx = null;
    stopWidget();
    const i = parts[2] === 's' ? slideIndex(L, parts[3]) : (lp(n).slide || 0);
    cur = { n, L, i: 0, widget: null, step };
    setView('lesson');
    if (step === 'quiz') renderLessonQuiz(L); else show(i);
    window.scrollTo(0, 0);
    return;
  }
  if (C.SCENARIOS[parts[0]]) {        // practice scenario (or a lesson scenario opened directly)
    const id = parts[0], wasLesson = !!C.lessonCtx;
    C.lessonCtx = null; cur = null;
    setView('sim');
    if (C.getScenario() !== id || wasLesson) C.setScenario(id, { noHash: true });
    $('#subTitle').textContent = C.SCENARIOS[id].title;
    return;
  }
  location.replace('#home');
}
C.hooks.ownsHash = true;
window.addEventListener('hashchange', route);

function boot() {
  const gb = $('#glossBtn'); if (gb) gb.addEventListener('click', () => G.openPanel());
  loadAll();
  route();
}
if (C.ready) boot(); else C.hooks.onReady = boot;

window.LadderLessons = {
  register, lessons: () => Object.keys(LESSONS).map(Number).sort((a, b) => a - b), get: (n) => LESSONS[n], manifest: MANIFEST,
  progress: () => JSON.parse(JSON.stringify(prog)), resetProgress() { prog = { lessons: {} }; save(); },
  isLoaded: () => loaded, onLoaded: (f) => (loaded ? f() : loadedCbs.push(f)),
  current: () => (cur ? { n: cur.n, slide: cur.i + 1, step: cur.step, total: cur.L.slides.length } : null),
  show, widget: () => (cur ? cur.widget : null), route, PASS
};
})();
