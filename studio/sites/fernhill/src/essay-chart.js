// The scroll-scrubbed chart for "Thirty years in one line".
//
// One SVG, six states. A state is two series of 31 year-end values (a and b),
// three weights (how much of the loss fill, the gain fill and the dashed
// face-value line is showing), an axis maximum and one true figure.
//
// The reader's scroll position is the only clock. As the next passage's
// heading climbs towards the reading line the chart moves from one state to
// the next, and it moves back if the reader scrolls back. Nothing is timed.
//
// Figures are never tweened. Every number on the chart belongs to exactly one
// state and is shown only while the lines are at that state; in between, the
// numbers are hidden and only the lines move.

import { growthPath, deflate } from './model.js';
import { rupeesShort } from './format.js';
import { el, r1, linePath, bandPath, tickStep, spread, clamp01, smooth } from './svg.js';
import { EASE_OUT, DUR_IN, dur, reducedMotion } from '../../../shared/motion.js';

const YEARS = 30;
const BASE = { monthly: 25000, years: YEARS, ret: 0.1 };
const INFLATION = 0.06;

function buildStates() {
  const base = growthPath(BASE);
  const late = growthPath({ ...BASE, delay: 5 });
  const cost = growthPath({ ...BASE, cost: 0.01 });
  const real = deflate(base, INFLATION);
  const stepReal = deflate(growthPath({ ...BASE, stepUp: 0.08 }), INFLATION);
  const drift = deflate(growthPath({ ...BASE, delay: 5, cost: 0.01 }), INFLATION);
  const end = (p) => p[YEARS];
  const none = { loss: 0, gain: 0, ghost: 0 };
  return {
    ghost: base,
    states: [
      { a: base, b: base, ...none, yMax: 6e7, ann: end(base), sign: '', kind: 'none', lead: 'end' },
      { a: base, b: late, ...none, loss: 1, yMax: 6e7, ann: end(base) - end(late), sign: '', kind: 'loss', lead: 'gap' },
      { a: base, b: cost, ...none, loss: 1, yMax: 6e7, ann: end(base) - end(cost), sign: '', kind: 'loss', lead: 'gap' },
      { a: real, b: real, ...none, ghost: 1, yMax: 6e7, ann: end(real), sign: '', kind: 'ghost', lead: 'none' },
      { a: stepReal, b: real, ...none, gain: 1, yMax: 2.5e7, ann: end(stepReal) - end(real), sign: '+', kind: 'gain', lead: 'gap' },
      { a: stepReal, b: drift, ...none, loss: 1, yMax: 2.5e7, ann: end(stepReal) - end(drift), sign: '', kind: 'loss', lead: 'gap' },
    ],
  };
}

// Which part of a move each thing uses, as [start, end] of the scroll
// progress between two passages. Anything not listed uses the whole move.
// 2 to 3: the dashed face-value line appears where the line was, then the
//         line sinks to what it buys today.
// 3 to 4: the dashed line leaves and the axis rescales first; only then does
//         the stepped-up line peel away from the flat one. The lines never cross.
const SEQ = {
  2: { ghost: [0, 0.4], loss: [0, 0.45], a: [0.15, 1], b: [0.15, 1] },
  3: { ghost: [0, 0.35], yMax: [0.1, 0.55], a: [0.5, 1], gain: [0.5, 1] },
  4: { gain: [0, 0.7], loss: [0.3, 1] },
};

// How close to a state (in passages) the lines must be before its numbers show.
const SHOW_WITHIN = 0.04;
const HIDE_BEYOND = 0.1;

