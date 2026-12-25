// Entry. Everything on the page is already in the HTML; this file makes the
// walk, the matcher, the drawer and the request form respond.
import { buildGrid, routeAt, dayStats, CAMPS, ROUTE, ROUTE_KM, H_MIN } from './terrain.js';
import { TREKS, MONTHS_LONG, FITNESS, trekById, fmtM, fmtDate, highCamp, heightNotes } from './treks.js';
import { score, suggest, whyEmpty, headline, DEFAULT_RULES, NEW_TO_HEIGHT } from './match.js';
import { initNav, initSwipeBack } from '../../../shared/nav/nav.js';
import { initParts, initSlider, openSheet, toast, banner } from '../../../shared/parts/parts.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lite = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Saved state. Every call is wrapped: private windows and full disks must not break the page.
// The key carries a version, so anything written by an older build is ignored.
const VER = 2;
const store = {
  get(area, key) {
    try { const raw = window[area].getItem(`hr:${key}`); if (!raw) return null; const o = JSON.parse(raw); return o && o.v === VER ? o.d : null; } catch { return null; }
  },
  set(area, key, d) { try { window[area].setItem(`hr:${key}`, JSON.stringify({ v: VER, t: Date.now(), d })); } catch { /* carry on without it */ } },
  del(area, key) { try { window[area].removeItem(`hr:${key}`); } catch { /* nothing to do */ } },
};
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 60));

/* ------------------------------------------------------------------ */
/* terrain grid, shared by the hero drawing and the 3D scene           */
/* ------------------------------------------------------------------ */
const N = lite ? 112 : 192;
let grid = null;
const gridReady = new Promise((res) => {
  const go = () => idle(() => { grid = buildGrid(N); res(grid); });
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
});

/* ------------------------------------------------------------------ */
/* hero: one hundred ridge lines                                       */
/* ------------------------------------------------------------------ */
const heroCanvas = $('.hero__canvas');
function drawHero() {
  if (!grid || !heroCanvas) return;
  const w = heroCanvas.clientWidth, h = heroCanvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  heroCanvas.width = Math.round(w * dpr); heroCanvas.height = Math.round(h * dpr);
  const c = heroCanvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const css = getComputedStyle(root);
  const slate = css.getPropertyValue('--slate').trim();
  const glacier = css.getPropertyValue('--glacier').trim();
  const rhodo = css.getPropertyValue('--rhodo').trim();
  const LINES = 100;
  const V0 = 0.985, V1 = 0.03;
  const yBase = (v) => h * 0.4 + ((V0 - v) / (V0 - V1)) * h * 0.7;
  const sc = (v) => (h / 2700) * (0.26 + 0.17 * ((V0 - v) / (V0 - V1)));
  const row = (v, i) => {
    const y = v * (N - 1), j = Math.min(N - 2, Math.floor(y)), t = y - j;
    return grid[j * N + i] * (1 - t) + grid[(j + 1) * N + i] * t;
  };
  c.lineJoin = 'round';
  for (let k = 0; k < LINES; k++) {
    const v = V0 - (k / (LINES - 1)) * (V0 - V1);
    const vn = V0 - ((k + 1) / (LINES - 1)) * (V0 - V1);
    const yb = yBase(v), s = sc(v);
    c.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * w, y = yb - (row(v, i) - H_MIN) * s;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.lineTo(w, h + 2); c.lineTo(0, h + 2); c.closePath();
    c.fillStyle = slate; c.fill();
    c.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (i / (N - 1)) * w, y = yb - (row(v, i) - H_MIN) * s;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.strokeStyle = glacier; c.globalAlpha = 0.2 + 0.6 * (k / LINES); c.lineWidth = 1; c.stroke();
    // the route, where it lies between this ridge line and the next
    c.globalAlpha = 1; c.strokeStyle = rhodo; c.lineWidth = w < 700 ? 2 : 2.5; c.lineCap = 'round';
    c.beginPath();
    let pen = false;
    for (let i = 0; i < ROUTE.length; i++) {
      const p = ROUTE[i];
      if (p.v <= v + 0.004 && p.v > vn - 0.004) {
        const x = p.u * w, y = yBase(p.v) - (p.e - H_MIN) * sc(p.v) - 1.5;
        if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; }
      } else pen = false;
    }
    c.stroke();
  }
  // the whole route once more on top: dotted where a nearer ridge hides it, so it reads as one line
  c.globalAlpha = 0.75; c.strokeStyle = rhodo; c.lineWidth = 1.5; c.setLineDash([1, 5]); c.lineCap = 'round';
  c.beginPath();
  ROUTE.forEach((p, i) => { const x = p.u * w, y = yBase(p.v) - (p.e - H_MIN) * sc(p.v) - 1.5; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
  c.stroke();
  c.setLineDash([]); c.globalAlpha = 1;
  // start and end, so the line has a beginning and a destination
  const ends = [ROUTE[0], ROUTE[ROUTE.length - 1]];
  ends.forEach((p) => { const x = p.u * w, y = yBase(p.v) - (p.e - H_MIN) * sc(p.v) - 1.5; c.fillStyle = slate; c.strokeStyle = css.getPropertyValue('--snow').trim(); c.lineWidth = 1.5; c.beginPath(); c.rect(x - 3.5, y - 3.5, 7, 7); c.fill(); c.stroke(); });
  heroCanvas.style.opacity = 1;
}
if (heroCanvas) {
  heroCanvas.style.opacity = 0;
  heroCanvas.style.transition = 'opacity var(--dur-max) var(--ease-out)';
  gridReady.then(drawHero);
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(drawHero, 150); });
}

