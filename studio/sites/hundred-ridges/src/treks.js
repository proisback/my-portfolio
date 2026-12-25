// The six treks, as data. The matcher scores these; the page builder
// (scripts/build-page.mjs) prints the same data into index.html.
import { dayStats } from './terrain.js';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const FITNESS = [
  'Walk 5 km in an hour without stopping',
  'Jog 3 km without stopping',
  'Jog 5 km in 35 minutes',
  'Run 10 km in 65 minutes',
];

const hamptaNotes = [
  'Through maple and birch to the first camp. The afternoon is free, and it is for getting used to the height.',
  'Up the valley floor beside the stream, with one cold barefoot crossing at Jwara. The valley ends in a wall.',
  'Start at five. Moraine, then snow or scree to the pass, then a steep drop into Lahaul, which looks like another country.',
  'Down the Shea Goru stream to the Chandra river. The green is gone; this side is rock and sky.',
];
const hs = dayStats();

export const TREKS = [
  {
    id: 'dayara', name: 'Dayara Bugyal', region: 'Uttarkashi, Uttarakhand', meet: 'Raithal',
    grade: 1, gradeName: 'Easy', fitnessMin: 1, maxAlt: 3640, price: 9800,
    line: 'Open meadows above the treeline with the Bandarpunch range across the valley. The gentlest way to find out how you feel at 3,500 m. We do not run winter departures.',
    season: [3, 4, 5, 6, 9, 10, 11], best: [4, 5, 10],
    nightLow: { 3: -6, 4: -2, 5: 2, 6: 5, 9: 3, 10: -1, 11: -5 },
    start: 2250, meetAlt: 2250, snowMonths: [3, 4, 11], crossings: false, hasPass: false,
    days: [
      { to: 'Raithal to Gui', km: 5, up: 700, camp: 2950, note: 'Oak and rhododendron forest all day, on a made path.' },
      { to: 'Gui to Dayara camp', km: 4, up: 450, camp: 3400, note: 'The trees stop and the meadow starts. Short day, long afternoon.' },
      { to: 'Dayara top and back to Gui', km: 8, up: 240, camp: 2950, note: 'Up to 3,640 m for sunrise, then down to sleep low.' },
      { to: 'Gui to Raithal', km: 5, up: 0, camp: 2250, note: 'Back through the forest by lunch.' },
    ],
    departures: [['2027-03-20', 8], ['2027-04-10', 6], ['2027-05-01', 4], ['2027-05-22', 9], ['2027-06-05', 10], ['2027-09-18', 10], ['2027-10-02', 10], ['2027-10-30', 7], ['2027-11-13', 10]],
  },
  {
    id: 'kuari', name: 'Kuari Pass', region: 'Chamoli, Uttarakhand', meet: 'Joshimath',
    grade: 2, gradeName: 'Easy to moderate', fitnessMin: 2, maxAlt: 3815, price: 11500,
    line: 'A forest climb to a pass with a wide view of the Garhwal peaks. A good first trek if you are already a regular walker. We do not run winter departures.',
    season: [3, 4, 5, 6, 9, 10, 11], best: [4, 5, 10, 11],
    nightLow: { 3: -7, 4: -3, 5: 1, 6: 4, 9: 2, 10: -2, 11: -6 },
    start: 2100, meetAlt: 1890, snowMonths: [3, 4, 11], crossings: false, hasPass: true,
    days: [
      { to: 'Dhak to Gulling', km: 6, up: 780, camp: 2880, note: 'A steady climb past terraced villages. The hardest day for the legs.' },
      { to: 'Gulling to Khullara', km: 5, up: 510, camp: 3390, note: 'Oak forest, then a clearing with the peaks lined up to the north.' },
      { to: 'Kuari Pass and down to Tali', km: 9, up: 425, camp: 3300, note: 'Over the pass at about 3,815 m and along the ridge to a forest camp.' },
      { to: 'Tali to Auli', km: 8, up: 150, camp: 2800, note: 'Across Gorson meadow and down to the road.' },
    ],
    departures: [['2027-03-27', 9], ['2027-04-17', 5], ['2027-05-08', 2], ['2027-06-05', 10], ['2027-09-25', 10], ['2027-10-16', 6], ['2027-11-06', 8]],
  },
  {
    id: 'bhrigu', name: 'Bhrigu Lake', region: 'Kullu, Himachal Pradesh', meet: 'Manali',
    grade: 2, gradeName: 'Moderate, steep', fitnessMin: 2, maxAlt: 4240, price: 10500,
    line: 'A high lake above Manali. Most groups do it in three days. We take four, because the usual first day gains too much height.',
    season: [5, 6, 7, 8, 9, 10], best: [6, 9],
    nightLow: { 5: -4, 6: 0, 7: 3, 8: 3, 9: 0, 10: -5 },
    start: 2600, meetAlt: 2050, snowMonths: [5, 6, 10], crossings: false, hasPass: false,
    days: [
      { to: 'Gulaba to Jonker Thach', km: 3, up: 550, camp: 3150, note: 'Short and steep from the first step, through forest to a shepherd meadow.' },
      { to: 'Jonker Thach to Rola Kholi', km: 4, up: 660, camp: 3810, note: 'The extra day: four kilometres, then an afternoon at camp.' },
      { to: 'Bhrigu Lake and down to Pandu Ropa', km: 10, up: 430, camp: 3300, note: 'To the lake at 4,240 m early, then a long descent to sleep low.' },
      { to: 'Pandu Ropa to Vashisht', km: 6, up: 0, camp: 2050, note: 'Down through apple orchards to the hot springs.' },
    ],
    departures: [['2027-05-29', 7], ['2027-06-19', 3], ['2027-07-10', 10], ['2027-08-14', 10], ['2027-09-11', 6], ['2027-10-02', 9]],
  },
  {
    id: 'hampta', name: 'Hampta Pass', region: 'Kullu to Lahaul, Himachal Pradesh', meet: 'Manali',
    grade: 3, gradeName: 'Moderate', fitnessMin: 2, maxAlt: 4270, price: 13500,
    line: 'A green valley on one side of the pass and a cold desert on the other. Our most walked route, and the one drawn on this page. Not the gentlest first trek.',
    season: [6, 7, 8, 9, 10], best: [6, 9],
    nightLow: { 6: -2, 7: 2, 8: 2, 9: -1, 10: -6 },
    start: 2900, meetAlt: 2050, snowMonths: [6, 10], crossings: true, hasPass: true,
    days: [
      ...hs.map((d, i) => ({ to: `${d.from} to ${d.to}`, km: d.km, up: d.up, down: d.down, camp: d.camp, note: hamptaNotes[i] })),
      { to: 'Chhatru to Manali by road', km: 0, up: 0, camp: 2050, note: 'Drive out through the tunnel. If the road is open we detour to Chandratal first.' },
    ],
    departures: [['2027-06-12', 4], ['2027-06-26', 1], ['2027-07-17', 9], ['2027-08-21', 10], ['2027-09-04', 5], ['2027-09-18', 7], ['2027-10-02', 10]],
  },
  {
    id: 'rupin', name: 'Rupin Pass', region: 'Uttarkashi to Kinnaur', meet: 'Dhaula',
    grade: 4, gradeName: 'Demanding', fitnessMin: 3, maxAlt: 4650, price: 19500,
    line: 'Seven days that change every day: hanging villages, a three-tier waterfall, a snow gully to the pass. Not a first trek.',
    season: [5, 6, 9, 10], best: [5, 6],
    nightLow: { 5: -8, 6: -4, 9: -3, 10: -8 },
    start: 1560, meetAlt: 1560, snowMonths: [5, 6, 10], crossings: false, hasPass: true,
    days: [
      { to: 'Dhaula to Sewa', km: 8, up: 340, camp: 1900, note: 'Along the Rupin river through warm, low villages.' },
      { to: 'Sewa to Jhaka', km: 10, up: 750, camp: 2650, note: 'A long day to the last village, built on a cliff edge.' },
      { to: 'Jhaka to Saruwas Thach', km: 7, up: 600, camp: 3250, note: 'Fir forest, then the first snow bridges in May and June.' },
      { to: 'Saruwas Thach to Dhanderas Thach', km: 5, up: 310, camp: 3560, note: 'Into the meadow below the waterfall. A deliberate half day.' },
      { to: 'To the Upper Waterfall camp', km: 3, up: 440, camp: 4000, note: 'Up beside the falls on snow. Microspikes go on here.' },
      { to: 'Rupin Pass and down to Ronti Gad', km: 9, up: 650, camp: 4050, note: 'A steep gully to 4,650 m, then a long slide and walk down.' },
      { to: 'Ronti Gad to Sangla', km: 10, up: 0, camp: 2650, note: 'A knee-testing 1,400 m descent to the Baspa valley.' },
    ],
    departures: [['2027-05-15', 6], ['2027-05-29', 2], ['2027-06-12', 5], ['2027-09-11', 8], ['2027-10-02', 10]],
  },
  {
    id: 'pinbhaba', name: 'Pin Bhaba Pass', region: 'Kinnaur to Spiti, Himachal Pradesh', meet: 'Kafnu',
    grade: 4, gradeName: 'Demanding', fitnessMin: 4, maxAlt: 4915, price: 23500,
    line: 'From the forests of Kinnaur over a 4,915 m pass into Spiti. Long days, real altitude, and a rest day we do not skip.',
    season: [7, 8, 9], best: [8, 9],
    nightLow: { 7: -3, 8: -3, 9: -7 },
    start: 2400, meetAlt: 2400, snowMonths: [7, 9], crossings: true, hasPass: true,
    days: [
      { to: 'Kafnu to Mulling', km: 11, up: 840, camp: 3240, note: 'A long forest day beside the Bhaba river.' },
      { to: 'Mulling to Kara', km: 6, up: 310, camp: 3550, note: 'Out of the trees into a wide grazing valley.' },
      { to: 'Kara to Phustirang', km: 5, up: 550, camp: 4100, note: 'Steep and short to the base of the pass.' },
      { to: 'Rest day at Phustirang', km: 3, up: 250, camp: 4100, note: 'A 3 km walk high in the morning, counted in the total, then sleep at the same height. Nobody skips this.' },
      { to: 'Pin Bhaba Pass to Mangrungse', km: 12, up: 815, camp: 4150, note: 'Over the pass at 4,915 m into the brown and purple of Spiti.' },
      { to: 'Mangrungse to Bara Boulder', km: 4, up: 60, camp: 3960, note: 'A short day after the pass: down the Pin river with several cold crossings.' },
      { to: 'Bara Boulder to Mudh', km: 13, up: 80, camp: 3740, note: 'A long flat walk out to the first village and a road.' },
    ],
    departures: [['2027-07-24', 7], ['2027-08-14', 4], ['2027-09-04', 6]],
  },
];

