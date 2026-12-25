// Budget estimator: reads the four inputs and the editable assumptions,
// recomputes on every change and writes the results into the page.
import { DEFAULTS, TYPES, FINISHES, CITIES, clone, estimate, inr, inrWords, AREA_MIN, AREA_MAX } from './estimate.js';
import { loadDraft, saveDraft, later } from './store.js';

const RUPEE = '\u20b9';

export function initEstimator() {
  const form = document.getElementById('est');
  const listeners = [];
  if (!form) return { get: () => null, onChange: () => {} };

  let A = clone(DEFAULTS);
  const area = form.querySelector('#area');
  const areaRange = form.querySelector('#area-range');
  const areaErr = form.querySelector('#area-err');
  const finish = form.querySelector('#finish');
  const result = form.querySelector('#result');
  const empty = form.querySelector('#result-empty');
  const splitNote = form.querySelector('#split-note');
  const cellNote = form.querySelector('#cell-note');
  const out = (k) => form.querySelector(`[data-out="${k}"]`);
  let state = null;
  let userEdit = false;

  const read = () => ({
    area: area.value.trim() === '' ? NaN : Number(area.value),
    type: form.querySelector('input[name="type"]:checked').value,
    finish: Number(finish.value),
    city: form.querySelector('input[name="city"]:checked').value,
  });

  function setPath(path, value) {
    const keys = path.split('.');
    let o = A;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }

  function areaMessage(v) {
    if (Number.isNaN(v)) return 'Enter the built-up area in square feet.';
    if (v < AREA_MIN) return `That is smaller than we can price. Enter at least ${inr(AREA_MIN)} sq ft.`;
    if (v > AREA_MAX) return `That is beyond this estimator. Enter ${inr(AREA_MAX)} sq ft or less, or write to us.`;
    return '';
  }

  function showAreaError(show) {
    const msg = areaMessage(read().area);
    if (show && msg) {
      areaErr.textContent = msg;
      areaErr.hidden = false;
      area.setAttribute('aria-invalid', 'true');
    } else if (!msg) {
      areaErr.hidden = true;
      area.removeAttribute('aria-invalid');
    }
  }

  const cells = () => [...form.querySelectorAll('[data-k]')];
  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  // Everything the visitor can change here, as plain data.
  function snapshot() {
    const c = {};
    cells().forEach((inp) => { c[inp.dataset.k] = getPath(A, inp.dataset.k); });
    return { area: area.value, type: read().type, finish: finish.value, city: read().city, cells: c };
  }
  function restore(snap, keepInputs) {
    if (!snap || typeof snap !== 'object') return;
    if (!keepInputs) {
      if (typeof snap.area === 'string' && snap.area.length < 9 && /^\d*\.?\d*$/.test(snap.area)) {
        area.value = snap.area;
        if (snap.area !== '') areaRange.value = String(Math.min(6000, Math.max(600, Number(snap.area) || 600)));
      }
      form.querySelectorAll('input[name="type"], input[name="city"]').forEach((r) => { if (r.value === snap[r.name]) r.checked = true; });
      if (['0', '1', '2'].includes(String(snap.finish))) finish.value = String(snap.finish);
    }
    cells().forEach((inp) => {
      const v = snap.cells && snap.cells[inp.dataset.k];
      const min = inp.min === '' ? -Infinity : Number(inp.min);
      const max = inp.max === '' ? Infinity : Number(inp.max);
      if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) return;
      setPath(inp.dataset.k, v);
      inp.value = v;
      inp.removeAttribute('aria-invalid');
    });
  }
  const persist = later(() => saveDraft({ est: snapshot() }));
  const isEdited = () => cells().some((inp) => getPath(A, inp.dataset.k) !== getPath(DEFAULTS, inp.dataset.k));

  function render() {
    const input = read();
    const e = estimate(input, A);
    const edited = isEdited();
    state = { input, e, edited };
    form.querySelectorAll('[data-edited]').forEach((n) => { n.hidden = !edited; });
    form.querySelectorAll('[data-finish-type]').forEach((ul) => { ul.hidden = ul.dataset.finishType !== input.type; });

    finish.setAttribute('aria-valuetext', FINISHES[input.finish]);
    form.querySelectorAll('[data-tick]').forEach((li) => li.classList.toggle('is-on', Number(li.dataset.tick) === input.finish));
    form.querySelectorAll('[data-finish]').forEach((li) => li.classList.toggle('is-on', Number(li.dataset.finish) === input.finish));

    result.hidden = !e.ok;
    empty.hidden = e.ok;
    if (e.ok) {
      out('low').textContent = RUPEE + inrWords(e.low);
      out('high').textContent = RUPEE + inrWords(e.high);
      out('exact').textContent = `${RUPEE}${inr(e.low)} to ${RUPEE}${inr(e.high)}`;
      out('persq').textContent = `${RUPEE}${inr(e.perSqft[0])} to ${RUPEE}${inr(e.perSqft[1])} per sq ft`;
      for (const p of e.parts) {
        const seg = form.querySelector(`[data-seg="${p.key}"]`);
        seg.style.flexGrow = p.pct.toFixed(2);
        seg.toggleAttribute('data-zero', p.pct < 0.01);
        out(`pct-${p.key}`).textContent = `${Math.round(p.pct)}%`;
        out(`amt-${p.key}`).textContent = p.pct < 0.01 ? 'Not part of this type' : `${RUPEE}${inrWords(p.low)} to ${RUPEE}${inrWords(p.high)}`;
      }
      out('months').textContent = `${e.months[0]} to ${e.months[1]} months`;
      // The ruler doubles its scale for long jobs so the bar never runs off the end.
      const span = e.months[1] > 72 ? 144 : e.months[1] > 36 ? 72 : 36;
      out('ruler-sure').style.width = `${Math.min(100, (e.months[0] / span) * 100).toFixed(1)}%`;
      out('ruler-maybe').style.width = `${Math.max(0, Math.min(100 - (e.months[0] / span) * 100, ((e.months[1] - e.months[0]) / span) * 100)).toFixed(1)}%`;
      form.querySelectorAll('.ruler__ticks li').forEach((li, i) => { li.textContent = String((span / 6) * i); });
      out('f-area').textContent = inr(e.area);
      out('f-rate').textContent = inr(e.rate);
      out('f-mult').textContent = e.mult.toFixed(2);
      out('f-mid').textContent = inr(e.mid);
      out('f-range').textContent = `${RUPEE}${inrWords(e.low)} to ${RUPEE}${inrWords(e.high)}`;
      out('f-months').textContent = `${e.months[0]} to ${e.months[1]} months`;
      const sum = Math.round(e.splitSum * 10) / 10;
      if (sum === 0) {
        splitNote.textContent = 'Every share is 0, so there is nothing to divide. Give at least one share a value.';
        splitNote.hidden = false;
      } else if (Math.abs(sum - 100) > 0.05) {
        splitNote.textContent = `The ${TYPES[input.type].toLowerCase()} shares add up to ${sum}%. The bar scales them to 100%.`;
        splitNote.hidden = false;
      } else {
        splitNote.hidden = true;
      }
    }
    if (!areaErr.hidden) showAreaError(true);
    listeners.forEach((fn) => fn(state, userEdit));
    if (userEdit) persist();
  }

  form.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t === areaRange) { area.value = areaRange.value; showAreaError(false); }
    if (t === area && area.value !== '') areaRange.value = String(Math.min(6000, Math.max(600, Number(area.value) || 600)));
    if (t.dataset && t.dataset.k) {
      const v = t.value.trim() === '' ? NaN : Number(t.value);
      const min = t.min === '' ? -Infinity : Number(t.min);
      const max = t.max === '' ? Infinity : Number(t.max);
      if (Number.isFinite(v) && v >= min && v <= max) {
        t.removeAttribute('aria-invalid');
        cellNote.hidden = !form.querySelector('[data-k][aria-invalid]');
        setPath(t.dataset.k, v);
      } else {
        t.setAttribute('aria-invalid', 'true');
        cellNote.textContent = `Enter a number from ${t.min}${t.max ? ' to ' + t.max : ' upward'}. The last valid figure is still in use.`;
        cellNote.hidden = false;
        return;
      }
    }
    userEdit = true;
    render();
  });
  area.addEventListener('blur', () => showAreaError(true));
  form.addEventListener('submit', (ev) => ev.preventDefault());

  form.querySelector('#reset').addEventListener('click', (ev) => {
    const before = snapshot();
    A = clone(DEFAULTS);
    cells().forEach((inp) => { inp.value = getPath(DEFAULTS, inp.dataset.k); inp.removeAttribute('aria-invalid'); });
    cellNote.hidden = true;
    userEdit = true;
    render();
    // The UI layer offers an undo for this. Without it the reset still works.
    ev.currentTarget.dispatchEvent(new CustomEvent('mitti:reset', { bubbles: true, detail: { undo: () => { restore(before, true); render(); } } }));
  });
  form.querySelector('#area-reset').addEventListener('click', () => {
    userEdit = true;
    area.value = '2000';
    areaRange.value = '2000';
    showAreaError(false);
    render();
    area.focus();
  });

  restore(loadDraft().est);
  render();
  return {
    get: () => state,
    onChange: (fn) => { listeners.push(fn); fn(state, false); },
    openWorkings: () => { const d = form.querySelector('#workings'); if (!d.open) d.querySelector('summary').click(); d.scrollIntoView({ block: 'start' }); },
    labels: { TYPES, FINISHES, CITIES },
  };
}
