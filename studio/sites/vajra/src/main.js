// Vajra Forge & Flange. Entry: configurator, quote list, request form.
// The 3D part is loaded later from ./scene.js; nothing here waits for it.
import {
  TYPES, FACES, MATERIALS, PRESETS, LIMITS, derive, solidOf, lerpSolid, weigh, stages,
  leadTime, leadText, validate, partCode, describe, edits, suggestPipe, fmt,
} from './flange.js';
import { drawing } from './drawing.js';
import { stageText, ledgerRows } from './ledger.js';
import { initNav, initSwipeTabs, initSwipeBack, remember, haptic } from '../../../shared/nav/nav.js';
import { initParts, openActionSheet, openSheet, toast, banner, attachOverflowMenu, attachContextMenu } from '../../../shared/parts/parts.js';
import { reducedMotion, dur, DUR_OUT } from '../../../shared/motion.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
document.documentElement.classList.add('js');

// Numbers are written for export buyers: en-GB grouping, tonnes from 10,000 kg.
const nf = (v, dp = 1) => Number(v).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const kgNum = (v) => (v >= 100 ? nf(v, 0) : v >= 10 ? nf(v, 1) : nf(v, 2));
const kgText = (v) => (v >= 10000 ? `${nf(v / 1000, v >= 100000 ? 0 : 1)} t` : `${kgNum(v)} kg`);
const pad2 = (n) => String(n).padStart(2, '0');
function setText(id, text) { const e = $(id); if (e && e.textContent !== text) e.textContent = text; }

/* ------------------------------------------------------------------ */
/* Draft storage: versioned, wrapped, ignored when old or corrupt       */
/* ------------------------------------------------------------------ */
const STORE = 'vajra.draft', VERSION = 2, KEEP_DAYS = 30;
const store = {
  get() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!d || d.v !== VERSION || typeof d.t !== 'number' || Date.now() - d.t > KEEP_DAYS * 864e5) return null;
      return d;
    } catch { return null; }
  },
  set(d) { try { localStorage.setItem(STORE, JSON.stringify({ v: VERSION, t: Date.now(), ...d })); } catch { /* storage off or full: the page works without it */ } },
  clear() { try { localStorage.removeItem(STORE); } catch { /* nothing to clear */ } },
};
// Visitor text is trimmed, flattened to one line and capped. It is only ever written with textContent.
const cleanText = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const numOrNull = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
// Stored lines are data from outside: rebuild them field by field and keep only parts that still pass the checks.
function cleanLine(x) {
  if (!x || typeof x !== 'object' || !x.p || typeof x.p !== 'object') return null;
  const s = x.p, a = x.a && typeof x.a === 'object' ? x.a : {};
  if (!Object.hasOwn(TYPES, s.type) || !Object.hasOwn(MATERIALS, s.mat) || !Object.hasOwn(FACES, s.face)) return null;
  const p = { type: s.type, mat: s.mat, face: s.face };
  for (const k of ['od', 'bore', 'pipe', 't', 'bc', 'n', 'hole', 'qty']) p[k] = numOrNull(s[k]) ?? NaN;
  if (p.type !== 'wn' && !Number.isFinite(p.pipe)) p.pipe = suggestPipe(Number.isFinite(p.bore) ? p.bore : 60);
  if (p.type === 'bl' && !Number.isFinite(p.bore)) p.bore = 60;
  const aa = { rfH: numOrNull(a.rfH) ?? 2, hubL: numOrNull(a.hubL), density: numOrNull(a.density) };
  const inR = (k, v) => v == null || (v >= LIMITS[k][0] && v <= LIMITS[k][1]);
  if (!inR('rfH', aa.rfH) || !inR('hubL', aa.hubL) || !inR('density', aa.density)) return null;
  return validate(p, aa).some((m) => m.level === 'error') ? null : { p, a: aa, std: cleanText(x.std, 80) };
}

/* ------------------------------------------------------------------ */
/* Configurator                                                        */
/* ------------------------------------------------------------------ */
const cfg = $('#cfg');
const FIELDS = ['od', 'bore', 'pipe', 't', 'bc', 'n', 'hole', 'qty', 'rfH', 'hubL', 'density'];
const inputs = Object.fromEntries(FIELDS.map((k) => [k, $(`#i-${k}`)]));
const edited = { hubL: false, density: false, pipe: true };
let lastGood = null;          // last valid { p, a }
let viewers = { hero: null, cfg: null };
let editingId = null;         // quote line being edited, if any

const r1 = (x) => Math.round(x * 10) / 10; // dimensions are held to 0.1 mm so the part number can carry them
function read() {
  const v = (k, round = r1) => { const x = inputs[k].value.trim(); return x === '' ? NaN : round(Number(x)); };
  const p = {
    type: cfg.elements.type.value, od: v('od'), bore: v('bore'), pipe: v('pipe'), t: v('t'), bc: v('bc'), n: v('n', Number), hole: v('hole'),
    mat: cfg.elements.mat.value, face: cfg.elements.face.value, qty: v('qty', Number),
  };
  const inRange = (k, round = r1) => { const x = v(k, round); return Number.isFinite(x) && x >= LIMITS[k][0] && x <= LIMITS[k][1] ? x : null; };
  const a = {
    rfH: inRange('rfH') ?? 2,
    hubL: edited.hubL ? inRange('hubL') : null,
    density: edited.density ? inRange('density', Math.round) : null,
  };
  return { p, a, std: cleanText(cfg.elements.std.value, 80) };
}

function fieldMsg(key, level, text) {
  const wrap = $(`.num[data-field="${key}"]`);
  if (!wrap) return;
  let m = $('.num__msg', wrap);
  const input = $('input', wrap);
  wrap.classList.toggle('is-bad', level === 'error');
  wrap.classList.toggle('is-warn', level === 'warn');
  if (!level) { m?.remove(); input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); return; }
  if (!m) { m = el('p', 'num__msg'); m.id = `m-${key}`; wrap.appendChild(m); }
  m.textContent = text;
  input.setAttribute('aria-describedby', m.id);
  if (level === 'error') input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

function assumptionChecks() {
  const out = [];
  for (const [k, label, unit] of [['rfH', 'Raised face height', 'mm'], ['hubL', 'Hub length', 'mm'], ['density', 'Density', 'kg/m\u00B3']]) {
    if (inputs[k].disabled) continue;
    const x = Number(inputs[k].value);
    if (inputs[k].value.trim() === '' || !Number.isFinite(x) || x < LIMITS[k][0] || x > LIMITS[k][1]) {
      out.push({ level: 'error', field: k, msg: `${label} must be between ${LIMITS[k][0]} and ${LIMITS[k][1].toLocaleString('en-GB')} ${unit}.` });
    }
  }
  return out;
}
const check = (p, a) => [...validate(p, a), ...assumptionChecks()];