/* ------------------------------------------------------------------ */
/* the walk: scroll-linked route camera + draggable elevation scrubber */
/* ------------------------------------------------------------------ */
const walk = $('#walk');
const track = $('.walk__track');
const view = $('.walk__view');
const plot = $('.scrub__plot');
const handle = $('.scrub__handle');
const dot = $('.scrub__handle span');
const clip = $('.scrub__clip');
const outKm = $('.scrub__km'), outEle = $('.scrub__ele');
const you = $('.map__you');
const dayEls = $$('.daylog .day');
const dayTicks = $$('.scrub__day');
const DAYS = dayStats();
const FOLLOW = 0.88; // share of the scroll spent walking; the rest pulls back to the whole sheet
const E0 = 2700, E1 = 4450; // profile range, same as the builder
const state = { f: 0, P: 0 };
const stage = $('.walk__stage');
const stickTop = () => parseFloat(getComputedStyle(stage).top) || 0;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
// very short screens (a phone on its side) get the flat map: a pinned stage would leave no room for it
let mode3d = !reduced && innerHeight >= 520 && webglOK() && !/[?&]flat\b/.test(location.search);
if (mode3d) root.classList.add('walk-3d');

let plotW = 0;
function measure() { plotW = plot.clientWidth; paint(); }

function dayAt(f, P) {
  if (mode3d ? P > FOLLOW + 0.035 : f > 0.9985) return 5;
  for (let i = 0; i < DAYS.length; i++) if (f <= DAYS[i].f1 + 1e-6) return i + 1;
  return 4;
}
let lastDay = 0;
function paint() {
  const { f, P } = state;
  const p = routeAt(f);
  handle.style.transform = `translate3d(${(f * plotW).toFixed(1)}px,0,0)`;
  dot.style.top = `${(100 - ((p.e - E0) / (E1 - E0)) * 100).toFixed(2)}%`;
  clip.setAttribute('width', (f * 1000).toFixed(1));
  outKm.textContent = `${p.d.toFixed(1)} km`;
  outEle.textContent = fmtM(Math.round(p.e / 10) * 10);
  if (you) you.setAttribute('transform', `translate(${(p.u * 1000).toFixed(1)} ${((1 - p.v) * 1000).toFixed(1)})`);
  const day = dayAt(f, P);
  if (day !== lastDay) {
    lastDay = day;
    dayEls.forEach((el, i) => el.classList.toggle('is-on', i + 1 === day));
    dayTicks.forEach((el, i) => el.classList.toggle('is-on', i + 1 === day));
  }
  plot.setAttribute('aria-valuenow', p.d.toFixed(1));
  const near = CAMPS.find((c) => Math.abs(c.f - f) < 0.012);
  plot.setAttribute('aria-valuetext', `Day ${day}, ${p.d.toFixed(1)} kilometres, ${Math.round(p.e / 10) * 10} metres${near ? ', ' + near.name : ''}`);
}

function trackSpan() { return Math.max(1, track.offsetHeight - stage.offsetHeight); }
function fromScroll() {
  if (!mode3d) return;
  const r = track.getBoundingClientRect();
  state.P = clamp((stickTop() - r.top) / trackSpan());
  state.f = clamp(state.P / FOLLOW);
  paint();
}
function setF(f, instant) {
  f = clamp(f);
  if (mode3d) {
    const top = track.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top - stickTop() + f * FOLLOW * trackSpan(), behavior: 'instant' });
    state.f = f; state.P = f * FOLLOW; paint();
  } else { state.f = f; state.P = f; paint(); }
}

if (walk) {
  let ticking = false;
  if (mode3d) {
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; fromScroll(); }); } }, { passive: true });
  }
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(plot);
  measure();
  if (mode3d) fromScroll();

  // drag
  let dragging = false;
  const at = (e) => { const r = plot.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); };
  plot.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    dragging = true; plot.setPointerCapture(e.pointerId); setF(at(e)); e.preventDefault(); plot.focus({ preventScroll: true });
  });
  plot.addEventListener('pointermove', (e) => { if (dragging) setF(at(e)); });
  const end = () => { dragging = false; };
  plot.addEventListener('pointerup', end); plot.addEventListener('pointercancel', end);
  plot.addEventListener('keydown', (e) => {
    const stops = [0, ...DAYS.map((d) => d.f1)];
    let f = state.f;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') f += 0.02;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') f -= 0.02;
    else if (e.key === 'PageUp') f = stops.find((s) => s > f + 0.004) ?? 1;
    else if (e.key === 'PageDown') f = [...stops].reverse().find((s) => s < f - 0.004) ?? 0;
    else if (e.key === 'Home') f = 0;
    else if (e.key === 'End') f = 1;
    else return;
    e.preventDefault(); setF(f);
  });

  // The flat map is the fallback. Say so once, in a banner that stays until dismissed.
  const bannerEl = $('#walk-banner');
  const tell = (kind, message) => { if (bannerEl && !store.get('sessionStorage', 'banner-' + kind)) banner(bannerEl, { kind: 'info', message, onClose: () => store.set('sessionStorage', 'banner-' + kind, 1) }); };
  const goFlat = (why) => {
    if (!mode3d) return;
    const f = state.f;
    mode3d = false; root.classList.remove('walk-3d'); $('#walk-loading').hidden = true;
    state.f = f; state.P = f; measure();
    tell('flat', why);
  };
  if (!mode3d) {
    if (reduced) tell('reduced', 'Reduced motion is on, so the route is shown on a flat map. Drag the height profile to move along it.');
    else if (innerHeight >= 520 && !/[?&]flat\b/.test(location.search)) tell('flat', 'This browser cannot draw the 3D sheet, so the route is shown on a flat map. Everything else works the same.');
  }

  // 3D scene: fetched when the visitor first moves toward the walk, never during the first load
  if (mode3d) {
    let asked = false;
    const load = () => {
      if (asked) return; asked = true;
      const loading = $('#walk-loading');
      const slow = setTimeout(() => { loading.hidden = false; }, 400);
      const limit = new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 12000));
      Promise.race([Promise.all([import('./scene.js'), gridReady]), limit]).then(([m]) => {
        if (!mode3d) return;
        m.initScene({ canvas: $('.walk__canvas'), labels: $('.walk__labels'), view, grid, N, lite, state, follow: FOLLOW, onLost: () => goFlat('The 3D sheet stopped on this device, so the route is shown on a flat map.') });
        requestAnimationFrame(() => view.classList.add('is-live'));
      }).catch((err) => {
        console.warn('3D view unavailable, showing the map instead.', err);
        goFlat('The 3D sheet did not load, so the route is shown on a flat map. Everything else works the same.');
      }).finally(() => { clearTimeout(slow); loading.hidden = true; });
    };
    const watch = () => {
      const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '100% 0px' });
      io.observe(walk);
    };
    // "approach" means the visitor has started to move: a scroll, a key, a touch, or a link straight to a section
    if (scrollY > 8 || location.hash) watch();
    else {
      const ev = ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'];
      const go = () => { ev.forEach((t) => removeEventListener(t, go)); watch(); };
      ev.forEach((t) => addEventListener(t, go, { passive: true }));
    }
  }
  // back-forward cache and rotation: measure again, the state itself lives in the scroll position
  addEventListener('pageshow', (e) => { if (e.persisted) { measure(); if (mode3d) fromScroll(); } });
}

