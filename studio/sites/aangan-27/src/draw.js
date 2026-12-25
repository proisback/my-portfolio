// Everything drawn as SVG or HTML strings. No DOM access, so
// scripts/prerender.mjs can write the same markup into index.html.
import { FLOORS, HOMES, LETTERS, floorHomes, matches, short, num, STATUS_LABEL, PODIUM_M, FLOOR_HEIGHT_M, CAST_TO } from './inventory.js';

/* ---------- Home plans ---------- */
// One plan per home, generated from numbers. Drawn for a north-east corner in feet (x runs east,
// y runs south); the other corners are mirror images. Each home is an L: a bar along the open
// north side and a wing down the open east side, with the lift lobby in the inner corner.
// Rooms tile the outline exactly, so rooms + passages = the area inside the outer walls.
// That is the carpet-area convention this page uses: internal partitions counted, outer walls
// and the balcony not. tools/check-plans.mjs fails if any home is more than 1% off its stated area.
const BALCONY_DEPTH = 4.6; // 1.4 m

function plan3(w3, d2) {
  const x1 = w3, x2 = w3 + 8, W = x2 + 16, px = x2 + 3.5;
  return {
    W, H: 35 + d2, notch: [x2, 17],
    rooms: [
      { id: 'bed3', n: 'Bedroom 3', x: 0, y: 0, w: w3, h: 12, win: 'N' },
      { id: 'kitchen', n: 'Kitchen', x: x1, y: 0, w: 8, h: 12, win: 'N' },
      { id: 'living', n: 'Living and dining', x: x2, y: 0, w: 16, h: 17, win: 'NE' },
      { id: 'bath1', n: 'Bath 1', x: 0, y: 12, w: 7, h: 5 },
      { id: 'hall', n: 'Entry hall', x: 7, y: 12, w: x2 - 7, h: 5 },
      { id: 'passage', n: 'Passage', x: x2, y: 17, w: 3.5, h: 18 },
      { id: 'bed1', n: 'Main bedroom', x: px, y: 17, w: 12.5, h: 13, win: 'E' },
      { id: 'bath2', n: 'Bath 2', x: px, y: 30, w: 6.5, h: 5 },
      { id: 'bath3', n: 'Bath 3', x: px + 6.5, y: 30, w: 6, h: 5 },
      { id: 'bed2', n: 'Bedroom 2', x: x2, y: 35, w: 16, h: d2, win: 'E' },
    ],
    balcony: { y: 3, h: 11 },
    // doors: [x, y, along, swing] where along is 'h' or 'v' and swing is the side the leaf opens to
    doors: [
      { front: true, x: x2 - 4.5, y: 17, along: 'h', to: -1, from: 'lobby', into: 'hall' },
      { x: 7.6, y: 12, along: 'h', to: -1, from: 'hall', into: 'bed3' },
      { x: x1 + 2.5, y: 12, along: 'h', to: -1, from: 'hall', into: 'kitchen' },
      { x: 7, y: 13.2, along: 'v', to: -1, from: 'hall', into: 'bath1' },
      { open: true, x: x2, y: 12.6, along: 'v', len: 3.8, from: 'hall', into: 'living' },
      { open: true, x: x2 + 0.4, y: 17, along: 'h', len: 2.7, from: 'living', into: 'passage' },
      { x: px, y: 18, along: 'v', to: 1, from: 'passage', into: 'bed1' },
      { x: px + 1, y: 30, along: 'h', to: 1, from: 'bed1', into: 'bath2' },
      { x: x2 + 0.5, y: 35, along: 'h', to: 1, from: 'passage', into: 'bed2' },
      { x: px + 8.2, y: 35, along: 'h', to: -1, from: 'bed2', into: 'bath3' },
    ],
  };
}

