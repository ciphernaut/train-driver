// The shape of a mine: the track under a hill that says `mine`, made one hollow. Every gallery,
// cavern and lever bay is a line with a width at each of its points; the hollow is all of them
// together, and a field says for any place how far it is from rock and how high the roof is. Where
// two roads meet their widths run into one another, so a junction needs no rule of its own.
// Heights are over the track datum, places in the world's x and z. Pure: no three.js, no DOM.
import { pose, locate } from './layout.js';

/** Where a point lever stands: this far to the side of the toe, and this far behind it, m (src/levers.js). */
export const LEVER = { out: 2.7, back: 1 };

/** May a lever be thrown from where the camera is? Each is the mine that place is in, or null: a lever in a mine is thrown from inside that mine only. */
export const leverReach = (cameraMine, leverMine) => !leverMine || cameraMine === leverMine;

/** Is a place that deep in a mine (`depthAt`) left off the map? Where it is quite dark, until the mine is lit. */
export const mapHides = (depth, lit) => depth >= 1 && !lit;

export const MINE = {
  step: 1,          // a point of a line every so often, m
  bay: 1.6,         // a lever bay's half-width at the lever,
  bayBack: 4,       // how far back from there it is drawn out, for the lever to be seen from a train coming up to the points,
  bayEnd: 0.6,      // and its half-width at that end
  ease: 6,          // a cavern comes to its full width over this much of its length
  thin: 1.2,        // less rock than this between two roads is thin,
  run: 5,           // and is reported where it goes on for this long
  grid: 0.75,       // drawing: the squares the hollow is cut into,
  rough: 0.45,      // how far the rock is roughened,
  lattice: 1.1,     // how big the lumps are,
  course: 1.2,      // how often a wall is cut in height,
  portal: 4.6,      // how deep a portal stands,
  sets: 6,          // how far apart the timber sets are,
  lampEvery: 22,    // and the lamps
  deep: 25,         // this far from the mouth it is quite dark
  grace: 1,         // a camera this far into the rock is still in the mine
  out: 6,           // a gallery's line goes on this far out of its mouth, so that its walls run square to the opening
  ahead: 9,         // a view in the mine stands this far ahead of the train, or behind it,
  eye: 3.1,         // this high
};

/**
 * What a camera view does while the engine is in a mine: 'own' keeps its own place, 'bored' goes into the
 * gallery ahead of the train and watches it come on, 'behind' follows it along the track.
 */
export const viewIn = mode => ({ cab: 'own', free: 'own', walk: 'own', tail: 'behind' })[mode] || 'bored';

/** Where along its route a view in the mine stands, and which end of the train it watches: { s, to }. Ahead of the way the train is going, beyond its tail when it backs; `view` 'behind' is always beyond the tail. */
export function boredAt(train, view = 'bored') {
  const backing = train.backing || train.speed < -0.05;
  return view === 'behind' || backing ? { s: train.s - train.length - MINE.ahead, to: 'tail' } : { s: train.s + MINE.ahead, to: 'front' };
}

// A value from 0 to 1 for a corner of the lattice, by whole numbers alone, so it is the same on every machine.
function hashed(i, j, k) {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 0xffffffff;
}
/**
 * How far the rock is roughened at a place, 0 to 1: smooth, a value at each corner of a lattice of
 * `MINE.lattice` and straight between. (A hash of the place itself stood bright spikes in the walls,
 * where two corners of the rock came close together.)
 */
export function rockNoise(x, y, z) {
  const u = x / MINE.lattice, v = y / MINE.lattice, w = z / MINE.lattice, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
  const mix = (a, b, t) => a + (b - a) * t;
  const line = (dj, dk) => mix(hashed(i, j + dj, k + dk), hashed(i + 1, j + dj, k + dk), u - i);
  return mix(mix(line(0, 0), line(1, 0), v - j), mix(line(0, 1), line(1, 1), v - j), w - k);
}

/** The roof between springing and crown (0 to 1), against how far in from the wall in half-widths: the bore's own arch (`boreProfile` in src/tunnel.js). */
export const ARCH = [[0, 0], [0.28, 13 / 19], [1, 1]];
function arch(u) {
  const [, [u1, h1]] = ARCH;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u < u1 ? h1 * u / u1 : h1 + (1 - h1) * (u - u1) / (1 - u1);
}

const JOINT = 0.02;       // a mouth nearer than this past the joint of two pieces is at the joint, m
const NO_ROOF = 6.5;      // the roof a camera in the rock is judged by, m
const CELL = 16;          // the field's buckets, m

