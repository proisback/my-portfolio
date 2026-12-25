// Entry. Everything here enhances markup that is already in index.html.
// The tower (Three.js) is loaded later from ./tower.js, never on the critical path.
import {
  FLOORS, getHome, floorHomes, openCount, nearestOpenFloors, heightAboveRoad, matches,
  emi, short, rupees, num, STATUS_LABEL, minDownPct,
} from './inventory.js';
import { planSVG, planRoomsHTML, lightNote, plateSVG, homeRowsHTML, EL } from './draw.js';
import { initNav, initSwipeBack, haptic } from '../../../shared/nav/nav.js';
import { initParts, initSlider, openSheet as openKitSheet, toast, banner } from '../../../shared/parts/parts.js';
import { dur } from '../../../shared/motion.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

const state = { floor: 17, filter: 'all', home: null, exploring: false, dusk: 0 };
let tower = null;
let nav = null;

/* ================= What the visitor has done so far, kept in this browser =================
   One versioned record. Every call is wrapped: private mode, a full disk or an old shape
   all fall back to a fresh start without an error. Nothing leaves the device. */
const STORE_KEY = 'aangan27.draft';
const STORE_V = 2;
const store = {
  read() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      return d && d.v === STORE_V && typeof d === 'object' ? d : {};
    } catch { return {}; }
  },
  write(patch) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...store.read(), ...patch, v: STORE_V, at: Date.now() })); } catch { /* works without it */ }
  },
  clear() { try { localStorage.removeItem(STORE_KEY); } catch { /* nothing to clear */ } },
};
const saved = store.read();
if (Number.isInteger(saved.floor) && saved.floor >= 1 && saved.floor <= FLOORS) state.floor = saved.floor;
if (['all', '2', '3'].includes(saved.filter)) state.filter = saved.filter;

const stage = $('stage');
const explorer = $('floors');
const root = document.documentElement;

/* ================= Scroll: light, ruler, explore mode ================= */
const sections = ['top', 'plot', 'floors', 'building', 'visit'].map((id) => ({ id, el: $(id), link: document.querySelector(`[data-ruler="${id}"]`) }));
let metrics = { vh: 1, max: 1, duskEnd: 1 };

function measure() {
  const vh = innerHeight;
  const max = Math.max(1, root.scrollHeight - vh);
  const top = (el) => el.getBoundingClientRect().top + scrollY;
  metrics = { vh, max, duskEnd: Math.max(vh * 0.5, top(explorer) - vh * 0.5) };
  for (const s of sections) {
    s.top = top(s.el);
    s.link?.parentElement.style.setProperty('--p', clamp(s.top / max).toFixed(4));
  }
  root.style.setProperty('--stage-left', `${Math.round(stage.getBoundingClientRect().left)}px`);
}

const CLOCK = ['Late afternoon', 'Sunset', 'Lights on'];
let lastPhase = -1;
let lastLevel = '';
const heroName = $('hero-h');
let lastClock = '';

function onScroll() {
  const y = scrollY;
  const { vh, max, duskEnd } = metrics;
  const dusk = clamp((y - vh * 0.12) / (duskEnd - vh * 0.12));
  // two beats: the light warms (afternoon to sunset), then it darkens (sunset to dusk)
  const warm = smooth(0.05, 0.55, dusk);
  const sky = smooth(0.6, 0.92, dusk);
  state.dusk = dusk;
  root.style.setProperty('--dusk', dusk.toFixed(3));
  stage.style.setProperty('--warm', warm.toFixed(3));
  stage.style.setProperty('--sky', sky.toFixed(3));
  stage.style.setProperty('--flip', clamp((sky - 0.4) / 0.14).toFixed(3));

  const minutes = Math.round((16 * 60 + 40 + dusk * 150) / 5) * 5;
  const clock = `${Math.floor(minutes / 60) - 12}:${String(minutes % 60).padStart(2, '0')} pm`;
  if (clock !== lastClock) { $('stage-clock').textContent = clock; lastClock = clock; }
  const phase = dusk < 0.5 ? 0 : dusk < 0.82 ? 1 : 2;
  if (phase !== lastPhase) { $('stage-phase').textContent = CLOCK[phase]; lastPhase = phase; }

  // ruler
  const p = clamp(y / max);
  root.style.setProperty('--page', p.toFixed(4));
  const level = Math.round(27 * (1 - p));
  // phones: how far the big name has collapsed into the kit's title strip, so the clock can step down under it
  const hb = heroName.getBoundingClientRect();
  root.style.setProperty('--title-p', clamp((52 - hb.top) / (hb.height || 1)).toFixed(3));

  // explore mode: the explorer owns the middle of the screen
  const r = explorer.getBoundingClientRect();
  const exploring = r.top < vh * 0.62 && r.bottom > vh * 0.45;
  if (exploring !== state.exploring) {
    state.exploring = exploring;
    document.body.classList.toggle('is-exploring', exploring);
  }
  // the ruler's numeral is the level you are at: the chosen floor while exploring, the scroll level elsewhere
  const shown = exploring ? String(state.floor) : level === 0 ? 'G' : String(level);
  if (shown !== lastLevel) { $('ruler-level').textContent = shown; lastLevel = shown; }
  tower?.set({ dusk, exploring, floor: state.floor, home: state.home });
}