/* ------------------------------------------------------------------ */
/* steppers (matcher and request form)                                 */
/* ------------------------------------------------------------------ */
$$('.stepper').forEach((st) => {
  const input = $('input', st);
  const [minus, plus] = $$('button', st);
  const sync = () => {
    const v = Number(input.value);
    minus.disabled = v <= Number(input.min); plus.disabled = v >= Number(input.max);
  };
  st.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const v = clamp((Number(input.value) || 0) + Number(b.dataset.step), Number(input.min), Number(input.max));
    input.value = v; sync();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  input.addEventListener('input', sync);
  sync();
});

/* ------------------------------------------------------------------ */
/* trek matcher                                                        */
/* ------------------------------------------------------------------ */
const matcher = $('#matcher');
const fitsEl = $('#fits'), outsEl = $('#outs'), outsWrap = $('#outs-wrap');
const sumEl = $('#match-sum'), emptyEl = $('#match-empty'), emptyWhy = $('#match-empty-why'), emptyFix = $('#match-empty-fix');
const items = new Map($$('.trek').map((li) => [li.dataset.trek, li]));
const openWhy = new Set();
let lastAnswers = null, lastResult = null, emptyChange = null;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function readNum(el, fallback) {
  const v = Number(el.value);
  if (!Number.isFinite(v) || el.value === '') return fallback;
  return clamp(v, Number(el.min), Number(el.max));
}
function answers() {
  const fd = new FormData(matcher);
  return {
    month: Number(fd.get('month')) || 6,
    days: readNum(matcher.elements.days, 9),
    group: readNum(matcher.elements.group, 2),
    fitness: Number(fd.get('fitness')) || 2,
    highest: Number(fd.get('highest')),
    cold: Number(fd.get('cold')) || 2,
    trekked: fd.get('trekked') === '1',
  };
}
function rules() {
  return {
    travelDays: readNum(matcher.elements.travelDays, DEFAULT_RULES.travelDays),
    maxStep: readNum(matcher.elements.maxStep, DEFAULT_RULES.maxStep),
    sleepGuide: readNum(matcher.elements.sleepGuide, DEFAULT_RULES.sleepGuide),
  };
}

const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];
// Why a result sits where it does, worked out from the two rows of points.
function rankWhy(r, prev, i) {
  if (!prev) return 'Ranked first: the best fit for these answers.';
  const d = prev.total - r.total;
  if (d === 0) {
    const why = r.trek.grade > prev.trek.grade ? 'it is the harder grade' : r.trek.grade === prev.trek.grade ? 'it goes higher' : 'of the order of the points';
    return `${ORD[i]}: level with ${prev.trek.name} on fit, and below it because ${why}.`;
  }
  let gap = null;
  r.parts.forEach((p) => { const q = prev.parts.find((x) => x.k === p.k); if (q && q.pts - p.pts > 0 && (!gap || q.pts - p.pts > gap.d)) gap = { d: q.pts - p.pts, label: p.label.toLowerCase(), mine: p.pts, theirs: q.pts }; });
  return `${ORD[i]}: ${d} ${d === 1 ? 'point' : 'points'} behind ${prev.trek.name}${gap ? `, mostly on ${gap.label} (${gap.mine} against ${gap.theirs})` : ''}.`;
}
function heightBlock(r, guide) {
  const t = r.trek;
  const alt = r.parts.find((p) => p.k === 'altitude');
  const lines = [`Highest point about ${fmtM(t.maxAlt)}, highest camp about ${fmtM(highCamp(t))}. ${alt.why}`, ...r.notes];
  return `<div class="verdict__height"><h4>Height</h4><ul>${lines.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`;
}
// A typed value outside the range is said out loud instead of being swapped silently.
function noteBad(input, err, what, used) {
  const v = Number(input.value);
  const bad = input.value === '' || !Number.isFinite(v) || v < Number(input.min) || v > Number(input.max) || !Number.isInteger(v);
  err.hidden = !bad;
  err.textContent = bad ? `${what} must be a whole number from ${input.min} to ${input.max}. The ranking is using ${used} until you change it.` : '';
  if (bad) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}
