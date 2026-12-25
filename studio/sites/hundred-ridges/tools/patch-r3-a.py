import re
def patch(path, pairs):
    s = open(path).read()
    for a, b in pairs:
        if isinstance(a, str):
            assert a in s, (path, a[:90])
            s = s.replace(a, b)
        else:
            assert a.search(s), (path, a.pattern[:90])
            s = a.sub(lambda m: b, s, count=1)
    open(path, 'w').write(s)
    print('patched', path)

# ---------- terrain: distances along the route come from the stated day distances ----------
patch('src/terrain.js', [
("""  let d = 0;
  pts[0].d = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = pts[i - 1];
    const dx = (p.u - q.u) * SHEET_KM, dz = (p.v - q.v) * SHEET_KM, dy = (p.e - q.e) / 1000;
    d += Math.sqrt(dx * dx + dz * dz + dy * dy) * TRAIL;
    p.d = d;
  }
  return pts;""",
"""  let g = 0;
  pts[0].g = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = pts[i - 1];
    const dx = (p.u - q.u) * SHEET_KM, dz = (p.v - q.v) * SHEET_KM, dy = (p.e - q.e) / 1000;
    g += Math.sqrt(dx * dx + dz * dz + dy * dy) * TRAIL;
    p.g = g; // length of the drawn line
  }
  // The distance shown anywhere (scrubber, day rows, totals) is the stated day distance,
  // spread along the drawn line of that day. The sheet is illustrative; the build checks
  // that each drawn day stays close to its stated distance.
  const at = CTRL.map((c, i) => (c.camp ? i * PER : -1)).filter((i) => i >= 0);
  let base = 0;
  pts[0].d = 0;
  DAY_LEGS.forEach(([a, b], k) => {
    const s = at[a], e = at[b], g0 = pts[s].g, g1 = pts[e].g;
    for (let i = s + 1; i <= e; i++) pts[i].d = base + ((pts[i].g - g0) / (g1 - g0)) * DAY_KM[k];
    base += DAY_KM[k];
  });
  return pts;"""),
("function buildRoute() {", """// Walking days as camp-to-camp legs, and the distance stated for each (approximate, km).
export const DAY_LEGS = [[0, 1], [1, 2], [2, 4], [4, 5]];
export const DAY_KM = [2.5, 8.5, 8, 6.5];

function buildRoute() {"""),
("export const ROUTE_KM = ROUTE[ROUTE.length - 1].d;", "export const ROUTE_KM = ROUTE[ROUTE.length - 1].d;\nexport const ROUTE_DRAWN_KM = ROUTE[ROUTE.length - 1].g;"),
("  const legs = [[0, 1], [1, 2], [2, 4], [4, 5]];\n  return legs.map(([a, b]) => {", "  return DAY_LEGS.map(([a, b]) => {"),
("      f0: CAMPS[a].f, f1: CAMPS[b].f,", "      f0: CAMPS[a].f, f1: CAMPS[b].f, drawn: CAMPS[b].g - CAMPS[a].g,"),
])

# ---------- treks: sleeping-height rise counted in full ----------
s = open('src/treks.js').read()
a = s.index('// Rise in sleeping height for each night')
b = s.index('export function highCamp')
s = s[:a] + r'''// Rise in sleeping height for each night after the first, counted in full whenever the
// night is spent above 3,000 m. (The first night is compared with the meeting town instead.)
export function sleepGains(trek) {
  return trek.days.map((d, i) => (i > 0 && d.camp > 3000 ? Math.max(0, d.camp - trek.days[i - 1].camp) : 0));
}
export function sleepGain(trek) { return Math.max(...sleepGains(trek)); }
// One line every trek carries: its largest rise in sleeping height, read from the rows.
export function sleepSummary(trek, guide = 500) {
  const gains = sleepGains(trek);
  const max = Math.max(...gains), night = gains.indexOf(max) + 1;
  if (max <= 0) return `No night above 3,000 m is higher than the night before it.`;
  return max > guide
    ? `Largest rise in sleeping height: ${fmtM(max)}, on night ${night}. That is more than the ${fmtM(guide)} a night we aim for above 3,000 m.`
    : `Largest rise in sleeping height above 3,000 m: ${fmtM(max)}, on night ${night}. That is within the ${fmtM(guide)} a night we aim for.`;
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
    notes.push(`Night ${i + 1}, at ${campName(d)} (${fmtM(d.camp)}), is ${fmtM(gains[i])} higher than the night before (${fmtM(prev.camp)})${part}. That is more than the ${fmtM(guide)} a night we aim for above 3,000 m, and it comes on a ${d.km} km day${size}.${before}${after} Both leaders check everyone that evening, and anyone unwell does not go higher.`);
  });
  return notes;
}
''' + s[b:]
open('src/treks.js', 'w').write(s); print('patched src/treks.js')