let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; onScroll(); });
}, { passive: true });
addEventListener('resize', () => { measure(); onScroll(); });
if (document.fonts?.ready) document.fonts.ready.then(() => { measure(); onScroll(); });
new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);

/* ================= Explorer ================= */
const plate = $('plate');
const homesList = $('homes');
const scrub = $('scrub');
const scrubTrack = $('scrub-track');
const ticks = [];
for (let f = 1; f <= FLOORS; f++) {
  const i = document.createElement('i');
  i.style.bottom = `${((f - 1) / (FLOORS - 1)) * 100}%`;
  scrubTrack.appendChild(i);
  ticks.push(i);
}

function pushAvailability() {
  tower?.setAvailability((f, l) => { const h = getHome(f, l); return h.status === 'available' && matches(h, state.filter); });
}

function paintTicks() {
  ticks.forEach((t, idx) => {
    const n = openCount(idx + 1, state.filter);
    t.style.width = `${6 + n * 6}px`;
    t.classList.toggle('has-open', n > 0);
  });
}

function renderFloor({ keepFocus = false } = {}) {
  const f = state.floor;
  const focusedHome = keepFocus && document.activeElement?.dataset?.home;
  $('floor-n').textContent = f;
  const open = openCount(f, 'all');
  let avail = `${open === 0 ? 'No homes' : `${open} of 4 homes`} available.`;
  if (state.filter !== 'all') {
    const mine = openCount(f, state.filter);
    const other = open - mine;
    const word = { 2: 'two', 3: 'three' };
    avail = `${mine} of 2 ${word[state.filter]}-bedroom homes available.${other ? ` ${other} ${word[state.filter === '2' ? 3 : 2]}-bedroom ${other > 1 ? 'homes are' : 'home is'} open too.` : ''}`;
  }
  $('floor-meta').textContent = `About ${heightAboveRoad(f)} m above the road. ${avail}`;
  plate.innerHTML = plateSVG(f, state.filter, state.home && state.home.floor === f ? state.home.letter : null);
  homesList.innerHTML = homeRowsHTML(f, state.filter);
  if (focusedHome) homesList.querySelector(`[data-home$="${focusedHome.slice(-1)}"]:not([disabled])`)?.focus();
  $('floor-up').disabled = f >= FLOORS;
  $('floor-down').disabled = f <= 1;

  // scrubber
  scrub.setAttribute('aria-valuenow', f);
  scrub.setAttribute('aria-valuetext', `Floor ${f}, ${open} of 4 homes available`);
  scrub.style.setProperty('--at', ((f - 1) / (FLOORS - 1)).toFixed(4));
  $('scrub-n').textContent = String(f).padStart(2, '0');
  $('el-sel')?.setAttribute('y', (EL.ground - 24 - f * EL.fh).toFixed(2));

  // empty state
  const empty = $('empty');
  const openHere = openCount(f, state.filter);
  if (openHere === 0) {
    const what = state.filter === 'all' ? 'Nothing is' : `No ${state.filter} BHK is`;
    $('empty-text').textContent = `${what} available on floor ${f} right now.`;
    const { below, above } = nearestOpenFloors(f, state.filter);
    const set = (btn, n) => { btn.hidden = n === null; if (n !== null) { btn.textContent = `Go to floor ${n}`; btn.dataset.floor = n; } };
    set($('empty-below'), below);
    set($('empty-above'), above);
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }
  tower?.set({ dusk: state.dusk, exploring: state.exploring, floor: f, home: state.home });
}

function setFloor(f, opts) {
  f = clamp(Math.round(f), 1, FLOORS);
  if (f === state.floor) return;
  state.floor = f;
  if (state.home && state.home.floor !== f) state.home = null;
  renderFloor(opts);
  if (state.exploring) $('ruler-level').textContent = lastLevel = String(f);
  if (navigator.userActivation?.hasBeenActive) haptic(); // a tick only after a real touch, where the device has one
  store.write({ floor: f });
}

