// The scoring model. Everything the page says about a trek comes out of
// this file, so the reasons can never drift from the ranking.
import { TREKS, MONTHS_LONG, FITNESS, fmtM, fmtDate, highCamp, heightNotes } from './treks.js';

export const DEFAULT_RULES = { travelDays: 2, maxStep: 2000, sleepGuide: 500 };
// Height carries the most weight: on a trek it is the part that can hurt you.
export const WEIGHTS = { altitude: 30, fitness: 25, time: 20, season: 15, cold: 10 };
// A trek whose highest camp is at or below this stays open to someone with no height
// experience, as a "first step" with conditions. Higher camps do not.
export const FIRST_CAMP = 3500;
export const BIG_STEP = 1500; // above this the fit shown is capped
export const CAP_BIG = 75;
export const CAP_FIRST = 60;
export const NEW_TO_HEIGHT = 3000; // anyone whose highest is below this gets the full health note
export const EXPERT_GRADE = 4; // a route at this grade is never a first multi-day trek
export const STRETCH_GRADE = 2; // being one fitness step short is accepted only up to this grade

const SHOULDER = {
  3: 'deep snow still lies on the upper trail',
  5: 'the pass still holds a lot of snow',
  6: 'it is warm and hazy before the rains',
  7: 'it is monsoon: wet trail, cloud and few views',
  8: 'it is monsoon: wet trail, cloud and few views',
  9: 'the rains are only just ending',
  10: 'nights are hard-frozen and first snow is possible',
  11: 'days are short and nights are well below freezing',
};

function altitudePoints(step, maxStep) {
  if (step <= 300) return 26;
  if (step <= 1000) return 30;
  if (step <= maxStep) return Math.round(30 - 22 * ((step - 1000) / Math.max(1, maxStep - 1000)));
  return 6;
}