const OUT_ACTION = { season: 'See when it runs', group: 'See dates with room', time: 'See the day table', altitude: 'See its profile', fitness: 'See the day table', experience: 'See the day table' };

function renderMatch() {
  const a = answers(), ru = rules();
  const res = score(a, ru);
  lastAnswers = a; lastResult = res;
  const month = MONTHS_LONG[a.month - 1];
  noteBad(matcher.elements.days, $('#m-days-err'), 'Days of leave', a.days);
  noteBad(matcher.elements.group, $('#m-group-err'), 'Group size', a.group);

  res.fits.forEach((r, i) => {
    const li = items.get(r.trek.id);
    $('.trek__rank', li).textContent = String(i + 1).padStart(2, '0');
    li.classList.toggle('is-first-step', r.firstStep);
    const id = `why-${r.trek.id}`;
    const open = openWhy.has(id);
    const rows = r.parts.map((p) => `<tr${p.pts / p.max < 0.6 ? ' class="is-weak"' : ''}><th scope="row">${p.label}</th><td>${esc(p.why)}</td><td>${p.pts}/${p.max}</td></tr>`).join('');
    const v = $('.trek__verdict', li);
    v.hidden = false;
    v.innerHTML = `<div class="verdict__top"><p class="verdict__score">${r.total}<small>fit, out of 100</small></p><div><p class="verdict__why">${esc(headline(r))}</p><p class="verdict__rank">${esc(rankWhy(r, res.fits[i - 1], i))}</p></div></div>
      ${heightBlock(r, ru.sleepGuide)}
      <p class="verdict__more"><button type="button" class="link verdict__toggle" aria-expanded="${open}" aria-controls="${id}">How the ${r.total} adds up</button></p>
      <div id="${id}"${open ? '' : ' hidden'}><table class="reasons"><caption class="vh">Points for ${esc(r.trek.name)}</caption><tbody>${rows}</tbody></table>${r.capNote ? `<p class="verdict__cap">${esc(r.capNote)}</p>` : ''}</div>`;
    const req = $('.trek__actions [data-request]', li);
    req.hidden = false;
    req.dataset.dep = r.dep ? r.dep[0] : '';
    req.className = i === 0 ? 'btn btn--small' : 'link';
    const when = r.dep ? fmtDate(r.dep[0]).replace(/ \d{4}$/, '') : '';
    req.textContent = r.firstStep ? `Talk to a leader first${when ? ', about ' + when : ''}` : when ? `Request a place, ${when}` : 'Request a place';
    const ob = $('[data-open-label]', li); if (ob) ob.textContent = 'Open trek';
    fitsEl.appendChild(li);
  });
  res.outs.forEach((r) => {
    const li = items.get(r.trek.id);
    $('.trek__rank', li).textContent = '';
    li.classList.remove('is-first-step');
    const v = $('.trek__verdict', li);
    v.hidden = false;
    v.innerHTML = `<ul class="nolist">${r.no.map((n) => { const cut = n.text.indexOf('. ') + 1; return `<li><b>${esc(n.text.slice(0, cut))}</b>${esc(n.text.slice(cut))}</li>`; }).join('')}</ul>`;
    // the next step depends on why it is out
    const k = r.no[0].k;
    const ob = $('[data-open-label]', li); if (ob) ob.textContent = OUT_ACTION[k] || 'Open trek';
    const req = $('.trek__actions [data-request]', li);
    const ask = r.no.every((n) => n.k === 'altitude' || n.k === 'fitness');
    req.hidden = !ask; req.className = 'link';
    req.dataset.dep = ''; req.textContent = 'Ask a leader what would change this';
    outsEl.appendChild(li);
  });
  outsWrap.hidden = res.outs.length === 0;
  fitsEl.hidden = res.fits.length === 0;
  const nf = res.fits.length, no = res.outs.length;
  const firsts = res.fits.filter((r) => r.firstStep).length;
  const sf = $('#match-safety'); if (sf) sf.hidden = a.highest >= NEW_TO_HEIGHT;
  sumEl.textContent = nf ? `${nf} of 6 fit ${month}, ${a.days} days${firsts ? `, ${firsts === nf ? 'as a first step with conditions' : firsts + ' as a first step'}` : ''}. ${no ? no + ' do not this time.' : 'None ruled out.'}` : `0 of 6 fit ${month}, ${a.days} days.`;
  $('#match-bar-text').textContent = nf ? `${nf} of 6 fit. Best: ${res.fits[0].trek.name}, ${res.fits[0].total}.` : '0 of 6 fit. The reason is in the ranking.';

  // six profiles against the visitor's own height
  const cmp = $('#cmp');
  if (cmp) {
    cmp.style.setProperty('--you', clamp((a.highest - 1500) / 3500, 0, 1) * 100 + '%');
    $('#cmp-you').textContent = a.highest < 1500 ? `Your highest so far, ${a.highest === 0 ? 'sea level' : fmtM(a.highest)}, is below this chart: the dashed line sits on its floor.` : `The dashed line is your highest so far, ${fmtM(a.highest)}.`;
    [...res.fits, ...res.outs].forEach((r) => {
      const col = $(`[data-cmp="${r.trek.id}"]`, cmp);
      if (!col) return;
      const out = r.no.length > 0;
      col.classList.toggle('is-out', out); col.classList.toggle('is-first-step', r.firstStep);
      $('[data-cmp-state]', col).innerHTML = `<span>${r.step > 0 ? '+' + esc(fmtM(r.step)) : 'no higher'}</span><span>${out ? 'not this time' : r.firstStep ? 'first step' : 'fit ' + r.total}</span>`;
    });
  }
  // height notes inside each trek's detail follow the rule in force
  items.forEach((li, id) => {
    const ul = $('[data-height]', li), hn = heightNotes(trekById(id), ru.sleepGuide);
    if (ul) ul.innerHTML = hn.map((n) => `<li>${esc(n)}</li>`).join('');
  });

  // empty state: say what blocks everything, and offer a change that has been tried and does give a result
  emptyEl.hidden = nf > 0;
  if (!nf) {
    emptyWhy.textContent = whyEmpty(a, res, ru);
    const fix = suggest(a, ru);
    emptyFix.hidden = !fix;
    emptyChange = fix ? fix.change : null;
    if (fix) emptyFix.textContent = fix.label;
  }
  store.set('localStorage', 'matcher', { ...a, ...ru });
}

