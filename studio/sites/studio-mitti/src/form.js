// Project brief form: carries the estimate over, keeps a draft, validates on
// blur and on submit with one function, simulates the send, then shows the
// brief as a printable sheet. Nothing leaves the browser.
import { inr, inrWords } from './estimate.js';
import { validateBrief, LIMITS } from './validate.js';
import { loadDraft, saveDraft, later } from './store.js';

const RUPEE = '\u20b9';
const KEYS = { 'f-name': 'name', 'f-email': 'email', 'f-plot': 'plot', 'f-start': 'start', 'f-home': 'household' };

export function initForm(estimator) {
  const form = document.getElementById('brief-form');
  const brief = document.getElementById('brief');
  if (!form || !brief) return null;
  form.noValidate = true;
  const loadedAt = Date.now();

  const fields = Object.keys(KEYS).map((id) => document.getElementById(id));
  const honeypot = document.getElementById('f-website');
  const errsum = document.getElementById('errsum');
  const errTitle = document.getElementById('errsum-title');
  const errList = document.getElementById('errsum-list');
  const send = document.getElementById('send');
  const sendLabel = send.querySelector('.btn__label');
  const idleLabel = sendLabel.textContent;
  const count = document.getElementById('f-home-count');
  const home = document.getElementById('f-home');
  const carriedList = document.getElementById('carried-list');
  const carriedNone = document.getElementById('carried-none');
  const carriedEdited = document.getElementById('carried-edited');
  let carried = null;

  const values = () => Object.fromEntries(fields.map((f) => [KEYS[f.id], f.value]));
  const judge = () => validateBrief(values(), { website: honeypot.value, seconds: (Date.now() - loadedAt) / 1000 });

  /* ---- draft: saved as typed, restored on load ---- */
  const persist = later(() => saveDraft({ brief: values() }));
  function fill(v) {
    if (!v || typeof v !== 'object') return;
    fields.forEach((f) => {
      const x = v[KEYS[f.id]];
      if (typeof x !== 'string') return;
      if (f.tagName === 'SELECT') { if ([...f.options].some((o) => o.value === x || o.text === x)) f.value = x; }
      else f.value = x.slice(0, LIMITS[KEYS[f.id]][1]);
    });
  }
  fill(loadDraft().brief);

  /* ---- estimate carried over ---- */
  estimator.onChange((state) => {
    if (!state) return;
    const { input, e } = state;
    carriedList.hidden = !e.ok;
    carriedNone.hidden = e.ok;
    carriedEdited.hidden = !(e.ok && state.edited);
    if (!e.ok) { carried = null; return; }
    const L = estimator.labels;
    carried = {
      what: `${inr(e.area)} sq ft, ${L.TYPES[input.type].toLowerCase()}, ${L.FINISHES[input.finish]} finish`,
      type: L.TYPES[input.type],
      city: L.CITIES[input.city],
      range: `${RUPEE}${inrWords(e.low)} to ${RUPEE}${inrWords(e.high)}`,
      months: `${e.months[0]} to ${e.months[1]} months`,
      edited: !!state.edited,
    };
    for (const k of ['what', 'city', 'range', 'months']) form.querySelector(`[data-c="${k}"]`).textContent = carried[k];
  });

  /* ---- validation: one judge, messages from the markup ---- */
  function message(f, result) {
    const code = result.errors[KEYS[f.id]];
    if (!code) return '';
    if (code === 'format') return f.dataset.format;
    if (code === 'short') return f.dataset.short || f.dataset.required;
    if (code === 'long') return errsum.dataset.long;
    return f.dataset.required;
  }
  function check(f, result = judge()) {
    const msg = message(f, result);
    const err = document.getElementById(f.id + '-err');
    if (msg) {
      err.textContent = msg;
      err.hidden = false;
      f.setAttribute('aria-invalid', 'true');
    } else {
      err.hidden = true;
      f.removeAttribute('aria-invalid');
    }
    return msg;
  }
  fields.forEach((f) => {
    f.addEventListener('blur', () => { if (f.value.trim() || f.getAttribute('aria-invalid')) check(f); });
    // input also fires for paste and autofill, so both are checked and saved
    f.addEventListener('input', () => { persist(); if (f.getAttribute('aria-invalid')) check(f); });
    f.addEventListener('change', () => { persist(); if (f.getAttribute('aria-invalid')) check(f); });
  });

  function updateCount() {
    const n = home.value.length;
    count.textContent = `${n} / ${home.maxLength}`;
    count.classList.toggle('is-near', n > home.maxLength - 60);
  }
  home.addEventListener('input', updateCount);
  updateCount();

  function showSummary(title, items) {
    errTitle.textContent = title;
    errList.replaceChildren(...items.map(([id, text]) => {
      const li = document.createElement('li');
      if (id) {
        const a = document.createElement('a');
        a.href = '#' + id;
        a.textContent = text;
        a.addEventListener('click', (ev) => { ev.preventDefault(); document.getElementById(id).focus(); });
        li.append(a);
      } else {
        li.textContent = text;
      }
      return li;
    }));
    errsum.hidden = false;
    errsum.focus();
  }

  /* ---- submit ---- */
  let busy = false;
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (busy) return;                       // a second tap or Enter does nothing
    const result = judge();
    const problems = fields.map((f) => [f.id, check(f, result)]).filter(([, m]) => m);
    if (problems.length) {
      showSummary(problems.length === 1 ? errsum.dataset.one : errsum.dataset.many.replace('{n}', problems.length), problems);
      return;
    }
    if (result.spam === 'fast') { showSummary(errsum.dataset.wait, [['', errsum.dataset.waitHelp]]); return; }
    errsum.hidden = true;
    busy = true;
    send.setAttribute('aria-busy', 'true');
    send.setAttribute('aria-disabled', 'true');
    sendLabel.textContent = send.dataset.busy;
    fields.forEach((f) => { f.readOnly = true; });

    window.setTimeout(() => {
      busy = false;
      send.removeAttribute('aria-busy');
      send.removeAttribute('aria-disabled');
      sendLabel.textContent = idleLabel;
      fields.forEach((f) => { f.readOnly = false; });
      if (navigator.onLine === false) {
        showSummary(errsum.dataset.offline, [['', errsum.dataset.offlineHelp]]);
        return;
      }
      // A filled honeypot gets the same sheet as anyone else: a real server would drop it silently.
      showBrief(result.clean);
      saveDraft({ brief: null });
    }, 1100);
  });

  function showBrief(v) {
    // textContent everywhere: whatever was typed is shown as text, never parsed as markup
    const set = (k, val) => brief.querySelectorAll(`[data-b="${k}"]`).forEach((n) => { n.textContent = val; });
    const now = new Date();
    const ref = `SM-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}-${String(Math.floor(100 + Math.random() * 900))}`;
    set('name', v.name); set('name2', v.name); set('name3', v.name);
    set('email', v.email);
    set('plot', v.plot);
    set('start', v.start);
    set('household', v.household);
    const none = brief.dataset.none;
    set('what', carried ? carried.what : none);
    set('city', carried ? carried.city : none);
    set('range', carried ? carried.range : none);
    set('months', carried ? carried.months : none);
    set('tb-project', carried ? `${carried.type}, ${v.plot}` : v.plot);
    set('ref', ref);
    set('date', now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }));
    brief.querySelectorAll('[data-b-flag="edited"]').forEach((n) => { n.hidden = !(carried && carried.edited); });
    brief.querySelector('.brief__notes').classList.toggle('is-long', v.household.length > 320);

    form.hidden = true;
    brief.hidden = false;
    document.documentElement.classList.add('has-brief');
    brief.focus({ preventScroll: true });
    brief.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // Until the UI layer has loaded, the button prints. After that it offers print, download and copy.
  document.getElementById('print').addEventListener('click', () => {
    if (!document.documentElement.classList.contains('ui-ready')) window.print();
  });
  document.getElementById('edit').addEventListener('click', () => {
    brief.hidden = true;
    form.hidden = false;
    document.documentElement.classList.remove('has-brief');
    saveDraft({ brief: values() });   // sending cleared the draft: editing again starts a new one
    fields[0].focus();
  });

  return {
    isEmpty: () => fields.every((f) => !f.value.trim()),
    // Empties the form and its stored draft. Returns a function that puts it all back.
    clear() {
      const before = values();
      fields.forEach((f) => { f.value = ''; f.removeAttribute('aria-invalid'); document.getElementById(f.id + '-err').hidden = true; });
      errsum.hidden = true;
      updateCount();
      saveDraft({ brief: null });
      return () => { fill(before); updateCount(); saveDraft({ brief: before }); };
    },
    // The brief as plain text, for copy and download.
    text() {
      const g = (k) => (brief.querySelector(`[data-b="${k}"]`) || {}).textContent || '';
      return [
        'STUDIO MITTI: PROJECT BRIEF (demo, nothing was sent)',
        `Reference: ${g('ref')}    Date: ${g('date')}`,
        '',
        `Client: ${g('name2')}`, `Email: ${g('email')}`, `Site: ${g('plot')}`, `Start: ${g('start')}`,
        '', 'Household:', g('household'),
        '', `Project: ${g('what')}`, `Site factor: ${g('city')}`, `Indicative range: ${g('range')}`, `Rough timeline: ${g('months')}`,
        'Indicative only. A real estimate follows a site visit.',
      ].join('\n');
    },
  };
}
