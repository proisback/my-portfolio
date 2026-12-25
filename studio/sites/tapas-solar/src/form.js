// Roof survey request. No backend: validate, wait a moment, then repeat back
// exactly what was captured with the estimate attached. Built the way a form
// that really sends would be: one validation function, length limits, a
// honeypot, a minimum time, a guarded submit, and a draft kept as you type.
import { formStore, debounce } from './store.js';

const $ = (sel, root = document) => root.querySelector(sel);
const FIELDS = ['name', 'role', 'phone', 'org', 'pincode', 'date', 'slot'];
const MAX = { name: 80, role: 60, phone: 20, org: 120, pincode: 6, date: 10, slot: 40 };
const MIN_FILL_MS = 2500;
const SEND_MS = 1100;
const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// yyyy-mm-dd to a local date, never through UTC, so the day cannot shift.
function localDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}
const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Visits happen in Pune, so "tomorrow" is worked out in India time (UTC+5:30)
// whatever the visitor's own clock says.
export function indiaToday() {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// The single validation function. The same rules would run again on a server.
export function validate(input, today = indiaToday()) {
  const v = Object.fromEntries(FIELDS.map((k) => [k, clean(input[k]).slice(0, MAX[k])]));
  const errors = {};
  if (v.name.length < 2) errors.name = 'Enter your name so the engineer knows who to ask for.';
  if (!v.role) errors.role = 'Choose the role closest to yours.';
  const digits = v.phone.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
  if (!digits) errors.phone = 'Enter a phone number we can call to fix the visit.';
  else if (!/^[6-9]\d{9}$/.test(digits)) errors.phone = 'Enter a 10-digit Indian mobile number, for example 98220 12345.';
  if (v.org.length < 2) errors.org = 'Enter the society or company name. For a home, write your own name.';
  if (!v.pincode) errors.pincode = 'Enter the 6-digit pincode of the building.';
  else if (!/^[1-9]\d{5}$/.test(v.pincode)) errors.pincode = 'A pincode has 6 digits, for example 411018.';
  if (v.date) {
    const d = localDate(v.date);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 90);
    if (!d) errors.date = 'Choose a date from the calendar.';
    else if (d < start) errors.date = 'Choose a date from tomorrow onwards.';
    else if (d > end) errors.date = 'Choose a date within the next 90 days.';
    else if (d.getDay() === 0) errors.date = 'We do not survey on Sundays. Choose Monday to Saturday.';
  }
  return { values: v, errors };
}

