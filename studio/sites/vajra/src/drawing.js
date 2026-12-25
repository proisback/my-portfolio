// Dimensioned drawing of the configured flange: front view and section A-A.
// Returns SVG inner markup as strings so the same code can pre-render the
// default drawing into index.html and redraw it live in the browser.
import { derive, fmt } from './flange.js';

const f = (v) => (Math.round(v * 10) / 10).toString();
const dia = (v) => `\u00D8${fmt(v)}`;

function arrow(x, y, dir) {
  // dir: 'l' | 'r' | 'u' | 'd', tip at (x, y)
  const a = 7, w = 2.2;
  const p = {
    l: `${x},${y} ${x + a},${y - w} ${x + a},${y + w}`,
    r: `${x},${y} ${x - a},${y - w} ${x - a},${y + w}`,
    u: `${x},${y} ${x - w},${y + a} ${x + w},${y + a}`,
    d: `${x},${y} ${x - w},${y - a} ${x + w},${y - a}`,
  }[dir];
  return `<polygon class="arw" points="${p}"/>`;
}

// Horizontal dimension between x1 and x2, drawn at y. e1/e2 are the y values
// on the part where the extension lines start.
function hdim(x1, x2, e1, e2, y, text) {
  const s = y > e1 ? 1 : -1;
  return `<g class="dim">` +
    `<line x1="${f(x1)}" y1="${f(e1 + 3 * s)}" x2="${f(x1)}" y2="${f(y + 4 * s)}"/>` +
    `<line x1="${f(x2)}" y1="${f(e2 + 3 * s)}" x2="${f(x2)}" y2="${f(y + 4 * s)}"/>` +
    `<line x1="${f(x1)}" y1="${f(y)}" x2="${f(x2)}" y2="${f(y)}"/>` +
    arrow(x1, y, 'l') + arrow(x2, y, 'r') +
    `<text x="${f((x1 + x2) / 2)}" y="${f(y - 4)}" text-anchor="middle">${text}</text></g>`;
}

function vdim(y1, y2, e1, e2, x, text) {
  const s = x > e1 ? 1 : -1;
  const ym = (y1 + y2) / 2;
  const tx = x - 5 * (s > 0 ? -1 : 1);
  const short = Math.abs(y2 - y1) < 16;
  return `<g class="dim">` +
    `<line x1="${f(e1 + 3 * s)}" y1="${f(y1)}" x2="${f(x + 4 * s)}" y2="${f(y1)}"/>` +
    `<line x1="${f(e2 + 3 * s)}" y1="${f(y2)}" x2="${f(x + 4 * s)}" y2="${f(y2)}"/>` +
    (short
      ? `<line x1="${f(x)}" y1="${f(y1 - 12)}" x2="${f(x)}" y2="${f(y2 + 12)}"/>` + arrow(x, y1, 'd') + arrow(x, y2, 'u')
      : `<line x1="${f(x)}" y1="${f(y1)}" x2="${f(x)}" y2="${f(y2)}"/>` + arrow(x, y1, 'u') + arrow(x, y2, 'd')) +
    `<text x="${f(tx + (s > 0 ? 8 : -8))}" y="${f(ym)}" text-anchor="${s > 0 ? 'start' : 'end'}" dominant-baseline="central">${text}</text></g>`;
}

export const VIEW = { w: 400, front: 330, section: 280 };