function plan2(wL, d2) {
  const x2 = 11, W = x2 + wL, px = x2 + 3.5;
  return {
    W, H: 32 + d2, notch: [x2, 15],
    rooms: [
      { id: 'utility', n: 'Utility', x: 0, y: 0, w: 3.5, h: 10, win: 'N' },
      { id: 'kitchen', n: 'Kitchen', x: 3.5, y: 0, w: 7.5, h: 10, win: 'N' },
      { id: 'living', n: 'Living and dining', x: x2, y: 0, w: wL, h: 15, win: 'NE' },
      { id: 'bath1', n: 'Bath 1', x: 0, y: 10, w: 6, h: 5 },
      { id: 'hall', n: 'Entry hall', x: 6, y: 10, w: 5, h: 5 },
      { id: 'passage', n: 'Passage', x: x2, y: 15, w: 3.5, h: 17 },
      { id: 'bed1', n: 'Main bedroom', x: px, y: 15, w: wL - 3.5, h: 12, win: 'E' },
      { id: 'bath2', n: 'Bath 2', x: px, y: 27, w: 6, h: 5 },
      { id: 'store', n: 'Store', x: px + 6, y: 27, w: wL - 9.5, h: 5 },
      { id: 'bed2', n: 'Bedroom 2', x: x2, y: 32, w: wL, h: d2, win: 'E' },
    ],
    balcony: { y: 2.5, h: 10 },
    doors: [
      { front: true, x: 7.2, y: 15, along: 'h', to: -1, from: 'lobby', into: 'hall' },
      { x: 7.8, y: 10, along: 'h', to: -1, from: 'hall', into: 'kitchen' },
      { x: 3.5, y: 2, along: 'v', to: -1, from: 'kitchen', into: 'utility' },
      { x: 6, y: 11.2, along: 'v', to: -1, from: 'hall', into: 'bath1' },
      { open: true, x: x2, y: 10.6, along: 'v', len: 3.8, from: 'hall', into: 'living' },
      { open: true, x: x2 + 0.4, y: 15, along: 'h', len: 2.7, from: 'living', into: 'passage' },
      { x: px, y: 16, along: 'v', to: 1, from: 'passage', into: 'bed1' },
      { x: px, y: 28.2, along: 'v', to: 1, from: 'passage', into: 'bath2' },
      { x: x2 + 0.5, y: 32, along: 'h', to: 1, from: 'passage', into: 'bed2' },
      { x: px + 6.6, y: 32, along: 'h', to: -1, from: 'bed2', into: 'store' },
    ],
  };
}

export const PLANS = {
  A: plan3(11.5, 12),   // 603.5 + 480 = 1,083.5 sq ft against 1,085
  B: plan2(13.5, 10.5), // 367.5 + 371.25 = 738.75 against 742
  C: plan2(14, 11),     // 375 + 392 = 767 against 768
  D: plan3(12, 14),     // 612 + 512 = 1,124 against 1,120
};

const r1 = (n) => Math.round(n * 100) / 100;
const ft = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const DOOR = 2.6;

// Facts about a plan that the page states in words: areas, and which way each room's windows face.
export function planFacts(letter) {
  const home = HOMES[letter];
  const p = PLANS[letter];
  const ns = home.corner.includes('S') ? 'S' : 'N';
  const ew = home.corner.includes('W') ? 'W' : 'E';
  const rooms = p.rooms.map((r) => ({
    id: r.id, name: r.n, w: r.w, h: r.h, area: r.w * r.h,
    faces: (r.win || '').split('').map((s) => (s === 'N' ? ns : ew)),
  }));
  const total = rooms.reduce((a, r) => a + r.area, 0);
  const outline = p.W * p.H - p.notch[0] * (p.H - p.notch[1]);
  return { home, rooms, total, outline, carpet: home.carpet, off: (total - home.carpet) / home.carpet, balcony: { depth: BALCONY_DEPTH, length: p.balcony.h, side: ew } };
}