/** A place on a segment, in the world: where, and which way the segment runs. */
function placeOn(seg, d) {
  const p = pose(seg, d);
  return { x: p.x, z: -p.y, tx: Math.cos(p.th), tz: -Math.sin(p.th) };
}
/** The same, set out that far to the right and that far along. */
const setOut = (p, right, along) => [p.x - p.tz * right + p.tx * along, p.z + p.tx * right + p.tz * along];

/**
 * The parts of a mine: { parts, mouths, problems }. `def` is the hill's `mine`; the ground answers
 * `covered(x, z)` (is the track there in a tunnel), `within(x, z)` (is it under this hill) and
 * `hill(x, z)` (how high the hillside stands over the land); `boreFor` is that of src/tunnel.js.
 */
export function mineParts(net, def, { covered, within, hill, boreFor }) {
  const parts = [], mouths = [], problems = [];
  const open = (seg, d) => { const p = placeOn(seg, d); return !covered(p.x, p.z); };
  const inMine = (seg, d) => { const p = placeOn(seg, d); return covered(p.x, p.z) && within(p.x, p.z); };

  for (const seg of net.segments) {
    const n = Math.max(1, Math.ceil(seg.len / MINE.step)), at = i => (i / n) * seg.len;
    // The end of a run between a sample in the mine and the next, outside it: exactly where the
    // tunnel begins if that is the open (as src/tunnel.js finds it: the portal stands there), else the sample.
    const endOf = (i, j) => {
      if (!open(seg, at(j))) return { d: at(i), mouth: false };
      let a = at(i), b = at(j);
      for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (open(seg, m)) b = m; else a = m; }
      return { d: (a + b) / 2, mouth: true };
    };
    // The end of a run at the segment's own end: a mouth only if the next piece begins in the open.
    // (Looked for a hair past JOINT, as much as the halving may be out by, so that a run addGallery drops as
    // too short always leaves its mouth here. Within that hair there may be two, but never none.)
    const jointAt = end => {
      const on = seg.ends[end][0];
      return { d: end ? seg.len : 0, mouth: !!on && open(on.seg, on.end ? on.seg.len - JOINT - 0.0002 : JOINT + 0.0002) };
    };
    let from = null;
    for (let i = 0; i <= n; i++) {
      const on = inMine(seg, at(i));
      if (on && !from) from = i ? endOf(i, i - 1) : jointAt(0);
      if (!from || (on && i < n)) continue;
      addGallery(seg, from, on ? jointAt(1) : endOf(i - 1, i));
      from = null;
    }
  }
  function addGallery(seg, from, to) {
    const long = to.d - from.d;
    if (long < JOINT) return;
    const bore = boreFor(seg), line = [], n = Math.ceil(long / MINE.step);
    for (let i = 0; i <= n; i++) { const p = placeOn(seg, from.d + long * i / n); line.push([p.x, p.z]); }
    for (const [end, way] of [[from, -1], [to, 1]]) if (end.mouth) {
      const p = placeOn(seg, end.d), tx = p.tx * way, tz = p.tz * way;
      mouths.push({ x: p.x, z: p.z, tx, tz, ...bore });
      for (let m = MINE.step; m <= MINE.out; m += MINE.step) {
        const beyond = [p.x + tx * m, p.z + tz * m];
        if (way > 0) line.push(beyond); else line.unshift(beyond);
      }
    }
    parts.push({ kind: 'gallery', line, halves: line.map(() => bore.half), spring: bore.spring, crown: bore.crown, seg, d0: from.d, d1: to.d });
  }

  mouths.forEach((a, i) => { for (const b of mouths.slice(i + 1)) {
    const dx = b.x - a.x, dz = b.z - a.z, apart = Math.hypot(dx, dz);
    if (a.tx * b.tx + a.tz * b.tz < 0 && dx * a.tx + dz * a.tz < 0 && apart <= Math.max(reachOf(a), reachOf(b))) problems.push(`mouths ${apart.toFixed(1)} m apart face away from each other: the mine between them is too short`);
  } });

  for (const c of def.caverns || []) {
    const { part, problem } = cavern(net, c, { covered, within, hill, boreFor });
    if (part) parts.push(part); else problems.push(`cavern "${c.name}": ${problem}`);
  }

  for (const sw of net.switches) {
    const legs = [...sw.legs.straight, ...sw.legs.branch], toeSeg = sw.legs.straight[0];
    const spots = legs.flatMap(seg => { const n = Math.max(1, Math.ceil(seg.len / MINE.step)); return Array.from({ length: n + 1 }, (_, i) => [seg, (i / n) * seg.len]); });
    if (spots.some(s => inMine(...s)) && spots.some(s => open(...s))) problems.push(`points "${sw.id}" lie across the mouth`);
    if (!inMine(toeSeg, 0)) continue;
    const toe = placeOn(toeSeg, 0), { spring, crown } = boreFor(toeSeg);
    for (const side of [-1, 1]) {
      const line = [LEVER.back, LEVER.back + MINE.bayBack].map(back => setOut(toe, side * LEVER.out, -back));
      parts.push({ kind: 'bay', line, halves: [MINE.bay, MINE.bayEnd], spring, crown });
    }
  }
  return { parts, mouths, problems };
}

