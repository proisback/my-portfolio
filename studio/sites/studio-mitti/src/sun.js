// Sun geometry for the section drawing, in drawing units (50 units = 1 m).
// Shared by the page builder (static default) and the browser (live sweep).
// The section looks north, so east is on the right.

export const EAVE_W = [624, 541.4];   // tip of the west verandah roof
export const EAVE_W_LOW = [624, 558.4]; // underside of that tip: the edge low morning sun has to clear
export const EAVE_E = [810, 373];     // tip of the east wing eave
export const VER_TOP = 525;           // underside of the verandah roof at the west wall
export const VER_FLOOR = 670;         // verandah floor at the west wall
export const FLOOR_Y = 678;           // courtyard paving
export const COURT = [625, 850];      // open paving, kerb face to the east wall: 4.5 m
export const WALL_W = 550;            // face of the west wall, behind the verandah
export const WALL_E = [850, 408];     // east wall face, and where it meets the eave
export const UNIT = 50;               // drawing units per metre
export const COURT_M = (COURT[1] - COURT[0]) / UNIT;
export const T_MIN = 6.5;
export const T_MAX = 18.5;
export const SUN_RX = 690;
export const SUN_RY = 370;
export const RIDGE_W = [350, 418];    // west wing ridge
export const RIDGE_E = [1050, 265];   // east wing ridge
export const ROOF_PITCH = Math.atan(0.45);
export const NEAR = [730, 215, 310, 112]; // centre x, base y, rx, ry of the close-up sun path

export function sunState(t) {
  const k = Math.min(0.955, Math.max(0.045, (t - 6.25) / 12.5));
  const phi = Math.PI * k;                      // 0 = east horizon, PI = west
  const dx = -Math.cos(phi);
  const dy = Math.sin(phi);
  const L = 1000;
  // When the sun is lower than the roof pitch, the ridge on the sunward side
  // casts the shadow, not the eave.
  // Morning light travels west and has to pass under the verandah eave, so the
  // underside of its tip is the edge that counts. Afternoon light comes over it.
  let west = dx < 0 ? EAVE_W_LOW : EAVE_W;
  let east = EAVE_E;
  if (Math.asin(dy) < ROOF_PITCH) {
    if (dx < 0) east = RIDGE_E; else west = RIDGE_W;
  }
  // No light gets in at all while the sunward roof's shadow reaches past the other edge.
  const open = (east[0] - west[0]) * dy - (east[1] - west[1]) * dx > 0;
  const beam = open ? [
    west, east,
    [east[0] + dx * L, east[1] + dy * L],
    [west[0] + dx * L, west[1] + dy * L],
  ] : [[0, 0], [0, 0], [0, 0]];
  const pos = [717 + SUN_RX * Math.cos(phi), 440 - SUN_RY * Math.sin(phi)];
  // A second, closer path for the phone close-up, so the sun mark stays in frame.
  const near = [NEAR[0] + NEAR[2] * Math.cos(phi), NEAR[1] - NEAR[3] * Math.sin(phi)];
  const xa = west[0] + ((FLOOR_Y - west[1]) * dx) / dy;
  const xb = east[0] + ((FLOOR_Y - east[1]) * dx) / dy;
  const x0 = Math.max(COURT[0], Math.min(xa, xb));
  const x1 = Math.min(COURT[1], Math.max(xa, xb));
  const lit = open ? Math.max(0, x1 - x0) : 0;
  // Afternoon: the same band of light also climbs the east wall, which has no verandah.
  let wall = 0;
  if (open && dx > 0.02) {
    const ya = west[1] + ((WALL_E[0] - west[0]) * dy) / dx;
    const yb = east[1] + ((WALL_E[0] - east[0]) * dy) / dx;
    wall = Math.max(0, Math.min(FLOOR_Y, Math.max(ya, yb)) - Math.max(WALL_E[1], Math.min(ya, yb)));
  }
  // Mid-morning: a strip of the same light slips under the verandah eave and
  // reaches the foot of the west wall, where the doorway is.
  let westWall = 0;
  if (open && dx < -0.02) {
    const ya = west[1] + ((WALL_W - west[0]) * dy) / dx;
    const yb = east[1] + ((WALL_W - east[0]) * dy) / dx;
    westWall = Math.max(0, Math.min(VER_FLOOR, Math.max(ya, yb)) - Math.max(VER_TOP, Math.min(ya, yb)));
  }
  return { beam, pos, near, dir: [dx, dy], westMetres: westWall / UNIT, wallMetres: wall / UNIT, lit: lit > 0 ? [x0, x1] : null, litMetres: lit / UNIT, altitude: Math.round((Math.asin(dy) * 180) / Math.PI) };
}

export function clock(t) {
  const h = Math.floor(t);
  const m = Math.round((t - h) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

export const pts = (poly) => poly.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

// 'HH:MM' to decimal hours, or NaN.
export const parseClock = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(v || ''); return m ? Number(m[1]) + Number(m[2]) / 60 : NaN; };
// The short ray drawn from the sun mark, at the angle of the light.
export const rayPath = (d) => `M${(d[0] * 36).toFixed(1)} ${(d[1] * 36).toFixed(1)}L${(d[0] * 96).toFixed(1)} ${(d[1] * 96).toFixed(1)}`;

// When, over the whole day, direct sun reaches the west wall behind the verandah.
// The caption is written from this, so it cannot disagree with the drawing.
export function westWindow() {
  let from = null, to = null, max = 0;
  for (let m = T_MIN * 60; m <= T_MAX * 60; m++) {
    const w = sunState(m / 60).westMetres;
    if (w > 0.03) { if (from === null) from = m / 60; to = m / 60; max = Math.max(max, w); }
  }
  return from === null ? null : { from, to, max };
}