// Hero: start low, in the middle or high up. Each goes to the nearest floor that still has a home.
document.querySelectorAll('[data-start]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); startAt({ low: 4, mid: 14, high: 24 }[el.dataset.start]); }));


$('floor-up').addEventListener('click', () => setFloor(state.floor + 1));
$('floor-down').addEventListener('click', () => setFloor(state.floor - 1));
$('empty-below').addEventListener('click', (e) => setFloor(Number(e.currentTarget.dataset.floor)));
$('empty-above').addEventListener('click', (e) => setFloor(Number(e.currentTarget.dataset.floor)));

$('filter').addEventListener('change', (e) => {
  state.filter = e.target.value;
  store.write({ filter: state.filter });
  paintTicks();
  pushAvailability();
  renderFloor();
});

// scrubber: keys and drag
const KEYS = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 };
function floorKeys(e) {
  if (e.key in KEYS) { e.preventDefault(); setFloor(state.floor + KEYS[e.key]); }
  else if (e.key === 'Home') { e.preventDefault(); setFloor(1); }
  else if (e.key === 'End') { e.preventDefault(); setFloor(FLOORS); }
}
scrub.addEventListener('keydown', floorKeys);
$('floor-up').addEventListener('keydown', floorKeys);
$('floor-down').addEventListener('keydown', floorKeys);

function scrubFrom(e) {
  const r = scrubTrack.getBoundingClientRect();
  setFloor(1 + (1 - clamp((e.clientY - r.top) / r.height)) * (FLOORS - 1));
}
scrub.dataset.noSwipe = ''; // the nav kit's swipes never start on the scrubber
scrub.addEventListener('pointerdown', (e) => {
  scrub.setPointerCapture(e.pointerId);
  scrub.focus({ preventScroll: true });
  scrubFrom(e);
  const move = (ev) => scrubFrom(ev);
  const up = () => { scrub.removeEventListener('pointermove', move); scrub.removeEventListener('pointerup', up); scrub.removeEventListener('pointercancel', up); };
  scrub.addEventListener('pointermove', move);
  scrub.addEventListener('pointerup', up);
  scrub.addEventListener('pointercancel', up);
});

// the SVG elevation takes clicks when the 3D tower is not running
$('stage-draw').addEventListener('click', (e) => {
  if (!state.exploring) return;
  const svg = e.currentTarget.querySelector('svg');
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const f = Math.ceil((EL.ground - 24 - pt.y) / EL.fh);
  if (f >= 1 && f <= FLOORS) setFloor(f);
});

homesList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-home]');
  if (btn && !btn.disabled) openSheet(btn.dataset.home, btn);
});
plate.addEventListener('click', (e) => {
  const g = e.target.closest('.plate-home.is-available');
  if (g) openSheet(`${state.floor}-${g.dataset.letter}`, homesList.querySelector(`[data-home="${state.floor}-${g.dataset.letter}"]`));
});

/* ================= Home sheet (the kit's bottom sheet) + EMI ================= */
const sheet = $('sheet');
const sheetInner = $('sheet-inner');
let sheetHome = getHome(17, 'C');
let sheetSession = null;   // the kit's promise for the open sheet; it carries close()
let poppedShut = false;
const CAST_TO = 14;        // the slab stands at this floor (see "Where construction stands")
const notCast = (f) => (f > CAST_TO ? ` Floor ${f} is not cast yet: the slab stands at floor ${CAST_TO}, so a visit shows you the sample home and the site.` : '');

function fillSheet(h) {
  sheetHome = h;
  $('sheet-title').textContent = h.code;
  $('sheet-sub').textContent = `${h.type} on the ${h.cornerName} corner, floor ${h.floor} of ${FLOORS}.${notCast(h.floor)}`;
  $('sheet-plan').innerHTML = planSVG(h.letter);        // built from our own plan data, never from visitor input
  $('sheet-rooms').innerHTML = planRoomsHTML(h.letter);
  $('sheet-carpet').textContent = `${num(h.carpet)} sq ft`;
  $('sheet-facing').textContent = h.facing;
  $('sheet-floor').textContent = `${h.floor} of ${FLOORS}, about ${heightAboveRoad(h.floor)} m up`;
  $('sheet-light').textContent = lightNote(h.letter);
  $('sheet-parking').textContent = h.beds === 3 ? 'Two covered spaces' : 'One covered space';
  $('sheet-price').textContent = short(h.price);
  $('sheet-price-full').textContent = `${rupees(h.price)}: ${num(h.carpet)} sq ft at ${rupees(h.rate)} per sq ft, rounded to the nearest ₹1,000.`;
  $('sheet-cta').textContent = `Request a visit for ${h.code}`;
  $('crumb-floor').textContent = `Floor ${h.floor}`;
  $('crumb-home').textContent = h.code;
  calcEmi();
}