function update(opts = {}) {
  const blind = cfg.elements.type.value === 'bl', weldNeck = cfg.elements.type.value === 'wn', flatFace = cfg.elements.face.value === 'ff';
  // Controls that do not apply to this type are parked, not hidden.
  for (const [k, off] of [['bore', blind], ['pipe', !weldNeck], ['hubL', blind], ['rfH', flatFace]]) {
    inputs[k].disabled = off;
    inputs[k].closest('.num').classList.toggle('is-off', off);
    $$('button', inputs[k].closest('.num')).forEach((b) => { if (!b.classList.contains('pk-info')) b.disabled = off; });
  }
  // Until the buyer types a weld end, it follows the bore.
  if (weldNeck && !edited.pipe) { const b = Number(inputs.bore.value); if (Number.isFinite(b) && b > 0) inputs.pipe.value = suggestPipe(b); }
  const { p, a } = read();
  const msgs = check(p, a);
  const errors = msgs.filter((m) => m.level === 'error');
  const ok = errors.length === 0;

  // Inline messages: first message per field, errors win.
  const byField = {};
  for (const m of msgs) if (!byField[m.field] || (m.level === 'error' && byField[m.field].level !== 'error')) byField[m.field] = m;
  for (const k of FIELDS) fieldMsg(k, byField[k]?.level, byField[k]?.msg);

  // Summary callouts beside the results.
  const box = $('#msgs');
  const sig = msgs.map((m) => m.level + m.msg).join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.replaceChildren(...msgs.map((m) => el('p', `callout ${m.level === 'error' ? 'callout--error' : ''}`, m.msg)));
  }

  $('#res').classList.toggle('is-void', !ok);
  for (const b of [$('#addBtn'), $('#barAdd')]) b.setAttribute('aria-disabled', String(!ok));

  const drawable = ok || (['od', 't', 'bc', 'n', 'hole'].every((k) => Number.isFinite(p[k]) && p[k] > 0) && (blind || p.bore > 0) && (!weldNeck || p.pipe > p.bore)
    && p.n >= 1 && p.n <= 60 && p.od <= 2000 && p.bc - p.hole - 4 > (blind ? 10 : p.bore) && p.od > p.bc);
  if (drawable) {
    // Markup built from numbers only (read() and cleanLine() coerce every value).
    const d = drawing(p, a);
    $('#gFront').innerHTML = d.front;
    $('#gSection').innerHTML = d.section;
  }
  $('#paper').classList.toggle('is-stale', !drawable);

  if (ok) {
    lastGood = { p: { ...p }, a: { ...a } };
    const d = derive(p, a), w = weigh(p, a), lt = leadTime(p, w.kg);
    if (!edited.hubL && !blind) inputs.hubL.value = d.hub.L;
    if (!edited.density) inputs.density.value = d.density;
    const code = partCode(p, a);
    setText('#cfgCode', code); setText('#tbCode', code);
    setText('#o-kg', kgNum(w.kg));
    setText('#o-rev', `${nf(w.revolved / 1000)} cm\u00B3`);
    setText('#o-holesN', `${p.n} x ${nf(w.holes / p.n / 1000, w.holes / p.n < 1e5 ? 1 : 0)}`);
    setText('#o-holes', `\u2212${nf(w.holes / 1000)} cm\u00B3`);
    setText('#o-net', `${nf(w.net / 1000)} cm\u00B3`);
    setText('#o-rho', `${nf(w.density, 0)} kg/m\u00B3`);
    setText('#o-qty', nf(p.qty, 0));
    setText('#o-line', kgText(w.lineKg));
    setText('#o-weeks', leadText(lt)); setText('#o-weeksU', lt.plan ? 'this needs a production plan' : 'weeks ex-works');
    setText('#o-l1', `${lt.stock} wk`); setText('#o-heat', lt.heatName); setText('#o-l2', `${lt.heat} wk`);
    setText('#o-rate', nf(lt.rate, 0)); setText('#o-l3', `${lt.machining} wk`); setText('#o-l4', `${lt.test} wk`);
    setText('#o-l5', lt.plan ? `Over ${16} wk, ask us` : `${lt.total} wk`);
    setText('#barKg', kgText(w.kg)); setText('#barLead', lt.plan ? 'ask us' : `${leadText(lt)} wk`);
    setText('#d-rf', flatFace ? 'None, flat face' : `\u00D8${fmt(d.rfD)}`);
    setText('#d-hubBase', blind ? 'No hub' : `\u00D8${fmt(d.hub.baseD)}`);
    setText('#d-hubTop', blind ? 'No hub' : `${fmt(d.hub.wall)} mm`);
    $('#d-hubTop').previousElementSibling.textContent = p.type === 'so' ? 'Hub wall at ring' : 'Wall at weld end';
    setText('#d-bolt', `${d.bolt.name}, nut ${fmt(d.bolt.corner)} across corners`);
    setText('#d-room', blind ? 'No hub' : `${fmt((p.bc - d.hub.baseD) / 2)} mm, ${fmt(d.bolt.corner / 2 + 2)} needed`);
    const solid = solidOf(p, a);
    // Typing and steppers land at once; only a preset, a different part altogether, eases across.
    if (viewers.cfg) (opts.morph ? viewers.cfg.morph(solid) : viewers.cfg.set(solid));
  }
  if (!ok) { setText('#barKg', 'Not valid yet'); setText('#barLead', 'fix the marked field'); }
  $('#viewer').classList.toggle('is-stale', !ok);
  setText('#cfgHint', ok ? 'Drag to turn' : 'Showing the last valid part');

  for (const chip of $$('.chip')) {
    const pr = PRESETS[chip.dataset.preset];
    const same = ['type', 'od', 't', 'bc', 'n', 'hole', 'mat', 'face'].every((k) => pr[k] === p[k]) && (pr.type === 'bl' || pr.bore === p.bore) && (pr.type !== 'wn' || pr.pipe === p.pipe);
    chip.setAttribute('aria-pressed', String(same));
  }
}

function load(p, a, std = '') {
  cfg.elements.std.value = std;
  for (const k of ['od', 'bore', 'pipe', 't', 'bc', 'n', 'hole', 'qty']) if (Number.isFinite(p[k])) inputs[k].value = p[k];
  cfg.elements.type.value = p.type; cfg.elements.mat.value = p.mat; cfg.elements.face.value = p.face;
  edited.pipe = p.type === 'wn';
  edited.hubL = a?.hubL != null; edited.density = a?.density != null;
  inputs.rfH.value = a?.rfH ?? 2;
  if (edited.hubL) inputs.hubL.value = a.hubL;
  if (edited.density) inputs.density.value = a.density;
}
function applyPreset(key) { load(PRESETS[key], null); update({ morph: true }); saveSoon(); }
function resetAssumptions() { edited.hubL = edited.density = false; inputs.rfH.value = 2; update(); saveSoon(); }

