// Prints the generated parts of the page (contour sheet, route, profiles,
// day tables, trek list) into index.html from scripts/page.tpl, so every
// word and every figure is in the HTML before any script runs.
// Run: node sites/hundred-ridges/scripts/build-page.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGrid, findPeaks, ROUTE, ROUTE_KM, ROUTE_DRAWN_KM, CAMPS, dayStats } from '../src/terrain.js';
import { NEW_TO_HEIGHT } from '../src/match.js';
import { TREKS, MONTHS, fmtDate, walkKm, heightNotes, highCamp } from '../src/treks.js';
import { listRuns } from '../src/match.js';

const here = dirname(fileURLToPath(import.meta.url));
const num = (n) => Math.round(n).toLocaleString('en-IN');
const kmf = (n) => (Number.isInteger(n) ? num(n) : n.toFixed(1)); // a total is printed as the day rows add up, never rounded away from them
const r1 = (n) => Math.round(n * 10) / 10;

/* ---------- contours (marching squares, chained and simplified) ---------- */
const N = 121;
const grid = buildGrid(N);
const S = 1000 / (N - 1);
const X = (i) => i * S;
const Y = (j) => 1000 - j * S;

function contour(level) {
  const segs = [];
  const interp = (a, b) => (level - a) / (b - a);
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const a = grid[j * N + i], b = grid[j * N + i + 1], c = grid[(j + 1) * N + i + 1], d = grid[(j + 1) * N + i];
    let idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
    if (idx === 0 || idx === 15) continue;
    // edge points: 0 bottom(a-b) 1 right(b-c) 2 top(d-c) 3 left(a-d)
    const P = [
      () => ({ x: X(i + interp(a, b)), y: Y(j), k: `h${i},${j}` }),
      () => ({ x: X(i + 1), y: Y(j + interp(b, c)), k: `v${i + 1},${j}` }),
      () => ({ x: X(i + interp(d, c)), y: Y(j + 1), k: `h${i},${j + 1}` }),
      () => ({ x: X(i), y: Y(j + interp(a, d)), k: `v${i},${j}` }),
    ];
    const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 3], [1, 2]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] };
    for (const [p, q] of T[idx]) segs.push([P[p](), P[q]()]);
  }
  // chain
  const ends = new Map();
  segs.forEach((s, n) => { for (const e of s) { if (!ends.has(e.k)) ends.set(e.k, []); ends.get(e.k).push(n); } });
  const used = new Uint8Array(segs.length);
  const lines = [];
  for (let n = 0; n < segs.length; n++) {
    if (used[n]) continue;
    used[n] = 1;
    const line = [segs[n][0], segs[n][1]];
    for (const dir of [1, 0]) {
      for (;;) {
        const tip = dir ? line[line.length - 1] : line[0];
        const next = (ends.get(tip.k) || []).find((m) => !used[m]);
        if (next === undefined) break;
        used[next] = 1;
        const s = segs[next];
        const other = s[0].k === tip.k ? s[1] : s[0];
        if (dir) line.push(other); else line.unshift(other);
      }
    }
    lines.push(line);
  }
  return lines;
}
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    const ax = pts[a].x, ay = pts[a].y, dx = pts[b].x - ax, dy = pts[b].y - ay, len = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i].x - ax) * dy - (pts[i].y - ay) * dx) / len;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function pathOf(lines, tol, minLen) {
  let d = '';
  for (const raw of lines) {
    if (raw.length < minLen) continue;
    const l = simplify(raw, tol);
    let px = Math.round(l[0].x), py = Math.round(l[0].y);
    d += `M${px} ${py}`;
    for (let i = 1; i < l.length; i++) {
      const x = Math.round(l[i].x), y = Math.round(l[i].y);
      if (x === px && y === py) continue;
      d += `l${x - px} ${y - py}`;
      px = x; py = y;
    }
  }
  return d.replace(/ -/g, '-');
}
let minor = '', index = '';
for (let lv = 2700; lv <= 5300; lv += 100) {
  const lines = contour(lv);
  if (lv % 500 === 0) index += pathOf(lines, 1.1, 4); else if (lv % 200 === 0) minor += pathOf(lines, 1.4, 6);
}

