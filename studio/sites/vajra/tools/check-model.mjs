// Engineering tests for the flange model. Run: node tools/check-model.mjs
// 1. bolting rules  2. part codes are unique  3. stages conserve material
import { PRESETS, validate, partCode, stages, weigh, derive, leadTime, boltFor, volume } from '../src/flange.js';

let fail = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fail++; console.log('FAIL', msg); } };
const errs = (p, a) => validate(p, a).filter((m) => m.level === 'error');
const base = PRESETS.wn220;

// --- presets are clean (no errors, no bolting warnings)
for (const [k, p] of Object.entries(PRESETS)) {
  const v = validate(p);
  ok(!v.some((m) => m.level === 'error'), `preset ${k} has an error: ${v.map((m) => m.msg).join(' | ')}`);
  ok(!v.some((m) => /Tight bolting|overhang|socket/.test(m.msg)), `preset ${k} has a bolting warning`);
}

// --- 1. bolting rules
ok(boltFor(18).name === 'M16' && Math.abs(boltFor(18).corner - 27.713) < 0.01, 'bolt table: 18 mm hole is M16, 27.7 across corners');
ok(boltFor(26).name === 'M24' && boltFor(22).name === 'M20' && boltFor(33).name === 'M30', 'bolt table M20, M24, M30');
// the critic's case: weld neck 220, bore 142, 8 x 18 on 180
ok(errs({ ...base, bore: 142, pipe: 152 }).some((m) => /No room for the nuts/.test(m.msg)), 'WN 220 bore 142 weld end 152 must fail on nut room');
ok(errs({ ...base, bore: 136, pipe: 148 }).length === 0, 'WN 220 weld end 148 is inside the nut seat (148.3) and passes');
ok(errs({ ...PRESETS.wn530, bore: 405, pipe: 432 }).some((m) => /No room for the nuts/.test(m.msg)), 'WN 530 bore 405 must fail on nut room');
ok(errs({ ...base, type: 'so', bore: 146 }).some((m) => /hub wall|gasket face/.test(m.msg)), 'slip-on bore 146 on PCD 180 must fail');
ok(errs({ ...base, type: 'so', bore: 140 }).some((m) => /hub wall/.test(m.msg)), 'slip-on bore 140 on PCD 180 must fail on hub wall');
ok(errs({ ...base, pipe: 104 }).some((m) => /weld end must be larger/i.test(m.msg)), 'weld end smaller than bore plus wall fails');
ok(errs({ ...base, bc: 205 }).some((m) => /break through the rim/.test(m.msg)), 'holes through the rim fail');
ok(errs({ ...base, n: 36 }).some((m) => /overlap/.test(m.msg)), '36 x 18 on 180 overlap');
ok(errs({ ...base, n: 20 }).some((m) => /foul each other/.test(m.msg)), '20 x 18 on 180: nuts foul');
ok(errs({ ...base, bc: 40, hole: 60 }).some((m) => /Increase the bolt circle first/.test(m.msg)), 'tiny bolt circle says increase it first');
ok(validate({ ...base, bc: 196 }).some((m) => m.level === 'warn' && /overhang/.test(m.msg)), 'nut overhanging the rim warns');
// the verifier's case: the nut stays inside the rim, so the message must not call it an overhang
{
  const m = validate({ ...base, type: 'bl', od: 60, bore: 10, t: 8, bc: 44, n: 4, hole: 10 }).find((x) => /rim/.test(x.msg) && /nut/.test(x.msg));
  ok(m && /clears the rim by only 0\.5 mm/.test(m.msg) && !/overhang/.test(m.msg), 'blind 60x8, 4 x 10 on 44: nut clears the rim by only 0.5 mm, no negative overhang');
}
// no message anywhere prints a negative length
{
  const NEG = /(?:^|[\s(\u00d8])-\d/;
  let seenMsgs = 0, clears = 0, hangs = 0;
  for (const type of ['wn', 'so', 'bl']) for (const od of [60, 75, 90, 120, 165, 220, 340, 530, 900, 1200]) for (const bcF of [0.3, 0.5, 0.62, 0.7, 0.74, 0.8, 0.85, 0.9, 0.95, 1.02]) for (const boreF of [0.1, 0.3, 0.5, 0.7, 0.95]) for (const hole of [10, 14, 18, 26, 39, 60]) for (const nn of [4, 8, 20, 40]) for (const t of [8, 22, 120]) {
    const p = { ...base, type, od, bore: Math.max(type === 'bl' ? 10 : 10, Math.round(od * boreF)), pipe: Math.round(od * boreF) + 12, t, bc: Math.round(od * bcF), n: nn, hole };
    for (const m of validate(p)) {
      seenMsgs++;
      if (/clears the rim by only/.test(m.msg)) clears++;
      if (/overhang the rim by/.test(m.msg)) hangs++;
      if (NEG.test(m.msg)) { ok(false, `negative length in a message: ${JSON.stringify(p)} -> ${m.msg}`); }
    }
  }
  ok(seenMsgs > 10000 && clears > 0 && hangs > 0, `message grid ran (${seenMsgs} messages, ${clears} clear, ${hangs} overhang)`);
  n++; // the grid itself counts as one check when no negative was found
}
// every accepted part has nut room at the hub and between holes
let acc = 0;
for (const type of ['wn', 'so', 'bl']) for (const od of [120, 220, 340, 530, 900]) for (const bcF of [0.7, 0.8, 0.88]) for (const boreF of [0.3, 0.45, 0.6, 0.7]) for (const hole of [14, 18, 26, 33]) for (const nn of [4, 8, 16, 28]) {
  const bore = Math.round(od * boreF);
  const p = { type, od, bore, pipe: Math.round(bore * 1.08 + 6), t: 24, bc: Math.round(od * bcF), n: nn, hole, mat: 'cs', face: 'rfs', qty: 10 };
  if (errs(p).length) continue;
  acc++;
  const d = derive(p), b = d.bolt;
  if (type !== 'bl') ok((p.bc - d.hub.baseD) / 2 >= b.corner / 2 + 2 - 1e-9, `nut room at hub: ${partCode(p)}`);
  if (type === 'wn') ok(d.hub.baseD >= d.hub.topD && d.hub.topD >= p.bore + 6, `hub shape: ${partCode(p)}`);
  if (type === 'so') ok(d.hub.wall >= 6, `slip-on wall: ${partCode(p)}`);
  ok(p.bc * Math.sin(Math.PI / p.n) >= b.corner + 1, `nut pitch: ${partCode(p)}`);
  ok((p.od - p.bc - p.hole) / 2 >= 3, `edge distance: ${partCode(p)}`);
  ok(d.rfD - (type === 'bl' ? 0 : p.bore) >= 12, `gasket face: ${partCode(p)}`);
  // --- 3. conservation on every accepted part
  const st = stages(p), L = st.list, r = st.removed;
  ok(L[0].kg >= L[1].kg && L[1].kg >= L[2].kg && L[2].kg >= L[3].kg, `mass must never rise: ${partCode(p)} ${L.map((x) => x.kg)}`);
  const sum = Math.round((L[3].kg + r.slug + r.scale + r.swarf + r.drill) * 100);
  ok(sum === Math.round(L[0].kg * 100), `billet = finished + removed: ${partCode(p)}`);
  ok(Math.round((L[1].kg + r.slug + r.scale) * 100) === Math.round(L[0].kg * 100) && Math.round((L[2].kg + r.swarf) * 100) === Math.round(L[1].kg * 100) && Math.round((L[3].kg + r.drill) * 100) === Math.round(L[2].kg * 100), `each stage = next + removed: ${partCode(p)}`);
  const B = L[1].solid, M = L[2].solid;
  ok(B.R > M.R && B.T > M.T + M.rfH && B.b <= M.b && B.hubBase >= M.hubBase && B.hubTop >= M.hubTop && B.hubL >= M.hubL, `forging contains the machined part: ${partCode(p)}`);
  ok(volume(B).net > volume(M).net && volume(M).net >= volume(L[3].solid).net, `volumes fall: ${partCode(p)}`);
  ok(Math.abs(L[3].kg - weigh(p).kg) <= 0.005 + 1e-9, `finished stage equals the quoted weight: ${partCode(p)}`);
}
ok(acc > 150, `grid accepted only ${acc} parts`);
// the default part: stage 3 must include the raised face
{ const st = stages(base); ok(st.list[2].kg > st.list[3].kg && st.list[2].solid.rfH === 2, 'machined stage carries the raised face'); ok(st.removed.slug > 0.2, 'slug is counted'); }

// --- 2. part codes identify the part
const seen = new Map();
const key = (p, a) => JSON.stringify([p.type, p.od, p.type === 'bl' ? 0 : p.bore, p.type === 'wn' ? p.pipe : 0, p.t, p.bc, p.n, p.hole, p.mat, p.face, a.rfH, a.hubL, a.density]);
let codes = 0;
const tryCode = (p, a) => {
  const d = derive(p, a);
  // canonical form: an assumption equal to our default is the default
  const canon = { rfH: p.face === 'ff' ? 2 : d.rfH, hubL: p.type === 'bl' || d.hub.L === d.hub.auto ? null : d.hub.L, density: d.density };
  const c = partCode(p, a), k = key(p, canon);
  codes++;
  if (seen.has(c)) ok(seen.get(c) === k, `two parts share ${c}`); else seen.set(c, k);
};
for (const type of ['wn', 'so', 'bl']) for (const od of [220, 225]) for (const bore of [100, 102]) for (const pipe of [114.3, 115]) for (const t of [22, 24]) for (const bc of [175, 180])
  for (const nn of [8, 12]) for (const hole of [18, 22]) for (const mat of ['cs', 's316', 'alloy']) for (const face of ['rfs', 'rfm', 'ff'])
    for (const a of [{ rfH: 2, hubL: null, density: null }, { rfH: 3, hubL: null, density: null }, { rfH: 2, hubL: 35, density: null }, { rfH: 2, hubL: 40, density: null }, { rfH: 2, hubL: null, density: 7900 }, { rfH: 2, hubL: null, density: 7850 }])
      tryCode({ type, od, bore, pipe, t, bc, n: nn, hole, mat, face, qty: 5 }, a);
ok(partCode({ ...base, bc: 175 }) !== partCode(base), 'bolt circle 175 and 180 must differ');
ok(partCode(base) === 'VFF-WN-220x102x22-W114.3-8H18-PCD180-CS-RFS', `default code is ${partCode(base)}`);

// --- lead time cap
{ const p = { ...PRESETS.so340, od: 1200, bore: 800, bc: 1100, hole: 33, n: 28, qty: 5000 }; const lt = leadTime(p, weigh(p).kg); ok(lt.plan === true, 'a 5,000 piece line of large slip-ons is "ask us", not a number'); }
ok(leadTime(base, weigh(base).kg).plan === false && leadTime(base, weigh(base).kg).total === 4, 'default part: 4 weeks');

console.log(`${n - fail} of ${n} checks passed (${acc} accepted grid parts, ${codes} codes, ${seen.size} distinct)`);
process.exit(fail ? 1 : 0);