function openSheet(code, from) {
  if (sheetSession) return;
  const [f, l] = code.split('-');
  const h = getHome(Number(f), l);
  state.home = h;
  fillSheet(h);
  setVisitHome(h);
  renderFloor();
  store.write({ home: h.code });
  nav?.setBadge('visit'); // the visit form now names this home; the dot clears when that section is seen
  const back = from || homesList.querySelector(`[data-home="${h.code}"]`) || document.activeElement;
  // phones: half height first, so the tower above stays in view with this home lit
  sheetSession = openKitSheet(sheet, { detents: [0.56, 0.92], returnFocus: back });
  sheetInner.scrollTop = 0;
  try { history.pushState({ ...(history.state || {}), sheet: h.code }, ''); } catch { /* back still works without it */ }
  sheetSession.then(() => {
    sheetSession = null;
    // closed by the button, Escape, a drag or the scrim: take our history entry back out
    if (!poppedShut && history.state && history.state.sheet) history.back();
    poppedShut = false;
    (homesList.querySelector(`[data-home="${sheetHome.code}"]`) || back)?.focus({ preventScroll: true });
  });
}

function closeSheet() {
  return sheetSession ? (sheetSession.close(null), sheetSession) : Promise.resolve();
}
// the back button closes the sheet first
addEventListener('popstate', () => { if (sheetSession) { poppedShut = true; sheetSession.close(null); } });
// tablets get the kit's side panel from the right: a swipe to the right sends it back
if (matchMedia('(min-width: 720px) and (max-width: 899px)').matches) initSwipeBack(sheet, { onBack: closeSheet });

sheet.querySelectorAll('[data-crumb]').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  const up = a.dataset.crumb === 'tower';
  closeSheet().then(() => { if (up) $('floors').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }); });
}));
$('crumb-home').addEventListener('click', (e) => e.preventDefault());
$('sheet-cta').addEventListener('click', (e) => {
  e.preventDefault();
  closeSheet().then(() => {
    goStep(1);
    $('visit').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(() => $('visit-form-h').focus({ preventScroll: true }), dur(400));
  });
});
$('visit-form-h').tabIndex = -1;

const emiDown = $('emi-down');
const emiRate = $('emi-rate');
const emiYears = $('emi-years');

function fieldError(input, errEl, message) {
  if (message) {
    errEl.textContent = message;
    errEl.hidden = false;
    input.setAttribute('aria-invalid', 'true');
  } else {
    errEl.hidden = true;
    errEl.textContent = '';
    input.removeAttribute('aria-invalid');
  }
  return !message;
}

function calcEmi() {
  const price = sheetHome.price;
  // the slider cannot go below the smallest own contribution a lender can accept at this price
  const floorPct = minDownPct(price);
  if (Number(emiDown.min) !== floorPct) emiDown.min = String(floorPct);
  if (Number(emiDown.value) < floorPct) emiDown.value = String(floorPct);
  const pct = Number(emiDown.value);
  const down = (price * pct) / 100;
  $('emi-down-out').textContent = `${pct}%, ${short(down)}`;
  store.write({ emi: { down: emiDown.value, rate: emiRate.value, years: emiYears.value } });
  const rate = emiRate.value === '' ? NaN : Number(emiRate.value);
  const years = emiYears.value === '' ? NaN : Number(emiYears.value);
  const okRate = fieldError(emiRate, $('emi-rate-err'), rate >= 0 && rate <= 20 ? '' : 'Enter a rate between 0 and 20.');
  const okYears = fieldError(emiYears, $('emi-years-err'), years >= 1 && years <= 30 ? '' : 'Enter a tenure between 1 and 30 years.');
  $('emi-loan').textContent = short(price - down);
  if (!okRate || !okYears) {
    $('emi-monthly').textContent = 'Check the rate and tenure above.';
    $('emi-monthly').parentElement.classList.add('is-bad');
    $('emi-interest').textContent = 'Not calculated';
    return;
  }
  $('emi-monthly').parentElement.classList.remove('is-bad');
  const r = emi(price - down, rate, years);
  $('emi-monthly').textContent = rupees(r.emi);
  $('emi-interest').textContent = short(r.interest);
}
if (saved.emi) {
  if (saved.emi.down >= minDownPct(sheetHome.price) && saved.emi.down <= 80) emiDown.value = saved.emi.down;
  if (typeof saved.emi.rate === 'string') emiRate.value = saved.emi.rate.slice(0, 6);
  if (typeof saved.emi.years === 'string') emiYears.value = saved.emi.years.slice(0, 4);
}
// the kit pairs the slider with a number field, so an exact percentage can be typed
initSlider($('emi-down-wrap'), { format: (n) => `${n}%, ${short((sheetHome.price * n) / 100)}`, onInput: calcEmi, exactLabel: 'Down payment, exact percent' });
[emiRate, emiYears].forEach((el) => el.addEventListener('input', calcEmi));
$('emi').addEventListener('submit', (e) => e.preventDefault());

/* ================= Visit request ================= */
const form = $('visit-form');
const steps = [...form.querySelectorAll('.vstep')];
const stepItems = [...$('stepper').children];
const vFloor = $('v-floor');
const vHome = $('v-home');
let step = 0;
let sending = false;
let formTouched = 0; // when the visitor first touched the form: a request sent sooner than a person could type is held back

