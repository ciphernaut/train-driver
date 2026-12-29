// A layout is a list of track pieces; this turns one into the network the trains run on.
// No three.js here: positions are flat 2D metres (x, y) with heading th, +y to the left of +x.
// world.js maps that to the scene as (x, height, -y).
//
// Layout format:
//   { runs: [ { from: 'label.port', pieces: 'S16*40 SW104R:in S16*8 R120R*8 ...' }, ... ],
//     (a run may also be { ..., bank: true }: where it is raised it stands on an earth bank,
//      src/bank.js, not the brick viaduct; never where it crosses another track or a river; or
//      { ..., limit: 4.5 }: no train may go faster over it, metres a second, whatever its curves
//      allow, and a board says so where a train meets it; or
//      { ..., gauge: 'narrow' }: the rails it carries, 'standard' (when nothing is said),
//      'narrow' or 'both' (the narrow pair inside the standard one), see src/gauge.js)
//     stops: [ { at: 'label', clearM: 70, ... } ],   clearM: how far round the stop the ground is levelled
//     fast: [ 'label', ... ],      points whose diverging route leads to the outer line: a train
//                                  being driven flat out is turned onto it, others keep off
//     trail: [ 'label', ... ],     points that are only ever a way in (the far end of a crossover on a
//                                  line worked both ways): a train that meets them toe first keeps
//                                  straight on, unless it is driven and their lever is thrown
//     escape: [ 'label', ... ],    `trail` points on a line worked one way, whose branch leads on to a
//                                  line worked either way: a train under the player's hand that meets
//                                  them toe first (so it is running against the traffic) takes the branch
//     lines: 'each-way',           there is no outer line: the breakdown crane and engines off shed go
//                                  as any train would (by default they keep to the outer line)
//     rejoin: [ 'label', ... ],    points on the outer line whose diverging route leads back to
//                                  the main line: taken by everything but a train driven flat out
//     yard: { arrive: 'label', depart: 'label', stalls, open, road, roofFrom, look, side, spares },
//                                  an engine shed: a turntable where the lines of the two labelled TTE
//                                  pieces cross, or midway where they face each other on one line 96
//                                  studs apart (a through shed, the fan away from the running line;
//                                  `side`: 'left' | 'right' of the road on shed says otherwise).
//                                  `stalls` shed roads (6), `open` of them at each end with no roof (0),
//                                  each `road` studs long (112), roofed from `roofFrom` m up (16);
//                                  `look`: 'plain' or 'works' (where an engine stands, see shed.js, and what is drawn, see shed-look.js).
//                                  (spares: 'all': every kind of engine no train has stands on shed)
//                                  Engines come on shed by one road and go off by the other (yard.js)
//     find: [ { loco: pack id, name, at: 'label', alongM, facing } ]   an engine left to be found: hidden from lists and map till a train the player is driving comes within 40 m of it (src/main.js)
//     standing: [ { at: 'label', alongM, rake: [pack ids], facing, hidden, gauge } ]   wagons left standing with their
//                                  front that far beyond a label: real ones, to be coupled (src/wagons.js).
//                                  facing -1: against the way the line is laid. hidden: to be found, and not
//                                  offered to couple till a driven train comes within 40 m. gauge 'narrow': those that can
//                                  are set narrow, on track that carries it
//     trains: [ { name, service, locos: [pack ids], rake: [pack ids], at: 'label', alongM } ]
//                                  the trains that run, the one the cameras open on first (see
//                                  fleet.js): `locos` are tried in order until one loads, `rake` is
//                                  what it hauls, and it starts with its front alongM (default 0)
//                                  beyond the label. Without it the engine runs its own list
//     shunt: { root: 'label', service, pilot }   a shunting yard (see shunt.js): everything beyond the labelled
//                                  piece, through facing points, is its track: sidings that end at
//                                  buffers, and a reception road if one runs through to points that
//                                  trail back into the line (where the yard ends). A stop on the
//                                  reception road that serves 'trip' is where goods trains exchange
//                                  wagons: those of `service` (default 'freight') make a trip there
//                                  after every third call. Yard track holds no blocks and has no signals.
//                                  `pilot: false`: a yard nobody works: no pilot is put in it, and its
//                                  wagons stand until a train takes them
//     grow: [ [main, outer], [main, outer] ]   two places on opposite sides of the loop, where the
//                                  line runs opposite ways: the labelled pieces after which a longer
//                                  world lays more line (grow.js), on the main line and on the outer
//                                  line 16 studs to its left. Both lines must be plain there
//     ways: { label: { straight: 'text', branch: 'text' } }   where each way at these points leads, for
//                                  the driver's desk ("to the south line"); either may be left out
//     lie: { label: 'branch', ... }  how points lie before any train has set them (straight otherwise):
//                                  which way a train backing through them goes if nobody throws them
//     legGauge: { 'label.branch': 'narrow', ... }  one leg ('straight' or 'branch') of labelled points
//                                  given its own gauge, apart from its run's
//     crossings: [ [ 'label', 'label' ], ... ]   two lines that cross on the level (where trains are
//                                  slow: there is no crossing piece, the rails just cross). Each
//                                  label is a plain piece on one of the lines, within 80 m of
//                                  where they cross. What lies within 4 m of the other line is
//                                  one block (signals.js), so only one train is ever on it
//     high: { points: [ 'label', ... ], service, every: 2 }   points whose diverging routes lead
//                                  onto a line of its own (the high line): a train of that service
//                                  takes them after every `every`-th call (1: always). May be a
//                                  list of such entries, for several services or several lines
//     outerServices: [ 'ore', ... ]   services that live on the outer line: their trains go
//                                  straight on at `rejoin` points and take `fast` points to get there }
// A run lays pieces end to end. The first run starts at the origin heading +x; later runs start
// at a port of a labelled piece (`from`), or at a place of their own (`at: [x, y, degrees]`, in
// studs before the layout is centred: a line that joins no other, such as one laid the other
// way round for trains running the other way). Each token is  ID[*count][^height][@port][:label] :
//   *count  repeat the piece
//   @port   enter the piece by this port, not by `a` (for example  SW104L@straight  to run
//           through points from the heel towards the toe)
//   TTE     the end of a road at the edge of a turntable (see `yard`); it joins nothing either
//   CH16    a gauge changer: it carries both gauges, standard on its `a` side and narrow on its `b`
//   BUF     buffer stops: the end of a siding, and the only end that may be left unjoined
//   :label  name the piece, so runs can start from it, stops can stand at it, and points have a name
//   ^height the line climbs (or falls) over these pieces to end `height` studs above the level
//           of the main line, easing in and out of the gradient; pieces after it stay at that
//           height until the next ^. Plain track only: points are always level. Track that is
//           raised is carried on a viaduct (viaduct.js); ends only join at the same height.
// Ends that meet (same place, opposite headings) are joined automatically, which is how a run
// closes a loop or rejoins the main line.
import { carries, runGauge } from './gauge.js';
import { GAUGE_STUDS, advance, getPiece, primLength } from './pieces.js';