cfg.addEventListener('input', (e) => {
  const k = e.target.name;
  if (k === 'hubL' || k === 'density' || k === 'pipe') edited[k] = true;
  if (k === 'type') { edited.hubL = false; if (e.target.value === 'wn') edited.pipe = false; }
  if (k === 'mat') edited.density = false;
  update();
  saveSoon();
});
cfg.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) { applyPreset(chip.dataset.preset); return; }
  if (e.target.id === 'assumeReset') { resetAssumptions(); return; }
  const btn = e.target.closest('.num__box button');
  if (btn) stepInput($('input', btn.parentElement), Number(btn.dataset.step));
});
function stepInput(input, dir) {
  const step = Number(input.step) || 1, min = Number(input.min), max = Number(input.max);
  let v = Number(input.value);
  if (!Number.isFinite(v) || input.value === '') v = min;
  v = Math.round((v + dir * step) / step) * step;
  v = Math.min(max, Math.max(min, Number(v.toFixed(4))));
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
// Phones: while a field has focus the 3D view gives its room to the form.
cfg.addEventListener('focusin', (e) => { if (e.target.matches('input, select')) $('#viewer').classList.add('is-slim'); });
cfg.addEventListener('focusout', () => setTimeout(() => { if (!cfg.contains(document.activeElement) || !document.activeElement.matches('input, select')) $('#viewer').classList.remove('is-slim'); }, 0));
$('#viewer').addEventListener('transitionend', () => viewers.cfg?.refresh());
// With an on-screen keyboard up, nothing sticky may sit over the field being typed in.
if (window.visualViewport) {
  const vv = window.visualViewport;
  vv.addEventListener('resize', () => document.documentElement.classList.toggle('kb', vv.height < innerHeight - 140));
}

/* ------------------------------------------------------------------ */
/* Quote list                                                          */
/* ------------------------------------------------------------------ */
let lines = [];
let lineSeq = 0, unseen = 0, lastAdd = 0;
const lineCalc = (l) => { const w = weigh(l.p, l.a); return { w, lt: leadTime(l.p, w.kg) }; };
const leadWk = (lt) => (lt.plan ? 'Ask us' : `${leadText(lt)} wk`);

function totals() {
  let pcs = 0, kg = 0, lead = 0, plan = false;
  for (const l of lines) { const { w, lt } = lineCalc(l); pcs += l.p.qty; kg += w.lineKg; lead = Math.max(lead, lt.total); plan = plan || lt.plan; }
  return { pcs, kg, lead, plan, leadText: plan ? 'Ask us' : `${lead} to ${lead + 1}` };
}

// A line holds 5,000 pieces at most. When that cuts a quantity, the row says how many were left out.
const QMAX = 5000;
let capNote = null; // { id, text }, shown on that line until its quantity next changes
const capText = (lost) => `A line holds ${nf(QMAX, 0)} pieces at most, so ${nf(lost, 0)} ${lost === 1 ? 'piece was' : 'pieces were'} not added. Give the full quantity in the request notes.`;
function cell(tag, cls, label, ...kids) {
  const c = el(tag, cls);
  if (label) c.dataset.l = label;
  c.append(...kids);
  return c;
}
const span = (cls, text) => el('span', cls, text);
const actBtn = (act, text, label) => { const b = el('button', 'q-act', text); b.type = 'button'; b.dataset.act = act; b.setAttribute('aria-label', label); return b; };

function renderLines(focus) {
  const body = $('#qBody');
  // Rows are rebuilt, so remember which control had focus and hand it back afterwards.
  if (!focus && body.contains(document.activeElement)) {
    const act = document.activeElement, tr = act.closest('tr');
    const sel = act.dataset.act ? `[data-act="${act.dataset.act}"]` : act.dataset.q ? `button[data-q="${act.dataset.q}"]` : 'input';
    focus = `#qBody tr[data-id="${tr.dataset.id}"] ${sel}`;
  }
  body.replaceChildren(...lines.map((l, i) => {
    const { w, lt } = lineCalc(l);
    const no = pad2(i + 1), code = partCode(l.p, l.a);
    const tr = el('tr');
    tr.dataset.id = l.id;
    if (l.id === editingId) tr.classList.add('is-editing');
    const th = cell('th', '', 'Line', no); th.scope = 'row';
    const part = cell('td', 'q-wide', 'Part', span('q-code', code), span('q-desc', describe(l.p)));
    const ed = edits(l.p, l.a);
    if (ed.length) part.append(span('q-desc', `Edited: ${ed.join(', ')}`));
    if (l.std) { const sd = span('q-desc', `To: ${l.std}`); sd.dir = 'auto'; part.append(sd); }
    if (l.id === editingId) part.append(span('q-note', 'Open in the configurator'));
    if (w.lineKg < 150) part.append(span('q-note', 'Below 150 kg: set-up charge applies'));
    if (lt.plan) part.append(span('q-note', 'Lead time on request: needs a production plan'));
    const mat = cell('td', '', 'Material and face', `${MATERIALS[l.p.mat].name}, ${FACES[l.p.face].name.toLowerCase()}`);
    const box = el('div', 'num__box');
    const mk = (dir, txt) => { const b = el('button', '', txt); b.type = 'button'; b.dataset.q = dir; b.setAttribute('aria-label', `${dir > 0 ? 'Increase' : 'Decrease'} quantity of line ${i + 1}`); return b; };
    const inp = el('input');
    Object.assign(inp, { type: 'number', min: 1, max: QMAX, step: 1, value: l.p.qty, inputMode: 'numeric' });
    inp.setAttribute('aria-label', `Quantity of line ${i + 1}`);
    box.append(mk(-1, '\u2212'), inp, span('num__unit', 'pcs'), mk(1, '+'));
    const acts = cell('td', 'q-acts', '', actBtn('edit', 'Edit', `Edit line ${i + 1} in the configurator`), actBtn('dup', 'Duplicate', `Duplicate line ${i + 1}`), actBtn('rm', 'Remove', `Remove line ${i + 1}, ${code}`));
    const qty = cell('td', '', 'Quantity', box);
    if (capNote?.id === l.id) { const note = span('q-note q-note--cap', capNote.text); note.setAttribute('role', 'status'); qty.append(note); }
    tr.append(th, part, mat, qty, cell('td', 'r', 'Each', kgText(w.kg)), cell('td', 'r', 'Line', kgText(w.lineKg)), cell('td', 'r', 'Lead', leadWk(lt)), acts);
    return tr;
  }));

  // The same lines, compact, for the sheet that opens over the configurator.
  $('#sLines').replaceChildren(...lines.map((l, i) => {
    const { w, lt } = lineCalc(l);
    const code = partCode(l.p, l.a);
    const li = el('li', 'slist__row'); li.tabIndex = 0; li.dataset.id = l.id;
    const txt = el('div');
    txt.append(span('q-code', `${pad2(i + 1)}  ${code}`), span('q-desc', `${nf(l.p.qty, 0)} pcs, ${kgText(w.kg)} each, ${kgText(w.lineKg)}, ${leadWk(lt)}`));
    const more = el('button', 'pk-more'); more.type = 'button'; more.setAttribute('aria-label', `Actions for line ${i + 1}, ${code}`);
    li.append(txt, more);
    const items = () => [
      { label: 'Edit in the configurator', onSelect: () => editLine(l.id) },
      { label: 'Duplicate line', onSelect: () => duplicateLine(l.id) },
      null,
      { label: 'Remove line', danger: true, onSelect: () => removeLine(l.id) },
    ];
    attachOverflowMenu(more, items, { label: `Actions for line ${i + 1}` });
    attachContextMenu(li, items, { label: `Actions for line ${i + 1}` });
    return li;
  }));

  const t = totals(), has = lines.length > 0, n = String(lines.length);
  $('#qEmpty').hidden = has; $('#qWrap').hidden = !has; $('#qNext').hidden = !has;
  $('#sEmpty').hidden = has; $('#sTotals').hidden = !has; $('#sNext').hidden = !has;
  const lead = has ? (t.plan ? 'Ask us' : `${t.leadText} wk`) : '';
  setText('#qPcs', `${nf(t.pcs, 0)} pcs`); setText('#qKg', kgText(t.kg)); setText('#qLead', lead);
  setText('#sPcs', nf(t.pcs, 0)); setText('#sKg', kgText(t.kg)); setText('#sLead', lead); setText('#sCount', n);
  setText('#listCount', n);
  setText('#reqLines', n); setText('#reqKg', kgText(t.kg));
  setText('#reqLead', !has ? 'Add a line first' : t.plan ? 'On request, needs a production plan' : `${t.leadText} weeks ex-works`);
  const add = editingId != null && lines.some((l) => l.id === editingId) ? `Update line ${pad2(lines.findIndex((l) => l.id === editingId) + 1)}` : null;
  if (!add) editingId = null;
  setText('#addBtn', add || 'Add line to quote list'); setText('#barAdd', add ? 'Update' : 'Add line');
  if (focus) $(focus)?.focus({ preventScroll: true });
  saveSoon();
}

cfg.addEventListener('submit', (e) => {
  e.preventDefault();
  const status = $('#addStatus');
  const { p, a, std } = read();
  const bad = check(p, a).find((m) => m.level === 'error');
  if (bad) {
    status.textContent = 'Fix the dimension marked above, then add the line.';
    inputs[bad.field]?.focus();
    return;
  }
  // A rage tap or a held Enter key is one press.
  if (Date.now() - lastAdd < 700) return;
  lastAdd = Date.now();
  const code = partCode(p, a);
  const link = Object.assign(el('button', 'lnk', 'View the list'), { type: 'button' });
  link.addEventListener('click', openList);
  if (editingId != null) {
    const i = lines.findIndex((l) => l.id === editingId);
    lines[i] = { id: editingId, p: { ...p }, a: { ...a }, std };
    editingId = null;
    renderLines();
    status.replaceChildren(`Line ${pad2(i + 1)} updated: ${code}. `, link);
    return;
  }
  // The same part twice is one line with a larger quantity, not two lines.
  const twin = lines.find((l) => partCode(l.p, l.a) === code && l.std === std);
  if (twin) {
    const want = twin.p.qty + p.qty, lost = Math.max(0, want - QMAX);
    twin.p.qty = Math.min(QMAX, want);
    capNote = lost ? { id: twin.id, text: capText(lost) } : null;
    renderLines();
    status.replaceChildren(`Line ${pad2(lines.indexOf(twin) + 1)} is this same part, so its quantity is now ${nf(twin.p.qty, 0)}. ${lost ? capText(lost) + ' ' : ''}`, link);
  } else {
    lines.push({ id: ++lineSeq, p: { ...p }, a: { ...a }, std });
    renderLines();
    status.replaceChildren(`Added as line ${pad2(lines.length)}: ${code}. `, link);
    unseen++;
    nav?.setBadge('quote', { count: unseen });
  }
  haptic();
});

function removeLine(id) {
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) return;
  const [gone] = lines.splice(i, 1);
  const inSheet = $('#listSheet').open;
  renderLines(inSheet ? null : (lines.length ? `#qBody tr:nth-child(${Math.min(i, lines.length - 1) + 1}) [data-act="rm"]` : '#qEmpty a'));
  toast(`Removed line ${pad2(i + 1)}, ${partCode(gone.p, gone.a)}`, {
    action: 'Undo', host: inSheet ? $('#listSheet') : undefined,
    onAction: () => { lines.splice(Math.min(i, lines.length), 0, gone); renderLines(inSheet ? null : `#qBody tr[data-id="${gone.id}"] [data-act="rm"]`); },
  });
}
function duplicateLine(id) {
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) return;
  const copy = { id: ++lineSeq, p: { ...lines[i].p }, a: { ...lines[i].a }, std: lines[i].std };
  lines.splice(i + 1, 0, copy);
  renderLines($('#listSheet').open ? null : `#qBody tr[data-id="${copy.id}"] [data-act="edit"]`);
  toast(`Line ${pad2(i + 1)} duplicated as line ${pad2(i + 2)}. Edit it to change a dimension.`, { host: $('#listSheet').open ? $('#listSheet') : undefined });
}
function editLine(id) {
  const l = lines.find((x) => x.id === id);
  if (!l) return;
  const go = () => {
    load(l.p, l.a, l.std);
    editingId = id;
    update({ morph: true });
    renderLines();
    $('#addStatus').textContent = `Editing line ${pad2(lines.indexOf(l) + 1)}. Change what you need, then press "Update line ${pad2(lines.indexOf(l) + 1)}".`;
    $('#configure').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
    inputs.od.focus({ preventScroll: true });
  };
  const sheet = $('#listSheet');
  if (sheet.open) { closeLayers(); setTimeout(go, dur(DUR_OUT) + 50); } else go(); // after the sheet has left
}
async function clearList(anchor) {
  if (!lines.length) return;
  const t = totals(), n = lines.length;
  const pick = await layer(openActionSheet({
    title: `Clear ${n === 1 ? 'the 1 line' : `all ${n} lines`} from the quote list?`,
    message: `${nf(t.pcs, 0)} pieces, ${kgText(t.kg)}. You can undo this straight after.`,
    actions: [{ label: 'Clear the list', value: 'clear', danger: true }],
    cancelLabel: 'Keep the list', anchor: anchor instanceof Element ? anchor : undefined,
  }));
  if (pick !== 'clear') return;
  const kept = lines;
  lines = []; editingId = null;
  renderLines('#qEmpty a');
  toast(`Cleared ${n} ${n === 1 ? 'line' : 'lines'} from the quote list`, { action: 'Undo', onAction: () => { lines = kept; renderLines('#clearBtn'); } });
}

