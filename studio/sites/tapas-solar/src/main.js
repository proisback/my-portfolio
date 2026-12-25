// Entry: calculator wiring. Everything visual here redraws from one state
// object. The sun section, the form and the kit wiring live in their own
// modules. Figures change at once: nothing counts up or eases.
import { estimate, DEFAULTS, BUILDING, MAX_BILL, MAX_UNITS, MAX_AREA } from './calc.js';
import { outputs, stateMessage, roofPlan, cumulativeChart, yearRows } from './render.js';
import { rupees, inr } from './format.js';
import { calcStore, debounce } from './store.js';
import { initSunpath } from './sunpath.js';
import { initForm } from './form.js';
import { initUi } from './ui.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ASSUME = ['genPerKw', 'costPerKw', 'tariff', 'fixedShare', 'creditRate', 'tariffRise', 'degradation', 'upkeep', 'inverterCost', 'areaPerKw'];
const LIMITS = { bill: MAX_BILL, units: MAX_UNITS, area: MAX_AREA, subsidy: 1e9 };
const LIMIT_TEXT = {
  bill: `Enter at most \u20B9${inr(MAX_BILL)} a month. Above that this calculator is the wrong tool: call us.`,
  units: `Enter at most ${inr(MAX_UNITS)} units a month. Above that this calculator is the wrong tool: call us.`,
  area: `Enter at most ${inr(MAX_AREA)} sq ft.`,
  subsidy: 'That is more than any rooftop system here would cost. Check the amount.',
};

const state = { ...DEFAULTS };
const edited = new Set();
const badFields = new Set();
let sunStart = null;

// Restore a saved draft. Anything of the wrong shape is ignored.
(() => {
  const saved = calcStore.read();
  if (!saved || typeof saved.state !== 'object' || !saved.state) return;
  const s = saved.state;
  if (s.mode === 'bill' || s.mode === 'units') state.mode = s.mode;
  if (typeof s.building === 'string' && Object.hasOwn(BUILDING, s.building)) state.building = s.building;
  ['bill', 'units', 'area'].forEach((k) => { if (k in s) state[k] = typeof s[k] === 'number' && s[k] >= 0 && s[k] <= LIMITS[k] ? s[k] : NaN; });
  if (typeof s.subsidy === 'number' && s.subsidy >= 0 && s.subsidy <= LIMITS.subsidy) state.subsidy = s.subsidy;
  ASSUME.forEach((k) => { state[k] = typeof s[k] === 'number' && Number.isFinite(s[k]) ? s[k] : defaultFor(k); });
  if (Array.isArray(saved.edited)) saved.edited.forEach((k) => { if (ASSUME.includes(k) && state[k] !== defaultFor(k)) edited.add(k); });
  if (saved.sun && Number.isInteger(saved.sun.month) && saved.sun.month >= 0 && saved.sun.month <= 11 && typeof saved.sun.hour === 'number') sunStart = saved.sun;
})();

let result = estimate(state);
let lastOut = {};
let sun = null;
let sunNow = sunStart;
const persist = debounce(() => calcStore.write({ state, edited: [...edited], sun: sunNow }), 250);

function defaultFor(key) {
  return Object.hasOwn(BUILDING[state.building], key) ? BUILDING[state.building][key] : DEFAULTS[key];
}