export const STUD_M = 1.435 / GAUGE_STUDS;   // the game runs standard-gauge trains on L-gauge geometry
const JOIN_M = 0.02;                         // ends closer than this are the same joint
const NEAR_M = 3;                            // ends this close that do not join are reported

const inward = (piece, port) => (port === 'a' ? 0 : piece.ports[port].th + Math.PI);

function parseRun(text) {
  return text.trim().split(/\s+/).flatMap(tok => {
    const m = /^([A-Za-z0-9]+)(?:\*(\d+))?(?:\^(-?[\d.]+))?(?:@(\w+))?(?::(\w+))?$/.exec(tok);
    if (!m) throw new Error(`cannot read layout token "${tok}"`);
    const [, id, n = '1', to, port = 'a', label] = m;
    if (label && n !== '1') throw new Error(`"${tok}": a repeated piece cannot carry a label`);
    // A climb is shared out over the repeated pieces: `ramp` says which part of it this piece is.
    return Array.from({ length: Number(n) }, (_, i) => ({ id, port, label, ramp: to === undefined ? null : { to: Number(to), i, n: Number(n) } }));
  });
}

/** Position and heading at distance d along a segment. */
export function pose(seg, d, out = {}) {
  const th = seg.th + seg.k * d;
  if (seg.k === 0) { out.x = seg.x + d * Math.cos(seg.th); out.y = seg.y + d * Math.sin(seg.th); }
  else {
    out.x = seg.x + (Math.sin(th) - Math.sin(seg.th)) / seg.k;
    out.y = seg.y - (Math.cos(th) - Math.cos(seg.th)) / seg.k;
  }
  out.th = th;
  out.h = seg.h0 + (seg.h1 - seg.h0) * (d / seg.len);          // height above the level of the main line, m
  out.grade = (seg.h1 - seg.h0) / seg.len;
  return out;
}