export function drawing(p, a) {
  const d = derive(p, a);
  const H = d.height;
  const s = Math.min(214 / p.od, 132 / H);
  const R = p.od / 2 * s, bcR = p.bc / 2 * s, hr = p.hole / 2 * s, b = d.bore / 2 * s;
  const rfR = d.rfD / 2 * s;
  const cx = 200;

  // ---------- Front view (looking at the gasket face) ----------
  let cy = 172;
  let g = '';
  const ext = R + 14;
  g += `<line class="cl" x1="${f(cx - ext)}" y1="${cy}" x2="${f(cx + ext)}" y2="${cy}"/>`;
  g += `<line class="cl" x1="${cx}" y1="${f(cy - ext)}" x2="${cx}" y2="${f(cy + ext)}"/>`;
  g += `<circle class="cl" cx="${cx}" cy="${cy}" r="${f(bcR)}"/>`;
  if (d.hub.L > 0) g += `<circle class="hid" cx="${cx}" cy="${cy}" r="${f(d.hub.baseD / 2 * s)}"/>`;
  g += `<circle class="vis" cx="${cx}" cy="${cy}" r="${f(R)}"/>`;
  if (d.rfH > 0) g += `<circle class="thin" cx="${cx}" cy="${cy}" r="${f(rfR)}"/>`;
  if (b > 0) g += `<circle class="vis" cx="${cx}" cy="${cy}" r="${f(b)}"/>`;
  let first = null;
  for (let k = 0; k < p.n; k++) {
    const th = (k + 0.5) * 2 * Math.PI / p.n;
    const x = cx + bcR * Math.sin(th), y = cy - bcR * Math.cos(th);
    if (k === 0) first = { x, y };
    g += `<circle class="vis" cx="${f(x)}" cy="${f(y)}" r="${f(hr)}"/>`;
    const tx = Math.sin(th) * (hr + 4), ty = -Math.cos(th) * (hr + 4);
    g += `<line class="cl" x1="${f(x - tx)}" y1="${f(y - ty)}" x2="${f(x + tx)}" y2="${f(y + ty)}"/>`;
  }
  // Outer diameter, below the view
  g += hdim(cx - R, cx + R, cy, cy, cy + R + 24, dia(p.od));
  // Hole callout with a leader from the first hole
  const tr = 392, ty1 = 15, ty2 = 30, sh = 36;
  const l1 = `${p.n} x ${dia(p.hole)} THRU`, l2 = `EQ. SP. ON ${dia(p.bc)} PCD`;
  const shL = tr - Math.max(l1.length, l2.length) * 7.5;
  const ang = Math.atan2(sh - first.y, shL - first.x);
  const hx = first.x + Math.cos(ang) * hr, hy = first.y + Math.sin(ang) * hr;
  g += `<g class="dim"><line x1="${f(shL)}" y1="${sh}" x2="${tr}" y2="${sh}"/>` +
    `<line x1="${f(shL)}" y1="${sh}" x2="${f(hx)}" y2="${f(hy)}"/>` +
    `<circle class="arw" cx="${f(hx)}" cy="${f(hy)}" r="1.8"/>` +
    `<text x="${tr}" y="${ty1}" text-anchor="end">${l1}</text><text x="${tr}" y="${ty2}" text-anchor="end">${l2}</text></g>`;
  // Section cut marks
  g += `<g class="dim"><text x="${f(cx - ext - 4)}" y="${cy - 6}" text-anchor="end">A</text><text x="${f(cx + ext + 4)}" y="${cy - 6}">A</text></g>`;
  g += `<text class="cap" x="8" y="18">FRONT VIEW</text>`;
  const front = g;

  // ---------- Section A-A (holes rotated into the cutting plane) ----------
  g = '';
  const top = 74 + (132 - H * s) / 2;
  const Y = (z) => top + (p.t + d.rfH - z) * s;
  const X = (r) => cx + r * s;
  const pts = [];
  const L = d.hub.L;
  if (L > 0) {
    pts.push([d.bore / 2, -L], [d.hub.topD / 2, -L]);
    if (d.hub.straight > 0) pts.push([d.hub.topD / 2, -L + d.hub.straight]);
    pts.push([d.hub.baseD / 2, 0]);
  } else pts.push([d.bore / 2, 0]);
  pts.push([p.od / 2, 0], [p.od / 2, p.t]);
  if (d.rfH > 0) pts.push([d.rfD / 2, p.t], [d.rfD / 2, p.t + d.rfH], [d.bore / 2, p.t + d.rfH]);
  else pts.push([d.bore / 2, p.t]);
  const right = pts.map(([r, z]) => `${f(X(r))},${f(Y(z))}`);
  const left = pts.map(([r, z]) => `${f(X(-r))},${f(Y(z))}`);
  if (b > 0) {
    g += `<polygon class="cut" points="${right.join(' ')}"/><polygon class="cut" points="${left.join(' ')}"/>`;
    // Bore edges seen beyond the cut
    g += `<line class="vis" x1="${f(X(-d.bore / 2))}" y1="${f(Y(p.t + d.rfH))}" x2="${f(X(d.bore / 2))}" y2="${f(Y(p.t + d.rfH))}"/>`;
    g += `<line class="vis" x1="${f(X(-d.bore / 2))}" y1="${f(Y(-L))}" x2="${f(X(d.bore / 2))}" y2="${f(Y(-L))}"/>`;
  } else {
    g += `<polygon class="cut" points="${right.slice(1, -1).concat(left.slice(1, -1).reverse()).join(' ')}"/>`;
  }
  for (const sgn of [-1, 1]) {
    const x0 = X(sgn * p.bc / 2) - hr;
    g += `<rect class="void" x="${f(x0)}" y="${f(Y(p.t) - 1.2)}" width="${f(hr * 2)}" height="${f(p.t * s + 2.4)}"/>`;
    g += `<line class="vis" x1="${f(x0)}" y1="${f(Y(p.t))}" x2="${f(x0)}" y2="${f(Y(0))}"/><line class="vis" x1="${f(x0 + hr * 2)}" y1="${f(Y(p.t))}" x2="${f(x0 + hr * 2)}" y2="${f(Y(0))}"/>`;
    g += `<line class="cl" x1="${f(x0 + hr)}" y1="${f(Y(p.t) - 9)}" x2="${f(x0 + hr)}" y2="${f(Y(0) + 9)}"/>`;
  }
  g += `<line class="cl" x1="${cx}" y1="${f(Y(p.t + d.rfH) - 12)}" x2="${cx}" y2="${f(Y(-L) + 12)}"/>`;
  // Dimensions above: bore, raised face, bolt circle
  const yt = Y(p.t + d.rfH);
  let lane = yt - 16;
  if (b > 0) { g += hdim(X(-d.bore / 2), X(d.bore / 2), yt, yt, lane, dia(p.bore)); lane -= 17; }
  if (d.rfH > 0) { g += hdim(X(-d.rfD / 2), X(d.rfD / 2), yt, yt, lane, `${dia(d.rfD)} RF x ${fmt(d.rfH)} HIGH`); lane -= 17; }
  g += hdim(X(-p.bc / 2), X(p.bc / 2), Y(p.t) - 9, Y(p.t) - 9, lane, `${dia(p.bc)} PCD`);
  // Right: ring thickness (without the raised face) and hub length. Left: overall height. The raised face height rides on its diameter.
  const xr = X(p.od / 2) + 20;
  g += vdim(Y(p.t), Y(0), X(p.od / 2), X(p.od / 2), xr, fmt(p.t));
  if (L > 0) g += vdim(Y(0), Y(-L), X(p.od / 2), X(d.hub.topD / 2), xr, fmt(L));
  if (H - p.t > 0.01) {
    const eTop = d.rfH > 0 ? X(-d.rfD / 2) : X(-p.od / 2);
    const eBot = L > 0 ? X(-d.hub.topD / 2) : X(-p.od / 2);
    g += vdim(Y(p.t + d.rfH), Y(-L), eTop, eBot, X(-p.od / 2) - 20, fmt(H));
  }
  // Below: hub end diameter, then hub diameter where it meets the ring
  if (L > 0) {
    const yb = Y(-L);
    if (p.type === 'wn') {
      g += hdim(X(-d.hub.topD / 2), X(d.hub.topD / 2), yb, yb, yb + 22, `${dia(d.hub.topD)} WELD END`);
      g += hdim(X(-d.hub.baseD / 2), X(d.hub.baseD / 2), Y(0), Y(0), yb + 41, `${dia(d.hub.baseD)} HUB AT RING`);
    } else {
      g += hdim(X(-d.hub.baseD / 2), X(d.hub.baseD / 2), Y(0), Y(0), yb + 22, `${dia(d.hub.baseD)} HUB AT RING`);
    }
  }
  g += `<text class="cap" x="8" y="272">SECTION A-A</text>`;
  return { front, section: g };
}

export const HATCH = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="hatch"/></pattern></defs>`;
