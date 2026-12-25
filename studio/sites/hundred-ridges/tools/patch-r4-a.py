import re
def patch(path, pairs):
    s = open(path).read()
    for a, b in pairs:
        assert a in s, (path, a[:90])
        s = s.replace(a, b)
    open(path, 'w').write(s)
    print('patched', path)

# ---- 1. sleeping rise: the plain largest rise between any two nights, and the one above 3,000 m ----
s = open('src/treks.js').read()
a = s.index('// One line every trek carries')
b = s.index('// What a trek\'s own day table says about height')
s = s[:a] + r'''// The largest rise between two consecutive trek nights, at any height: { rise, night, camp }.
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
''' + s[b:]
open('src/treks.js', 'w').write(s); print('patched src/treks.js')

s = open('scripts/build-page.mjs').read()
a = s.index('// Sleeping height: recompute each trek')
b = s.index('}\n', s.index("is not named`); }", a)) + 2
s = s[:a] + r'''// Sleeping height: recount both figures for every trek straight from the day table, with code that
// shares nothing with src/treks.js, and compare with the sentences the page will print.
export const RISES = {};
for (const t of TREKS) {
  const camps = t.days.map((d) => d.camp);
  let any = 0, anyNight = 0, high = 0, highNight = 0;
  for (let i = 1; i < camps.length; i++) {
    const g = camps[i] - camps[i - 1];
    if (g > any) { any = g; anyNight = i + 1; }
    if (camps[i] > 3000 && g > high) { high = g; highNight = i + 1; }
  }
  const firstUp = camps[0] - t.meetAlt;
  const notes = heightNotes(t);
  const said = notes[0];
  RISES[t.id] = { any, anyNight, high, highNight, firstUp };
  const m1 = /Largest rise between two nights: ([\d,]+) m, on night (\d+)/.exec(said);
  if (!m1 || Number(m1[1].replace(/,/g, '')) !== any || Number(m1[2]) !== anyNight) throw new Error(`${t.name}: largest rise between two nights is ${any} m on night ${anyNight}; the page says "${said}"`);
  const m2 = /Largest rise to a camp above 3,000 m: ([\d,]+) m, on night (\d+)/.exec(said);
  if (high !== any || highNight !== anyNight) { if (!m2 || Number(m2[1].replace(/,/g, '')) !== high || Number(m2[2]) !== highNight) throw new Error(`${t.name}: largest rise above 3,000 m is ${high} m on night ${highNight}; the page says "${said}"`); }
  else if (m2) throw new Error(`${t.name}: a second figure is printed that the rows do not need`);
  const m3 = /The first night, at [\d,]+ m, is ([\d,]+) m above/.exec(said);
  if (firstUp > 0 && (!m3 || Number(m3[1].replace(/,/g, '')) !== firstUp)) throw new Error(`${t.name}: first night is ${firstUp} m above the meeting town; the page says "${said}"`);
  if ((high > 500) !== /more than the 500 m a night/.test(said)) throw new Error(`${t.name}: the over-the-guide sentence disagrees with ${high} m`);
  for (let i = 1; i < camps.length; i++) {
    const g = camps[i] - camps[i - 1], named = notes.find((n) => n.startsWith(`Night ${i + 1}, at`));
    if (camps[i] > 3000 && g > 500) { if (!named || !named.includes(`is ${num(g)} m higher`)) throw new Error(`${t.name}: night ${i + 1} rises ${g} m and is not named with that figure`); }
    else if (named) throw new Error(`${t.name}: night ${i + 1} is flagged and the rows do not show it`);
  }
}
const overRoutes = Object.values(RISES).filter((r) => r.high > 500).length;
''' + s[b:]
assert "const overCount = NUMW[TREKS.filter((t) => heightNotes(t).some((n) => /^Night/.test(n))).length];" in s
s = s.replace("const overCount = NUMW[TREKS.filter((t) => heightNotes(t).some((n) => /^Night/.test(n))).length];", "const overCount = NUMW[overRoutes];\nif (overRoutes !== TREKS.filter((t) => heightNotes(t).some((n) => /^Night/.test(n))).length) throw new Error('count of routes over the guide disagrees');")
s = s.replace("export const RISES = {};", "const RISES = {};")
s = s.replace("writeFileSync(join(here, '..', 'index.html'), html);", "writeFileSync(join(here, '..', 'index.html'), html);\nconsole.log('largest rises, recounted from the rows:', TREKS.map((t) => `${t.id} ${RISES[t.id].any} (night ${RISES[t.id].anyNight})` + (RISES[t.id].high !== RISES[t.id].any ? `, above 3,000 m ${RISES[t.id].high} (night ${RISES[t.id].highNight})` : '')).join('; '));")
open('scripts/build-page.mjs', 'w').write(s); print('patched build')

