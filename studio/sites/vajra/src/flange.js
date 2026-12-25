// Vajra flange model. Pure functions, no DOM, no Three.js.
// The same description feeds the 3D part, the SVG drawing and the weight.
// All lengths in millimetres, volumes in mm3, mass in kg.

export const TYPES = { wn: 'Weld neck', so: 'Slip-on', bl: 'Blind' };

export const FACES = {
  rfs: { name: 'Raised face, serrated', code: 'RFS' },
  rfm: { name: 'Raised face, smooth', code: 'RFM' },
  ff: { name: 'Flat face', code: 'FF' },
};

// Densities are typical handbook values and can be edited in the tool.
export const MATERIALS = {
  cs: { name: 'Carbon steel', code: 'CS', density: 7850, stock: 1, heat: 1, heatName: 'normalise' },
  s304: { name: 'Stainless 304', code: 'SS304', density: 7930, stock: 2, heat: 1, heatName: 'solution anneal' },
  s316: { name: 'Stainless 316', code: 'SS316', density: 7980, stock: 2, heat: 1, heatName: 'solution anneal' },
  alloy: { name: 'Alloy steel', code: 'AS', density: 7850, stock: 3, heat: 2, heatName: 'quench and temper' },
};

export const LIMITS = {
  od: [60, 1200], bore: [10, 1100], pipe: [16, 1160], t: [8, 200], bc: [40, 1160],
  n: [4, 40], hole: [10, 60], qty: [1, 5000], rfH: [0.5, 8], hubL: [5, 200],
  density: [7000, 9000],
};

export const PRESETS = {
  wn220: { label: 'Weld neck 220, 8 holes', type: 'wn', od: 220, bore: 102, pipe: 114.3, t: 22, bc: 180, n: 8, hole: 18, mat: 'cs', face: 'rfs', qty: 40 },
  so340: { label: 'Slip-on 340, 12 holes', type: 'so', od: 340, bore: 222, pipe: 219.1, t: 26, bc: 295, n: 12, hole: 22, mat: 's304', face: 'rfm', qty: 24 },
  bl165: { label: 'Blind 165, 4 holes', type: 'bl', od: 165, bore: 60, pipe: 73, t: 18, bc: 125, n: 4, hole: 18, mat: 'cs', face: 'ff', qty: 100 },
  wn530: { label: 'Weld neck 530, 20 holes', type: 'wn', od: 530, bore: 387, pipe: 406.4, t: 38, bc: 470, n: 20, hole: 26, mat: 's316', face: 'rfs', qty: 6 },
};