$('#qBody').addEventListener('click', (e) => {
  const tr = e.target.closest('tr'); if (!tr) return;
  const id = Number(tr.dataset.id), i = lines.findIndex((l) => l.id === id);
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'rm') return removeLine(id);
  if (act === 'dup') return duplicateLine(id);
  if (act === 'edit') return editLine(id);
  const b = e.target.closest('button[data-q]');
  if (b) { const want = lines[i].p.qty + Number(b.dataset.q); capNote = want > QMAX ? { id, text: `A line holds ${nf(QMAX, 0)} pieces at most. Give a larger quantity in the request notes.` } : null; lines[i].p.qty = Math.min(QMAX, Math.max(1, want)); renderLines(`#qBody tr[data-id="${id}"] button[data-q="${b.dataset.q}"]`); }
});
$('#qBody').addEventListener('change', (e) => {
  if (e.target.tagName !== 'INPUT') return;
  const tr = e.target.closest('tr');
  const l = lines.find((x) => x.id === Number(tr.dataset.id));
  const v = Math.round(Number(e.target.value));
  const typed = Number.isFinite(v) && e.target.value.trim() !== '';
  capNote = typed && v > QMAX ? { id: l.id, text: capText(v - QMAX) } : null;
  l.p.qty = typed ? Math.min(QMAX, Math.max(1, v)) : l.p.qty;
  renderLines(); // focus stays wherever the visitor has just moved it
});
$('#clearBtn').addEventListener('click', (e) => clearList(e.currentTarget));

