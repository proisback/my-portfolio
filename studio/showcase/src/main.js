// Showcase entry. Everything on the page is readable without this file. It adds
// the board-driven preview in the hero, the blueprint-to-colour scroll moment,
// and loads the navigation kit and the route planner as separate chunks.
import { EASE_OUT, DUR_MICRO, dur } from '../../shared/motion.js';

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* A capture that fails to load steps aside for the drawn sheet behind it. */
for (const img of document.querySelectorAll('.shot-pane img')) {
  const missing = () => img.classList.add('is-missing');
  if (img.complete && img.naturalWidth === 0) missing();
  img.addEventListener('error', missing);
  img.addEventListener('load', () => img.classList.remove('is-missing'));
}

/* Hero: pointing at a row of the board, or tabbing to it, puts that demo in the frame.
   The newest request wins, so moving quickly down the board never queues up fades. */
function boardPreview() {
  const shot = document.getElementById('hero-shot');
  const rows = [...document.querySelectorAll('.board-row[data-slug]')];
  const desk = document.getElementById('hero-desk');
  const phone = document.getElementById('hero-phone');
  if (!shot || !desk || !phone || !rows.length) return;
  const code = document.getElementById('hero-code');
  const name = document.getElementById('hero-name');
  const cap = document.getElementById('hero-cap');
  let wanted = rows[0].dataset.slug;
  let shown = wanted;

  const swap = (img, src, alt) => {
    const pane = img.parentElement;
    pane.style.backgroundImage = `url("${img.currentSrc || img.src}")`; // the old picture stays underneath while the new one fades in
    img.src = src;
    img.alt = alt;
    img.getAnimations().forEach((a) => a.cancel());
    img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(DUR_MICRO), easing: EASE_OUT });
  };

  const show = (row) => {
    const { slug } = row.dataset;
    wanted = slug;
    if (slug === shown) return;
    const srcs = [`shots/${slug}-desktop.webp`, `shots/${slug}-phone.webp`];
    Promise.all(srcs.map((src) => {
      const im = new Image();
      im.src = src;
      return im.decode ? im.decode().catch(() => {}) : Promise.resolve();
    })).then(() => {
      if (wanted !== slug || shown === slug) return;
      shown = slug;
      for (const r of rows) r.classList.toggle('is-on', r === row);
      swap(desk, srcs[0], `${row.dataset.name} demo on a desktop screen, top of the page.`);
      swap(phone, srcs[1], `${row.dataset.name} on a phone, scrolled to its ${row.dataset.cap}.`);
      code.textContent = row.dataset.code;
      name.textContent = row.dataset.name;
      cap.textContent = `Tool: ${row.dataset.cap}`;
      shot.href = row.href;
    });
  };
  for (const row of rows) {
    row.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(row); });
    row.addEventListener('focus', () => show(row));
  }
}
boardPreview();

/* Blueprint to colour: each capture develops as it crosses the viewport, from
   85 percent of the way down to 25 percent. Progress only moves forward, and a
   row has to be on screen to develop, so rows passed during a jump are still
   waiting when the visitor scrolls back to them. */
function develop() {
  const flights = [...document.querySelectorAll('[data-flight]')].map((el) => ({
    el,
    shots: el.querySelector('.shot--desk'),
    dev: 0,
  }));
  if (!flights.length) return;
  root.classList.add('dev-on');

  let queued = false;
  const update = () => {
    queued = false;
    const vh = window.innerHeight;
    for (const f of flights) {
      f.el.classList.toggle('is-passed', f.el.getBoundingClientRect().top < vh * 0.46 + 11);
      if (f.dev >= 1) continue;
      const r = f.shots.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const p = clamp((vh * 0.85 - r.top) / (vh * 0.6), 0, 1);
      if (p > f.dev) {
        f.dev = p;
        f.el.style.setProperty('--dev', p.toFixed(3));
      }
    }
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  update();
}
if (!reduceMotion.matches) develop();

/* In-page links move focus to the section they open, for keyboard and screen reader users. */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.closest('[data-studio-nav]')) return;
  const target = document.getElementById(a.getAttribute('href').slice(1));
  if (target && target.hasAttribute('tabindex')) {
    requestAnimationFrame(() => target.focus({ preventScroll: true }));
  }
});

/* Navigation and the accordion come from the shared kits. If that chunk fails,
   the bar is still a row of working anchor links and the answers still open. */
import('./kits.js').then((m) => m.initKits()).catch(() => {});

/* The planner is its own chunk. Until it is ready the Copy button stays off;
   if it is slow the ticket says so, and if it fails the ticket says what to do. */
const form = document.getElementById('rp');
if (form) {
  const status = document.getElementById('brief-status');
  let ready = false;
  const say = (state, text) => {
    if (!status) return;
    status.dataset.state = state;
    status.textContent = text;
  };
  const failed = () => {
    if (ready) return;
    say('err', 'The live planner did not load, so the brief above will not fill in. Reload the page to try again, or press "Email this brief" and type your five answers into the message.');
  };
  const load = () => {
    const slow = setTimeout(() => { if (!ready) say('busy', 'Getting the planner ready.'); }, 1500);
    const giveUp = setTimeout(failed, 12000);
    import('./planner.js')
      .then((m) => {
        m.initPlanner();
        ready = true;
        clearTimeout(slow);
        clearTimeout(giveUp);
        if (status && (status.dataset.state === 'busy' || status.dataset.state === 'err')) say('', '');
      })
      .catch(() => {
        clearTimeout(slow);
        clearTimeout(giveUp);
        failed();
      });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1200 });
  else setTimeout(load, 200);
}