export const DEFAULT_ASSUME = { rfH: 2, hubL: null, density: null };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const half = (v) => Math.round(v * 2) / 2;
export const fmt = (v, dp = 1) => {
  const s = Number(v).toFixed(dp);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

// Bolting, as a machinist would check it. Shop rules of thumb, not a standard:
// the bolt is the largest metric size that leaves 2 mm of clearance in the hole
// (3 mm from M27 up) and the nut is a plain hex nut measured across its corners.
const BOLTS = [[8, 13], [10, 16], [12, 18], [14, 21], [16, 24], [18, 27], [20, 30], [22, 34], [24, 36], [27, 41], [30, 46], [33, 50], [36, 55], [39, 60], [42, 65], [45, 70], [48, 75], [52, 80], [56, 85]];
export const NUT_GAP = 2;   // mm kept clear between nut corners and the hub
export const SO_WALL = 6;   // mm minimum hub wall on a slip-on
export const WN_WALL = 3;   // mm minimum wall at the weld end
export const FACE_LAND = 6; // mm minimum gasket face each side of the bore
export function boltFor(hole) {
  let pick = BOLTS[0];
  for (const b of BOLTS) if (b[0] + (b[0] <= 24 ? 2 : 3) <= hole) pick = b;
  const [d, af] = pick;
  return { d, name: `M${d}`, af, corner: af * 2 / Math.sqrt(3), socket: Math.max(3, 0.2 * d) };
}
const floorHalf = (v) => Math.floor(v * 2 + 1e-9) / 2;
// The weld end we suggest when the buyer has not given a pipe size.
export const suggestPipe = (bore) => half(bore + 2 * Math.max(3.2, 0.06 * bore));

// Everything the buyer did not type but the part needs. Shown in the tool.
export function derive(p, a = DEFAULT_ASSUME) {
  const rfH = p.face === 'ff' ? 0 : (a.rfH ?? 2);
  const rfD = p.bc - p.hole - 4;
  const bore = p.type === 'bl' ? 0 : p.bore;
  const bolt = boltFor(p.hole);
  const seatD = p.bc - bolt.corner - 2 * NUT_GAP;      // largest hub that clears the nuts
  const socketD = seatD - 2 * bolt.socket;             // largest hub that also clears a socket
  let hub = { baseD: 0, topD: 0, L: 0, straight: 0, wall: 0, auto: 0 };
  if (p.type === 'wn') {
    const topD = Number.isFinite(p.pipe) ? p.pipe : suggestPipe(bore);
    const ideal = half(topD + 0.4 * Math.max(0, rfD - topD));
    const baseD = Math.max(topD, Math.min(ideal, floorHalf(socketD)));
    const auto = clamp(Math.round(0.3 * bore), 12, 90);
    const L = a.hubL ?? auto;
    hub = { baseD, topD, L, straight: half(0.3 * L), wall: (topD - bore) / 2, auto };
  } else if (p.type === 'so') {
    const ideal = half(bore + 0.45 * Math.max(0, rfD - bore));
    const baseD = Math.max(bore + 2 * SO_WALL, Math.min(ideal, floorHalf(socketD)));
    const auto = clamp(Math.round(0.1 * bore + 6), 8, 45);
    const L = a.hubL ?? auto;
    hub = { baseD, topD: baseD - 2, L, straight: 0, wall: (baseD - bore) / 2, auto };
  }
  const density = a.density ?? MATERIALS[p.mat].density;
  return { rfH, rfD, bore, hub, bolt, seatD, socketD, density, height: p.t + rfH + hub.L };
}

// A neutral description of a solid of revolution with a bolt pattern.
// Manufacturing stages and tweens are just other values of the same fields.
export function solidOf(p, a = DEFAULT_ASSUME) {
  const d = derive(p, a);
  const flat = d.hub.L <= 0;
  return {
    R: p.od / 2, T: p.t, b: d.bore / 2,
    n: p.n, holeR: p.hole / 2, bcR: p.bc / 2,
    rfR: d.rfD / 2, rfH: d.rfH,
    hubBase: flat ? d.rfD / 2 * 0.8 : d.hub.baseD / 2,
    hubTop: flat ? d.rfD / 2 * 0.8 : d.hub.topD / 2,
    hubL: d.hub.L, hubS: d.hub.straight,
    edge: 1, rough: 0, serr: p.face === 'rfs' ? 1 : p.face === 'rfm' ? 0.05 : 0.3,
  };
}

const NUM = ['R', 'T', 'b', 'holeR', 'bcR', 'rfR', 'rfH', 'hubBase', 'hubTop', 'hubL', 'hubS', 'edge', 'rough', 'serr'];
export function lerpSolid(a, b, t) {
  const o = { n: t < 0.5 ? a.n : b.n };
  // A hole pattern only makes sense with one count, so take the side that has holes.
  if (a.holeR < 0.01) o.n = b.n; else if (b.holeR < 0.01) o.n = a.n;
  for (const k of NUM) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
}

// Half cross-section in (r, z), counter-clockwise. z = 0 is the back face of
// the flange ring, the gasket face is up, the hub hangs below.
export function profile(s) {
  const pts = [];
  const hub = s.hubL > 0.01;
  if (hub) {
    pts.push([s.b, -s.hubL], [s.hubTop, -s.hubL]);
    if (s.hubS > 0.01 && s.hubS < s.hubL) pts.push([s.hubTop, -s.hubL + s.hubS]);
    pts.push([s.hubBase, 0]);
  } else {
    pts.push([s.b, 0]);
  }
  pts.push([s.R, 0], [s.R, s.T]);
  if (s.rfH > 0.01) pts.push([s.rfR, s.T], [s.rfR, s.T + s.rfH], [s.b, s.T + s.rfH]);
  else pts.push([s.b, s.T]);
  return pts;
}

// Volume of the revolved profile by Green's theorem:
// V = pi/3 * sum over edges of (z1 - z0) * (r0^2 + r0*r1 + r1^2).
// Bolt holes are plain cylinders through the ring thickness.
export function volume(s) {
  const pts = profile(s);
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [r0, z0] = pts[i];
    const [r1, z1] = pts[(i + 1) % pts.length];
    sum += (z1 - z0) * (r0 * r0 + r0 * r1 + r1 * r1);
  }
  const revolved = Math.abs(sum) * Math.PI / 3;
  const holes = s.holeR > 0.01 ? s.n * Math.PI * s.holeR * s.holeR * s.T : 0;
  return { revolved, holes, net: revolved - holes };
}