/* ------------------------------------------------------------------ */
/* Layers: the back button closes the top one first                     */
/* ------------------------------------------------------------------ */
let skipPop = false, keepFocus = null, keepAt = null, depth = 0;
const holdPlace = () => { keepAt = [scrollX, scrollY]; document.documentElement.style.scrollBehavior = 'auto'; };
function pushLayer() { try { history.pushState({ vjLayer: 1 }, ''); depth++; } catch { /* history unavailable */ } }
function dropLayer() { try { if (history.state?.vjLayer) { skipPop = true; depth = Math.max(0, depth - 1); keepFocus = document.activeElement; holdPlace(); history.back(); } } catch { /* nothing to drop */ } }
// Stepping back over a layer's entry on an address with a #section makes the browser scroll towards that
// section and drop keyboard focus. Closing a layer must do neither: scrolling is made instant for a moment
// (so there is no glide to fight) and the place and the focus are put back before the next paint.
function refocus() {
  const k = keepFocus, at = keepAt; keepFocus = keepAt = null;
  const put = () => {
    if (at && (Math.abs(scrollY - at[1]) > 1 || Math.abs(scrollX - at[0]) > 1)) scrollTo({ left: at[0], top: at[1], behavior: 'instant' });
    if (k && k !== document.body && k.isConnected && document.activeElement === document.body) k.focus({ preventScroll: true });
  };
  put(); requestAnimationFrame(put); setTimeout(() => { put(); document.documentElement.style.removeProperty('scroll-behavior'); }, 80);
}
function closeLayers() {
  $$('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true })));
  nav?.closeMenu(); nav?.closeDrawer(); nav?.closeSearch();
}
addEventListener('popstate', () => {
  if (skipPop) { skipPop = false; refocus(); return; }
  // The Back button with a layer open: close it and stay exactly here.
  if (depth > 0) { depth--; keepFocus = null; holdPlace(); closeLayers(); refocus(); return; }
  closeLayers();
});
// Wrap a kit promise (sheet or action sheet): one history entry while it is open.
function layer(promise) { pushLayer(); return promise.then((v) => { dropLayer(); return v; }); }

function openList() {
  const sheet = $('#listSheet');
  if (sheet.open) return;
  unseen = 0; nav?.clearBadge('quote');
  let back = null;
  const done = layer(openSheet(sheet, { detents: [0.56, 0.92] }));
  if (matchMedia('(min-width: 720px)').matches) back = initSwipeBack(sheet, { onBack: closeLayers });
  done.then(() => back?.destroy());
}
$('#listBtn').addEventListener('click', openList);
// The unit beside a number is part of the same target: tapping "mm" puts the cursor in the field.
document.addEventListener('click', (e) => { const u = e.target.closest?.('.num__unit'); if (u) u.parentElement.querySelector('input')?.focus(); });

/* ------------------------------------------------------------------ */
/* Request form                                                        */
/* ------------------------------------------------------------------ */
const rfq = $('#rfq');
const MAXLEN = { company: 120, name: 80, email: 254, incoterm: 3, country: 60, port: 80, notes: 2000, website: 100 };
const INCOTERMS = ['EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'DAP'];
const errId = { company: 'e-company', name: 'e-name', email: 'e-email', incoterm: 'e-inco', country: 'e-country', port: 'e-port' };
const formBorn = performance.now();

// The one place a request is checked. A real backend would run the same rules again on the server.
function validateRequest(raw, lineCount) {
  const clean = {};
  for (const k of Object.keys(MAXLEN)) clean[k] = cleanText(raw[k], MAXLEN[k]);
  clean.notes = String(raw.notes ?? '').trim().slice(0, MAXLEN.notes);
  const errors = {};
  if (clean.company.length < 2) errors.company = 'Enter your company name.';
  if (clean.name.length < 2) errors.name = 'Enter your name so we know who to reply to.';
  if (!clean.email) errors.email = 'Enter your work email.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean.email)) errors.email = 'That email address is not complete. Example: buyer@company.com';
  if (!INCOTERMS.includes(clean.incoterm)) errors.incoterm = 'Choose an incoterm so the price covers the right freight.';
  if (clean.country.length < 2) errors.country = 'Enter the destination country.';
  if (clean.port.length < 2) errors.port = 'Enter the port or city the goods go to.';
  return { clean, errors, bot: clean.website !== '', empty: lineCount === 0 };
}
const formData = () => Object.fromEntries(new FormData(rfq));

function showField(name, msg) {
  const input = rfq.elements[name], out = $(`#${errId[name]}`);
  out.textContent = msg || ''; out.hidden = !msg;
  if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}
const checkField = (name) => showField(name, validateRequest(formData(), lines.length).errors[name]);
rfq.addEventListener('focusout', (e) => { if (errId[e.target.name]) checkField(e.target.name); });
rfq.addEventListener('change', (e) => { if (errId[e.target.name]) checkField(e.target.name); }); // paste and autofill land here too
rfq.addEventListener('input', (e) => { if (errId[e.target.name] && e.target.hasAttribute('aria-invalid')) checkField(e.target.name); saveSoon(); });

rfq.addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = $('#sendBtn');
  if (btn.getAttribute('aria-busy') === 'true') return;
  const { clean, errors, bot, empty } = validateRequest(formData(), lines.length);
  const sum = $('#rfqSummary');
  const items = [];
  if (empty) items.push(['#configure', 'Your quote list is empty. Add at least one line in the configurator.']);
  for (const k of Object.keys(errId)) { showField(k, errors[k]); if (errors[k]) items.push([`#${rfq.elements[k].id}`, errors[k]]); }
  if (!items.length && performance.now() - formBorn < 3000) items.push(['#r-company', 'That was quicker than anyone can read a form. Check the details, then send again.']);
  if (items.length) {
    const ul = el('ul');
    for (const [href, text] of items) { const li = el('li'); li.append(Object.assign(el('a', '', text), { href })); ul.append(li); }
    const lead = el('div');
    lead.append(`${items.length === 1 ? 'One thing' : `${items.length} things`} to fix before this can be sent.`, ul);
    sum.replaceChildren(lead); sum.hidden = false; sum.focus();
    return;
  }
  sum.hidden = true;
  const SEND_MS = reducedMotion() ? 400 : 900; // stands in for the network; the progress bar runs for exactly this long
  btn.style.setProperty('--send', `${SEND_MS}ms`);
  btn.setAttribute('aria-busy', 'true');
  $('.btn__label', btn).textContent = 'Sending request';
  const started = Date.now();
  const finish = () => {
    btn.removeAttribute('aria-busy'); $('.btn__label', btn).textContent = 'Send quote request';
    // A filled trap field means a script, not a buyer: accept quietly and show nothing.
    if (!bot) showDone(clean);
  };
  setTimeout(finish, Math.max(0, SEND_MS - (Date.now() - started)));
});
$('#rfqSummary').addEventListener('click', (e) => {
  const a = e.target.closest('a'); if (!a) return;
  const t = $(a.getAttribute('href'));
  if (t && t.matches('input, select')) { e.preventDefault(); t.focus(); }
});

