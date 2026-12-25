// Small SVG helpers shared by the essay chart and the planner chart.

const NS = 'http://www.w3.org/2000/svg';

export function el(name, attrs = {}, parent) {
  const node = document.createElementNS(NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  if (parent) parent.appendChild(node);
  return node;
}

export const r1 = (n) => Math.round(n * 10) / 10;

export function linePath(xs, ys) {
  let d = '';
  for (let i = 0; i < xs.length; i += 1) d += `${i ? 'L' : 'M'}${r1(xs[i])} ${r1(ys[i])}`;
  return d;
}

/** Closed shape between two lines that share the same x positions. */
export function bandPath(xs, top, bottom) {
  let d = linePath(xs, top);
  for (let i = xs.length - 1; i >= 0; i -= 1) d += `L${r1(xs[i])} ${r1(bottom[i])}`;
  return `${d}Z`;
}

/**
 * Smallest round step (1, 2 or 5 times a power of ten) that gives no more
 * than maxTicks gridlines. There is no upper limit, so any axis gets a
 * handful of lines however large the figures.
 */
export function tickStep(max, maxTicks) {
  if (!(max > 0)) return 1;
  const rough = max / Math.max(1, maxTicks);
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  for (const m of [1, 2, 5, 10]) if (m * pow >= rough * 0.999999) return m * pow;
  return 10 * pow;
}

/** A round axis maximum a little above the data. */
export function niceMax(value) {
  const step = tickStep(value, 5);
  return Math.ceil((value * 1.04) / step) * step;
}

/** Push label positions apart so they never overlap. Mutates and returns ys. */
export function spread(ys, gap, min, max) {
  const order = ys.map((y, i) => i).sort((a, b) => ys[a] - ys[b]);
  for (let k = 1; k < order.length; k += 1) {
    const prev = ys[order[k - 1]];
    if (ys[order[k]] - prev < gap) ys[order[k]] = prev + gap;
  }
  const over = ys[order[order.length - 1]] - max;
  if (over > 0) for (const i of order) ys[i] -= over;
  for (let k = order.length - 2; k >= 0; k -= 1) {
    const next = ys[order[k + 1]];
    if (next - ys[order[k]] < gap) ys[order[k]] = next - gap;
  }
  if (ys[order[0]] < min) {
    const under = min - ys[order[0]];
    for (const i of order) ys[i] += under;
  }
  return ys;
}

export const clamp01 = (t) => Math.min(1, Math.max(0, t));
/** Ease applied to scroll progress, so a scrubbed move starts and ends softly. */
export const smooth = (t) => t * t * (3 - 2 * t);