/** One cavern: { part }, or { problem } saying why it cannot be. */
function cavern(net, { name, near, alongM = 0, lengthM, halfM, crownM, lamp, glow }, { covered, within, hill, boreFor }) {
  if (!net.labels[near]) return { problem: `nothing in the layout is called "${near}"` };
  if (![lengthM, halfM, crownM].every(v => v > 0 && v < Infinity) || !Number.isFinite(alongM)) return { problem: 'lengthM, halfM and crownM must be numbers over 0, and alongM a number' };
  const n = Math.ceil(lengthM / MINE.step), on = [];
  for (let i = 0; i <= n; i++) {
    const { seg, d } = locate(net, near, alongM + lengthM * i / n);
    on.push({ ...placeOn(seg, d), bore: boreFor(seg).half });
  }
  // `locate` stops at the buffers: a step that falls short has run out of track.
  if (on.some((p, i) => i && Math.hypot(p.x - on[i - 1].x, p.z - on[i - 1].z) < 0.95 * lengthM / n)) return { problem: 'runs past the end of the track' };
  if (!on.every(p => covered(p.x, p.z) && within(p.x, p.z))) return { problem: 'not all of its line is in the tunnel under this hill' };
  const least = Math.min(...on.flatMap(p => [-halfM, 0, halfM].map(off => hill(...setOut(p, off, 0)))));
  if (least < crownM + 1) return { problem: `the hill is too low: ${least.toFixed(1)} m at the least over it, and a roof of ${crownM} m needs ${crownM + 1}` };
  const halves = on.map((p, i) => {
    const k = i / n, t = Math.min(1, Math.min(k, 1 - k) * lengthM / MINE.ease), bore = on[0].bore + (on[n].bore - on[0].bore) * k;
    return bore + (halfM - bore) * t * t * (3 - 2 * t);
  });
  const part = { kind: 'cavern', line: on.map(p => [p.x, p.z]), halves, spring: 0.55 * crownM, crown: crownM, name };
  if (lamp) part.lamp = lamp;
  if (glow) part.glow = glow;
  return { part };
}

/**
 * How far off a mouth still says what is outside it, m: far enough to take in all of the line drawn
 * on beyond it, its round end and a camera's grace. (At 8 m flat the end of a standard bore's, 9.2 m
 * out, was a piece of mine in the open.)
 */
const reachOf = m => Math.max(8, MINE.out + m.half + MINE.grace);

/**
 * How far a place is outside the mouths' planes, m: 0 inside the mine, or too far from every mouth
 * for them to say. Where mouths that face the same way stand close together a place is outside only
 * if it is outside each of them, by the least: else the plane of one would stand as rock across the
 * road into another. One that faces the other way excuses nothing: all that is outside one end of a
 * short mine is on the inner side of its other end.
 */
function outsideOf(mouths, x, z) {
  const near = mouths.filter(m => Math.hypot(x - m.x, z - m.z) <= reachOf(m)), out = m => (x - m.x) * m.tx + (z - m.z) * m.tz;
  let most = 0;
  for (const a of near) {
    let least = Infinity;
    for (const b of near) if (b === a || a.tx * b.tx + a.tz * b.tz > 0) least = Math.min(least, out(b));
    most = Math.max(most, least);
  }
  return most > 1e-6 ? most : 0;          // (a hair, or the plane itself is now and then outside by rounding)
}

/**
 * The hollow the parts make together: { sd, roof, inside, holds, box }.
 * `sd(x, z)`: metres to the nearest wall, negative in the open. `roof(x, z)`: how high the roof is, 0 in rock.
 * `inside(x, y, z, keep)`: in the open, that clear of wall, floor and roof. `holds(x, y, z)`: is a
 * camera here in the mine, `MINE.grace` to spare. `box`: { x0, x1, z0, z1 } round every part.
 */