export function compile(layout, { scale = STUD_M, centre = true } = {}) {
  const segments = [], switches = [], labels = {};
  const placed = [];

  function place(tok, turtle) {
    const piece = getPiece(tok.id);
    const entry = piece.ports[tok.port];
    if (!entry) throw new Error(`${tok.id} has no port "${tok.port}"`);
    // Rigid move taking the entry port (heading into the piece) onto the turtle.
    const phi = turtle.th - inward(piece, tok.port);
    const c = Math.cos(phi), s = Math.sin(phi);
    const toWorld = p => ({
      x: turtle.x + ((p.x - entry.x) * c - (p.y - entry.y) * s) * scale,
      y: turtle.y + ((p.x - entry.x) * s + (p.y - entry.y) * c) * scale,
      th: p.th + phi,
    });
    // Height: level, or this piece's share of a climb (eased, so the gradient comes on gently).
    const ease = t => t * t * (3 - 2 * t);
    let hIn = turtle.h || 0, hOut = hIn;
    if (tok.ramp) {
      if (piece.kind === 'switch') throw new Error(`${tok.id}: points cannot stand on a gradient`);
      const { to, i, n } = tok.ramp, target = to * scale;
      const from = i === 0 ? hIn : turtle.rampFrom;
      hIn = from + (target - from) * ease(i / n); hOut = from + (target - from) * ease((i + 1) / n);
      turtle.rampFrom = from;
    }
    const item = { id: tok.id, kind: piece.kind, label: tok.label, ports: {}, paths: {} };
    item.ports.a = { ...toWorld(piece.ports.a), th: phi + Math.PI, h: tok.port === 'a' ? hIn : hOut };      // headings point out of the piece
    let sw = null;
    if (piece.kind === 'switch') {
      sw = { id: tok.label || `points${switches.length + 1}`, piece: tok.id, state: 'straight', mode: 'auto',
             x: item.ports.a.x, y: item.ports.a.y, th: phi, legs: {} };
      switches.push(sw);
      item.sw = sw;
    }
    for (const path of piece.paths) {
      let p = piece.ports.a, gone = 0;
      const whole = path.prims.reduce((n, prim) => n + primLength(prim), 0);
      // Segments run from port a, so one entered by another port falls where the run climbs.
      const [ha, hb] = tok.port === 'a' ? [hIn, hOut] : [hOut, hIn];
      const segs = path.prims.map(prim => {
        const w = toWorld(p), l = primLength(prim);
        const seg = {
          h0: ha + (hb - ha) * (gone / whole), h1: ha + (hb - ha) * ((gone + l) / whole),
          i: segments.length, x: w.x, y: w.y, th: w.th, len: l * scale,
          k: prim.len !== undefined ? 0 : prim.turn / (prim.r * scale),
          ends: [[], []], piece: tok.id, sw, leg: sw ? path.to : null, stops: [],
        };
        segments.push(seg);
        p = advance(p, prim); gone += l;
        return seg;
      });
      for (let i = 1; i < segs.length; i++) {                 // primitives of one path follow on
        segs[i - 1].ends[1].push({ seg: segs[i], end: 0 });
        segs[i].ends[0].push({ seg: segs[i - 1], end: 1 });
      }
      item.paths[path.to] = segs;
      item.ports[path.to] = { ...toWorld(piece.ports[path.to]), h: tok.port === 'a' ? hOut : hIn };
      if (sw) sw.legs[path.to] = segs;
    }
    // Where the run goes on: out of the far port, or out of the toe when entered by a heel.
    const exit = tok.port === 'a' ? piece.paths[0].to : 'a';
    // A label marks the point where the run entered the piece, facing the way the run was going.
    const first = piece.paths.find(p => p.to === (tok.port === 'a' ? exit : tok.port));
    const along = item.paths[first.to];
    item.at = tok.port === 'a' ? { seg: along[0], d: 0, dir: 1 } : { seg: along.at(-1), d: along.at(-1).len, dir: -1 };
    if (tok.label) {
      if (labels[tok.label]) throw new Error(`label "${tok.label}" is used twice`);
      labels[tok.label] = item;
    }
    placed.push(item);
    return { ...item.ports[exit], h: hOut, rampFrom: turtle.rampFrom };
  }

  layout.runs.forEach((run, n) => {
    let turtle = { x: 0, y: 0, th: 0 };
    if (run.from) {
      const [label, port] = run.from.split('.');
      const item = labels[label];
      if (!item?.ports[port]) throw new Error(`run ${n}: nothing called "${run.from}"`);
      turtle = { ...item.ports[port] };
    } else if (run.at) turtle = { x: run.at[0] * scale, y: run.at[1] * scale, th: (run.at[2] || 0) * Math.PI / 180 };   // a line of its own (one laid the other way round): studs, degrees
    else if (n > 0) throw new Error(`run ${n} needs a "from" or an "at"`);
    const first = segments.length;
    for (const tok of parseRun(run.pieces)) turtle = place(tok, turtle);
    if (run.at && segments[first]) segments[first].own = true;   // where a line of its own begins: traffic runs the way it is laid (src/signals.js)
    if (run.bank) for (let i = first; i < segments.length; i++) segments[i].bank = true;   // on an earth bank where raised (src/bank.js)
    if (run.old) for (let i = first; i < segments.length; i++) segments[i].old = true;     // long disused: rusted and overgrown, slow and rough; its sections as ever, behind relic signals that still guard them (src/signals.js)
    if (run.limit !== undefined && !(Number.isFinite(run.limit) && run.limit > 0)) throw new Error(`run ${n}: limit is a positive number of metres a second, not ${JSON.stringify(run.limit)}`);
    if (run.limit) for (let i = first; i < segments.length; i++) segments[i].limit = run.limit;   // a speed limit of its own, m/s, straight or curved (src/limits.js)
    const gauge = runGauge(run.gauge);
    if (gauge) for (let i = first; i < segments.length; i++) segments[i].gauge = gauge;   // the rails it carries (src/gauge.js)
  });

  // Join ends that meet. A toe has two segments leaving it, so the neighbour gets two ways on.
  const ends = [];
  for (const seg of segments) for (const end of [0, 1]) {
    if (seg.ends[end].length) continue;                       // inside a multi-primitive path
    const p = pose(seg, end ? seg.len : 0);
    ends.push({ seg, end, x: p.x, y: p.y, h: p.h, th: end ? p.th : p.th + Math.PI });
  }
  // (Ends are looked for in buckets NEAR_M across, so a long line does not compare every end with every other.)
  const near = [], cells = new Map(), cellOf = (x, y) => Math.floor(x / NEAR_M) * 1000003 + Math.floor(y / NEAR_M);
  ends.forEach((e, i) => { const k = cellOf(e.x, e.y); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  for (let i = 0; i < ends.length; i++) {
    const a = ends[i], close = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cells.get(cellOf(a.x + dx * NEAR_M, a.y + dy * NEAR_M)) || []) if (j > i) close.push(j);
    for (const j of close.sort((m, n) => m - n)) {
    const b = ends[j], gap = Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h);
    if (gap > NEAR_M) continue;
    const facing = Math.cos(a.th - b.th) < -0.9999;
    if (gap <= JOIN_M && facing) {
      a.seg.ends[a.end].push({ seg: b.seg, end: b.end });
      b.seg.ends[b.end].push({ seg: a.seg, end: a.end });
    } else if (gap > JOIN_M && Math.cos(a.th - b.th) < 0) {
      near.push({ a, b, gapM: gap, gapStuds: gap / scale, angleDeg: (Math.acos(-Math.cos(a.th - b.th)) * 180) / Math.PI });
    }
    }
  }
  // An end that joins nothing is a mistake, unless it is the far end of a buffer-stop piece.
  const loose = ends.filter(e => !e.seg.ends[e.end].length);
  const buffers = loose.filter(e => e.seg.piece === 'BUF' && e.end === 1), tableEnds = loose.filter(e => e.seg.piece === 'TTE' && e.end === 1);
  const open = loose.filter(e => !buffers.includes(e) && !tableEnds.includes(e));
  // Only misses between ends that are still open matter (a joined end has neighbours close by).
  const misses = near.filter(n => open.some(e => e.seg === n.a.seg && e.end === n.a.end) && open.some(e => e.seg === n.b.seg && e.end === n.b.end));
  // Points that lead only to buffers: `dead` names the leg. Nothing runs that way by itself.
  let steps = 0;
  const ends_in_buffers = (seg, end) => {
    for (;;) {
      if (++steps > 20000) return false;                       // round and round: a running line
      const on = seg.ends[end];
      if (!on.length) return seg.piece === 'BUF' || seg.piece === 'TTE';
      if (on.length > 1) return on.every(c => ends_in_buffers(c.seg, 1 - c.end));
      seg = on[0].seg; end = 1 - on[0].end;
    }
  };
  for (const sw of switches) for (const leg of ['straight', 'branch']) {
    steps = 0;
    if (ends_in_buffers(sw.legs[leg].at(-1), 1)) sw.dead = leg;
  }
  // Points where one way leads to a turntable within 600 m and the other does not: `toShed`
  // names that way, for an engine going on shed.
  const reaches = (seg, end, left) => {
    for (; left > 0;) {
      const on = seg.ends[end];
      if (!on.length) return seg.piece === 'TTE';
      if (on.length > 1) return on.some(c => reaches(c.seg, 1 - c.end, left - c.seg.len));
      seg = on[0].seg; end = 1 - on[0].end; left -= seg.len;
    }
    return false;
  };
  for (const sw of switches) {
    const [a, b] = ['straight', 'branch'].map(leg => reaches(sw.legs[leg].at(-1), 1, 600));
    if (a !== b) sw.toShed = a ? 'straight' : 'branch';
  }

  let dx = 0, dy = 0;                                         // how far centring moves everything
  if (centre) {                                               // put the middle of the layout at the origin
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const seg of segments) { x0 = Math.min(x0, seg.x); x1 = Math.max(x1, seg.x); y0 = Math.min(y0, seg.y); y1 = Math.max(y1, seg.y); }
    dx = (x0 + x1) / 2; dy = (y0 + y1) / 2;
    for (const seg of segments) { seg.x -= dx; seg.y -= dy; }
    for (const sw of switches) { sw.x -= dx; sw.y -= dy; }
    for (const item of placed) for (const p of Object.values(item.ports)) { p.x -= dx; p.y -= dy; }
  }

  for (const key of ['fast', 'rejoin', 'trail', 'escape']) for (const id of layout[key] || []) {
    const sw = switches.find(x => x.id === id);
    if (!sw) throw new Error(`${key}: no points called "${id}"`);
    sw[key] = true;
  }
  for (const [id, says] of Object.entries(layout.ways || {})) {
    const sw = switches.find(x => x.id === id);
    if (!sw) throw new Error(`ways: no points called "${id}"`);
    sw.says = says;
  }
  for (const [id, leg] of Object.entries(layout.lie || {})) {
    const sw = switches.find(x => x.id === id);
    if (!sw || !sw.legs[leg]) throw new Error(`lie: no points called "${id}" with a way "${leg}"`);
    sw.state = leg;
  }
  for (const [key, says] of Object.entries(layout.legGauge || {})) {
    const [id, leg] = key.split('.');
    const segs = switches.find(x => x.id === id)?.legs[leg];
    if (!segs) throw new Error(`legGauge: no points called "${id}" with a way "${leg}"`);
    const gauge = runGauge(says);
    for (const seg of segs) { if (gauge) seg.gauge = gauge; else delete seg.gauge; }
  }
  for (const seg of segments) if (seg.piece === 'CH16') { seg.gauge = 'both'; seg.changer = true; }
  // What is wrong with the gauges, for tools/check-layout.mjs.  Positions are in studs as the
  // layout was laid, before centring: the frame of a run's `at` and of an open end's report.
  const faults = [];
  for (const item of placed) {
    const segs = Object.values(item.paths).flat();
    const where = `${item.id}${item.label ? ` "${item.label}"` : ''} at ${((segs[0].x + dx) / scale).toFixed(0)}, ${((segs[0].y + dy) / scale).toFixed(0)} studs`;
    if (getPiece(item.id).narrowOnly && segs.some(seg => carries(seg, 'standard'))) faults.push(`${where}: a narrow-only piece in track that carries standard gauge`);
    for (const seg of segs.filter(s => s.changer)) {
      for (const [end, gauge] of ['standard', 'narrow'].entries()) {
        if (!seg.ends[end].some(c => carries(c.seg, gauge))) faults.push(`${where}: the changer has no ${gauge} track on its ${'ab'[end]} side`);
      }
    }
  }
  // Lines of their own: one entry or a list, each { points, service, every }.
  for (const line of [layout.high || []].flat()) for (const id of line.points || []) {
    const sw = switches.find(x => x.id === id);
    if (!sw) throw new Error(`high: no points called "${id}"`);
    (sw.high ||= {})[line.service] = line.every || 2;
  }
  // Two lines crossing on the level: the plain pieces of each that stand within 4 m of the
  // other (a little over what fouls) are the crossing, `seg.crossing` on each of them.
  const crossings = [];
  for (const pair of layout.crossings || []) {
    const reach = pair.map(label => {
      const item = labels[label];
      if (!item) throw new Error(`crossings: nothing called "${label}"`);
      const seen = new Set([item.at.seg]), todo = [[item.at.seg, 0, 0], [item.at.seg, 1, 0]];
      while (todo.length) {
        const [seg, end, gone] = todo.pop();
        for (const c of seg.ends[end]) if (!seen.has(c.seg) && !c.seg.sw && gone + c.seg.len < 80 * scale / STUD_M) { seen.add(c.seg); todo.push([c.seg, 1 - c.end, gone + c.seg.len]); }
      }
      return [...seen];
    });
    const o = {}, pts = segs => segs.flatMap(seg => { const n = Math.ceil(seg.len / (scale / STUD_M)); return Array.from({ length: n + 1 }, (_, i) => { pose(seg, seg.len * i / n, o); return { seg, x: o.x, y: o.y, h: o.h }; }); });
    const P = reach.map(pts), clear = 4 * scale / STUD_M, crossing = { piece: 'crossing', labels: pair, segs: [] };
    let nearest = Infinity;
    for (const [mine, theirs] of [[P[0], P[1]], [P[1], P[0]]]) for (const p of mine) {
      for (const q of theirs) {
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (Math.abs(p.h - q.h) >= 1) continue;
        nearest = Math.min(nearest, d);
        if (d < clear && !crossing.segs.includes(p.seg)) crossing.segs.push(p.seg);
      }
    }
    if (nearest > 1 * scale / STUD_M) throw new Error(`crossings: the lines at "${pair[0]}" and "${pair[1]}" do not cross within 80 m of them`);
    if (crossing.segs.length) { crossing.x = crossing.segs[0].x; crossing.y = crossing.segs[0].y; }
    for (const seg of crossing.segs) { if (seg.crossing) throw new Error(`crossings: "${pair}" shares track with another`); seg.crossing = crossing; }
    crossings.push(crossing);
  }
  // A shunting yard's track, everything beyond its root, is `yard`: it holds no blocks.
  if (layout.shunt) {
    const root = labels[layout.shunt.root];
    if (!root) throw new Error(`shunt: nothing called "${layout.shunt.root}"`);
    const todo = [[root.at.seg, root.at.dir > 0 ? 1 : 0]];
    root.at.seg.yard = true;
    while (todo.length) {
      const [seg, end] = todo.pop();
      for (const c of seg.ends[end]) {
        // Points met heel first are the line again, unless they are the yard's own: its far ladder
        // (`far`), or where a way in from another line joins one of its roads (`join`).
        if (c.seg.yard || (c.seg.sw && c.end === 1 && ![...(layout.shunt.far || []), ...(layout.shunt.join || [])].includes(c.seg.sw.id))) continue;
        c.seg.yard = true; if (c.seg.sw) c.seg.sw.yard = true; todo.push([c.seg, 1 - c.end]);
      }
    }
  }
  const count = {};
  for (const item of placed) count[item.id] = (count[item.id] || 0) + 1;
  return { segments, switches, crossings, labels, open, misses, buffers, tableEnds, pieces: count, scale, faults,
           length: segments.reduce((sum, seg) => sum + seg.len, 0) };
}