export function initForm({ getEstimate, ui }) {
  const form = $('#survey-form');
  const confirm = $('#confirm');
  const alertBox = $('#form-alert');
  const send = $('#f-send');
  const label = send.querySelector('.btn-label');
  const el = Object.fromEntries(FIELDS.map((n) => [n, form.elements[n]]));
  const errEl = { name: '#e-name', role: '#e-role', phone: '#e-phone', org: '#e-org', pincode: '#e-pin', date: '#e-date' };
  const read = () => Object.fromEntries(FIELDS.map((n) => [n, el[n].value]));
  let startedAt = 0;
  let busy = false;

  // Date limits for the native picker.
  const now = indiaToday();
  el.date.min = isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  el.date.max = isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 90));

  // Draft: restored on load, saved as you type, cleared once sent.
  const draft = formStore.read();
  if (draft) FIELDS.forEach((n) => { if (typeof draft[n] === 'string') el[n].value = draft[n].slice(0, MAX[n]); });
  const saveDraft = debounce(() => formStore.write(read()), 250);
  addEventListener('pagehide', () => { if (!form.hidden) saveDraft.flush(); });

  function mark(name, msg) {
    const target = $(errEl[name]);
    if (!target) return;
    const row = el[name].closest('.f-row');
    el[name].setAttribute('aria-invalid', String(Boolean(msg)));
    target.hidden = !msg;
    target.textContent = msg || '';
    if (name === 'date') row.classList.toggle('is-bad-date', Boolean(msg)); else row.classList.toggle('is-bad', Boolean(msg));
  }
  function check(name) {
    const { values, errors } = validate(read());
    mark(name, errors[name]);
    if (name === 'pincode') {
      $('#h-pin').textContent = !errors.pincode && values.pincode && !/^41[12]/.test(values.pincode)
        ? 'This pincode is outside Pune and Pimpri-Chinchwad. You can still send it and we will say honestly whether we can reach you.'
        : 'We survey in Pune and Pimpri-Chinchwad, pincodes starting 411 or 412.';
    }
    return errors[name];
  }
  const isMarked = (name) => el[name].getAttribute('aria-invalid') === 'true';

  FIELDS.forEach((name) => {
    const field = el[name];
    field.addEventListener('focus', () => { if (!startedAt) startedAt = Date.now(); });
    field.addEventListener('blur', () => { if (field.value || isMarked(name)) check(name); });
    field.addEventListener('input', () => { if (!startedAt) startedAt = Date.now(); saveDraft(); if (isMarked(name)) check(name); });
    // change also fires for autofill, pickers and selects
    field.addEventListener('change', () => { saveDraft(); if (field.value || isMarked(name)) check(name); });
  });

  function showAlert(title, items) {
    alertBox.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = title;
    alertBox.append(strong);
    items.forEach(([text, target]) => {
      if (target) {
        const a = document.createElement('a');
        a.href = `#${target.id}`;
        a.textContent = text;
        a.addEventListener('click', (e) => { e.preventDefault(); target.focus(); });
        alertBox.append(a);
      } else {
        const p = document.createElement('p');
        p.textContent = text;
        alertBox.append(p);
      }
    });
    alertBox.hidden = false;
  }

  // A banner for as long as the connection is down.
  let offlineBanner = null;
  const connection = () => {
    if (navigator.onLine === false && !offlineBanner) {
      offlineBanner = ui.notices('#form-notices', { kind: 'caution', message: 'You are offline. Keep filling the form: your draft is kept, and it can be sent when the connection returns.' });
    } else if (navigator.onLine !== false && offlineBanner) { offlineBanner(); offlineBanner = null; }
  };
  addEventListener('offline', connection);
  addEventListener('online', connection);
  connection();

  // Stands in for the request a live site would make. It fails when the
  // connection is down at either end of the wait, and on demand with
  // ?simulate=send-failure so the failure state can be seen.
  function deliver() {
    return new Promise((resolve, reject) => {
      if (navigator.onLine === false) { reject(new Error('offline')); return; }
      setTimeout(() => {
        if (navigator.onLine === false) reject(new Error('offline'));
        else if (/[?&]simulate=send-failure\b/.test(location.search)) reject(new Error('server'));
        else resolve();
      }, SEND_MS);
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const { values, errors } = validate(read());
    FIELDS.forEach((name) => mark(name, errors[name]));
    const bad = FIELDS.filter((name) => errors[name]);
    if (bad.length) {
      showAlert(`${bad.length} ${bad.length === 1 ? 'field needs' : 'fields need'} attention before this can be sent`, bad.map((name) => [errors[name], el[name]]));
      el[bad[0]].focus();
      return;
    }
    if (clean(form.elements.website.value)) {
      showAlert('This request looked automated and was not recorded', [['If you are a person, call the office on the number at the foot of the page.', null]]);
      alertBox.focus();
      return;
    }
    if (Date.now() - (startedAt || Date.now()) < MIN_FILL_MS) {
      showAlert('That was faster than a person usually types', [['Check the details above, then press the button again.', null]]);
      alertBox.focus();
      return;
    }
    alertBox.hidden = true;
    busy = true;
    send.classList.add('is-busy');
    send.setAttribute('aria-disabled', 'true');
    label.textContent = 'Recording the request';
    try {
      await deliver();
      done(values);
    } catch (err) {
      const offline = err.message === 'offline';
      showAlert(offline ? 'You appear to be offline' : 'The request did not go through', [[
        offline
          ? 'Nothing was sent. Your details are still in the form. Reconnect, then press the button again.'
          : 'Nothing was recorded. Your details are still in the form. Press the button to try again, or call the office on the number at the foot of the page.',
        null,
      ]]);
      alertBox.focus();
    } finally {
      busy = false;
      send.classList.remove('is-busy');
      send.removeAttribute('aria-disabled');
      label.textContent = 'Request the survey';
    }
  });

  function done(v) {
    const { result, out } = getEstimate();
    const data = { ...v };
    data.estimate = result.status === 'ok'
      ? `${out.systemKw} kW, ${out.saving1} net savings in year one, payback ${out.payback} years, on a ${out.billBasis} and ${out.area} sq ft of roof`
      : 'No estimate attached. The system will be sized at the survey.';
    const d = v.date ? localDate(v.date) : null;
    const day = d ? d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    data.visit = [day, v.slot].filter(Boolean).join(', ') || 'No preference given';
    // textContent everywhere: whatever was typed is shown as plain text.
    confirm.querySelectorAll('[data-cap]').forEach((td) => { td.textContent = data[td.dataset.cap]; });
    $('#confirm-text').textContent = `Thank you, ${data.name.split(' ')[0]}. On the live site an engineer would now call ${data.phone} within one working day to fix a survey time at ${data.org}.`;
    const psFor = $('#ps-for');
    psFor.hidden = false;
    psFor.textContent = `Prepared for ${data.name}, ${data.role}, ${data.org}, ${data.pincode}. Phone ${data.phone}.`;
    formStore.clear();
    form.hidden = true;
    confirm.hidden = false;
    confirm.focus();
    confirm.scrollIntoView({ block: 'nearest' });
  }

  $('#confirm-edit').addEventListener('click', () => {
    confirm.hidden = true;
    form.hidden = false;
    el.name.focus();
  });
}