let captured = null;
function showDone(who) {
  const t = totals();
  const d = new Date();
  const ref = `VFF-RFQ-${String(d.getFullYear()).slice(2)}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  let when = d.toISOString();
  try { when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(d); } catch { /* keep ISO */ }
  captured = {
    ref, who, when, iso: d.toISOString(), t,
    rows: lines.map((l, i) => { const { w, lt } = lineCalc(l); return { i: i + 1, code: partCode(l.p, l.a), desc: describe(l.p) + (l.std ? `, to ${l.std}` : ''), std: l.std, mat: MATERIALS[l.p.mat].name, face: FACES[l.p.face].name, qty: l.p.qty, kg: w.kg, lineKg: w.lineKg, lt, density: w.density, p: l.p, d: derive(l.p, l.a) }; }),
  };
  setText('#doneRef', ref);
  setText('#doneLead', `${who.name}, this is exactly what would reach our sales desk: ${lines.length} ${lines.length === 1 ? 'line' : 'lines'}, ${nf(t.pcs, 0)} pieces, ${kgText(t.kg)}, quoted ${who.incoterm} to ${who.port}, ${who.country}.`);
  const kv = [['Company', who.company], ['Contact', who.name], ['Email', who.email], ['Incoterm', who.incoterm], ['Destination', `${who.port}, ${who.country}`], ['Captured', `${when}, your local time`], ['Notes', who.notes || 'None']];
  // Everything the buyer typed goes in as text, never as markup.
  $('#doneWho').replaceChildren(...kv.map(([k, v]) => { const div = el('div'); const dd = el('dd', '', v); dd.dir = 'auto'; div.append(el('dt', '', k), dd); return div; }));
  $('#doneBody').replaceChildren(...captured.rows.map((r) => {
    const tr = el('tr');
    const th = cell('th', '', 'Line', pad2(r.i)); th.scope = 'row';
    tr.append(th, cell('td', 'q-wide', 'Part number', r.code), cell('td', 'q-wide', 'Description', r.desc), cell('td', '', 'Material', r.mat), cell('td', '', 'Face', r.face), cell('td', 'r', 'Qty', nf(r.qty, 0)), cell('td', 'r', 'kg each', kgNum(r.kg)), cell('td', 'r', 'kg line', kgNum(r.lineKg)), cell('td', 'r', 'Lead', leadWk(r.lt)));
    return tr;
  }));
  const fr = el('tr');
  const fth = cell('th', '', '', 'Total'); fth.scope = 'row'; fth.colSpan = 5;
  fr.append(fth, cell('td', 'r', 'Pieces', nf(t.pcs, 0)), cell('td', '', '', ''), cell('td', 'r', 'kg total', kgNum(t.kg)), cell('td', 'r', 'Longest lead', t.plan ? 'Ask us' : `${t.leadText} wk`));
  $('#doneFoot').replaceChildren(fr);
  rfq.hidden = true; $('.req__intro').hidden = true;
  const done = $('#done'); done.hidden = false; done.focus({ preventScroll: true });
  done.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

function csv() {
  // Quote every cell, and defuse text a spreadsheet would run as a formula.
  const q = (v) => {
    let s = String(v ?? '');
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const c = captured;
  const head = ['Line', 'Part number', 'Type', 'OD mm', 'Bore mm', 'Weld end mm', 'Ring thickness mm', 'Bolt circle mm', 'Bolt count', 'Bolt hole mm', 'Raised face dia mm', 'Raised face height mm', 'Hub dia at ring mm', 'Hub length mm', 'Material', 'Standard and grade (as written by the buyer)', 'Density kg/m3', 'Face', 'Quantity', 'kg each', 'kg line', 'Lead weeks min', 'Lead weeks max', 'Lead note'];
  const rows = c.rows.map((r) => [r.i, r.code, TYPES[r.p.type], r.p.od, r.p.type === 'bl' ? '' : r.p.bore, r.p.type === 'wn' ? r.p.pipe : '', r.p.t, r.p.bc, r.p.n, r.p.hole, r.d.rfH ? r.d.rfD : '', r.d.rfH || '', r.d.hub.L ? r.d.hub.baseD : '', r.d.hub.L || '', r.mat, r.std, r.density, r.face, r.qty, Number(r.kg.toFixed(2)), Number(r.lineKg.toFixed(1)), r.lt.plan ? '' : r.lt.total, r.lt.plan ? '' : r.lt.total + 1, r.lt.plan ? 'On request: needs a production plan' : 'Indicative, ex-works']);
  const total = ['Total', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', c.t.pcs, '', Number(c.t.kg.toFixed(1)), c.t.plan ? '' : c.t.lead, c.t.plan ? '' : c.t.lead + 1, 'Longest line'];
  const meta = [['Reference', c.ref], ['Captured', c.iso], ['Company', c.who.company], ['Contact', c.who.name], ['Email', c.who.email], ['Incoterm', c.who.incoterm], ['Destination', `${c.who.port}, ${c.who.country}`], ['Notes', c.who.notes || ''], ['Status', 'Demo site: nothing was sent or stored. Dimensions for enquiry only.'], []];
  const text = [...meta, head, ...rows, total].map((r) => r.map(q).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(el('a'), { href: url, download: `${c.ref}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
$('#csvBtn').addEventListener('click', csv);
$('#printBtn').addEventListener('click', () => window.print());
$('#newBtn').addEventListener('click', async (e) => {
  const pick = await layer(openActionSheet({
    title: 'Start a new enquiry?',
    message: 'This clears the quote list and the form. Download the CSV first if you need this one.',
    actions: [{ label: 'Clear and start again', value: 'new', danger: true }],
    cancelLabel: 'Stay on this request', anchor: e.currentTarget,
  }));
  if (pick !== 'new') return;
  const kept = { lines, form: formData() };
  lines = []; editingId = null; renderLines(); rfq.reset(); captured = null;
  $('#done').hidden = true; rfq.hidden = false; $('.req__intro').hidden = false;
  $('#addStatus').textContent = '';
  $('#configure').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  $('.chip').focus({ preventScroll: true });
  toast('Started a new enquiry. The last one was cleared.', { action: 'Undo', onAction: () => { lines = kept.lines; for (const [k, v] of Object.entries(kept.form)) if (rfq.elements[k] && k !== 'website') rfq.elements[k].value = v; renderLines(); } });
});

/* ------------------------------------------------------------------ */
/* Drafts: saved as the visitor types, restored on return               */
/* ------------------------------------------------------------------ */
let saveT = 0, restoring = true;
function saveNow() {
  clearTimeout(saveT); saveT = 0;
  if (restoring) return;
  const f = formData(); delete f.website;
  store.set({
    cfg: { std: cleanText(cfg.elements.std.value, 80), type: cfg.elements.type.value, mat: cfg.elements.mat.value, face: cfg.elements.face.value, edited: { ...edited }, values: Object.fromEntries(FIELDS.map((k) => [k, inputs[k].value.slice(0, 12)])) },
    lines: lines.slice(0, 500).map((l) => ({ p: l.p, a: l.a, std: l.std })),
    form: f,
  });
}
function saveSoon() { if (!restoring && !saveT) saveT = setTimeout(saveNow, 300); }
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

function restore() {
  const d = store.get();
  if (!d) return 0;
  let found = 0;
  try {
    const c = d.cfg;
    if (c && Object.hasOwn(TYPES, c.type) && Object.hasOwn(MATERIALS, c.mat) && Object.hasOwn(FACES, c.face) && c.values) {
      const changed = FIELDS.some((k) => typeof c.values[k] === 'string' && c.values[k] !== inputs[k].value) || c.type !== 'wn';
      for (const k of FIELDS) if (typeof c.values[k] === 'string' && /^[0-9.]{0,12}$/.test(c.values[k])) inputs[k].value = c.values[k];
      cfg.elements.type.value = c.type; cfg.elements.mat.value = c.mat; cfg.elements.face.value = c.face;
      for (const k of Object.keys(edited)) edited[k] = c.edited?.[k] === true;
      cfg.elements.std.value = cleanText(c.std, 80);
      if (changed) found++;
    }
    if (Array.isArray(d.lines)) {
      lines = d.lines.slice(0, 500).map(cleanLine).filter(Boolean).map((l) => ({ id: ++lineSeq, ...l }));
      found += lines.length;
    }
    if (d.form && typeof d.form === 'object') {
      for (const k of Object.keys(MAXLEN)) {
        if (k === 'website' || typeof d.form[k] !== 'string' || !rfq.elements[k]) continue;
        const v = d.form[k].slice(0, MAXLEN[k]);
        if (k === 'incoterm' && !INCOTERMS.includes(v)) continue;
        rfq.elements[k].value = v;
        if (v) found++;
      }
    }
  } catch { store.clear(); }
  return found;
}

/* ------------------------------------------------------------------ */
/* Process scroll: which stage of the part the stage shows              */
/* ------------------------------------------------------------------ */
const steps = $$('.step');
const NAMES = ['cut billet', 'forged blank', 'machined', 'drilled and faced'];
const st = stages(PRESETS.wn220);
const finished = st.list[3];
// View angle per stage: [turn, tilt]. The story ends on a three-quarter view of the gasket face.
// The part turns one way, like work on a turntable: hub side up while it is forged and turned, gasket face last.
const TURN = Math.PI * 2;
const POSES = [[-0.6, -0.25], [2.65, 0.34], [3.6, 0.42], [0.42 + TURN, -0.42]];
const HERO_POSE = [0.42, -0.42];
let lastP = null;

function stageAt(P) {
  // P = -1 is the finished part in the hero; 0..3 are the four shop stages.
  if (P <= -1) return { solid: finished.solid, kg: finished.kg, pose: HERO_POSE };
  const lo = Math.floor(P), t = P - lo;
  const A = lo < 0 ? finished : st.list[lo], B = st.list[Math.min(3, lo + 1)];
  const pa = lo < 0 ? HERO_POSE : POSES[lo], pb = POSES[Math.min(3, lo + 1)];
  if (t === 0 || A === B) return { solid: A.solid, kg: A.kg, pose: pa };
  const e = t * t * (3 - 2 * t); // position along the scroll, not time: the finger is the clock
  return { solid: lerpSolid(A.solid, B.solid, e), kg: A.kg + (B.kg - A.kg) * e, pose: [pa[0] + (pb[0] - pa[0]) * e, pa[1] + (pb[1] - pa[1]) * e] };
}

function progress() {
  const vh = innerHeight;
  const split = matchMedia('(min-width: 960px)').matches;
  const ref = split ? vh * 0.56 : vh * 0.74;
  const head = $('#process').getBoundingClientRect().top;
  const cs = steps.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
  const anchors = [Math.min(head, cs[0] - vh * 0.6), ...cs];
  if (ref <= anchors[0]) return -1;
  if (ref >= anchors[4]) return 3;
  let k = 0;
  while (ref > anchors[k + 1]) k++;
  const t = (ref - anchors[k]) / (anchors[k + 1] - anchors[k]);
  const hold = Math.min(1, Math.max(0, (t - 0.3) / 0.4));
  return k - 1 + hold;
}

function onScroll() {
  let P = progress();
  if (reducedMotion()) P = Math.round(P);
  P = Math.round(P * 200) / 200;
  if (P === lastP) return;
  lastP = P;
  const idx = Math.round(P);
  steps.forEach((s, i) => s.classList.toggle('is-on', i === idx));
  const s = stageAt(P);
  setText('#hudStage', idx < 0 ? '4 of 4, drilled and faced' : `${idx + 1} of 4, ${NAMES[idx]}`);
  setText('#hudMass', `${s.kg.toFixed(2)} kg`);
  setText('#hudOff', `${(st.list[0].kg - s.kg).toFixed(2)} kg`);
  viewers.hero?.set(s.solid);
  viewers.hero?.pose(s.pose[0], s.pose[1]);
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', () => { lastP = null; onScroll(); });

/* ------------------------------------------------------------------ */
/* Capability tables: three swipe tabs on phones, all three open on wide */
/* ------------------------------------------------------------------ */
const capBox = $('#captabs'), capTrack = $('[data-tab-panels]', capBox), capPanels = [...capTrack.children];
const mqTabs = matchMedia('(max-width: 859px)');
let tabs = null;
function syncTabs() {
  if (mqTabs.matches && !tabs) {
    capPanels.forEach((p, i) => { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', `ct${i + 1}`); });
    tabs = initSwipeTabs(capBox, { key: 'capability' });
  } else if (!mqTabs.matches && tabs) {
    tabs.destroy(); tabs = null;
    capPanels.forEach((p) => { p.inert = false; p.removeAttribute('role'); p.removeAttribute('aria-labelledby'); });
    capTrack.style.transform = ''; capTrack.style.transition = '';
  }
}
mqTabs.addEventListener('change', syncTabs);
function goRow(target) {
  const k = capPanels.findIndex((p) => p.contains(target));
  if (k >= 0) tabs?.go(k);
  target.tabIndex = -1;
  target.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  target.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/* Navigation kit                                                      */
/* ------------------------------------------------------------------ */
const TERMS = [
  ['PCD, bolt circle', 'The circle through the centre of every bolt hole', '#i-bc'],
  ['RF, raised face', 'The low step the gasket seals on', '#f-face'],
  ['Weld neck', 'Tapered hub, butt welded to the pipe', '#f-type'],
  ['Slip-on', 'Slides over the pipe, fillet welded', '#f-type'],
  ['Blind', 'Closes the end of a line', '#f-type'],
  ['Weld end', 'Hub diameter at the weld: your pipe outside diameter', '#i-pipe'],
  ['Ex-works', 'Ready at our gate in Rajkot, freight by you', '#r-inco'],
  ['Incoterm', 'Who pays freight and where risk passes', '#r-inco'],
  ['Minimum order', '150 kg per line, less with a set-up charge', '#cp1'],
];
function searchIndex() {
  const out = [];
  for (const tr of $$('#captabs tbody tr')) {
    const th = $('th', tr), cap = tr.closest('table').caption.textContent.replace(/^Table \d\.\s*/, '');
    out.push({ label: th.textContent, hint: cap, text: tr.textContent, onSelect: () => goRow(tr) });
  }
  for (const [label, hint, sel] of TERMS) out.push({ label, hint, text: `${label} ${hint}`, onSelect: () => goRow($(sel).closest('.num, .seg, .fld, .tablewrap') || $(sel)) });
  for (const [k, pr] of Object.entries(PRESETS)) out.push({ label: pr.label, hint: 'Load in the configurator', text: pr.label, onSelect: () => { applyPreset(k); location.hash = '#configure'; } });
  lines.forEach((l, i) => out.push({ label: partCode(l.p, l.a), hint: `Quote line ${pad2(i + 1)}`, text: `${partCode(l.p, l.a)} ${describe(l.p)}`, href: '#quote' }));
  return out;
}
const search = (q) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return searchIndex().filter((x) => words.every((w) => x.text.toLowerCase().includes(w))).slice(0, 8);
};
const presetShortcuts = Object.entries(PRESETS).map(([k, pr]) => ({ label: pr.label, onSelect: () => { applyPreset(k); location.hash = '#configure'; } }));
let nav = null;
try {
  nav = initNav($('[data-studio-nav]'), {
    title: 'Vajra Forge & Flange',
    labels: { action: 'Enquiry', menu: 'Sheets', search: 'Find', hint: 'Type a size, a material, a test or a trade term.', tip: 'Try a shorter word, such as 316 or blind.' },
    actions: [
      { label: 'Add this flange to the list', onSelect: () => cfg.requestSubmit($('#addBtn')) },
      { label: 'Review the quote list', onSelect: openList },
      { label: 'Send the request', href: '#request' },
    ],
    shortcuts: {
      capability: [{ label: 'Products', onSelect: () => goRow($('#cp1')) }, { label: 'Materials', onSelect: () => goRow($('#cp2')) }, { label: 'Testing', onSelect: () => goRow($('#cp3')) }],
      configure: presetShortcuts,
      quote: [{ label: 'Open the list over this page', onSelect: openList }, { label: 'Clear the list', onSelect: () => clearList() }],
    },
    search,
    drawer: [
      { label: 'Sheet 1. What we make', hint: 'Sizes, weights and materials at a glance', href: '#top' },
      { label: 'Sheet 2. Process', hint: 'Billet to finished flange, with the mass at each stage', href: '#process' },
      { label: 'Sheet 3. Capability', hint: 'Products, materials, testing, lead times', href: '#capability' },
      { label: 'Sheet 4. Configure', hint: 'Dimensions in, drawing, weight and lead time out', href: '#configure' },
      { label: 'Sheet 5. Quote list', hint: 'Every line with its full specification', href: '#quote' },
      { label: 'Sheet 6. Request', hint: 'Send the list for a quotation', href: '#request' },
    ],
    onChange: (id) => { if (id === 'quote') unseen = 0; },
  });
} catch (err) { console.debug('navigation kit did not start', err); }
{ const f = $('.sn-field input'); if (f) f.placeholder = 'Find a size or term'; }
// Enlarged text: when the brand would touch the first item or the sheet-index label, keep the mark and drop the words.
function fitBar() {
  const root = $('[data-studio-nav]'), b = $('.brand'), first = $('[data-studio-nav] > ul > li'), bg = $('.sn-burger');
  if (!root || !b) return;
  root.classList.remove('bar-tight', 'bar-tighter');
  if (!matchMedia('(min-width: 768px)').matches) return;
  const box = (e) => (e && e.getClientRects().length ? e.getBoundingClientRect() : null);
  const hit = (l, r) => { const a = box(l), c = box(r); return !!a && !!c && a.right > c.left - 8 && a.left < c.right; };
  if (hit(b, first) || hit(bg, b)) root.classList.add('bar-tight');   // brand: mark only
  if (hit(b, first) || hit(bg, b)) root.classList.add('bar-tighter'); // still touching: sheet-index label goes too
}
fitBar(); addEventListener('resize', fitBar); addEventListener('load', fitBar); document.fonts?.ready.then(fitBar);
// The drawer and the search dock are layers too: one history entry while either is open.
{
  const root = $('[data-studio-nav]'), html = document.documentElement;
  let open = false;
  const sync = () => {
    const now = html.classList.contains('sn-pushed') || (root.hasAttribute('data-search') && matchMedia('(max-width: 767.98px)').matches);
    if (now && !open) pushLayer(); else if (!now && open) dropLayer();
    open = now;
  };
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-search'] });
}

/* ------------------------------------------------------------------ */
/* 3D: load after first paint, lighter on phones, SVG if no WebGL       */
/* ------------------------------------------------------------------ */
let notice = null;
function say3D(message, retry) {
  $('#cfgWait').textContent = message;
  notice?.();
  notice = banner($('#notices'), { kind: 'info', message, action: retry ? 'Try again' : undefined, onAction: retry ? (close) => { close(); notice = null; $('#cfgWait').textContent = 'Loading the 3D part.'; load3D(); } : undefined });
}
function load3D() {
  const light = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const NONE = 'This browser has no WebGL, so the 3D part is off. The drawing, weight and lead time are complete without it.';
  const FAILED = 'The 3D part did not load. The drawing, weight and lead time are complete without it.';
  let settled = false;
  // A slow connection gets told so after 10 seconds; the page never waits on the model.
  const slow = setTimeout(() => { if (!settled) say3D('The 3D part is taking a long time to load. The drawing, weight and lead time are complete without it.', true); }, 10000);
  import('./scene.js').then(({ createViewer, webglOK }) => {
    settled = true; clearTimeout(slow);
    if (viewers.hero) return;
    const stage = $('#stage');
    if (!webglOK()) { say3D(NONE); return; }
    notice?.(); notice = null;
    const view = $('#stageView');
    const now = stageAt(lastP ?? -1);
    const hero = createViewer(view, {
      solid: now.solid, fit: 'fixed', fitR: finished.solid.R, light, intro: true, spin0: now.pose[0],
      onFirstFrame: () => { stage.classList.add('is-live'); $('#stageHint').hidden = false; },
      onLost: () => stage.classList.remove('is-live'),
    });
    if (!hero) { say3D('The 3D part could not start on this device. The drawing, weight and lead time are complete without it.'); return; }
    hero.pose(now.pose[0], now.pose[1]);
    viewers.hero = hero;
    view.tabIndex = 0; view.setAttribute('role', 'img'); view.setAttribute('aria-label', '3D model of the flange. Drag or use arrow keys to turn it.');
    const host = $('#cfgView'), wait = $('#cfgWait');
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      const v = createViewer(host, { solid: solidOf(lastGood.p, lastGood.a), fit: 'auto', light, spin0: 0.5, onFirstFrame: () => { wait.hidden = true; $('#cfgHint').hidden = false; }, onLost: () => { wait.hidden = false; wait.textContent = 'The 3D view was reset by the browser. Reload the page to bring it back; the drawing and numbers are unaffected.'; } });
      if (!v) { say3D('The 3D part could not start on this device. The drawing, weight and lead time are complete without it.'); return; }
      viewers.cfg = v;
      host.tabIndex = 0; host.setAttribute('role', 'img'); host.setAttribute('aria-label', '3D model of the configured flange. Drag or use arrow keys to turn it.');
    }, { rootMargin: '700px' });
    io.observe(host);
  }).catch(() => { settled = true; clearTimeout(slow); say3D(FAILED, true); });
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
{
  // The ledger under the process steps, from the same numbers the scroll uses.
  const tx = stageText(PRESETS.wn220, st);
  steps.forEach((s, i) => { const dd = $$('.step__data dd', s); if (dd.length >= 3) { dd[0].textContent = `${st.list[i].kg.toFixed(2)} kg`; dd[1].textContent = tx.removed[i]; dd[2].textContent = tx.size[i]; } });
  $('#ledger tbody').replaceChildren(...ledgerRows(st).map(([k, v, cls]) => { const tr = el('tr', cls); const th = el('th', '', k); th.scope = 'row'; tr.append(th, el('td', '', v)); return tr; }));
}
const restored = restore();
update();
renderLines();
restoring = false;
initParts();
remember('assume', () => $('#assume').open, (v) => { $('#assume').open = !!v; });
syncTabs();
onScroll();
if (restored) {
  toast('Picked up where you left off: your dimensions, quote list and form entries were kept on this device.', {
    action: 'Start fresh', duration: 8000,
    onAction: () => { store.clear(); restoring = true; lines = []; editingId = null; rfq.reset(); load(PRESETS.wn220, null); inputs.qty.value = 40; update(); restoring = false; renderLines(); store.clear(); },
  });
}
$('#cfgWait').textContent = 'Loading the 3D part. The drawing and the numbers already work.';
if ('requestIdleCallback' in window) requestIdleCallback(load3D, { timeout: 1200 }); else setTimeout(load3D, 300);
{ const settle = () => setTimeout(() => document.documentElement.classList.add('is-settled'), 400); if (document.readyState === 'complete') settle(); else addEventListener('load', settle, { once: true }); }
