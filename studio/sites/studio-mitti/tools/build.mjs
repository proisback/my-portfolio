// Writes ../index.html. Run: node sites/studio-mitti/tools/build.mjs
// All copy lives in this file. The drawings and the default estimate are
// computed here so that every word and number is in the HTML before any
// JavaScript runs in the browser.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { sectionSVG } from './section.mjs';
import { planSVG, planArea } from './plan.mjs';
import { DEFAULTS, TYPES, FINISHES, CITIES, PARTS, estimate, inr, inrWords, AREA_MIN, AREA_MAX } from '../src/estimate.js';
import { sunState, clock, COURT_M, westWindow } from '../src/sun.js';

const here = dirname(fileURLToPath(import.meta.url));

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */
const R = (x, y, w, d, name, court = false) => ({ x, y, w, d, name, court });
const PROJECTS = [
  {
    no: '24-03', name: 'Kere Mane', place: 'Kanakapura Road, Bengaluru', year: 2024, type: 'New home', north: 12, entry: { room: 0, side: 'left', at: 0.3 },
    text: 'A house for a family of five beside a seasonal tank. Eight rooms wrap one courtyard, so nobody walks through a bedroom to reach the kitchen. The earth for the walls came out of the rainwater sump. Built in 15 months, two of them lost to a long monsoon.',
    facts: [['Walls', 'Rammed earth, 450 mm'], ['Roof', 'Reclaimed teak, clay tile'], ['On site', '15 months']],
    rooms: [R(0, 0, 7, 5, 'Living'), R(7, 0, 5, 5, 'Dining'), R(12, 0, 4, 5, 'Kitchen'), R(0, 5, 5, 5, 'Bed'), R(5, 5, 6, 5, 'Court', true), R(11, 5, 5, 5, 'Study'), R(0, 10, 7.5, 4, 'Bed'), R(7.5, 10, 2.5, 4, 'Bath'), R(10, 10, 6, 4, 'Bed')],
    walls: [[3, 6], [6, 7], [7, 8]],
  },
  {
    no: '23-06', name: 'House on a Ragi Field', place: 'Doddaballapur', year: 2023, type: 'New home', north: -24, entry: { room: 0, side: 'top', at: 0.25 }, walls: [[0, 3], [1, 3]],
    text: 'A weekend house that became a full-time one. The courtyard sits on the west side, behind a garden wall, where it takes the afternoon sun instead of the bedrooms. One long living room faces the field, and a hall off the courtyard reaches both bedrooms and the bathroom. The owners sieved part of the soil themselves.',
    facts: [['Walls', 'Rammed earth, 450 mm'], ['Floors', 'Kota stone and red oxide'], ['On site', '12 months']],
    rooms: [R(0, 0, 8, 5, 'Living'), R(8, 0, 6, 5, 'Kitchen'), R(0, 5, 5, 8, 'Court', true), R(5, 5, 9, 3.4, 'Bed'), R(5, 8.4, 9, 2, 'Hall'), R(5, 10.4, 3.5, 2.6, 'Bath'), R(8.5, 10.4, 5.5, 2.6, 'Bed')],
  },
  {
    no: '23-02', name: 'Thotti Mane, restored', place: 'Basavanagudi, Bengaluru', year: 2023, type: 'Renovation', north: 0, entry: { room: 1, side: 'top' },
    text: 'An eighty-year-old courtyard house with a leaking roof and cement plaster that was holding damp in the walls. We stripped the cement, replastered in lime, re-laid the roof on its original rafters and replaced eleven of them. The plan did not change. That was the point.',
    facts: [['Plaster', 'Lime, three coats, all rooms'], ['Roof', 'Original rafters, 11 replaced'], ['On site', '9 months']],
    rooms: [R(0, 0, 6, 5, 'Hall'), R(6, 0, 6, 5, 'Verandah'), R(12, 0, 6, 5, 'Office'), R(0, 5, 6, 6, 'Bed'), R(6, 5, 6, 6, 'Thotti', true), R(12, 5, 6, 6, 'Bed'), R(0, 11, 6, 5, 'Kitchen'), R(6, 11, 6, 5, 'Dining'), R(12, 11, 3.5, 5, 'Bath'), R(15.5, 11, 2.5, 5, 'Store')],
  },
  {
    no: '22-05', name: 'Sampige House', place: 'Malleshwaram, Bengaluru', year: 2022, type: 'Renovation', north: 40, entry: { room: 0, side: 'top', at: 0.25 }, party: ['left', 'right'],
    text: 'A narrow 1960s house between two taller neighbours. We cut a small light court into the middle of the plan and opened the dark rooms on either side onto it. Two walls were rebuilt in rammed earth, the rest kept and lime plastered.',
    facts: [['New work', 'Light court, two earth walls'], ['Kept', 'Roof slab, front rooms'], ['On site', '7 months']],
    rooms: [R(0, 0, 10, 4.5, 'Living'), R(0, 4.5, 3.5, 4, 'Kitchen'), R(3.5, 4.5, 4, 4, 'Court', true), R(7.5, 4.5, 2.5, 4, 'Bath'), R(0, 8.5, 5.5, 4.5, 'Bed'), R(5.5, 8.5, 4.5, 4.5, 'Bed')],
    walls: [[4, 5]],
  },
  {
    no: '21-04', name: "Weaver's Studio and Home", place: 'Channapatna', year: 2021, type: 'New home', north: -8, entry: { room: 3, side: 'top', at: 0.7 },
    text: 'Half workshop, half house, for a textile designer and her two looms. The studio is one tall room with north light. A courtyard separates work from home, so the day has an end. Timber for the loom platform came from the old house on the plot.',
    facts: [['Walls', 'Rammed earth, 450 mm'], ['Studio', '8 by 10 m, north light'], ['On site', '13 months']],
    rooms: [R(0, 0, 8, 10, 'Studio'), R(8, 0, 4, 6, 'Court', true), R(8, 6, 4, 4, 'Kitchen'), R(12, 0, 7, 5, 'Living'), R(12, 5, 4, 5, 'Bed'), R(16, 5, 3, 5, 'Bath')],
  },
  {
    no: '24-07', name: 'Flat on 4th Main', place: 'Indiranagar, Bengaluru', year: 2024, type: 'Interiors only', north: 90, entry: { room: 0, side: 'left', at: 0.75 },
    text: 'No earth walls here: the structure is a concrete apartment block. We took the flat back to its shell, plastered every wall in lime, laid stone floors and built all the joinery from reclaimed teak. It shows what the materials do even when the building is not ours.',
    facts: [['Plaster', 'Lime, on existing block walls'], ['Joinery', 'Reclaimed teak throughout'], ['On site', '4 months']],
    rooms: [R(0, 0, 7, 5.5, 'Living'), R(7, 0, 5, 3.5, 'Kitchen'), R(7, 3.5, 5, 2, 'Hall'), R(0, 5.5, 4.5, 4.5, 'Bed'), R(4.5, 5.5, 3, 4.5, 'Bath'), R(7.5, 5.5, 4.5, 4.5, 'Bed')],
  },
];

