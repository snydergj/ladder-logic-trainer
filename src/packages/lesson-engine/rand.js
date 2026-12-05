/* Seedable randomness shared by the quiz (shuffles) and the pro tips. Tests seed it for repeatable runs. */
/* ---- randomness (seedable) ---- */
export const Rand = {
  fn: Math.random,
  next() { return Rand.fn(); },
  seed(n) { let a = (n >>> 0) || 1; Rand.fn = function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  unseed() { Rand.fn = Math.random; },
  shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Rand.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
};