# ---------- matcher ----------
patch('src/match.js', [
("export const CAP_FIRST = 60;", """export const CAP_FIRST = 60;
export const NEW_TO_HEIGHT = 3000; // anyone whose highest is below this gets the full health note
export const STRETCH_GRADE = 2; // being one fitness step short is accepted only up to this grade"""),
("""    const need = t.days.length + rules.travelDays;
    const step = t.maxAlt - a.highest;
    const top = highCamp(t);
    const inSeason = t.season.includes(a.month);
    // Height: a jump beyond the cap rules a trek out, unless its camps stay low enough for a first trek.
    const overCap = step > rules.maxStep;
    const firstStep = overCap && top <= FIRST_CAMP;
""", """    const step = t.maxAlt - a.highest;
    const top = highCamp(t);
    const inSeason = t.season.includes(a.month);
    const fd = a.fitness - t.fitnessMin;
    const needFit = FITNESS[t.fitnessMin - 1].toLowerCase();
    // Height: a jump beyond the cap rules a trek out, unless its camps stay low enough for a first trek
    // and the visitor already has the fitness the route asks for.
    const overCap = step > rules.maxStep;
    const lowCamp = overCap && top <= FIRST_CAMP;
    const firstStep = lowCamp && fd >= 0;
    // A first step carries a condition: one night at the meeting town before the trek. That night is counted.
    const early = firstStep ? 1 : 0;
    const need = t.days.length + rules.travelDays + early;
"""),
("(${t.days.length} on the trek, ${rules.travelDays} getting to ${t.meet} and home). You have ${a.days}.` });\n    }\n    if (overCap && !firstStep) {",
 "(${t.days.length} on the trek, ${rules.travelDays} getting to ${t.meet} and home${early ? `, and 1 for the early night at ${t.meet} that a first time at height needs` : ''}). You have ${a.days}.` });\n    }\n    if (overCap && !lowCamp) {"),
("""    if (a.fitness < t.fitnessMin - 1) {
      no.push({ k: 'fitness', text: `Fitness gap. This one needs "${FITNESS[t.fitnessMin - 1].toLowerCase()}". That is two steps above where you are today. Reaching the step below it would change this.` });
    }""", """    if (fd <= -2) {
      no.push({ k: 'fitness', text: `Fitness gap. This one needs "${needFit}". That is two steps above where you are today. Reaching ${t.grade > STRETCH_GRADE ? 'it' : 'the step below it'} would change this.` });
    } else if (fd === -1 && t.grade > STRETCH_GRADE) {
      no.push({ k: 'fitness', text: `Fitness gap. A route graded ${t.gradeName.toLowerCase()} needs its full fitness level: "${needFit}". That is one step above where you are today. Reaching it would change this.` });
    } else if (fd === -1 && lowCamp) {
      no.push({ k: 'fitness', text: `Two stretches at once. This would be your first time at height, and the route also needs "${needFit}", one step above where you are today. Reaching that step would change this.` });
    }"""),
("    const fd = a.fitness - t.fitnessMin;\n    parts.push({ k: 'fitness'", "    parts.push({ k: 'fitness'"),
("`A stretch. Get to \"${FITNESS[t.fitnessMin - 1].toLowerCase()}\" at least six weeks before the departure.`", "`A stretch. Get to \"${needFit}\" at least six weeks before the departure.`"),
("why: spare >= 1 ? `Needs ${need} of your ${a.days} days, leaving ${spare} spare for weather or a late train.`\n        : spare === 0 ? `Uses all ${a.days} of your days. One landslide on the road and you are late back.`",
 "why: spare >= 1 ? `Needs ${need} of your ${a.days} days${early ? `, counting the early night at ${t.meet}` : ''}, leaving ${spare} spare for weather or a late train.`\n        : spare === 0 ? `Uses all ${a.days} of your days${early ? `, counting the early night at ${t.meet}` : ''}. One landslide on the road and you are late back.`"),
("You would go ${fmtM(step)} higher than you have been. We take first-timers here because nobody sleeps above ${fmtM(top)}. The conditions: reach ${t.meet} a day early and sleep there, and speak to a leader before the place is confirmed.`",
 "You would go ${fmtM(step)} higher than you have slept or walked. We take first-timers here because nobody sleeps above ${fmtM(top)}. The conditions: reach ${t.meet} a day early and sleep there (that night is counted in the ${need} days this needs), and speak to a leader before the place is confirmed. If you have a heart or lung condition, talk to a doctor before you ask for a place. The symptoms to report, and what happens if they get worse, are in the note above this list.`"),
("`You would go ${fmtM(step)} higher than you have been. A headache", "`You would go ${fmtM(step)} higher than you have slept or walked. A headache"),
])