export function weigh(p, a = DEFAULT_ASSUME) {
  const d = derive(p, a);
  const v = volume(solidOf(p, a));
  const kg = v.net * 1e-9 * d.density;
  return { ...v, density: d.density, kg, lineKg: kg * p.qty };
}

// The four shop stages of one part, as a ledger: metal only ever leaves.
// Every figure is rounded to 10 g, and each stage is the next one plus what
// was removed, so billet = finished part + slug + scale + swarf + drillings.
export function stages(p, a = DEFAULT_ASSUME) {
  const fin = solidOf(p, a);
  const rho = derive(p, a).density;
  const machined = { ...fin, holeR: 0, serr: 0.1 };   // turned all over, raised face included, not yet drilled
  const allow = clamp(fin.R * 0.028, 2.5, 6);         // stock left on every surface of the forging
  const punched = fin.b > 25;                         // bores up to 50 mm are forged solid and bored out
  const blank = {
    ...machined, rfH: 0, R: fin.R + allow, T: fin.T + fin.rfH + 2 * allow,
    b: punched ? fin.b - 2 * allow : 0,
    hubBase: fin.hubBase + allow, hubTop: fin.hubTop + allow,
    hubL: fin.hubL > 0 ? fin.hubL + allow : 0, hubS: fin.hubS,
    edge: allow * 1.2, rough: 1, serr: 0,
  };
  const kgOf = (v) => v * 1e-9 * rho;
  const c = (kg) => Math.round(kg * 100);             // whole units of 10 g
  const vFin = volume(fin), vBlank = volume(blank).net, vMach = volume(machined).net;
  // The punch leaves a web across the bore; that disc is the slug.
  const web = punched ? Math.max(8, 0.15 * (blank.T + blank.hubL)) : 0;
  const vSlug = Math.PI * blank.b * blank.b * web;
  const cFin = c(kgOf(vFin.net)), cDrill = c(kgOf(vFin.holes));
  const cSwarf = Math.max(0, c(kgOf(vBlank - vMach)));
  const cSlug = c(kgOf(vSlug));
  const cScale = c(kgOf(0.03 * (vBlank + vSlug)));    // 3 % lost to scale and flash
  const cMach = cFin + cDrill, cBlank = cMach + cSwarf, cBillet = cBlank + cSlug + cScale;
  const bR = Math.round(Math.max(fin.R * 0.5, 20) / 5) * 5;
  const billet = {
    ...blank, b: 0, R: bR, T: (cBillet / 100) / rho * 1e9 / (Math.PI * bR * bR), hubBase: bR * 0.9, hubTop: bR * 0.9,
    hubL: 0, hubS: 0, edge: 0.6, rough: 0.55,
  };
  return {
    allow, web, punched,
    removed: { slug: cSlug / 100, scale: cScale / 100, swarf: cSwarf / 100, drill: cDrill / 100 },
    list: [
      { key: 'billet', solid: billet, kg: cBillet / 100 },
      { key: 'blank', solid: blank, kg: cBlank / 100 },
      { key: 'machined', solid: machined, kg: cMach / 100 },
      { key: 'finished', solid: fin, kg: cFin / 100 },
    ],
  };
}