# ---- 2. trekking experience ----
patch('src/match.js', [
("export const STRETCH_GRADE = 2;", "export const EXPERT_GRADE = 4; // a route at this grade is never a first multi-day trek\nexport const STRETCH_GRADE = 2;"),
("    if (fd <= -2) {", """    if (!a.trekked && t.grade >= EXPERT_GRADE) {
      no.push({ k: 'experience', text: `Not a first trek. ${t.name} is graded ${t.gradeName.toLowerCase()}: ${t.days.length} days on the trail to ${fmtM(t.maxAlt)}. We take people on it once they have finished a trek of three days or more.` });
    }
    if (fd <= -2) {"""),
("  const outs = out.filter((r) => r.no.length).sort((x, y) => x.no.length - y.no.length || y.total - x.total);",
 """  const outs = out.filter((r) => r.no.length).sort((x, y) => x.no.length - y.no.length || y.total - x.total);
  // Someone who has not trekked is pointed at the best lower-graded trek that does fit, as the way in.
  const way = fits.find((r) => r.trek.grade < EXPERT_GRADE);
  outs.forEach((r) => { const n = r.no.find((x) => x.k === 'experience'); if (n && way) n.text += ` ${way.trek.name} fits you now and would count.`; });"""),
])
patch('src/main.js', [
("    cold: Number(fd.get('cold')) || 2,\n  };", "    cold: Number(fd.get('cold')) || 2,\n    trekked: fd.get('trekked') === '1',\n  };"),
("  if (o.highest != null) { if (altSlider)", "  if (o.trekked != null) put('trekked', o.trekked ? 1 : 0);\n  if (o.highest != null) { if (altSlider)"),
("fitness: 'See the day table' };", "fitness: 'See the day table', experience: 'See the day table' };"),
("Highest slept or walked: ${a.highest === 0", "${a.trekked ? 'Has finished a trek of three days or more' : 'Has not finished a trek of three days or more'}. Highest slept or walked: ${a.highest === 0"),
])
patch('scripts/page.tpl', [
("""          <div class="q">
            <div class="pk-slider" id="alt-slider">""", """          <fieldset class="q">
            <legend>Have you finished a trek of three days or more?</legend>
            <div class="seg seg--two">
              <label class="seg__cell"><input type="radio" name="trekked" value="0" checked><span>Not yet</span></label>
              <label class="seg__cell"><input type="radio" name="trekked" value="1"><span>Yes</span></label>
            </div>
            <p class="hint">Carrying a pack and sleeping out, anywhere. Our two demanding routes are not offered as a first trek.</p>
          </fieldset>

          <div class="q">
            <div class="pk-slider" id="alt-slider">"""),
("{{overCount}} of our six routes go over that on one night, because", "{{overCount}} of our six routes go over that on at least one night after the first, because"),
("Answer six questions.", "Answer seven questions."),
("Being one fitness step short is accepted only on the two easier grades.", "Being one fitness step short is accepted only on the two easier grades. The two demanding routes are not offered to anyone who has not finished a trek of three days or more."),
])
s = open('src/main.js').read()
s = s.replace("{ label: 'Answer six questions', href: '#match' }", "{ label: 'Answer seven questions', href: '#match' }")
open('src/main.js', 'w').write(s)
css = open('styles/main.css').read()
css += """
/* round 4 */
.seg--two { grid-template-columns: repeat(2, minmax(0, 1fr)); max-width: 16rem; }
"""
open('styles/main.css', 'w').write(css)

# ---- grid test: the new question, and two named people who must never get a grade 4 trek ----
patch('tools/grid-test.mjs', [
("for (let cold = 1; cold <= 3; cold++) {\n    const a = { month, days, group, fitness, highest, cold };", "for (let cold = 1; cold <= 3; cold++) for (const trekked of [false, true]) {\n    const a = { month, days, group, fitness, highest, cold, trekked };"),
("    if (res.fits.length) continue;", "    if (!trekked && res.fits.some((r) => r.trek.grade >= 4)) throw new Error('a grade 4 trek offered to someone who has not trekked: ' + JSON.stringify(a));\n    if (res.fits.length) continue;"),
("    if ('highest' in s.change || 'fitness' in s.change)", "    if ('highest' in s.change || 'fitness' in s.change || 'trekked' in s.change)"),
("if (badFix) {", """// Named people who must never be offered a grade 4 trek.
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
if (badFix) {"""),
])