/* ---------- map furniture ---------- */
const mx = (u) => r1(u * 1000), my = (v) => r1((1 - v) * 1000);
const routeD = 'M' + ROUTE.filter((_, i) => i % 2 === 0).map((p) => `${mx(p.u)} ${my(p.v)}`).join('L');
const labelSide = { Jobra: [16, 6, 'start'], Chika: [-16, 2, 'end'], 'Balu ka Ghera': [18, 22, 'start'], 'Hampta Pass': [-18, -6, 'end'], 'Shea Goru': [14, 30, 'start'], Chhatru: [-4, -22, 'end'] };
const campsSvg = CAMPS.map((c) => {
  const [dx, dy, anchor] = labelSide[c.name];
  const x = mx(c.u), y = my(c.v);
  const mark = c.name === 'Hampta Pass'
    ? `<path class="map__pass" d="M${x - 9} ${y - 9}l18 18M${x + 9} ${y - 9}l-18 18"/>`
    : `<rect class="map__camp" x="${x - 6}" y="${y - 6}" width="12" height="12"/>`;
  return `${mark}<text class="map__name" x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${c.name}<tspan class="map__alt" x="${x + dx}" dy="19">${num(c.e)}</tspan></text>`;
}).join('\n        ');
const peaks = findPeaks(5);
const peaksSvg = peaks.map((p) => `<path class="map__peak" d="M${mx(p.u) - 6} ${my(p.v) + 5}l6-11 6 11z"/><text class="map__spot" x="${mx(p.u) + 11}" y="${my(p.v) + 6}">${num(p.e)}</text>`).join('\n        ');
let gridLines = '';
for (let k = 1; k < 12; k++) gridLines += `M${r1(k * 1000 / 12)} 0V1000M0 ${r1(k * 1000 / 12)}H1000`;

/* ---------- flagship profile ---------- */
const PW = 1000, PH = 200, E0 = 2700, E1 = 4450;
const py = (e) => r1(PH - ((e - E0) / (E1 - E0)) * PH);
const profLine = 'M' + ROUTE.map((p) => `${r1((p.d / ROUTE_KM) * PW)} ${py(p.e)}`).join('L');
const profArea = `${profLine}L${PW} ${PH}L0 ${PH}Z`;
const hs = dayStats();
const profCamps = CAMPS.map((c, i) => `<li class="scrub__camp${i === 0 ? ' is-first' : i === CAMPS.length - 1 ? ' is-last' : ''}${c.name === 'Hampta Pass' ? ' is-pass' : ''}${i > 0 && c.f - CAMPS[i - 1].f < 0.14 ? ' is-tight' : ''}" style="--x:${r1(c.f * 100)}%;--y:${r1(100 - ((c.e - E0) / (E1 - E0)) * 100)}%"><span class="scrub__name">${c.name}</span> <span class="scrub__alt">${num(c.e)} m</span></li>`).join('\n          ');
const dayTicks = hs.map((d, i) => `<span class="scrub__day${d.f1 - d.f0 < 0.14 ? ' is-narrow' : ''}" style="--a:${r1(d.f0 * 100)}%;--b:${r1(d.f1 * 100)}%"><span class="scrub__day-w">Day </span>${i + 1}</span>`).join('');

/* ---------- flagship day log ---------- */
const hampta = TREKS.find((t) => t.id === 'hampta');
const dayRows = hampta.days.map((d, i) => `<li class="day" data-day="${i + 1}">
            <span class="day__no">Day ${i + 1}</span>
            <h3 class="day__title">${d.to}</h3>
            <dl class="day__stats">
              <div><dt>Distance</dt><dd>${d.km ? d.km + ' km' : 'By road'}</dd></div>
              <div><dt>Height gained</dt><dd>${d.up ? '+' + num(d.up) + ' m' : d.km ? 'Downhill' : 'None'}</dd></div>
              <div><dt>${d.km ? 'Camp at' : 'Sleep at'}</dt><dd>${num(d.camp)} m</dd></div>
            </dl>
            <p class="day__note">${d.note}</p>
          </li>`).join('\n          ');