// Indicative lead time in weeks, ex-works. Every term is shown in the tool.
// Above LEAD_CAP weeks we give no figure: the order needs a production plan.
export const LEAD_CAP = 16;
export function leadTime(p, kg) {
  const m = MATERIALS[p.mat];
  const rate = kg <= 5 ? 600 : kg <= 25 ? 250 : kg <= 100 ? 80 : kg <= 300 ? 30 : 10;
  const machining = Math.max(1, Math.ceil(p.qty / rate));
  const test = 1;
  const total = m.stock + m.heat + machining + test;
  return { stock: m.stock, heat: m.heat, heatName: m.heatName, machining, rate, test, total, plan: total > LEAD_CAP };
}
// Lead time as words: "4 to 5" or, past the cap, "Ask us".
export const leadText = (lt, unit = '') => (lt.plan ? 'Ask us' : `${lt.total} to ${lt.total + 1}${unit}`);

export const MOQ_KG = 150;
export const MAX_PIECE_KG = 850;

// Geometry and bolting checks. Errors block the line, warnings travel with it.
// These are shop rules of thumb, stated with their numbers; they are not a standard.
export function validate(p, a = DEFAULT_ASSUME) {
  const out = [];
  const err = (field, msg) => out.push({ level: 'error', field, msg });
  const warn = (field, msg) => out.push({ level: 'warn', field, msg });
  const O = '\u00D8';
  const num = (k, label, unit = 'mm') => {
    const [lo, hi] = LIMITS[k];
    const v = p[k];
    if (!Number.isFinite(v)) { err(k, `${label}: enter a number.`); return false; }
    if (v < lo || v > hi) { err(k, `${label} must be between ${lo} and ${hi.toLocaleString('en-GB')} ${unit}. We do not make it outside that range.`); return false; }
    return true;
  };
  let ok = true;
  ok = num('od', 'Outer diameter') && ok;
  if (p.type !== 'bl') ok = num('bore', 'Bore') && ok;
  if (p.type === 'wn') ok = num('pipe', 'Weld end') && ok;
  ok = num('t', 'Ring thickness') && ok;
  ok = num('bc', 'Bolt circle') && ok;
  ok = num('hole', 'Bolt hole diameter') && ok;
  ok = num('n', 'Bolt count', 'holes') && ok;
  ok = num('qty', 'Quantity', 'pieces') && ok;
  if (Number.isFinite(p.n) && p.n % 1 !== 0) { err('n', 'Bolt count must be a whole number.'); ok = false; }
  if (Number.isFinite(p.qty) && p.qty % 1 !== 0) { err('qty', 'Quantity must be a whole number of pieces.'); ok = false; }
  if (!ok) return out;

  const d = derive(p, a), bolt = d.bolt, nut = `${bolt.name} nut`, across = fmt(bolt.corner);

  // 1. Something must be left inside the holes for a gasket face.
  if (d.rfD < 20) {
    err('bc', `Bolt circle ${O}${fmt(p.bc)} is too small for ${O}${fmt(p.hole)} holes: nothing is left inside them for a gasket face. Increase the bolt circle first, to ${O}${Math.ceil(p.hole + 24)} or more.`);
    return out;
  }
  // 2. Edge distance, hole to rim.
  const edge = (p.od - p.bc - p.hole) / 2, rim = (p.od - p.bc) / 2;
  if (edge < 3) {
    err('bc', `Bolt holes break through the rim. With ${O}${fmt(p.hole)} holes on a ${O}${fmt(p.od)} flange the bolt circle can be ${O}${fmt(p.od - p.hole - 6)} at most (3 mm of steel outside each hole).`);
  } else if (rim < bolt.corner / 2 + 1) {
    // Positive: the nut corner passes the rim. Zero or negative: it stays inside, but with under 1 mm to spare.
    const over = Math.round((bolt.corner / 2 - rim) * 10) / 10;
    const how = over > 0 ? `would overhang the rim by ${fmt(over)} mm` : over === 0 ? 'would sit flush with the rim' : `clears the rim by only ${fmt(-over)} mm`;
    warn('bc', `The ${nut} is ${across} mm across its corners and ${how}. Use a bolt circle of ${O}${Math.floor(p.od - bolt.corner - 2)} or less, or a larger outer diameter.`);
  } else if (edge < p.hole / 2) {
    warn('bc', `Only ${fmt(edge)} mm of steel between hole and rim. We normally keep half a hole diameter (${fmt(p.hole / 2)} mm). Machinable, but check it against your gasket and bolting.`);
  }
  // 3. Ligament between neighbouring holes, then room for neighbouring nuts.
  const chord = p.bc * Math.sin(Math.PI / p.n);
  if (chord < p.hole + 3) {
    const need = Math.ceil((p.hole + 3) / Math.sin(Math.PI / p.n));
    err('n', `${p.n} holes of ${O}${fmt(p.hole)} overlap on a ${O}${fmt(p.bc)} bolt circle: the centres are ${fmt(chord)} mm apart and we keep 3 mm of steel between holes. Use a bolt circle of ${O}${need} or more, or fewer holes.`);
  } else if (chord < bolt.corner + 1) {
    const need = Math.ceil((bolt.corner + 1) / Math.sin(Math.PI / p.n));
    err('n', `The nuts would foul each other: hole centres are ${fmt(chord)} mm apart and an ${nut} is ${across} mm across its corners. Use a bolt circle of ${O}${need} or more, or fewer holes.`);
  } else if (chord < 2.2 * bolt.d) {
    warn('n', `Hole centres are ${fmt(chord)} mm apart. We normally keep 2.2 bolt diameters (${fmt(2.2 * bolt.d)} mm for ${bolt.name}) so a socket fits between the nuts.`);
  }
  if (p.n % 4 !== 0) warn('n', 'Bolt counts are usually a multiple of 4 so holes straddle both centrelines. We will drill what you ask for.');

  // 4. Bore, weld end and hub must clear the gasket face and the nuts.
  const seat = `nuts on a ${O}${fmt(p.bc)} bolt circle need everything inside ${O}${fmt(d.seatD)} (${across} mm across the corners of an ${nut}, plus ${NUT_GAP} mm each side)`;
  if (p.type !== 'bl' && d.seatD < 22) {
    // The nuts nearly meet in the middle: there is no hub size to suggest, so say that instead of a negative diameter.
    err('bc', `No room for a hub inside the nuts: an ${nut} is ${across} mm across its corners and the bolt circle is only ${O}${fmt(p.bc)}. Use a bolt circle of ${O}${Math.ceil(bolt.corner + 2 * NUT_GAP + 22)} or more, or smaller holes.`);
  } else if (p.type !== 'bl') {
    const maxFace = Math.floor(d.rfD - 2 * FACE_LAND);
    if (p.bore > maxFace) {
      err('bore', `Bore ${O}${fmt(p.bore)} leaves less than ${FACE_LAND} mm of gasket face inside the bolt holes. With this bolt circle and hole size the largest bore is ${O}${maxFace}.`);
    } else if (p.type === 'wn') {
      if (p.pipe < p.bore + 2 * WN_WALL) {
        err('pipe', `The weld end must be larger than the bore. A ${O}${fmt(p.bore)} bore needs a weld end of ${O}${fmt(p.bore + 2 * WN_WALL)} or more (${WN_WALL} mm wall).`);
      } else if (p.pipe > d.seatD) {
        err('pipe', `No room for the nuts: the hub is ${O}${fmt(p.pipe)} at the weld end, and ${seat}. Use a weld end of ${O}${fmt(floorHalf(d.seatD))} or less, or a larger bolt circle.`);
      } else if (p.pipe > d.socketD) {
        warn('pipe', `Tight bolting: ${fmt((p.bc - d.hub.baseD) / 2)} mm from hub to bolt centre. An ${nut} turns, but a socket needs ${fmt(bolt.corner / 2 + NUT_GAP + bolt.socket)} mm, so plan for a ring spanner.`);
      }
    } else {
      const wallMax = (d.seatD - p.bore) / 2;
      if (wallMax < SO_WALL) {
        err('bore', `Bore ${O}${fmt(p.bore)} leaves a hub wall of ${fmt(Math.max(0, wallMax))} mm inside the nuts, and a slip-on needs ${SO_WALL} mm: ${seat}. The largest bore with this bolting is ${O}${Math.floor(d.seatD - 2 * SO_WALL)}.`);
      } else if (d.hub.baseD > d.socketD) {
        warn('bore', `Tight bolting: ${fmt((p.bc - d.hub.baseD) / 2)} mm from hub to bolt centre. An ${nut} turns, but a socket needs ${fmt(bolt.corner / 2 + NUT_GAP + bolt.socket)} mm, so plan for a ring spanner.`);
      }
    }
  }
  if (p.t > p.od / 2) warn('t', 'Thicker than half the outer diameter. We quote this as a forged disc or ring, not a flange.');
  if (p.t < p.hole * 0.6) warn('t', `Ring thickness ${fmt(p.t)} mm is thin for ${O}${fmt(p.hole)} bolting. Check the flange will not dish when bolted up.`);
  if (!out.some((m) => m.level === 'error')) {
    const w = weigh(p, a), lt = leadTime(p, w.kg);
    if (w.kg > MAX_PIECE_KG) warn('od', `One piece weighs about ${Math.round(w.kg)} kg. Our crane limit is ${MAX_PIECE_KG} kg, so ask us before relying on this line.`);
    if (w.lineKg < MOQ_KG) warn('qty', `This line is ${fmt(w.lineKg)} kg. Below ${MOQ_KG} kg per line we still quote, with a set-up charge shown separately.`);
    if (lt.plan) warn('qty', `${p.qty.toLocaleString('en-GB')} pieces at ${lt.rate} a week is ${lt.machining} weeks of machining. Above ${LEAD_CAP} weeks we do not print a date: ask us, this needs a production plan.`);
  }
  return out;
}