# ---------- main.js ----------
patch('src/main.js', [
("import { score, suggest, whyEmpty, headline, DEFAULT_RULES }", "import { score, suggest, whyEmpty, headline, DEFAULT_RULES, NEW_TO_HEIGHT }"),
(re.compile(r"  const lines = \[`Highest point \$\{fmtM\(t\.maxAlt\)\}, highest camp \$\{fmtM\(highCamp\(t\)\)\}\. \$\{alt\.why\}`, \.\.\.r\.notes\];\n  if \(!heightNotes\(t, guide\)[^\n]*\n"),
 "  const lines = [`Highest point about ${fmtM(t.maxAlt)}, highest camp about ${fmtM(highCamp(t))}. ${alt.why}`, ...r.notes];\n"),
(re.compile(r"if \(ul\) ul\.innerHTML = \(hn\.length \? hn : \[[^\n]*?\]\)\.map"), "if (ul) ul.innerHTML = hn.map"),
("  const firsts = res.fits.filter((r) => r.firstStep).length;", "  const firsts = res.fits.filter((r) => r.firstStep).length;\n  const sf = $('#match-safety'); if (sf) sf.hidden = a.highest >= NEW_TO_HEIGHT;"),
("    shortcuts: { walk: campJumps, match: trekJumps.slice(0, 6) },", "    shortcuts: { walk: campJumps },\n    labels: { action: 'Find a trek' },\n    actionIcon: '<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" class=\"hr-act\"><path d=\"M2 19l6-9 4 5 3-4 7 8\"/><path d=\"M17 3v6\"/><path d=\"M17 3h4l-1.5 1.75L21 6.5h-4\"/></svg>',"),
("      { label: 'Request a place', href: '#request' },\n      { label: 'Find your trek', href: '#match' },", "      { label: 'Answer six questions', href: '#match' },\n      { label: 'Request a place', href: '#request' },"),
])
s = open('src/main.js').read()
s = s.replace("Highest so far: ${a.highest === 0", "Highest slept or walked: ${a.highest === 0")
s = re.sub(r"exactLabel: 'Highest[^']*'", "exactLabel: 'Highest you have slept or walked, in metres, exact value'", s)
open('src/main.js', 'w').write(s)

