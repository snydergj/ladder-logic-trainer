/* Storage adapter (architecture.md §2.4 rule 1): components never call localStorage directly.
   Interface: get(key) -> parsed JSON | null, set(key, value), remove(key), list() -> keys, subscribe(fn) -> unsubscribe.
   Web build: localStorage, with an in-memory fallback when storage is blocked (private mode, sandboxed frames).
   A native build (Capacitor Preferences / SQLite) or an IndexedDB adapter can implement the same five methods. */
function safeLocalStorage() {
  try { const ls = window.localStorage; const k = '__ll_probe__'; ls.setItem(k, '1'); ls.removeItem(k); return ls; } catch (_) { return null; }
}

export function createWebStorageAdapter(backend = safeLocalStorage()) {
  const mem = new Map();
  const subs = new Set();
  const notify = (key) => subs.forEach((fn) => { try { fn(key); } catch (e) { console.warn('storage subscriber', e); } });
  return {
    get(key) {
      let raw = null;
      if (backend) { try { raw = backend.getItem(key); } catch (_) { raw = null; } }
      if (raw == null && mem.has(key)) raw = mem.get(key);
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch (_) { return null; }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      mem.set(key, raw);
      if (backend) { try { backend.setItem(key, raw); } catch (_) { /* memory copy is kept */ } }
      notify(key);
    },
    remove(key) {
      mem.delete(key);
      if (backend) { try { backend.removeItem(key); } catch (_) {} }
      notify(key);
    },
    list() {
      const keys = new Set(mem.keys());
      if (backend) { try { for (let i = 0; i < backend.length; i++) keys.add(backend.key(i)); } catch (_) {} }
      return [...keys];
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

export const storage = createWebStorageAdapter();