// The part number identifies the part: every dimension that changes the
// geometry is in it, and an edited assumption adds its own suffix.
export function partCode(p, a = DEFAULT_ASSUME) {
  const size = p.type === 'bl' ? `${fmt(p.od)}x${fmt(p.t)}` : `${fmt(p.od)}x${fmt(p.bore)}x${fmt(p.t)}`;
  const d = derive(p, a);
  let code = `VFF-${p.type.toUpperCase()}-${size}`;
  if (p.type === 'wn') code += `-W${fmt(p.pipe)}`;
  code += `-${p.n}H${fmt(p.hole)}-PCD${fmt(p.bc)}-${MATERIALS[p.mat].code}-${FACES[p.face].code}`;
  if (p.face !== 'ff' && d.rfH !== 2) code += `-RF${fmt(d.rfH)}`;
  if (p.type !== 'bl' && d.hub.L !== d.hub.auto) code += `-HL${fmt(d.hub.L)}`;
  if (d.density !== MATERIALS[p.mat].density) code += `-D${fmt(d.density, 0)}`;
  return code;
}

// What the buyer changed from our defaults, in words, for the quote line.
export function edits(p, a = DEFAULT_ASSUME) {
  const d = derive(p, a), out = [];
  if (p.face !== 'ff' && d.rfH !== 2) out.push(`raised face ${fmt(d.rfH)} mm`);
  if (p.type !== 'bl' && d.hub.L !== d.hub.auto) out.push(`hub length ${fmt(d.hub.L)} mm`);
  if (d.density !== MATERIALS[p.mat].density) out.push(`density ${fmt(d.density, 0)} kg/m\u00B3`);
  return out;
}

export function describe(p) {
  const bore = p.type === 'bl' ? 'no bore' : `bore \u00D8${fmt(p.bore)}`;
  const weld = p.type === 'wn' ? `, weld end \u00D8${fmt(p.pipe)}` : '';
  return `${TYPES[p.type]} flange, OD \u00D8${fmt(p.od)}, ${bore}${weld}, ring ${fmt(p.t)} thick, ${p.n} x \u00D8${fmt(p.hole)} on \u00D8${fmt(p.bc)} PCD`;
}