export function score(a, rules = DEFAULT_RULES) {
  const month = MONTHS_LONG[a.month - 1];
  const out = TREKS.map((t) => {
    const no = [];
    const parts = [];
    const step = t.maxAlt - a.highest;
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

    if (!inSeason) {
      no.push({ k: 'season', text: `Out of season. We do not run it in ${month}. It runs ${listRuns(t.season)}.` });
    }
    if (a.days < need) {
      no.push({ k: 'time', text: `Too long for your leave. It needs ${need} days (${t.days.length} on the trek, ${rules.travelDays} getting to ${t.meet} and home${early ? `, and 1 for the early night at ${t.meet} that a first time at height needs` : ''}). You have ${a.days}.` });
    }
    if (overCap && !lowCamp) {
      const enough = Math.ceil((t.maxAlt - rules.maxStep) / 100) * 100;
      no.push({ k: 'altitude', text: `Altitude jump too large. It tops out at ${fmtM(t.maxAlt)} and its highest camp is at ${fmtM(top)}. That is ${fmtM(step)} above your highest so far, and we cap a step at ${fmtM(rules.maxStep)} when the camps are above ${fmtM(FIRST_CAMP)}. A trek that takes you to ${fmtM(enough)} first would change this.` });
    }
    if (!a.trekked && t.grade >= EXPERT_GRADE) {
      no.push({ k: 'experience', text: `Not a first trek. ${t.name} is graded ${t.gradeName.toLowerCase()}: ${t.days.length} days on the trail to ${fmtM(t.maxAlt)}. We take people on it once they have finished a trek of three days or more.` });
    }
    if (fd <= -2) {
      no.push({ k: 'fitness', text: `Fitness gap. This one needs "${needFit}". That is two steps above where you are today. Reaching ${t.grade > STRETCH_GRADE ? 'it' : 'the step below it'} would change this.` });
    } else if (fd === -1 && t.grade > STRETCH_GRADE) {
      no.push({ k: 'fitness', text: `Fitness gap. A route graded ${t.gradeName.toLowerCase()} needs its full fitness level: "${needFit}". That is one step above where you are today. Reaching it would change this.` });
    } else if (fd === -1 && lowCamp) {
      no.push({ k: 'fitness', text: `Two stretches at once. This would be your first time at height, and the route also needs "${needFit}", one step above where you are today. Reaching that step would change this.` });
    }
    const inMonth = t.departures.filter(([d]) => Number(d.slice(5, 7)) === a.month);
    const room = inMonth.filter(([, left]) => left >= a.group);
    if (inSeason && inMonth.length && !room.length) {
      const most = inMonth.reduce((x, y) => (y[1] > x[1] ? y : x));
      no.push({ k: 'group', text: `No room for ${a.group} in ${month}. The ${fmtDate(most[0])} departure has ${most[1]} ${most[1] === 1 ? 'place' : 'places'} left.` });
    }
    if (inSeason && !inMonth.length) {
      no.push({ k: 'season', text: `No fixed departure in ${month} this year, though the route is open.` });
    }

    // altitude
    parts.push({ k: 'altitude', label: 'Altitude', max: WEIGHTS.altitude, pts: altitudePoints(step, rules.maxStep),
      why: step <= 0 ? `Tops out at ${fmtM(t.maxAlt)}, no higher than you have already been.`
        : step <= 300 ? `Tops out at ${fmtM(t.maxAlt)}, close to your highest so far.`
        : step <= 1000 ? `${fmtM(t.maxAlt)} is a sensible next step: ${fmtM(step)} above your highest so far.`
        : step <= BIG_STEP ? `${fmtM(t.maxAlt)} is a real step up: ${fmtM(step)} above your highest so far. Expect to feel it, and tell a leader how you slept.`
        : !overCap ? `${fmtM(t.maxAlt)} is a large step: ${fmtM(step)} above your highest so far. Possible, but go slowly, and talk to your doctor and to a leader before you commit.`
        : `${fmtM(t.maxAlt)} is ${fmtM(step)} above anywhere you have been. It stays on the list only because its highest camp is ${fmtM(top)}.` });
    // fitness
    parts.push({ k: 'fitness', label: 'Fitness', max: WEIGHTS.fitness, pts: fd >= 1 ? 25 : fd === 0 ? 19 : 6,
      why: fd >= 2 ? 'Well within your fitness. You may find it easy.'
        : fd === 1 ? 'Comfortably within your fitness, with something in reserve.'
        : fd === 0 ? 'Matches your fitness today. Keep training until you leave.'
        : `A stretch. Get to "${needFit}" at least six weeks before the departure.` });
    // time
    const spare = a.days - need;
    parts.push({ k: 'time', label: 'Leave', max: WEIGHTS.time, pts: spare >= 1 ? 20 : spare === 0 ? 12 : 0,
      why: spare >= 1 ? `Needs ${need} of your ${a.days} days${early ? `, counting the early night at ${t.meet}` : ''}, leaving ${spare} spare for weather or a late train.`
        : spare === 0 ? `Uses all ${a.days} of your days${early ? `, counting the early night at ${t.meet}` : ''}. One landslide on the road and you are late back.`
        : `Needs ${need} days. You have ${a.days}.` });
    // season
    if (inSeason) {
      const best = t.best.includes(a.month);
      parts.push({ k: 'season', label: 'Month', max: WEIGHTS.season, pts: best ? 15 : 8,
        why: best ? `${month} is one of its best months.` : `It runs in ${month}, but ${SHOULDER[a.month] || 'it is a shoulder month'}.` });
    }
    // cold
    if (inSeason) {
      const low = t.nightLow[a.month];
      const needCold = low > 0 ? 1 : low >= -5 ? 2 : 3;
      const gap = needCold - a.cold;
      parts.push({ k: 'cold', label: 'Cold nights', max: WEIGHTS.cold, pts: gap <= 0 ? 10 : gap === 1 ? 4 : 0,
        why: gap <= 0 ? `Nights at the high camp are about ${temp(low)} in ${month}. That is inside what you said is fine.`
          : `Nights at the high camp drop to about ${temp(low)} in ${month}. That is colder than you asked for.` });
    }

    const raw = parts.reduce((s, p) => s + p.pts, 0);
    const cap = firstStep ? CAP_FIRST : step > BIG_STEP ? CAP_BIG : 100;
    const total = Math.min(raw, cap);
    const capNote = total < raw
      ? (firstStep ? `The points add up to ${raw}. The fit shown stops at ${CAP_FIRST} because this would be your first time at height.`
        : `The points add up to ${raw}. The fit shown stops at ${CAP_BIG} because the step in height is more than ${fmtM(BIG_STEP)}.`)
      : '';

    // what this trek's own day table says about height, plus what the visitor's step adds
    const notes = heightNotes(t, rules.sleepGuide);
    if (firstStep) {
      notes.unshift(`A first step, with conditions. You would go ${fmtM(step)} higher than you have slept or walked. We take first-timers here because nobody sleeps above ${fmtM(top)}. The conditions: reach ${t.meet} a day early and sleep there (that night is counted in the ${need} days this needs), and speak to a leader before the place is confirmed. If you have a heart or lung condition, talk to a doctor before you ask for a place. The symptoms to report, and what happens if they get worse, are in the note above this list.`);
    } else if (step > 1300 && !overCap) {
      notes.unshift(`You would go ${fmtM(step)} higher than you have slept or walked. A headache and poor sleep are common at ${fmtM(top)}. Tell a leader early. Going down is always an option and never a failure.`);
    }

    return { trek: t, no, parts, total, raw, capNote, need, step, firstStep, dep: room[0] || null, deps: room, notes };
  });
  // Best fit first. Equal fits go to the easier grade, then the lower top.
  const fits = out.filter((r) => !r.no.length).sort((x, y) => y.total - x.total || x.trek.grade - y.trek.grade || x.trek.maxAlt - y.trek.maxAlt);
  const outs = out.filter((r) => r.no.length).sort((x, y) => x.no.length - y.no.length || y.total - x.total);
  // Someone who has not trekked is pointed at the best lower-graded trek that does fit, as the way in.
  const way = fits.find((r) => r.trek.grade < EXPERT_GRADE);
  outs.forEach((r) => { const n = r.no.find((x) => x.k === 'experience'); if (n && way) n.text += ` ${way.trek.name} fits you now and would count.`; });
  return { fits, outs };
}

