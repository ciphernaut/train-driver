// A layout is a list of track pieces; this turns one into the network the trains run on.
// No three.js here: positions are flat 2D metres (x, y) with heading th, +y to the left of +x.
// world.js maps that to the scene as (x, height, -y).
//
// Layout format:
//   { runs: [ { from: 'label.port', pieces: 'S16*40 SW104R:in S16*8 R120R*8 ...' }, ... ],
//     stops: [ { at: 'label', clearM: 70, ... } ],   clearM: how far round the stop the ground is levelled
//     fast: [ 'label', ... ],      points whose diverging route leads to the outer line: a train
//                                  being driven flat out is turned onto it, others keep off
//     rejoin: [ 'label', ... ] }   points on the outer line whose diverging route leads back to
//                                  the main line: taken by everything but a train driven flat out
// A run lays pieces end to end. The first run starts at the origin heading +x; later runs start
// at a port of a labelled piece (`from`). Each token is  ID[*count][@port][:label] :
//   *count  repeat the piece
//   @port   enter the piece by this port, not by `a` (for example  SW104L@straight  to run
//           through points from the heel towards the toe)
//   :label  name the piece, so runs can start from it, stops can stand at it, and points have a name
// Ends that meet (same place, opposite headings) are joined automatically, which is how a run
// closes a loop or rejoins the main line.
import { GAUGE_STUDS, advance, getPiece, primLength } from './pieces.js';

export const STUD_M = 1.435 / GAUGE_STUDS;   // the game runs standard-gauge trains on L-gauge geometry
const JOIN_M = 0.02;                         // ends closer than this are the same joint
const NEAR_M = 3;                            // ends this close that do not join are reported

const inward = (piece, port) => (port === 'a' ? 0 : piece.ports[port].th + Math.PI);

function parseRun(text) {
  return text.trim().split(/\s+/).flatMap(tok => {
    const m = /^([A-Za-z0-9]+)(?:\*(\d+))?(?:@(\w+))?(?::(\w+))?$/.exec(tok);
    if (!m) throw new Error(`cannot read layout token "${tok}"`);
    const [, id, n = '1', port = 'a', label] = m;
    if (label && n !== '1') throw new Error(`"${tok}": a repeated piece cannot carry a label`);
    return Array.from({ length: Number(n) }, () => ({ id, port, label }));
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
    const item = { id: tok.id, kind: piece.kind, label: tok.label, ports: {}, paths: {} };
    item.ports.a = { ...toWorld(piece.ports.a), th: phi + Math.PI };      // headings point out of the piece
    let sw = null;
    if (piece.kind === 'switch') {
      sw = { id: tok.label || `points${switches.length + 1}`, piece: tok.id, state: 'straight', mode: 'auto',
             x: item.ports.a.x, y: item.ports.a.y, th: phi, legs: {} };
      switches.push(sw);
      item.sw = sw;
    }
    for (const path of piece.paths) {
      let p = piece.ports.a;
      const segs = path.prims.map(prim => {
        const w = toWorld(p);
        const seg = {
          i: segments.length, x: w.x, y: w.y, th: w.th, len: primLength(prim) * scale,
          k: prim.len !== undefined ? 0 : prim.turn / (prim.r * scale),
          ends: [[], []], piece: tok.id, sw, leg: sw ? path.to : null, stops: [],
        };
        segments.push(seg);
        p = advance(p, prim);
        return seg;
      });
      for (let i = 1; i < segs.length; i++) {                 // primitives of one path follow on
        segs[i - 1].ends[1].push({ seg: segs[i], end: 0 });
        segs[i].ends[0].push({ seg: segs[i - 1], end: 1 });
      }
      item.paths[path.to] = segs;
      item.ports[path.to] = toWorld(piece.ports[path.to]);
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
    return { ...item.ports[exit] };
  }

  layout.runs.forEach((run, n) => {
    let turtle = { x: 0, y: 0, th: 0 };
    if (run.from) {
      const [label, port] = run.from.split('.');
      const item = labels[label];
      if (!item?.ports[port]) throw new Error(`run ${n}: nothing called "${run.from}"`);
      turtle = { ...item.ports[port] };
    } else if (n > 0) throw new Error(`run ${n} needs a "from"`);
    for (const tok of parseRun(run.pieces)) turtle = place(tok, turtle);
  });

  // Join ends that meet. A toe has two segments leaving it, so the neighbour gets two ways on.
  const ends = [];
  for (const seg of segments) for (const end of [0, 1]) {
    if (seg.ends[end].length) continue;                       // inside a multi-primitive path
    const p = pose(seg, end ? seg.len : 0);
    ends.push({ seg, end, x: p.x, y: p.y, th: end ? p.th : p.th + Math.PI });
  }
  const near = [];
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    const a = ends[i], b = ends[j], gap = Math.hypot(a.x - b.x, a.y - b.y);
    if (gap > NEAR_M) continue;
    const facing = Math.cos(a.th - b.th) < -0.9999;
    if (gap <= JOIN_M && facing) {
      a.seg.ends[a.end].push({ seg: b.seg, end: b.end });
      b.seg.ends[b.end].push({ seg: a.seg, end: a.end });
    } else if (gap > JOIN_M && Math.cos(a.th - b.th) < 0) {
      near.push({ a, b, gapM: gap, gapStuds: gap / scale, angleDeg: (Math.acos(-Math.cos(a.th - b.th)) * 180) / Math.PI });
    }
  }
  const open = ends.filter(e => !e.seg.ends[e.end].length);
  // Only misses between ends that are still open matter (a joined end has neighbours close by).
  const misses = near.filter(n => !n.a.seg.ends[n.a.end].length && !n.b.seg.ends[n.b.end].length);

  if (centre) {                                               // put the middle of the layout at the origin
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const seg of segments) { x0 = Math.min(x0, seg.x); x1 = Math.max(x1, seg.x); y0 = Math.min(y0, seg.y); y1 = Math.max(y1, seg.y); }
    const dx = (x0 + x1) / 2, dy = (y0 + y1) / 2;
    for (const seg of segments) { seg.x -= dx; seg.y -= dy; }
    for (const sw of switches) { sw.x -= dx; sw.y -= dy; }
    for (const item of placed) for (const p of Object.values(item.ports)) { p.x -= dx; p.y -= dy; }
  }

  for (const key of ['fast', 'rejoin']) for (const id of layout[key] || []) {
    const sw = switches.find(x => x.id === id);
    if (!sw) throw new Error(`${key}: no points called "${id}"`);
    sw[key] = true;
  }
  const count = {};
  for (const item of placed) count[item.id] = (count[item.id] || 0) + 1;
  return { segments, switches, labels, open, misses, pieces: count, scale,
           length: segments.reduce((sum, seg) => sum + seg.len, 0) };
}

