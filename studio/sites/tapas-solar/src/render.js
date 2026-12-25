// SVG renderers and the result strings. Pure string output so the same code
// prerenders the default state into index.html and redraws live in the page.
import { MONTHS, sunPosition, panelOutput, dailyYield, sunriseSunset, compass, clock, DAY_START, DAY_END } from './solar.js';
import { inr, rupees, rupeesShort, rupeesAxis, trim } from './format.js';
import { BUILDING, MIN_KW } from './calc.js';

const f = (n) => Number(n.toFixed(1));

/* ---------- Roof plan (hero) ---------- */
export const PLAN_COLS = 14;
export const PLAN_ROWS = 6;
export function roofPlan(share) {
  const total = PLAN_COLS * PLAN_ROWS;
  const filled = Math.max(0, Math.min(total, Math.round(share * total)));
  const x0 = 66, y0 = 96, cw = 30, ch = 30, gap = 4;
  let cells = '';
  let i = 0;
  for (let r = PLAN_ROWS - 1; r >= 0; r -= 1) {
    for (let c = 0; c < PLAN_COLS; c += 1) {
      const x = x0 + c * (cw + gap);
      const y = y0 + r * (ch + gap + 2);
      const on = i < filled;
      cells += `<rect class="${on ? 'pl-on' : 'pl-off'}" x="${x}" y="${y}" width="${cw}" height="${ch}"/>`;
      if (on) cells += `<path class="pl-cell" d="M${x + cw / 2} ${y}v${ch}M${x} ${y + ch / 2}h${cw}"/>`;
      i += 1;
    }
  }
  return `
<rect class="pl-roof" x="18" y="18" width="564" height="324"/>
<rect class="pl-parapet" x="26" y="26" width="548" height="308"/>
<g class="pl-fixed">
  <rect x="40" y="38" width="84" height="46"/>
  <path d="M40 38l84 46M124 38l-84 46"/>
  <rect x="392" y="38" width="120" height="46"/>
  <circle cx="424" cy="61" r="17"/><circle cx="424" cy="61" r="6"/>
  <circle cx="478" cy="61" r="17"/><circle cx="478" cy="61" r="6"/>
</g>
<text class="pl-txt" x="132" y="56">Stair head</text>
<text class="pl-txt" x="520" y="56">Tanks</text>
${cells}
<g class="pl-dim">
  <path d="M66 326h472M66 320v12M538 320v12"/>
  <path d="M556 96v212M550 96h12M550 308h12"/>
</g>
<g class="pl-north"><path d="M300 40v32M300 40l-6 10M300 40l6 10"/><text class="pl-txt" x="310" y="52">N</text></g>`;
}

