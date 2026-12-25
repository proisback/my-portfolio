// Route planner: turns five choices into a plain-text brief, checks the launch
// date against the project size, and suggests the closest demos. Nothing here
// talks to a server; the brief leaves the page only by copy or by mailto.
// Answers are kept as a draft in this tab's sessionStorage and nowhere else.
import { openSheet, openActionSheet, toast } from '../../shared/parts/parts.js';
import { haptic } from '../../shared/nav/nav.js';

const EMAIL = 'prateek.milestoneindia@gmail.com';
const DAY = 864e5;
const NOT_YET = 'not chosen yet';
const ESTIMATE_NOTE = 'Estimate only. Dates are confirmed in writing after a first call.';

const DEMOS = {
  'ch-01': { code: 'CH-01', name: 'Aangan 27', slug: 'aangan-27', tool: 'floor and home explorer with an EMI estimate' },
  'ch-02': { code: 'CH-02', name: 'Tapas Solar', slug: 'tapas-solar', tool: 'bill-to-savings and payback calculator' },
  'ch-03': { code: 'CH-03', name: 'Fernhill & Co.', slug: 'fernhill', tool: 'goal planner' },
  'ch-04': { code: 'CH-04', name: 'Studio Mitti', slug: 'studio-mitti', tool: 'budget estimator' },
  'ch-05': { code: 'CH-05', name: 'Vajra Forge & Flange', slug: 'vajra', tool: 'configurator and quote builder' },
  'ch-06': { code: 'CH-06', name: 'Hundred Ridges', slug: 'hundred-ridges', tool: 'trek matcher' },
};

const KINDS = {
  realestate: { label: 'Property and real estate', demo: 'ch-01' },
  energy: { label: 'Solar, energy and home services', demo: 'ch-02' },
  finance: { label: 'Finance and advisory', demo: 'ch-03' },
  design: { label: 'Architecture and interiors', demo: 'ch-04' },
  industrial: { label: 'Manufacturing and export', demo: 'ch-05' },
  travel: { label: 'Travel and hospitality', demo: 'ch-06' },
  other: { label: 'Something else', demo: null },
};

// Each kind of tool, and the demos that carry one (closest first).
const TOOLS = {
  calculator: { label: 'Calculator', demos: ['ch-02', 'ch-04', 'ch-01'] },
  explorer: { label: 'Explorer', demos: ['ch-01'] },
  configurator: { label: 'Configurator', demos: ['ch-05'] },
  matcher: { label: 'Matcher', demos: ['ch-06'] },
  planner: { label: 'Planner', demos: ['ch-03'] },
  unsure: { label: 'Not sure, to pick on the first call', demos: [] },
};

// Build time in weeks, including both review rounds (see the flight plan).
const SIZES = {
  page: { label: 'One long page', dur: 'about 2 weeks', min: 2, max: 2 },
  five: { label: 'Up to five pages', dur: 'about 3 to 4 weeks', min: 3, max: 4 },
  story: { label: 'A full story site', dur: 'about 5 to 6 weeks', min: 5, max: 6 },
};

const GOALS = ['Enquiries', 'Bookings', 'Quote requests', 'Site visits', 'Sign-ups'];

// Every date in here is a calendar day held at UTC midnight, and is printed in UTC, so a clock change
// in the visitor's own zone can never make a week 167 hours long.
const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX = { biz: 80, name: 80, email: 254, notes: 400 };
const MAX_WEEKS = 104;
const DEFAULT_LEAD = 1;
const DRAFT_KEY = 'showcase.planner.draft';
const DRAFT_VERSION = 2;
const MIN_MS = 800; // nobody reads a form and presses a button faster than this


// The visitor's own "today" (their wall calendar), as a UTC calendar day.
function startOfToday() {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}
function parseDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  // 31 February rolls over into March: refuse it, do not quietly move the date.
  if (Number.isNaN(d.getTime()) || d.getUTCDate() !== +m[3] || d.getUTCMonth() !== +m[2] - 1) return null;
  return d;
}
const addDays = (date, days) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
const addWeeks = (date, weeks) => addDays(date, Math.round(weeks * 7));
const daysBetween = (from, to) => Math.round((to - from) / DAY);
const span = (days) => (days < 14 ? plural(days, 'day') : plural(Math.floor(days / 7), 'week'));

