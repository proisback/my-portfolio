// Fills the <!--pre:name--> ... <!--/pre:name--> slots in index.html with the
// default state (floor 17, home 17-C) so the page reads fully without JavaScript.
// Run: node sites/aangan-27/scripts/prerender.mjs   (idempotent)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { FLOORS, getHome, emi, short, rupees, num, openCount, heightAboveRoad, minDownPct, CAST_TO } from '../src/inventory.js';
import { planSVG, plateSVG, homeRowsHTML, elevationSVG, planRoomsHTML, lightNote, planCheck, sectionSVG, sectionFacts } from '../src/draw.js';

const file = resolve(dirname(fileURLToPath(import.meta.url)), '../index.html');
const FLOOR = 17;
const home = getHome(FLOOR, 'C');
const downPct = minDownPct(home.price);
const down = (downPct / 100) * home.price;
const e = emi(home.price - down, 8.6, 20);

function allFloorsTable() {
  const cell = (h) => (h.status === 'available' ? short(h.price) : h.status === 'hold' ? 'On hold' : 'Sold');
  const rows = Array.from({ length: FLOORS }, (_, i) => FLOORS - i).map((f) => {
    const hs = ['A', 'B', 'C', 'D'].map((l) => getHome(f, l));
    return `<tr><th scope="row">${f}</th>${hs.map((h) => `<td${h.status === 'available' ? '' : ' class="is-gone"'}>${cell(h)}</td>`).join('')}</tr>`;
  }).join('');
  return `<table><caption>Indicative price of each home that is still available</caption><thead><tr><th scope="col">Floor</th><th scope="col">A, 3 BHK</th><th scope="col">B, 2 BHK</th><th scope="col">C, 2 BHK</th><th scope="col">D, 3 BHK</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const slots = {
  elevation: elevationSVG(FLOOR),
  plate: plateSVG(FLOOR, 'all', null),
  rows: '\n' + homeRowsHTML(FLOOR, 'all') + '\n',
  section: sectionSVG(),
  'section-cap': sectionFacts().caption,
  'cast-line': `Slab cast up to floor ${CAST_TO} of ${FLOORS}`,
  plan: planSVG('C'),
  'plan-rooms': planRoomsHTML('C'),
  light: lightNote('C'),
  'floor-meta': `About ${heightAboveRoad(FLOOR)} m above the road. ${openCount(FLOOR)} of 4 homes available.`,
  'sheet-floor': `${FLOOR} of ${FLOORS}, about ${heightAboveRoad(FLOOR)} m up`,
  price: short(home.price),
  'price-full': `${rupees(home.price)}: ${num(home.carpet)} sq ft at ${rupees(home.rate)} per sq ft, rounded to the nearest ₹1,000.`,
  'emi-down': `${downPct}%, ${short(down)}`,
  'emi-monthly': rupees(e.emi),
  'emi-loan': short(home.price - down),
  'emi-interest': short(e.interest),
  'floor-options': Array.from({ length: FLOORS }, (_, i) => FLOORS - i)
    .map((f) => `<option value="${f}"${f === FLOOR ? ' selected' : ''}>Floor ${f}</option>`).join(''),
  'open-count': String(Array.from({ length: FLOORS }, (_, i) => openCount(i + 1)).reduce((x, y) => x + y, 0)),
  'all-floors': allFloorsTable(),
  'v-summary': `${home.code}: ${home.type}, ${num(home.carpet)} sq ft carpet, facing ${home.facing.toLowerCase()}. Indicative price ${short(home.price)}.`,
};

for (const l of ['A', 'B', 'C', 'D']) {
  const c = planCheck(l, 0.01);
  if (c.problems.length) throw new Error(`plan ${l}: ${c.problems.join('; ')}`);
}

let html = readFileSync(file, 'utf8');
for (const [name, value] of Object.entries(slots)) {
  const re = new RegExp(`<!--pre:${name}-->[\\s\\S]*?<!--/pre:${name}-->`);
  if (!re.test(html)) throw new Error(`slot ${name} missing`);
  html = html.replace(re, () => `<!--pre:${name}-->${value}<!--/pre:${name}-->`);
}
writeFileSync(file, html);
console.log('prerendered', Object.keys(slots).length, 'slots;', home.code, home.status, short(home.price));
for (let f = FLOORS; f >= 1; f--) console.log(String(f).padStart(2), ['A','B','C','D'].map(l => getHome(f,l).status[0]).join(' '));