/* ---------- Sun-arc diagram (fallback and no-JS visual) ---------- */
const SD = { w: 640, h: 430, l: 46, r: 16, t: 20, horizon: 300 };
const sdX = (hour) => SD.l + ((hour - DAY_START) / (DAY_END - DAY_START)) * (SD.w - SD.l - SD.r);
const sdY = (alt) => SD.horizon - (alt / 90) * (SD.horizon - SD.t);
function arcPath(day) {
  const { rise, set } = sunriseSunset(day);
  let d = '';
  for (let k = 0; k <= 48; k += 1) {
    const h = rise + ((set - rise) * k) / 48;
    const alt = Math.max(0, sunPosition(day, h).alt);
    d += `${k ? 'L' : 'M'}${f(sdX(h))} ${f(sdY(alt))}`;
  }
  return d;
}
export function sunDiagram(monthIndex, hour) {
  const m = MONTHS[monthIndex];
  const pos = sunPosition(m.day, hour);
  const up = pos.alt > 0;
  const sx = sdX(hour);
  const sy = sdY(Math.max(pos.alt, 0));
  let grid = '';
  for (const a of [30, 60, 90]) {
    grid += `<path class="sd-grid" d="M${SD.l} ${sdY(a)}H${SD.w - SD.r}"/><text class="sd-txt" x="${SD.l - 8}" y="${sdY(a) + 4}" text-anchor="end">${a}\u00B0</text>`;
  }
  for (const h of [6, 9, 12, 15, 18]) {
    grid += `<path class="sd-grid" d="M${f(sdX(h))} ${SD.t}V${SD.horizon + 6}"/><text class="sd-txt" x="${f(sdX(h))}" y="${SD.horizon + 22}" text-anchor="middle">${String(h).padStart(2, '0')}:00</text>`;
  }
  // Elevation strip: a parapet, a tank and the shadow the tank throws east or west.
  const gy = 400, tankX = 320, tankH = 34;
  let shadow = '';
  if (up) {
    const len = Math.min(260, tankH / Math.tan((Math.max(pos.alt, 4) * Math.PI) / 180));
    const dir = Math.sin((pos.az * Math.PI) / 180); // looking south: east is on the left, so a morning shadow falls right
    const ew = len * Math.abs(dir) + 6;
    const x1 = dir < 0 ? tankX - 16 - ew : tankX + 16;
    shadow = `<rect class="sd-shadow" x="${f(x1)}" y="${gy - 5}" width="${f(ew)}" height="5"/>`;
  }
  return `
<rect class="sd-frame" x="${SD.l}" y="${SD.t}" width="${SD.w - SD.l - SD.r}" height="${SD.horizon - SD.t}"/>
${grid}
<path class="sd-ref" d="${arcPath(MONTHS[5].day + 10)}"/>
<path class="sd-ref" d="${arcPath(MONTHS[11].day + 11)}"/>
<text class="sd-txt" x="${f(sdX(12))}" y="${f(sdY(90) + 16)}" text-anchor="middle">June</text>
<text class="sd-txt" x="${f(sdX(12))}" y="${f(sdY(48) + 16)}" text-anchor="middle">December</text>
<path class="sd-arc" d="${arcPath(m.day)}"/>
<path class="sd-horizon" d="M${SD.l} ${SD.horizon}H${SD.w - SD.r}"/>
${up ? `<path class="sd-drop" d="M${f(sx)} ${f(sy)}V${SD.horizon}"/><circle class="sd-sun" cx="${f(sx)}" cy="${f(sy)}" r="11"/>` : `<circle class="sd-sun sd-sun--down" cx="${f(sx)}" cy="${SD.horizon}" r="11"/>`}
<g class="sd-elev">
  <path d="M${SD.l} ${gy}H${SD.w - SD.r}"/>
  <rect x="${tankX - 16}" y="${gy - tankH}" width="32" height="${tankH}"/>
  <path d="M${SD.l + 40} ${gy}l56 -15M${SD.l + 110} ${gy}l56 -15M${SD.l + 180} ${gy}l56 -15M${SD.w - 230} ${gy}l56 -15M${SD.w - 160} ${gy}l56 -15M${SD.w - 90} ${gy}l56 -15" class="sd-panels"/>
</g>
${shadow}
<text class="sd-txt" x="${SD.l}" y="${gy + 20}">East</text>
<text class="sd-txt" x="${SD.w - SD.r}" y="${gy + 20}" text-anchor="end">West</text>
<text class="sd-txt" x="${tankX}" y="${gy + 20}" text-anchor="middle">Roof section looking south</text>`;
}

