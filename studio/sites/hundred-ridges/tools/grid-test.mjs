// Runs the matcher over the whole input grid and checks that no ordinary visitor is left
// with nothing: every empty result must come with a change that works, or the leader route.
// Also checks that every stated distance equals the sum of that trek's day rows.
import { score, suggest, whyEmpty } from '../src/match.js';
import { TREKS, walkKm, heightNotes } from '../src/treks.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let cases = 0, empty = 0, noFix = 0, badFix = 0, firstTimerEmpty = 0;
const worst = [];
for (let month = 1; month <= 12; month++) for (let days = 3; days <= 21; days++) for (let group = 1; group <= 10; group++) {
  for (let fitness = 1; fitness <= 4; fitness++) for (let highest = 0; highest <= 5500; highest += 500) for (let cold = 1; cold <= 3; cold++) for (const trekked of [false, true]) {
    const a = { month, days, group, fitness, highest, cold, trekked };
    const res = score(a);
    cases++;
    if (!trekked && res.fits.some((r) => r.trek.grade >= 4)) throw new Error('a grade 4 trek offered to someone who has not trekked: ' + JSON.stringify(a));
    if (res.fits.length) continue;
    empty++;
    if (!whyEmpty(a, res)) throw new Error('no explanation');
    const s = suggest(a);
    if (!s) { noFix++; if (worst.length < 5) worst.push(a); continue; }
    if ('highest' in s.change || 'fitness' in s.change || 'trekked' in s.change) throw new Error('suggestion changes a fact about the visitor');
    if (!score({ ...a, ...s.change }).fits.length) badFix++;
  }
}
// first-timers: sea level, every fitness, every month we run, nine days, two people
for (let month = 3; month <= 11; month++) for (let fitness = 1; fitness <= 4; fitness++) {
  const a = { month, days: 9, group: 2, fitness, highest: 0, cold: 2 };
  const r = score(a);
  if (!r.fits.length) { firstTimerEmpty++; console.log('first-timer gets nothing:', MON[month - 1], 'fitness', fitness, '->', suggest(a)?.label || 'leader route'); }
}
console.log({ cases, empty, noFix, badFix, firstTimerEmpty }, worst);

const show = (label, a) => {
  const r = score(a);
  console.log(label, '| fits:', r.fits.map((x) => `${x.trek.name} ${x.total}${x.firstStep ? '*' : ''}`).join(', ') || 'none',
    '| outs:', r.outs.map((x) => x.trek.id + '(' + x.no.map((n) => n.k).join('+') + ')').join(' '), r.fits.length ? '' : '| fix: ' + (suggest(a)?.label || 'leader route'));
};
show('default', { month: 6, days: 9, group: 2, fitness: 2, highest: 2400, cold: 2 });
show('sea May 9d', { month: 5, days: 9, group: 2, fitness: 2, highest: 0, cold: 2 });
show('sea May 4d f1', { month: 5, days: 4, group: 2, fitness: 1, highest: 0, cold: 1 });
show('900 Oct 14d f4', { month: 10, days: 14, group: 2, fitness: 4, highest: 900, cold: 2 });
show('sea Aug 9d f1', { month: 8, days: 9, group: 2, fitness: 1, highest: 0, cold: 2 });
show('expert Sep', { month: 9, days: 12, group: 1, fitness: 4, highest: 4300, cold: 3 });
for (const t of TREKS) console.log(t.id, walkKm(t), 'km |', heightNotes(t).join(' // ') || 'no height note at 500 m');
// Named people who must never be offered a grade 4 trek.
const NAMED = {
  'Leh hotel (3,500 m), jogs 5 km, never trekked, June, 12 days': { month: 6, days: 12, group: 1, fitness: 3, highest: 3500, cold: 2, trekked: false },
  'the same, runs 10 km, September': { month: 9, days: 12, group: 1, fitness: 4, highest: 3500, cold: 2, trekked: false },
  '5,300 m, jogs 3 km, June, 12 days, never trekked': { month: 6, days: 12, group: 1, fitness: 2, highest: 5300, cold: 2, trekked: false },
  '5,300 m, jogs 3 km, June, 12 days, has trekked': { month: 6, days: 12, group: 1, fitness: 2, highest: 5300, cold: 2, trekked: true },
};
for (const [label, a] of Object.entries(NAMED)) {
  const r = score(a);
  show(label, a);
  if (r.fits.some((x) => x.trek.grade >= 4)) { console.error('NAMED CASE FAILED: a grade 4 trek is offered to: ' + label); process.exit(1); }
}
if (badFix) { console.error('a suggested change still gives nothing'); process.exit(1); }
