// Scroll-linked section drawing. Each caption drives one layer: strokes draw
// (--p), hatches fill (--f), notes arrive (--n). The last caption sweeps the
// sun, and the slider under the drawing moves it by hand at any time.
import { sunState, clock, parseClock, rayPath, pts, FLOOR_Y, T_MIN, T_MAX } from './sun.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const FULL = [-80, 30, 1560, 850];
// close-up views for narrow screens, one per layer: x, y, width, height
// Desktop views: framed close while the base goes in, pulled back for the roof,
// full width for the sun. The ground line sits at the same height in each.
const CAMS_WIDE = [
  [-75, 342, 820, 447],
  [-75, 55, 1480, 807],
  [-75, 55, 1480, 807],
  [-75, 55, 1480, 807],
  [150, 221, 1100, 599],
  FULL,
];
const CAMS = [
  [400, 440, 480, 440],
  [-62, 380, 440, 404],
  [150, 470, 420, 386],
  [90, 280, 560, 515],
  [495, 300, 440, 405],
  [372, 62, 716, 660],
];

export function initSection() {
  const svg = document.getElementById('sec');
  const stage = document.querySelector('.stage');
  const scrolly = document.querySelector('.scrolly');
  const steps = [...document.querySelectorAll('.step')];
  if (!svg || !stage || steps.length !== 6) return;
  const layers = [...svg.querySelectorAll('.sl')];

  /* ---- sun ---- */
  const slider = document.getElementById('sun-time');
  const el = (k) => document.querySelectorAll(`[data-sun="${k}"]`);
  const beam = el('beam')[0], mask = el('mask')[0], lit = el('lit')[0], mark = el('mark')[0];
  const clockEl = document.getElementById('sun-clock'), metresEl = el('metres')[0], wallEl = el('wall')[0], westEl = el('west')[0], rayEl = el('ray')[0];
  let nearMode = false;
  let sunT = Number(slider.value);
  let manual = false;

  function setSun(t, fromSlider) {
    sunT = clamp(t, T_MIN, T_MAX);
    const s = sunState(sunT);
    const p = pts(s.beam);
    beam.setAttribute('points', p);
    mask.setAttribute('points', p);
    lit.setAttribute('d', s.lit ? `M${s.lit[0].toFixed(1)} ${FLOOR_Y + 3}H${s.lit[1].toFixed(1)}` : 'M0 0');
    const at = nearMode ? s.near : s.pos;
    mark.setAttribute('transform', `translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`);
    rayEl.setAttribute('d', rayPath(s.dir));
    wallEl.textContent = s.wallMetres.toFixed(1);
    westEl.textContent = s.westMetres.toFixed(1);
    if (document.activeElement !== clockEl) clockEl.value = clock(sunT);
    metresEl.textContent = s.litMetres.toFixed(1);
    slider.setAttribute('aria-valuetext', `${clock(sunT)}, direct sun on ${s.litMetres.toFixed(1)} metres of paving, ${s.westMetres.toFixed(1)} metres of the west wall and ${s.wallMetres.toFixed(1)} metres of the east wing's wall`);
    if (!fromSlider) slider.value = String(Math.round(sunT * 4) / 4);
  }
  slider.addEventListener('input', () => { manual = true; setSun(Number(slider.value), true); });
  // The exact time: a native time field beside the slider.
  clockEl.addEventListener('change', () => {
    const t = parseClock(clockEl.value);
    if (Number.isNaN(t)) { clockEl.value = clock(sunT); return; }
    manual = true;
    setSun(t);
    clockEl.value = clock(sunT);
  });
  setSun(sunT, true);

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* ---- scroll ---- */
  // Phones in portrait get the pinned close-up. A phone on its side gets the
  // two-column layout, so it is not 'narrow' here.
  const narrow = window.matchMedia('(max-width: 599px), (max-width: 899px) and (min-height: 521px)');
  let active = false;
  let queued = false;
  let lastVB = '';
  let lastNow = -1;
  const nowItems = [...document.querySelectorAll('.stage__now li')];

  function frame() {
    queued = false;
    const vh = window.innerHeight;
    const isNarrow = narrow.matches;
    if (isNarrow !== nearMode) { nearMode = isNarrow; svg.classList.toggle('is-near', isNarrow); setSun(sunT, true); }
    const stageBottom = isNarrow ? stage.getBoundingClientRect().bottom : 0;
    const start = vh * 0.94;
    const span = isNarrow ? Math.max(180, (vh - stageBottom) * 0.8) : vh * 0.5;
    let top = -1;
    let topT = 0;

    steps.forEach((step, i) => {
      const r = step.getBoundingClientRect();
      const anchor = isNarrow ? r.top : r.top + Math.min(r.height, vh) * 0.3;
      const t = clamp((start - anchor) / span);
      if (t > 0) { top = i; topT = t; }
      const g = layers[i];
      if (i < 5) {
        g.style.setProperty('--p', ease(clamp(t / 0.7)).toFixed(3));
        g.style.setProperty('--f', clamp((t - 0.4) / 0.35).toFixed(3));
        g.style.setProperty('--n', clamp((t - 0.62) / 0.38).toFixed(3));
      } else {
        g.style.setProperty('--f', clamp(t / 0.6).toFixed(3));
        stage.classList.toggle('has-sun', t > 0.15);
        g.style.setProperty('--n', clamp((t - 0.3) / 0.5).toFixed(3));
        if (!manual && t > 0) {
          const sweep = clamp((vh * 0.6 - r.top) / (r.height * 0.72));
          setSun(T_MIN + 0.5 + sweep * (T_MAX - T_MIN - 1));
        }
      }
    });

    const now = Math.max(0, top);
    if (now !== lastNow) { nowItems.forEach((li, i) => li.classList.toggle('is-on', i === now)); lastNow = now; }

    const cams = isNarrow ? CAMS : CAMS_WIDE;
    const vb = top >= 0 ? mix(top === 0 ? cams[0] : cams[top - 1], cams[top], top === 0 ? 1 : ease(clamp(topT / 0.6))) : cams[0];
    const s = vb.map((v) => v.toFixed(1)).join(' ');
    if (s !== lastVB) { svg.setAttribute('viewBox', s); lastVB = s; fitLabels(vb, isNarrow); }
  }

  // Labels are never drawn smaller than 11.5 px, whatever the zoom. On the phone
  // close-ups a label that would be cut by the edge of the frame is hidden whole.
  const texts = [...svg.querySelectorAll('text')];
  let lastTx = '';
  function fitLabels(vb, isNarrow) {
    const fw = svg.clientWidth, fh = svg.clientHeight;
    if (!fw || !fh) return;
    const scale = Math.min(fw / vb[2], fh / vb[3]);
    const tx = Math.max(21, 11.5 / scale).toFixed(1);
    if (tx !== lastTx) { svg.style.setProperty('--tx', tx + 'px'); lastTx = tx; }
    if (!isNarrow) { if (svg.dataset.trim) { texts.forEach((t) => { t.style.visibility = ''; }); delete svg.dataset.trim; } return; }
    svg.dataset.trim = '1';
    // what is actually on screen: the view box, plus the letterbox either side of it
    const w = fw / scale, h = fh / scale;
    const x0 = vb[0] - (w - vb[2]) / 2 + 3, y0 = vb[1] - (h - vb[3]) / 2 + 3, x1 = x0 + w - 6, y1 = y0 + h - 6;
    for (const t of texts) {
      if (t.closest('[data-sun="mark"]')) continue;
      const b = t.getBBox();
      const inside = b.x >= x0 && b.x + b.width <= x1 && b.y >= y0 && b.y + b.height <= y1;
      const want = inside ? '' : 'hidden';
      if (t.style.visibility !== want) t.style.visibility = want;
    }
  }

  function request() {
    if (!active || queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(frame);
  }

  new IntersectionObserver((entries) => {
    active = entries[0].isIntersecting;
    if (active) request();
  }, { rootMargin: '60% 0px 60% 0px' }).observe(scrolly);

  window.addEventListener('scroll', request, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) request(); });
  window.addEventListener('pageshow', request);
  window.addEventListener('resize', () => { lastVB = ''; request(); }, { passive: true });
  narrow.addEventListener('change', request);
  document.documentElement.classList.add('is-scrolled');
  active = true;
  frame();
}