# ---------- packing ----------
patch('src/packing.js', [
("L.push(`Highest point ${fmtM(trek.maxAlt)}. Highest camp ${fmtM(highCamp(trek))}.`);", "L.push(`Highest point about ${fmtM(trek.maxAlt)}. Highest camp about ${fmtM(highCamp(trek))}.`);"),
("L.push(`${trek.days.length} days, ${walkKm(trek)} km on foot. Longest day ${Math.max(...trek.days.map((d) => d.km))} km.`);",
 "L.push(`${trek.days.length} days, about ${walkKm(trek)} km on foot. Longest day about ${Math.max(...trek.days.map((d) => d.km))} km.`);\n  L.push('Distances and heights are approximate and illustrative. This list is not for navigation.');"),
])

# ---------- template ----------
patch('scripts/page.tpl', [
("This is the trek most of our first-timers choose, so here is all of it before you decide.", "This is our most walked route. It is not the gentlest first trek: that is {{gentlest}}. Here is all of it before you decide. Distances and heights are approximate."),
('<li><a href="#match" data-icon-anim="bounce"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h11"/><path d="M4 18h6"/></svg><span>Match</span></a></li>\n', ''),
('<ol class="daylog" aria-label="Hampta Pass day log">', '<ol class="daylog" aria-label="Hampta Pass day log, approximate distances and heights">'),
('              <span class="scrub__ele">2,900 m</span>\n', '              <span class="scrub__ele">2,900 m</span>\n              <span class="scrub__approx">approximate</span>\n'),
('<dd>Hampta Pass, 4,270 m, on day 3</dd>', '<dd>Hampta Pass, about 4,270 m, on day 3</dd>'),
('<label for="m-alt">Highest you have ever been</label>', '<label for="m-alt">Highest you have slept or walked</label>'),
('On foot or by road. Manali is about 2,050 m, Shimla 2,200 m, Leh 3,500 m. Type the exact figure in the box if you know it.', 'Count nights and walks only. A drive or a flight over a high pass does not count: the body adjusts by spending time up there. A night in Manali is about 2,050 m, Shimla 2,200 m, Leh 3,500 m. Type the exact figure in the box if you know it.'),
('Above 3,000 m we plan each night no more than 500 m higher than the last. {{overCount}} of our six routes go over that on one night, because that is where the water and the flat ground are. Each trek page names the night.',
 'Above 3,000 m the usual guide is to sleep no more than 500 m higher than the night before. {{overCount}} of our six routes go over that on one night, because that is where the water and the flat ground are. Each trek page prints its largest rise from its own day table, names the night, and says what the days either side of it are.'),
('A trek is ruled out if it is out of season, longer than your leave, two fitness steps beyond you, or full for your group in that month. It is also ruled out if it climbs more than the step above, unless its highest camp is at or below 3,500 m: then it is offered as a first step with conditions, and its fit stops at 60.',
 'A trek is ruled out if it is out of season, longer than your leave, two fitness steps beyond you, or full for your group in that month. Being one fitness step short is accepted only on the two easier grades. A trek is also ruled out if it climbs more than the step above, unless its highest camp is at or below 3,500 m and you already have the fitness it asks for: then it is offered as a first step with conditions, one more day is counted for the early night, and its fit stops at 60.'),
('            <p class="cmp__note">', '''            <p class="cmp__note">'''),
])
s = open('scripts/page.tpl').read()
i = s.index('</figure>') + len('</figure>')
s = s[:i] + '''
          <aside class="newhigh" id="match-safety" aria-labelledby="newhigh-h">
            <h4 id="newhigh-h">If you have not slept above {{newToHeight}} before</h4>
            <ul>
              <li>Talk to a doctor before you ask for a place if you have a heart or lung condition.</li>
              <li>On the trek, tell a leader as soon as you notice a headache, nausea, dizziness, unusual tiredness or a bad night. Early is better than certain.</li>
              <li>If symptoms get worse, the treatment is to go down. A leader goes down with you.</li>
            </ul>
            <p class="newhigh__note">This applies on every trek here, including the easiest. General information, not medical advice.</p>
          </aside>''' + s[i:]
