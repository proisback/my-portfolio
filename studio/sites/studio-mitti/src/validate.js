// The one place a brief is judged. Pure, no DOM: the same function would run
// on the server before anything is stored or emailed.
export const LIMITS = { name: [2, 80], email: [5, 120], plot: [3, 120], start: [1, 40], household: [20, 600] };
export const MIN_SECONDS = 3; // nobody fills five fields faster than this
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// values: { name, email, plot, start, household }; meta: { website (honeypot), seconds }
// Returns { ok, errors: { field: 'required' | 'short' | 'long' | 'format' }, spam, clean }.
export function validateBrief(values, meta = {}) {
  const errors = {};
  const clean = {};
  for (const [k, [min, max]] of Object.entries(LIMITS)) {
    const v = String(values[k] ?? '').trim();
    clean[k] = v;
    if (!v) errors[k] = 'required';
    else if (v.length > max) errors[k] = 'long';
    else if (k === 'email' && !EMAIL.test(v)) errors[k] = 'format';
    else if (v.length < min) errors[k] = 'short';
  }
  let spam = null;
  if (meta.website) spam = 'honeypot';
  else if (typeof meta.seconds === 'number' && meta.seconds < MIN_SECONDS) spam = 'fast';
  return { ok: !Object.keys(errors).length && !spam, errors, spam, clean };
}
