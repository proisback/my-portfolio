// Entry. The page is complete HTML; everything here is enhancement.
import { initEstimator } from './estimator.js';
import { initForm } from './form.js';

const root = document.documentElement;
const estimator = initEstimator();
const form = initForm(estimator);

// Two lazy parts load after first paint so text never waits for them: the
// scroll choreography of the section, and the navigation and parts kits.
// Each has a timeout. If one fails the page still reads and says what is missing.
function lazy(load, start, ok, bad) {
  const timer = setTimeout(() => root.classList.add(bad), 10000);
  load().then((m) => {
    clearTimeout(timer);
    start(m);
    root.classList.remove(bad);
    root.classList.add(ok);
  }).catch(() => { clearTimeout(timer); root.classList.add(bad); });
}

const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 180));
idle(() => {
  lazy(() => import('./section.js'), (m) => m.initSection(), 'sec-ready', 'sec-failed');
  lazy(() => import('./ui.js'), (m) => m.initUI({ estimator, form }), 'ui-ready', 'ui-failed');
});