/** Where a labelled piece starts, plus a distance further along the run: { seg, d, dir }. */
export function locate(net, label, offsetM = 0) {
  const item = net.labels[label];
  if (!item) throw new Error(`nothing in the layout is called "${label}"`);
  let { seg, d, dir } = item.at, left = offsetM;
  for (;;) {
    const room = dir > 0 ? seg.len - d : d;
    if (left <= room) return { seg, d: d + dir * left, dir, label };
    left -= room;
    const next = seg.ends[dir > 0 ? 1 : 0][0];
    if (!next) return { seg, d: dir > 0 ? seg.len : 0, dir, label };
    seg = next.seg; dir = next.end === 0 ? 1 : -1; d = dir > 0 ? 0 : seg.len;
  }
}

/** Once round the main line from a labelled place, keeping straight on at points: its length in metres. */
export function lapOf(net, label = 'start') {
  if (!net.labels[label]) return net.length;
  const from = net.labels[label].at;
  let lap = 0;
  for (let seg = from.seg, dir = from.dir, n = 0; n < net.segments.length; n++) {
    lap += seg.len;
    const on = seg.ends[dir > 0 ? 1 : 0], c = on.find(x => x.seg.leg !== 'branch') || on[0];
    if (!c || c.seg === from.seg) break;
    seg = c.seg; dir = c.end === 0 ? 1 : -1;
  }
  return lap;
}