export function initEssayChart() {
  const figure = document.getElementById('essay-chart');
  const plot = document.getElementById('essay-plot');
  const passages = Array.from(document.querySelectorAll('.passage[data-state]'));
  if (!figure || !plot || !passages.length) return;

  const title = figure.querySelector('.chart__title');
  const count = document.getElementById('chart-count');
  const keyList = figure.querySelector('.chart__key');
  const keyA = figure.querySelector('.key--a .key__text');
  const keyB = figure.querySelector('.key--b');
  const keyBText = keyB.querySelector('.key__text');
  const { states, ghost } = buildStates();
  const lastState = states.length - 1;

  plot.textContent = '';
  const svg = el('svg', { role: 'img', 'aria-labelledby': 'chart-title', focusable: 'false' }, plot);
  const defs = el('defs', {}, svg);
  for (const name of ['loss', 'ghost']) {
    const p = el('pattern', { id: `hatch-${name}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(40)' }, defs);
    el('line', { class: `c-hatch-${name}`, x1: 0, y1: 0, x2: 0, y2: 6 }, p);
  }
  const clipRect = el('rect', {}, el('clipPath', { id: 'essay-clip' }, defs));
  const gTicks = el('g', {}, svg);
  const gX = el('g', {}, svg);
  const gapLoss = el('path', { class: 'c-gap c-gap-loss' }, svg);
  const gapGain = el('path', { class: 'c-gap c-gap-gain' }, svg);
  // Everything about the face-value line is clipped to the plot, so it leaves
  // through the top when the axis rescales.
  const gGhost = el('g', { 'clip-path': 'url(#essay-clip)' }, svg);
  const gapGhost = el('path', { class: 'c-gap c-gap-ghost' }, gGhost);
  const lineG = el('path', { class: 'c-line c-line-ghost' }, gGhost);
  const dotG = el('circle', { class: 'c-dot c-dot-ghost', r: 3.5 }, gGhost);
  const endG = el('text', { class: 'c-end c-end-ghost' }, gGhost);
  const base = el('line', { class: 'c-base' }, svg);
  const lineB = el('path', { class: 'c-line c-line-b' }, svg);
  const lineA = el('path', { class: 'c-line c-line-a' }, svg);
  const dotB = el('circle', { class: 'c-dot c-dot-b', r: 3.5 }, svg);
  const dotA = el('circle', { class: 'c-dot c-dot-a', r: 4 }, svg);
  const endB = el('text', { class: 'c-end c-end-b' }, svg);
  const endA = el('text', { class: 'c-end c-end-a' }, svg);
  const leader = el('path', { class: 'c-leader' }, svg);
  const leaderDot = el('circle', { class: 'c-leader-dot', r: 2 }, svg);
  const knock = { 'paint-order': 'stroke', stroke: 'var(--paper)', 'stroke-width': 5, 'stroke-linejoin': 'round' };
  const annValue = el('text', { class: 'c-ann-value', ...knock }, svg);
  const annText = el('text', { class: 'c-ann-text', ...knock }, svg);

  const ticks = new Map();
  let geo = null;
  let nearest = -1;
  let noteWidth = 0;
  let target = 0; // where the scroll says the chart should be, 0 to 5
  let shown = 0; // where it is drawn
  let raf = 0;
  let lastFrame = 0;

  function measure() {
    const box = plot.getBoundingClientRect();
    const w = Math.max(240, Math.round(box.width));
    const h = Math.max(150, Math.round(box.height));
    const small = w < 420;
    geo = { w, h, l: 1, r: 62, t: 10, b: 24, small };
    geo.pw = w - geo.l - geo.r;
    geo.ph = h - geo.t - geo.b;
    geo.xs = Array.from({ length: YEARS + 1 }, (_, y) => geo.l + (geo.pw * y) / YEARS);
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    clipRect.setAttribute('x', 0);
    clipRect.setAttribute('y', geo.t - 1);
    clipRect.setAttribute('width', w);
    clipRect.setAttribute('height', h);

    gX.textContent = '';
    for (let y = 0; y <= YEARS; y += 5) {
      const x = geo.xs[y];
      el('line', { class: 'c-base', x1: r1(x), x2: r1(x), y1: h - geo.b, y2: h - geo.b + 4 }, gX);
      // Every fifth year gets a tick. 25 has no label because "30 years" needs the room.
      if (y === 25 || (small && y % 10)) continue;
      const t = el('text', { class: 'c-axis-text', x: r1(x), y: h - 5, 'text-anchor': y === 0 ? 'start' : y === YEARS ? 'end' : 'middle' }, gX);
      t.textContent = y === 0 ? 'Today' : y === YEARS ? '30 years' : String(y);
    }
    base.setAttribute('x1', geo.l);
    base.setAttribute('x2', geo.l + geo.pw);
    base.setAttribute('y1', h - geo.b);
    base.setAttribute('y2', h - geo.b);
    annValue.style.fontSize = small ? '24px' : '';
    annText.style.fontSize = small ? '14.5px' : '';
    noteWidth = annText.getComputedTextLength();
  }

  function drawTicks(yMax, yOf) {
    const step = tickStep(yMax, geo.ph > 250 ? 6 : 3);
    const wanted = new Set();
    for (let v = step; v <= yMax * 1.001; v += step) wanted.add(Math.round(v));
    for (const v of wanted) {
      if (!ticks.has(v)) {
        const g = el('g', { class: 'c-tick' }, gTicks);
        const line = el('line', { class: 'c-grid' }, g);
        const text = el('text', { class: 'c-axis-text' }, g);
        text.textContent = rupeesShort(v, false);
        ticks.set(v, { g, line, text });
      }
    }
    for (const [v, t] of ticks) {
      const y = yOf(v);
      if (!wanted.has(v) && y < geo.t - 40) {
        t.g.remove();
        ticks.delete(v);
        continue;
      }
      t.g.classList.toggle('is-on', wanted.has(v) && y >= geo.t - 1);
      t.line.setAttribute('x1', geo.l);
      t.line.setAttribute('x2', geo.l + geo.pw);
      t.line.setAttribute('y1', r1(y));
      t.line.setAttribute('y2', r1(y));
      t.text.setAttribute('x', geo.l);
      t.text.setAttribute('y', r1(y - 5));
    }
  }

  // The words and figures of one state. Nothing here is interpolated.
  function setCopy(n) {
    if (n === nearest) return;
    nearest = n;
    const s = states[n];
    const d = passages[n].dataset;
    title.textContent = d.title;
    if (count) count.textContent = `Passage ${n + 1} of ${passages.length}`;
    keyA.textContent = d.a;
    keyBText.textContent = d.b;
    keyB.hidden = !d.b;
    keyB.dataset.kind = s.kind;
    annValue.textContent = s.sign + rupeesShort(s.ann);
    annText.textContent = d.note;
    noteWidth = annText.getComputedTextLength();
    endA.textContent = rupeesShort(s.a[YEARS], false);
    endB.textContent = rupeesShort(s.b[YEARS], false);
    endG.textContent = rupeesShort(ghost[YEARS], false);
    figure.dataset.state = String(n);
    svg.dataset.kind = s.kind;
    passages.forEach((p, k) => p.classList.toggle('is-active', k === n));
  }

  const setOpacity = (node, v) => { node.style.opacity = v <= 0.001 ? '0' : v >= 0.999 ? '1' : v.toFixed(3); };

  function render() {
    const i = Math.min(lastState - 1, Math.floor(shown));
    const f = shown - i;
    const from = states[i];
    const to = states[i + 1];
    const seq = SEQ[i] || {};
    const w = (name) => {
      const [s, e] = seq[name] || [0, 1];
      return smooth(clamp01((f - s) / (e - s)));
    };
    const mix = (name) => from[name] + (to[name] - from[name]) * w(name);
    const series = (name) => {
      const k = w(name);
      if (k === 0) return from[name];
      if (k === 1) return to[name];
      return from[name].map((v, y) => v + (to[name][y] - v) * k);
    };

    const a = series('a');
    const b = series('b');
    const yMax = mix('yMax');
    const loss = mix('loss');
    const gain = mix('gain');
    const ghostW = mix('ghost');
    const pair = clamp01(loss + gain);

    const n = Math.round(shown);
    setCopy(n);
    const dist = Math.abs(shown - n);
    const settled = clamp01((HIDE_BEYOND - dist) / (HIDE_BEYOND - SHOW_WITHIN));
    const s = states[n];

    const { xs, h, t, b: bottom, ph, l, pw } = geo;
    const yOf = (v) => t + ph * (1 - v / yMax);
    drawTicks(yMax, yOf);

    const ya = a.map(yOf);
    const yb = b.map(yOf);
    const yg = ghost.map(yOf);
    lineA.setAttribute('d', linePath(xs, ya));
    lineB.setAttribute('d', linePath(xs, yb));
    lineG.setAttribute('d', linePath(xs, yg));
    const between = bandPath(xs, ya, yb);
    gapLoss.setAttribute('d', between);
    gapGain.setAttribute('d', between);
    gapGhost.setAttribute('d', bandPath(xs, yg, ya));
    setOpacity(gapLoss, loss);
    setOpacity(gapGain, gain);
    setOpacity(gGhost, ghostW);

    // The comparison line is oxblood when it marks a loss and grey when it is only a reference.
    const tone = `color-mix(in srgb, var(--oxblood) ${Math.round((loss / Math.max(0.001, loss + gain)) * 100)}%, var(--ink-faint))`;
    lineB.style.stroke = tone;
    dotB.style.fill = tone;
    endB.style.fill = tone;
    setOpacity(lineB, pair);
    setOpacity(dotB, pair);

    const xEnd = xs[YEARS];
    for (const [dot, ys] of [[dotA, ya], [dotB, yb], [dotG, yg]]) {
      dot.setAttribute('cx', r1(xEnd));
      dot.setAttribute('cy', r1(ys[YEARS]));
    }

    const labelY = pair > 0.5
      ? spread([ya[YEARS] + 4, yb[YEARS] + 4], 15, t + 10, h - bottom - 2)
      : [ya[YEARS] + 4, yb[YEARS] + 4];
    endA.setAttribute('x', r1(xEnd + 9));
    endA.setAttribute('y', r1(labelY[0]));
    endB.setAttribute('x', r1(xEnd + 9));
    endB.setAttribute('y', r1(labelY[1]));
    endG.setAttribute('x', r1(xEnd + 9));
    endG.setAttribute('y', r1(yg[YEARS] + 4));
    setOpacity(endA, settled);
    setOpacity(endB, settled * (s.kind === 'loss' || s.kind === 'gain' ? 1 : 0));
    setOpacity(endG, settled);
    keyList.style.opacity = settled >= 0.999 ? '' : settled.toFixed(3);

    // The note sits in the empty top-left of the plot. Its leader stops on the
    // near edge of what it describes, so it never crosses a line.
    const ax = l + (geo.small ? 52 : 64);
    const ay = t + (geo.small ? 30 : 40);
    annValue.setAttribute('x', ax);
    annValue.setAttribute('y', ay);
    annText.setAttribute('x', ax);
    annText.setAttribute('y', ay + (geo.small ? 19 : 23));
    setOpacity(annValue, settled);
    setOpacity(annText, settled);

    const at = 26;
    const tx = s.lead === 'gap' ? xs[at] : xEnd - 7;
    const ty = s.lead === 'gap' ? ya[at] - 5 : ya[YEARS] - 7;
    const sx = ax + Math.min(noteWidth + 10, pw * 0.62);
    const sy = ay + (geo.small ? 14 : 18);
    const show = s.lead !== 'none' && ty - sy > 6 && tx - sx > 12;
    if (show) leader.setAttribute('d', `M${r1(sx)} ${r1(sy)}Q${r1(tx)} ${r1(sy)} ${r1(tx)} ${r1(ty)}`);
    leaderDot.setAttribute('cx', r1(tx));
    leaderDot.setAttribute('cy', r1(ty));
    setOpacity(leader, show ? settled : 0);
    setOpacity(leaderDot, show ? settled : 0);
  }

  // Where the scroll says the chart should be. Each passage after the first
  // owns a short stretch of scroll: from its heading appearing low on the
  // screen to its heading reaching the reading line.
  function scrollTarget() {
    const vh = window.innerHeight;
    const style = getComputedStyle(figure);
    const box = figure.getBoundingClientRect();
    // Pinned above the text (phones, tablets) or standing beside it (wide screens)?
    const beside = box.left >= passages[0].getBoundingClientRect().right - 1;
    const pinnedOnTop = style.position === 'sticky' && !beside;
    const top = pinnedOnTop ? Math.min(box.bottom, vh * 0.6) : 0;
    // The reading line: where a heading is when its passage has become the one being read.
    // Beside the text (wide screens) that is a little above the middle. Under a pinned
    // chart it is lower in what is left of the screen.
    // The change is spread over a short stretch below the line, short enough that the passage
    // above is still settled while it is being read.
    const area = vh - top;
    const line = pinnedOnTop ? top + area * 0.48 : vh * 0.42;
    const range = pinnedOnTop ? Math.max(90, area * 0.24) : Math.max(90, Math.min(vh * 0.26, vh - line));
    let pos = 0;
    for (let i = 1; i < passages.length; i += 1) {
      pos += clamp01((line + range - passages[i].getBoundingClientRect().top) / range);
    }
    return pos;
  }

  function fadeIn() {
    if (plot.animate) plot.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(DUR_IN), easing: EASE_OUT });
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, Math.max(1, now - lastFrame));
    lastFrame = now;
    // Follow the scroll closely, with just enough lag to smooth wheel steps.
    shown += (target - shown) * (1 - Math.exp(-dt / 85));
    if (Math.abs(target - shown) < 0.002) shown = target;
    render();
    if (shown !== target) raf = requestAnimationFrame(frame);
  }

  function follow(instant) {
    const next = scrollTarget();
    if (reducedMotion()) {
      // No travel: the chart is always at a whole state, and a change is a quick fade.
      const whole = Math.min(lastState, Math.floor(next + 1e-6));
      if (whole === shown && !instant) return;
      target = whole;
      shown = whole;
      cancelAnimationFrame(raf);
      raf = 0;
      render();
      if (!instant) fadeIn();
      return;
    }
    target = next;
    if (instant || Math.abs(target - shown) > 1.5) {
      // A jump (an anchor link, a restored scroll position): do not replay
      // every state on the way, land on the right one.
      shown = target;
      cancelAnimationFrame(raf);
      raf = 0;
      render();
      if (!instant) fadeIn();
      return;
    }
    if (!raf && shown !== target) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  let queued = false;
  let near = true;
  function onScroll() {
    if (queued || !near) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      follow(false);
    });
  }

  measure();
  follow(true);

  window.addEventListener('scroll', onScroll, { passive: true });
  // Coming back from the back-forward cache or a discarded tab: redraw where the page now is.
  window.addEventListener('pageshow', () => { measure(); follow(true); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      near = entries[0].isIntersecting;
      if (near) onScroll();
    }, { rootMargin: '30% 0px' }).observe(figure.parentElement);
  }
  if ('ResizeObserver' in window) {
    let first = true;
    new ResizeObserver(() => {
      if (first) { first = false; return; }
      measure();
      follow(true);
    }).observe(plot);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); render(); });
}
