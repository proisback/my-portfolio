// Budget estimator maths. Shared by the page builder (default numbers in the
// HTML) and the browser (live updates). No DOM in here.

export const TYPES = { new: 'New home', reno: 'Renovation', interiors: 'Interiors only' };
export const FINISHES = ['Essential', 'Crafted', 'Heirloom'];
export const CITIES = { metro: 'Bengaluru or another metro', tier2: 'Tier 2 city', town: 'Town or rural plot' };
export const PARTS = [
  ['structure', 'Structure'],
  ['finishes', 'Finishes'],
  ['services', 'Services'],
  ['fees', 'Design fees'],
];

export const DEFAULTS = {
  rates: {            // rupees per sq ft of built-up area, by finish level
    new: [3200, 4100, 5400],
    reno: [1900, 2600, 3500],
    interiors: [1400, 2100, 3200],
  },
  city: { metro: 1, tier2: 0.93, town: 0.88 },
  spread: { low: 8, high: 14 },     // percent below and above the midpoint
  split: {            // percent of the total: structure, finishes, services, fees
    new: [46, 28, 15, 11],
    reno: [30, 38, 20, 12],
    interiors: [0, 66, 20, 14],
  },
  time: {             // months = base + per1000 * (area / 1000), then +/- swing %
    new: { base: 9, per: 2.5 },
    reno: { base: 5, per: 1.5 },
    interiors: { base: 3, per: 1 },
    swing: 15,
  },
};

export const AREA_MIN = 300;
export const AREA_MAX = 20000;

export const clone = (o) => JSON.parse(JSON.stringify(o));

// 12345678 -> "1,23,45,678"
export function inr(n) {
  const s = String(Math.round(Math.abs(n)));
  if (s.length <= 3) return s;
  const last = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return rest + ',' + last;
}

// 11200000 -> "1.12 crore", 9800000 -> "98 lakh"
export function inrWords(n) {
  if (n >= 1e7) return trim(n / 1e7, 2) + ' crore';
  if (n >= 1e5) return trim(n / 1e5, 1) + ' lakh';
  return inr(n);
}
function trim(v, dp) {
  return String(+v.toFixed(dp));
}

function roundMoney(n) {
  const step = n >= 5e6 ? 1e5 : 1e4;
  return Math.round(n / step) * step;
}

export function estimate(input, a = DEFAULTS) {
  const area = Number(input.area);
  if (!Number.isFinite(area) || area < AREA_MIN || area > AREA_MAX) {
    return { ok: false, reason: 'area' };
  }
  const rate = Number(a.rates[input.type]?.[input.finish]);
  const mult = Number(a.city[input.city]);
  if (!(rate > 0) || !(mult > 0)) return { ok: false, reason: 'rates' };

  const mid = area * rate * mult;
  const low = roundMoney(mid * (1 - a.spread.low / 100));
  const high = roundMoney(mid * (1 + a.spread.high / 100));

  const raw = a.split[input.type].map((v) => Math.max(0, Number(v) || 0));
  const total = raw.reduce((x, y) => x + y, 0);
  const sum = total || 1;
  const parts = PARTS.map(([key, label], i) => {
    const share = raw[i] / sum;
    return { key, label, pct: share * 100, low: low * share, high: high * share };
  });

  const t = a.time[input.type];
  const months = Number(t.base) + Number(t.per) * (area / 1000);
  const sw = Number(a.time.swing) / 100;
  const mLow = Math.max(1, Math.round(months * (1 - sw)));
  const mHigh = Math.max(mLow + 1, Math.round(months * (1 + sw)));

  return {
    ok: true, area, rate, mult, mid, low, high, parts,
    splitSum: total, months: [mLow, mHigh], perSqft: [low / area, high / area],
  };
}