// The light note is derived from the plan: which rooms have windows on which side.
const SUN = {
  N: 'even north light (direct sun only early and late in summer)',
  E: 'morning sun',
  S: 'low winter sun through the day',
  W: 'afternoon and evening sun',
};
const SIDE = { N: 'north', E: 'east', S: 'south', W: 'west' };
export function lightNote(letter) {
  const { rooms, balcony } = planFacts(letter);
  const living = rooms.find((r) => r.id === 'living');
  const by = {};
  for (const r of rooms) {
    if (r.id === 'living' || !r.faces.length || r.id === 'utility') continue;
    (by[r.faces[0]] ||= []).push(r.name.toLowerCase());
  }
  const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const parts = [`Living room: ${living.faces.map((f) => SUN[f]).join(' and ')}.`];
  for (const side of Object.keys(by)) parts.push(`${cap(list(by[side]))}: ${SUN[side]}.`);
  parts.push(`The balcony is on the ${SIDE[balcony.side]} side.`);
  return parts.join(' ');
}

// Every room must be reachable from the front door through drawn doors, and the rooms must add up.
export function planCheck(letter, tolerance = 0.01) {
  const p = PLANS[letter];
  const f = planFacts(letter);
  const problems = [];
  if (Math.abs(f.off) > tolerance) problems.push(`rooms total ${f.total} sq ft, stated ${f.carpet} (${(f.off * 100).toFixed(2)}%)`);
  if (Math.abs(f.total - f.outline) > 0.01) problems.push(`rooms ${f.total} do not tile the outline ${f.outline}`);
  const seen = new Set(['lobby']);
  let grew = true;
  while (grew) {
    grew = false;
    for (const d of p.doors) {
      if (seen.has(d.from) && !seen.has(d.into)) { seen.add(d.into); grew = true; }
      if (!d.front && seen.has(d.into) && !seen.has(d.from)) { seen.add(d.from); grew = true; }
    }
  }
  for (const r of p.rooms) if (!seen.has(r.id)) problems.push(`${r.n} has no way in`);
  for (const d of p.doors) {
    if (/^bath/.test(d.into) && ['kitchen', 'living'].includes(d.from)) problems.push(`${d.into} opens onto the ${d.from}`);
    if (/^bed/.test(d.into) && /^bed/.test(d.from)) problems.push(`${d.into} is reached through ${d.from}`);
  }
  for (const r of p.rooms) if (/^bed|living|kitchen/.test(r.id) && !r.win) problems.push(`${r.n} has no window`);
  return { ...f, problems };
}