/* ---------- Pure logic ---------- */

// The one validation function. Everything typed or restored passes through it
// before it reaches the brief, the clipboard or the mail link.
export function validateBrief(raw = {}) {
  // Only text is text: a damaged draft holding an object or a number yields nothing.
  const text = (v, max) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, max);
  const pick = (v, table) => (Object.prototype.hasOwnProperty.call(table, v) ? v : '');
  const errors = {};

  const email = text(raw.email, MAX.email);
  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'That email does not look right, so it is left out of the brief. Check for a missing @ or domain.';
  }

  const leadText = typeof raw.lead === 'string' || typeof raw.lead === 'number' ? String(raw.lead).trim() : '';
  let lead = DEFAULT_LEAD;
  if (/^\d{1,2}$/.test(leadText) && Number(leadText) <= 12) lead = Number(leadText);
  else errors.lead = `Use a whole number of weeks from 0 to 12. Until then the check uses ${plural(DEFAULT_LEAD, 'week')}.`;

  return {
    errors,
    values: {
      kind: pick(raw.kind, KINDS),
      goal: GOALS.includes(raw.goal) ? raw.goal : '',
      tool: pick(raw.tool, TOOLS),
      size: raw.size === 'unsure' ? 'unsure' : pick(raw.size, SIZES),
      biz: text(raw.biz, MAX.biz),
      name: text(raw.name, MAX.name),
      email: errors.email ? '' : email,
      notes: text(raw.notes, MAX.notes),
      lead,
      dateValue: typeof raw.dateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateValue) ? raw.dateValue : '',
    },
  };
}

export function checkRunway({ dateValue, lead, sizeKey, today = startOfToday() }) {
  if (!dateValue) {
    return { state: 'empty', text: 'Pick a target date and the planner checks it against the size you chose.' };
  }
  const date = parseDate(dateValue);
  if (!date) return { state: 'error', text: 'That is not a full date. Use the picker to choose one.' };
  if (date <= today) return { state: 'error', text: 'Pick a date after today.' };

  const days = daysBetween(today, date);
  const weeks = days / 7;
  if (weeks > MAX_WEEKS) return { state: 'error', text: 'That is more than two years away. Pick a date within the next 104 weeks.' };

  const build = weeks - lead;
  // Every timing below is an estimate and is worded as one. Nothing here is a promised date.
  const start = lead === 0 ? 'if we start now' : `if we start in ${plural(lead, 'week')}`;
  const Start = `${start[0].toUpperCase()}${start.slice(1)}`;
  // Both ends of the estimate: the short end if the build goes quickly, the long end if it does not.
  const soonestDate = (size) => addWeeks(today, lead + size.min);
  const latestDate = (size) => addWeeks(today, lead + size.max);
  const soonest = (size) => fmt.format(soonestDate(size));
  const latest = (size) => fmt.format(latestDate(size));
  const lands = (size) => (size.min === size.max ? `around ${latest(size)}` : `between about ${soonest(size)} and ${latest(size)}`);
  const base = { date, weeks, days, lead };

  if (SIZES[sizeKey]) {
    const size = SIZES[sizeKey];
    const name = size.label.toLowerCase();
    if (build >= size.max) {
      const spare = daysBetween(latestDate(size), date);
      return {
        ...base, state: 'fits', size, short: `fits; estimated to land by about ${latest(size)} (${start})`,
        text: `Fits. ${size.label} takes ${size.dur}. ${Start}, it should land by about ${latest(size)}, ${spare >= 1 ? `${span(spare)} before your date` : 'which is your date'}.`,
      };
    }
    if (build >= size.min) {
      return {
        ...base, state: 'tight', size, short: `tight, possible only at the short end; about ${latest(size)} is the safer estimate (${start})`,
        text: `Tight. Possible only at the short end, if the build takes ${plural(size.min, 'week')} and reviews come back fast. About ${latest(size)} is the safer date to plan for.`,
      };
    }
    const smaller = Object.values(SIZES).filter((s) => s.max <= build && s.max < size.max).pop();
    return {
      ...base, state: 'short', size, short: `too short for ${name}, estimated to land ${lands(size)} (${start})`,
      text: `Not enough runway. ${size.label} takes ${size.dur}, so ${start} it would land ${lands(size)}.${smaller ? ` ${smaller.label} should fit your date.` : ''}`,
    };
  }

  // No size chosen: check all three.
  const all = Object.values(SIZES);
  const fitting = all.filter((s) => s.max <= build);
  if (!fitting.length) {
    return {
      ...base, state: 'short', size: SIZES.page, short: `too short for any size; one long page is estimated to land ${lands(SIZES.page)} (${start})`,
      text: `Not enough runway for any size. One long page takes about 2 weeks, so ${start} it would land ${lands(SIZES.page)}.`,
    };
  }
  const biggest = fitting[fitting.length - 1];
  const names = fitting.map((s) => s.label.toLowerCase());
  const list = names.length === 3 ? 'all three sizes' : names.join(' or ');
  const next = all[fitting.length];
  return {
    ...base, state: 'fits', size: biggest, short: `date should allow ${list} (${start})`,
    text: `Your date should allow ${list}.${next ? ` ${next.label} would land ${lands(next)}.` : ` Even a full story site should land by about ${latest(biggest)}.`}`,
  };
}

