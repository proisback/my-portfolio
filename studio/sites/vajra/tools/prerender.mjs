// Writes the default part's drawing and numbers into index.html so the page
// is complete before any JavaScript runs. Run: node tools/prerender.mjs
// Run it again whenever flange.js, drawing.js or the default preset change.
import { readFileSync, writeFileSync } from 'node:fs';
import { PRESETS, MATERIALS, weigh, stages, partCode, leadTime, fmt } from '../src/flange.js';
import { drawing, HATCH } from '../src/drawing.js';
import { stageText, ledgerRows } from '../src/ledger.js';

const file = new URL('../index.html', import.meta.url);
const p = PRESETS.wn220;
const w = weigh(p);
const st = stages(p);
const d = drawing(p);
const tx = stageText(p, st);
const cm3 = (v) => (v / 1000).toFixed(1);
// Flange lead time range across materials for a batch that machines in a week.
const totals = Object.keys(MATERIALS).map((mat) => leadTime({ ...p, mat, qty: 10 }, w.kg).total);
const values = {
  hatch: HATCH, front: d.front, section: d.section, code: partCode(p),
  kg: w.kg.toFixed(2), rev: cm3(w.revolved), holes: cm3(w.holes), net: cm3(w.net),
  holesN: `${p.n} x ${cm3(w.holes / p.n)}`, line: fmt(w.lineKg, 1),
  kg0: st.list[0].kg.toFixed(2), kg1: st.list[1].kg.toFixed(2), kg2: st.list[2].kg.toFixed(2), kg3: st.list[3].kg.toFixed(2),
  off: (st.list[0].kg - st.list[3].kg).toFixed(2),
  billetD: fmt(st.list[0].solid.R * 2, 0), billetL: Math.round(st.list[0].solid.T), allow: fmt(st.allow, 0),
  rm1: tx.removed[1], rm2: tx.removed[2], rm3: tx.removed[3],
  sz0: tx.size[0], sz1: tx.size[1], sz2: tx.size[2], sz3: tx.size[3],
  ledger: ledgerRows(st).map(([k, v, cls]) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${k}</th><td>${v}</td></tr>`).join(''),
  ltFl: `${Math.min(...totals)} to ${Math.max(...totals) + 1} weeks`,
};
let html = readFileSync(file, 'utf8');
const used = new Set();
html = html.replace(/<!--pre:(\w+)-->[\s\S]*?<!--\/pre-->/g, (m, k) => {
  if (!(k in values)) throw new Error('no value for ' + k);
  used.add(k);
  return `<!--pre:${k}-->${values[k]}<!--/pre-->`;
});
writeFileSync(file, html);
console.log('prerendered', used.size, 'of', Object.keys(values).length, 'values', Object.keys(values).filter((k) => !used.has(k)));