export function planSVG(letter) {
  const home = HOMES[letter];
  const p = PLANS[letter];
  const fx = home.corner.includes('W');
  const fy = home.corner.includes('S');
  const X = (x) => r1(fx ? p.W - x : x);
  const Y = (y) => r1(fy ? p.H - y : y);
  const rect = (r) => ({ x: r1(fx ? p.W - r.x - r.w : r.x), y: r1(fy ? p.H - r.y - r.h : r.y), w: r.w, h: r.h });
  const pad = 5;
  const out = [];
  const bx = fx ? -BALCONY_DEPTH - pad : -pad;
  out.push(`<svg class="plan" viewBox="${bx} ${-pad} ${p.W + BALCONY_DEPTH + pad * 2} ${p.H + pad * 2}" role="img" aria-label="Plan of home ${letter}, a ${home.type} on the ${home.cornerName} corner. Open sides face ${home.facing.toLowerCase()}. The rooms are listed with their sizes below.">`);
  for (const room of p.rooms) {
    const q = rect(room);
    out.push(`<rect class="plan-room${/hall|passage/.test(room.id) ? ' plan-way' : ''}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}"/>`);
  }
  const b = rect({ x: p.W, y: p.balcony.y, w: BALCONY_DEPTH, h: p.balcony.h });
  out.push(`<rect class="plan-balcony" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>`);
  const [nx, ny] = p.notch;
  const outline = [[0, 0], [p.W, 0], [p.W, p.H], [nx, p.H], [nx, ny], [0, ny]];
  out.push(`<polygon class="plan-wall" points="${outline.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}"/>`);
  // windows: centred on each outside wall a room has; the living room's east window is the balcony door
  for (const room of p.rooms) {
    for (const side of (room.win || '')) {
      const small = /bath|utility/.test(room.id);
      if (side === 'N') { const m = room.w * (small ? 0.3 : 0.2); out.push(`<line class="plan-win" x1="${X(room.x + m)}" y1="${Y(0)}" x2="${X(room.x + room.w - m)}" y2="${Y(0)}"/>`); }
      else { const m = room.h * 0.2; out.push(`<line class="plan-win" x1="${X(p.W)}" y1="${Y(room.y + m)}" x2="${X(p.W)}" y2="${Y(room.y + room.h - m)}"/>`); }
    }
  }
  // doors: a gap in the wall and the swing of the leaf
  for (const d of p.doors) {
    const len = d.len || (d.front ? 3.2 : DOOR);
    const [ax, ay] = [d.x, d.y];
    const [ex, ey] = d.along === 'h' ? [d.x + len, d.y] : [d.x, d.y + len];
    out.push(`<line class="plan-gap${d.front ? ' plan-gap--front' : ''}" x1="${X(ax)}" y1="${Y(ay)}" x2="${X(ex)}" y2="${Y(ey)}"/>`);
    if (d.open) continue;
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = (i / 6) * (Math.PI / 2);
      const along = len * Math.cos(t);
      const across = d.to * len * Math.sin(t);
      pts.push(d.along === 'h' ? [ax + along, ay + across] : [ax + across, ay + along]);
    }
    const leaf = pts[6];
    out.push(`<path class="plan-swing" d="M${X(ax)} ${Y(ay)}L${X(leaf[0])} ${Y(leaf[1])}M${pts.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L')}"/>`);
  }
  // names only; sizes are in the table under the drawing so they stay readable on a phone
  for (const room of p.rooms) {
    const q = rect(room);
    const cx = r1(q.x + q.w / 2);
    const cy = r1(q.y + q.h / 2);
    const small = q.w < 9 || q.h < 6;
    if (room.id === 'passage') { out.push(`<text class="plan-small" x="${cx}" y="${cy}" transform="rotate(-90 ${cx} ${cy})" dy="0.5">Passage</text>`); continue; }
    if (room.id === 'utility') { out.push(`<text class="plan-small" x="${cx}" y="${cy}" transform="rotate(-90 ${cx} ${cy})" dy="0.5">Utility</text>`); continue; }
    const words = room.n === 'Living and dining' ? ['Living', 'and dining'] : room.n === 'Main bedroom' && q.w < 13.5 ? ['Main', 'bedroom'] : room.id === 'hall' && q.w < 8 ? ['Entry'] : [room.n];
    // small rooms: the label sits in the third of the room that is away from its door
    const lx = room.id === 'hall' ? X(room.x + Math.min(3.4, room.w / 2)) : room.id === 'bath1' ? X(room.x + 2.5) : cx;
    const ly = /bath[23]|store/.test(room.id) ? r1(Y(room.y + room.h - 1.6)) : room.id === 'bath1' || room.id === 'hall' ? r1(Y(room.y + room.h - 1.2)) : cy;
    words.forEach((w, i) => out.push(`<text class="${small ? 'plan-small' : 'plan-name'}" x="${lx}" y="${r1(ly + 0.6 + (i - (words.length - 1) / 2) * 2.2)}">${w}</text>`));
  }
  out.push(`<text class="plan-small" x="${r1(b.x + b.w / 2)}" y="${r1(b.y + b.h / 2)}" transform="rotate(-90 ${r1(b.x + b.w / 2)} ${r1(b.y + b.h / 2)})" dy="0.5">Balcony</text>`);
  out.push(`<text class="plan-core" x="${X(nx / 2)}" y="${Y((ny + p.H) / 2)}">Lift lobby</text>`);
  const ns = fy ? 'South' : 'North';
  const ew = fx ? 'West' : 'East';
  out.push(`<text class="plan-face" x="${r1(p.W / 2)}" y="${fy ? p.H + 3.6 : -2}">${ns}</text>`);
  const ex = fx ? -BALCONY_DEPTH - 2.6 : p.W + BALCONY_DEPTH + 2.6;
  out.push(`<text class="plan-face" x="${ex}" y="${r1(p.H / 2)}" transform="rotate(${fx ? -90 : 90} ${ex} ${r1(p.H / 2)})">${ew}</text>`);
  out.push('</svg>');
  return out.join('');
}

