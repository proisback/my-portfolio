// JS mirror of shared/motion.css for the Web Animations API and GSAP.
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
// GSAP's closest built-in to EASE_OUT (a quint ease-out).
export const GSAP_EASE_OUT = 'power4.out';
export const DUR_IN = 250;
export const DUR_OUT = 150;
export const DUR_MICRO = 150;
export const DUR_MAX = 400;
export const SCALE_FROM = 0.95;

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Durations in ms, already adjusted for reduced motion.
export const dur = (ms) => (reducedMotion() ? Math.min(ms, 120) : ms);
