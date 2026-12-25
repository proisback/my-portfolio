// Section 01 controller. One state (month, hour) feeds the readouts, the
// generation curve, the month bars, the SVG diagram and, once loaded, the 3D
// roof. Scroll position sets the hour directly (scrubbed, not eased) until
// the visitor takes a control.
import { sunDiagram, genCurve, monthBars, sunReadout, sunSystem } from './render.js';
import { sunPosition, MONTHS, DAY_START, DAY_END, clock } from './solar.js';

const $ = (sel) => document.querySelector(sel);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SCROLL_FROM = 7;
const SCROLL_TO = 18;
const LOAD_TIMEOUT = 12000;
const DIAGRAM_TAG = 'Sun arc diagram, Pune 18.5\u00B0 N';

export function initSunpath({ reduced, initial, getEstimate, onChange, notices }) {
  const section = $('#sunpath');
  const track = $('#sun-track');
  const pin = track.querySelector('.sun-pin');
  const stage = $('#sun-stage');
  const canvas = $('#sun-canvas');
  const timeEl = $('#sun-time');
  const monthEl = $('#sun-month');
  const timeExact = $('#sun-time-exact');
  const monthExact = $('#sun-month-exact');
  const status = $('#sun-status');
  const handback = $('#sun-handback');
  const loadBtn = $('#stage-3d');
  const loadingEl = $('#stage-loading');
  const points = $('#stage-points');
  const svg = { diagram: $('[data-svg="sunDiagram"]'), curve: $('[data-svg="genCurve"]'), bars: $('[data-svg="monthBars"]') };
  const outs = {};
  document.querySelectorAll('#sunpath [data-out]').forEach((el) => { (outs[el.dataset.out] ||= []).push(el); });

  const state = { month: Number(monthEl.value), hour: Number(timeEl.value) };
  if (initial) { state.month = initial.month; state.hour = clamp(initial.hour, DAY_START, DAY_END); }
  let mode = reduced || initial ? 'manual' : 'scroll';
  let scene = null;
  let drawnMonth = -1;
  let onScreen = false;
  let lastShare = -1;
  const pinQuery = matchMedia('(min-width: 960px) and (min-height: 820px)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  function draw() {
    const { state: est, result } = getEstimate();
    const r = { ...sunReadout(state.month, state.hour), sunSystem: sunSystem(est, result, state.month, state.hour) };
    Object.entries(r).forEach(([key, text]) => (outs[key] || []).forEach((el) => { if (el.textContent !== text) el.textContent = text; }));
    svg.curve.innerHTML = genCurve(state.month, state.hour);
    if (!scene) svg.diagram.innerHTML = sunDiagram(state.month, state.hour);
    if (drawnMonth !== state.month) { svg.bars.innerHTML = monthBars(state.month); drawnMonth = state.month; }
    timeEl.setAttribute('aria-valuetext', `${r.sunTime}, output ${r.sunOut} of rated`);
    monthEl.setAttribute('aria-valuetext', `${r.sunMonth}, ${r.sunYield} kilowatt-hours per kilowatt a day`);
    const quarter = Math.round(state.hour * 4) / 4;
    if (document.activeElement !== timeEl) timeEl.value = String(quarter);
    if (document.activeElement !== timeExact) timeExact.value = clock(quarter);
    if (document.activeElement !== monthEl) monthEl.value = String(state.month);
    if (document.activeElement !== monthExact) monthExact.value = String(state.month);
    stage.classList.toggle('is-night', Boolean(scene) && sunPosition(MONTHS[state.month].day, state.hour).alt <= 0);
    if (scene) {
      const share = result.status === 'ok' ? result.roofUsed : 1;
      if (share !== lastShare) {
        scene.setArray(share);
        lastShare = share;
        $('#stage-tag').textContent = result.status === 'ok'
          ? `Typical 16 m by 10 m roof with ${Math.round(share * 100)}% of its usable area filled, as in your estimate. Panels show the share of roof used, not a panel count. Tilted 15\u00B0 south.`
          : 'Typical 16 m by 10 m roof, panels tilted 15\u00B0 south.';
      }
      scene.update(state);
    }
  }
  const changed = () => { draw(); onChange({ month: state.month, hour: state.hour }); };

  function setMode(next) {
    mode = next;
    handback.hidden = reduced || mode === 'scroll';
    status.textContent = mode === 'scroll' ? 'Scroll is driving the time of day.' : reduced ? 'Use either control, or the arrow keys.' : 'You have the controls.';
  }

  // 0 to 1 across the time the stage is properly on screen, at any height.
  function progress() {
    const vh = innerHeight;
    if (pinQuery.matches) {
      const r = track.getBoundingClientRect();
      const top = pin.getBoundingClientRect().top;
      const travel = Math.max(1, r.height - pin.offsetHeight);
      return clamp((Math.max(top, 0) - r.top - vh * 0.03) / (travel - vh * 0.1), 0, 1);
    }
    // Unpinned: the day starts when 60% of the stage has come into view and
    // ends as its top reaches the bar, so 18:00 is reached with the whole
    // stage still on screen.
    const r = stage.getBoundingClientRect();
    const h = Math.min(r.height, vh);
    const start = vh - 0.6 * h;
    const end = (innerWidth >= 768 ? 60 : 52) + 12;
    return clamp((start - r.top) / Math.max(1, start - end), 0, 1);
  }
  let ticking = false;
  function onScroll() {
    if (mode !== 'scroll' || !onScreen || ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (mode !== 'scroll') return;
      const h = SCROLL_FROM + progress() * (SCROLL_TO - SCROLL_FROM);
      if (Math.abs(h - state.hour) < 0.01) return;
      state.hour = h;
      draw();
    });
  }

  const take = () => { if (mode !== 'manual') setMode('manual'); };
  timeEl.addEventListener('input', () => { take(); state.hour = Number(timeEl.value); changed(); });
  monthEl.addEventListener('input', () => { take(); state.month = Number(monthEl.value); changed(); });
  timeExact.addEventListener('change', () => {
    const m = /^(\d{2}):(\d{2})/.exec(timeExact.value);
    if (!m) return;
    take();
    state.hour = clamp(Number(m[1]) + Number(m[2]) / 60, DAY_START, DAY_END);
    changed();
  });
  monthExact.addEventListener('change', () => { take(); state.month = Number(monthExact.value); changed(); });
  // The bars are a pointer shortcut on desktop. On touch screens they are a
  // readout and the month control above them is the control.
  svg.bars.addEventListener('click', (e) => {
    const bar = e.target.closest('[data-month]');
    if (!bar || !finePointer.matches) return;
    take();
    state.month = Number(bar.dataset.month);
    changed();
  });
  handback.addEventListener('click', () => { setMode('scroll'); onScroll(); timeEl.focus(); });

  // Dragging the model scrubs time. Seen from the north, east is on the left,
  // so a drag to the right moves the sun on towards evening.
  let dragX = null;
  canvas.addEventListener('pointerdown', (e) => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX;
    if (Math.abs(dx) < 2) return;
    dragX = e.clientX;
    take();
    state.hour = clamp(state.hour + (dx / canvas.clientWidth) * 13, DAY_START, DAY_END);
    changed();
  });
  const endDrag = () => { dragX = null; canvas.classList.remove('is-dragging'); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  setMode(mode);
  draw();

  if (!reduced) {
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
  }

  // Load the 3D roof only when the section is near, and only if WebGL exists.
  let loading = false;
  let told = false;
  const io = new IntersectionObserver((entries) => {
    // Several entries can arrive together; the last one is the current state.
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) { onScroll(); loadScene(false); }
  }, { rootMargin: '500px 0px' });
  io.observe(section);

  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { return false; }
  }
  function backToDiagram() {
    scene = null;
    lastShare = -1;
    stage.classList.remove('is-3d', 'is-night');
    canvas.hidden = true;
    points.hidden = true;
    $('#stage-compass').hidden = true;
    $('#stage-north').hidden = true;
    $('#tip-tilt').hidden = true;
    $('#stage-tag').textContent = DIAGRAM_TAG;
    draw();
  }

  async function loadScene(asked) {
    if (loading || scene) return;
    if (!hasWebGL()) {
      if (!told) { told = true; notices('#sun-notices', { kind: 'info', message: '3D is not available on this device. The drawing shows the same sun path, and the controls work the same way.', dismissible: true }); }
      return;
    }
    // Reduced motion: the still drawing is the default. The model is offered,
    // not imposed, and only redraws when a control is moved.
    if (reduced && !asked) { loadBtn.hidden = false; return; }
    loading = true;
    loadBtn.hidden = true;
    loadingEl.hidden = false;
    try {
      const { createScene } = await Promise.race([
        import('./scene.js'),
        new Promise((_, reject) => { setTimeout(() => reject(new Error('The 3D chunk took too long')), LOAD_TIMEOUT); }),
      ]);
      const lite = matchMedia('(max-width: 760px), (pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) <= 4;
      canvas.hidden = false;
      const made = createScene(canvas, { lite });
      const fit = () => {
        const r = stage.getBoundingClientRect();
        if (!r.width || !r.height) return;
        made.resize(canvas.clientWidth || r.width, canvas.clientHeight || r.height);
        made.points().forEach(({ key, x, y }) => {
          const el = points.querySelector(`[data-pt="${key}"]`);
          el.style.left = `${(x * 100).toFixed(2)}%`;
          el.style.top = `${(y * 100).toFixed(2)}%`;
        });
      };
      stage.classList.add('is-3d');
      points.hidden = false;
      fit();
      new ResizeObserver(fit).observe(stage);
      scene = made;
      $('#stage-north').hidden = false;
      $('#tip-tilt').hidden = false;
      const compass = $('#stage-compass');
      compass.hidden = false;
      $('#compass-needle').setAttribute('transform', `rotate(${made.northAngle.toFixed(1)} 20 20)`);
      // Nothing renders while the tab is hidden; redraw once when it returns.
      document.addEventListener('visibilitychange', () => { if (!document.hidden && scene) made.update(state); });
      addEventListener('pageshow', (e) => { if (e.persisted && scene) { fit(); made.update(state); } });
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); backToDiagram(); });
      loadingEl.hidden = true;
      draw();
    } catch (err) {
      console.debug('3D roof unavailable, keeping the diagram', err);
      loading = false;
      loadingEl.hidden = true;
      canvas.hidden = true;
      stage.classList.remove('is-3d');
      notices('#sun-notices', {
        kind: 'problem',
        message: 'The 3D roof model did not load. The drawing shows the same sun path, and the controls still work.',
        action: 'Try again',
        onAction: (close) => { if (typeof close === 'function') close(); loadScene(true); },
        dismissible: true,
      });
    }
  }
  loadBtn.addEventListener('click', () => loadScene(true));

  return {
    refresh: draw,
    set(month, hour) { take(); state.month = month; state.hour = clamp(hour, DAY_START, DAY_END); changed(); },
  };
}
