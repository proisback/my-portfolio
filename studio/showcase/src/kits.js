// The shared navigation kit and the shared accordion, wired for this page.
import { initNav } from '../../shared/nav/nav.js';
import { initAccordion } from '../../shared/parts/parts.js';

const EMAIL = 'prateek.milestoneindia@gmail.com';
const BOOKING = 'https://calendly.com/iamprateekbm/get-in-touch-with-prateek';
const PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z"/></svg>';

export function initKits() {
  // The nav kit ticks on section change. Before the first tap Chrome blocks the call and logs it,
  // so only pass a vibration through once the visitor has touched the page.
  try {
    if (navigator.vibrate && navigator.userActivation) {
      const vibrate = navigator.vibrate.bind(navigator);
      navigator.vibrate = (pattern) => (navigator.userActivation.hasBeenActive ? vibrate(pattern) : false);
    }
  } catch { /* leave the browser's own behaviour */ }

  const root = document.documentElement;
  const navEl = document.querySelector('[data-studio-nav]');
  if (navEl && !navEl.dataset.ready) {
    const demos = [...document.querySelectorAll('.board-row[data-slug]')].map((a) => ({
      label: `${a.dataset.code} ${a.dataset.name}`,
      href: a.getAttribute('href'),
    }));
    const nav = initNav(navEl, {
      title: 'Sites like this, by Prateek Mehta',
      actionIcon: PLANE,
      labels: { action: 'Chart your route', more: 'Shortcuts for' },
      // The primary action grows into its three real destinations.
      actions: [
        { label: 'Open the route planner', href: '#planner' },
        { label: 'Email Prateek', href: `mailto:${EMAIL}?subject=${encodeURIComponent('A site like the demos')}` },
        { label: 'Book a 30-min intro', href: BOOKING },
      ],
      // Hold "Demos" (or right-click it) to jump straight into one. The board in the hero is the visible way.
      shortcuts: { manifest: demos },
    });
    // A draft restored from earlier in this tab is the one thing worth a badge.
    const badge = () => {
      const n = Number(root.dataset.draft || 0);
      if (nav && n > 0) nav.setBadge('planner', { count: n });
    };
    badge();
    document.addEventListener('planner:restored', badge);
  }
  for (const el of document.querySelectorAll('[data-pk-accordion]')) initAccordion(el);
}
