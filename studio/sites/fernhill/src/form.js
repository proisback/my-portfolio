// Intro call form: one validation function, a simulated send, and a
// confirmation that repeats back what was captured. Nothing leaves the page.
// It is built the way a form that really sends email has to be built:
// a honeypot, a minimum time before a send, a maximum length on every field,
// and user text only ever written with textContent.

import { load, save, clear } from './store.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LIMITS = { name: 80, email: 254 };
const MIN_MS = 2500; // nobody reads and fills five fields faster than this
const PROFESSIONS = ['Salaried, technology', 'Salaried, other', 'Doctor, employed', 'Doctor, own practice', 'Self-employed', 'Something else'];
const TIMES = ['Weekday, 8 to 10 am', 'Weekday, 1 to 2 pm', 'Weekday, 6 to 8 pm', 'Saturday, 10 am to 1 pm'];

/**
 * The only place a request is judged. A real backend would run this same
 * function again on the server and trust nothing the browser says.
 * Takes raw strings, returns trimmed values and one message per bad field.
 */
export function validate(raw) {
  const text = (v) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim();
  const clean = {
    name: text(raw.name), email: text(raw.email).toLowerCase(), profession: text(raw.profession),
    time1: text(raw.time1), time2: text(raw.time2),
  };
  const errors = {};
  if (clean.name.length < 2 || !/\p{L}/u.test(clean.name)) errors.name = 'Enter your name, so we know who to ask for.';
  else if (clean.name.length > LIMITS.name) errors.name = `Keep the name under ${LIMITS.name} characters.`;
  if (!clean.email) errors.email = 'Enter the email address we should reply to.';
  else if (clean.email.length > LIMITS.email || !EMAIL.test(clean.email)) errors.email = 'That email looks incomplete. It should read like name@example.com.';
  if (!PROFESSIONS.includes(clean.profession)) errors.profession = 'Choose the option closest to what you do.';
  if (!TIMES.includes(clean.time1)) errors.time1 = 'Choose a first time.';
  if (!TIMES.includes(clean.time2)) errors.time2 = 'Choose a second time.';
  else if (clean.time2 === clean.time1) errors.time2 = 'Pick a second time that is different from the first.';
  return { clean, errors, ok: Object.keys(errors).length === 0 };
}

const FIELDS = [
  ['name', 'c-name', 'e-name'],
  ['email', 'c-email', 'e-email'],
  ['profession', 'c-prof', 'e-prof'],
  ['time1', 'c-t1', 'e-t1'],
  ['time2', 'c-t2', 'e-t2'],
];