function visitHome() { return getHome(Number(vFloor.value), vHome.value); }

function describeHome() {
  const h = visitHome();
  const base = `${h.code}: ${h.type}, ${num(h.carpet)} sq ft carpet, facing ${h.facing.toLowerCase()}.`;
  $('v-summary').textContent = h.status === 'available' ? `${base} Indicative price ${short(h.price)}.${notCast(h.floor)}` : `${base} ${STATUS_LABEL[h.status]}.`;
  stepItems[0].querySelector('span').textContent = `Home ${h.code}`;
  return h;
}

function setVisitHome(h) {
  vFloor.value = String(h.floor);
  vHome.value = h.letter;
  check('home');
}

/* The site office keeps Thane time. Days and arrival times are worked out in IST whatever zone
   the visitor's device is in, so nobody abroad is offered a slot that has already passed. */
const IST = 330 * 60000; // India has no daylight saving
const utc = { timeZone: 'UTC' };
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', ...utc });
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', ...utc });
const longFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', ...utc });
const iso = (d) => d.toISOString().slice(0, 10);
const SLOT_LABEL = { '10:00': '10:00 am', '12:00': '12 noon', '15:00': '3:00 pm', '17:30': '5:30 pm' };
// the instant a Thane day and time name, as a real Date
const slotInstant = (day, slot) => {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = slot.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST);
};
const awayFromIST = new Date().getTimezoneOffset() !== -330;
{
  const wrap = $('v-days');
  // "today" in Thane, held as a UTC-midnight date so it is read with the UTC getters only
  const t = new Date(Date.now() + IST);
  const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
  let made = 0;
  while (made < 8) {
    d.setUTCDate(d.getUTCDate() + 1); // from tomorrow in Thane, so every slot offered is still ahead
    if (d.getUTCDay() === 1) continue; // closed on Mondays
    const label = document.createElement('label');
    label.className = 'chip';
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'day', value: iso(d) });
    const span = document.createElement('span');
    span.append(dayFmt.format(d));
    const small = document.createElement('small');
    small.textContent = dateFmt.format(d);
    span.append(small);
    label.append(input, span);
    wrap.append(label);
    made++;
  }
  wrap.hidden = false;
  const native = $('v-date');
  native.hidden = true;
  native.disabled = true;
  $('v-date-label').removeAttribute('for');
}
const picked = (name) => form.querySelector(`input[name="${name}"]:checked`);

function zoneNote() {
  const day = picked('day')?.value;
  const slot = picked('slot')?.value;
  let text = 'All times are Thane time (IST).';
  if (awayFromIST && day && slot) {
    const local = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(slotInstant(day, slot));
    text += ` ${SLOT_LABEL[slot]} there is ${local} on your clock.`;
  }
  $('v-zone').textContent = text;
}

/* One validation function. It takes plain values and returns one message per field ('' when fine).
   The page calls it for a single field on blur and for everything on send; a real server would run
   the same function again on what it receives, because nothing typed in a browser can be trusted. */
const cleanMobile = (v) => v.replace(/[\s\-().]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
function validateVisit(v, now = Date.now()) {
  const e = { home: '', day: '', slot: '', name: '', mobile: '' };
  const h = getHome(Number(v.floor), v.letter);
  if (!h) e.home = 'Choose a floor from 1 to 27 and a home from A to D.';
  else if (h.status !== 'available') {
    const others = floorHomes(h.floor).filter((x) => x.status === 'available').map((x) => x.code);
    const why = h.status === 'sold' ? 'is sold' : 'is on hold for another buyer';
    const hint = others.length ? `On this floor ${others.join(' and ')} ${others.length > 1 ? 'are' : 'is'} available.` : 'Nothing else is available on this floor. Try the floor above or below.';
    e.home = `${h.code} ${why}. ${hint}`;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.day)) e.day = 'Choose a day. We are closed on Mondays.';
  if (!SLOT_LABEL[v.slot]) e.slot = 'Choose an arrival time.';
  if (!e.day && !e.slot && slotInstant(v.day, v.slot).getTime() <= now) e.slot = 'That time has already passed in Thane. Choose a later time or day.';
  const name = v.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2) e.name = 'Enter the name we should ask for at the gate.';
  else if (name.length > 80) e.name = 'Keep the name under 80 characters.';
  else if (!/\p{L}/u.test(name)) e.name = 'A name needs at least one letter.';
  else if (/https?:|www\.|[<>]/i.test(name)) e.name = 'A name cannot contain a web address or angle brackets.';
  const raw = v.mobile.trim();
  const m = cleanMobile(raw);
  if (!m) e.mobile = 'Enter your mobile number so we can confirm the visit.';
  else if (m.startsWith('+')) { // a number from outside India, typed with its country code
    if (!/^\+\d{8,15}$/.test(m)) e.mobile = 'After the + use digits only: country code, then the number.';
  } else if (!/^\d+$/.test(m)) e.mobile = 'Use digits only, for example 98200 12345.';
  else if (m.length !== 10) e.mobile = `That is ${m.length} digits. An Indian mobile number has 10. For another country, start with + and the country code.`;
  else if (!/^[6-9]/.test(m)) e.mobile = 'Indian mobile numbers start with 6, 7, 8 or 9.';
  return e;
}
const readVisit = () => ({
  floor: vFloor.value, letter: vHome.value,
  day: picked('day')?.value || '', slot: picked('slot')?.value || '',
  name: $('v-name').value, mobile: $('v-mobile').value,
});
const FIELD = {
  home: () => [vHome, $('v-home-err')],
  day: () => [$('v-days'), $('v-date-err')],
  slot: () => [form.querySelector('[aria-labelledby="v-slot-label"]'), $('v-slot-err')],
  name: () => [$('v-name'), $('v-name-err')],
  mobile: () => [$('v-mobile'), $('v-mobile-err')],
};
// show the result for the named fields; true when all of them are fine
function check(...names) {
  if (names.includes('home')) describeHome();
  const e = validateVisit(readVisit());
  return names.map((n) => fieldError(...FIELD[n](), e[n])).every(Boolean);
}
const STEP_FIELDS = [['home'], ['day', 'slot'], ['name', 'mobile']];

