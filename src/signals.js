// Block signalling. The line is divided into block sections: each set of points is one, and
// the plain track between them is cut into sections of a few hundred metres. A block holds at
// most one train. A signal (a semaphore, or a colour light: `style`) stands at the way into each block; a train may pass it
// only once the block is its own. Points are interlocked: a train takes the points and the
// section beyond them together, so it never stops across them, and the points are set for it
// as the signal clears.
//
// This file works out the blocks and signals and draws the signals. Trains claim and release
// blocks themselves (train.js, `_signals` and `_hold`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segFrame } from './world.js';
import { semaphoreHead, showSemaphore, speedBoard } from './semaphore.js';
import { speedBoards, changerBoards } from './limits.js';
import { narrowOnly, blockFor } from './gauge.js';

const SIGNAL_BACK = 4;        // a signal stands this far before the block it protects
const SHORT = 60;             // plain line shorter than this between two sets of points is no section of its own
const ALIGN = 45;             // and up to this much further back, to stand abreast of a neighbouring track's

/**
 * Divide the network into blocks and place the signals. Trains run the way `start` faces.
 * `keepClear` is a list of { pos, radius }: no plain section ends (so no signal stands) inside
 * one, which keeps signals out of station buildings and train sheds.
 */
export function buildBlocks(net, start, keepClear = [], maxLen = 450) {
  const f = {};
  const busy = seg => {                             // is the forward end of this segment inside a stop?
    const p = segFrame(seg, seg.fwd > 0 ? seg.len : 0, 1, f).pos;
    if (keepClear.some(k => Math.hypot(p.x - k.pos.x, p.z - k.pos.z) < k.radius)) return true;
    // Nor on a viaduct, nor under one: signals stand on the ground.
    if (p.y > lowest + 0.2) return true;
    return high.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 60);
  };
  const atStop = seg => { const p = segFrame(seg, seg.len / 2, 1, f).pos; return keepClear.some(k => Math.hypot(p.x - k.pos.x, p.z - k.pos.z) < k.radius); };
  const high = [];
  let lowest = Infinity;
  for (const seg of net.segments) {
    lowest = Math.min(lowest, segFrame(seg, 0, 1, f).pos.y);
    if (Math.max(seg.h0, seg.h1) > 3) high.push(segFrame(seg, seg.len / 2, 1, f).pos.clone());
  }
  // Which way is forward along each segment: follow every route on from the start.
  // A line of its own (a layout run with `at`) is followed the way it was laid, after the
  // start's. The branch of `trail` points met toe first is no route: it leads on to another
  // line against its traffic. Track a route comes on to against the way already found for it
  // is worked both ways (`seg.both`: the middle line of three), and is followed on that way too.
  const ways = (seg, dir) => {
    const on = seg.ends[dir > 0 ? 1 : 0];
    return on.length > 1 && on[0].seg.sw?.trail ? on.filter(c => c.seg.leg === 'straight') : on;
  };
  const against = [];
  for (const from of [[start.seg, start.dir], ...net.segments.filter(seg => seg.own).map(seg => [seg, 1])]) {
    const todo = [from];
    while (todo.length) {
      const [seg, dir] = todo.pop();
      if (seg.fwd) { if (seg.fwd !== dir) against.push([seg, dir]); continue; }
      seg.fwd = dir;
      for (const c of ways(seg, dir)) todo.push([c.seg, c.end === 0 ? 1 : -1]);
    }
  }
  while (against.length) {
    const [seg, dir] = against.pop();
    if (seg.both || seg.fwd === dir) continue;
    seg.both = true;
    for (const c of ways(seg, dir)) against.push([c.seg, c.end === 0 ? 1 : -1]);
  }
  // A road that only joins the line (it trails in, like the road off shed) runs towards the join.
  const known = net.segments.filter(seg => seg.fwd);
  while (known.length) {
    const seg = known.pop();
    for (const c of seg.ends[seg.fwd > 0 ? 0 : 1]) if (!c.seg.fwd) { c.seg.fwd = c.end === 1 ? 1 : -1; c.seg.spur = true; known.push(c.seg); }
  }
  for (const seg of net.segments) seg.fwd ||= 1;
  const ahead = seg => seg.ends[seg.fwd > 0 ? 1 : 0], behind = seg => seg.ends[seg.fwd > 0 ? 0 : 1];

  const blocks = [];
  const block = (kind, segs, sw = null) => {
    const b = { id: blocks.length, kind, sw, segs, owner: null, via: null, length: segs.reduce((n, s) => n + s.len, 0) };
    for (const seg of segs) seg.block = b;
    blocks.push(b);
    return b;
  };
  // Track marked `yard` (a shunting yard) holds no blocks: trains there are not signalled.
  // Narrow-only track has them of its own kind (below). Points and crossings that have one way for each are a block of the
  // standard way alone, kept where `blockFor` finds it for a train on the narrow one.
  const plain = seg => !seg.yard && !narrowOnly(seg);
  const shared = (thing, segs, sw) => {
    const on = segs.filter(seg => !narrowOnly(seg));
    if (!on.length) return;
    const b = block('points', on, sw);
    if (on.length < segs.length) thing.block = b;
  };
  for (const sw of net.switches) if (!sw.yard) shared(sw, Object.values(sw.legs).flat(), sw);
  // Two lines crossing on the level are one block, taken like points with the section beyond
  // (a train never stands on a crossing); it has no points to set.
  for (const x of net.crossings || []) shared(x, [...x.segs], null);
  // Narrow-only track is unsignalled, one section: each stretch of it that hangs together (through
  // its own points, and over crossings) is one plain block, however long, with no signal to it. A train
  // is held before it while another has it. What `blockFor` gives to points or a crossing stays theirs.
  const mine = seg => narrowOnly(seg) && !seg.yard;
  for (const first of net.segments) {
    if (!mine(first) || blockFor(first)) continue;
    const stretch = new Set([first]);
    for (const seg of stretch) {                     // (it grows as it is gone through)
      const on = [...seg.ends[0], ...seg.ends[1]].map(c => c.seg);
      // (The two ways of its own points meet only at the toe, and what lies there may not be narrow-only.)
      if (seg.sw && !seg.sw.block) on.push(...Object.values(seg.sw.legs).flat());
      if (seg.crossing && !seg.crossing.block) on.push(...seg.crossing.segs);
      for (const next of on) if (mine(next)) stretch.add(next);
    }
    block('plain', [...stretch].filter(seg => !blockFor(seg)));
  }
  for (const first of net.segments) {
    if (first.block || !plain(first)) continue;
    // Back to where this stretch of plain track begins, then forward to where it ends.
    let seg = first;
    for (let prev = behind(seg)[0]?.seg; prev && !prev.sw && !prev.block && plain(prev) && prev !== first; prev = behind(seg)[0]?.seg) seg = prev;
    const chain = [seg];
    seg.block = true;
    for (let next = ahead(seg)[0]?.seg; next && !next.sw && !next.block && plain(next); next = ahead(next)[0]?.seg) { chain.push(next); next.block = true; }
    const total = chain.reduce((n, s) => n + s.len, 0), parts = Math.max(1, Math.round(total / maxLen));
    // A short piece of plain line from one set of points to the next holds no train clear of
    // both: it goes with the points ahead, and no signal stands on it. (Not where a stop is.)
    const at = c => c && blockFor(c.seg), from0 = at(behind(chain[0])[0]), to = at(ahead(chain.at(-1))[0]);
    if (total < SHORT && from0?.kind === 'points' && to?.kind === 'points' && from0 !== to && !chain.some(s => atStop(s))) {
      for (const s of chain) s.block = to;
      to.segs.push(...chain); to.length += total;
      continue;
    }
    // Cut it into equal sections of about maxLen. A cut that falls where no signal may stand
    // is put off to the next place one may, and what is left over is not cut off short.
    let run = 0, since = 0, from = 0;
    chain.forEach((s, i) => {
      run += s.len; since += s.len;
      if (i < chain.length - 1 && (since < total / parts - 1e-6 || total - run < (total / parts) * 0.4 || busy(s))) return;
      block('plain', chain.slice(from, i + 1));
      from = i + 1; since = 0;
    });
  }

  // A signal at every way into a set of points, and between one plain block and the next.
  // (No signal just beyond points: the section there is taken together with the points.)
  // Nor between one set of points and the next (the two of a crossover): a train takes them
  // all together, so it never stands there. Track worked both ways has signals facing each way.
  // None stands on narrow-only track, nor where a stretch of it begins.
  // A signal: { seg, d, dir: where it stands and which way its trains run; last: the piece of
  // track that ends at the block it protects; back: how far before its usual place it stands }.
  const signals = [];
  const signal = (seg, dir) => {
    const on = seg.ends[dir > 0 ? 1 : 0];
    const beyond = on.length ? blockFor(on[0].seg) : null;
    if (narrowOnly(seg) || (beyond && beyond === on[0].seg.block && narrowOnly(on[0].seg))) return;
    if (!seg.block || !beyond || beyond === seg.block || seg.block.kind === 'points') return;
    const d = dir > 0 ? Math.max(seg.len - SIGNAL_BACK, 0) : Math.min(SIGNAL_BACK, seg.len);
    const sig = { seg, d, dir, last: seg, back: 0, protects: beyond, clear: false, aspect: 'red', rev: dir !== seg.fwd, ground: !!seg.spur };   // (ground: off a road that only joins the line, a disc in semaphores)
    // Facing points with a way on down each leg make it a junction signal, with a route
    // indicator: an arm for each set met before the next section, keeping straight on at each
    // (two crossovers close together are one block). Arms to one side stand at 45 and 90 degrees.
    const arms = [];
    for (let at = seg, way = dir, gone = 0; gone < 200;) {
      const next = at.ends[way > 0 ? 1 : 0];
      if (!next.length || blockFor(next[0].seg)?.kind !== 'points') break;
      const sw = next.length > 1 && next[0].seg.sw;
      if (sw && (!sw.trail || sw.escape)) {
        const fr = segFrame(at, way > 0 ? at.len : 0, way, {}), here = fr.pos.clone();
        const end = leg => {                        // the far end of a leg: its point furthest from the toe
          let best = null, far = -1;
          for (const x of sw.legs[leg]) for (const u of [0, x.len]) { const p = segFrame(x, u, 1, f).pos, r = p.distanceTo(here); if (r > far) { far = r; best = [p.x, p.z]; } }
          return best;
        };
        const a = end('straight'), b = end('branch'), side = Math.sign((b[0] - a[0]) * fr.side.x + (b[1] - a[1]) * fr.side.z) || 1;
        arms.push({ sw, side, n: arms.filter(x => x.side === side).length });
      }
      const c = next.find(x => x.seg.leg !== 'branch') || next[0];
      gone += c.seg.len; at = c.seg; way = c.end === 0 ? 1 : -1;
    }
    if (arms.length) sig.junction = arms.filter(a => a.n < 2);
    signals.push(sig);
    if (sig.rev) { seg.sigBack = sig; seg.block.exitBack = sig; } else { seg.sig = sig; seg.block.exit = sig; }
  };
  for (const seg of net.segments) signal(seg, seg.fwd);
  for (const seg of net.segments) if (seg.both) signal(seg, -seg.fwd);

  // Signals on neighbouring tracks that would stand a little apart along the line (the two
  // ends of a crossover are 14 m apart) are drawn back abreast of the one behind, where they
  // share a gantry. Trains stop that much sooner (`back`; `_signals` in train.js).
  const where = sig => { const fr = segFrame(sig.seg, sig.d, sig.dir, f); sig.at = [fr.pos.x, fr.pos.z, fr.tan.x, fr.tan.z]; };
  signals.forEach(where);
  const banned = (x, z) => keepClear.some(k => Math.hypot(x - k.pos.x, z - k.pos.z) < k.radius) || high.some(q => Math.hypot(x - q.x, z - q.z) < 60);
  for (let pass = 0; pass < 3; pass++) for (const a of signals) {
    let by = 0;
    for (const b of signals) {
      if (b === a || a.at[2] * b.at[2] + a.at[3] * b.at[3] < 0.9) continue;
      const dx = b.at[0] - a.at[0], dz = b.at[1] - a.at[1], along = dx * a.at[2] + dz * a.at[3], across = Math.abs(dz * a.at[2] - dx * a.at[3]);
      if (across > 1 && across < 20 && along < -6 && along > -ALIGN + a.back && -along > by) by = -along;
    }
    if (!by) continue;
    // Back along its own section, no further than the section goes.
    let seg = a.seg, dir = a.dir, d = dir > 0 ? a.d : seg.len - a.d, left = by;
    while (left > d) {
      const prev = seg.ends[dir > 0 ? 0 : 1];
      if (prev.length !== 1 || prev[0].seg.block !== seg.block) { seg = null; break; }
      left -= d; dir = prev[0].end === 1 ? 1 : -1; seg = prev[0].seg; d = seg.len;
    }
    if (!seg) continue;
    const was = [a.seg, a.d, a.dir, a.at];
    a.seg = seg; a.dir = dir; a.d = dir > 0 ? d - left : seg.len - (d - left);
    where(a);
    if (banned(a.at[0], a.at[1])) { [a.seg, a.d, a.dir, a.at] = was; continue; }
    a.back += by;
  }
  net.blocks = blocks;
  net.signals = signals;
  return blocks;
}