export function initForm() {
  const form = document.getElementById('call-form');
  if (!form) return;
  form.noValidate = true;
  const startedAt = performance.now();

  const call = form.closest('.call');
  const sent = document.getElementById('sent');
  // A pasted link ending in #sent must not show a confirmation for a request nobody made.
  // (Without script, #sent is how the confirmation is reached, so the rule only applies once script runs.)
  if (sent) sent.dataset.js = '1';
  const alertBox = document.getElementById('form-alert');
  const button = document.getElementById('call-submit');
  const buttonLabel = button.querySelector('.btn__label');
  const idleLabel = buttonLabel.textContent;
  const attach = document.getElementById('c-attach');
  const attached = document.getElementById('attached');
  const trap = document.getElementById('c-company');
  const get = (id) => document.getElementById(id);
  const raw = () => Object.fromEntries(FIELDS.map(([key, id]) => [key, get(id).value]));
  const setOut = (name, text) => document.querySelectorAll(`[data-out="${name}"]`).forEach((n) => { n.textContent = text; });

  function paint(key, message) {
    const [, id, errId] = FIELDS.find((f) => f[0] === key);
    const input = get(id);
    const err = get(errId);
    input.closest('.tfield').classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    err.textContent = message || '';
    err.hidden = !message;
  }
  const checkOne = (key) => paint(key, validate(raw()).errors[key]);

  // ---- draft: kept in this tab as it is typed, so a reload loses nothing ----
  const draft = load('call', 'session');
  if (draft) {
    for (const [key, id] of FIELDS) {
      const input = get(id);
      const v = draft[key];
      if (typeof v !== 'string' || v.length > 300) continue;
      if (input.tagName === 'SELECT' && !Array.from(input.options).some((o) => o.value === v)) continue;
      input.value = v;
    }
    if (typeof draft.attach === 'boolean') attach.checked = draft.attach;
  }
  const keep = () => save('call', { ...raw(), attach: attach.checked }, 'session');

  for (const [key, id] of FIELDS) {
    const input = get(id);
    input.addEventListener('blur', () => checkOne(key));
    input.addEventListener('input', () => {
      keep();
      if (input.getAttribute('aria-invalid') === 'true') checkOne(key);
    });
    if (input.tagName === 'SELECT') {
      const mark = () => input.classList.toggle('is-empty', !input.value);
      input.addEventListener('change', () => {
        mark();
        keep();
        checkOne(key);
        if (key === 'time1' && get('c-t2').value) checkOne('time2');
      });
      mark();
    }
  }

  const showAttach = () => attached.classList.toggle('is-off', !attach.checked);
  attach.addEventListener('change', () => { showAttach(); keep(); });
  showAttach();

  function busy(on) {
    button.setAttribute('aria-disabled', on ? 'true' : 'false');
    buttonLabel.textContent = on ? 'Sending your request' : idleLabel;
  }

  function fail(title, body) {
    setOut('alert-title', title);
    setOut('alert-body', body);
    alertBox.hidden = false;
    alertBox.scrollIntoView({ block: 'center' });
    button.focus();
  }

  function confirm(clean, withReceipt) {
    if (withReceipt) {
      const stale = attached.dataset.plan === 'stale';
      const plan = attached.querySelector('[data-out="plan-summary"]').textContent;
      setOut('sent-title', `Thank you, ${clean.name.split(' ')[0]}. Your request is in.`);
      setOut('sent-lede', `Meera or Arjun will write to ${clean.email} within one working day to settle a time.`);
      setOut('r-name', clean.name);
      setOut('r-email', clean.email);
      setOut('r-prof', clean.profession);
      setOut('r-times', `${clean.time1} first. Otherwise ${clean.time2}. India time.`);
      setOut('r-plan', !attach.checked ? 'Not attached. We will start from a blank page.'
        : stale ? 'Not attached. The planner had a number missing when you sent this.' : plan);
    }
    get('receipt').hidden = !withReceipt;
    clear('call', 'session');
    call.classList.add('is-sent');
    sent.classList.add('is-shown');
    sent.focus({ preventScroll: true });
    sent.scrollIntoView({ block: 'start' });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (button.getAttribute('aria-disabled') === 'true') return; // one send at a time
    alertBox.hidden = true;

    const { clean, errors, ok } = validate(raw());
    FIELDS.forEach(([key]) => paint(key, errors[key]));
    if (!ok) {
      get(FIELDS.find(([key]) => errors[key])[1]).focus();
      return;
    }

    const tooFast = performance.now() - startedAt < MIN_MS;
    const trapped = Boolean(trap && trap.value);
    busy(true);
    window.setTimeout(() => {
      busy(false);
      if (trapped) {
        // A filled honeypot gets the same screen as a real send and nothing else. No detail is echoed.
        confirm(clean, false);
        return;
      }
      if (tooFast) {
        fail('That was quicker than a person can fill this in.', 'Nothing was sent. Check the details below and send it again.');
        return;
      }
      if (navigator.onLine === false || new URLSearchParams(window.location.search).has('fail')) {
        fail('The request did not go through.', 'Your connection dropped before it was sent. Everything you typed is still here. Check the connection and send it again.');
        return;
      }
      confirm(clean, true);
    }, 1100);
  });

  get('sent-edit').addEventListener('click', (event) => {
    event.preventDefault();
    call.classList.remove('is-sent');
    sent.classList.remove('is-shown');
    keep();
    get('c-name').focus();
  });
}
