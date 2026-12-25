// Seeded terrain for the Hampta Pass sheet. Pure maths, no dependencies:
// the hero drawing, the 2D map, the elevation profile and the 3D scene all
// read the same height field, so they always agree.

export const SHEET_KM = 24; // the sheet is 24 km square
export const H_MIN = 2600;
const SEED = 20627;

function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ SEED;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
function fbm(x, z, o) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) { s += a * vnoise(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= 0.5; }
  return s / n;
}
function ridged(x, z, o) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < o; i++) {
    const r = 1 - Math.abs(2 * vnoise(x, z) - 1);
    s += a * r * r; n += a; x = x * 2.07 + 5.3; z = z * 2.07 + 13.9; a *= 0.5;
  }
  return s / n;
}

// Route control points: u east, v north (0..1 across the sheet), e metres.
export const CTRL = [
  // Jobra to Chika is a short first leg, about 2.5 km on the ground (fact check, row 3)
  { u: 0.213, v: 0.226, e: 2900, camp: 'Jobra' },
  { u: 0.238, v: 0.266, e: 3000 },
  { u: 0.265, v: 0.305, e: 3100, camp: 'Chika' },
  { u: 0.31, v: 0.41, e: 3290 },
  { u: 0.41, v: 0.485, e: 3520 },
  { u: 0.495, v: 0.555, e: 3720, camp: 'Balu ka Ghera' },
  { u: 0.545, v: 0.625, e: 4020 },
  { u: 0.585, v: 0.69, e: 4270, camp: 'Hampta Pass' },
  { u: 0.635, v: 0.735, e: 4070 },
  { u: 0.7, v: 0.77, e: 3900, camp: 'Shea Goru' },
  { u: 0.79, v: 0.795, e: 3610 },
  { u: 0.885, v: 0.86, e: 3360, camp: 'Chhatru' },
];
const PER = 20;
const TRAIL = 1.1; // a trail is longer than its line on the map

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

// Walking days as camp-to-camp legs, and the distance stated for each (approximate, km).
export const DAY_LEGS = [[0, 1], [1, 2], [2, 4], [4, 5]];
export const DAY_KM = [2.5, 8.5, 8, 6.5];

function buildRoute() {
  const pts = [];
  const n = CTRL.length;
  for (let i = 0; i < n - 1; i++) {
    const a = CTRL[Math.max(0, i - 1)], b = CTRL[i], c = CTRL[i + 1], d = CTRL[Math.min(n - 1, i + 2)];
    for (let k = 0; k < PER; k++) {
      const t = k / PER;
      const wob = Math.sin(Math.PI * t);
      const u = cr(a.u, b.u, c.u, d.u, t) + (vnoise(i * 3.1 + t * 3, 4.2) - 0.5) * 0.012 * wob;
      const v = cr(a.v, b.v, c.v, d.v, t) + (vnoise(8.8, i * 3.1 + t * 3) - 0.5) * 0.012 * wob;
      let e = cr(a.e, b.e, c.e, d.e, t) + (vnoise(i * 2.3 + t * 2.3, 40.5) - 0.5) * 46 * wob;
      pts.push({ u, v, e: Math.min(e, 4270) });
    }
  }
  const last = CTRL[n - 1];
  pts.push({ u: last.u, v: last.v, e: last.e });
  let g = 0;
  pts[0].g = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = pts[i - 1];
    const dx = (p.u - q.u) * SHEET_KM, dz = (p.v - q.v) * SHEET_KM, dy = (p.e - q.e) / 1000;
    g += Math.sqrt(dx * dx + dz * dz + dy * dy) * TRAIL;
    p.g = g; // length of the drawn line
  }
  // The distance shown anywhere (scrubber, day rows, totals) is the stated day distance,
  // spread along the drawn line of that day. The sheet is illustrative; the build checks
  // that each drawn day stays close to its stated distance.
  const at = CTRL.map((c, i) => (c.camp ? i * PER : -1)).filter((i) => i >= 0);
  let base = 0;
  pts[0].d = 0;
  DAY_LEGS.forEach(([a, b], k) => {
    const s = at[a], e = at[b], g0 = pts[s].g, g1 = pts[e].g;
    for (let i = s + 1; i <= e; i++) pts[i].d = base + ((pts[i].g - g0) / (g1 - g0)) * DAY_KM[k];
    base += DAY_KM[k];
  });
  return pts;
}

