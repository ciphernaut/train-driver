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
import { segFrame } from './world.js';

const SIGNAL_BACK = 4;        // a signal stands this far before the block it protects

/** Divide the network into blocks and place the signals. Trains run the way `start` faces. */
export function buildBlocks(net, start, maxLen = 450) {
  // Which way is forward along each segment: follow every route on from the start.
  const todo = [[start.seg, start.dir]];
  while (todo.length) {
    const [seg, dir] = todo.pop();
    if (seg.fwd) continue;
    seg.fwd = dir;
    for (const c of seg.ends[dir > 0 ? 1 : 0]) todo.push([c.seg, c.end === 0 ? 1 : -1]);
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
  for (const sw of net.switches) block('points', Object.values(sw.legs).flat(), sw);
  for (const first of net.segments) {
    if (first.block) continue;
    // Back to where this stretch of plain track begins, then forward to where it ends.
    let seg = first;
    for (let prev = behind(seg)[0]?.seg; prev && !prev.sw && !prev.block && prev !== first; prev = behind(seg)[0]?.seg) seg = prev;
    const chain = [seg];
    seg.block = true;
    for (let next = ahead(seg)[0]?.seg; next && !next.sw && !next.block; next = ahead(next)[0]?.seg) { chain.push(next); next.block = true; }
    const total = chain.reduce((n, s) => n + s.len, 0), parts = Math.max(1, Math.round(total / maxLen));
    // Cut it into equal sections of about maxLen.
    let run = 0, from = 0, made = 0;
    chain.forEach((s, i) => {
      run += s.len;
      if (i < chain.length - 1 && run < (total / parts) * (made + 1) - 1e-6) return;
      block('plain', chain.slice(from, i + 1));
      from = i + 1; made++;
    });
  }

  // A signal at every way into a set of points, and between one plain block and the next.
  // (No signal just beyond points: the section there is taken together with the points.)
  const signals = [];
  for (const seg of net.segments) {
    const on = ahead(seg)[0];
    if (!on || on.seg.block === seg.block) continue;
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
export function buildSignals(net, ground) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a4147, roughness: 0.6, metalness: 0.5 });
  const f = {}, g = {};
  const bar = (a, b, w = 0.16) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, a.distanceTo(b), w), steel);
    m.position.copy(a).lerp(b, 0.5);
    m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, b.clone().sub(a).normalize());
    m.castShadow = true;
    group.add(m);
  };
  for (const sig of net.signals) {
    segFrame(sig.seg, sig.d, sig.seg.fwd, f);
    sig.pos = f.pos.clone(); sig.tan = f.tan.clone(); sig.side = f.side.clone();
    sig.head = head();
    sig.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side.clone().negate(), THREE.Object3D.DEFAULT_UP, f.tan.clone()));
    group.add(sig.head);
  }
  const done = new Set();
  for (const sig of net.signals) {
    if (done.has(sig)) continue;
    const mates = net.signals.filter(o => o !== sig && !done.has(o) && o.pos.distanceTo(sig.pos) < 9 && o.tan.dot(sig.tan) > 0.9);
    if (mates.length) {
      // A gantry: legs outside the outermost tracks, a boom across, a head over each track.
      const all = [sig, ...mates], off = all.map(o => o.pos.clone().sub(sig.pos).dot(sig.side));
      const lo = Math.min(...off) - 3.4, hi = Math.max(...off) + 3.4, top = 7.2;
      const at = (x, y) => sig.pos.clone().addScaledVector(sig.side, x).setY(sig.pos.y + y);
      for (const x of [lo, hi]) { bar(at(x, 0), at(x, top), 0.26); bar(at(x, top - 1.1), at(x + (x === lo ? 1.1 : -1.1), top), 0.12); }
      for (const y of [top, top - 0.7]) bar(at(lo, y), at(hi, y), 0.2);
      for (let x = lo; x < hi - 0.5; x += 1.4) bar(at(x, top - 0.7), at(Math.min(x + 1.4, hi), top), 0.08);
      all.forEach((o, i) => {
        o.head.position.copy(at(off[i], top - 1.75)).addScaledVector(sig.tan, -0.3);
        bar(at(off[i], top - 0.7), at(off[i], top - 0.9), 0.1);
        done.add(o);
      });
    } else {
      // A post on whichever side has no other track close by (the left for choice).
      let side = -1;
      for (const s of [-1, 1]) {
        const p = sig.pos.clone().addScaledVector(sig.side, s * 3.3);
        if (ground.at(p.x, p.z, g).dist > 2.6) { side = s; break; }
      }
      const foot = sig.pos.clone().addScaledVector(sig.side, side * 3.3);
      bar(foot, foot.clone().setY(foot.y + 5.6), 0.2);
      sig.head.position.copy(foot).setY(foot.y + 5.1).addScaledVector(sig.tan, -0.22);
      done.add(sig);
    }
  }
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
