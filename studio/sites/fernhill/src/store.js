// Small versioned storage. Every call is wrapped, so private mode, a full
// disk or a blocked store only means nothing is remembered.
// Planner figures go to localStorage (no personal data, worth keeping for a
// return visit). The call form draft goes to sessionStorage (a name and an
// email should not outlive the tab).

const VERSION = 2;
const PREFIX = 'fernhill:';

function area(kind) {
  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch (err) {
    return null;
  }
}

export function load(key, kind = 'local') {
  try {
    const raw = area(kind)?.getItem(PREFIX + key);
    if (!raw) return null;
    const box = JSON.parse(raw);
    if (!box || box.v !== VERSION || typeof box.data !== 'object' || box.data === null) return null;
    return box.data;
  } catch (err) {
    return null;
  }
}

export function save(key, data, kind = 'local') {
  try {
    area(kind)?.setItem(PREFIX + key, JSON.stringify({ v: VERSION, at: Date.now(), data }));
  } catch (err) {
    /* nothing is remembered; the page still works */
  }
}

export function clear(key, kind = 'local') {
  try {
    area(kind)?.removeItem(PREFIX + key);
  } catch (err) {
    /* same */
  }
}