let altSlider = null;
function applyAnswers(o) {
  if (!o) return;
  const e = matcher.elements;
  const put = (name, v) => { if (v != null && e[name]) e[name].value = String(v); };
  ['month', 'days', 'group', 'fitness', 'cold', 'travelDays', 'maxStep', 'sleepGuide'].forEach((k) => put(k, o[k]));
  if (o.trekked != null) put('trekked', o.trekked ? 1 : 0);
  if (o.highest != null) { if (altSlider) altSlider.value = o.highest; else e.highest.value = o.highest; }
  $$('.stepper input', matcher).forEach((i) => i.dispatchEvent(new Event('input')));
}
function snapshot() { return { ...answers(), ...rules() }; }

if (matcher) {
  // "Open trek" buttons replace the inline <details> when scripts run
  items.forEach((li, id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn--ghost btn--small'; b.dataset.open = id;
    b.innerHTML = `<span data-open-label>Open trek</span><span class="vh">: ${esc(trekById(id).name)} profile, day table and departures</span>`;
    const actions = $('.trek__actions', li);
    $('[data-request]', actions).className = 'link';
    actions.prepend(b);
  });
  matcher.addEventListener('input', renderMatch);
  matcher.addEventListener('change', renderMatch);
  matcher.addEventListener('submit', (e) => e.preventDefault());
  altSlider = initSlider($('#alt-slider'), { format: (n) => (n === 0 ? 'Sea level' : fmtM(n)), exactLabel: 'Highest you have slept or walked, in metres, exact value' });
  const START = snapshot();
  applyAnswers(store.get('localStorage', 'matcher'));
  // Putting answers back wipes what the visitor entered, so it always comes with an undo.
  const resetTo = (target, said, from) => {
    const before = snapshot();
    applyAnswers({ ...before, ...target });
    renderMatch();
    toast(said, { action: 'Undo', onAction: () => { applyAnswers(before); renderMatch(); if (from && from.isConnected) from.focus(); } });
  };
  $('#a-reset').addEventListener('click', (e) => resetTo({ ...DEFAULT_RULES }, 'House rules put back.', e.currentTarget));
  $('#m-reset').addEventListener('click', (e) => resetTo(START, 'Answers put back to the start.', e.currentTarget));
  emptyFix.addEventListener('click', () => {
    if (!emptyChange) return;
    const said = emptyFix.textContent;
    resetTo(emptyChange, `Changed: ${said.replace(/^(Try|Show me) /, '').replace(/ instead$/, '')}.`, $('#m-reset'));
    $('#results-h').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  });
  $('.results').addEventListener('click', (e) => {
    const t = e.target.closest('.verdict__toggle');
    if (!t) return;
    const id = t.getAttribute('aria-controls');
    const open = t.getAttribute('aria-expanded') !== 'true';
    t.setAttribute('aria-expanded', open);
    document.getElementById(id).hidden = !open;
    if (open) openWhy.add(id); else openWhy.delete(id);
  });
  renderMatch();
}

/* ------------------------------------------------------------------ */
/* detail drawer (bottom sheet on phones)                              */
/* ------------------------------------------------------------------ */
const drawer = $('#drawer');
let sheet = null, swipe = null, afterSheet = null;
function openDrawer(id, from) {
  const t = trekById(id), li = items.get(id);
  if (!t || !drawer.showModal || drawer.open) return;
  $('#drawer-title').textContent = t.name;
  $('#drawer-where').textContent = `${t.region}. ${t.days.length} days, highest point ${fmtM(t.maxAlt)}.`;
  const body = $('#drawer-body');
  body.replaceChildren($('.detail', li).cloneNode(true));
  body.scrollTop = 0;
  const req = $('#drawer-request');
  const r = lastResult && [...lastResult.fits, ...lastResult.outs].find((x) => x.trek.id === id);
  req.dataset.request = id; req.dataset.dep = r && r.dep ? r.dep[0] : '';
  const out = r && r.no.length > 0;
  req.textContent = r && r.firstStep ? 'Talk to a leader first' : out && r.no.every((n) => n.k === 'altitude' || n.k === 'fitness') ? 'Ask a leader what would change this' : out ? 'Request a place on one of these dates' : r && r.dep ? `Request a place, ${fmtDate(r.dep[0])}` : 'Request a place';
  sheet = openSheet(drawer, { detents: [0.6, 0.94], returnFocus: from });
  // one history entry per open sheet, so the back button closes it instead of leaving the page
  try { history.pushState({ hrSheet: id }, ''); } catch { /* sandboxed frame: the close button still works */ }
  // on wide touch screens the side panel leaves to the right, the way it came
  if (matchMedia('(min-width: 720px)').matches) swipe = initSwipeBack(drawer, { onBack: () => { if (drawer.open) drawer.close(); } });
  sheet.then(() => {
    sheet = null;
    if (swipe && swipe.destroy) swipe.destroy();
    swipe = null;
    drawer.style.transform = '';
    const then = afterSheet; afterSheet = null;
    if (history.state && history.state.hrSheet) {
      if (then) { try { history.replaceState(null, '', '#request'); } catch { /* ignore */ } } else {
        // stepping back to an entry whose address ends in #section makes the browser drop focus: hand it back
        addEventListener('popstate', () => { const give = () => { if (from && from.isConnected && !drawer.open) from.focus({ preventScroll: true }); }; setTimeout(give, 0); setTimeout(give, 80); }, { once: true });
        history.back();
      }
    }
    if (then) then();
  });
}
if (drawer) {
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]');
    if (o) openDrawer(o.dataset.open, o);
  });
  addEventListener('popstate', () => { if (sheet) sheet.close(); });
}