export const ROUTE = buildRoute();
export const ROUTE_KM = ROUTE[ROUTE.length - 1].d;
export const ROUTE_DRAWN_KM = ROUTE[ROUTE.length - 1].g;
export const CAMPS = CTRL.map((c, i) => (c.camp ? { name: c.camp, i: i * PER } : null)).filter(Boolean)
  .map((c) => ({ ...c, ...ROUTE[c.i], f: ROUTE[c.i].d / ROUTE_KM }));

// Position on the route at a distance fraction f (0..1).
export function routeAt(f) {
  const d = Math.max(0, Math.min(1, f)) * ROUTE_KM;
  let lo = 0, hi = ROUTE.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ROUTE[m].d <= d) lo = m; else hi = m; }
  const a = ROUTE[lo], b = ROUTE[hi];
  const t = b.d === a.d ? 0 : (d - a.d) / (b.d - a.d);
  return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, e: a.e + (b.e - a.e) * t, d };
}

// The walking days of the flagship trek, measured off the route itself.
export function dayStats() {
  return DAY_LEGS.map(([a, b]) => {
    let up = 0, down = 0, top = 0;
    for (let i = CAMPS[a].i + 1; i <= CAMPS[b].i; i++) {
      const de = ROUTE[i].e - ROUTE[i - 1].e;
      if (de > 0) up += de; else down -= de;
      top = Math.max(top, ROUTE[i].e);
    }
    return {
      from: CAMPS[a].name, to: CAMPS[b].name,
      km: Math.round((CAMPS[b].d - CAMPS[a].d) * 2) / 2,
      up: Math.round(up / 10) * 10, down: Math.round(down / 10) * 10,
      camp: Math.round(CAMPS[b].e / 10) * 10, top: Math.round(top / 10) * 10,
      f0: CAMPS[a].f, f1: CAMPS[b].f, drawn: CAMPS[b].g - CAMPS[a].g,
    };
  });
}

function base(u, v) {
  const w = (u + v - 1.275) * 0.7071; // distance from the main ridge axis
  let h = 3020 + 1700 * Math.exp(-(w * w) / 0.036);
  h += (ridged(u * 3.1 + 7.3, v * 3.1 + 1.9, 4) - 0.42) * 1250;
  h += (fbm(u * 7 + 3, v * 7 + 11, 3) - 0.5) * 420;
  h -= 420 * Math.max(0, Math.abs(w) - 0.24);
  return h;
}

export function heightAt(u, v) {
  // nearest route sample: coarse pass, then refine around it
  let best = 0, bd = 1e9;
  for (let i = 0; i < ROUTE.length; i += 8) {
    const du = ROUTE[i].u - u, dv = ROUTE[i].v - v, d2 = du * du + dv * dv;
    if (d2 < bd) { bd = d2; best = i; }
  }
  const lo = Math.max(0, best - 8), hi = Math.min(ROUTE.length - 1, best + 8);
  for (let i = lo; i <= hi; i++) {
    const du = ROUTE[i].u - u, dv = ROUTE[i].v - v, d2 = du * du + dv * dv;
    if (d2 < bd) { bd = d2; best = i; }
  }
  const d = Math.sqrt(bd);
  const b = base(u, v);
  if (d > 0.15) return b;
  const valley = ROUTE[best].e + 9000 * d + 26000 * d * d;
  let s = (d - 0.012) / (0.15 - 0.012);
  s = s < 0 ? 0 : s > 1 ? 1 : s * s * (3 - 2 * s);
  return valley * (1 - s) + b * s;
}

// Row j runs south (0) to north (N-1); column i runs west to east.
export function buildGrid(N) {
  const g = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = heightAt(i / (N - 1), j / (N - 1));
  return g;
}

// Spot heights. Found on a fixed coarse grid so the 2D map and the 3D sheet
// print exactly the same figures whatever resolution each one draws at.
let peakCache = null;
export function findPeaks(count) {
  if (!peakCache) {
    const N = 97, g = buildGrid(N), R = 3, out = [];
    for (let j = R; j < N - R; j++) for (let i = R; i < N - R; i++) {
      const h = g[j * N + i];
      if (h < 3900) continue;
      let top = true;
      for (let y = -R; y <= R && top; y++) for (let x = -R; x <= R; x++) if (g[(j + y) * N + i + x] > h) { top = false; break; }
      if (top) out.push({ u: i / (N - 1), v: j / (N - 1), e: Math.round(h) });
    }
    out.sort((a, b) => b.e - a.e);
    peakCache = [];
    for (const p of out) if (peakCache.every((k) => Math.hypot(k.u - p.u, k.v - p.v) > 0.12)) peakCache.push(p);
  }
  return peakCache.slice(0, count);
}
