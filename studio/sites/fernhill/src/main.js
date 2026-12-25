// Entry. The page is complete HTML and CSS before this runs.
// The navigation and the form wiring load here. The charts and the planner
// maths load afterwards, when the browser is idle, and the page says so
// plainly if they are slow or never arrive.

import { initNav } from '../../../shared/nav/nav.js';
import { banner } from '../../../shared/parts/parts.js';
import { initForm } from './form.js';

const root = document.documentElement;

// ---- navigation (shared kit) ----
const HEADS = { essay: 'Thirty years in one line', planner: 'The goal planner', fees: 'How we charge', call: 'Intro call' };
const navEl = document.querySelector('[data-studio-nav]');
const nav = initNav(navEl, {
  title: 'Fernhill & Co.',
  // A link that names a section must win over a remembered scroll position.
  remember: window.location.hash ? false : undefined,
  onChange(id) {
    // The small title in the bar works as a running head: the practice, then the section.
    const head = navEl.querySelector('.sn-title span');
    if (head) head.textContent = HEADS[id] ? `Fernhill & Co.  \u00B7  ${HEADS[id]}` : 'Fernhill & Co.';
  },
});
// A mark on "Intro call" once the visitor has a plan of their own to send. It clears when they get there.
document.addEventListener('fernhill:plan', (event) => {
  if (!nav) return;
  if (event.detail.valid && event.detail.changed) nav.setBadge('call');
  else nav.clearBadge('call');
});

// "Fix it" links put the cursor in the field, not just the page near it.
document.addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest('a[data-fix]') : null;
  const field = link && document.getElementById(link.hash.slice(1));
  if (!field) return;
  event.preventDefault();
  field.scrollIntoView({ block: 'center' });
  field.focus({ preventScroll: true });
});

initForm();

// ---- conditions that persist until fixed ----
const notices = document.getElementById('call-notices');
let closeOffline = null;
function showOffline() {
  if (!notices) return;
  if (navigator.onLine === false && !closeOffline) {
    closeOffline = banner(notices, {
      kind: 'caution',
      message: 'You are offline. Keep typing: your draft stays in this tab, and you can send it when the connection is back.',
      dismissible: false,
    });
  } else if (navigator.onLine !== false && closeOffline) {
    closeOffline();
    closeOffline = null;
  }
}
window.addEventListener('offline', showOffline);
window.addEventListener('online', showOffline);
showOffline();

// ---- the lazy part: charts and planner ----
const plannerForm = document.getElementById('planner-form');
const plannerNotices = document.getElementById('planner-notices');
let closeFailed = null;
let started = false;

function missing() {
  if (started || closeFailed || !plannerNotices) return;
  root.dataset.planner = 'failed';
  if (plannerForm) plannerForm.inert = true;
  closeFailed = banner(plannerNotices, {
    kind: 'problem',
    message: 'The calculator did not load, so these controls are switched off. The figures shown are for the starting values. The essay and the intro call form work without it.',
    action: 'Reload the page',
    onAction: () => window.location.reload(),
    dismissible: false,
  });
}

function load() {
  root.dataset.planner = 'loading';
  if (plannerForm) plannerForm.setAttribute('aria-busy', 'true');
  const timer = window.setTimeout(missing, 10000);
  import('./charts.js').then((m) => {
    window.clearTimeout(timer);
    if (closeFailed) { closeFailed(); closeFailed = null; }
    if (plannerForm) plannerForm.inert = false;
    started = true;
    m.start();
  }).catch(() => {
    window.clearTimeout(timer);
    missing();
  });
}

const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 150));
idle(load, { timeout: 1200 });