/* ------------------------------------------------------------------ */
/* request form                                                        */
/* ------------------------------------------------------------------ */
const form = $('#request-form');
const confirmEl = $('#confirm');
const LIMITS = { name: 80, phone: 20, email: 120, medical: 600 };

// The one place a request is checked. A real backend would run the same function again on the server.
// Takes plain values, returns cleaned values and a message per bad field.
function validateRequest(raw, placesLeft) {
  const tidy = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const v = {
    dep: String(raw.dep ?? ''),
    group: Number(raw.group),
    name: tidy(raw.name, LIMITS.name),
    phone: tidy(raw.phone, LIMITS.phone),
    email: tidy(raw.email, LIMITS.email),
    medical: String(raw.medical ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITS.medical),
  };
  const errors = {};
  const [id, date] = v.dep.split('|');
  const trek = trekById(id);
  if (!trek || !trek.departures.some(([d]) => d === date)) errors.dep = 'Choose a trek and a departure date.';
  if (!Number.isInteger(v.group) || v.group < 1) errors.group = 'Enter how many places you need, from 1 to 10.';
  else if (v.group > 10) errors.group = 'A group is ten at most. For more than ten, send two requests.';
  else if (v.group > placesLeft) errors.group = `Only ${placesLeft} ${placesLeft === 1 ? 'place is' : 'places are'} left on this departure. Lower the number or pick another date.`;
  if ([...v.name].length < 2) errors.name = 'Enter your name so the leader knows who to ask for.';
  const digits = v.phone.replace(/\D/g, '');
  if (!digits) errors.phone = 'Enter a phone number. The leader calls before confirming.';
  else if (digits.length < 10 || digits.length > 13 || !/^[+\d][\d\s\-()]*$/.test(v.phone)) errors.phone = 'That does not look like a phone number. Use ten digits, or add the country code.';
  if (!v.email) errors.email = 'Enter an email address so the leader can send the kit list.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) errors.email = 'That email address is missing something. It should look like name@example.com.';
  return { values: v, errors };
}