// --- the default line ---------------------------------------------------------
// A rectangle with wide-radius corners, running clockwise seen from above:
//   side A  Ashby Vale station on a passing loop to the right of the main line
//   side B  Millbrook Goods depot on a goods loop to the left
//   side C  Thornfield station on the plain main line
//   side D  plain
// Points entered by the toe are right- or left-handed by the side the loop leaves on; the points
// that bring it back are entered by the heel, so they are the opposite hand.
const corner = 'R144R*8', outer = 'R160R*8';
export const DEFAULT_LAYOUT = {
  runs: [
    { pieces: [
      'S16:start S16*39 SW144R:ashbyIn S16*56 SW144L@straight:ashbyOut S16*15 SW144L@straight:highOut S16*115', corner,
      'S16*20 SW144L:goodsIn S16*56 SW144R@straight:goodsOut S16*33', corner,
      'S16*8 SW600L:fastIn S16*102 S16:thornfield S16*102 SW600R@straight:fastOut S16*7 S16:growC', corner,
      'S16*115 R144R*7 R144R:growA',
    ].join(' ') },
    { from: 'ashbyIn.branch', pieces: 'RS144L S16*24 S16:ashby S16*25 RS144R@b' },
    // The outer line: a second track all the way round, 16 studs outside the main line. It is
    // the fast line, it carries the goods depot, and the breakdown crane uses it to reach a
    // train in trouble on the main line. Each crossover is two sets of points, branch to branch:
    // the main line's, and one on the outer line turned end for end.
    { from: 'goodsIn.branch', pieces: [
      'SW144L@branch:goodsJoin S16*24 S16:millbrook S16*25 SW144R:goodsLeave S16*36', outer,
      'S16*15 SW600L@straight:fastJoin S16*15 SW144L:highIn S16*173 SW600R:fastLeave S16*14 S16:growCo', outer,
      'S16*20 SW144L:worksIn S16*56 SW144R@straight:worksOut S16*6 SW104L:shedIn S16*14 SW104R@straight:shedOut S16*8 R160R*7 R160R:growAo',
      'S16*115 SW144L:yardIn S16*67 SW144R@straight:yardOut S16*47', outer, 'S16*23',
    ].join(' ') },
    // The works siding, outside the outer line: home of the breakdown crane.
    { from: 'worksIn.branch', pieces: 'RS144R S16*24 S16:works S16*25 RS144L@b' },
    // The engine shed's two roads, each turning 45 degrees on R104 (low speed, so the tight
    // standard radius) to meet at the turntable: on shed by the first, off shed by the second,
    // so nothing has to reverse on the outer line. 59 studs of straight puts the ends of both
    // 48 studs from where they cross, for a 96-stud table (to 0.06 of a stud).
    { from: 'shedIn.branch', pieces: 'R104AL R104L S16*3 S8 S2 S1 TTE:shedArr' },
    { from: 'shedOut.branch', pieces: 'R104AR R104R S16*3 S8 S2 S1 TTE:shedDep' },
    // Ashby yard, outside the outer line. A loop off it is the reception road: a goods train
    // on a trip runs in at `yardIn`, stands at `yardRoad` while the pilot takes wagons off its
    // tail and puts others on, and leaves at `yardOut`. The 69 m before `yardFan` is the neck the
    // pilot draws back into (a cut of 37 m and the engine, clear of the outer line).
    { from: 'yardIn.branch', pieces: 'RS144R:yardStem S16*12 SW144L:yardFan S16*20 S16:yardRoad S16*25 RS144L@b' },
    // The sidings: a lead of 69 m, where the pilot waits, then a ladder running straight on
    // through right-hand points set toe to heel on the diagonal (19.19 degrees, the angle SW144
    // diverges at): each road leaves by a branch, which turns it back parallel,
    // 48 sin 19.19 = 15.78 studs from the last.
    { from: 'yardFan.branch', pieces: 'RS144R S16*12 SW144L:shunt1 S16*31 BUF' },
    { from: 'shunt1.branch', pieces: 'SW144R:shunt2 SW144R:shunt3 SW144R:shunt4 RS144R S16*19 BUF' },
    { from: 'shunt2.branch', pieces: 'S16*28 BUF' },
    { from: 'shunt3.branch', pieces: 'S16*25 BUF' },
    { from: 'shunt4.branch', pieces: 'S16*22 BUF' },
    // The high line, for goods trains: out from the outer line and up a 320 m bank beside it,
    // round over both running lines 115 m beyond Thornfield station, through the village on
    // arches 26 studs (7.5 m) up, down across the middle of the loop and back into the main
    // line beyond Ashby Vale. The straights are counted so that the leg north stands 400 studs
    // past the `thornfield` label, beside the village's works road.
    { from: 'highIn.branch', pieces: 'RS144R R144L*8 R144R*8 S16*70^26 S16*2 R144R*8 S16*52 S16*70^0 S16*12 R144R*8 S16*12 RS144R@b' },
  ],
  high: { points: ['fastIn', 'highIn'], service: 'freight' },
  // The engine shed beyond the works: a turntable where the two shed roads meet, and six shed roads (src/yard.js).
  yard: { arrive: 'shedArr', depart: 'shedDep', stalls: 6 },
  // Ashby yard (src/shunt.js): the reception road and five sidings, all beyond `yardStem`.
  shunt: { root: 'yardStem' },
  // Where the line may be cut and more laid in (src/grow.js): the last piece before the cut on
  // the main line and on the outer line, at each of two places that face opposite ways.
  grow: [['growA', 'growAo'], ['growC', 'growCo']],
  fast: ['fastIn'],
  rejoin: ['goodsLeave', 'fastLeave'],
  stops: [
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashby' },
    { id: 'stop-goods-depot', name: 'Millbrook Goods', type: 'depot', serves: ['freight'], at: 'millbrook' },
    { id: 'stop-steampunk-station', name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfield', clearM: 190 },
    { id: 'stop-engine-works', name: 'Ashby Works', type: 'depot', serves: ['breakdown'], at: 'works' },
    // No building: the place on the reception road where a goods train on a trip stands.
    { name: 'Ashby Yard', type: 'yard', serves: ['trip'], at: 'yardRoad', clearM: 40 },
  ],
};