export function mineField(parts, mouths = []) {
  // Every span of every line, and which buckets it passes through.
  const spans = [], box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
  let widest = 0;
  parts.forEach(({ line, halves }, part) => {
    line.forEach(([x, z], i) => {
      const h = halves[i];
      widest = Math.max(widest, h);
      box.x0 = Math.min(box.x0, x - h); box.x1 = Math.max(box.x1, x + h);
      box.z0 = Math.min(box.z0, z - h); box.z1 = Math.max(box.z1, z + h);
      if (!i) return;
      const [ax, az] = line[i - 1], dx = x - ax, dz = z - az;
      spans.push({ part, ax, az, dx, dz, per: 1 / (dx * dx + dz * dz || 1), half: halves[i - 1], more: h - halves[i - 1] });
    });
  });
  const cell = v => Math.floor(v / CELL), i0 = cell(box.x0), i1 = cell(box.x1), j0 = cell(box.z0), j1 = cell(box.z1);
  const wide = spans.length ? i1 - i0 + 1 : 0, buckets = Array.from({ length: spans.length ? wide * (j1 - j0 + 1) : 0 }, () => []);
  for (const s of spans) {
    const x = [s.ax, s.ax + s.dx], z = [s.az, s.az + s.dz];
    for (let j = cell(Math.min(...z)); j <= cell(Math.max(...z)); j++) for (let i = cell(Math.min(...x)); i <= cell(Math.max(...x)); i++) buckets[(j - j0) * wide + i - i0].push(s);
  }

  // The nearest place on each part's line, among the spans looked at: how far off it is, and the
  // half-width there. (Of a part's own spans the nearest counts, not the one whose wall is: a
  // cavern then has at every place along it just the width it is given there.)
  const far = new Float64Array(parts.length), halfAt = new Float64Array(parts.length), met = [];
  const look = (i, j, x, z) => {
    for (const s of buckets[(j - j0) * wide + i - i0]) {
      const px = x - s.ax, pz = z - s.az, t = Math.min(1, Math.max(0, (px * s.dx + pz * s.dz) * s.per));
      const qx = px - s.dx * t, qz = pz - s.dz * t, d = Math.sqrt(qx * qx + qz * qz), p = s.part;
      if (!met.includes(p)) { met.push(p); far[p] = Infinity; }
      if (d < far[p]) { far[p] = d; halfAt[p] = s.half + s.more * t; }
    }
  };

  function sd(x, z) {
    if (!spans.length) return Infinity;
    const ci = cell(x), cj = cell(z), edge = Math.min(x - ci * CELL, (ci + 1) * CELL - x, z - cj * CELL, (cj + 1) * CELL - z);
    let best = Infinity;
    met.length = 0;
    // Ring by ring outwards, only where there are buckets. What is nearer than the ring to come is
    // settled; the walk ends when nothing in that ring could have a nearer wall.
    const last = Math.max(Math.abs(ci - i0), Math.abs(ci - i1), Math.abs(cj - j0), Math.abs(cj - j1));
    for (let ring = Math.max(0, i0 - ci, ci - i1, j0 - cj, cj - j1); ring <= last; ring++) {
      for (let i = Math.max(i0, ci - ring); i <= Math.min(i1, ci + ring); i++) {
        if (Math.abs(i - ci) === ring) for (let j = Math.max(j0, cj - ring); j <= Math.min(j1, cj + ring); j++) look(i, j, x, z);
        else { if (cj - ring >= j0) look(i, cj - ring, x, z); if (cj + ring <= j1) look(i, cj + ring, x, z); }
      }
      const settled = ring < last ? ring * CELL + edge : Infinity;
      best = Infinity;
      for (const p of met) if (far[p] <= settled) best = Math.min(best, far[p] - halfAt[p]);
      if (best <= settled - widest) break;
    }
    return Math.max(best, outsideOf(mouths, x, z) || -Infinity);
  }

  function roof(x, z) {
    if (!spans.length || outsideOf(mouths, x, z)) return 0;
    met.length = 0;
    for (let j = Math.max(j0, cell(z - widest)); j <= Math.min(j1, cell(z + widest)); j++) for (let i = Math.max(i0, cell(x - widest)); i <= Math.min(i1, cell(x + widest)); i++) look(i, j, x, z);
    let high = 0;
    for (const p of met) if (far[p] < halfAt[p]) { const { spring, crown } = parts[p]; high = Math.max(high, spring + (crown - spring) * arch(1 - far[p] / halfAt[p])); }
    return high;
  }

  const inside = (x, y, z, keep = 0.4) => y >= keep && sd(x, z) <= -keep && y <= roof(x, z) - keep;
  const holds = (x, y, z) => y >= -1 && sd(x, z) <= MINE.grace && y <= (roof(x, z) || NO_ROOF) + 2;
  return { sd, roof, inside, holds, box };
}