if (form) {
  const el = form.elements;
  const FIELDS = ['dep', 'group', 'name', 'phone', 'email'];
  const read = () => ({ dep: el.dep.value, group: el.group.value, name: el.name.value, phone: el.phone.value, email: el.email.value, medical: el.medical.value });
  const left = () => { const opt = el.dep.selectedOptions[0]; return opt && opt.dataset.left ? Number(opt.dataset.left) : 10; };
  const check = () => validateRequest(read(), left());
  const show = (k, errors = check().errors) => {
    const msg = errors[k] || '';
    const field = $(`[data-field="${k}"]`, form), err = $(`#r-${k}-err`), input = el[k];
    field.classList.toggle('is-bad', !!msg);
    err.hidden = !msg; err.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !msg;
  };

  // draft: kept in this tab as the visitor types (sessionStorage, because it can hold a health note)
  const saveDraft = () => store.set('sessionStorage', 'request', { ...read(), context: $('#r-context-text').textContent });
  const fill = (d) => {
    if (!d) return;
    if (d.dep && [...el.dep.options].some((o) => o.value === d.dep)) el.dep.value = d.dep;
    ['group', 'name', 'phone', 'email', 'medical'].forEach((k) => { if (d[k] != null) el[k].value = String(d[k]).slice(0, LIMITS[k] || 4); });
    el.group.dispatchEvent(new Event('input'));
    if (typeof d.context === 'string' && d.context) { $('#r-context').hidden = false; $('#r-context-text').textContent = d.context.slice(0, 400); }
  };
  fill(store.get('sessionStorage', 'request'));
  form.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);
  let firstTouch = 0;
  form.addEventListener('focusin', () => { if (!firstTouch) firstTouch = performance.now(); });

  // Pressing "Send request" blurs the field you were in. If that blur printed an
  // error, the button would move from under the pointer and the press would miss.
  let pressing = false;
  const sendBtn = $('#r-send');
  sendBtn.addEventListener('pointerdown', () => { pressing = true; });
  ['pointerup', 'pointercancel', 'pointerleave', 'click'].forEach((t) => sendBtn.addEventListener(t, () => setTimeout(() => { pressing = false; }, 0)));
  FIELDS.forEach((k) => {
    el[k].addEventListener('blur', () => { if (!pressing) show(k); });
    el[k].addEventListener('input', () => { if ($(`[data-field="${k}"]`, form).classList.contains('is-bad')) show(k); });
  });
  el.dep.addEventListener('change', () => { show('dep'); if (el.group.value) show('group'); });

  // what the matcher knew travels with the request, in plain sight, and can be left out
  let reqContext = $('#r-context-text').textContent;
  const ctxEl = $('#r-context'), ctxText = $('#r-context-text');
  const setContext = (text) => { reqContext = text || ''; ctxEl.hidden = !reqContext; ctxText.textContent = reqContext; };
  const contextFor = (id) => {
    if (!lastAnswers || !lastResult) return '';
    const a = lastAnswers, r = [...lastResult.fits, ...lastResult.outs].find((x) => x.trek.id === id);
    const verdict = !r ? '' : r.no.length ? ` The matcher ruled ${r.trek.name} out: ${r.no.map((n) => n.text.slice(0, n.text.indexOf('. '))).join(', ').toLowerCase()}.` : r.firstStep ? ` ${r.trek.name} came up as a first step with conditions.` : ` ${r.trek.name} scored ${r.total} of 100.`;
    return `${MONTHS_LONG[a.month - 1]}, ${a.days} days of leave, ${a.group === 1 ? 'one person' : a.group + ' people'}. Fitness: ${FITNESS[a.fitness - 1].toLowerCase()}. ${a.trekked ? 'Has finished a trek of three days or more' : 'Has not finished a trek of three days or more'}. Highest slept or walked: ${a.highest === 0 ? 'sea level' : fmtM(a.highest)}.${verdict}`;
  };
  $('#r-context-x').addEventListener('click', () => { setContext(''); saveDraft(); el.name.focus(); });

  // prefill from any "Request a place" link
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-request]');
    if (!a) return;
    const id = a.dataset.request;
    let dep = a.dataset.dep;
    const t = trekById(id);
    if (!t) return;
    if (!dep) dep = (t.departures.find(([, n]) => n >= (lastAnswers ? lastAnswers.group : 1)) || t.departures[0])[0];
    const go = () => {
      if (!confirmEl.hidden) { confirmEl.hidden = true; form.hidden = false; }
      el.dep.value = `${id}|${dep}`;
      if (lastAnswers) { el.group.value = lastAnswers.group; el.group.dispatchEvent(new Event('input')); }
      setContext(contextFor(id));
      show('dep'); show('group'); saveDraft();
      if (nav && nav.active !== 'request') nav.setBadge('request', { dot: true });
    };
    if (sheet) {
      // the sheet owns a history entry: let it close, swap that entry for #request, then go there
      e.preventDefault();
      afterSheet = () => { go(); $('#request').scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); setTimeout(() => el.name.focus({ preventScroll: true }), reduced ? 0 : 500); };
      sheet.close();
    } else {
      go();
      setTimeout(() => el.name.focus({ preventScroll: true }), reduced ? 0 : 500);
    }
  });

  const btn = sendBtn, label = $('.btn__label', btn), status = $('#r-status'), fail = $('#r-fail'), failWhy = $('#r-fail-why');
  let packing = null, busy = false;

  // The demo has no backend, so "sending" asks this site's own server for this page's headers:
  // a real request that can be slow, fail or time out, carrying nothing the visitor typed.
  async function deliver() {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(new URL('./', location.href), { method: 'HEAD', cache: 'no-store', signal: ctl.signal });
      if (!res.ok) throw new Error('status ' + res.status);
    } catch (err) {
      throw new Error(ctl.signal.aborted ? 'timeout' : navigator.onLine === false ? 'offline' : 'failed');
    } finally { clearTimeout(timer); }
  }

  async function send() {
    if (busy) return; // a second press while sending does nothing
    fail.hidden = true;
    const { values, errors } = check();
    const bad = FIELDS.filter((k) => !show(k, errors));
    if (bad.length) {
      status.textContent = `${bad.length} ${bad.length === 1 ? 'field needs' : 'fields need'} attention.`;
      el[bad[0]].focus();
      return;
    }
    // a filled trap field means a script, not a person: accept nothing and say nothing useful
    if (el.website.value) { status.textContent = 'Thank you.'; return; }
    busy = true;
    btn.setAttribute('aria-disabled', 'true'); btn.classList.add('is-busy'); label.textContent = 'Sending request';
    status.textContent = 'Sending your request to the trek desk.';
    const began = performance.now();
    let problem = '';
    try {
      // nobody fills five fields in under two seconds; a faster submit simply waits the rest out
      await wait(Math.max(0, 2000 - (began - (firstTouch || began))));
      await deliver();
      await wait(Math.max(0, 700 - (performance.now() - began)));
    } catch (err) { problem = err.message; }
    busy = false;
    btn.removeAttribute('aria-disabled'); btn.classList.remove('is-busy'); label.textContent = 'Send request';
    status.textContent = '';
    if (problem) {
      failWhy.textContent = problem === 'timeout' ? 'The trek desk did not answer within 8 seconds.' : problem === 'offline' ? 'This device looks offline.' : 'The connection dropped before it was accepted.';
      fail.hidden = false; $('#r-retry').focus();
      return;
    }
    const [id, dep] = values.dep.split('|');
    const t = trekById(id), m = Number(dep.slice(5, 7));
    const low = t.nightLow[m];
    const data = { trek: t, dep, month: m, ...values };
    packing = data;
    const set = (k, v) => { $(`[data-c="${k}"]`, confirmEl).textContent = v; };
    set('first', data.name.split(' ')[0]);
    set('trek', `${t.name}, ${t.region}`); set('trek2', t.name);
    set('date', `${fmtDate(dep)}, meeting at ${t.meet}`);
    set('group', `${data.group} of 10`);
    set('name', data.name); set('phone', data.phone); set('email', data.email);
    set('medical', data.medical || 'Nothing noted');
    set('context', reqContext || 'Not sent');
    set('month', MONTHS_LONG[m - 1]);
    set('packwhy', `a high point of ${fmtM(t.maxAlt)}, a top camp at ${fmtM(highCamp(t))} and nights near ${low > 0 ? '+' : low < 0 ? '\u2212' : ''}${Math.abs(low)} \u00b0C`);
    store.del('sessionStorage', 'request');
    form.hidden = true; confirmEl.hidden = false; confirmEl.focus();
    confirmEl.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  $('#r-retry').addEventListener('click', send);

  // clearing wipes typed text, so it is undoable
  $('#r-clear').addEventListener('click', (e) => {
    const before = read(), from = e.currentTarget;
    form.reset(); el.group.dispatchEvent(new Event('input')); setContext('');
    FIELDS.forEach((k) => { $(`[data-field="${k}"]`, form).classList.remove('is-bad'); $(`#r-${k}-err`).hidden = true; el[k].removeAttribute('aria-invalid'); });
    fail.hidden = true; status.textContent = '';
    store.del('sessionStorage', 'request');
    toast('Form cleared.', { action: 'Undo', onAction: () => { fill(before); saveDraft(); from.focus(); } });
  });

  $('#c-edit').addEventListener('click', () => { confirmEl.hidden = true; form.hidden = false; saveDraft(); el.dep.focus(); });
  $('#c-download').addEventListener('click', async (e) => {
    if (!packing) return;
    const b = e.currentTarget;
    try {
      const { packingList } = await import('./packing.js');
      const text = packingList(packing);
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = `hundred-ridges-packing-${packing.trek.id}-${MONTHS_LONG[packing.month - 1].toLowerCase()}.txt`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      toast('The packing list did not load. Check the connection and press the button again.');
      b.focus();
    }
  });
}

