// Prints the figures the essay and static HTML quote, from the site's own model.
import { growthPath, deflate, feeTable, depositsToday, futureCost, monthlyNeeded } from '../src/model.js';
const cr = (n) => (n / 1e7).toFixed(3) + ' cr';
const L = (n) => (n / 1e5).toFixed(2) + ' L';
const B = { monthly: 25000, years: 30, ret: 0.1 };
const f30 = Math.pow(1.06, 30);
const essayFlat = feeTable({ ...B, pct: 0.01, flatFee: 45000, feeGrowth: 0.06 });
console.log('essay flat 25k: pctTaken', cr(essayFlat.pctTaken), 'flatTaken', cr(essayFlat.flatTaken), 'paid', L(essayFlat.pctTotal), L(essayFlat.flatTotal), 'breakeven', Math.round(essayFlat.breakEven));
const step = feeTable({ ...B, stepUp: 0.08, pct: 0.01, flatFee: 45000, feeGrowth: 0.06 });
console.log('essay step 8%: end', cr(step.end), 'today', cr(step.end / f30), 'pctTaken', cr(step.pctTaken), 'today', L(step.pctTaken / f30), 'flatTaken', cr(step.flatTaken), 'today', L(step.flatTaken / f30), 'breakeven', Math.round(step.breakEven));
const d1 = depositsToday({ monthly: 25000, years: 30, inflation: 0.06, stepUp: 0.08 });
const d2 = depositsToday({ monthly: 25000, years: 30, inflation: 0.06, delay: 5 });
console.log('deposits: p1 face', cr(d1.face), 'today', cr(d1.today), '| p2 face', L(d2.face), 'today', L(d2.today), '| diff today', L(d1.today - d2.today));
const sr = deflate(growthPath({ ...B, stepUp: 0.08 }), 0.06)[30];
const dr = deflate(growthPath({ ...B, delay: 5, cost: 0.01 }), 0.06)[30];
console.log('stepReal', cr(sr), 'drift', L(dr), 'gap', cr(sr - dr), 'growth part', L(sr - dr - (d1.today - d2.today)), 'earned p1', L(sr - d1.today), 'earned p2', L(dr - d2.today));
for (const [name, amt, yrs, infl] of [['retirement', 300, 25, 6], ['education', 40, 14, 9], ['home', 150, 8, 6]]) {
  const target = futureCost(amt * 1e5, yrs, infl / 100);
  const exact = monthlyNeeded({ target, years: yrs, ret: 0.1, stepUp: 0.05 });
  const t = feeTable({ monthly: exact, years: yrs, ret: 0.1, stepUp: 0.05, pct: 0.01, flatFee: 45000, feeGrowth: 0.06 });
  console.log(name, 'monthly', Math.round(exact), 'paid', L(t.pctTotal), L(t.flatTotal), 'taken', L(t.pctTaken), L(t.flatTaken), 'breakeven', Math.round(t.breakEven));
  if (name === 'retirement') for (const r of t.rows) if ([1, 5, 10, 15, 20, 25].includes(r.year)) console.log('  ', r.year, L(r.balance), Math.round(r.pctCost), Math.round(r.flat));
  const lo = growthPath({ monthly: exact, years: yrs, ret: 0.08, stepUp: 0.05 })[yrs];
  console.log('  lo share', (lo / target * 100).toFixed(1));
}