// areas are printed exactly (to a quarter of a square foot), so the rows add up to the total as printed
const sqft = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);

// The same numbers as a table: every room, its size, and the total against the stated carpet area.
export function planRoomsHTML(letter) {
  const f = planFacts(letter);
  const rows = [...f.rooms].sort((a, b) => b.area - a.area)
    .map((r) => `<tr><th scope="row">${r.name}</th><td>${ft(r.w)} × ${ft(r.h)} ft</td><td>${sqft(r.area)}</td></tr>`).join('');
  return `<table class="rooms"><caption>Rooms of home ${letter}, in feet</caption><thead><tr><th scope="col">Room</th><th scope="col">Size</th><th scope="col">Sq ft</th></tr></thead><tbody>${rows}</tbody>`
    + `<tfoot><tr><th scope="row">All rooms and passages</th><td></td><td>${sqft(f.total)}</td></tr></tfoot></table>`
    + `<p class="rooms__note">Stated carpet area: ${num(f.carpet)} sq ft. It is every room and passage inside the outer walls, internal partitions included. The balcony, ${ft(f.balcony.depth)} × ${ft(f.balcony.length)} ft, is not counted.</p>`;
}

/* ---------- Floor plate: four homes around the core ---------- */
const PLATE = {
  A: { pts: [[105, 0], [200, 0], [200, 95], [132, 95], [132, 68], [105, 68]], at: [158, 40] },
  B: { pts: [[105, 200], [200, 200], [200, 105], [132, 105], [132, 132], [105, 132]], at: [158, 160] },
  C: { pts: [[95, 200], [0, 200], [0, 105], [68, 105], [68, 132], [95, 132]], at: [42, 160] },
  D: { pts: [[95, 0], [0, 0], [0, 95], [68, 95], [68, 68], [95, 68]], at: [42, 40] },
};

export function plateSVG(floor, filter = 'all', selected = null) {
  const out = [];
  out.push(`<svg class="plate__svg" viewBox="-22 -26 244 252" aria-hidden="true" focusable="false">`);
  out.push('<text class="plate-n" x="100" y="-10">N</text><line class="plate-tick" x1="100" y1="-6" x2="100" y2="-1"/>');
  for (const h of floorHomes(floor)) {
    const g = PLATE[h.letter];
    const cls = ['plate-home', `is-${h.status}`];
    if (!matches(h, filter)) cls.push('is-dim');
    if (selected === h.letter) cls.push('is-selected');
    out.push(`<g class="${cls.join(' ')}" data-letter="${h.letter}">`);
    out.push(`<polygon points="${g.pts.map((p) => p.join(',')).join(' ')}"/>`);
    out.push(`<text class="plate-code" x="${g.at[0]}" y="${g.at[1]}">${h.code}</text>`);
    out.push(`<text class="plate-type" x="${g.at[0]}" y="${g.at[1] + 15}">${h.type}</text>`);
    out.push('</g>');
  }
  out.push('<rect class="plate-core" x="78" y="78" width="44" height="44"/><line class="plate-core" x1="78" y1="78" x2="122" y2="122"/><line class="plate-core" x1="122" y1="78" x2="78" y2="122"/>');
  out.push('</svg>');
  return out.join('');
}

