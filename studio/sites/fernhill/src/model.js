// Pure maths for the essay chart, the goal planner and the fee table.
// No DOM in this file, so the same functions can be checked from Node.

const monthlyRate = (annual) => Math.pow(1 + annual, 1 / 12) - 1;

/**
 * Year-end balances for a monthly investment.
 * monthly: first-year monthly amount. stepUp: yearly rise in that amount.
 * ret: yearly return before costs. cost: yearly cost taken from the return.
 * delay: years with nothing invested at the start.
 * Returns an array of length years + 1 (index 0 is today, always 0).
 */
export function growthPath({ monthly, years, ret, cost = 0, stepUp = 0, delay = 0 }) {
  const net = ret - cost;
  const i = monthlyRate(net);
  const yearFactor = Math.abs(i) < 1e-9 ? 12 : (Math.pow(1 + i, 12) - 1) / i;
  const out = [0];
  let balance = 0;
  for (let y = 0; y < years; y += 1) {
    if (y < delay) {
      out.push(0);
      continue;
    }
    const m = monthly * Math.pow(1 + stepUp, y - delay);
    balance = balance * (1 + net) + m * yearFactor;
    out.push(balance);
  }
  return out;
}

/** Convert year-end rupees into today's rupees. */
export function deflate(path, inflation) {
  return path.map((v, y) => v / Math.pow(1 + inflation, y));
}

/** What a goal priced today will cost when it arrives. */
export function futureCost(amountToday, years, inflation) {
  return amountToday * Math.pow(1 + inflation, years);
}

/** First-year monthly investment that reaches `target` in `years`. */
export function monthlyNeeded({ target, years, ret, cost = 0, stepUp = 0 }) {
  const unit = growthPath({ monthly: 1, years, ret, cost, stepUp });
  const end = unit[unit.length - 1];
  return end > 0 ? target / end : Infinity;
}

/**
 * Fee comparison on one plan, counted two ways.
 *
 * The plan is `monthly` a month (rising `stepUp` a year) for `years` years at
 * `ret` a year, with no cost of advice in it. Then:
 *
 * 1. A percentage cost `pct` lowers the yearly return to ret - pct. What it
 *    removes in year y, valued at the end of that year, is
 *      pctCost(y) = D(y) - D(y-1) * (1 + ret)
 *    where D is the gap between the clean path and the reduced one. Summed and
 *    compounded forward at `ret`, those yearly costs equal exactly the gap at
 *    the end: pctTaken = clean[N] - reduced[N].
 *
 * 2. A flat fee is flatFee * (1 + feeGrowth)^(y-1), paid at the START of year
 *    y. Had it stayed invested at `ret` it would have grown to
 *      flat(y) * (1 + ret)^(N - y + 1)
 *    by the end, so flatTaken is the sum of those.
 *
 * "Paid" totals are plain sums of rupees. "Taken" totals are what the ending
 * amount is short by, which is the fair comparison because it counts when
 * each rupee was paid.
 */
export function feeTable({ monthly, years, ret, stepUp = 0, pct, flatFee, feeGrowth }) {
  const clean = growthPath({ monthly, years, ret, stepUp });
  const reduced = growthPath({ monthly, years, ret, cost: pct, stepUp });
  const rows = [];
  let pctTotal = 0;
  let flatTotal = 0;
  let flatTaken = 0;
  for (let y = 1; y <= years; y += 1) {
    const pctCost = (clean[y] - reduced[y]) - (clean[y - 1] - reduced[y - 1]) * (1 + ret);
    const flat = flatFee * Math.pow(1 + feeGrowth, y - 1);
    pctTotal += pctCost;
    flatTotal += flat;
    flatTaken += flat * Math.pow(1 + ret, years - y + 1);
    rows.push({ year: y, balance: clean[y], pctCost, flat });
  }
  const pctTaken = clean[years] - reduced[years];
  // pctTaken scales with the monthly amount and flatTaken does not, so the two
  // are level at this first-year monthly amount.
  const breakEven = pctTaken > 0 ? (monthly * flatTaken) / pctTaken : Infinity;
  return { rows, pctTotal, flatTotal, pctTaken, flatTaken, breakEven, end: clean[years] };
}

/**
 * Deposits in today's rupees: each month's deposit divided by what prices
 * have done by that month. Same arguments as growthPath.
 */
export function depositsToday({ monthly, years, inflation, stepUp = 0, delay = 0 }) {
  let total = 0;
  let face = 0;
  for (let y = delay; y < years; y += 1) {
    const m = monthly * Math.pow(1 + stepUp, y - delay);
    for (let k = 1; k <= 12; k += 1) {
      total += m / Math.pow(1 + inflation, y + k / 12);
      face += m;
    }
  }
  return { today: total, face };
}
