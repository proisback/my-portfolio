// Drafts: what the visitor typed, kept in this browser so a reload, a closed
// tab or a dead battery does not lose it. Versioned, dated, and every call is
// wrapped: private mode, a full disk or corrupt data must never break the page.
const KEY = 'studio-mitti:draft';
const V = 2;
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

export function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (!d || typeof d !== 'object' || d.v !== V || typeof d.t !== 'number' || Date.now() - d.t > MAX_AGE) return {};
    return d;
  } catch { return {}; }
}

export function saveDraft(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadDraft(), ...patch, v: V, t: Date.now() })); } catch { /* storage is optional */ }
}

export function later(fn, ms = 250) {
  let t;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}