export function trekById(id) { return TREKS.find((t) => t.id === id); }

export function fmtM(n) { return Math.round(n).toLocaleString('en-IN') + ' m'; }
export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`;
}
// The name of the place a day ends at, read from the day's own title.
export function campName(d) {
  if (/^Rest day at /.test(d.to)) return d.to.replace(/^Rest day at /, '');
  if (/^To /.test(d.to)) return d.to.replace(/^To /, '');
  const parts = d.to.split(' to ');
  return parts[parts.length - 1];
}
// Distance on foot: the sum of the day rows. Every total on the page comes from here.
export function walkKm(trek) { return trek.days.reduce((s, d) => s + d.km, 0); }
// Rise in sleeping height for each night after the first, counted in full whenever the
// night is spent above 3,000 m. (The first night is compared with the meeting town instead.)
export function sleepGains(trek) {
  return trek.days.map((d, i) => (i > 0 && d.camp > 3000 ? Math.max(0, d.camp - trek.days[i - 1].camp) : 0));
}
export function sleepGain(trek) { return Math.max(...sleepGains(trek)); }
// The largest rise between two consecutive trek nights, at any height: { rise, night, camp }.
export function nightRise(trek) {
  let best = { rise: 0, night: 0, camp: 0 };
  trek.days.forEach((d, i) => { if (i > 0 && d.camp - trek.days[i - 1].camp > best.rise) best = { rise: d.camp - trek.days[i - 1].camp, night: i + 1, camp: d.camp }; });
  return best;
}
// The largest rise to a camp above 3,000 m, after the first night: { rise, night }.
export function highRise(trek) {
  const gains = sleepGains(trek), rise = Math.max(...gains);
  return { rise, night: rise > 0 ? gains.indexOf(rise) + 1 : 0 };
}
// One paragraph every trek carries, read from the rows: the first night against the meeting town,
// the largest rise between any two nights, and the largest rise to a camp above 3,000 m.
export function sleepSummary(trek, guide = 500) {
  const all = nightRise(trek), high = highRise(trek), first = trek.days[0];
  const out = [];
  if (first.camp > trek.meetAlt) out.push(`The first night, at ${fmtM(first.camp)}, is ${fmtM(first.camp - trek.meetAlt)} above ${trek.meet}, where the group meets.`);
  if (all.rise > 0) out.push(`Largest rise between two nights: ${fmtM(all.rise)}, on night ${all.night}${all.camp <= 3000 ? `, to a camp at ${fmtM(all.camp)}, below 3,000 m` : ''}.`);
  if (high.rise > 0 && (high.rise !== all.rise || high.night !== all.night)) out.push(`Largest rise to a camp above 3,000 m: ${fmtM(high.rise)}, on night ${high.night}.`);
  if (high.rise <= 0) out.push('No night above 3,000 m is higher than the night before it.');
  else out.push(high.rise > guide ? `That is more than the ${fmtM(guide)} a night we aim for above 3,000 m.` : `Above 3,000 m that is within the ${fmtM(guide)} a night we aim for.`);
  return out.join(' ');
}
// What a trek's own day table says about height. Every clause is read from the rows:
// nothing here is a promise, and nothing is said that the table does not show.
export function heightNotes(trek, guide = 500) {
  const notes = [sleepSummary(trek, guide)];
  const longest = Math.max(...trek.days.map((d) => d.km));
  const first = trek.days[0];
  if (first.camp > 3000 && first.camp - trek.meetAlt >= 800) {
    notes.push(`The first night, at ${campName(first)} (${fmtM(first.camp)}), is ${fmtM(first.camp - trek.meetAlt)} above ${trek.meet}, where the group meets. Day 1 is ${first.km} km and gains ${fmtM(first.up)}. Reach ${trek.meet} a day early if you can.`);
  }
  const gains = sleepGains(trek);
  trek.days.forEach((d, i) => {
    if (i === 0 || gains[i] <= guide) return;
    const prev = trek.days[i - 1], next = trek.days[i + 1];
    const part = prev.camp < 3000 ? `, of which ${fmtM(d.camp - 3000)} is above 3,000 m` : '';
    const size = d.km === longest ? ', the longest day of the trek' : d.km <= 5 ? ', a short day' : '';
    let before = '';
    if (/^Rest day/.test(prev.to)) before = ' The day before is a rest day.';
    else if (prev.km && prev.km <= 5) before = ` The day before is a short one, ${prev.km} km.`;
    let after = '';
    if (next && /^Rest day/.test(next.to)) after = ' The next day is a rest day at the same height.';
    else if (next && next.km && next.camp < d.camp) after = ` The next day is ${next.km} km and ends ${fmtM(d.camp - next.camp)} lower, at ${fmtM(next.camp)}.`;
    else if (next && next.km) after = ` The next day is ${next.km} km and sleeps higher again, at ${fmtM(next.camp)}.`;
    notes.push(`Night ${i + 1}, at ${campName(d)} (${fmtM(d.camp)}), is ${fmtM(gains[i])} higher than the night before (${fmtM(prev.camp)})${part}. That is more than the ${fmtM(guide)} a night we aim for above 3,000 m, and it comes on ${/^(8|11|18)/.test(String(d.km)) ? 'an' : 'a'} ${d.km} km day${size}.${before}${after} Both leaders check everyone that evening, and anyone unwell does not go higher.`);
  });
  return notes;
}
export function highCamp(trek) { return Math.max(...trek.days.map((d) => d.camp)); }