vFloor.addEventListener('change', () => check('home'));
vHome.addEventListener('change', () => check('home'));
$('v-name').addEventListener('blur', () => { $('v-name').value = $('v-name').value.trim().replace(/\s+/g, ' '); check('name'); });
$('v-mobile').addEventListener('blur', () => check('mobile'));
// while typing, a message only ever clears; it never appears mid-word
$('v-name').addEventListener('input', () => { if ($('v-name').hasAttribute('aria-invalid')) check('name'); });
$('v-mobile').addEventListener('input', () => {
  $('v-mobile').parentElement.classList.toggle('is-abroad', $('v-mobile').value.trim().startsWith('+'));
  if ($('v-mobile').hasAttribute('aria-invalid')) check('mobile');
});
form.addEventListener('change', (e) => {
  if (e.target.name === 'day') { check('day'); zoneNote(); if (picked('slot')) check('slot'); }
  if (e.target.name === 'slot') { check('slot'); zoneNote(); }
});
const saveVisit = () => store.write({ visit: { ...readVisit(), step } });
form.addEventListener('input', () => { formTouched ||= Date.now(); saveVisit(); });
form.addEventListener('change', saveVisit);
form.addEventListener('focusin', () => { formTouched ||= Date.now(); });
// A press on a step button must not blur the field first: the blur shows an error line, the layout
// moves, and the click lands on nothing. Holding focus still keeps the first click.
['v-next', 'v-back', 'v-submit'].forEach((id) => $(id).addEventListener('mousedown', (e) => e.preventDefault()));

function focusFirstInvalid(scope) {
  const bad = scope.querySelector('[aria-invalid="true"]');
  if (!bad) return;
  (bad.matches('input, select') ? bad : bad.querySelector('input'))?.focus();
}

function goStep(n) {
  step = clamp(n, 0, steps.length - 1);
  steps.forEach((s, i) => s.classList.toggle('is-active', i === step));
  stepItems.forEach((li, i) => {
    li.classList.toggle('is-done', i < step);
    if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
  });
  $('v-back').hidden = step === 0;
  $('v-next').hidden = step === steps.length - 1;
  $('v-submit').hidden = step !== steps.length - 1;
}
form.classList.add('is-stepped');

function fillVisit(v) {
  if (getHome(Number(v.floor), v.letter)) { vFloor.value = String(v.floor); vHome.value = v.letter; }
  form.querySelectorAll('input[name="day"], input[name="slot"]').forEach((r) => { r.checked = r.value === (r.name === 'day' ? v.day : v.slot); });
  $('v-name').value = typeof v.name === 'string' ? v.name.slice(0, 80) : '';
  $('v-mobile').value = typeof v.mobile === 'string' ? v.mobile.slice(0, 17) : '';
  $('v-mobile').parentElement.classList.toggle('is-abroad', $('v-mobile').value.trim().startsWith('+'));
  describeHome();
  zoneNote();
}
// a reload, a killed tab or a dead battery does not lose a half-filled request
if (saved.visit && typeof saved.visit === 'object') {
  fillVisit({ floor: '', letter: '', day: '', slot: '', name: '', mobile: '', ...saved.visit });
  goStep(Number.isInteger(saved.visit.step) ? saved.visit.step : 0);
} else if (saved.home && /^\d{1,2}-[A-D]$/.test(saved.home)) {
  const [f, l] = saved.home.split('-');
  const h = getHome(Number(f), l);
  if (h) { vFloor.value = String(h.floor); vHome.value = h.letter; }
  goStep(0);
} else goStep(0);
describeHome();
zoneNote();

