// The goal planner and the fee table that reads from it.
// Every assumption is an input. Results recalculate on every change, with no
// animation: a figure that is being edited should simply be right.

import { growthPath, futureCost, monthlyNeeded, feeTable } from './model.js';
import { rupees, rupeesShort, groupIN, pctText, aPct, yearsText } from './format.js';
import { el, r1, linePath, bandPath, tickStep, niceMax, spread } from './svg.js';
import { load, save } from './store.js';
import { toast, initAccordion, initTooltip } from '../../../shared/parts/parts.js';

const FLAT_FEE = 45000;
// The two ways of paying are called "about the same" when what they take differs by less
// than this share of the larger of the two amounts taken (1%). Inside it neither is called
// dearer. Measured against the fees, not the ending amount: on a short plan the ending
// amount is so much larger than either fee that a real gap would pass as a tie.
const TIE_BAND = 0.01;
// The essay's stepped-up saver, for the one sentence in passage 6 that quotes a level point.
const ESSAY_STEP = { monthly: 25000, years: 30, ret: 0.10, stepUp: 0.08, pct: 0.01, flatFee: FLAT_FEE, feeGrowth: 0.06 };

// Illustrative starting values for each goal.
const GOALS = {
  retirement: {
    name: 'Retirement', amount: 300, years: 25, infl: 6,
    amountHint: 'For retirement, a common rule of thumb is 25 to 30 times what you spend in a year.',
    inflHint: 'Everyday prices. For medical costs or fees, try a higher figure: many families find those bills rise faster.',
  },
  education: {
    name: 'A child’s education', amount: 40, years: 14, infl: 9,
    amountHint: 'What the full course would cost if your child started this year, with living costs.',
    inflHint: 'Set higher than everyday prices, because many families find fees rise faster. Change it if you disagree.',
  },
  home: {
    name: 'A home', amount: 150, years: 8, infl: 6,
    amountHint: 'The price of the home today, or only the down payment if you plan to borrow the rest.',
    inflHint: 'Property prices move unevenly by city and by year. This is a placeholder, not a view.',
  },
};

const UNITS = { amount: 'lakh', years: 'years', ret: '%', band: 'points', infl: '%', step: '%', cost: '%', pct: '%', feerise: '%' };
const PLAN_KEYS = ['amount', 'years', 'ret', 'band', 'infl', 'step', 'cost'];
const WHOLE = new Set(['years']);

/** Two significant figures, for a difference quoted beside rounded totals. */
function about(n) {
  if (!(n > 0)) return rupeesShort(0);
  const mag = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return rupeesShort(Math.round(n / mag) * mag);
}