/**
 * The turntable of a through engine shed (src/yard.js) as a section of its own: `road` is the
 * piece of track that ends at the pit, `seg` the table's own track. It is taken as points are,
 * together with the road beyond, so no train is let on to it that could not run off it; a signal
 * (a ground disc, in semaphores) stands short of the pit. Call it after `buildBlocks`. Gives the block.
 */
export function tableSection(net, road, seg) {
  const b = { id: net.blocks.length, kind: 'points', sw: null, segs: [seg], owner: null, via: null, length: seg.len };
  net.blocks.push(b);
  let at = road, dir = 1, left = SIGNAL_BACK;          // back from the pit's edge, over as many pieces as it takes
  while (left > at.len) {
    const prev = at.ends[dir > 0 ? 0 : 1];
    if (prev.length !== 1 || prev[0].seg.block !== road.block) { left = at.len; break; }
    left -= at.len; at = prev[0].seg; dir = prev[0].end === 1 ? 1 : -1;
  }
  const sig = { seg: at, d: dir > 0 ? at.len - left : left, dir, last: road, back: 0, protects: b, clear: false, aspect: 'red', rev: false, ground: true };
  net.signals.push(sig);
  road.sig = sig; road.block.exit = sig;
  return b;
}

const LEFT = -1;              // which way along a head's X a junction arm's side of +1 lies (a head's +X is the driver's left, a frame's `side` his right)
const LAMPS = { red: 0xff2a1a, yellow: 0xffb300, green: 0x2cff6a };
const DARK = 0x16181a;

