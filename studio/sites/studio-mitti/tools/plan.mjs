// Draws a small floor plan from a project's room list. 10 units = 1 metre.
// Walls come from room edges; doors, courtyard openings and windows are
// placed by rule from which rooms touch, so the drawing follows the data.

const U = 10;
const r = (n) => +n.toFixed(1);

function edges(room) {
  const { x, y, w, d } = room;
  return [
    { o: 'h', c: y, a: x, b: x + w, side: 'top', room },
    { o: 'h', c: y + d, a: x, b: x + w, side: 'bottom', room },
    { o: 'v', c: x, a: y, b: y + d, side: 'left', room },
    { o: 'v', c: x + w, a: y, b: y + d, side: 'right', room },
  ];
}

// subtract a list of [a,b] intervals from [a,b]
function minus(a, b, cuts) {
  let out = [[a, b]];
  for (const [ca, cb] of cuts) {
    out = out.flatMap(([p, q]) => {
      if (cb <= p || ca >= q) return [[p, q]];
      const res = [];
      if (ca > p) res.push([p, ca]);
      if (cb < q) res.push([cb, q]);
      return res;
    });
  }
  return out.filter(([p, q]) => q - p > 0.01);
}

const seg = (e, a, b) => (e.o === 'h' ? `M${r(a * U)} ${r(e.c * U)}H${r(b * U)}` : `M${r(e.c * U)} ${r(a * U)}V${r(b * U)}`);