$('v-clear').addEventListener('click', () => {
  const before = { ...readVisit(), step };
  const errs = [...form.querySelectorAll('[aria-invalid]')];
  fillVisit({ floor: 17, letter: 'C', day: '', slot: '', name: '', mobile: '' });
  STEP_FIELDS.flat().forEach((n) => fieldError(...FIELD[n](), ''));
  goStep(0);
  store.write({ visit: null });
  toast('Form cleared.', { action: 'Undo', onAction: () => { fillVisit(before); goStep(before.step); saveVisit(); } });
  void errs;
});

function next() {
  if (!check(...STEP_FIELDS[step])) { focusFirstInvalid(steps[step]); return; }
  goStep(step + 1);
  saveVisit();
  steps[step].querySelector('input:not([hidden]), select')?.focus({ preventScroll: true });
}
$('v-next').addEventListener('click', next);
$('v-back').addEventListener('click', () => { goStep(step - 1); saveVisit(); steps[step].querySelector('input:not([hidden]), select')?.focus({ preventScroll: true }); });

let captured = null;
let failOnce = params.has('fail');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (sending) return; // a double tap or a held Enter sends once
  if (step < steps.length - 1) { next(); return; }
  for (let i = 0; i < STEP_FIELDS.length; i++) {
    if (!check(...STEP_FIELDS[i])) { goStep(i); focusFirstInvalid(steps[i]); return; }
  }
  send();
});
$('visit-retry').addEventListener('click', () => { if (!sending) send(); });

function send() {
  const btn = $('v-submit');
  sending = true;
  $('visit-fail').hidden = true;
  btn.setAttribute('aria-disabled', 'true');
  btn.setAttribute('aria-busy', 'true');
  btn.classList.add('is-busy');
  btn.querySelector('.btn__label').textContent = 'Sending request';
  // A filled trap field means a script, not a person: it gets the same answer and nothing else happens.
  const trapped = $('v-website').value !== '';
  // No backend on a demo: wait about a second (longer if the form was filled faster than a person
  // types), then confirm or fail. A real request would carry a 10 second timeout and land in the same two branches.
  const wait = Math.max(1100, 3000 - (Date.now() - (formTouched || Date.now())));
  setTimeout(() => {
    sending = false;
    btn.removeAttribute('aria-disabled');
    btn.removeAttribute('aria-busy');
    btn.classList.remove('is-busy');
    btn.querySelector('.btn__label').textContent = 'Request this visit';
    if (!trapped && (!navigator.onLine || failOnce)) {
      failOnce = false;
      $('visit-fail-text').textContent = navigator.onLine
        ? 'The desk did not answer in time. Your details are still filled in.'
        : 'You appear to be offline. Your details are still filled in.';
      $('visit-fail').hidden = false;
      $('visit-retry').focus();
      return;
    }
    confirmVisit();
  }, wait);
}

function confirmVisit() {
  const h = visitHome();
  const day = picked('day').value;
  const slot = picked('slot').value;
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const mobile = cleanMobile($('v-mobile').value);
  captured = { h, day, slot, name: $('v-name').value.trim() };
  $('done-lead').textContent = `We have ${h.code} down for ${longFmt.format(date)} at ${SLOT_LABEL[slot]}, Thane time.`;
  $('done-home').textContent = `${h.code}, ${h.type}, ${num(h.carpet)} sq ft, floor ${h.floor}`;
  $('done-day').textContent = longFmt.format(date);
  $('done-slot').textContent = `${SLOT_LABEL[slot]} IST, for about an hour`;
  $('done-name').textContent = captured.name; // textContent: whatever was typed is shown as text, never run
  $('done-mobile').textContent = mobile.startsWith('+') ? mobile : `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`;
  $('done-status').textContent = '';
  form.hidden = true;
  $('visit-done').hidden = false;
  $('visit-done').focus();
  store.write({ visit: null });
  nav?.clearBadge('visit');
}

$('done-edit').addEventListener('click', () => {
  $('visit-done').hidden = true;
  form.hidden = false;
  goStep(0);
  vFloor.focus();
});

