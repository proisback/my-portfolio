// Inventory, pricing and EMI maths. Pure functions, no DOM: the same module
// runs in the browser and in scripts/prerender.mjs.

export const FLOORS = 27;
export const FLOOR_RISE = 60;        // rupees per sq ft of carpet, per floor above the first
export const FLOOR_HEIGHT_M = 3.05;  // floor to floor
export const PODIUM_M = 7.5;         // two parking levels

export const HOMES = {
  A: { letter: 'A', type: '3 BHK', beds: 3, carpet: 1085, corner: 'NE', cornerName: 'north-east', facing: 'North and east', base: 19800 },
  B: { letter: 'B', type: '2 BHK', beds: 2, carpet: 742, corner: 'SE', cornerName: 'south-east', facing: 'East and south', base: 19200 },
  C: { letter: 'C', type: '2 BHK', beds: 2, carpet: 768, corner: 'SW', cornerName: 'south-west', facing: 'South and west', base: 19400 },
  D: { letter: 'D', type: '3 BHK', beds: 3, carpet: 1120, corner: 'NW', cornerName: 'north-west', facing: 'West and north', base: 20400 },
};
export const LETTERS = ['A', 'B', 'C', 'D'];

// mulberry32: small seeded generator so the pattern is the same on every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build() {
  const rand = mulberry32(2727);
  const map = {};
  for (let f = 1; f <= FLOORS; f++) {
    for (const l of LETTERS) {
      const r = rand();
      // Higher floors and the hill-facing corner went first.
      const pull = 0.3 + (f / FLOORS) * 0.22 + (l === 'D' ? 0.1 : 0);
      let status = 'available';
      if (r < pull) status = 'sold';
      else if (r < pull + 0.07) status = 'hold';
      map[`${f}-${l}`] = status;
    }
  }
  map['17-C'] = 'available'; // the home the page opens on
  return map;
}

const STATUS = build();

export const STATUS_LABEL = { available: 'Available', hold: 'On hold', sold: 'Sold' };

export function ratePerSqft(floor, letter) {
  return HOMES[letter].base + FLOOR_RISE * (floor - 1);
}

export function priceOf(floor, letter) {
  return Math.round((HOMES[letter].carpet * ratePerSqft(floor, letter)) / 1000) * 1000;
}

export const CAST_TO = 14;           // the structure's top slab stands at this floor

// null for a floor or letter that does not exist, so a damaged saved draft cannot stop the page
export function getHome(floor, letter) {
  const h = HOMES[letter];
  if (!h || !Number.isInteger(floor) || floor < 1 || floor > FLOORS) return null;
  return {
    ...h,
    floor,
    code: `${floor}-${letter}`,
    status: STATUS[`${floor}-${letter}`],
    rate: ratePerSqft(floor, letter),
    price: priceOf(floor, letter),
  };
}

export function floorHomes(floor) {
  return LETTERS.map((l) => getHome(floor, l));
}

export function matches(home, filter) {
  return filter === 'all' || home.beds === Number(filter);
}

// How many homes on a floor are available under the current filter.
export function openCount(floor, filter = 'all') {
  return floorHomes(floor).filter((h) => h.status === 'available' && matches(h, filter)).length;
}

export function nearestOpenFloors(floor, filter) {
  let below = null;
  let above = null;
  for (let f = floor - 1; f >= 1 && below === null; f--) if (openCount(f, filter)) below = f;
  for (let f = floor + 1; f <= FLOORS && above === null; f++) if (openCount(f, filter)) above = f;
  return { below, above };
}

export function heightAboveRoad(floor) {
  return Math.round(PODIUM_M + (floor - 1) * FLOOR_HEIGHT_M);
}

// Standard amortisation: EMI = P r (1 + r)^n / ((1 + r)^n - 1), r monthly.
// The smallest own contribution the EMI tool starts from, as a percent of the price. Indian
// lenders may finance at most a set share of a home's value, and the share falls as the loan grows:
// up to 90% for loans to ₹30 lakh, 80% to ₹75 lakh, 75% above that (figures from the fact check in
// deliverables/process/aangan-27-facts.md, attributed to Reserve Bank rules; not read at source).
// Every home here costs more than ₹1 crore, so this returns 25 for all of them.
export function minDownPct(price) {
  for (const pct of [10, 20, 25]) {
    const loan = price * (1 - pct / 100);
    const cap = loan <= 3000000 ? 90 : loan <= 7500000 ? 80 : 75;
    if (100 - pct <= cap) return pct;
  }
  return 25;
}

export function emi(principal, annualRatePct, years) {
  const n = Math.round(years * 12);
  if (!(principal > 0) || !(n > 0)) return { emi: 0, total: 0, interest: 0, n: 0 };
  const r = annualRatePct / 12 / 100;
  const m = r === 0 ? principal / n : (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  return { emi: m, total: m * n, interest: m * n - principal, n };
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inr1 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const rupees = (n) => `₹${inr.format(Math.round(n))}`;
export const num = (n) => inr.format(n);

// 1,53,22,000 reads as "1.53 Cr"; below a crore it reads in lakh.
export function short(n) {
  if (n >= 1e7) return `₹${inr2.format(n / 1e7)} Cr`;
  if (n >= 1e5) return `₹${inr1.format(n / 1e5)} L`;
  return rupees(n);
}
