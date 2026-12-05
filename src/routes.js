/* Hash routes (unchanged from the plain-JS app, so every old link keeps working):
     #home (or empty)          lesson list
     #lesson/N                 lesson N slides (resumes the last slide)     #lesson/N/s/K  slide K (1-based number or slide id)
     #lesson/N/quiz            lesson N quiz                                 #lesson/N/build  build exercise in the simulator
     #glossary  #glossary/<id> full-page glossary
     #seal  #horn  #<scenario> practice scenarios (Learn › Quiz › Build) or a lesson scenario opened directly
   Hash routing works from a GitHub Pages subpath and from capacitor:// without server rewrites. */
export function parseHash(hash) {
  const raw = String(hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/');
  if (!raw || parts[0] === 'home') return { view: 'home' };
  if (parts[0] === 'glossary') return { view: 'glossary', focus: parts[1] ? decodeURIComponent(parts[1]) : undefined };
  if (parts[0] === 'lesson') {
    const n = parseInt(parts[1], 10);
    const step = parts[2] === 'quiz' ? 'quiz' : parts[2] === 'build' ? 'build' : 'slides';
    return { view: 'lesson', n, step, slideTok: parts[2] === 's' ? parts[3] : undefined };
  }
  return { view: 'scenario', id: parts[0] };
}

export const lessonHash = (n, step) => '#lesson/' + n + (!step || step === 'slides' ? '' : '/' + step);
export const slideHash = (n, i) => '#lesson/' + n + (i ? '/s/' + (i + 1) : '');