export function planSVG(project, { large = false, id = '' } = {}) {
  const rooms = project.rooms;
  const W = Math.max(...rooms.map((q) => q.x + q.w));
  const D = Math.max(...rooms.map((q) => q.y + q.d));
  const solid = rooms.filter((q) => !q.court);
  const courts = rooms.filter((q) => q.court);
  const all = rooms.flatMap(edges);

  let inner = '', outer = '', erase = '', thin = '', hair = '', court = '', labels = '';
  const doors = new Map(solid.map((q) => [q, 0]));   // ways into each room, checked below
  const count = (q) => doors.has(q) && doors.set(q, doors.get(q) + 1);
  const links = [];                                   // every door and courtyard opening, as a pair of rooms
  const barred = (a, b) => (project.walls || []).some(([i, j]) => (rooms[i] === a && rooms[j] === b) || (rooms[i] === b && rooms[j] === a));
  const entry = project.entry ? { ...project.entry, room: rooms[project.entry.room] } : null;
  const party = project.party || [];
  let entryMark = '';

  for (const e of solid.flatMap(edges)) {
    const touching = (set) => all
      .filter((f) => f.room !== e.room && set(f.room) && f.o === e.o && Math.abs(f.c - e.c) < 0.01)
      .map((f) => [Math.max(e.a, f.a), Math.min(e.b, f.b), f.room])
      .filter(([p, q]) => q - p > 0.01);
    const shared = touching((q) => !q.court);
    const toCourt = touching((q) => q.court);
    inner += seg(e, e.a, e.b);
    const ext = minus(e.a, e.b, shared);
    for (const [p, q] of ext) outer += seg(e, p, q);

    // doors between rooms: handled once, from the right and bottom edges
    if (e.side === 'right' || e.side === 'bottom') {
      for (const [p, q, other] of shared) {
        if (q - p < 1.5 || barred(e.room, other)) continue;
        count(e.room); count(other); links.push([e.room, other]);
        const a = p + 0.45, b = a + 0.9;
        erase += seg(e, a, b);
        if (e.o === 'h') {
          thin += `M${r(a * U)} ${r(e.c * U)}v${-0.9 * U}`;
          hair += `M${r(a * U)} ${r((e.c - 0.9) * U)}A${0.9 * U} ${0.9 * U} 0 0 1 ${r(b * U)} ${r(e.c * U)}`;
        } else {
          thin += `M${r(e.c * U)} ${r(a * U)}h${-0.9 * U}`;
          hair += `M${r((e.c - 0.9) * U)} ${r(a * U)}A${0.9 * U} ${0.9 * U} 0 0 0 ${r(e.c * U)} ${r(b * U)}`;
        }
      }
    }
    // wide openings onto a courtyard
    for (const [p, q, yard] of toCourt) {
      if (q - p < 2) continue;
      count(e.room); links.push([e.room, yard]);
      const w = Math.min(2.4, q - p - 1);
      const a = (p + q) / 2 - w / 2, b = a + w;
      erase += seg(e, a, b);
      hair += seg(e, a, b);
    }
    // windows in outside walls
    const outside = minus(e.a, e.b, [...shared, ...toCourt]);
    const isEntry = entry && entry.room === e.room && entry.side === e.side;
    if (isEntry && outside.length) {
      // the front door: a leaf, its swing, and an arrow outside
      const [p, q] = outside.reduce((m, x) => (x[1] - x[0] > m[1] - m[0] ? x : m));
      const a = p + (q - p) * (entry.at ?? 0.5) - 0.5, b = a + 1, c = e.c * U, A = a * U, B = b * U;
      const inward = e.side === 'top' || e.side === 'left' ? 1 : -1;
      erase += seg(e, a, b);
      if (e.o === 'h') {
        thin += `M${r(A)} ${r(c)}v${10 * inward}`;
        hair += `M${r(A)} ${r(c + 10 * inward)}A10 10 0 0 ${inward > 0 ? 0 : 1} ${r(B)} ${r(c)}`;
        entryMark = `<path class="pl-fillink pl-entry" d="M${r(A + 5)} ${r(c - 2.5 * inward)}l-3.6 ${-7 * inward}h7.2z"/>`;
      } else {
        thin += `M${r(c)} ${r(A)}h${10 * inward}`;
        hair += `M${r(c + 10 * inward)} ${r(A)}A10 10 0 0 ${inward > 0 ? 1 : 0} ${r(c)} ${r(B)}`;
        entryMark = `<path class="pl-fillink pl-entry" d="M${r(c - 2.5 * inward)} ${r(A + 5)}l${-7 * inward} -3.6v7.2z"/>`;
      }
      count(e.room);
    }
    const onParty = party.includes(e.side) && (e.c < 0.01 || Math.abs(e.c - (e.o === 'h' ? D : W)) < 0.01);
    for (const [p, q] of outside) {
      if (q - p < 2.6 || isEntry || onParty) continue;
      const w = Math.min(1.8, (q - p) * 0.36);
      const a = (p + q) / 2 - w / 2, b = a + w;
      erase += seg(e, a, b);
      const off = 1.1;
      if (e.o === 'h') thin += `M${r(a * U)} ${r(e.c * U - off)}H${r(b * U)}M${r(a * U)} ${r(e.c * U + off)}H${r(b * U)}M${r(a * U)} ${r(e.c * U - off)}v${off * 2}M${r(b * U)} ${r(e.c * U - off)}v${off * 2}`;
      else thin += `M${r(e.c * U - off)} ${r(a * U)}V${r(b * U)}M${r(e.c * U + off)} ${r(a * U)}V${r(b * U)}M${r(e.c * U - off)} ${r(a * U)}h${off * 2}M${r(e.c * U - off)} ${r(b * U)}h${off * 2}`;
    }
  }

  for (const c of courts) {
    court += `<rect class="pl-court" x="${c.x * U}" y="${c.y * U}" width="${c.w * U}" height="${c.d * U}" fill="url(#${id}-dots)"/>`;
    // garden wall where the courtyard meets the outside
    for (const e of edges(c)) {
      const met = all.filter((f) => f.room !== c && f.o === e.o && Math.abs(f.c - e.c) < 0.01)
        .map((f) => [Math.max(e.a, f.a), Math.min(e.b, f.b)]).filter(([p, q]) => q - p > 0.01);
      for (const [p, q] of minus(e.a, e.b, met)) thin += seg(e, p, q);
    }
    const cx = (c.x + c.w / 2) * U, cy = (c.y + c.d / 2) * U;
    const rad = Math.min(c.w, c.d) * U * 0.2;
    court += `<circle class="pl-tree" cx="${r(cx)}" cy="${r(cy)}" r="${r(rad)}"/><circle class="pl-tree" cx="${r(cx)}" cy="${r(cy)}" r="${r(rad * 0.18)}"/><path class="pl-hair" d="M${r(cx - rad)} ${r(cy)}h${r(rad * 2)}M${r(cx)} ${r(cy - rad)}v${r(rad * 2)}"/>`;
  }

  // Label size in drawing units, from the plan's width, so it is at least 11 px at the
  // narrowest the plan is ever shown (about 270 px).
  const FS = large ? Math.max(6.2, Math.round(((W * U + 68) * 11.6 / 270) * 10) / 10) : 6;
  const keys = [];
  if (large) {
    for (const q of rooms) {
      const cx = (q.x + q.w / 2) * U, cy = (q.y + q.d / 2) * U + (q.court ? q.d * U * 0.38 : 3);
      // A name is set across the room if it fits, up the page if the room is narrow but deep
      // (as on a working drawing), and shortened with a key under the plan if neither fits.
      const need = (name) => name.length * FS * 0.64 + 3;
      let name = q.name, turn = '';
      if (need(name) > q.w * U) {
        if (need(name) <= q.d * U) turn = ` transform="rotate(-90 ${r(cx)} ${r(cy - 2)})"`;
        else { name = q.name.slice(0, 3) + '.'; if (!keys.includes(`${name} = ${q.name}`)) keys.push(`${name} = ${q.name}`); }
      }
      labels += `<text class="pl-label" x="${r(cx)}" y="${r(cy)}" text-anchor="middle"${turn}>${name}</text>`;
    }
  }

  // A plan nobody can walk through is not a plan. Fail the build, not the visitor.
  for (const q of solid) {
    if (!q.name) throw new Error(`${project.name}: a room at ${q.x},${q.y} has no name`);
    if (!doors.get(q)) throw new Error(`${project.name}: ${q.name} at ${q.x},${q.y} has no door`);
  }
  if (!entry || !entryMark) throw new Error(`${project.name}: no front door`);
  // Reaching a room is not enough: nobody should cross a bathroom, a kitchen or
  // someone's bedroom to get to a bedroom or the living room.
  const passable = (q) => q.court || !/^(Bath|Kitchen|Bed|Store)$/.test(q.name);
  const seen = new Set([entry.room]);
  const queue = [entry.room];
  while (queue.length) {
    const a = queue.shift();
    if (a !== entry.room && !passable(a)) continue;
    for (const [x, y] of links) {
      const b = x === a ? y : y === a ? x : null;
      if (b && !seen.has(b)) { seen.add(b); queue.push(b); }
    }
  }
  for (const q of solid) {
    if (/^(Bed|Living)$/.test(q.name) && !seen.has(q)) throw new Error(`${project.name}: ${q.name} at ${q.x},${q.y} can only be reached through a bathroom, kitchen or bedroom`);
  }

  const pad = large ? 12 : 8;
  const extraR = large ? 44 : 0;
  const extraB = large ? 30 : 0;
  const vb = [-pad, -pad, W * U + pad * 2 + extraR, D * U + pad * 2 + extraB];
  let furniture = '';
  if (large) {
    const nx = W * U + 30, ny = 22;
    furniture += `<g class="pl-north" transform="rotate(${project.north || 0} ${nx} ${ny})"><circle cx="${nx}" cy="${ny}" r="12"/><path class="pl-fillink" d="M${nx} ${ny - 17}l5.5 17h-11z"/><path d="M${nx} ${ny}v12"/><text x="${nx}" y="${ny - 21}" text-anchor="middle">N</text></g>`;
    const by = D * U + 26;
    if (keys.length) furniture += `<text class="pl-key" x="84" y="${by + 3}">${keys.join(', ')}</text>`;
    furniture += `<g class="pl-bar"><path class="pl-fillink" d="M0 ${by}h10v3h-10zM20 ${by}h30v3h-30z"/><path d="M0 ${by}h50v3h-50z"/><text x="0" y="${by - 4}" text-anchor="middle">0</text><text x="20" y="${by - 4}" text-anchor="middle">2</text><text x="50" y="${by - 4}" text-anchor="middle">5 m</text></g>`;
  }
  const label = large ? `role="img" aria-label="Floor plan of ${project.name}: ${solid.length} rooms${courts.length ? ' around a courtyard' : ''}, ${W} by ${D} metres. The arrow marks the front door."` : 'aria-hidden="true" focusable="false"';

  return `<svg class="plan ${large ? 'plan--large' : 'plan--thumb'}" viewBox="${vb.map(r).join(' ')}"${large ? ` style="--pl-f:${FS}px"` : ''} ${label}>
  <defs><pattern id="${id}-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle class="pl-dot" cx="1.5" cy="1.5" r=".55"/><circle class="pl-dot" cx="4.5" cy="4.5" r=".55"/></pattern></defs>
  ${court}<path class="pl-inner" pathLength="1" d="${inner}"/><path class="pl-outer" pathLength="1" d="${outer}"/><path class="pl-erase" d="${erase}"/><path class="pl-thin" d="${thin}"/><path class="pl-hair" d="${hair}"/>${entryMark}${labels}${furniture}
</svg>`;
}

export function planArea(project) {
  const sqm = project.rooms.filter((q) => !q.court).reduce((s, q) => s + q.w * q.d, 0);
  return Math.round((sqm * 10.7639) / 10) * 10;
}