/* ---------- Generation curve ---------- */
const GC = { w: 480, h: 190, l: 44, r: 10, t: 12, b: 26, max: 0.85 };
const gcX = (h) => GC.l + ((h - DAY_START) / (DAY_END - DAY_START)) * (GC.w - GC.l - GC.r);
const gcY = (v) => GC.h - GC.b - (v / GC.max) * (GC.h - GC.t - GC.b);
function curve(monthIndex, close) {
  let d = '';
  for (let h = DAY_START; h <= DAY_END + 0.001; h += 0.25) {
    d += `${d ? 'L' : 'M'}${f(gcX(h))} ${f(gcY(panelOutput(monthIndex, h)))}`;
  }
  return close ? `${d}L${f(gcX(DAY_END))} ${gcY(0)}L${gcX(DAY_START)} ${gcY(0)}Z` : d;
}
export function genCurve(monthIndex, hour) {
  const v = panelOutput(monthIndex, hour);
  let grid = '';
  for (const p of [0, 0.4, 0.8]) {
    grid += `<path class="gc-grid" d="M${GC.l} ${f(gcY(p))}H${GC.w - GC.r}"/><text class="gc-txt" x="${GC.l - 6}" y="${f(gcY(p) + 4)}" text-anchor="end">${Math.round(p * 100)}%</text>`;
  }
  for (const h of [6, 9, 12, 15, 18]) {
    grid += `<text class="gc-txt" x="${f(gcX(h))}" y="${GC.h - 8}" text-anchor="middle">${String(h).padStart(2, '0')}</text><path class="gc-tick" d="M${f(gcX(h))} ${gcY(0)}v4"/>`;
  }
  return `${grid}
<path class="gc-ref" d="${curve(3, false)}"/>
<path class="gc-area" d="${curve(monthIndex, true)}"/>
<path class="gc-line" d="${curve(monthIndex, false)}"/>
<path class="gc-now" d="M${f(gcX(hour))} ${GC.t}V${gcY(0)}"/>
<rect class="gc-dot" x="${f(gcX(hour) - 4)}" y="${f(gcY(v) - 4)}" width="8" height="8"/>`;
}

/* ---------- Month bars ---------- */
export function monthBars(monthIndex) {
  const w = 480, h = 96, base = 70, bw = 28, gap = 12, max = 6;
  let out = `<path class="mb-base" d="M0 ${base}H${w}"/>`;
  for (let i = 0; i < 12; i += 1) {
    const y = dailyYield(i);
    const bh = (y / max) * (base - 14);
    const x = 2 + i * (bw + gap);
    const on = i === monthIndex;
    out += `<g data-month="${i}" class="mb-bar${on ? ' is-on' : ''}"><rect class="mb-hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${h}"/><rect class="mb-fill" x="${x}" y="${f(base - bh)}" width="${bw}" height="${f(bh)}"/><text class="mb-val" x="${x + bw / 2}" y="${f(base - bh - 5)}" text-anchor="middle">${y.toFixed(1)}</text><text class="mb-txt" x="${x + bw / 2}" y="${base + 17}" text-anchor="middle">${MONTHS[i].short}</text></g>`;
  }
  return out;
}

/* ---------- 25-year cumulative chart ---------- */
function niceStep(range) {
  const raw = range / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}
export function cumulativeChart(res) {
  const W = 720, H = 330, l = 92, r = 6, t = 28, b = 36;
  if (!res || res.status !== 'ok') {
    return `<path class="cc-zero" d="M${l} ${H / 2}H${W - r}"/><text class="cc-txt" x="${(W + l) / 2}" y="${H / 2 - 14}" text-anchor="middle">The chart appears once there is an estimate.</text>`;
  }
  const lo = Math.min(-res.cost, 0);
  const hi = Math.max(res.total25, res.cost * 0.2, 1);
  const step = niceStep(hi - lo);
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const y = (v) => t + ((max - v) / (max - min)) * (H - t - b);
  const slot = (W - l - r) / 26;
  let out = '';
  for (let v = min; v <= max + step / 2; v += step) {
    out += `<path class="cc-grid" d="M${l} ${f(y(v))}H${W - r}"/><text class="cc-txt" x="${l - 10}" y="${f(y(v) + 4)}" text-anchor="end">${Math.abs(v) < step / 2 ? '0' : rupeesAxis(v)}</text>`;
  }
  const bar = (i, v) => {
    const x = l + slot * i + slot * 0.18;
    const top = Math.min(y(v), y(0));
    const h = Math.max(Math.abs(y(v) - y(0)), 1);
    return `<rect class="${v < 0 ? 'cc-neg' : 'cc-pos'}" x="${f(x)}" y="${f(top)}" width="${f(slot * 0.64)}" height="${f(h)}"/>`;
  };
  out += bar(0, -res.cost);
  res.rows.forEach((row) => { out += bar(row.year, row.cumulative); });
  for (const yr of [0, 5, 10, 15, 20, 25]) {
    out += `<text class="cc-txt" x="${f(yr === 25 ? W - r : l + slot * yr + slot / 2)}" y="${H - 10}" text-anchor="${yr === 25 ? 'end' : 'middle'}">${yr === 0 ? 'Start' : `Yr ${yr}`}</text>`;
  }
  out += `<path class="cc-zero" d="M${l} ${f(y(0))}H${W - r}"/>`;
  if (res.payback !== null && res.payback > 0) {
    const px = l + slot * res.payback + slot / 2;
    const right = px > W - 190;
    out += `<path class="cc-pay" d="M${f(px)} ${t - 6}V${H - b}"/><text class="cc-paytxt" x="${f(px + (right ? -8 : 8))}" y="${t + 6}" text-anchor="${right ? 'end' : 'start'}">Paid back, year ${trim(res.payback, 1)}</text>`;
  }
  return out;
}