/* ---------- Render ---------- */
let liveTimer;
function render() {
  result = estimate(state);
  const ok = result.status === 'ok';
  document.body.dataset.est = result.status;
  $('#results').dataset.state = result.status;

  let [title, body] = stateMessage(state, result);
  if (!ok && badFields.size && result.status !== 'assumptions') {
    title = 'Check the marked field';
    body = 'One of the numbers above could not be used. The message under the field says what to change.';
  }

  const out = {
    ...outputs(state, result),
    aGen: String(state.genPerKw), aCost: rupees(state.costPerKw), aTariff: `\u20B9${state.tariff}`,
    aRise: String(state.tariffRise), aDeg: String(state.degradation), aArea: String(state.areaPerKw),
    aFixed: String(state.fixedShare), aCredit: String(state.creditRate), aUpkeep: String(state.upkeep), aInverter: rupees(state.inverterCost),
    stripMsg: ok ? '' : `${title}. See the estimate panel.`,
    psMsg: ok ? '' : `No estimate: ${title.toLowerCase()}. ${body}`,
  };
  Object.entries(out).forEach(([key, text]) => {
    if (lastOut[key] === text) return;
    $$(`[data-out="${key}"]`).forEach((el) => { el.textContent = text; });
  });
  lastOut = out;
  // Very long figures step down in size instead of pushing the page wide.
  $$('.figure-xl, .figure-lg').forEach((el) => { el.dataset.len = out.saving1.length > 13 ? 'xl' : out.saving1.length > 10 ? 'l' : ''; });

  $$('[data-svg="roofPlan"]').forEach((el) => { el.innerHTML = roofPlan(ok ? result.roofUsed : 0); });
  $$('[data-svg="cumulativeChart"]').forEach((el) => { el.innerHTML = cumulativeChart(result); });
  $('[data-html="yearRows"]').innerHTML = yearRows(result);

  $('#res-msg-title').textContent = title;
  $('#res-msg-body').textContent = body;

  const flag = $('#res-flag');
  const flags = [];
  if (ok && result.large) flags.push('Above 500 kW the connection, approvals and pricing change. Treat this as a rough order of size and call us for a proper study.');
  if (ok && result.subsidyCapped) flags.push('The subsidy entered is more than the system cost, so it has been capped at the cost.');
  if (ok && result.payback === null) flags.push('With these numbers the system does not pay back within 25 years. Check the energy charge, the credit and the cost per kW in the assumptions.');
  if (ok && result.saving1 < 0) flags.push('With these numbers the system costs more to keep than it takes off the bill in year one, so the headline is a net cost.');
  if (ok && result.payback !== null && result.rows.some((r) => r.year > result.payback && r.cumulative < 0)) flags.push('The inverter replacement in year 12 takes the balance below zero again for a time. See the year-by-year table.');
  flag.hidden = !flags.length;
  flag.textContent = flags.join(' ');

  // Assumption row errors
  const bad = result.status === 'assumptions' ? result.problems : [];
  $$('[data-assume]').forEach((el) => {
    const key = el.dataset.assume;
    const isBad = bad.includes(key);
    el.closest('.unit-input').classList.toggle('is-bad', isBad);
    el.setAttribute('aria-invalid', String(isBad));
    $(`#e-${key}`).hidden = !isBad;
    if (isBad) el.setAttribute('aria-describedby', `e-${key}`); else el.removeAttribute('aria-describedby');
    el.closest('tr').classList.toggle('is-edited', edited.has(key));
  });
  if (bad.length && !$('#assume-sheet').open) $('#assumptions').open = true;

  if (sun) sun.refresh();
  persist();

  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    $('#res-live').textContent = ok
      ? `Estimate updated. ${out.systemKw} kilowatt system, net savings ${out.saving1} in year one, payback ${out.payback} years.`
      : `${title}. ${body}`;
  }, 700);
}

/* ---------- Paired sliders (log scale) ---------- */
function niceRound(v) {
  if (v <= 0) return 0;
  const mag = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
}
function sliderToValue(range) {
  const lo = Number(range.dataset.lo);
  const hi = Number(range.dataset.hi);
  return niceRound(lo * Math.pow(hi / lo, Number(range.value) / 1000));
}
function valueToSlider(range, v) {
  const lo = Number(range.dataset.lo);
  const hi = Number(range.dataset.hi);
  const pos = v > 0 ? (1000 * Math.log(v / lo)) / Math.log(hi / lo) : 0;
  range.value = String(Math.max(0, Math.min(1000, Math.round(pos))));
}

