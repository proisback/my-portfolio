// Entry for the bookshelf (case-studies/) and every book page
// (case-studies/<slug>/). On the shelf a click pulls the book out, turns it to
// its cover and opens it. On a book page the same book opens by itself.
// Scroll, swipe, arrow keys and the two buttons turn the pages.
import '@fontsource/sora/400.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/work.css';
import './styles/shelf.css';
import { gsap } from 'gsap';
import { Book } from './shelf/book.js';
import { dir } from './shelf/cover.js';

const BASE = import.meta.env.BASE_URL;
const root = document.documentElement;
const books = new Map(JSON.parse(document.getElementById('books').textContent).map((b) => [b.slug, b]));
const shelf = document.querySelector('.sh-case');
const article = document.getElementById('book');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const homeTitle = document.title;
const slotOf = (slug) => shelf?.querySelector(`.sh-book[data-slug="${slug}"]`);
root.classList.add('js');

/* ---------- Loading a book ---------- */

const loaded = new Map();
function load(slug) {
  if (!loaded.has(slug)) {
    const job = (async () => {
      const src = article ?? new DOMParser().parseFromString(await fetchPage(slug), 'text/html').getElementById('book');
      if (!src) throw new Error('book page has no article');
      return { sections: [...src.querySelectorAll('.bk-sec')], plates: [...src.querySelectorAll('[data-plate]')], end: src.querySelector('.bk-end') };
    })();
    // A failed load may be tried again.
    job.catch(() => loaded.delete(slug));
    loaded.set(slug, job);
  }
  return loaded.get(slug);
}
async function fetchPage(slug) {
  const res = await fetch(dir(BASE, slug), { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}
const fonts = () => Promise.race([
  Promise.all(['400 16px Figtree', '800 16px Figtree', '400 16px Kalam'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});
function warmUp(slug) {
  const b = books.get(slug);
  if (!b || b.warm) return;
  b.warm = true;
  new Image().src = `${dir(BASE, slug)}cover.webp`;
  load(slug).catch(() => {});
}

/* ---------- The reading room ---------- */

const icon = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const room = document.createElement('dialog');
room.className = 'rm';
room.innerHTML = `
  <div class="rm-dark"></div>
  <div class="rm-stage"><div class="rm-pan"><div class="rm-fly"></div></div></div>
  <header class="rm-bar rm-top">
    <p class="rm-name"></p>
    <a class="rm-link rm-plain">Plain page</a>
    <a class="rm-link rm-pdf" download>PDF</a>
    <button type="button" class="rm-btn rm-close" aria-label="Put the book back">${icon('<path d="M18 6 6 18M6 6l12 12"/>')}</button>
  </header>
  <footer class="rm-bar rm-low">
    <button type="button" class="rm-btn rm-prev" aria-label="Turn back a page">${icon('<path d="m15 18-6-6 6-6"/>')}</button>
    <p class="rm-where" aria-live="polite"></p>
    <button type="button" class="rm-btn rm-next" aria-label="Turn the page">${icon('<path d="m9 18 6-6-6-6"/>')}</button>
    <p class="rm-tip"></p>
  </footer>
  <div class="rm-oops" role="alert" hidden><p>This book didn't open. Check your connection and try again.</p><button type="button" class="btn btn--marigold rm-retry">Try again</button></div>`;
document.body.append(room);
const q = (c) => room.querySelector(`.rm-${c}`);
const ui = { dark: q('dark'), stage: q('stage'), pan: q('pan'), fly: q('fly'), name: q('name'), plain: q('plain'), pdf: q('pdf'), close: q('close'), prev: q('prev'), next: q('next'), where: q('where'), tip: q('tip'), oops: q('oops'), retry: q('retry') };

let book = null; // the open Book
let from = null; // its link on the shelf
let state = 'shut'; // shut, opening, open, closing
let flight = null;
let goal = 0;
let vel = 0;
let base = 0;
let follow = false;

/* ---------- Turning ---------- */

function goTo(n) {
  if (state !== 'open' || !book) return;
  base = goal = clamp(Math.round(n), 0, book.last);
  follow = false;
  if (calm.matches && goal !== book.pos) {
    book.pos = goal;
    book.draw();
    book.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
  tell();
}
const step = (d) => goTo((follow ? base : Math.round(goal)) + d);

let said = '';
function tell() {
  const at = book.pos;
  book.pos = goal;
  const words = book.where();
  book.pos = at;
  if (words !== said) ui.where.textContent = said = words;
  ui.prev.disabled = goal <= 0;
  ui.next.disabled = goal >= book.last;
  if (goal > 1) room.classList.add('has-turned');
}

// A critically damped spring with a speed limit: unhurried, never bouncy.
gsap.ticker.add((_, ms) => {
  if (state !== 'open' || !book || book.pos === goal) return;
  const dt = Math.min(ms, 40) / 1000;
  const w = follow ? 17 : 5;
  const gap = goal - book.pos;
  const top = follow ? 9 : Math.max(1.35, Math.abs(gap) * 2.1);
  vel = clamp(vel + (w * w * gap - 2 * w * vel) * dt, -top, top);
  book.pos = clamp(book.pos + vel * dt, 0, book.last);
  if (!follow && Math.abs(goal - book.pos) < 0.0035 && Math.abs(vel) < 0.06) {
    book.pos = goal;
    vel = 0;
    book.draw();
    idle(() => book?.warm());
    return;
  }
  book.draw();
});
const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 60);

// One scroll gesture turns one page, however hard the flick. Keep scrolling
// and the next page follows once this one has landed.
let sum = 0;
let lastWheel = -1e4;
let lastSize = 0;
let pace = { at: 0, size: 0, was: 0 }; // scroll speed now and a quarter second ago
let landed = 0;
let settle = 0;
// Scrolling paused: finish or drop the turn. `base` stays where the gesture began,
// so momentum that arrives late can't turn another page.
function rest() {
  const from = base;
  goTo(from + (Math.abs(sum) > 40 ? Math.sign(sum) : 0));
  base = from;
}
room.addEventListener('wheel', (e) => {
  if (e.ctrlKey) return;
  e.preventDefault();
  if (state === 'opening') flight?.timeScale(2.5);
  if (state !== 'open') return;
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
  if (!d) return;
  const now = e.timeStamp;
  const gap = now - lastWheel;
  // After a short gap, weaker scroll is the same flick reaching a busy computer
  // late. As strong or stronger is a new push.
  const late = Math.sign(d) === Math.sign(lastSize) && Math.abs(d) < Math.abs(lastSize) * 0.95;
  if (gap > 700 || (gap > 170 && !late)) {
    base = Math.round(goal);
    sum = 0;
    landed = 0;
    pace = { at: now, size: Math.abs(d), was: Infinity };
  }
  if (now - pace.at > 250) pace = { at: now, size: Math.abs(d), was: pace.size };
  const full = Math.abs(sum) >= 300 || (sum && Math.sign(d) === Math.sign(sum) && base + Math.sign(d) !== clamp(base + Math.sign(d), 0, book.last));
  if (full && Math.sign(d) === Math.sign(sum)) {
    if (Math.abs(book.pos - goal) < 0.02) landed ||= now;
    // Momentum fades. A hand that is still scrolling doesn't.
    const pushing = Math.abs(d) > 12 && Math.abs(d) >= pace.was * 0.85;
    if (landed && now - landed > 380 && pushing) {
      base = Math.round(goal);
      sum = 0;
      landed = 0;
    }
  }
  sum = clamp(sum + d, -300, 300);
  lastWheel = now;
  lastSize = d;
  const to = clamp(base + sum / 300, 0, book.last);
  if (calm.matches) {
    clearTimeout(settle);
    settle = setTimeout(rest, 90);
    return;
  }
  goal = to;
  clearTimeout(settle);
  settle = setTimeout(rest, 130);
}, { passive: false });

let touch = null;
ui.stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || !e.isPrimary) return;
  if (state === 'opening') flight?.timeScale(2.5);
  touch = { x: e.clientX, y: e.clientY, t: performance.now(), axis: '' };
});
ui.stage.addEventListener('pointermove', (e) => {
  if (!touch || !e.isPrimary || state !== 'open') return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  if (!touch.axis) {
    if (Math.hypot(dx, dy) < 9) return;
    touch.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    touch.base = Math.round(goal);
    ui.stage.setPointerCapture(e.pointerId);
  }
  touch.go = touch.axis === 'x' ? -dx / (book.W * 0.95) : -dy / (book.H * 0.6);
  if (calm.matches) return;
  follow = true;
  base = touch.base;
  goal = clamp(touch.base + clamp(touch.go, -1, 1), 0, book.last);
});
function lift(e) {
  if (!touch || !e.isPrimary) return;
  const { axis, go = 0, t, base: b } = touch;
  touch = null;
  if (!axis || state !== 'open') return;
  const flick = Math.abs(go) / Math.max(1, performance.now() - t) > 0.0009;
  goTo(b + (Math.abs(go) > 0.28 || (flick && Math.abs(go) > 0.06) ? Math.sign(go) : 0));
  swiped = performance.now();
}
let swiped = 0;
ui.stage.addEventListener('pointerup', lift);
ui.stage.addEventListener('pointercancel', lift);

ui.stage.addEventListener('click', (e) => {
  if (performance.now() - swiped < 350 || e.target.closest('a, button')) return;
  if (state === 'opening') return void flight?.timeScale(2.5);
  if (state !== 'open' || getSelection().toString()) return;
  if (!e.target.closest('.bk-slot, .leaf')) return void shut();
  const r = ui.stage.getBoundingClientRect();
  step(goal > 0 && e.clientX < r.left + r.width * (book.single ? 0.3 : 0.5) ? -1 : 1);
});
ui.prev.addEventListener('click', () => step(-1));
ui.next.addEventListener('click', () => step(1));
ui.close.addEventListener('click', () => shut());
room.addEventListener('cancel', (e) => {
  e.preventDefault();
  shut();
});
room.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const onControl = e.target.closest('a, button');
  const move = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (move) step(move);
  else if (e.key === ' ' && !onControl) step(e.shiftKey ? -1 : 1);
  else if (e.key === 'Home') goTo(0);
  else if (e.key === 'End' && book) goTo(book.last);
  else return;
  e.preventDefault();
});