export function yearRows(res) {
  if (!res || res.status !== 'ok') return '';
  return res.rows.map((r) => `<tr><th scope="row">${r.year}</th><td>${inr(r.gen)}</td><td>${r.tariff.toFixed(2)}</td><td>${inr(r.saving)}</td><td>${inr(r.costs)}</td><td>${r.cumulative < 0 ? '-' : ''}${inr(Math.abs(r.cumulative))}</td></tr>`).join('');
}

/* ---------- Result strings ---------- */
const kw = (v) => (v >= 1000 ? inr(Math.round(v)) : v.toFixed(1));
const heroNote = (s) => `Illustrative defaults for a ${BUILDING[s.building].label.toLowerCase()}, after yearly upkeep. Every rate behind this figure can be edited and none is an official tariff. An estimate, not a quote.`;
export function outputs(s, res) {
  const o = {
    billBasis: s.mode === 'bill' ? `${rupees(s.bill)} monthly bill` : `${inr(s.units)} units a month`,
    area: inr(s.area || 0),
    building: BUILDING[s.building].label,
  };
  if (res.status !== 'ok') {
    return { ...o, saving1: '\u20B90', systemKw: '0', gen1: '0', payback: '0', cost: '\u20B90', gross: '\u20B90', subsidy: '\u20B90', total25: '\u20B90', coverage: '0%', roofUsed: '0%', yearBill: '\u20B90', remaining1: '\u20B90', fixedYear: '\u20B90', billShare: '0%', remainNote: '', billCut1: '\u20B90', upkeepYear: '\u20B90', inverter: '\u20B90', paybackNote: '', heroNote: heroNote(s), monthlyUnits: inr(res.monthlyUnits || 0), limit: '', planNote: 'No panels placed yet.' };
  }
  const limit = res.limitedBy === 'roof'
    ? `Your roof is the limit. It fits ${kw(res.roofKw)} kW, and your use could take ${kw(res.neededKw)} kW. The system covers ${Math.round(res.coverage * 100)}% of your units.`
    : `Your use is the limit. ${kw(res.systemKw)} kW covers your units and takes ${inr(res.areaUsed)} of your ${inr(s.area)} sq ft. We do not size beyond what you can use.`;
  return {
    ...o,
    saving1: signed(res.saving1),
    systemKw: kw(res.systemKw),
    gen1: inr(res.gen1),
    payback: res.payback === null ? 'Over 25' : res.payback.toFixed(1),
    cost: rupees(res.cost),
    gross: rupees(res.gross),
    subsidy: rupees(res.subsidy),
    total25: rupeesShort(res.total25),
    coverage: `${Math.round(res.coverage * 100)}%`,
    roofUsed: `${Math.round(res.roofUsed * 100)}%`,
    monthlyUnits: inr(res.monthlyUnits),
    yearBill: rupees(res.yearBill),
    remaining1: rupees(res.remaining1),
    fixedYear: rupees(res.fixedYear),
    billShare: `${Math.round(res.billShare * 100)}%`,
    billCut1: rupees(res.billCut1),
    upkeepYear: rupees(res.upkeepYear),
    inverter: rupees(res.inverter),
    paybackNote: `Payback follows the energy charge and the cost per kW, not the size of the bill. ${res.paybackLow === null ? 'If generation runs 15% lower, it does not pay back within 25 years.' : `If generation runs 15% lower: ${res.paybackLow.toFixed(1)} years.`}`,
    heroNote: heroNote(s),
    remainNote: `Against a yearly bill of about ${rupees(res.yearBill)}. Roughly ${rupees(res.remaining1)} stays payable: ${remainParts(s, res)}.`,
    limit,
    planNote: `${Math.round(res.roofUsed * 100)}% of the usable roof is used by the array at ${trim(res.systemKw, 1)} kW.`,
  };
}