export function initPlanner() {
  const form = document.getElementById('planner-form');
  if (!form) return;

  const out = (name) => document.querySelectorAll(`[data-out="${name}"]`);
  const setOut = (name, text) => out(name).forEach((n) => { n.textContent = text; });

  const fields = {};
  document.querySelectorAll('.field[data-key]').forEach((wrap) => {
    const key = wrap.dataset.key;
    const input = wrap.querySelector('input[type="number"]');
    const slider = wrap.querySelector('input[type="range"]');
    const err = wrap.querySelector('.field__err');
    const [minus, plus] = wrap.querySelectorAll('.stepper__btn');
    fields[key] = { wrap, input, slider, err, minus, plus, value: Number(input.defaultValue), valid: true };
  });

  const decimals = (f) => ((f.input.step.split('.')[1] || '').length);

  function paintSlider(f) {
    if (!f.slider) return;
    const min = Number(f.slider.min);
    const max = Number(f.slider.max);
    const v = Math.min(max, Math.max(min, Number(f.slider.value)));
    f.slider.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
  }

  // The one place a planner number is judged. Returns the number or an error message.
  function check(key, raw) {
    const f = fields[key];
    const min = Number(f.input.min);
    const max = Number(f.input.max);
    const range = `from ${min} to ${groupIN(max)} ${UNITS[key]}`;
    const text = String(raw).trim();
    if (text === '') return { error: `Enter a number ${range}.` };
    const n = Number(text);
    if (text.length > 12 || !Number.isFinite(n) || n < min || n > max) return { error: `Use a number ${range}.` };
    if (WHOLE.has(key) && !Number.isInteger(n)) return { error: `Use a whole number of years ${range.replace(' years', '')}.` };
    return { value: n };
  }

  function read(key) {
    const f = fields[key];
    const res = check(key, f.input.value);
    const ok = res.error === undefined;
    f.valid = ok;
    f.wrap.classList.toggle('is-invalid', !ok);
    f.input.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (ok) {
      f.value = res.value;
      f.err.hidden = true;
      f.err.textContent = '';
      if (f.slider) { f.slider.value = String(res.value); paintSlider(f); }
    } else {
      f.err.textContent = res.error;
      f.err.hidden = false;
    }
    f.minus.disabled = ok && res.value <= Number(f.input.min);
    f.plus.disabled = ok && res.value >= Number(f.input.max);
    return ok;
  }

  function write(key, value) {
    fields[key].input.value = String(value);
    read(key);
  }

  const goalKey = () => form.querySelector('input[name="goal"]:checked').value;
  const setGoal = (key) => {
    const radio = form.querySelector(`input[name="goal"][value="${key}"]`);
    if (radio) radio.checked = true;
  };

  // ---- remembering and undoing ----
  const groups = Array.from(form.querySelectorAll('details[data-group]'));

  const snapshot = () => ({
    goal: goalKey(),
    values: Object.fromEntries(Object.keys(fields).map((k) => [k, fields[k].input.value])),
  });

  function restore(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (typeof snap.goal === 'string' && GOALS[snap.goal]) setGoal(snap.goal);
    const values = snap.values && typeof snap.values === 'object' ? snap.values : {};
    for (const key of Object.keys(fields)) {
      // Only values that still pass today's rules come back; anything else keeps the default.
      if (typeof values[key] === 'string' && check(key, values[key]).error === undefined) fields[key].input.value = values[key];
    }
  }

  let saveTimer = 0;
  function remember() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      save('planner', { ...snapshot(), open: Object.fromEntries(groups.map((g) => [g.dataset.group, g.open])) });
    }, 200);
  }

  let goalBefore = goalKey();
  function offerUndo(message, snap) {
    toast(message, {
      action: 'Undo',
      onAction() {
        restore(snap);
        goalBefore = goalKey();
        Object.keys(fields).forEach(read);
        update();
      },
    });
  }

  const saved = load('planner');
  if (saved) {
    restore(saved);
    if (saved.open && typeof saved.open === 'object') {
      groups.forEach((g) => { if (typeof saved.open[g.dataset.group] === 'boolean') g.open = saved.open[g.dataset.group]; });
    }
    goalBefore = goalKey();
  }

  // ---- wiring ----
  Object.keys(fields).forEach((key) => {
    const f = fields[key];
    f.input.addEventListener('input', () => { read(key); update(); });
    f.input.addEventListener('blur', () => { read(key); });
    if (f.slider) {
      f.slider.addEventListener('input', () => { write(key, f.slider.value); update(); });
    }
    for (const btn of [f.minus, f.plus]) {
      btn.addEventListener('click', () => {
        const step = Number(f.input.step) || 1;
        const min = Number(f.input.min);
        const max = Number(f.input.max);
        const base = Number.isFinite(Number(f.input.value)) && f.input.value !== '' ? Number(f.input.value) : f.value;
        const next = Math.min(max, Math.max(min, base + step * Number(btn.dataset.dir)));
        write(key, next.toFixed(decimals(f)).replace(/\.0+$/, ''));
        update();
      });
    }
  });

  form.querySelectorAll('input[name="goal"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const before = { ...snapshot(), goal: goalBefore };
      const g = GOALS[radio.value];
      const replaced = ['amount', 'years', 'infl'].some((k) => fields[k].input.value !== String(g[k]));
      write('amount', g.amount);
      write('years', g.years);
      write('infl', g.infl);
      goalBefore = radio.value;
      update();
      if (replaced) offerUndo(`Switched to ${g.name.toLowerCase()}. The amount, years and inflation were replaced.`, before);
    });
  });

  form.addEventListener('reset', () => {
    const before = snapshot();
    window.setTimeout(() => {
      Object.keys(fields).forEach((key) => { if (fields[key].wrap.closest('#planner-form')) read(key); });
      goalBefore = goalKey();
      update();
      const after = snapshot();
      if (JSON.stringify(after) !== JSON.stringify(before)) offerUndo('The planner is back to its starting values.', before);
    }, 0);
  });

  groups.forEach((g) => {
    initAccordion(g);
    g.addEventListener('toggle', remember);
  });
  document.querySelectorAll('[data-pk-tip]').forEach((node) => initTooltip(node));

  // ---- chart ----
  const plot = document.getElementById('planner-plot');
  let last = null;

  function drawChart() {
    if (!last || !plot) return;
    const { mid, lo, hi, target, years } = last;
    const box = plot.getBoundingClientRect();
    const w = Math.max(240, Math.round(box.width));
    const h = Math.max(160, Math.round(box.height));
    const g = { l: 1, r: 68, t: 12, b: 24 };
    const pw = w - g.l - g.r;
    const ph = h - g.t - g.b;
    const yMax = niceMax(Math.max(hi[years], target));
    const xs = mid.map((_, y) => g.l + (pw * y) / years);
    const yOf = (v) => g.t + ph * (1 - v / yMax);

    plot.textContent = '';
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-labelledby': 'planner-chart-title', focusable: 'false' }, plot);

    // The axis picks its own step: four or five lines whatever the size of the figures.
    const goalY = yOf(target);
    const step = tickStep(yMax, ph > 230 ? 5 : 3);
    for (let v = step; v <= yMax * 1.001; v += step) {
      const y = r1(yOf(v));
      el('line', { class: 'c-grid', x1: g.l, x2: g.l + pw, y1: y, y2: y }, svg);
      // The label sits on its gridline. Leave it out where the goal line would run through it.
      const struck = goalY > y - 20 && goalY < y + 1;
      if (!struck) el('text', { class: 'c-axis-text', x: g.l, y: y - 5 }, svg).textContent = rupeesShort(v, false);
    }

    // So does the time axis: the smallest round step that leaves room for each label.
    const xStep = [1, 2, 5, 10, 20].find((n) => (pw / years) * n >= 38) || 20;
    for (let y = 0; y <= years; y += xStep) {
      if (years - y < xStep * 0.6 && y !== years) continue;
      const x = r1(xs[y]);
      el('line', { class: 'c-base', x1: x, x2: x, y1: h - g.b, y2: h - g.b + 4 }, svg);
      const t = el('text', { class: 'c-axis-text', x, y: h - 5, 'text-anchor': y === 0 ? 'start' : 'middle' }, svg);
      t.textContent = y === 0 ? 'Today' : String(y);
    }
    const xl = r1(xs[years]);
    el('line', { class: 'c-base', x1: xl, x2: xl, y1: h - g.b, y2: h - g.b + 4 }, svg);
    el('text', { class: 'c-axis-text', x: xl, y: h - 5, 'text-anchor': 'end' }, svg).textContent = yearsText(years);
    // remove a numbered label that would sit under the first or the final one
    svg.querySelectorAll('text.c-axis-text[text-anchor="middle"]').forEach((t) => {
      const x = Number(t.getAttribute('x'));
      if (xl - x < 62 || x - g.l < 54) t.remove();
    });

    const yMid = mid.map(yOf);
    const yLo = lo.map(yOf);
    const yHi = hi.map(yOf);
    el('path', { class: 'c-band', d: bandPath(xs, yHi, yLo) }, svg);
    el('path', { class: 'c-band-edge', d: linePath(xs, yHi) }, svg);
    el('path', { class: 'c-band-edge', d: linePath(xs, yLo) }, svg);
    el('line', { class: 'c-base', x1: g.l, x2: g.l + pw, y1: h - g.b, y2: h - g.b }, svg);

    const gy = r1(yOf(target));
    el('line', { class: 'c-goal', x1: g.l, x2: g.l + pw, y1: gy, y2: gy }, svg);
    const goalText = el('text', {
      class: 'c-goal-text', x: g.l + 58, y: gy - 6,
      'paint-order': 'stroke', stroke: 'var(--paper)', 'stroke-width': 5, 'stroke-linejoin': 'round',
    }, svg);
    goalText.textContent = `The goal, ${rupeesShort(target)}`;

    el('path', { class: 'c-line c-line-a', d: linePath(xs, yMid) }, svg);
    el('circle', { class: 'c-dot c-dot-a', r: 4, cx: xl, cy: r1(yMid[years]) }, svg);

    const ys = spread([yHi[years] + 4, yMid[years] + 4, yLo[years] + 4], 15, g.t + 8, h - g.b - 2);
    const labels = [
      ['c-end-soft', hi[years]],
      ['c-end c-end-a', mid[years]],
      ['c-end-soft', lo[years]],
    ];
    labels.forEach(([cls, v], i) => {
      el('text', { class: cls, x: xl + 9, y: r1(ys[i]) }, svg).textContent = rupeesShort(v, false);
    });
  }

  // ---- fee table ----
  const feesBody = document.getElementById('fees-body');
  const feesWrap = document.getElementById('fees-table-wrap');
  const feesStale = document.getElementById('fees-stale');

  function cell(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = text;
    return node;
  }

  function drawFees() {
    if (!feesBody) return;
    const ready = Boolean(last) && fields.pct.valid && fields.feerise.valid;
    feesWrap.classList.toggle('is-stale', !ready);
    feesStale.hidden = ready;
    if (!ready) {
      setOut('fees-stale-text', !last
        ? 'The planner has a number missing, so this table is still showing the last complete plan.'
        : 'One of the two numbers above this table is outside its range, so it is still showing the last valid comparison.');
      return;
    }
    const { years, monthly, step, ret, goal } = last;
    const pct = fields.pct.value;
    const rise = fields.feerise.value;
    const t = feeTable({ monthly, years, ret: ret / 100, stepUp: step / 100, pct: pct / 100, flatFee: FLAT_FEE, feeGrowth: rise / 100 });

    const show = new Set([1, years]);
    const every = years > 30 ? 10 : years > 12 ? 5 : years > 6 ? 2 : 1;
    for (let y = every; y < years; y += every) show.add(y);
    if (years - every * Math.floor((years - 1) / every) < every * 0.5) show.delete(every * Math.floor((years - 1) / every));
    show.add(1);

    feesBody.textContent = '';
    for (const row of t.rows) {
      if (!show.has(row.year)) continue;
      const tr = document.createElement('tr');
      const th = cell('th', String(row.year));
      th.scope = 'row';
      tr.append(
        th,
        cell('td', rupeesShort(row.balance), 'num'),
        cell('td', rupeesShort(row.pctCost), row.pctCost > row.flat ? 'num is-dearer' : 'num'),
        cell('td', rupeesShort(row.flat), row.flat > row.pctCost ? 'num is-dearer' : 'num'),
      );
      feesBody.appendChild(tr);
    }

    const mark = (name, text, dearer) => out(name).forEach((n) => {
      n.textContent = text;
      n.classList.toggle('is-dearer', dearer);
    });
    setOut('pct-head', `${aPct(pct).replace(/^a/, 'A')} yearly cost`);
    setOut('fees-years', yearsText(years));
    mark('pct-total', rupeesShort(t.pctTotal), t.pctTotal > t.flatTotal);
    mark('flat-total', rupeesShort(t.flatTotal), t.flatTotal > t.pctTotal);
    const diff = t.pctTaken - t.flatTaken;
    const tie = Math.abs(diff) <= Math.max(t.pctTaken, t.flatTaken) * TIE_BAND;
    mark('pct-taken', rupeesShort(t.pctTaken), !tie && diff > 0);
    mark('flat-taken', rupeesShort(t.flatTaken), !tie && diff < 0);
    setOut('fees-caption', `Your ${goal.name.toLowerCase().replace(/^a /, '')} plan from the planner: ${rupees(monthly)} a month, ${step > 0 ? `rising ${pctText(step)}% a year` : 'held flat'}, at an assumed ${pctText(ret)}% before any cost of advice. It ends at ${rupeesShort(t.end)}.`);

    const span = yearsText(years);
    const level = rupees(Math.round(t.breakEven / 100) * 100);
    const verdict = tie
      ? `On this plan the two come out about the same either way. Counting the growth each payment would have earned, our flat fee and ${aPct(pct)} yearly cost each take about ${about(t.flatTaken)} from the ending amount after ${span}. The two are level at about ${level} a month to start.`
      : diff > 0
        ? `Counting the growth each payment would have earned, our flat fee leaves this plan about ${about(diff)} better off after ${span} than ${aPct(pct)} yearly cost. The two are level at about ${level} a month to start. Below that, the percentage costs less than we do.`
        : `On this plan our flat fee is the dearer way to pay for advice. Counting the growth each payment would have earned, it takes about ${about(-diff)} more from the ending amount than ${aPct(pct)} yearly cost, because it is paid from the first year. The two are level at about ${level} a month to start. For this goal alone, you do not need us yet.`;
    setOut('fees-verdict', verdict);
    out('fees-verdict').forEach((n) => { n.dataset.side = tie ? 'level' : diff > 0 ? 'flat' : 'pct'; });
  }

  // ---- everything else ----
  const empty = document.getElementById('planner-empty');
  const filled = document.getElementById('planner-filled');
  const costline = document.querySelector('[data-out="costline"]');
  const attached = document.getElementById('attached');
  const fixLinks = document.querySelectorAll('[data-fix]');
  let wasDefault = true;

  function isDefault() {
    const g = GOALS[goalKey()];
    return goalKey() === 'retirement' && PLAN_KEYS.every((k) => {
      const d = k in g ? String(g[k]) : fields[k].input.defaultValue;
      return fields[k].input.value === d;
    });
  }

  function update() {
    const firstBad = PLAN_KEYS.find((k) => !fields[k].valid);
    const allValid = !firstBad;
    empty.hidden = allValid;
    filled.hidden = !allValid;
    form.classList.toggle('has-error', !allValid);

    const gk = goalKey();
    const goal = GOALS[gk];
    if (fields.amount.valid) setOut('amount-words', rupeesShort(fields.amount.value * 1e5));
    setOut('amount-hint', goal.amountHint);
    setOut('infl-hint', goal.inflHint);

    const v = Object.fromEntries(PLAN_KEYS.map((k) => [k, fields[k].value]));
    if (fields.ret.valid && fields.band.valid && fields.infl.valid) {
      setOut('sum-assume', `${pctText(v.ret)}% return, \u00B1${pctText(v.band)} points, ${pctText(v.infl)}% inflation`);
    }
    if (fields.step.valid && fields.cost.valid) {
      setOut('sum-optional', `${v.step > 0 ? `rising ${pctText(v.step)}% a year` : 'held flat'}, ${v.cost > 0 ? `${pctText(v.cost)}% yearly cost` : 'no yearly cost'}`);
    }
    remember();

    if (attached) attached.dataset.plan = allValid ? 'ok' : 'stale';
    if (!allValid) {
      // A plan with a number missing is not a plan. Nothing stale is attached or compared.
      last = null;
      const bad = fields[firstBad];
      // A field inside a closed group must be reachable.
      const group = bad.wrap.closest('details');
      if (group && !group.open) group.open = true;
      fixLinks.forEach((a) => { a.setAttribute('href', `#${bad.input.id}`); });
      setOut('plan-summary', 'Your plan has a number missing, so no plan is attached.');
      drawFees();
      document.dispatchEvent(new CustomEvent('fernhill:plan', { detail: { valid: false, changed: true } }));
      return;
    }

    const years = v.years;
    const today = v.amount * 1e5;
    const target = futureCost(today, years, v.infl / 100);
    const plan = { years, ret: v.ret / 100, cost: v.cost / 100, stepUp: v.step / 100 };
    const exact = monthlyNeeded({ target, ...plan });
    const monthly = Math.ceil(exact / 100) * 100;
    const loRet = v.ret - v.band;
    const hiRet = v.ret + v.band;
    const mid = growthPath({ monthly: exact, ...plan });
    const lo = growthPath({ monthly: exact, ...plan, ret: loRet / 100 });
    const hi = growthPath({ monthly: exact, ...plan, ret: hiRet / 100 });

    const yrs = yearsText(years);
    setOut('future', rupeesShort(target));
    setOut('future-gloss', `${rupeesShort(today)} today, after ${yrs} at ${pctText(v.infl)}% inflation`);
    setOut('monthly', rupees(monthly));
    const rising = v.step > 0 ? `to start with, rising ${pctText(v.step)}% each year` : 'held flat';
    const costBit = v.cost > 0 ? `, less ${pctText(v.cost)}% in costs` : '';
    setOut('monthly-gloss', `${rising}, at an assumed ${pctText(v.ret)}% return${costBit}`);

    if (v.cost > 0) {
      const without = Math.ceil(monthlyNeeded({ target, ...plan, cost: 0 }) / 100) * 100;
      costline.textContent = `${rupees(Math.max(0, monthly - without))} of that monthly amount is there only to cover the ${pctText(v.cost)}% yearly cost. Without it, ${rupees(without)} a month reaches the same goal.`;
      costline.hidden = false;
    } else {
      costline.hidden = true;
    }

    const share = Math.round((lo[years] / target) * 100);
    setOut('chart-title', `Where that monthly amount could end, at ${pctText(loRet)}% to ${pctText(hiRet)}% a year.`);
    setOut('key-mid', `At the assumed ${pctText(v.ret)}%`);
    setOut('key-band', `Between ${pctText(loRet)}% and ${pctText(hiRet)}%`);
    setOut('range', `At ${pctText(loRet)}% a year the same monthly amount ends at ${rupeesShort(lo[years])}, about ${share}% of the goal. At ${pctText(hiRet)}% it ends at ${rupeesShort(hi[years])}. A plan is a range to steer inside, checked once a year.`);

    setOut('plan-summary', `${goal.name}, ${rupeesShort(today)} in today’s rupees, ${yrs} away. Future cost ${rupeesShort(target)}. ${rupees(monthly)} a month to start, ${v.step > 0 ? `rising ${pctText(v.step)}% a year` : 'held flat'}. Assumes ${aPct(v.ret)} return (${pctText(loRet)}% to ${pctText(hiRet)}% range), ${pctText(v.infl)}% inflation and ${v.cost > 0 ? `${aPct(v.cost)} yearly cost` : 'no yearly cost'}.`);

    last = { mid, lo, hi, target, years, monthly, step: v.step, ret: v.ret, goal };
    drawChart();
    drawFees();

    const def = isDefault();
    if (def !== wasDefault) {
      wasDefault = def;
      document.dispatchEvent(new CustomEvent('fernhill:plan', { detail: { valid: true, changed: !def } }));
    }
  }

  for (const key of ['pct', 'feerise']) {
    fields[key].input.addEventListener('input', drawFees);
    fields[key].minus.addEventListener('click', drawFees);
    fields[key].plus.addEventListener('click', drawFees);
  }

  Object.keys(fields).forEach((key) => { read(key); paintSlider(fields[key]); });
  update();
  form.removeAttribute('aria-busy');
  // Passage 6 quotes the level point for the essay's own saver. It comes from the same
  // function as every break-even in the table, rounded to the nearest thousand.
  setOut('essay-level', rupees(Math.round(feeTable(ESSAY_STEP).breakEven / 1000) * 1000));
  document.documentElement.dataset.planner = 'ready';

  if ('ResizeObserver' in window && plot) {
    let first = true;
    new ResizeObserver(() => {
      if (first) { first = false; return; }
      drawChart();
    }).observe(plot);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawChart);
}