/** Where a labelled piece starts, plus a distance further along the run: { seg, d, dir }. */
export function locate(net, label, offsetM = 0) {
  const item = net.labels[label];
  if (!item) throw new Error(`nothing in the layout is called "${label}"`);
  let { seg, d, dir } = item.at, left = offsetM;
  for (;;) {
    const room = dir > 0 ? seg.len - d : d;
    if (left <= room) return { seg, d: d + dir * left, dir };
    left -= room;
    const next = seg.ends[dir > 0 ? 1 : 0][0];
    if (!next) return { seg, d: dir > 0 ? seg.len : 0, dir };
    seg = next.seg; dir = next.end === 0 ? 1 : -1; d = dir > 0 ? 0 : seg.len;
  }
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
      'S16:start S16*39 SW144R:ashbyIn S16*56 SW144L@straight:ashbyOut S16*133', corner,
      'S16*20 SW144L:goodsIn S16*56 SW144R@straight:goodsOut S16*33', corner,
      'S16*8 SW600L:fastIn S16*102 S16:thornfield S16*102 SW600R@straight:fastOut S16*8', corner,
      'S16*115', corner,
    ].join(' ') },
    { from: 'ashbyIn.branch', pieces: 'RS144L S16*24 S16:ashby S16*25 RS144R@b' },
    // The outer line: a second track all the way round, 16 studs outside the main line. It is
    // the fast line, it carries the goods depot, and the breakdown crane uses it to reach a
    // train in trouble on the main line. Each crossover is two sets of points, branch to branch:
    // the main line's, and one on the outer line turned end for end.
    { from: 'goodsIn.branch', pieces: [
      'SW144L@branch:goodsJoin S16*24 S16:millbrook S16*25 SW144R:goodsLeave S16*36', outer,
      'S16*15 SW600L@straight:fastJoin S16*191 SW600R:fastLeave S16*15', outer,
      'S16*20 SW144L:worksIn S16*56 SW144R@straight:worksOut S16*33', outer,
      'S16*235', outer, 'S16*23',
    ].join(' ') },
    // The works siding, outside the outer line: home of the breakdown crane.
    { from: 'worksIn.branch', pieces: 'RS144R S16*24 S16:works S16*25 RS144L@b' },
  ],
  fast: ['fastIn'],
  rejoin: ['goodsLeave', 'fastLeave'],
  stops: [
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashby' },
    { id: 'stop-goods-depot', name: 'Millbrook Goods', type: 'depot', serves: ['freight'], at: 'millbrook' },
    { id: 'stop-steampunk-station', name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfield', clearM: 190 },
    { id: 'stop-engine-works', name: 'Ashby Works', type: 'depot', serves: ['breakdown'], at: 'works' },
  ],
};