/* ---------- trek list ---------- */
function miniProfile(t) {
  const W = 480, H = 150, padL = 6, padR = 6, top = 26, bot = 26;
  const pts = [{ km: 0, e: t.start }];
  let km = 0, prev = t.start;
  // A day with no walking (the drive out) is drawn as a short dashed stub and adds nothing to the distance.
  const walked = walkKm(t), stub = walked * 0.07;
  for (const d of t.days) {
    const len = d.km || stub;
    const high = prev + d.up;
    if (high > d.camp + 40 && high > prev + 40) pts.push({ km: km + len * 0.55, e: high, top: true });
    km += len;
    pts.push({ km, e: d.camp, camp: !!d.km, road: !d.km });
    prev = d.camp;
  }
  const lo = Math.min(...pts.map((p) => p.e)) - 150, hi = t.maxAlt + 100;
  const x = (k) => r1(padL + (k / km) * (W - padL - padR));
  const y = (e) => r1(top + (1 - (e - lo) / (hi - lo)) * (H - top - bot));
  const all = 'M' + pts.map((p) => `${x(p.km)} ${y(p.e)}`).join('L');
  const foot = pts.filter((p) => !p.road);
  const line = 'M' + foot.map((p) => `${x(p.km)} ${y(p.e)}`).join('L');
  const roadPt = pts.find((p) => p.road), lastFoot = foot[foot.length - 1];
  const road = roadPt ? `<path class="mini__road" d="M${x(lastFoot.km)} ${y(lastFoot.e)}L${x(roadPt.km)} ${y(roadPt.e)}"/>` : '';
  const peak = pts.reduce((a, b) => (b.e > a.e ? b : a));
  const camps = pts.filter((p) => p.camp).map((p) => `<rect x="${x(p.km) - 3}" y="${y(p.e) - 3}" width="6" height="6"/>`).join('');
  let tx = x(peak.km), anchor = 'middle';
  if (tx < 60) { anchor = 'start'; } else if (tx > W - 60) { anchor = 'end'; }
  return `<svg class="mini" viewBox="0 0 ${W} ${H}" role="img" aria-label="Elevation profile of ${t.name}: starts at ${num(t.start)} metres, highest point ${num(t.maxAlt)} metres.">
                <path class="mini__base" d="M0 ${H - bot + 8}H${W}"/>
                <path class="mini__area" d="${all}L${x(km)} ${H - bot + 8}L${x(0)} ${H - bot + 8}Z"/>
                <path class="mini__line" d="${line}"/>${road}
                <g class="mini__camps">${camps}</g>
                <text class="mini__top" x="${tx}" y="${y(peak.e) - 9}" text-anchor="${anchor}">${num(peak.e)} m</text>
                <text class="mini__end" x="${padL}" y="${H - 4}">${num(t.start)} m, ${t.days[0].to.split(' to ')[0]}</text>
                <text class="mini__end" x="${W - padR}" y="${H - 4}" text-anchor="end">about ${kmf(walked)} km on foot${roadPt ? ', then by road' : ''}</text>
              </svg>`;
}
// Every stated total is the sum of the day rows. The build stops if one is not.
for (const t of TREKS) {
  const sum = t.days.reduce((s, d) => s + d.km, 0);
  if (sum !== walkKm(t)) throw new Error(`${t.id}: stated ${walkKm(t)} km, day rows add to ${sum}`);
  let prev = t.start, top = t.start;
  for (const d of t.days) { top = Math.max(top, prev + d.up, d.camp); prev = d.camp; }
  if (top !== t.maxAlt) throw new Error(`${t.id}: highest point stated ${t.maxAlt} m, day rows reach ${top} m`);
}
if (ROUTE_KM !== walkKm(TREKS.find((t) => t.id === 'hampta'))) throw new Error('Hampta: the scrubber ends at ' + ROUTE_KM + ' km but the day rows add up to ' + walkKm(TREKS.find((t) => t.id === 'hampta')));
if (Math.abs(ROUTE_DRAWN_KM - ROUTE_KM) > 0.75) throw new Error('Hampta: drawn route and day table disagree on distance');
hs.forEach((d, i) => { if (Math.abs(d.drawn - d.km) > 1.25) throw new Error(`Hampta day ${i + 1}: drawn ${d.drawn.toFixed(1)} km, stated ${d.km} km`); });
// Sleeping height: recount both figures for every trek straight from the day table, with code that
// shares nothing with src/treks.js, and compare with the sentences the page will print.
const RISES = {};
for (const t of TREKS) {
  const camps = t.days.map((d) => d.camp);
  let any = 0, anyNight = 0, high = 0, highNight = 0;
  for (let i = 1; i < camps.length; i++) {
    const g = camps[i] - camps[i - 1];
    if (g > any) { any = g; anyNight = i + 1; }
    if (camps[i] > 3000 && g > high) { high = g; highNight = i + 1; }
  }
  const firstUp = camps[0] - t.meetAlt;
  const notes = heightNotes(t);
  const said = notes[0];
  RISES[t.id] = { any, anyNight, high, highNight, firstUp };
  const m1 = /Largest rise between two nights: ([\d,]+) m, on night (\d+)/.exec(said);
  if (!m1 || Number(m1[1].replace(/,/g, '')) !== any || Number(m1[2]) !== anyNight) throw new Error(`${t.name}: largest rise between two nights is ${any} m on night ${anyNight}; the page says "${said}"`);
  const m2 = /Largest rise to a camp above 3,000 m: ([\d,]+) m, on night (\d+)/.exec(said);
  if (high !== any || highNight !== anyNight) { if (!m2 || Number(m2[1].replace(/,/g, '')) !== high || Number(m2[2]) !== highNight) throw new Error(`${t.name}: largest rise above 3,000 m is ${high} m on night ${highNight}; the page says "${said}"`); }
  else if (m2) throw new Error(`${t.name}: a second figure is printed that the rows do not need`);
  const m3 = /The first night, at [\d,]+ m, is ([\d,]+) m above/.exec(said);
  if (firstUp > 0 && (!m3 || Number(m3[1].replace(/,/g, '')) !== firstUp)) throw new Error(`${t.name}: first night is ${firstUp} m above the meeting town; the page says "${said}"`);
  if ((high > 500) !== /more than the 500 m a night/.test(said)) throw new Error(`${t.name}: the over-the-guide sentence disagrees with ${high} m`);
  for (let i = 1; i < camps.length; i++) {
    const g = camps[i] - camps[i - 1], named = notes.find((n) => n.startsWith(`Night ${i + 1}, at`));
    if (camps[i] > 3000 && g > 500) { if (!named || !named.includes(`is ${num(g)} m higher`)) throw new Error(`${t.name}: night ${i + 1} rises ${g} m and is not named with that figure`); }
    else if (named) throw new Error(`${t.name}: night ${i + 1} is flagged and the rows do not show it`);
  }
}
const overRoutes = Object.values(RISES).filter((r) => r.high > 500).length;