// Money and area fields are text inputs so they can show Indian commas. One
// parser for all of them: it reports what is wrong under the field and leaves
// the visitor's text alone.
function num(el) {
  const key = el.dataset.num;
  const raw = el.value.replace(/[,\s\u20B9]/g, '');
  let msg = '';
  let v = NaN;
  if (raw !== '') {
    if (!/^\d+(\.\d+)?$/.test(raw)) msg = 'Use digits only, for example 45,000.';
    else {
      v = parseFloat(raw);
      if (v > LIMITS[key]) { msg = LIMIT_TEXT[key]; v = NaN; }
    }
  }
  const err = $(`#err-${el.id}`);
  el.closest('.unit-input').classList.toggle('is-bad', Boolean(msg));
  el.setAttribute('aria-invalid', String(Boolean(msg)));
  if (err) {
    err.hidden = !msg;
    err.textContent = msg;
    const others = (el.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== err.id);
    el.setAttribute('aria-describedby', [...others, ...(msg ? [err.id] : [])].join(' '));
    if (!el.getAttribute('aria-describedby')) el.removeAttribute('aria-describedby');
  }
  if (msg) badFields.add(el.id); else badFields.delete(el.id);
  return v;
}
const show = (v) => (Number.isFinite(v) ? inr(v) : '');
const billOf = () => (state.mode === 'bill' ? state.bill : Math.round((state.units * state.tariff) / (1 - state.fixedShare / 100)));

function syncInputs(skip) {
  const set = (id, v) => {
    const el = $(id);
    if (el === skip || document.activeElement === el || badFields.has(el.id)) return;
    el.value = show(v);
  };
  set('#bill', state.bill); set('#q-bill', billOf());
  set('#units', state.units); set('#area', state.area); set('#q-area', state.area);
  $$('[data-pair]').forEach((r) => { if (r !== skip) valueToSlider(r, state[r.dataset.pair]); });
}
function syncAssumptions() {
  ASSUME.forEach((key) => { const el = $(`[data-assume="${key}"]`); if (document.activeElement !== el) el.value = Number.isFinite(state[key]) ? String(state[key]) : ''; });
  $$('input[name="building"]').forEach((r) => { r.checked = r.value === state.building; });
  $$('[data-mode-field]').forEach((el) => { el.hidden = el.dataset.modeField !== state.mode; });
  $$('input[name="mode"]').forEach((r) => { r.checked = r.value === state.mode; });
  if (document.activeElement !== $('#subsidy')) $('#subsidy').value = show(state.subsidy);
}

function setMode(mode) {
  if (state.mode === mode) return;
  const energy = 1 - (Number.isFinite(state.fixedShare) ? state.fixedShare : 0) / 100;
  if (mode === 'units') state.units = Math.round(((state.bill || 0) * energy) / state.tariff / 10) * 10;
  else state.bill = Math.round(((state.units || 0) * state.tariff) / energy / 100) * 100;
  state.mode = mode;
  ['bill', 'units'].forEach((id) => { badFields.delete(id); });
  syncAssumptions();
}

function showDefaults() {
  $$('[data-default]').forEach((el) => {
    const v = defaultFor(el.dataset.default);
    el.textContent = v >= 1000 ? inr(v) : Number.isInteger(v) && v >= 15 ? String(v) : Number.isInteger(v * 10) ? v.toFixed(1) : String(v);
  });
}

