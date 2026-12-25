// Bridges over a scene's rivers. Wherever the ground has been dug away under level track
// (makeGround's `gully`), that track is carried on an iron truss: a deck, a truss each side
// with its top chords braced across, stone abutments in the banks and, for a wide river, a
// stone pier under every joint between spans. Tracks abreast each get their own, standing
// side by side like one bridge. Nothing here is in a layout: it follows from the river.
import * as THREE from 'three';
import { segFrame, sweep, TRACK_Y } from './world.js';
import { chains } from './viaduct.js';

const HALF = 2.25;       // half the width of one track's bridge: two abreast (16 studs apart) just meet
const HIGH = 6.6;        // top chord above the track datum: clear of a chimney and its smoke
const SPAN = 40;         // no truss longer than this; a wider river gets a pier
const PANEL = 5.2;       // about the length of one bay of the truss
const LOOKS = {
  real: { iron: 0x5d3a30, stone: 0xb9b2a3 },      // red oxide paint
  brick: { iron: 0xc63a2b, stone: 0xe6e6e6 },
};

export function buildBridges(net, ground, style = 'real') {
  const look = LOOKS[style] || LOOKS.real, group = new THREE.Group();
  if (!ground.rivers?.length) return group;
  const f = {}, g = {}, iron = [], stone = [], decks = [];
  const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), mid = new THREE.Vector3(), v = new THREE.Vector3();
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().attributes.position;
  /** A bar of section w by h from a to b, into `into`. */
  const bar = (into, a, b, w, h) => {
    const len = a.distanceTo(b);
    if (len < 1e-3) return;
    m.lookAt(a, b, Math.abs(b.y - a.y) > len * 0.999 ? new THREE.Vector3(1, 0, 0) : up).setPosition(mid.addVectors(a, b).multiplyScalar(0.5));
    for (let i = 0; i < box.count; i++) {
      v.set(box.getX(i) * w, box.getY(i) * h, box.getZ(i) * len).applyMatrix4(m);
      into.push(v.x, v.y, v.z);
    }
  };
  const dug = seg => {
    if (seg.sw || Math.max(seg.h0 || 0, seg.h1 || 0) > 0.2) return false;       // points are never bridged; raised track has its viaduct
    for (let i = 0, n = Math.max(1, Math.ceil(seg.len / 2)); i <= n; i++) {
      const p = segFrame(seg, (i / n) * seg.len, 1, f).pos;
      if (ground.at(p.x, p.z, g).gully) return true;
    }
    return false;
  };
  for (const chain of chains(net, dug)) {
    const entry = s => { let i = 0; while (i < chain.length - 1 && chain[i + 1].s0 <= s) i++; return chain[i]; };
    const frame = (s, out) => { const e = entry(s), d = Math.min(Math.max(s - e.s0, 0), e.seg.len); return segFrame(e.seg, e.dir > 0 ? d : e.seg.len - d, e.dir, out); };
    const at = (s, side, y) => { frame(s, f); return f.pos.clone().addScaledVector(f.side, side).add(v.set(0, y, 0)); };
    const depthAt = s => { const p = frame(s, f).pos; return ground.at(p.x, p.z, g).y; };
    // From bank to bank: where the ground first and last falls away from under the track.
    let a = Infinity, b = -Infinity;
    for (let s = 0; s <= chain.total; s += 0.5) if (depthAt(s) < TRACK_Y - 0.4) { a = Math.min(a, s); b = Math.max(b, s); }
    if (!(b > a)) continue;
    a = Math.max(0, a - 2); b = Math.min(chain.total, b + 2);
    decks.push(...chain.flatMap(e => {
      const d0 = Math.max(a, e.s0) - e.s0, d1 = Math.min(b, e.s0 + e.seg.len) - e.s0;
      return d1 - d0 < 1e-3 ? [] : [e.dir > 0 ? { seg: e.seg, d0, d1 } : { seg: e.seg, d0: e.seg.len - d1, d1: e.seg.len - d0 }];
    }));
    const spans = Math.max(1, Math.ceil((b - a) / SPAN)), each = (b - a) / spans;
    for (let n = 0; n < spans; n++) {
      const s0 = a + n * each, bays = Math.max(4, 2 * Math.round(each / PANEL / 2)), bay = each / bays, at0 = k => s0 + k * bay;
      for (const side of [-1, 1]) {
        const x = side * (HALF - 0.22), low = k => at(at0(k), x, -0.2), top = k => at(at0(k), x, HIGH);
        for (let k = 0; k < bays; k++) bar(iron, low(k), low(k + 1), 0.42, 0.6);                    // bottom chord
        for (let k = 1; k < bays - 1; k++) bar(iron, top(k), top(k + 1), 0.42, 0.5);                // top chord
        bar(iron, low(0), top(1), 0.42, 0.5); bar(iron, low(bays), top(bays - 1), 0.42, 0.5);       // raking end posts
        for (let k = 1; k < bays; k++) bar(iron, low(k), top(k), 0.26, 0.3);                        // posts
        for (let k = 1; k < bays - 1; k++) bar(iron, k < bays / 2 ? top(k) : low(k), k < bays / 2 ? low(k + 1) : top(k + 1), 0.18, 0.24);   // ties, falling towards the middle
      }
      for (let k = 1; k < bays; k++) bar(iron, at(at0(k), -(HALF - 0.22), HIGH), at(at0(k), HALF - 0.22, HIGH), 0.24, 0.3);                 // braces overhead
      for (let k = 1; k < bays - 1; k++) bar(iron, at(at0(k), (k % 2 ? 1 : -1) * (HALF - 0.22), HIGH), at(at0(k + 1), (k % 2 ? -1 : 1) * (HALF - 0.22), HIGH), 0.12, 0.16);
      // A pier under the joint with the next span, down into the river bed.
      if (n < spans - 1) {
        const s = s0 + each, foot = depthAt(s) - 1.5;
        const y = (foot - TRACK_Y - 0.5) / 2;
        bar(stone, at(s, -HALF - 0.05, y), at(s, HALF + 0.05, y), 1.8, -0.5 - (foot - TRACK_Y));
        bar(stone, at(s - 1.1, 0, -0.5), at(s + 1.1, 0, -0.5), 2 * HALF + 0.3, 0.35);
      }
    }
    // An abutment at each end, standing in the bank.
    for (const [s, way] of [[a, 1], [b, -1]]) {
      const foot = Math.min(depthAt(s + way * 3.2), depthAt(s)) - 1.2 - TRACK_Y;
      bar(stone, at(s - way * 0.6, 0, (foot - 0.5) / 2), at(s + way * 3.2, 0, (foot - 0.5) / 2), 2 * HALF + 0.5, -(foot + 0.5));
      for (const side of [-1, 1]) bar(stone, at(s - way * 0.6, side * (HALF - 0.1), 0.55), at(s + way * 1.2, side * (HALF - 0.1), 0.55), 0.7, 1.9);   // the pillar a truss rests against
    }
  }
  if (!decks.length) return group;
  const add = (geo, color, metal = 0) => {
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: metal, side: THREE.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  const of = list => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); return geo; };
  add(of(iron), look.iron, 0.3);
  add(of(stone), look.stone);
  // The deck the ballast lies on, with a kerb each side.
  add(sweep(decks, [[-HALF, -0.55], [-HALF, 0.3], [-HALF + 0.2, 0.3], [-HALF + 0.2, 0.02], [HALF - 0.2, 0.02], [HALF - 0.2, 0.3], [HALF, 0.3], [HALF, -0.55]], 2, true), look.iron, 0.3);
  return group;
}