/* ---------- Off the shelf ---------- */

function place() {
  const w = room.clientWidth;
  const t = room.clientHeight;
  book.size(w, t);
  // The spine line: the middle of a spread, or the left edge of a single page.
  const x = book.single ? (w - book.W) / 2 : w / 2;
  const y = (t - book.H) / 2 + (t < 480 ? 0 : -4);
  Object.assign(ui.fly.style, { left: `${x}px`, top: `${y}px`, height: `${book.H}px` });
  return { x, y };
}

// Where the book has to be so that it covers its own spine on the shelf.
function onShelf() {
  const spine = from?.querySelector('.sh-spine, .sh-face');
  const r = spine?.getBoundingClientRect();
  if (!r?.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
  const at = place();
  const s = r.height / book.H;
  const cx = at.x + (book.single ? 0 : -book.W / 2);
  const flat = spine.classList.contains('sh-face');
  const face = book.dom.spine;
  face.replaceChildren();
  if (!flat) {
    const copy = spine.cloneNode(true);
    copy.style.cssText += `;position:absolute;inset:0 auto auto 0;width:${r.width}px;height:${r.height}px;transform-origin:0 0;transform:scaleY(${1 / s})`;
    face.append(copy);
  }
  return {
    flat, thick: r.width,
    pose: { x: (flat ? r.left : r.right) - cx, y: r.top + r.height / 2 - (at.y + book.H / 2), z: 0, rotationY: flat ? 0 : 90, scaleX: flat ? s : s * 0.02, scaleY: s },
    scale: s,
  };
}
const REST = { x: 0, y: 0, z: 0, rotationY: 0, scaleX: 1, scaleY: 1 };

async function open(slug, { push = true, link = null } = {}) {
  const meta = books.get(slug);
  if (!meta || state !== 'shut') return;
  state = 'opening';
  from = link ?? slotOf(slug);
  if (push) history.pushState({ book: slug }, '', dir(BASE, slug));
  document.title = `${meta.title}: a product case study`;
  goal = base = vel = 0;
  follow = false;
  said = '';
  book = new Book(meta, BASE);
  book.pan = ui.pan;
  ui.fly.replaceChildren(book.el);
  ui.name.textContent = meta.title;
  ui.plain.href = `${dir(BASE, slug)}#plain`;
  ui.pdf.href = `${dir(BASE, slug)}${meta.pdf}`;
  ui.where.textContent = 'Opening';
  ui.tip.textContent = matchMedia('(pointer: coarse)').matches ? 'Swipe to turn the page' : 'Scroll to turn the page';
  ui.oops.hidden = true;
  ui.prev.disabled = ui.next.disabled = true;
  room.setAttribute('aria-label', `Case study: ${meta.title}`);
  room.classList.remove('has-turned', 'is-ready');
  room.showModal();
  root.classList.add('rm-on');
  root.classList.remove('bk-wait');
  ui.close.focus({ preventScroll: true });
  place();
  book.draw();
  const ready = Promise.all([load(slug), fonts()]).then(([c]) => c);
  ready.catch(() => {});

  gsap.killTweensOf([ui.dark, ui.fly]);
  if (calm.matches) {
    gsap.set(ui.fly, { ...REST, opacity: 1 });
    gsap.set(ui.dark, { opacity: 1 });
  } else {
    const start = from && onShelf();
    flight = gsap.timeline();
    if (start) {
      const { pose, flat, scale } = start;
      from.classList.add('is-out');
      gsap.set(book.el, { '--thick': `${start.thick}px` });
      gsap.set(ui.fly, { ...pose, opacity: 1 });
      flight.fromTo(ui.dark, { opacity: 0 }, { opacity: 1, duration: 1, ease: 'power1.inOut' }, 0.15);
      if (!flat) flight.to(ui.fly, { scaleX: scale, y: pose.y - 14, duration: 0.5, ease: 'power2.out' }, 0);
      flight.to(ui.fly, { ...REST, duration: 1.15, ease: 'power3.inOut' }, flat ? 0.05 : 0.36);
      flight.to(book.el, { '--thick': '26px', duration: 0.9, ease: 'power2.inOut' }, 0.5);
    } else {
      gsap.set(book.el, { '--thick': '26px' });
      flight.fromTo(ui.dark, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0);
      flight.fromTo(ui.fly, { ...REST, y: 70, rotationY: 32, opacity: 0 }, { ...REST, opacity: 1, duration: 1.05, ease: 'power3.out' }, 0);
    }
    await flight;
    if (state !== 'opening') return;
  }
  await fill(ready, meta);
}

async function fill(ready, meta) {
  const mine = book;
  try {
    const c = await ready;
    if (book !== mine || state !== 'opening') return;
    mine.setContent(c.sections, c.plates, c.end);
  } catch {
    if (book !== mine || state !== 'opening') return;
    ui.where.textContent = 'Not loaded';
    ui.oops.hidden = false;
    ui.retry.onclick = () => {
      ui.oops.hidden = true;
      ui.where.textContent = 'Opening';
      fill(Promise.all([load(meta.slug), fonts()]).then(([x]) => x), meta);
    };
    ui.retry.focus();
    return;
  }
  state = 'open';
  room.classList.add('is-ready');
  goTo(1);
}

// Everything the way back needs: close the cover, slide home. Quicker than opening.
async function shut({ pop = false, then = null } = {}) {
  if (state === 'closing' || state === 'shut') return;
  if (!shelf) {
    // On a book's own page the shelf is another page.
    state = 'closing';
    location.href = then ? dir(BASE, then) : `${BASE}case-studies/#${book.meta.slug}`;
    return;
  }
  flight?.kill();
  clearTimeout(settle);
  state = 'closing';
  room.classList.remove('is-ready');
  if (!pop) {
    if (history.state?.book) history.replaceState(null, '', `${BASE}case-studies/`);
  }
  const link = from;
  link?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  if (!calm.matches) {
    if (book.pos > 0.02) {
      const swing = book.startClosing();
      const o = { t: 1 };
      await gsap.to(o, { t: 0, duration: 0.55, ease: 'power2.inOut', onUpdate: () => swing(o.t) });
      swing(0);
    }
    const home = link && onShelf();
    const back = gsap.timeline();
    if (home) {
      const { pose, flat, scale } = home;
      book.draw();
      back.to(ui.fly, { ...pose, scaleX: scale, duration: 0.62, ease: 'power3.inOut' }, 0);
      back.to(book.el, { '--thick': `${home.thick}px`, duration: 0.5, ease: 'power2.inOut' }, 0);
      if (!flat) back.to(ui.fly, { scaleX: pose.scaleX, duration: 0.18, ease: 'power2.in' }, 0.56);
      back.to(ui.dark, { opacity: 0, duration: 0.5, ease: 'power1.in' }, 0.2);
    } else back.to([ui.fly, ui.dark], { opacity: 0, duration: 0.25 });
    await back;
  }
  link?.classList.remove('is-out');
  room.close();
  root.classList.remove('rm-on');
  document.title = homeTitle;
  ui.fly.replaceChildren();
  book = from = null;
  state = 'shut';
  if (then) open(then);
  else link?.focus({ preventScroll: true });
}

/* ---------- Wiring ---------- */

const modified = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button;

if (shelf) {
  shelf.addEventListener('click', (e) => {
    const a = e.target.closest('.sh-book');
    if (!a || modified(e)) return;
    e.preventDefault();
    open(a.dataset.slug, { link: a });
  });
  // Name the book under the pointer on the shelf's front edge.
  const line = (a, on) => {
    const sub = a.closest('.sh-row').querySelector('[data-sub]');
    sub.dataset.sub ||= sub.textContent;
    sub.textContent = on ? a.dataset.line : sub.dataset.sub;
    sub.classList.toggle('is-line', on);
  };
  let wait = 0;
  for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
    shelf.addEventListener(on, (e) => {
      const a = e.target.closest('.sh-book');
      if (!a) return;
      line(a, true);
      clearTimeout(wait);
      wait = setTimeout(() => warmUp(a.dataset.slug), 90);
    });
    shelf.addEventListener(off, (e) => {
      const a = e.target.closest('.sh-book');
      if (a && !a.contains(e.relatedTarget)) line(a, false);
    });
  }
  const mark = slotOf(location.hash.slice(1));
  if (mark) {
    mark.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    mark.focus({ preventScroll: true });
  }
}