// When nothing fits: find one change that does produce a fit, by trying it through score().
// Only the month, the leave and the group size are ever changed. Height and fitness are facts
// about the visitor, so they are never altered to make a trek appear.
export function suggest(a, rules = DEFAULT_RULES) {
  const ok = (b) => score(b, rules).fits.length > 0;
  const month = (m) => MONTHS_LONG[m - 1];
  for (let d = a.days + 1; d <= 21; d++) if (ok({ ...a, days: d })) return { change: { days: d }, label: `Try ${d} days of leave` };
  const near = [...Array(12).keys()].map((i) => i + 1).filter((m) => m !== a.month).sort((x, y) => Math.abs(x - a.month) - Math.abs(y - a.month) || x - y);
  for (const m of near) if (ok({ ...a, month: m })) return { change: { month: m }, label: `Show me ${month(m)} instead` };
  for (let g = a.group - 1; g >= 1; g--) if (ok({ ...a, group: g })) return { change: { group: g }, label: `Try a group of ${g}` };
  for (const m of near) for (let d = a.days + 1; d <= 21; d++) if (ok({ ...a, month: m, days: d })) return { change: { month: m, days: d }, label: `Show me ${month(m)} with ${d} days of leave` };
  for (const m of near) for (let d = a.days; d <= 21; d++) for (let g = a.group - 1; g >= 1; g--) if (ok({ ...a, month: m, days: d, group: g })) return { change: { month: m, days: d, group: g }, label: `Show me ${month(m)}, ${d} days, group of ${g}` };
  return null; // nothing the visitor can change on this form helps: the page offers a call with a leader instead
}

// Why nothing fits, in one sentence, from the exclusions themselves.
export function whyEmpty(a, res, rules = DEFAULT_RULES) {
  const month = MONTHS_LONG[a.month - 1];
  const count = (k) => res.outs.filter((r) => r.no.some((n) => n.k === k)).length;
  if (!TREKS.some((t) => t.season.includes(a.month))) return `We do not run any trek in ${month}. The high camps are under snow and the days are too short. The season is March to November.`;
  const open = res.outs.filter((r) => r.trek.season.includes(a.month));
  if (open.length && open.every((r) => r.no.some((n) => n.k === 'time'))) {
    const need = Math.min(...open.map((r) => r.need));
    return `The shortest trek that runs in ${month} needs ${need} days door to door, including ${rules.travelDays} travel days. You have ${a.days}.`;
  }
  if (count('group') && open.every((r) => r.no.some((n) => n.k === 'group' || n.k === 'time'))) return `No ${month} departure has room for ${a.group}, or enough days. The reasons are listed against each trek below.`;
  return `Every trek that runs in ${month} is ruled out by height, fitness, leave or group size. The reason is printed against each one below.`;
}

function temp(c) { return (c > 0 ? '+' : c < 0 ? '\u2212' : '') + Math.abs(c) + ' \u00b0C'; }

export function listRuns(season) {
  // [3,4,5,6,9,10,11] -> "March to June and September to November"
  const runs = [];
  let s = season[0], p = season[0];
  for (let i = 1; i <= season.length; i++) {
    const m = season[i];
    if (m !== p + 1) { runs.push(s === p ? MONTHS_LONG[s - 1] : `${MONTHS_LONG[s - 1]} to ${MONTHS_LONG[p - 1]}`); s = m; }
    p = m;
  }
  return runs.join(' and ');
}

// One line for the result: the strongest reason, and the weakest if it is weak.
export function headline(r) {
  if (r.firstStep) return 'A first step, with conditions. Read the note on height below before you ask for a place.';
  const sorted = [...r.parts].sort((a, b) => b.pts / b.max - a.pts / a.max || b.max - a.max);
  const weak = sorted[sorted.length - 1];
  const good = sorted[0];
  return weak.pts / weak.max < 0.6 ? `${good.why} Watch: ${lower(weak.why)}` : good.why;
}
function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