export function closestDemos(kindKey, toolKey) {
  const out = [];
  const kind = KINDS[kindKey];
  const tool = TOOLS[toolKey];
  if (kind?.demo) out.push({ id: kind.demo, why: 'Same kind of business' });
  if (tool) {
    for (const id of tool.demos) {
      const hit = out.find((o) => o.id === id);
      if (hit) { hit.why = `Same kind of business, and its tool is a ${tool.label.toLowerCase()}`; continue; }
      out.push({ id, why: `Same kind of tool: ${DEMOS[id].tool}` });
      break;
    }
  }
  return out.slice(0, 2).map((o) => ({ ...DEMOS[o.id], why: o.why }));
}

export function buildBrief(s, runway, demos) {
  const kind = KINDS[s.kind];
  let business = NOT_YET;
  if (kind) {
    if (s.kind === 'other') business = s.biz || 'Something else, to explain on the call';
    else business = s.biz ? `${kind.label} (${s.biz})` : kind.label;
  } else if (s.biz) business = s.biz;

  const size = SIZES[s.size];
  const lines = ['Charter brief for Prateek Mehta', ''];
  if (s.name || s.email) lines.push(`From: ${[s.name, s.email && `<${s.email}>`].filter(Boolean).join(' ')}`);
  lines.push(
    `Business: ${business}`,
    `The site must bring in: ${s.goal ? s.goal.toLowerCase() : NOT_YET}`,
    `Tool for the buyer: ${TOOLS[s.tool] ? TOOLS[s.tool].label.toLowerCase() : NOT_YET}`,
    `Size: ${size ? `${size.label.toLowerCase()} (${size.dur})` : s.size === 'unsure' ? 'not sure yet' : NOT_YET}`,
  );
  if (runway.date) {
    lines.push(`Target launch: ${fmt.format(runway.date)}, ${span(runway.days)} from today`);
    lines.push(`Runway check: ${runway.short}`);
    lines.push(ESTIMATE_NOTE);
  } else {
    lines.push('Target launch: not set');
  }
  if (demos.length) lines.push(`Closest demos: ${demos.map((d) => `${d.code} ${d.name}`).join(', ')}`);
  if (s.notes) lines.push('', `Notes: ${s.notes}`);
  if (!kind && !s.goal && !s.tool && !s.size && !runway.date) {
    lines.push('', 'Pick a kind of business to start. Every choice lands here.');
  }
  return lines.join('\n');
}

/* ---------- Draft: this tab only, versioned, and never trusted ---------- */

const draft = {
  load() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      if (!saved || saved.v !== DRAFT_VERSION || typeof saved.s !== 'object' || saved.s === null) {
        if (saved) sessionStorage.removeItem(DRAFT_KEY);
        return null;
      }
      return saved.s;
    } catch { return null; }
  },
  save(raw) { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ v: DRAFT_VERSION, t: Date.now(), s: raw })); } catch { /* storage is off or full: the planner works without it */ } },
  clear() { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* nothing to clear */ } },
};

/* ---------- Wiring ---------- */