/* ------------------------------------------------------------------ */
/* shared kits: navigation, tooltips, accordion                        */
/* ------------------------------------------------------------------ */
// The navigation kit ticks the phone when the section changes. Before the first touch the browser
// refuses a vibration and logs it, so the tick is held until the visitor has touched the page.
if (navigator.vibrate) {
  try {
    const real = navigator.vibrate.bind(navigator);
    let touched = false;
    addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => (touched ? real(p) : false) });
  } catch { /* leave the browser's own */ }
}
initParts();

// The wordmark shares the wide bar with the kit's menu button and items. When they need its
// space (large text, narrow window) it moves below the bar instead of printing over them.
function placeMark() {
  const root = document.documentElement, mark = $('.mast__mark'), navEl = $('[data-studio-nav]');
  if (!mark || !navEl) return;
  if (innerWidth < 768) { delete root.dataset.mastBelow; return; }
  const burger = $('.sn-burger', navEl), first = $('[data-studio-nav] > ul a');
  const b = burger ? burger.getBoundingClientRect() : { right: 0 }, f = first ? first.getBoundingClientRect() : { left: innerWidth };
  const slot = parseFloat(getComputedStyle($('.mast')).paddingLeft) || 116;
  const start = root.dataset.mastBelow === undefined ? mark.getBoundingClientRect().left : 116;
  const crowded = b.right + 8 > start || start + mark.offsetWidth + 12 > f.left;
  if (crowded) root.dataset.mastBelow = ''; else delete root.dataset.mastBelow;
}
addEventListener('resize', placeMark);
addEventListener('load', placeMark);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeMark);
requestAnimationFrame(placeMark);


function goWalk(f) {
  walk.scrollIntoView({ block: 'start', behavior: 'instant' });
  if (mode3d) setF(f);
  else { setF(f); $('.walk__track').scrollIntoView({ block: 'start', behavior: 'instant' }); }
  plot.focus({ preventScroll: true });
}
const campJumps = CAMPS.map((c) => ({ label: c.name, hint: `${fmtM(c.e)}, on the walk`, onSelect: () => goWalk(c.f) }));
const trekJumps = TREKS.map((t) => ({ label: t.name, hint: `${t.days.length} days, ${fmtM(t.maxAlt)}`, onSelect: () => { $('#match').scrollIntoView({ block: 'start', behavior: 'instant' }); openDrawer(t.id, document.querySelector(`[data-open="${t.id}"]`)); } }));
const pageJumps = [
  { label: 'The rules behind the ranking', hint: 'Find your trek', onSelect: () => { const d = $('.assume'); d.open = true; d.scrollIntoView({ block: 'center', behavior: 'instant' }); $('summary', d).focus({ preventScroll: true }); } },
  { label: 'What the price covers', hint: 'Before you ask', href: '#how' },
  { label: 'Packing list', hint: 'Sent with a request', href: '#request' },
  { label: 'Turn-back time', hint: 'How we run it', href: '#how' },
];
const index = [...trekJumps, ...campJumps, ...pageJumps];
let nav = null;
try {
  nav = initNav($('[data-studio-nav]'), {
    title: 'Hundred Ridges',
    actions: [
      { label: 'Answer seven questions', href: '#match' },
      { label: 'Request a place', href: '#request' },
      { label: 'Stand on Hampta Pass', onSelect: () => goWalk(CAMPS.find((c) => c.name === 'Hampta Pass').f) },
    ],
    shortcuts: { walk: campJumps },
    labels: { action: 'Find a trek' },
    actionIcon: '<svg viewBox="0 0 24 24" aria-hidden="true" class="hr-act"><path d="M2 19l6-9 4 5 3-4 7 8"/><path d="M17 3v6"/><path d="M17 3h4l-1.5 1.75L21 6.5h-4"/></svg>',
    search: (q) => { const k = q.trim().toLowerCase(); return k ? index.filter((x) => (x.label + ' ' + (x.hint || '')).toLowerCase().includes(k)).slice(0, 8) : []; },
    drawer: [
      ...trekJumps,
      { label: 'Request a place', hint: 'A leader calls within two working days', href: '#request' },
    ],
  });
} catch (err) { console.warn('Navigation kit did not start; the plain links still work.', err); }

// The results list grows when the script fills it in, which pushes later sections down:
// a visitor who arrived on a #link is taken to it again once the page has its final height.
if (location.hash.length > 1) {
  try {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const land = () => target.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (target) { requestAnimationFrame(land); if (document.fonts && document.fonts.ready) document.fonts.ready.then(land); addEventListener('load', () => setTimeout(land, 60), { once: true }); }
  } catch { /* a malformed hash is ignored */ }
}
