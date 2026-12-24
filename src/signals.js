// Block signalling. The line is divided into block sections: each set of points is one, and
// the plain track between them is cut into sections of a few hundred metres. A block holds at
// most one train. A colour-light signal stands at the way into each block; a train may pass it
// only once the block is its own. Points are interlocked: a train takes the points and the
// section beyond them together, so it never stops across them, and the points are set for it
// as the signal clears.
//
// This file works out the blocks and signals and draws the signals. Trains claim and release
// blocks themselves (train.js, `_signals` and `_hold`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segFrame } from './world.js';

const SIGNAL_BACK = 4;        // a signal stands this far before the block it protects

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
  const high = [];
  let lowest = Infinity;
  for (const seg of net.segments) {
    lowest = Math.min(lowest, segFrame(seg, 0, 1, f).pos.y);
    if (Math.max(seg.h0, seg.h1) > 3) high.push(segFrame(seg, seg.len / 2, 1, f).pos.clone());
  }
  // Which way is forward along each segment: follow every route on from the start.
  const todo = [[start.seg, start.dir]];
  while (todo.length) {
    const [seg, dir] = todo.pop();
    if (seg.fwd) continue;
    seg.fwd = dir;
    for (const c of seg.ends[dir > 0 ? 1 : 0]) todo.push([c.seg, c.end === 0 ? 1 : -1]);
  }
  // A road that only joins the line (it trails in, like the road off shed) runs towards the join.
  const known = net.segments.filter(seg => seg.fwd);
  while (known.length) {
    const seg = known.pop();
    for (const c of seg.ends[seg.fwd > 0 ? 0 : 1]) if (!c.seg.fwd) { c.seg.fwd = c.end === 1 ? 1 : -1; known.push(c.seg); }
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
  for (const sw of net.switches) if (!sw.yard) block('points', Object.values(sw.legs).flat(), sw);
  for (const first of net.segments) {
    if (first.block || first.yard) continue;
    // Back to where this stretch of plain track begins, then forward to where it ends.
    let seg = first;
    for (let prev = behind(seg)[0]?.seg; prev && !prev.sw && !prev.block && !prev.yard && prev !== first; prev = behind(seg)[0]?.seg) seg = prev;
    const chain = [seg];
    seg.block = true;
    for (let next = ahead(seg)[0]?.seg; next && !next.sw && !next.block && !next.yard; next = ahead(next)[0]?.seg) { chain.push(next); next.block = true; }
    const total = chain.reduce((n, s) => n + s.len, 0), parts = Math.max(1, Math.round(total / maxLen));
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
  const signals = [];
  for (const seg of net.segments) {
    const on = ahead(seg)[0];
    if (!on || !seg.block || !on.seg.block || on.seg.block === seg.block) continue;
    const into = on.seg.block;
    if (into.kind !== 'points' && seg.block.kind === 'points') continue;
    const d = seg.fwd > 0 ? Math.max(seg.len - SIGNAL_BACK, 0) : Math.min(SIGNAL_BACK, seg.len);
    signals.push({ seg, d, protects: into, clear: false, aspect: 'red' });
    seg.block.exit = signals.at(-1);
  }
  net.blocks = blocks;
  net.signals = signals;
  return blocks;
}

const LAMPS = { red: 0xff2a1a, yellow: 0xffb300, green: 0x2cff6a };
const DARK = 0x16181a;

function head() {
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
  g.userData.lamps = lamps;
  return g;
}

/** Draw the signals: a post beside the track, or one gantry over tracks whose signals stand side by side. */
export function buildSignals(net, ground, others = []) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a4147, roughness: 0.6, metalness: 0.5 });
  const f = {}, g = {};
  const uprights = [];                           // where every post and leg stands, for tools/check-signals.mjs
  const bars = [], bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const bar = (a, b, w = 0.16) => {              // all the steelwork is gathered into one mesh at the end
    bq.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.clone().sub(a).normalize());
    if (b.y - a.y > 5 && Math.hypot(b.x - a.x, b.z - a.z) < 0.05) uprights.push(a.clone());   // a post or a gantry leg
    bars.push(new THREE.BoxGeometry(w, a.distanceTo(b), w).applyMatrix4(bm.compose(a.clone().lerp(b, 0.5), bq, one)));
  };
  for (const sig of net.signals) {
    segFrame(sig.seg, sig.d, sig.seg.fwd, f);
    sig.pos = f.pos.clone(); sig.tan = f.tan.clone(); sig.side = f.side.clone();
    sig.head = head();
    sig.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side.clone().negate(), THREE.Object3D.DEFAULT_UP, f.tan.clone()));
    group.add(sig.head);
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
  const TOP = 7.2;
  const done = new Set();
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
    const hang = () => all.forEach((o, i) => {          // a head under the boom over each track
      o.head.position.copy(at(off[i], TOP - 1.75)).addScaledVector(sig.tan, -0.3);
      bar(at(off[i], TOP - 0.7), at(off[i], TOP - 0.9), 0.1);
      done.add(o);
    });
    const boom = (lo, hi) => {
      for (const y of [TOP, TOP - 0.7]) bar(at(lo, y), at(hi, y), 0.2);
      for (let x = lo; x < hi - 0.5; x += 1.4) bar(at(x, TOP - 0.7), at(Math.min(x + 1.4, hi), TOP), 0.08);
    };
    const leg = (x, inward) => { bar(at(x, 0), at(x, TOP), 0.26); bar(at(x, TOP - 1.1), at(x + inward * 1.1, TOP), 0.12); };
    if (all.length === 1 && (left === -3.3 || right === 3.3)) {
      // A post beside the track, on the left for choice.
      const side = left === -3.3 ? -1 : 1, foot = at(side * 3.3, 0);
      bar(foot, foot.clone().setY(foot.y + 5.6), 0.2);
      sig.head.position.copy(foot).setY(foot.y + 5.1).addScaledVector(sig.tan, -0.22);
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
  if (bars.length) {
    const all = new THREE.Mesh(mergeGeometries(bars), steel);
    all.castShadow = true;
    group.add(all);
  }
  group.userData.uprights = uprights;
  updateSignals(net);
  return group;
}

/** Work out and show every signal's aspect from who holds the blocks. */
export function updateSignals(net) {
  for (const sig of net.signals) {
    const b = sig.protects, taken = b.owner && b.owner.claims.has(b);       // set for a train that has yet to pass
    // Points show clear only for the train they are set for; plain track shows clear whenever it is empty.
    sig.clear = b.kind === 'points' ? !!taken && b.via === sig.seg : !b.owner || !!taken;
  }
  for (const sig of net.signals) {
    const next = sig.protects.exit;
    const aspect = !sig.clear ? 'red' : next && !next.clear && sig.protects.kind === 'plain' ? 'yellow' : 'green';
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