export function initPlanner() {
  const form = document.getElementById('rp');
  if (!form || form.dataset.ready) return;
  form.dataset.ready = '1';
  const readyAt = Date.now();

  const $ = (id) => document.getElementById(id);
  const el = {
    biz: $('rp-biz'), date: $('rp-date'), lead: $('rp-lead'), name: $('rp-name'), email: $('rp-email'), notes: $('rp-notes'), trap: $('rp-site'),
    notesCount: $('rp-notes-count'), leadSay: $('rp-lead-say'), leadToggle: $('rp-lead-toggle'), leadField: $('rp-lead-field'),
    verdict: $('runway-verdict'), chart: $('runway-chart'), track: form.querySelector('.runway-track'),
    rwLead: $('rw-lead'), rwBuild: $('rw-build'), rwMaybe: $('rw-maybe'), rwFlag: $('rw-flag'), rwEnd: $('rw-end'),
    ticket: $('ticket'), home: $('brief-home'), text: $('brief-text'), count: $('brief-count'), match: $('brief-match'), matchList: $('brief-match-list'),
    copy: $('brief-copy'), mail: $('brief-mail'), status: $('brief-status'),
    bar: $('brief-bar'), barCount: $('bar-count'), barOpen: $('bar-open'), sheet: $('brief-sheet'), sheetBody: $('sheet-body'),
    reset: $('rp-reset'),
  };
  const copyLabel = el.copy.querySelector('[data-label]');
  const copyIcon = el.copy.querySelector('use');
  const errors = { email: $('rp-email-err'), date: $('rp-date-err'), lead: $('rp-lead-err') };

  const iso = (d) => d.toISOString().slice(0, 10);
  // Written only when the day has changed. Rewriting min or max on every keystroke makes
  // Chromium throw away a date that is half typed.
  const setDateLimits = (today) => {
    const min = iso(addDays(today, 1));
    const max = iso(addWeeks(today, MAX_WEEKS));
    if (el.date.min !== min) el.date.min = min;
    if (el.date.max !== max) el.date.max = max;
  };

  const radio = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value || '';
  // Exactly what is in the controls, before any cleaning. This is also what the draft stores.
  const readRaw = () => ({
    kind: radio('kind'), goal: radio('goal'), tool: radio('tool'), size: radio('size'),
    biz: el.biz.value, name: el.name.value, email: el.email.value, notes: el.notes.value,
    lead: el.lead.value, dateValue: el.date.value,
  });
  const apply = (raw) => {
    for (const name of ['kind', 'goal', 'tool', 'size']) {
      for (const input of form.querySelectorAll(`input[name="${name}"]`)) input.checked = input.value === raw[name];
    }
    // Only strings are put back into fields, so a damaged draft cannot write "[object Object]".
    const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    el.biz.value = str(raw.biz, MAX.biz);
    el.name.value = str(raw.name, MAX.name);
    el.email.value = str(raw.email, MAX.email);
    el.notes.value = str(raw.notes, MAX.notes);
    el.lead.value = typeof raw.lead === 'string' || typeof raw.lead === 'number' ? String(raw.lead).slice(0, 4) : String(DEFAULT_LEAD);
    el.date.value = typeof raw.dateValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateValue) ? raw.dateValue : '';
  };
  const pointsSet = (s, runway) => [s.kind, s.goal, s.tool, s.size, runway.date].filter(Boolean).length;

  let current = { text: el.text.textContent, state: validateBrief(readRaw()).values, runway: { state: 'empty' } };

  function drawRunway(r) {
    el.verdict.textContent = r.text;
    el.verdict.dataset.state = r.state;
    const show = Boolean(r.date);
    el.chart.hidden = !show;
    if (!show) return;
    const horizon = Math.max(4, Math.ceil(Math.max(r.weeks, r.lead + r.size.max) + 0.75));
    const pct = (w) => `${(w / horizon) * 100}%`;
    el.track.style.setProperty('--wk', pct(1));
    el.rwLead.style.cssText = `left:0;width:${pct(r.lead)}`;
    el.rwBuild.style.cssText = `left:${pct(r.lead)};width:${pct(r.size.min)}`;
    el.rwMaybe.style.cssText = `left:${pct(r.lead + r.size.min)};width:${pct(r.size.max - r.size.min)}`;
    el.rwFlag.style.left = pct(r.weeks);
    el.rwFlag.classList.toggle('is-right', r.weeks / horizon > 0.6);
    el.rwEnd.textContent = `${horizon} weeks out`;
  }

  function drawMatches(demos) {
    el.match.hidden = demos.length === 0;
    el.matchList.replaceChildren(...demos.map((d) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `sites/${d.slug}/`;
      const code = document.createElement('span');
      code.className = 'mono';
      code.textContent = d.code;
      const body = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = d.name;
      const why = document.createElement('small');
      why.textContent = d.why;
      body.append(b, why);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '16'); svg.setAttribute('height', '16'); svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-out');
      svg.append(use);
      a.append(code, body, svg);
      li.append(a);
      return li;
    }));
  }

  function setError(key, message) {
    const box = errors[key];
    box.textContent = message || '';
    box.hidden = !message;
    if (message) el[key].setAttribute('aria-invalid', 'true');
    else el[key].removeAttribute('aria-invalid');
  }

  function update({ save = true } = {}) {
    const today = startOfToday(); // worked out each time, so a tab left open overnight is still right
    setDateLimits(today);
    const raw = readRaw();
    const { values: s, errors: found } = validateBrief(raw);
    const runway = checkRunway({ dateValue: s.dateValue, lead: s.lead, sizeKey: s.size, today });
    const demos = closestDemos(s.kind, s.tool);
    const text = buildBrief(s, runway, demos);
    current = { text, state: s, runway };

    el.text.textContent = text;
    drawRunway(runway);
    drawMatches(demos);

    const set = pointsSet(s, runway);
    el.count.textContent = `${set} of 5 route points set`;
    el.count.classList.toggle('is-full', set === 5);
    el.barCount.textContent = `${set} of 5 set`;
    el.reset.parentElement.hidden = !Object.entries(raw).some(([k, v]) => (k === 'lead' ? String(v).trim() !== String(DEFAULT_LEAD) : Boolean(String(v).trim())));

    const kindLabel = KINDS[s.kind] ? (s.kind === 'other' ? s.biz || 'new site' : KINDS[s.kind].label) : 'new site';
    const sizeLabel = SIZES[s.size] ? SIZES[s.size].label.toLowerCase() : 'size open';
    const subject = `Charter brief: ${kindLabel}, ${sizeLabel}`;
    el.mail.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`;

    const n = el.notes.value.length;
    el.notesCount.textContent = n ? `${n} of ${MAX.notes} characters.` : `Up to ${MAX.notes} characters.`;
    el.leadSay.textContent = s.lead === 0 ? 'no time' : plural(s.lead, 'week');

    // Problems are flagged where they are, and never block the brief.
    setError('date', runway.state === 'error' ? runway.text : '');
    setError('lead', found.lead || '');
    if (found.lead) showLead(true);
    // The email is only judged once the visitor has left the field, or is fixing a flagged one.
    if (!found.email || errors.email.textContent || document.activeElement !== el.email) setError('email', found.email || '');

    if (save) draft.save(raw);
  }

  function setStatus(state, parts) {
    el.status.dataset.state = state;
    el.status.replaceChildren(...parts.map((p) => {
      if (typeof p === 'string') return document.createTextNode(p);
      const b = document.createElement('b');
      b.textContent = p.b;
      return b;
    }));
  }

  /* The start gap: an assumption with a Change control. */
  function showLead(open) {
    el.leadField.hidden = !open;
    el.leadToggle.setAttribute('aria-expanded', String(open));
    el.leadToggle.textContent = open ? 'Hide' : 'Change';
  }
  el.leadToggle.hidden = false;
  el.leadToggle.addEventListener('click', () => {
    const open = el.leadField.hidden;
    if (!open && errors.lead.textContent) return; // a flagged field stays in view
    showLead(open);
    if (open) el.lead.focus();
  });

  async function writeClipboard(text) {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    (el.sheet.open ? el.sheet : document.body).append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }

  // What a real backend would also check before sending anything: the hidden field is empty and a person has had time to act.
  const looksAutomated = () => Boolean(el.trap.value) || Date.now() - readyAt < MIN_MS;

  let resetTimer;
  let busy = false;
  el.copy.addEventListener('click', async () => {
    if (busy) return;
    if (looksAutomated()) {
      if (!el.trap.value) setStatus('busy', ['One moment. Press Copy again.']);
      return;
    }
    busy = true;
    update();
    clearTimeout(resetTimer);
    el.copy.disabled = true;
    el.copy.setAttribute('aria-busy', 'true');
    copyLabel.textContent = 'Copying';
    setStatus('busy', ['Copying the brief to your clipboard.']);
    const [ok] = await Promise.all([writeClipboard(current.text), new Promise((r) => setTimeout(r, 300))]);
    el.copy.disabled = false;
    el.copy.removeAttribute('aria-busy');
    busy = false;

    if (!ok) {
      copyLabel.textContent = 'Copy brief';
      const range = document.createRange();
      range.selectNodeContents(el.text);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      el.text.focus();
      setStatus('err', [{ b: 'The clipboard did not respond. ' }, 'The brief is selected above: press Ctrl+C, or Cmd+C on a Mac, to copy it.']);
      return;
    }

    const s = current.state;
    const captured = [
      s.name,
      KINDS[s.kind] ? KINDS[s.kind].label.toLowerCase() : 'business type open',
      SIZES[s.size] ? SIZES[s.size].label.toLowerCase() : 'size open',
      current.runway.date ? `launch ${fmt.format(current.runway.date)}` : 'no launch date',
    ].filter(Boolean).join(', ');
    copyLabel.textContent = 'Copied';
    copyIcon.setAttribute('href', '#i-tick');
    haptic();
    setStatus('ok', [{ b: 'Brief copied. ' }, `It says: ${captured}. Paste it into an email, WhatsApp or a LinkedIn message.`]);
    el.copy.focus();
    resetTimer = setTimeout(() => {
      copyLabel.textContent = 'Copy brief';
      copyIcon.setAttribute('href', '#i-copy');
    }, 2600);
  });

  el.mail.addEventListener('click', (e) => {
    if (el.trap.value) { e.preventDefault(); return; }
    update();
    setStatus('ok', [{ b: 'Opening your mail app. ' }, 'The brief is in the message body. If nothing opens, use Copy brief instead.']);
  });

  /* Phones: the brief opens in the shared bottom sheet, and the back button closes it. */
  let sheetRun = null;
  let closedByBack = false;
  el.barOpen.addEventListener('click', () => {
    if (sheetRun) return;
    update();
    el.sheetBody.append(el.ticket);
    closedByBack = false;
    try { history.pushState({ briefSheet: true }, ''); } catch { /* the sheet still opens */ }
    sheetRun = openSheet(el.sheet, { returnFocus: el.barOpen, start: 1 });
    sheetRun.then(() => {
      sheetRun = null;
      el.home.prepend(el.ticket);
      if (!closedByBack && history.state && history.state.briefSheet) history.back();
    });
  });
  window.addEventListener('popstate', () => {
    if (!sheetRun) return;
    closedByBack = true;
    sheetRun.close(null);
  });

  /* Start over: asked first, and undoable afterwards. */
  el.reset.addEventListener('click', async () => {
    const choice = await openActionSheet({
      title: 'Clear every answer?',
      message: 'The brief goes back to empty.',
      actions: [{ label: 'Clear answers', value: 'clear', danger: true }],
      cancelLabel: 'Keep them',
      anchor: el.reset,
    });
    if (choice !== 'clear') return;
    const before = readRaw();
    apply({ lead: DEFAULT_LEAD });
    showLead(false);
    el.status.dataset.state = '';
    el.status.replaceChildren();
    update({ save: false });
    draft.clear();
    toast('Answers cleared', {
      action: 'Undo',
      onAction: () => {
        apply(before);
        if (String(before.lead).trim() !== String(DEFAULT_LEAD)) showLead(true);
        update();
      },
    });
  });

  // Pasted text longer than a field allows is cut to fit by the browser; the brief is cut again in validateBrief.
  form.addEventListener('input', () => update());
  form.addEventListener('change', () => update());
  el.email.addEventListener('blur', () => update());

  /* Restore a draft from earlier in this tab, then draw. */
  const saved = draft.load();
  if (saved) apply(saved);
  showLead(String(el.lead.value).trim() !== String(DEFAULT_LEAD));
  update({ save: false });
  el.copy.disabled = false;
  if (saved) {
    const n = pointsSet(current.state, current.runway);
    if (n > 0) {
      document.documentElement.dataset.draft = String(n);
      document.dispatchEvent(new CustomEvent('planner:restored'));
    }
  }
}