/* ---------- six profiles on one height scale ---------- */
const C_LO = 1500, C_HI = 5000;
const cy = (e) => r1(100 - ((e - C_LO) / (C_HI - C_LO)) * 100);
const SHORT = { dayara: 'Dayara', kuari: 'Kuari', bhrigu: 'Bhrigu', hampta: 'Hampta', rupin: 'Rupin', pinbhaba: 'Pin Bhaba' };
const cmpCols = [...TREKS].sort((a, b) => a.maxAlt - b.maxAlt).map((t) => {
  const pts = [[0, t.start]];
  let km = 0, prev = t.start;
  const walked = walkKm(t);
  for (const d of t.days) {
    if (!d.km) continue;
    const high = prev + d.up;
    if (high > d.camp + 40 && high > prev + 40) pts.push([km + d.km * 0.55, high]);
    km += d.km; pts.push([km, d.camp]); prev = d.camp;
  }
  const line = 'M' + pts.map(([k, e]) => `${r1((k / walked) * 100)} ${cy(e)}`).join('L');
  return `<li class="cmp__col" data-cmp="${t.id}">
              <div class="cmp__plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="cmp__area" d="${line}L100 100L0 100Z"/><path class="cmp__line" d="${line}" vector-effect="non-scaling-stroke"/></svg><span class="cmp__camp" style="--at:${r1(100 - cy(highCamp(t)))}%" title="Highest camp, ${num(highCamp(t))} m"></span></div>
              <p class="cmp__name">${SHORT[t.id]}</p>
              <p class="cmp__top">${num(t.maxAlt)} m</p>
              <p class="cmp__state" data-cmp-state></p>
            </li>`;
}).join('\n            ');
const NUMW = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const overCount = NUMW[overRoutes];
if (overRoutes !== TREKS.filter((t) => heightNotes(t).some((n) => /^Night/.test(n))).length) throw new Error('count of routes over the guide disagrees');