function head(arms = []) {
  // Three lamps on a black backboard, facing -Z (towards an approaching train once placed).
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.2), new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.8 }));
  g.add(board);
  const lamps = {};
  Object.keys(LAMPS).forEach((name, i) => {
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 12, 1, true).rotateX(Math.PI / 2), board.material);
    hood.position.set(0, 0.52 - i * 0.52, -0.2);
    lamps[name] = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.4 }));
    lamps[name].position.set(0, 0.52 - i * 0.52, -0.11);
    g.add(hood, lamps[name]);
  });
  g.userData.routes = [];
  for (const { side, n } of arms) {
    // A junction signal: an arm of five white lamps slanting up towards the branch, lit when
    // the road is set that way. (The arm is there to be seen whether lit or not.)
    const arm = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.4 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.16), board.material);
    back.position.y = 0.75;
    arm.add(back);
    for (let i = 0; i < 5; i++) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12).rotateY(Math.PI), white);
      lamp.position.set(0, 0.2 + i * 0.28, -0.09);
      arm.add(lamp);
    }
    arm.position.set(0, 0.9, 0);
    arm.rotation.z = -LEFT * side * (n + 1) * Math.PI / 4;   // seen from the train, the head's +X is on its left (and it slanted the wrong way until 2026-12-27)
    g.add(arm);
    g.userData.routes.push(white);
  }
  g.userData.lamps = lamps;
  return g;
}