function bind(ui) {
  [['#bill', 'bill'], ['#units', 'units'], ['#area', 'area']].forEach(([id, key]) => {
    $(id).addEventListener('input', (e) => { state[key] = num(e.target); syncInputs(e.target); render(); });
  });
  $('#q-bill').addEventListener('input', (e) => { setMode('bill'); state.bill = num(e.target); syncInputs(e.target); render(); ui.estimateChangedElsewhere(); });
  $('#q-area').addEventListener('input', (e) => { state.area = num(e.target); syncInputs(e.target); render(); ui.estimateChangedElsewhere(); });
  $('#subsidy').addEventListener('input', (e) => { const v = num(e.target); state.subsidy = Number.isFinite(v) ? v : 0; render(); });
  $$('[data-num]').forEach((el) => {
    el.addEventListener('blur', () => { const v = num(el); if (Number.isFinite(v)) el.value = show(v); });
    el.addEventListener('focus', () => { requestAnimationFrame(() => { if (document.activeElement === el && !badFields.has(el.id)) el.select(); }); });
  });
  $$('[data-pair]').forEach((range) => {
    range.addEventListener('input', () => { const key = range.dataset.pair; state[key] = sliderToValue(range); badFields.delete(key); const f = $(`#${key}`); f.value = show(state[key]); num(f); syncInputs(range); render(); });
  });
  // Steppers: one tenth of the value's order of magnitude per press.
  $$('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.step;
    const range = $(`#${key}-range`);
    const lo = Number(range.dataset.lo);
    const cur = Number.isFinite(state[key]) && state[key] > 0 ? state[key] : lo;
    const dir = Number(btn.dataset.dir);
    const step = Math.pow(10, Math.floor(Math.log10(Math.max(dir < 0 ? cur - 1 : cur, 10)))) / 10;
    state[key] = Math.min(LIMITS[key], Math.max(lo, (dir > 0 ? Math.floor(cur / step + 1e-9) + 1 : Math.ceil(cur / step - 1e-9) - 1) * step));
    const f = $(`#${key}`);
    f.value = show(state[key]);
    num(f);
    syncInputs();
    render();
  }));
  $$('input[name="mode"]').forEach((r) => r.addEventListener('change', () => { setMode(r.value); syncInputs(); render(); }));
  $$('input[name="building"]').forEach((r) => r.addEventListener('change', () => {
    state.building = r.value;
    Object.keys(BUILDING[r.value]).forEach((key) => { if (key !== 'label' && !edited.has(key)) state[key] = BUILDING[r.value][key]; });
    showDefaults();
    syncAssumptions();
    syncInputs();
    render();
  }));
  $$('[data-assume]').forEach((el) => el.addEventListener('input', () => {
    const key = el.dataset.assume;
    const v = parseFloat(el.value);
    state[key] = Number.isFinite(v) ? v : NaN;
    if (state[key] === defaultFor(key)) edited.delete(key); else edited.add(key);
    syncInputs();
    render();
  }));
  // Resets act at once and offer an undo, instead of asking first.
  const reset = (keys, message, focusBack) => {
    const before = { values: Object.fromEntries(keys.map((k) => [k, state[k]])), edited: keys.filter((k) => edited.has(k)) };
    if (keys.every((k) => state[k] === defaultFor(k))) { ui.say('Already at the illustrative defaults.'); return; }
    keys.forEach((k) => { state[k] = defaultFor(k); edited.delete(k); });
    syncAssumptions(); syncInputs(); render();
    ui.undoable(message, () => {
      keys.forEach((k) => { state[k] = before.values[k]; });
      before.edited.forEach((k) => edited.add(k));
      syncAssumptions(); syncInputs(); render();
      focusBack.focus();
    });
  };
  $$('[data-reset]').forEach((btn) => btn.addEventListener('click', () => {
    const key = btn.dataset.reset;
    reset([key], `${$(`label[for="a-${key}"]`).textContent} reset to the default.`, $(`#a-${key}`));
  }));
  $('#reset-all').addEventListener('click', (e) => reset(ASSUME, 'All ten assumptions reset to the defaults.', e.currentTarget));
  $('#quick').addEventListener('submit', (e) => { e.preventDefault(); $('#estimate').scrollIntoView(); });
  $('#calc').addEventListener('submit', (e) => e.preventDefault());
  const stamp = () => { $('#ps-date').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); };
  addEventListener('beforeprint', stamp);
  $$('[data-print]').forEach((btn) => btn.addEventListener('click', () => { stamp(); window.print(); }));
  addEventListener('pagehide', () => persist.flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist.flush(); });
  // Back-forward cache: the DOM comes back as it was, so only redraw.
  addEventListener('pageshow', (e) => { if (e.persisted) { render(); } });
}

const ui = initUi({
  getEstimate: () => ({ state, result, out: lastOut }),
  setSun: (month, hour) => sun && sun.set(month, hour),
  focusAssumption: (key) => $(`#a-${key}`),
});
bind(ui);
showDefaults();
syncAssumptions();
syncInputs();
sun = initSunpath({
  reduced,
  initial: sunStart,
  getEstimate: () => ({ state, result }),
  onChange: (s) => { sunNow = s; persist(); },
  notices: ui.notices,
});
render();
initForm({ getEstimate: () => ({ state, result, out: lastOut }), ui });
