// Drafts. Calculator numbers go to localStorage so a return visit finds them;
// the survey draft holds a name and a phone number, so it stays in
// sessionStorage and goes when the tab closes. Every call is wrapped: with
// storage blocked or full the page simply starts from the defaults.
const VERSION = 2;
const MAX_AGE = 60 * 24 * 60 * 60 * 1000; // 60 days

function make(area, key) {
  return {
    read() {
      try {
        const raw = area().getItem(key);
        if (!raw) return null;
        const d = JSON.parse(raw);
        if (!d || typeof d !== 'object' || d.v !== VERSION) return null;
        if (!(Date.now() - d.t < MAX_AGE)) return null;
        return d.data && typeof d.data === 'object' ? d.data : null;
      } catch { return null; }
    },
    write(data) {
      try { area().setItem(key, JSON.stringify({ v: VERSION, t: Date.now(), data })); } catch { /* storage unavailable */ }
    },
    clear() {
      try { area().removeItem(key); } catch { /* storage unavailable */ }
    },
  };
}

export const calcStore = make(() => localStorage, 'tapas-solar:estimate');
export const formStore = make(() => sessionStorage, 'tapas-solar:survey-draft');

export function debounce(fn, ms) {
  let t;
  const run = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  run.flush = (...args) => { clearTimeout(t); fn(...args); };
  return run;
}