const trekItems = TREKS.map((t) => {
  const hn = heightNotes(t);
  const heightList = hn.map((n) => `<li>${n}</li>`).join('');
  const rows = t.days.map((d, i) => `<tr><th scope="row">${i + 1}</th><td><strong>${d.to}</strong><span>${d.note}</span></td><td>${d.km || 'road'}</td><td>${d.up ? '+' + num(d.up) : '0'}</td><td>${num(d.camp)}</td></tr>`).join('\n                  ');
  const deps = t.departures.map(([d, left]) => `<li><span class="dep__date"><span class="dep__long">${fmtDate(d)}</span><span class="dep__short" aria-hidden="true">${fmtDate(d).replace(/^(\d+ \w{3})\w* (\d{4})$/, '$1')}</span></span><span class="dep__left">${left} of 10 places left</span><a class="dep__go" href="#request" data-request="${t.id}" data-dep="${d}">Request<span class="vh"> a place on ${t.name}, ${fmtDate(d)}</span></a></li>`).join('\n                  ');
  return `<li class="trek" data-trek="${t.id}">
          <span class="trek__rank" aria-hidden="true"></span>
          <div class="trek__body">
            <div class="trek__head">
              <h3 class="trek__name">${t.name}</h3>
              <p class="trek__where">${t.region}</p>
            </div>
            <p class="trek__line">${t.line}</p>
            <dl class="trek__facts">
              <div><dt>On the trek</dt><dd>${t.days.length} days</dd></div>
              <div><dt>Highest point</dt><dd>about ${num(t.maxAlt)} m</dd></div>
              <div><dt>Grade</dt><dd>${t.gradeName}</dd></div>
              <div><dt>On foot</dt><dd>about ${kmf(walkKm(t))} km</dd></div>
              <div><dt>Runs</dt><dd>${listRuns(t.season)}</dd></div>
              <div><dt>Per person</dt><dd>from \u20b9${num(t.price)}, indicative</dd></div>
            </dl>
            <div class="trek__verdict" hidden></div>
            <details class="trek__detail">
              <summary>Profile, day table and departures</summary>
              <div class="detail">
                <p class="detail__meta">Grade: ${t.gradeName}. Meet at ${t.meet} (${num(t.meetAlt)} m). About ${kmf(walkKm(t))} km on foot over ${t.days.filter((d) => d.km).length} walking days. From \u20b9${num(t.price)} per person, an indicative price that is confirmed with your departure.</p>
                <div class="detail__height">
                  <h4 class="detail__h">Height on this route</h4>
                  <ul data-height>${heightList}</ul>
                  <p class="detail__small">Read from the day table below. Approximate, illustrative figures, not for navigation, and not medical advice.</p>
                </div>
              ${miniProfile(t)}
                <table class="daytable">
                  <caption>${t.name}, day by day <span>Distances and heights are approximate</span></caption>
                  <thead><tr><th scope="col">Day</th><th scope="col">Route</th><th scope="col">km</th><th scope="col">Gain, m</th><th scope="col">Camp, m</th></tr></thead>
                  <tbody>
                  ${rows}
                  </tbody>
                </table>
                <h4 class="detail__h">Departures, 2027</h4>
                <ul class="deps">
                  ${deps}
                </ul>
              </div>
            </details>
            <p class="trek__actions"><a class="btn btn--ghost" href="#request" data-request="${t.id}">Request a place</a></p>
          </div>
        </li>`;
}).join('\n        ');

const options = TREKS.map((t) => `<optgroup label="${t.name}">
                ${t.departures.map(([d, left]) => `<option value="${t.id}|${d}" data-left="${left}">${t.name}, ${fmtDate(d)} (${left} left)</option>`).join('\n                ')}
              </optgroup>`).join('\n              ');

const monthCells = MONTHS.map((m, i) => `<label class="seg__cell"><input type="radio" name="month" value="${i + 1}"${i === 5 ? ' checked' : ''}><span>${m}</span></label>`).join('');

const fill = {
  contoursMinor: minor, contoursIndex: index, gridLines, routeD, campsSvg, peaksSvg,
  profLine, profArea, profCamps, dayTicks, dayRows, trekItems, options, monthCells, cmpCols, overCount,
  routeKm: kmf(walkKm(TREKS.find((t) => t.id === 'hampta'))),
  newToHeight: num(NEW_TO_HEIGHT) + ' m',
  gentlest: [...TREKS].sort((x, y) => x.grade - y.grade || x.maxAlt - y.maxAlt)[0].name,
};
let html = readFileSync(join(here, 'page.tpl'), 'utf8');
html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in fill)) throw new Error('missing ' + k); return String(fill[k]); });
if (/\u2014/.test(html)) throw new Error('em-dash in page');
if (/no night (on this route )?is more than/i.test(html)) throw new Error('a blanket sleeping-height sentence is back in the page');
writeFileSync(join(here, '..', 'index.html'), html);
console.log('largest rises, recounted from the rows:', TREKS.map((t) => `${t.id} ${RISES[t.id].any} (night ${RISES[t.id].anyNight})` + (RISES[t.id].high !== RISES[t.id].any ? `, above 3,000 m ${RISES[t.id].high} (night ${RISES[t.id].highNight})` : '')).join('; '));
console.log('index.html', (html.length / 1024).toFixed(1) + ' KB', 'minor', (minor.length / 1024).toFixed(1), 'index', (index.length / 1024).toFixed(1), 'peaks', peaks.length);