// .ics built in the browser, in UTC, so it lands at the right hour in any calendar zone.
$('done-ics').addEventListener('click', () => {
  if (!captured) return;
  const { h, day, slot, name } = captured;
  const start = slotInstant(day, slot);
  const end = new Date(start.getTime() + 60 * 60000);
  const z = (t) => t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s) => s.replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n');
  // RFC 5545: no line longer than 75 octets; continuation lines start with a space
  const enc = new TextEncoder();
  const fold = (line) => {
    const out = [];
    let cur = '';
    for (const ch of line) {
      if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ch; } else cur += ch;
    }
    out.push(cur);
    return out.join('\r\n ');
  };
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aangan 27//Site visit//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${Date.now()}-${h.code}@aangan27.demo`,
    `DTSTAMP:${z(new Date())}`,
    `DTSTART:${z(start)}`,
    `DTEND:${z(end)}`,
    `SUMMARY:${esc(`Site visit: Aangan 27, home ${h.code}`)}`,
    `LOCATION:${esc('Aangan 27 site office, off Pokhran Road No. 2, Thane West')}`,
    `DESCRIPTION:${esc(`Visit for ${name}. Home ${h.code}, ${h.type}, ${h.carpet} sq ft carpet, floor ${h.floor}. Wear closed shoes. Demo site: this visit is not booked with anyone.`)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
  const file = `aangan-27-visit-${h.code}.ics`;
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: file });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  $('done-status').textContent = `Saved ${file}. Open it to add the visit to your calendar.`;
});

/* ================= Shared kits: navigation and parts ================= */
// Local workaround, shared kit left untouched: the nav kit ticks navigator.vibrate on every section
// change, and Chrome logs an error when that happens before the first tap. Tick only after a real touch.
try {
  if (navigator.vibrate) {
    const tick = navigator.vibrate.bind(navigator);
    navigator.vibrate = (p) => (navigator.userActivation?.hasBeenActive ? tick(p) : false);
  }
} catch { /* no haptics, nothing lost */ }
initParts();
const openAllFloors = () => {
  const d = document.querySelector('.asks details:last-of-type');
  if (d) { d.open = true; d.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); d.querySelector('summary').focus({ preventScroll: true }); }
};
const startAt = (want) => {
  const { below, above } = nearestOpenFloors(want, 'all');
  setFloor(openCount(want, 'all') ? want : (above ?? below ?? want));
  $('floors').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
};
nav = initNav(document.querySelector('[data-studio-nav]'), {
  title: 'Aangan 27',
  actions: [
    { label: 'Request a site visit', href: '#visit' },
    { label: 'Find a home by floor', href: '#floors' },
    { label: 'All 27 floors as a table', onSelect: openAllFloors },
  ],
  shortcuts: {
    floors: [
      { label: 'Start low: floor 4', onSelect: () => startAt(4) },
      { label: 'The middle: floor 14', onSelect: () => startAt(14) },
      { label: 'High up: floor 24', onSelect: () => startAt(24) },
    ],
    building: [{ label: 'All 27 floors as a table', onSelect: openAllFloors }],
  },
});

/* ================= First paint, then the tower ================= */
paintTicks();
measure();
onScroll();
renderFloor();
if (location.hash) requestAnimationFrame(() => { measure(); onScroll(); });

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

let clearBanner = null;
function stageBanner(message, action, onAction) {
  clearBanner?.();
  clearBanner = banner($('stage-banner'), { kind: 'info', message, action, onAction, dismissible: true });
}

function loadTower() {
  if (reduceMotion) return; // the drawn elevation is the reduced-motion tower, by design
  if (params.has('nogl') || !webglOK()) {
    stageBanner('This browser cannot draw the 3D tower, so you are looking at the drawn elevation. Floors, plans and the visit request all work the same.');
    return;
  }
  const lite = matchMedia('(max-width: 899px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const loading = $('stage-loading');
  let settled = false;
  const slow = setTimeout(() => { if (!settled) loading.hidden = false; }, 700);   // say so only if it is slow
  const gaveUp = setTimeout(() => { if (!settled) fail(); }, 12000);               // never wait for ever
  const done = () => { settled = true; clearTimeout(slow); clearTimeout(gaveUp); loading.hidden = true; };
  function fail() {
    done();
    stageBanner('The 3D tower did not load, so you are looking at the drawn elevation. Everything else works.', 'Try again', () => { clearBanner?.(); loadTower(); });
  }
  import('./tower.js')
    .then(({ createTower }) => {
      if (settled || tower) return;
      tower = createTower($('tower'), {
        lite,
        onPick: (f) => { setFloor(f); scrub.focus({ preventScroll: true }); },
        onReady: () => { done(); stage.classList.add('is-live'); },
      });
      pushAvailability();
      tower.set({ dusk: state.dusk, exploring: state.exploring, floor: state.floor, home: state.home });
      new IntersectionObserver(([en]) => tower.setOnscreen(en.isIntersecting)).observe(stage);
      document.addEventListener('visibilitychange', () => tower.setTabVisible(!document.hidden));
      if (params.has('debug')) window.__tower = tower;
    })
    .catch(() => { if (!settled) fail(); });
}
if ('requestIdleCallback' in window) requestIdleCallback(loadTower, { timeout: 1500 });
else setTimeout(loadTower, 300);