/* ---------- The four home rows of a floor ---------- */
export function homeRowsHTML(floor, filter = 'all') {
  return floorHomes(floor)
    .map((h) => {
      const off = h.status !== 'available';
      const dim = !matches(h, filter);
      return `<li class="home-row is-${h.status}${dim ? ' is-dim' : ''}">
<button type="button" class="home-row__btn" data-home="${h.code}"${off ? ' disabled' : ''}>
<span class="home-row__code">${h.code}</span>
<span class="home-row__what">${h.type}<span class="home-row__facing">${h.facing}</span></span>
<span class="home-row__area">${num(h.carpet)} sq ft</span>
<span class="home-row__price">${off && h.status === 'sold' ? '' : short(h.price)}</span>
<span class="home-row__status">${STATUS_LABEL[h.status]}</span>
</button></li>`;
    })
    .join('\n');
}

/* ---------- Elevation: the no-WebGL and reduced-motion tower ---------- */
export const EL = { top: 44, fh: 12.4, x: 62, w: 76, ground: 44 + 12.4 * FLOORS + 24 };

export function elevationSVG(floor = 17) {
  const { top, fh, x, w, ground } = EL;
  const bodyH = fh * FLOORS;
  const out = [];
  out.push(`<svg class="elevation" viewBox="0 0 200 ${ground + 18}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="South elevation of the tower: 27 floors above a two-level podium.">`);
  out.push('<defs>');
  out.push(`<pattern id="el-floor" x="${x}" y="${top}" width="${w}" height="${fh}" patternUnits="userSpaceOnUse">`);
  out.push(`<line class="el-line" x1="0" y1="0.4" x2="${w}" y2="0.4"/>`);
  for (const wx of [5, 15, 25, 44, 54, 64]) out.push(`<rect class="el-glass" x="${wx}" y="3.6" width="7" height="6"/>`);
  out.push('</pattern>');
  // lit windows repeat every five floors so the pattern is not obvious
  out.push(`<pattern id="el-lit" x="${x}" y="${top}" width="${w}" height="${fh * 5}" patternUnits="userSpaceOnUse">`);
  const lit = [[5, 0], [44, 0], [64, 0], [15, 1], [25, 1], [54, 1], [5, 2], [64, 2], [15, 3], [44, 3], [54, 3], [25, 4], [44, 4]];
  for (const [wx, row] of lit) out.push(`<rect class="el-lit" x="${wx}" y="${r1(row * fh + 3.6)}" width="7" height="6"/>`);
  out.push('</pattern></defs>');
  // neighbours and ground
  out.push(`<path class="el-far" d="M0 ${ground}V${ground - 34}h26v-10h14v44M150 ${ground}v-52h22v20h28v32"/>`);
  out.push(`<line class="el-line" x1="0" y1="${ground}" x2="200" y2="${ground}"/>`);
  // podium, body, crown
  out.push(`<rect class="el-body" x="${x - 16}" y="${ground - 24}" width="${w + 32}" height="24"/><line class="el-line" x1="${x - 16}" y1="${ground - 12}" x2="${x + w + 16}" y2="${ground - 12}"/>`);
  out.push(`<rect class="el-body" x="${x}" y="${top}" width="${w}" height="${bodyH}"/>`);
  out.push(`<rect x="${x}" y="${top}" width="${w}" height="${bodyH}" fill="url(#el-floor)"/>`);
  out.push(`<rect class="el-litlayer" x="${x}" y="${top}" width="${w}" height="${bodyH}" fill="url(#el-lit)"/>`);
  out.push(`<rect class="el-body" x="${x + w / 2 - 4}" y="${top}" width="8" height="${bodyH}"/>`);
  out.push(`<rect class="el-body" x="${x + w / 2 - 13}" y="${top - 12}" width="26" height="12"/><line class="el-line" x1="${x + w / 2}" y1="${top - 12}" x2="${x + w / 2}" y2="${top - 30}"/>`);
  for (let f = 5; f <= FLOORS; f += 5) {
    out.push(`<text class="el-num" x="${x - 8}" y="${r1(ground - 24 - (f - 0.5) * fh + 2.6)}">${f}</text>`);
  }
  out.push(`<rect id="el-sel" class="el-sel" x="${x - 5}" y="${r1(ground - 24 - floor * fh)}" width="${w + 10}" height="${fh}"/>`);
  out.push('</svg>');
  return out.join('');
}