const projectRows = PROJECTS.map((p, i) => {
  const area = inr(planArea(p));
  const id = `pj${i}`;
  return `
        <li class="index__item">
          <details class="row" name="project" data-name="${p.name}" data-place="${p.place}, ${p.year}"${i === 0 ? ' open' : ''}>
            <summary class="row__sum">
              <span class="row__no">${p.no}</span>
              <span class="row__thumb">${planSVG(p, { id: id + 't' })}</span>
              <span class="row__name">${p.name}</span>
              <span class="row__place">${p.place}</span>
              <span class="row__year">${p.year}</span>
              <span class="row__area">${area} sq ft</span>
              <span class="row__type">${p.type}</span>
              <span class="row__mark" aria-hidden="true"></span>
            </summary>
            <div class="row__body pk-acc-body">
              <figure class="row__plan">${planSVG(p, { large: true, id: id + 'l' })}<figcaption>Ground floor plan, drawn from the room list. The arrow marks the front door.</figcaption></figure>
              <div class="row__text">
                <p>${p.text}</p>
                <dl class="spec">${p.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
              </div>
            </div>
          </details>
        </li>`;
}).join('');

/* ------------------------------------------------------------------ */
/* Section captions                                                    */
/* ------------------------------------------------------------------ */
const tip = (word, text) => `<button type="button" class="term" data-pk-tip="${text}">${word}</button>`;
// The west wall sentence is computed, not typed: it comes from the geometry that draws the light.
const WW = westWindow();
const hm = (t) => { const m = Math.round((t * 60) / 5) * 5; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const WEST_LINE = WW
  ? `The west rooms sit behind a verandah. Low morning sun slips under its eave from about ${hm(WW.from)} to ${hm(WW.to)} and reaches the foot of that wall and its doorway, ${WW.max.toFixed(1)} m of it at most. For the rest of the day the wall is in shade.`
  : 'The west rooms sit behind a verandah, and direct sun does not reach their wall at any hour.';
const STEPS = [
  ['Stone plinth', 'First, keep the earth dry.', 'The house stands on a granite rubble ' + tip('plinth', 'The raised stone base a wall stands on, which keeps it clear of wet ground.') + ', 600 mm clear of the ground. Dense stone draws up very little water, and a damp-proof course on top stops the rest, so monsoon splash and rising damp end here, well below the first lift of earth. Every problem people fear in a mud wall starts with water at its foot. So that is where we spend the stone.'],
  ['Rammed-earth walls', 'Walls made from the plot.', 'Soil dug for the foundations is sieved, mixed with a small share of lime or cement, depending on the soil test, and rammed in 150 mm lifts inside steel formwork. The wall that comes out is 450 mm thick and carries the roof on its own, with no concrete columns. You can read each lift as a faint line, like strata in a cutting.'],
  ['Lime plaster', 'A finish that lets the wall breathe.', 'Inside, three coats of lime plaster, 20 mm in all. Lime lets moisture pass through instead of trapping it, so rooms do not smell damp in July. It is also soft enough to repair. A chipped corner is an afternoon for any mason, not a rebuild.'],
  ['Timber roof', 'Old timber, new roof.', 'Rafters and floor joists are reclaimed teak and other old hardwoods from demolished Bengaluru houses, checked, de-nailed and re-sawn. Clay tiles sit on top. The eaves run 800 mm past the wall, so rain rarely reaches the earth face at all.'],
  ['Courtyard and planting', 'One room has no roof.', 'The courtyard is six metres from wall to wall. A verandah takes the first metre and a half, and the rest is paved and open to the sky between the eaves. Every room opens onto it, which gives every room light and air from two sides. A champaka tree, planted well grown, starts to shade the paving within a few summers, and the stone basin takes the first roof water of the season.'],
  ['Sun and shade', 'Why it stays cool.', 'Follow the sun across the section. The paving takes direct sun for a few hours either side of noon. ' + WEST_LINE + ' The courtyard wall of the east wing has no verandah and takes the afternoon sun, and 450 mm of earth is slow to pass it on: the warmth reaches the room after dark. Warm air rises out of the courtyard and pulls cooler air through the rooms. Drag the time under the drawing and read the three figures.'],
];

const stepsHTML = STEPS.map(([tag, head, body], i) => `
          <li class="step" data-step="${i}">
            <p class="step__tag"><span>Layer ${i + 1} of 6</span> ${tag}</p>
            <h3 class="step__head">${head}</h3>
            <p>${body}</p>
          </li>`).join('');

/* ------------------------------------------------------------------ */
/* Estimator defaults                                                  */
/* ------------------------------------------------------------------ */
const INPUT = { area: 2400, type: 'new', finish: 1, city: 'metro' };
const E = estimate(INPUT);
const FINISH_NOTES = {
  new: [
    'Lime plaster inside, exposed earth outside, kota stone floors, new sal joinery.',
    'Adds reclaimed teak doors and windows, a tiled timber roof on trusses, built-in seats and shelves.',
    'Adds hand-cut stone floors, salvaged period joinery, polished lime bathrooms and a finished garden.',
  ],
  reno: [
    'Cement plaster stripped and redone in lime, roof repaired where it leaks, floors kept and cleaned.',
    'Adds re-laid floors in kota stone, reclaimed teak doors and windows, new wiring and plumbing throughout.',
    'Adds a rebuilt roof on the old rafters, hand-cut stone floors, salvaged period joinery and polished lime bathrooms.',
  ],
  interiors: [
    'Lime plaster on the existing walls, kota stone floors, plain sal shelves and wardrobes.',
    'Adds reclaimed teak joinery throughout, built-in seats and a fitted kitchen.',
    'Adds hand-cut stone floors, salvaged period doors, polished lime bathrooms and made-to-order furniture.',
  ],
};
const SUN0 = 10.5;
const S0 = sunState(SUN0);

const num = (k, v, label, extra = '') => `<input class="cell" type="number" inputmode="decimal" data-k="${k}" value="${v}" aria-label="${label}"${extra}>`;

const ratesRows = Object.entries(TYPES).map(([k, label]) => `
                <tr><th scope="row">${label}</th>${DEFAULTS.rates[k].map((v, i) => `<td>${num(`rates.${k}.${i}`, v, `${label}, ${FINISHES[i]} finish, rupees per square foot`, ' min="1" step="50"')}</td>`).join('')}</tr>`).join('');
const splitRows = Object.entries(TYPES).map(([k, label]) => `
                <tr><th scope="row">${label}</th>${DEFAULTS.split[k].map((v, i) => `<td>${num(`split.${k}.${i}`, v, `${label}, ${PARTS[i][1]} share in percent`, ' min="0" max="100" step="1"')}</td>`).join('')}</tr>`).join('');
const timeRows = Object.entries(TYPES).map(([k, label]) => `
                <tr><th scope="row">${label}</th><td>${num(`time.${k}.base`, DEFAULTS.time[k].base, `${label}, base months`, ' min="0" step="0.5"')}</td><td>${num(`time.${k}.per`, DEFAULTS.time[k].per, `${label}, extra months per 1,000 square feet`, ' min="0" step="0.1"')}</td></tr>`).join('');

const legend = E.parts.map((p) => `
                <li class="legend__item" data-part="${p.key}"><span class="swatch swatch--${p.key}" aria-hidden="true"></span><span class="legend__name">${p.label}</span><span class="legend__pct" data-out="pct-${p.key}">${Math.round(p.pct)}%</span><span class="legend__amt" data-out="amt-${p.key}">\u20b9${inrWords(p.low)} to \u20b9${inrWords(p.high)}</span></li>`).join('');
const bar = E.parts.map((p) => `<span class="bar__seg swatch--${p.key}" data-seg="${p.key}" style="flex-grow:${p.pct.toFixed(2)}"></span>`).join('');

const date = new Date();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateLabel = `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

const favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23f2efe8'/%3E%3Cpath d='M5 26V12l11-7 11 7v14' fill='none' stroke='%231e2a4a' stroke-width='3'/%3E%3Cpath d='M3 26h26' stroke='%23b5532f' stroke-width='3'/%3E%3C/svg%3E";

const sheetBar = (no, name, right) => `<p class="sheet__bar"><span class="sheet__no">${no}</span><span class="sheet__name">${name}</span><span class="sheet__meta">${right}</span></p>`;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
const html = `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Studio Mitti: rammed earth, lime and timber homes in Bengaluru</title>
  <meta name="description" content="Studio Mitti is a six-person architecture practice in Bengaluru building homes with rammed earth, lime plaster and reclaimed timber. See how a house goes together and get an honest budget range.">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#f2efe8">
  <meta name="color-scheme" content="light">
  <meta property="og:title" content="Studio Mitti: homes of rammed earth, lime and old timber">
  <meta property="og:description" content="One house, taken apart in section, with a budget estimator that shows every rate behind the number.">
  <meta property="og:type" content="website">
  <link rel="icon" href="${favicon}">
  <link rel="stylesheet" href="../../shared/motion.css">
  <link rel="stylesheet" href="../../shared/nav/nav.css">
  <link rel="stylesheet" href="../../shared/parts/parts.css">
  <link rel="stylesheet" href="./styles/main.css">
  <script>document.documentElement.classList.add('js')</script>
</head>
<body>
  <a class="skip" href="#main">Skip to the drawings</a>

  <nav data-studio-nav aria-label="Sheets of this page">
    <ul>
      <li><a href="#cover" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M2 20h20"/><path pathLength="1" d="M5 20V10l7-5 7 5v10"/></svg><span>Cover</span></a></li>
      <li><a href="#section" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M2 18h20"/><path pathLength="1" d="M5 18V10l4-3 4 3v8"/><path pathLength="1" d="M15 18V6l5-2v14"/><path pathLength="1" d="M9 21v-6"/></svg><span>Section</span></a></li>
      <li><a href="#work" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M3 5h4v4H3z"/><path pathLength="1" d="M10 7h11"/><path pathLength="1" d="M3 15h4v4H3z"/><path pathLength="1" d="M10 17h11"/></svg><span>Index</span></a></li>
      <li><a href="#estimate" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M4 17 17 4l3 3L7 20z"/><path pathLength="1" d="M8 13l2 2"/><path pathLength="1" d="M11 10l2 2"/><path pathLength="1" d="M14 7l2 2"/></svg><span>Estimate</span></a></li>
      <li><a href="#enquire" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6 3h9l4 4v14H6z"/><path pathLength="1" d="M15 3v4h4"/><path pathLength="1" d="M9 12h7"/><path pathLength="1" d="M9 16h7"/></svg><span>Brief</span></a></li>
    </ul>
  </nav>

  <div data-nav-page>
  <header class="mast">
    <a class="mast__name" href="./" aria-label="Studio Mitti, home">
      <svg class="mast__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M5 26V12l11-7 11 7v14"/><path class="mast__ground" d="M1 26h30"/></svg>
      <span>Studio Mitti</span>
    </a>
    <p class="mast__meta">Sheet set of seven</p>
  </header>

  <main id="main">

    <section class="sheet hero" id="cover" data-sheet="G-001" data-label="Cover" aria-labelledby="h-hero">
      ${sheetBar('G-001', 'Cover', 'Architecture and interiors, Bengaluru')}
      <div class="hero__art" aria-hidden="true">
        ${sectionSVG({ id: 'hs', notes: false, sun: false, cls: 'section--hero', view: [70, 232, 1060, 560], bleed: 1600 })}
      </div>
      <div class="hero__text">
        <h1 id="h-hero" data-collapsing-title>Homes of rammed earth, lime and old timber, built in Bengaluru.</h1>
        <div class="hero__lower">
          <p class="lead">We are six people and we take on eight homes a year. Thick walls, cool rooms, materials that look better at twenty years than at two. <span class="lead__more">Below, one house is taken apart to show how it goes together and what it costs.</span></p>
          <p class="hero__actions">
            <a class="btn btn--go" href="#estimate">Get a budget range</a>
            <a class="link" href="#section">See the house in section</a>
          </p>
        </div>
      </div>
    </section>

    <section class="sheet notes" id="notes" data-sheet="G-002" data-label="Notes" aria-labelledby="h-notes">
      ${sheetBar('G-002', 'General notes', 'Read before the drawings')}
      <div class="notes__grid">
        <h2 id="h-notes" class="notes__title">Three things people ask before anything else.</h2>
        <dl class="qa">
          <div class="qa__row">
            <dt>Is it expensive?</dt>
            <dd>Expect to pay what an architect-designed brick and concrete house with good finishes costs, not what a contractor's package costs. The earth is nearly free, the skilled hands are not. The estimator further down gives you a range and shows every rate behind it, so you can set it beside any other quote.</dd>
          </div>
          <div class="qa__row">
            <dt>Is it slow?</dt>
            <dd>A new home of ${inr(INPUT.area)} sq ft takes ${E.months[0]} to ${E.months[1]} months from first sketch to keys. Earth cannot be rammed in heavy rain, so walls go up between December and April, with November and May when the weather allows, and we plan the whole year around that.</dd>
          </div>
          <div class="qa__row">
            <dt>Is it fragile?</dt>
            <dd>A ${tip('rammed-earth', 'Damp soil compacted in thin layers inside formwork until it is as hard as soft stone.')} wall is 450 mm thick and holds up the roof by itself. Stone keeps it off wet ground, deep eaves keep rain off its face, and ${tip('lime plaster', 'A wall finish of lime and sand that lets moisture pass through far more freely than cement plaster.')} can be patched by any mason. The drawing that follows shows each of those in turn.</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="sheet build" id="section" data-sheet="A-101" data-label="Section" aria-labelledby="h-section">
      ${sheetBar('A-101', 'Section AA', 'Scale bar on drawing')}
      <div class="build__intro">
        <h2 id="h-section">A house, in section</h2>
        <p class="lead">Cut a house in half and you can see what it is made of. This one is a typical Mitti home: two wings, one courtyard, 22 metres end to end. Scroll and it goes up in the order we build it.</p>
      </div>

      <div class="scrolly">
        <figure class="stage">
          <div class="stage__frame">
            ${sectionSVG({ id: 'sec', cls: 'section--main', sunTime: SUN0, title: 'Section through a Studio Mitti courtyard house', desc: 'A cross-section drawing. A granite plinth carries rammed-earth walls 450 mm thick. A single-storey west wing and a two-storey east wing, both under tiled timber roofs, face each other across a six metre courtyard with a champaka tree and a stone basin. A sun path arcs overhead and a beam of light falls into the courtyard.' })}
          </div>
          <figcaption class="stage__ctl">
            <ol class="stage__now" aria-hidden="true">${STEPS.map(([tag], i) => `<li${i === 0 ? ' class="is-on"' : ''}><span>${i + 1} of 6</span> ${tag}</li>`).join('')}</ol>
            <p class="stage__msg" aria-live="polite"><span class="stage__wait">Loading the sun control.</span><span class="stage__fail">The sun control did not load. The drawing above is complete. Reload the page to try again.</span></p>
            <div class="sunctl" data-no-swipe>
              <label class="sunctl__label" for="sun-time">Time of day</label>
              <input type="range" id="sun-time" min="6.5" max="18.5" step="0.25" value="${SUN0}" aria-describedby="sun-read">
              <input type="time" id="sun-clock" class="sunctl__time" min="06:30" max="18:30" step="900" value="${clock(SUN0)}" aria-label="Exact time of day">
            </div>
            <p class="sunctl__read" id="sun-read">Direct sun on <b data-sun="metres">${S0.litMetres.toFixed(1)}</b> m of the ${COURT_M.toFixed(1)} m of open paving, <b data-sun="west">${S0.westMetres.toFixed(1)}</b> m of the west wall under the verandah and <b data-sun="wall">${S0.wallMetres.toFixed(1)}</b> m of the east wing's wall. <span class="sunctl__note">Schematic: an equinox day at about 13 degrees north, with the sun path simplified to the plane of this section. It is not a solar study.</span></p>
          </figcaption>
        </figure>

        <ol class="steps">${stepsHTML}
        </ol>
      </div>
    </section>

    <section class="sheet work" id="work" data-sheet="A-201" data-label="Project index" aria-labelledby="h-work">
      ${sheetBar('A-201', 'Project index', 'Six of the homes finished since 2021')}
      <div class="work__head">
        <h2 id="h-work">Project index</h2>
        <p>No photographs here, on purpose. Each plan is drawn from that project's room list, so you see how the house is arranged. Open a row for the short story.</p>
      </div>
      <div class="index" role="group" aria-label="Projects">
        <p class="index__cols" aria-hidden="true"><span>No.</span><span>Plan</span><span>Project</span><span>Place</span><span>Year</span><span>Built-up</span><span>Type</span><span></span></p>
        <ol class="index__list">${projectRows}
        </ol>
      </div>
    </section>

    <section class="sheet cost" id="estimate" data-sheet="C-301" data-label="Estimate" aria-labelledby="h-estimate">
      ${sheetBar('C-301', 'Budget estimate', 'Illustrative rates, all editable')}
      <div class="cost__head">
        <h2 id="h-estimate">What will it cost?</h2>
        <p>Four questions, one range. We give a low and a high because a single number at this stage would be a guess with a rupee sign on it.</p>
      </div>

      <form class="est" id="est" novalidate aria-label="Budget estimator">
        <div class="est__inputs" data-focus-mode>
          <div class="field">
            <label for="area">Built-up area <button type="button" class="pk-info" aria-label="What built-up area means" data-pk-tip="Every floor measured to the outside face of its walls, added together. Courtyards and open terraces are left out."></button></label>
            <div class="area">
              <span class="area__box"><input type="number" id="area" name="area" min="${AREA_MIN}" max="${AREA_MAX}" step="50" value="${INPUT.area}" inputmode="numeric" aria-describedby="area-help area-err"><span class="area__unit">sq ft</span></span>
              <input type="range" id="area-range" min="600" max="6000" step="50" value="${INPUT.area}" aria-label="Built-up area, slider from 600 to 6,000 square feet">
            </div>
            <p class="help" id="area-help">All floors added together. A three-bedroom house is often 1,800 to 2,600 sq ft.</p>
            <p class="err" id="area-err" hidden></p>
          </div>

          <fieldset class="field">
            <legend>Project type</legend>
            <div class="seg">
              ${Object.entries(TYPES).map(([k, label]) => `<label class="seg__opt"><input type="radio" name="type" value="${k}"${k === INPUT.type ? ' checked' : ''}><span>${label}</span></label>`).join('\n              ')}
            </div>
          </fieldset>

          <div class="field">
            <label for="finish">Finish level</label>
            <div class="stepper">
              <input type="range" id="finish" name="finish" min="0" max="2" step="1" value="${INPUT.finish}" aria-valuetext="${FINISHES[INPUT.finish]}" aria-describedby="finish-notes">
              <ol class="stepper__ticks" aria-hidden="true">${FINISHES.map((f, i) => `<li data-tick="${i}"${i === INPUT.finish ? ' class="is-on"' : ''}>${f}</li>`).join('')}</ol>
            </div>
            <div id="finish-notes">
              ${Object.keys(TYPES).map((t) => `<ul class="finish" data-finish-type="${t}"${t === INPUT.type ? '' : ' hidden'}>${FINISHES.map((f, i) => `<li data-finish="${i}"${i === INPUT.finish ? ' class="is-on"' : ''}><b>${f}.</b> ${FINISH_NOTES[t][i]}</li>`).join('')}</ul>`).join('\n              ')}
            </div>
          </div>

          <fieldset class="field">
            <legend>Where is the site?</legend>
            <div class="seg seg--stack">
              ${Object.entries(CITIES).map(([k, label]) => `<label class="seg__opt"><input type="radio" name="city" value="${k}"${k === INPUT.city ? ' checked' : ''}><span>${label}</span></label>`).join('\n              ')}
            </div>
          </fieldset>
        </div>

        <div class="est__out" id="est-out" aria-live="polite" aria-atomic="false">
          <div class="result" id="result">
            <p class="result__label">Indicative range</p>
            <p class="result__range"><span data-out="low">\u20b9${inrWords(E.low)}</span> <span class="result__to">to</span> <span data-out="high">\u20b9${inrWords(E.high)}</span></p>
            <p class="result__exact"><span data-out="exact">\u20b9${inr(E.low)} to \u20b9${inr(E.high)}</span><br><span data-out="persq">\u20b9${inr(E.perSqft[0])} to \u20b9${inr(E.perSqft[1])} per sq ft</span></p>

            <div class="breakdown">
              <p class="breakdown__title">Where the money goes</p>
              <div class="bar" role="img" aria-label="Breakdown bar. The same figures are in the list that follows.">${bar}</div>
              <ul class="legend">${legend}
              </ul>
            </div>

            <div class="months">
              <p class="months__title">Rough timeline</p>
              <p class="months__value"><span data-out="months">${E.months[0]} to ${E.months[1]} months</span> <span class="months__sub">from first sketch to keys</span></p>
              <div class="ruler" aria-hidden="true">
                <div class="ruler__track"><span class="ruler__sure" data-out="ruler-sure" style="width:${(E.months[0] / 36 * 100).toFixed(1)}%"></span><span class="ruler__maybe" data-out="ruler-maybe" style="width:${((E.months[1] - E.months[0]) / 36 * 100).toFixed(1)}%"></span></div>
                <ol class="ruler__ticks"><li>0</li><li>6</li><li>12</li><li>18</li><li>24</li><li>30</li><li>36</li></ol>
              </div>
            </div>

            <p class="result__caveat">Indicative range. A real estimate follows a site visit. Excludes land, approvals, furniture and GST.</p>
            <p class="result__edited note" data-edited hidden>Using rates you changed. Ours are one tap away under "How we worked this out".</p>
            <p class="result__next"><a class="btn btn--go" href="#enquire">Send this as a brief</a></p>
          </div>

          <div class="empty" id="result-empty" hidden>
            <p class="empty__title">No range to show yet</p>
            <p>Enter a built-up area between ${inr(AREA_MIN)} and ${inr(AREA_MAX)} sq ft and the range appears here. If you do not know the area, 2,000 sq ft is a fair starting point for a three-bedroom home.</p>
            <p><button type="button" class="btn btn--line" id="area-reset">Use 2,000 sq ft</button></p>
          </div>
        </div>

        <details class="workings" id="workings">
          <summary><span>How we worked this out</span></summary>
          <div class="workings__body pk-acc-body">
            <p class="workings__lede">Area, times a rate for your type and finish, times a factor for where the site is. That gives a midpoint. We then go a little below it and further above it, because building work overruns more often than it underruns. Change any figure and the range updates.</p>
            <p class="formula" id="formula"><span data-out="f-area">${inr(E.area)}</span> sq ft <span class="formula__op">\u00d7</span> \u20b9<span data-out="f-rate">${inr(E.rate)}</span> <span class="formula__op">\u00d7</span> <span data-out="f-mult">${E.mult.toFixed(2)}</span> <span class="formula__op">=</span> \u20b9<span data-out="f-mid">${inr(E.mid)}</span> midpoint<span class="formula__range">Range: <span data-out="f-range">\u20b9${inrWords(E.low)} to \u20b9${inrWords(E.high)}</span>, <span data-out="f-months">${E.months[0]} to ${E.months[1]} months</span></span></p>

            <div class="tables">
              <div class="tbl">
                <table>
                  <caption>Rate, rupees per sq ft of built-up area</caption>
                  <thead><tr><td></td>${FINISHES.map((f) => `<th scope="col">${f}</th>`).join('')}</tr></thead>
                  <tbody>${ratesRows}
                  </tbody>
                </table>
              </div>
              <div class="tbl">
                <table>
                  <caption>Share of the total, percent</caption>
                  <thead><tr><td></td>${PARTS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead>
                  <tbody>${splitRows}
                  </tbody>
                </table>
                <p class="note" id="split-note" hidden></p>
                <p class="err" id="cell-note" role="status" hidden></p>
              </div>
              <div class="tbl">
                <table>
                  <caption>Timeline, months</caption>
                  <thead><tr><td></td><th scope="col">Base</th><th scope="col">Per 1,000 sq ft</th></tr></thead>
                  <tbody>${timeRows}
                  </tbody>
                </table>
              </div>
              <div class="tbl tbl--pairs">
                <p class="tbl__cap">Site factor</p>
                ${Object.entries(CITIES).map(([k, label]) => `<label class="pair"><span>${label}</span>${num(`city.${k}`, DEFAULTS.city[k], `${label}, site factor`, ' min="0.1" max="3" step="0.01"')}</label>`).join('\n                ')}
                <p class="tbl__cap">Range around the midpoint, percent</p>
                <label class="pair"><span>Below</span>${num('spread.low', DEFAULTS.spread.low, 'Percent below the midpoint', ' min="0" max="60" step="1"')}</label>
                <label class="pair"><span>Above</span>${num('spread.high', DEFAULTS.spread.high, 'Percent above the midpoint', ' min="0" max="100" step="1"')}</label>
                <label class="pair"><span>Timeline swing</span>${num('time.swing', DEFAULTS.time.swing, 'Timeline swing in percent', ' min="0" max="60" step="1"')}</label>
              </div>
            </div>
            <p class="workings__foot"><button type="button" class="btn btn--line" id="reset">Put our figures back</button> <span class="note">These rates are illustrative, written for this demo. Excludes land, approvals, furniture and GST.</span></p>
          </div>
        </details>
      </form>
    </section>

    <section class="sheet enq" id="enquire" data-sheet="B-401" data-label="Brief" aria-labelledby="h-enquire">
      ${sheetBar('B-401', 'Project brief', 'Yours to fill in')}
      <div class="enq__grid">
        <div class="enq__intro">
          <h2 id="h-enquire">Send us the brief.</h2>
          <p class="lead">Five answers and the estimate above are enough for a useful first conversation.</p>
          <ol class="next">
            <li>We read every brief and reply within two working days.</li>
            <li>A 30-minute call, to hear what the form could not hold.</li>
            <li>A site visit. After that, a real estimate and a fee proposal.</li>
          </ol>
          <p class="note">We take eight projects a year. If the year is full we say so in the first reply.</p>
        </div>

        <div class="enq__form">
          <div id="net-banner" class="banners"></div>
          <form id="brief-form" action="mailto:hello@studiomitti.example?subject=Project%20brief" method="post" enctype="text/plain" data-focus-mode>
            <div class="carried" id="carried">
              <p class="carried__title">Carried over from the estimator</p>
              <dl class="carried__list" id="carried-list">
                <div><dt>Project</dt><dd data-c="what">${inr(INPUT.area)} sq ft, ${TYPES[INPUT.type].toLowerCase()}, ${FINISHES[INPUT.finish]} finish</dd></div>
                <div><dt>Site</dt><dd data-c="city">${CITIES[INPUT.city]}</dd></div>
                <div><dt>Range</dt><dd data-c="range">\u20b9${inrWords(E.low)} to \u20b9${inrWords(E.high)}</dd></div>
                <div><dt>Timeline</dt><dd data-c="months">${E.months[0]} to ${E.months[1]} months</dd></div>
              </dl>
              <p class="carried__flag note" id="carried-edited" hidden>Worked out with rates you changed in the estimator.</p>
              <p class="carried__none" id="carried-none" hidden>No estimate yet. You can send the brief without one, or <a href="#estimate">fill in the estimator first</a>.</p>
              <p class="carried__edit"><a class="link" href="#estimate">Change these</a></p>
            </div>

            <div class="errsum" id="errsum" role="alert" tabindex="-1" hidden data-one="One answer is missing." data-many="{n} answers need another look." data-offline="The brief did not go through." data-offline-help="You appear to be offline. Your answers are still in the form. Reconnect and send again." data-wait="Give it a moment." data-wait-help="That was sent faster than a person can read the form. Wait a few seconds and send again." data-long="That is longer than this field allows. Shorten it a little.">
              <p class="errsum__title" id="errsum-title">The brief is not ready to send.</p>
              <ul id="errsum-list"></ul>
            </div>

            <p class="hp" aria-hidden="true"><label>Leave this field empty <input type="text" id="f-website" name="website" tabindex="-1" autocomplete="off" maxlength="200"></label></p>
            <div class="field">
              <label for="f-name">Your name</label>
              <input type="text" id="f-name" name="name" autocomplete="name" required minlength="2" maxlength="80" aria-describedby="f-name-err" data-required="Add your name so we know who to reply to.">
              <p class="err" id="f-name-err" hidden></p>
            </div>
            <div class="field">
              <label for="f-email">Email</label>
              <input type="email" id="f-email" name="email" autocomplete="email" required maxlength="120" aria-describedby="f-email-err" inputmode="email" data-required="Add an email address for our reply." data-format="That address looks incomplete. It needs an @ and a domain, like name@example.com.">
              <p class="err" id="f-email-err" hidden></p>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="f-plot">Where is the plot or house?</label>
                <input type="text" id="f-plot" name="plot" autocomplete="address-level2" required minlength="3" maxlength="120" placeholder="Area and city" aria-describedby="f-plot-err" data-required="Tell us the area and city of the plot or house.">
                <p class="err" id="f-plot-err" hidden></p>
              </div>
              <div class="field">
                <label for="f-start">When would you like to start?</label>
                <select id="f-start" name="start" required aria-describedby="f-start-err" data-required="Choose when you would like to start. Not sure yet is a fine answer.">
                  <option value="">Choose one</option>
                  <option>Within 3 months</option>
                  <option>In 3 to 6 months</option>
                  <option>In 6 to 12 months</option>
                  <option>More than a year away</option>
                  <option>Not sure yet</option>
                </select>
                <p class="err" id="f-start-err" hidden></p>
              </div>
            </div>
            <div class="field">
              <label for="f-home">Tell us about the household</label>
              <textarea id="f-home" name="household" rows="5" required minlength="20" maxlength="600" aria-describedby="f-home-help f-home-err" data-required="Write a few lines about who will live here." data-short="A little more, please. Two or three sentences help us prepare for the call."></textarea>
              <p class="help help--split"><span id="f-home-help">Who lives there, how you spend a Sunday, what the house must not lose.</span><span class="count" id="f-home-count" aria-live="off">0 / 600</span></p>
              <p class="err" id="f-home-err" hidden></p>
            </div>

            <p class="send">
              <button type="submit" class="btn btn--go" id="send" data-busy="Sending the brief"><span class="btn__label">Send the brief</span><span class="btn__busy" aria-hidden="true"></span></button>
              <span class="demo-note">Demo site: nothing is sent or stored.</span>
            </p>
            <p class="note draft-note">Your answers are kept as a draft in this browser only, so a reload does not lose them. <button type="button" class="linkbtn" id="clear" hidden>Clear my answers</button></p>
            <noscript><p class="note">Without JavaScript this button opens your own email program with your answers in a new message to hello@studiomitti.example.</p></noscript>
          </form>

          <section class="brief" id="brief" aria-labelledby="h-brief" tabindex="-1" hidden data-none="Not estimated yet">
            <div class="brief__sheet">
              <p class="brief__stamp">Brief received</p>
              <h3 id="h-brief" class="brief__title">A home for <span data-b="name">you</span></h3>
              <p class="brief__lede">This is what we have on file. Keep a copy, or note the reference. One of us replies to <span data-b="email">your email</span> within two working days.</p>
              <div class="brief__cols">
                <dl class="brief__list">
                  <div><dt>Client</dt><dd data-b="name2"></dd></div>
                  <div><dt>Site</dt><dd data-b="plot"></dd></div>
                  <div><dt>Start</dt><dd data-b="start"></dd></div>
                </dl>
                <dl class="brief__list">
                  <div><dt>Project</dt><dd data-b="what"></dd></div>
                  <div><dt>Site factor</dt><dd data-b="city"></dd></div>
                  <div><dt>Indicative range</dt><dd data-b="range"></dd></div>
                  <div><dt>Rough timeline</dt><dd data-b="months"></dd></div>
                  <div><dt>Status</dt><dd>Indicative only. A real estimate follows a site visit. <span data-b-flag="edited" hidden>Worked out with rates the client changed.</span></dd></div>
                </dl>
              </div>
              <dl class="brief__list brief__list--wide">
                <div><dt>Household</dt><dd class="brief__notes" data-b="household"></dd></div>
              </dl>
              <table class="titleblock titleblock--brief">
                <tbody>
                  <tr><th scope="row">Practice</th><td colspan="3"><svg class="tb__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M5 26V12l11-7 11 7v14"/><path d="M1 26h30"/></svg> <b>Studio Mitti</b>, architecture and interiors, Bengaluru. hello@studiomitti.example</td></tr>
                  <tr><th scope="row">Project</th><td data-b="tb-project">New home</td><th scope="row">Sheet</th><td>B-401</td></tr>
                  <tr><th scope="row">Reference</th><td data-b="ref">SM-0000</td><th scope="row">Date</th><td data-b="date">${dateLabel}</td></tr>
                  <tr><th scope="row">Drawn for</th><td data-b="name3"></td><th scope="row">Scale</th><td>Not to scale</td></tr>
                </tbody>
              </table>
              <p class="brief__demo">Demo site: nothing was sent or stored. This sheet exists only in your browser.</p>
            </div>
            <p class="brief__actions">
              <button type="button" class="btn btn--go" id="print" data-menu="Keep a copy">Print the brief</button>
              <button type="button" class="btn btn--line" id="edit">Change something</button>
            </p>
          </section>
        </div>
      </div>
    </section>
  </main>

  <footer class="foot" id="contact" data-sheet="Z-901" data-label="Contact">
    <div class="foot__grid">
      <div class="foot__who">
        <p class="foot__name">Studio Mitti</p>
        <p>Architecture and interiors in earth, lime and timber.</p>
        <address>
          Basavanagudi<br>
          Bengaluru, Karnataka<br>
          <a href="mailto:hello@studiomitti.example">hello@studiomitti.example</a>
        </address>
        <p class="note">Monday to Friday, 9:30 to 6. Site visits on Saturdays.<br>Registration details appear here on the live site.</p>
      </div>
      <table class="titleblock">
        <caption class="vh">Title block</caption>
        <tbody>
          <tr><th scope="row">Project</th><td>Studio Mitti, practice website</td><th scope="row">Sheet</th><td>Z-901, last of 7</td></tr>
          <tr><th scope="row">Drawing</th><td>Cover, notes, section, index, estimate, brief</td><th scope="row">Date</th><td>${dateLabel}</td></tr>
          <tr><th scope="row">Drawn</th><td>In code. No photographs, no stock.</td><th scope="row">Scale</th><td>As shown</td></tr>
          <tr><th scope="row">Status</th><td colspan="3">Demonstration site for a fictional practice. Names, projects and rates are invented.</td></tr>
        </tbody>
      </table>
    </div>
    <p class="foot__top"><a class="link" href="#main">Back to the cover sheet</a></p>
  </footer>

  </div>

  <dialog class="pk-sheet pk-anim" id="plan-sheet" aria-labelledby="plan-sheet-title">
    <div class="pk-sheet-head">
      <button type="button" class="pk-grab" aria-label="Resize panel"></button>
      <h2 class="pk-sheet-title" id="plan-sheet-title">Project</h2>
      <button type="button" class="pk-x" data-pk-close aria-label="Close the plan"></button>
    </div>
    <div class="pk-sheet-body" id="plan-sheet-body"></div>
  </dialog>

  <script type="module" src="./src/main.js"></script>
  <script type="module" src="../../shared/badge.js"></script>
</body>
</html>
`;

if (/\u2014/.test(html)) throw new Error('em-dash found in copy');
writeFileSync(resolve(here, '../index.html'), html);
console.log('index.html written,', (html.length / 1024).toFixed(1), 'KB');