/**
 * Draw the signals: a post beside the track, or one gantry over tracks whose signals stand side
 * by side. `style` is 'lights' (colour lights, hung under the gantry) or 'semaphore' (arms on
 * posts, on dolls standing on the gantry, and ground discs: src/semaphore.js), which also
 * stands a board at the start of each speed restriction (src/limits.js). A gauge changer has
 * its boards in either style: they are all a driver has to go by there.
 */
export function buildSignals(net, ground, others = [], style = 'lights') {
  const sem = style === 'semaphore';
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a4147, roughness: 0.6, metalness: 0.5 });
  const f = {}, g = {};
  const uprights = [], boards = [];              // where every post, leg and ground disc stands, for tools/check-signals.mjs; the speed boards stood
  const bars = [], bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const bar = (a, b, w = 0.16) => {              // all the steelwork is gathered into one mesh at the end
    bq.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.clone().sub(a).normalize());
    if (b.y - a.y > 5 && Math.hypot(b.x - a.x, b.z - a.z) < 0.05) uprights.push(a.clone());   // a post or a gantry leg
    bars.push(new THREE.BoxGeometry(w, a.distanceTo(b), w).applyMatrix4(bm.compose(a.clone().lerp(b, 0.5), bq, one)));
  };
  // A signal's head: lights, or (once it is known what it stands on) a semaphore. A distant arm
  // goes under a stop arm that can show caution: one into plain line with a signal beyond it.
  const make = (sig, base) => {
    // (On long-disused track a signal is a relic: whatever kind the world has, an old post with its arm hanging, unlit. It still guards its section.)
    sig.dead = !!sig.seg.old && sig.protects.segs.every(s => s.old);
    sig.head = sig.dead ? semaphoreHead({ base: base === 'ground' ? 'post' : base || 'post', dead: true }) : sem ? semaphoreHead({ base, junction: sig.junction, distant: !sig.junction && sig.protects.kind === 'plain' && !!(sig.rev ? sig.protects.exitBack : sig.protects.exit), left: LEFT }) : head(sig.junction);
    sig.head.quaternion.copy(sig.turn);
    group.add(sig.head);
  };
  for (const sig of net.signals) {
    segFrame(sig.seg, sig.d, sig.dir, f);
    sig.pos = f.pos.clone(); sig.tan = f.tan.clone(); sig.side = f.side.clone();
    sig.turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side.clone().negate(), THREE.Object3D.DEFAULT_UP, f.tan.clone()));
    sig.shown = sig.routeShown = undefined;
    if (!sem && !sig.seg.old) make(sig);
  }
  // Where a leg or post may stand: far enough from every track, not only the signal's own.
  const pts = [];
  for (const seg of [...net.segments, ...others]) {   // others: yard track that is not part of the running lines
    const n = Math.ceil(seg.len);                  // a point every metre or less: some pieces are 28 m long
    for (let i = 0; i <= n; i++) { const p = segFrame(seg, (i / n) * seg.len, 1, g).pos; pts.push(p.x, p.z); }
  }
  const clear = p => {
    for (let i = 0; i < pts.length; i += 2) if ((pts[i] - p.x) ** 2 + (pts[i + 1] - p.z) ** 2 < 2.6 * 2.6) return false;
    return true;
  };
  /** The nearest clear spot going sideways from `from` metres off a signal's track, in steps the way `step` points. */
  const stand = (sig, from, step) => {
    for (let x = from; Math.abs(x - from) <= 16; x += step) if (clear(sig.pos.clone().addScaledVector(sig.side, x))) return x;
    return null;
  };
  const TOP = sem ? 5.5 : 7.2;
  const done = new Set();
  // A ground disc stands low beside its own road, wherever there is room nearest it.
  if (sem) for (const sig of net.signals) {
    if (!sig.ground || (sig.seg.old && sig.protects.segs.every(s => s.old))) continue;
    const l = stand(sig, -2.9, -0.5), r = stand(sig, 2.9, 0.5);
    if (l === null && r === null) continue;                // no room: it gets a post or a place on a bridge like any other
    make(sig, 'ground');
    sig.head.position.copy(sig.pos).addScaledVector(sig.side, l !== null && (r === null || -l <= r) ? l : r);
    uprights.push(sig.head.position.clone());
    done.add(sig);
  }
  for (const sig of net.signals) {
    if (done.has(sig)) continue;
    // Signals abreast of each other share a structure: gather them track by track across the line.
    const all = [sig];
    for (let grew = true; grew;) {
      grew = false;
      for (const o of net.signals) {
        if (done.has(o) || all.includes(o) || o.tan.dot(sig.tan) < 0.9) continue;
        if (Math.abs(o.pos.clone().sub(sig.pos).dot(sig.tan)) < 6 && all.some(m => o.pos.distanceTo(m.pos) < 9)) { all.push(o); grew = true; }
      }
    }
    const at = (x, y) => sig.pos.clone().addScaledVector(sig.side, x).setY(sig.pos.y + y);
    const off = all.map(o => o.pos.clone().sub(sig.pos).dot(sig.side));
    const left = stand(sig, Math.min(...off) - 3.3, -0.5), right = stand(sig, Math.max(...off) + 3.3, 0.5);
    // (The boom stands higher where a head under it has route arms, which reach above the head.)
    const top = !sem && all.some(o => o.junction) ? TOP + 1.5 : TOP;
    const hang = () => all.forEach((o, i) => {          // a head under the boom over each track (a semaphore's dolls stand on it)
      if (sem || o.seg.old) { make(o, 'boom'); o.head.position.copy(at(off[i], top + 0.1)); done.add(o); return; }
      o.head.position.copy(at(off[i], TOP - 1.75)).addScaledVector(sig.tan, -0.3);
      bar(at(off[i] + (o.junction ? 0.2 : 0), top - 0.7), at(off[i] + (o.junction ? 0.2 : 0), TOP - 0.9), 0.1);
      done.add(o);
    });
    const boom = (lo, hi) => {
      for (const y of [top, top - 0.7]) bar(at(lo, y), at(hi, y), 0.2);
      for (let x = lo; x < hi - 0.5; x += 1.4) bar(at(x, top - 0.7), at(Math.min(x + 1.4, hi), top), 0.08);
    };
    const leg = (x, inward) => { bar(at(x, 0), at(x, top), 0.26); bar(at(x, top - 1.1), at(x + inward * 1.1, top), 0.12); };
    if (all.length === 1 && (left === -3.3 || right === 3.3)) {
      // A post beside the track, on the left for choice.
      const side = left === -3.3 ? -1 : 1, foot = at(side * 3.3, 0);
      if (sem || sig.seg.old) { make(sig, 'post'); sig.head.position.copy(foot); uprights.push(foot.clone()); }      // the post is the head's own
      else {
        bar(foot, foot.clone().setY(foot.y + 5.6), 0.2);
        sig.head.position.copy(foot).setY(foot.y + 5.1).addScaledVector(sig.tan, -0.22);
      }
      done.add(sig);
    } else if (left !== null && right !== null && right - left < 34) {
      // A gantry: a leg clear of the tracks on each side and a boom across.
      leg(left, 1); leg(right, -1); boom(left, right);
      hang();
    } else if (left !== null || right !== null) {
      // Room on one side only: a boom reaching out from a single leg.
      const x = left !== null && (right === null || -left <= right) ? left : right, far = x < 0 ? Math.max(...off) + 1.2 : Math.min(...off) - 1.2;
      leg(x, x < 0 ? 1 : -1); boom(Math.min(x, far), Math.max(x, far));
      hang();
    } else {
      hang();                                            // nowhere to stand: heads only
    }
  }
  // Speed boards, on the left for choice, facing the trains they are for.
  for (const b of [...(sem ? speedBoards(net) : []), ...changerBoards(net)]) {
    segFrame(b.seg, b.d, b.dir, f);
    // Not up against a signal: the first clear place of left, right, and further out on each side.
    const here = { pos: f.pos.clone(), side: f.side.clone() }, spot = x => here.pos.clone().addScaledVector(here.side, x);
    const near = x => net.signals.some(s => s.head && Math.hypot(s.head.position.x - spot(x).x, s.head.position.z - spot(x).z) < 2.4);
    const x = [stand(here, -3.1, -0.5), stand(here, 3.1, 0.5), stand(here, -5.6, -0.5), stand(here, 5.6, 0.5)].find(v => v !== null && Math.abs(v) < 9 && !near(v));
    if (x === undefined) continue;
    const board = speedBoard(b.mph);
    board.position.copy(spot(x));
    board.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side.clone().negate(), THREE.Object3D.DEFAULT_UP, f.tan.clone()));
    group.add(board);
    boards.push(b);
  }
  group.userData.boards = boards;
  if (bars.length) {
    const all = new THREE.Mesh(mergeGeometries(bars), steel);
    all.castShadow = true;
    group.add(all);
  }
  group.userData.uprights = uprights;
  updateSignals(net);
  return group;
}