export { LETTERS };

/* ---------- Section through the tower: every number comes from the same data as the explorer ---------- */
export function sectionFacts() {
  const roof = PODIUM_M + FLOORS * FLOOR_HEIGHT_M;
  const cast = PODIUM_M + CAST_TO * FLOOR_HEIGHT_M;
  const m = (n) => String(Math.round(n * 100) / 100); // metres, to the centimetre, no padding zeros
  return {
    roof, cast, m,
    caption: `Section through the tower, to scale: a ${m(PODIUM_M)} m podium, then ${FLOORS} floors at ${m(FLOOR_HEIGHT_M)} m floor to floor, ${m(roof)} m to the roof slab. Shaded floors are cast: ${CAST_TO} of ${FLOORS}, up to ${m(cast)} m.`,
  };
}
export function sectionSVG() {
  const { roof, cast, m } = sectionFacts();
  const k = 2.9;                 // px per metre
  const base = 292, x0 = 58, w = 64, px = 40, pw = 100;
  const y = (h) => r1(base - h * k);
  const out = [`<svg class="section" viewBox="0 0 272 310" role="img" aria-label="Section through the tower. ${m(PODIUM_M)} metre podium, ${FLOORS} floors at ${m(FLOOR_HEIGHT_M)} metres each, ${m(roof)} metres to the roof slab. Floors 1 to ${CAST_TO} are cast.">`];
  out.push(`<rect class="sec-cast" x="${px}" y="${y(PODIUM_M)}" width="${pw}" height="${r1(PODIUM_M * k)}"/>`);
  out.push(`<rect class="sec-cast" x="${x0}" y="${y(cast)}" width="${w}" height="${r1((cast - PODIUM_M) * k)}"/>`);
  out.push(`<rect class="sec-todo" x="${x0}" y="${y(roof)}" width="${w}" height="${r1((roof - cast) * k)}"/>`);
  for (let f = 1; f <= FLOORS; f++) {
    const fy = y(PODIUM_M + f * FLOOR_HEIGHT_M);
    out.push(`<line class="${f <= CAST_TO ? 'sec-slab' : 'sec-slab sec-slab--todo'}" x1="${x0}" y1="${fy}" x2="${x0 + w}" y2="${fy}"/>`);
    if (f % 5 === 0 || f === 1 || f === FLOORS) out.push(`<text class="sec-n" x="${x0 - 5}" y="${r1(fy + FLOOR_HEIGHT_M * k / 2 + 2.5)}">${f}</text>`);
  }
  out.push(`<line class="sec-ground" x1="8" y1="${base}" x2="264" y2="${base}"/>`);
  // dimension string on the right: podium, cast height, full height
  const dx = x0 + w + 34;
  const dim = (h0, h1, x, label) => {
    const a = y(h0), b = y(h1);
    return `<path class="sec-dim" d="M${x} ${a}V${b}M${x - 3} ${a}h6M${x - 3} ${b}h6"/><text class="sec-t" x="${x + 6}" y="${r1((a + b) / 2 + 3)}">${label}</text>`;
  };
  out.push(dim(0, PODIUM_M, dx - 20, `${m(PODIUM_M)} m`));
  out.push(dim(PODIUM_M, cast, dx - 20, `${m(cast - PODIUM_M)} m cast`));
  out.push(dim(0, roof, dx + 62, `${m(roof)} m`));
  out.push(`<text class="sec-t" x="${x0 + w / 2}" y="${r1(y(roof) - 6)}" text-anchor="middle">Roof slab</text>`);
  out.push(`<text class="sec-t" x="${x0 + w / 2}" y="${base + 13}" text-anchor="middle">Road level</text>`);
  out.push('</svg>');
  return out.join('');
}