export function stateMessage(s, res) {
  switch (res.status) {
    case 'empty':
      return ['Enter a bill to start', 'Type your monthly electricity bill, or switch to units if you have them from the bill. The estimate fills in as you type.'];
    case 'noroof':
      return ['Not enough roof for a system', `A 1 kW system needs about ${inr(res.minArea)} sq ft of shadow-free roof at your setting. Below that we would not recommend rooftop solar. If you are unsure of the area, the survey measures it.`];
    case 'tiny':
      return ['This bill is too small to size', `Your use works out to ${trim(res.neededKw, 2)} kW. Systems under ${MIN_KW} kW rarely pay back because fixed costs dominate. Solar starts to make sense from a bill of about ${rupees(Math.ceil(res.minBill / 100) * 100)} a month at your tariff.`];
    case 'assumptions':
      return ['Check the assumptions', 'One or more constants are zero or out of range, so no estimate is shown. Open the assumptions drawer, fix the marked rows or reset them.'];
    default:
      return ['', ''];
  }
}

export function sunReadout(monthIndex, hour) {
  const m = MONTHS[monthIndex];
  const pos = sunPosition(m.day, hour);
  const up = pos.alt > 0;
  return {
    sunTime: clock(hour),
    sunMonth: m.name,
    sunAlt: up ? `${pos.alt.toFixed(0)}\u00B0` : 'Below horizon',
    sunAz: up ? `${pos.az.toFixed(0)}\u00B0 ${compass(pos.az)}` : 'n/a',
    sunOut: `${Math.round(panelOutput(monthIndex, hour) * 100)}%`,
    sunYield: dailyYield(monthIndex).toFixed(1),
  };
}

// One line that ties the sun section to the visitor's own estimate.
export function sunSystem(s, res, monthIndex, hour) {
  if (!res || res.status !== 'ok') return 'Enter a bill in section 02 and this line shows your own system on this day.';
  const m = MONTHS[monthIndex];
  const day = res.systemKw * dailyYield(monthIndex);
  const now = res.systemKw * panelOutput(monthIndex, hour);
  const worth = day * s.tariff * (s.creditRate / 100);
  return `Your ${kw(res.systemKw)} kW system on an average ${m.name} day: ${now.toFixed(1)} kW at ${clock(hour)}, about ${inr(Math.round(day))} kWh over the day, worth about ${rupees(Math.round(worth / 10) * 10)} at your energy charge.`;
}

// Negative money reads -\u20B917,270 everywhere, never \u20B9-17,270.
function signed(v) { return v < 0 ? `-${rupees(-v)}` : rupees(v); }

// What is left on the bill, named from the same inputs the calculator used.
function remainParts(s, res) {
  const parts = ['fixed charges and taxes'];
  if (s.creditRate < 100) parts.push('units credited at less than full value');
  if (res.coverage < 0.995) parts.push('the units the system does not cover');
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
