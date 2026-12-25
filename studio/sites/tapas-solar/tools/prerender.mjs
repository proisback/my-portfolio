// Fills data-out / data-svg / data-html slots in index.html with the default
// state so the page reads complete before any JavaScript runs.
import { readFileSync, writeFileSync } from 'node:fs';
const site = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { estimate, DEFAULTS } = await import(`${site}/src/calc.js`);
const R = await import(`${site}/src/render.js`);
const { rupees } = await import(`${site}/src/format.js`);
const res = estimate(DEFAULTS);
const out = {
  ...R.outputs(DEFAULTS, res),
  ...R.sunReadout(2, 12.5),
  sunSystem: R.sunSystem(DEFAULTS, res, 2, 12.5),
  aGen: DEFAULTS.genPerKw.toFixed(1), aCost: rupees(DEFAULTS.costPerKw), aTariff: rupees(DEFAULTS.tariff),
  aRise: String(DEFAULTS.tariffRise), aFixed: String(DEFAULTS.fixedShare), aCredit: String(DEFAULTS.creditRate), aUpkeep: String(DEFAULTS.upkeep), aInverter: rupees(DEFAULTS.inverterCost), stripMsg: '', psMsg: '', aDeg: String(DEFAULTS.degradation), aArea: String(DEFAULTS.areaPerKw),
};
const svg = {
  roofPlan: R.roofPlan(res.roofUsed), sunDiagram: R.sunDiagram(2, 12.5), genCurve: R.genCurve(2, 12.5),
  monthBars: R.monthBars(2), cumulativeChart: R.cumulativeChart(res),
};
let html = readFileSync(`${site}/index.html`, 'utf8');
let n = 0;
html = html.replace(/(<(\w+)\b[^>]*\bdata-out="(\w+)"[^>]*>)([^<]*)(<\/\2>)/g, (m, open, tag, key, _old, close) => {
  if (!(key in out)) throw new Error(`no output for ${key}`);
  n += 1;
  return open + out[key] + close;
});
html = html.replace(/(<svg\b[^>]*\bdata-svg="(\w+)"[^>]*>)([\s\S]*?)(<\/svg>)/g, (m, open, key, _old, close) => { n += 1; return open + svg[key].trim() + close; });
html = html.replace(/(<tbody data-html="yearRows">)([\s\S]*?)(<\/tbody>)/, (m, a, _b, c) => { n += 1; return a + R.yearRows(res) + c; });
writeFileSync(`${site}/index.html`, html);
console.log('slots filled', n);