open('scripts/page.tpl', 'w').write(s); print('patched tpl aside')

# ---------- build script ----------
patch('scripts/build-page.mjs', [
("import { buildGrid, findPeaks, ROUTE, ROUTE_KM, CAMPS, dayStats } from '../src/terrain.js';", "import { buildGrid, findPeaks, ROUTE, ROUTE_KM, ROUTE_DRAWN_KM, CAMPS, dayStats } from '../src/terrain.js';\nimport { NEW_TO_HEIGHT } from '../src/match.js';"),
("if (Math.abs(ROUTE_KM - walkKm(TREKS.find((t) => t.id === 'hampta'))) > 0.75) throw new Error('Hampta: drawn route and day table disagree on distance');",
 """if (ROUTE_KM !== walkKm(TREKS.find((t) => t.id === 'hampta'))) throw new Error('Hampta: the scrubber ends at ' + ROUTE_KM + ' km but the day rows add up to ' + walkKm(TREKS.find((t) => t.id === 'hampta')));
if (Math.abs(ROUTE_DRAWN_KM - ROUTE_KM) > 0.75) throw new Error('Hampta: drawn route and day table disagree on distance');
hs.forEach((d, i) => { if (Math.abs(d.drawn - d.km) > 1.25) throw new Error(`Hampta day ${i + 1}: drawn ${d.drawn.toFixed(1)} km, stated ${d.km} km`); });
// Sleeping height: recompute each trek's largest rise straight from the rows and compare with what the page will say.
for (const t of TREKS) {
  let max = 0, at = 0;
  for (let i = 1; i < t.days.length; i++) { const g = t.days[i].camp - t.days[i - 1].camp; if (t.days[i].camp > 3000 && g > max) { max = g; at = i + 1; } }
  const notes = heightNotes(t);
  const said = notes.join(' ');
  if (max > 0 && !said.includes(`${num(max)} m, on night ${at}`)) throw new Error(`${t.name}: largest sleeping rise is ${max} m on night ${at}, and the page does not say so`);
  if (max > 500 && !notes.some((n) => n.startsWith(`Night ${at}, at`) && n.includes(`${num(max)} m higher`))) throw new Error(`${t.name}: night ${at} rises ${max} m and has no note`);
  if (max <= 500 && notes.some((n) => n.startsWith('Night '))) throw new Error(`${t.name}: a night is flagged that the rows do not show`);
  for (let i = 1; i < t.days.length; i++) { const g = t.days[i].camp - t.days[i - 1].camp; if (t.days[i].camp > 3000 && g > 500 && !notes.some((n) => n.startsWith(`Night ${i + 1}, at`))) throw new Error(`${t.name}: night ${i + 1} rises ${g} m and is not named`); }
}"""),
(re.compile(r"  const heightList = hn\.length \? hn\.map\(\(n\) => `<li>\$\{n\}</li>`\)\.join\(''\) : '[^\n]*\n"), "  const heightList = hn.map((n) => `<li>${n}</li>`).join('');\n"),
("<div><dt>Highest point</dt><dd>${num(t.maxAlt)} m</dd></div>", "<div><dt>Highest point</dt><dd>about ${num(t.maxAlt)} m</dd></div>"),
("  routeKm: kmf(walkKm(TREKS.find((t) => t.id === 'hampta'))),", "  routeKm: kmf(walkKm(TREKS.find((t) => t.id === 'hampta'))),\n  newToHeight: num(NEW_TO_HEIGHT) + ' m',\n  gentlest: [...TREKS].sort((x, y) => x.grade - y.grade || x.maxAlt - y.maxAlt)[0].name,"),
("if (/\\u2014/.test(html)) throw new Error('em-dash in page');", "if (/\\u2014/.test(html)) throw new Error('em-dash in page');\nif (/no night (on this route )?is more than/i.test(html)) throw new Error('a blanket sleeping-height sentence is back in the page');"),
])
