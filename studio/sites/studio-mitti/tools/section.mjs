// Draws the house section as inline SVG markup. 50 units = 1 metre.
// Six layers, each a <g class="sl" data-layer="n"> holding stroked paths
// (class d, drawn on with stroke-dashoffset), hatched fills (class h) and
// notes (class n). The browser only sets three custom properties per layer.

import { sunState, pts, rayPath, EAVE_W, EAVE_E, SUN_RX, SUN_RY, NEAR, COURT, WALL_W, UNIT } from '../src/sun.js';

const r = (n) => +n.toFixed(1);
const GL = 700, FFL = 670, CY = 678;
const tL = (x) => 418 + 0.45 * Math.abs(x - 350);     // top of tiles, west wing
const tR = (x) => 265 + 0.45 * Math.abs(x - 1050);    // top of tiles, east wing

export const VIEW = [-80, 30, 1560, 850];

export function sectionSVG({ id, notes = true, sun = true, cls = '', title = '', desc = '', sunTime = 10.5, view = VIEW, bleed = 120 }) {
  const layers = Array.from({ length: 6 }, () => ({ fills: [], lines: [], notes: [] }));
  const L = (i) => layers[i];
  const line = (i, w, d) => L(i).lines.push({ w, d });
  const fill = (i, pat, d) => L(i).fills.push(`<path class="h" style="fill:url(#${id}-${pat})" d="${d}"/>`);
  const rect = (x, y, w, h) => `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}z`;
  const text = (i, x, y, str, extra = '') => L(i).notes.push(`<text x="${r(x)}" y="${r(y)}"${extra}>${str}</text>`);
  const lead = (i, pts2) => {
    const [ex, ey] = pts2[pts2.length - 1];
    L(i).notes.push(`<path class="lead" d="M${pts2.map((p) => p.join(' ')).join('L')}"/><circle class="dot" cx="${ex}" cy="${ey}" r="2.6"/>`);
  };
  const tick = (x, y) => `M${x - 5} ${y + 5}L${x + 5} ${y - 5}`;
  const level = (i, y, label) => {
    L(i).notes.push(`<path class="lead" d="M1262 ${y}H1372"/><path class="tri" d="M1286 ${y}l-6 -10h12z"/><text x="1304" y="${y - 6}">${label}</text>`);
  };
  const cross = (i, x, y, w, h) => {          // cut timber: outlined, with an X
    line(i, 'med', rect(x, y, w, h));
    line(i, 'hair', `M${r(x)} ${r(y)}l${r(w)} ${r(h)}M${r(x + w)} ${r(y)}l${r(-w)} ${r(h)}`);
  };

  /* ---------- 0  Ground and stone plinth ---------- */
  line(0, 'cut', `M${-bleed} ${GL}H134`);
  line(0, 'cut', `M1266 ${GL}H1520`);
  fill(0, 'earth', rect(-bleed, GL, 134 + bleed, 18));
  fill(0, 'earth', rect(1266, GL, 254, 18));
  const WALLS = [150, 526, 850, 1226];
  for (const x of WALLS) {
    const d = `M${x - 6} ${FFL}H${x + 30}V712H${x + 40}V752H${x - 16}V712H${x - 6}Z`;
    fill(0, 'stone', d);
    line(0, 'cut', d);
  }
  // kerb under the verandah post
  fill(0, 'stone', rect(602, FFL, 22, 40));
  line(0, 'cut', rect(602, FFL, 22, 40));
  // compacted fill under the floors
  for (const [a, b] of [[190, 510], [566, 602], [624, 834], [890, 1210]]) fill(0, 'dots', rect(a, FFL + 6, b - a, 24));
  // floors: a cut line on top, a thin one beneath
  for (const [a, b, y] of [[180, 520, FFL], [556, 602, FFL], [624, 844, CY], [880, 1220, FFL]]) {
    line(0, 'med2', `M${a} ${y}H${b}`);
    line(0, 'thin', `M${a} ${y + 6}H${b}`);
  }
  line(0, 'thin', `M624 ${FFL}V${CY}`);
  L(0).notes.push(`<path class="dash" d="M134 ${GL}H1266"/>`);
  // bottom dimension string
  {
    const y = 800;
    const xs = [150, WALL_W, COURT[0], COURT[1], 1250];
    const mm = (a, b) => String(Math.round(((b - a) / UNIT) * 1000));
    L(0).notes.push(`<path class="lead" d="M150 ${y}H1250${xs.map((x) => `M${x} 764V${y + 10}`).join('')}"/><path class="tick" d="${xs.map((x) => tick(x, y)).join('')}"/>`);
    for (let i = 0; i < xs.length - 1; i++) text(0, (xs[i] + xs[i + 1]) / 2, y - 8, mm(xs[i], xs[i + 1]), ' text-anchor="middle"');
  }
  text(0, 642, 722, 'Granite rubble');
  text(0, 642, 741, 'plinth, 600');
  text(0, 642, 760, 'above ground');
  lead(0, [[636, 736], [604, 736], [556, 744]]);
  level(0, FFL, '\u00b10.00');
  level(0, GL, '\u22120.60');
  // title and scale bar
  L(0).notes.push(`<text class="ttl" x="-60" y="806">Section AA</text><path class="tick" d="M-60 814H96"/>`);
  L(0).notes.push(`<g class="bar"><path d="M-60 846h50v7h-50zM40 846h150v7h-150z"/><path class="lead" d="M-60 846h250v7h-250z"/><text x="-60" y="840" text-anchor="middle">0</text><text x="-10" y="840" text-anchor="middle">1</text><text x="40" y="840" text-anchor="middle">2</text><text x="190" y="840" text-anchor="middle">5 m</text></g>`);

  /* ---------- 1  Rammed-earth walls ---------- */
  const seg = (x, y0, y1) => { const d = rect(x, y0, 24, y1 - y0); fill(1, 'rammed', d); line(1, 'cut', d); };
  const lintel = (x, y) => { line(1, 'med2', rect(x - 3, y, 30, 10)); line(1, 'hair', `M${x - 3} ${y + 10}l30 -10`); };
  seg(150, 625, FFL); seg(150, 520, 555); lintel(150, 555);
  seg(526, 520, 555); lintel(526, 555);
  seg(850, 457, 555); lintel(850, 555); seg(850, 367, 389); lintel(850, 389);
  seg(1226, 625, FFL); seg(1226, 367, 555); lintel(1226, 555);
  // sills
  for (const [x, y] of [[150, 625], [1226, 625], [850, 457]]) line(1, 'med', `M${x - 5} ${y}h34`);
  text(1, 118, 598, 'Rammed earth,', ' text-anchor="end"');
  text(1, 118, 619, '450 thick, in', ' text-anchor="end"');
  text(1, 118, 640, '150 lifts', ' text-anchor="end"');
  lead(1, [[124, 646], [138, 646], [162, 650]]);
  level(1, 502, '+3.36');
  level(1, 367, '+6.06');

  /* ---------- 2  Lime plaster and the rooms beyond ---------- */
  // plaster line on the room faces of the walls
  line(2, 'thin', 'M177.5 667V625M177.5 565V523');
  line(2, 'thin', 'M522.5 555V523');
  line(2, 'thin', 'M877.5 555V521M877.5 499V457M877.5 389V370');
  line(2, 'thin', 'M1222.5 667V625M1222.5 555V521M1222.5 499V370');
  // west room: door, niche and a built-in seat seen beyond
  line(2, 'hair', `M436 ${FFL}V566H488V${FFL}M441 ${FFL}V571H483V${FFL}`);
  line(2, 'hair', 'M374 586h44v40h-44zM374 606h44');
  line(2, 'hair', `M196 ${FFL}v-20h128v20M196 656h128`);
  line(2, 'hair', 'M178 556H522');
  // east room, ground: stair beyond, shelves
  {
    let d = `M904 ${FFL}`;
    for (let i = 0; i < 14; i++) d += 'v-12h15';
    line(2, 'thin', d);
    line(2, 'hair', `M904 ${FFL}L1114 502M904 630L1114 462M904 630V${FFL}M1114 462v40`);
  }
  // east room, upper: window beyond, bed
  line(2, 'hair', 'M1006 404h84v62h-84zM1048 404v62M1006 435h84');
  line(2, 'hair', 'M1128 502v-18h84v18M1204 484v-22h8v40');
  const room = (x, y, name) => L(2).notes.push(`<text class="room" x="${x}" y="${y}" text-anchor="middle">${name}</text>`);
  room(378, 644, 'Living');
  room(1172, 644, 'Study');
  room(1166, 440, 'Bedroom');
  text(2, 200, 596, 'Lime plaster,');
  text(2, 200, 617, '20 mm, 3 coats');
  lead(2, [[195, 590], [186, 590], [177, 645]]);

  /* ---------- 3  Timber roof, floor, windows ---------- */
  const roof = (t, ridge, x0, x1, plates, purlins, tie) => {
    const band = `M${x0} ${r(t(x0))}L${ridge} ${r(t(ridge))}L${x1} ${r(t(x1))}v6L${ridge} ${r(t(ridge) + 6)}L${x0} ${r(t(x0) + 6)}z`;
    fill(3, 'tile', band);
    line(3, 'cut', band);
    line(3, 'med', `M${x0 + 3} ${r(t(x0 + 3) + 17)}L${ridge} ${r(t(ridge) + 17)}L${x1 - 3} ${r(t(x1 - 3) + 17)}`);
    line(3, 'thin', `M${x0 + 3} ${r(t(x0 + 3) + 6)}v11M${x1 - 3} ${r(t(x1 - 3) + 6)}v11`);
    cross(3, ridge - 6, t(ridge) + 9, 12, 17);
    for (const x of plates) cross(3, x + 5, t(x + 12) + 8, 14, 10);
    for (const x of purlins) cross(3, x - 5, t(x) + 17, 10, 11);
    // tie beam and king post, seen beyond
    line(3, 'thin', `M${tie[0]} ${tie[2] - 9}H${tie[1]}M${tie[0]} ${tie[2]}H${tie[1]}`);
    line(3, 'thin', `M${ridge - 4} ${r(t(ridge) + 26)}V${tie[2] - 9}M${ridge + 4} ${r(t(ridge) + 26)}V${tie[2] - 9}`);
    line(3, 'hair', `M${ridge - 4} ${tie[2] - 9}L${ridge - 92} ${r(t(ridge - 92) + 17)}M${ridge + 4} ${tie[2] - 9}L${ridge + 92} ${r(t(ridge + 92) + 17)}`);
  };
  roof(tL, 350, 110, 624, [150, 526], [256, 444], [174, 526, 521]);
  roof(tR, 1050, 810, 1290, [850, 1226], [956, 1144], [874, 1226, 368]);
  // verandah post
  line(3, 'med', `M612 ${FFL}V${r(tL(615) + 17)}M618 ${FFL}V${r(tL(615) + 19)}`);
  line(3, 'thin', 'M608 664h14');
  // upper floor: boards on joists
  line(3, 'med2', 'M874 502H1226');
  line(3, 'thin', 'M874 506H1226');
  for (let x = 892; x < 1214; x += 30) cross(3, x, 506, 7, 13);
  // window frames in the cut openings
  for (const [x, y0, y1] of [[150, 565, 625], [1226, 565, 625], [850, 397, 457]]) {
    line(3, 'thin', `M${x + 8} ${y0}V${y1}M${x + 16} ${y0}V${y1}`);
    line(3, 'hair', `M${x + 12} ${y0}V${y1}`);
  }
  text(3, 196, 322, 'Clay tile on reclaimed');
  text(3, 196, 343, 'teak rafters at 600');
  lead(3, [[250, 352], [250, 372], [286, 444]]);
  text(3, 1092, 548, 'Timber floor');
  text(3, 1092, 569, 'on joists');
  lead(3, [[1150, 533], [1150, 514]]);
  level(3, 265, '+8.10');

  /* ---------- 4  Courtyard and planting ---------- */
  // champaka tree
  line(4, 'thin', `M684 ${CY}C683 640 688 612 686 584M695 ${CY}C695 642 699 614 697 588`);
  line(4, 'hair', 'M686 584C680 560 668 548 656 534M690 586C690 556 694 532 700 508M697 588C708 562 722 548 736 536M690 560C684 540 680 524 676 506');
  {
    // canopy: a loose scalloped outline, deterministic
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cx = 696, cy = 474, n = 13;
    const P = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - 1.2;
      const k = 0.88 + rnd() * 0.2;
      P.push([cx + Math.cos(a) * 68 * k, cy + Math.sin(a) * 84 * k]);
    }
    let d = `M${r(P[0][0])} ${r(P[0][1])}`;
    for (let i = 1; i <= n; i++) {
      const p = P[i % n];
      const rad = 20 + rnd() * 9;
      d += `A${r(rad)} ${r(rad)} 0 0 1 ${r(p[0])} ${r(p[1])}`;
    }
    line(4, 'thin', d);
    let e = '';
    for (let i = 0; i < 7; i++) {
      const x = cx - 40 + rnd() * 80, y = cy - 50 + rnd() * 90, q = 9 + rnd() * 8;
      e += `M${r(x)} ${r(y)}a${r(q)} ${r(q)} 0 0 1 ${r(q * 1.6)} ${r(-q * 0.3)}`;
    }
    line(4, 'hair', e);
  }
  // stone basin
  line(4, 'med', `M766 ${CY}V660H832V${CY}`);
  line(4, 'hair', 'M770 665H828M778 669h14M802 671h18');
  // low planting
  {
    let d = '';
    for (const x of [632, 641, 652, 662, 840]) d += `M${x} ${CY}q-5 -14 -9 -17M${x} ${CY}q0 -16 1 -22M${x} ${CY}q5 -12 9 -15`;
    line(4, 'hair', d);
  }
  // a person on the verandah, for scale
  line(4, 'thin', `M569 606Q575 601 581 606L583 638H579.5L578.5 ${FFL}H571.5L570.5 638H567Z`);
  line(4, 'thin', 'M575 587a6.5 6.5 0 1 0 .1 0z');
  room2(L(4), 792, 646, 'Courtyard');
  text(4, 640, 318, 'Champaka tree,');
  text(4, 640, 339, 'planted well grown');
  lead(4, [[700, 348], [700, 398]]);

  /* ---------- 5  Sun ---------- */
  const s = sunState(sunTime);
  let sunMarkup = '';
  if (sun) {
    const arc = `M${717 + SUN_RX} 440A${SUN_RX} ${SUN_RY} 0 0 0 ${717 - SUN_RX} 440`;
    const ticks = [[7, '07:00'], [9.5, '09:30'], [12.5, '12:30'], [15.5, '15:30'], [18, '18:00']].map(([t, label]) => {
      const p = sunState(t).pos;
      const out = [p[0] + (p[0] - 717) * 0.035, p[1] + (p[1] - 440) * 0.035];
      const anchor = p[0] > 900 ? 'start' : p[0] < 500 ? 'end' : 'middle';
      const tx = anchor === 'start' ? out[0] + 8 : anchor === 'end' ? out[0] - 8 : out[0];
      const ty = anchor === 'middle' ? out[1] - 9 : out[1] + 3;
      return `<path class="lead" d="M${r(p[0])} ${r(p[1])}L${r(out[0])} ${r(out[1])}"/><text x="${r(tx)}" y="${r(ty)}" text-anchor="${anchor}">${label}</text>`;
    }).join('');
    const clip = `550,${FFL} 550,525 624,558.4 ${EAVE_W[0]},${EAVE_W[1]} ${EAVE_E[0]},${EAVE_E[1]} 810,390 850,408 850,${CY} 620,${CY} 620,${FFL}`;
    sunMarkup = `
  <g class="sl sl--sun" data-layer="5">
    <defs>
      <clipPath id="${id}-court"><polygon points="${clip}"/></clipPath>
      <mask id="${id}-shade" maskUnits="userSpaceOnUse" x="500" y="300" width="400" height="420"><rect x="500" y="300" width="400" height="420" fill="#fff"/><polygon data-sun="mask" points="${pts(s.beam)}" fill="#000"/></mask>
    </defs>
    <g clip-path="url(#${id}-court)">
      <polygon class="beam" data-sun="beam" points="${pts(s.beam)}"/>
      <rect class="h" x="540" y="360" width="320" height="330" style="fill:url(#${id}-shade-h)" mask="url(#${id}-shade)"/>
    </g>
    <path class="lit" data-sun="lit" d="${s.lit ? `M${r(s.lit[0])} ${CY + 3}H${r(s.lit[1])}` : 'M0 0'}"/>
    <path class="dash sun-far" d="${arc}"/>
    <g class="n sun-far">${ticks}</g>
    <g class="sun-near"><path class="dash" d="M${NEAR[0] + NEAR[2]} ${NEAR[1]}A${NEAR[2]} ${NEAR[3]} 0 0 0 ${NEAR[0] - NEAR[2]} ${NEAR[1]}"/><text x="${NEAR[0] + NEAR[2] - 4}" y="${NEAR[1] + 34}" text-anchor="end">East</text><text x="${NEAR[0] - NEAR[2] + 4}" y="${NEAR[1] + 34}">West</text></g>
    <g class="air n"><path d="M800 612c-10 -24 10 -40 0 -64s10 -40 0 -64M800 484l-7 12M800 484l8 11"/><path d="M506 576l12 -6M506 576l12 6M506 576h38c20 6 34 -6 54 0"/><path d="M926 576l-12 -6M926 576l-12 6M926 576h-38c-20 6 -34 -6 -54 0"/></g>
    <g class="sunmark" data-sun="mark" transform="translate(${r(s.pos[0])} ${r(s.pos[1])})"><path class="sunray" data-sun="ray" d="${rayPath(s.dir)}"/><circle r="13"/><path d="M0 -20v-9M0 20v9M-20 0h-9M20 0h9M-14.2 -14.2l-6.3 -6.3M14.2 14.2l6.3 6.3M14.2 -14.2l6.3 -6.3M-14.2 14.2l-6.3 6.3"/></g>
  </g>`;
  }

  const groups = layers.slice(0, 5).map((ly, i) => {
    const n = ly.lines.length;
    const lines = ly.lines.map((ln, k) => `<path class="d ${ln.w}" pathLength="1" style="--s:${n > 1 ? (k / (n - 1)).toFixed(2) : 0}" d="${ln.d}"/>`).join('');
    return `
  <g class="sl" data-layer="${i}" style="--i:${i}">
    ${ly.fills.join('')}
    ${lines}
    ${notes ? `<g class="n">${ly.notes.join('')}</g>` : ''}
  </g>`;
  }).join('');

  const a11y = title ? `role="img" aria-labelledby="${id}-t ${id}-d"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="section ${cls}" id="${id}" viewBox="${view.join(' ')}" preserveAspectRatio="xMidYMid meet" ${a11y}>
  ${title ? `<title id="${id}-t">${title}</title><desc id="${id}-d">${desc}</desc>` : ''}
  <defs>
    <pattern id="${id}-stone" width="36" height="28" patternUnits="userSpaceOnUse"><path class="pt" d="M0 9l10 -2l4 -7M10 7l6 8l12 -2l8 -4M28 13l2 15M16 15l-4 13M0 22l12 -1M30 21l6 1"/></pattern>
    <pattern id="${id}-rammed" width="22" height="7.5" patternUnits="userSpaceOnUse"><path class="pt" d="M0 7.1H22"/><circle class="pd" cx="4" cy="2.6" r=".7"/><circle class="pd" cx="12" cy="4.6" r=".7"/><circle class="pd" cx="18" cy="1.8" r=".6"/></pattern>
    <pattern id="${id}-earth" width="30" height="18" patternUnits="userSpaceOnUse"><path class="pt" d="M3 15L11 3M9 15L17 3M15 15L23 3"/></pattern>
    <pattern id="${id}-dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle class="pd" cx="2" cy="2" r=".6"/><circle class="pd" cx="6.5" cy="6.5" r=".6"/></pattern>
    <pattern id="${id}-tile" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="pt" d="M0 0V5"/></pattern>
    <pattern id="${id}-shade-h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path class="pt" d="M0 0V7"/></pattern>
  </defs>${groups}${sunMarkup}
</svg>`;
}

function room2(layer, x, y, name) {
  layer.notes.push(`<text class="room" x="${x}" y="${y}" text-anchor="middle">${name}</text>`);
}