room.addEventListener('click', (e) => {
  const next = e.target.closest('[data-next]');
  if (next && !modified(e)) {
    e.preventDefault();
    shut({ then: next.dataset.next });
  }
});

addEventListener('popstate', () => {
  if (!shelf) return;
  const slug = history.state?.book;
  if (slug && state === 'shut') open(slug, { push: false });
  else if (!slug && state !== 'shut') shut({ pop: true });
});

if (article) {
  const [slug] = books.keys();
  const button = document.querySelector('[data-open-book]');
  button.hidden = false;
  button.addEventListener('click', () => {
    history.replaceState(null, '', location.pathname);
    open(slug, { push: false });
  });
  const plain = () => {
    root.classList.remove('bk-wait', 'rm-on');
    flight?.kill();
    state = 'shut';
    if (room.open) room.close();
    document.title = homeTitle;
    ui.fly.replaceChildren();
    book = null;
  };
  addEventListener('hashchange', () => location.hash === '#plain' && plain());
  if (location.hash !== '#plain') open(slug, { push: false });
}

let resizing = 0;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (!book || state !== 'open') return;
    const part = book.last > 1 ? (Math.round(goal) - 1) / (book.last - 1) : 0;
    const wasOpen = goal > 0;
    book.pos = 0;
    place();
    base = goal = book.pos = wasOpen ? clamp(1 + Math.round(part * (book.last - 1)), 0, book.last) : 0;
    vel = 0;
    book.draw();
    tell();
  }, 120);
});

if (import.meta.env.DEV) window.__shelf = { get book() { return book; }, get state() { return state; }, get goal() { return goal; } };