/** Work out and show every signal's aspect from who holds the blocks. (`dt`: seconds gone by, for a semaphore's arms.) */
export function updateSignals(net, dt) {
  for (const sig of net.signals) {
    const b = sig.protects, taken = b.owner && b.owner.claims.has(b);       // set for a train that has yet to pass
    // Points show clear only for the train they are set for; plain track shows clear whenever it is
    // empty of trains and of standing wagons (src/wagons.js), or set for a train let in to them.
    sig.clear = b.kind === 'points' ? !!taken && b.via === sig.last : (!b.owner && !b.wagons?.size) || !!taken;
  }
  for (const sig of net.signals) {
    const next = sig.rev ? sig.protects.exitBack : sig.protects.exit;
    const aspect = !sig.clear ? 'red' : next && !next.clear && sig.protects.kind === 'plain' ? 'yellow' : 'green';
    // The arm of the first points set for their branch, when the signal is clear.
    const route = sig.junction && sig.clear ? sig.junction.findIndex(a => a.sw.state === 'branch') : -1;
    sig.route = route;
    if (sig.head?.userData.arms) { sig.aspect = aspect; if (sig.head.userData.arms.length) showSemaphore(sig, dt); continue; }
    if (sig.head && sig.junction && route !== sig.routeShown) {
      sig.routeShown = route;
      sig.head.userData.routes.forEach((m, i) => {
        const lit = i === route;
        m.color.set(lit ? 0xf4f6ff : DARK); m.emissive.set(lit ? 0xf4f6ff : 0x000000); m.emissiveIntensity = lit ? 2.2 : 0;
      });
    }
    if (aspect === sig.shown || !sig.head) { sig.aspect = aspect; continue; }
    sig.aspect = sig.shown = aspect;
    for (const [name, lamp] of Object.entries(sig.head.userData.lamps)) {
      const lit = name === aspect;
      lamp.material.color.set(lit ? LAMPS[name] : DARK);
      lamp.material.emissive.set(lit ? LAMPS[name] : 0x000000);
      lamp.material.emissiveIntensity = lit ? 2.2 : 0;
    }
  }
}