/**
 * How deep in the mine a place is: 0 outside, 1 from `MINE.deep` on. It goes by the straight distance
 * to the nearest mouth's middle, and close to the mouth by no more than four times the distance in from
 * its plane: beside the centre line it then rises from nothing there too, and does not step. (Where
 * mouths that face the same way stand close together, in from the plane of the one it is furthest in
 * from: by the nearest's alone it fell to nothing where the road into another passes that plane. It can
 * still step where one of two such mouths comes to the edge of its reach, and is counted or not: by up to
 * 0.298 with mouths 8.65 m aside and 9 m on, in a probe. The contract allows a mine one mouth; a cure
 * would need one mouth to give way to the other by degrees.)
 */
export function depthAt(field, mouths, x, z) {
  let near = null, far = Infinity;
  for (const m of mouths) { const d = Math.hypot(x - m.x, z - m.z); if (d < far) { far = d; near = m; } }
  if (!near || outsideOf(mouths, x, z) || field.sd(x, z) > MINE.grace) return 0;
  if (far <= reachOf(near)) {
    const inFrom = m => (m.x - x) * m.tx + (m.z - z) * m.tz;
    const beside = mouths.filter(m => m === near || (m.tx * near.tx + m.tz * near.tz > 0 && Math.hypot(x - m.x, z - m.z) <= reachOf(m)));
    far = Math.min(far, 4 * Math.max(0, ...beside.map(inFrom)));
  }
  return Math.min(1, far / MINE.deep);
}

/** Where a gallery has only a thin wall between it and the next open place, for `MINE.run` metres or more: [{ x, z, lengthM }], at the middle of each. */
export function thinRock(parts, field) {
  const thinAt = ({ line, halves }, i) => {
    const [x, z] = line[i], a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    if (field.sd(x, z) >= 0) return false;                       // on the line drawn on beyond a mouth
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, p = { x, z, tx: (b[0] - a[0]) / long, tz: (b[1] - a[1]) / long };
    for (const side of [-1, 1]) {
      let rock = false;
      for (let k = 0; k <= Math.round(MINE.thin / 0.02); k++) {
        const d = field.sd(...setOut(p, side * (halves[i] + k * 0.02), 0));
        if (d > 0) rock = true; else if (rock) return true;
      }
    }
    return false;
  };
  const runs = [];
  for (const part of parts) if (part.kind === 'gallery') part.line.forEach(([x, z], i) => {
    if (!thinAt(part, i)) return;
    const run = runs.at(-1), last = run?.at(-1), step = last ? Math.hypot(x - last.x, z - last.z) : Infinity;
    if (step <= 1.5) run.push({ x, z, along: last.along + step }); else runs.push([{ x, z, along: 0 }]);
  });
  return runs.filter(run => run.at(-1).along >= MINE.run).map(run => {
    const lengthM = run.at(-1).along, { x, z } = run.find(p => p.along >= lengthM / 2);
    return { x, z, lengthM };
  });
}

const HUNG = 0.35, HUNG_HIGH = 0.6;       // a lamp hangs this far under a gallery's roof, and under a cavern's, m

/**
 * Where a mine's lamps hang: [{ x, y, z, always, glow }]. One in the middle of each cavern (`always`
 * if the scene says it is lit, `glow` the colour of its ore or null), and one every `MINE.lampEvery`
 * metres along the galleries, but in no cavern. The galleries are measured as one length, in the order
 * they come: each is one piece of track, and by itself mostly too short for a lamp.
 */
export function lampSpots(parts, field) {
  const caverns = parts.filter(p => p.kind === 'cavern'), rooms = mineField(caverns), spots = [];
  for (const { line, crown, lamp, glow } of caverns) {
    const n = line.length - 1, [a, b] = [line[Math.floor(n / 2)], line[Math.ceil(n / 2)]];         // (its points are evenly spaced)
    spots.push({ x: (a[0] + b[0]) / 2, y: crown - HUNG_HIGH, z: (a[1] + b[1]) / 2, always: !!lamp, glow: glow || null });
  }
  let from = 0, next = MINE.lampEvery / 2;
  for (const { kind, seg, d0, d1 } of parts) if (kind === 'gallery') {
    for (; next < from + d1 - d0; next += MINE.lampEvery) {
      const { x, z } = placeOn(seg, d0 + next - from);
      if (rooms.sd(x, z) > 0) spots.push({ x, y: field.roof(x, z) - HUNG, z, always: false, glow: null });
    }
    from += d1 - d0;
  }
  return spots;
}
