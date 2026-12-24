// Procedural stand-in world: the line (laid out from L-gauge pieces, see layout.js) through
// rolling ground. All units are metres. Generated scenery packs will replace the ground later;
// the track and the way things ride on it stay.
import * as THREE from 'three';
import { compile, pose, DEFAULT_LAYOUT } from './layout.js';

export const GAUGE = 1.435;
export const RAIL_TOP = 0.35; // rail head height above the track centreline
export const TRACK_Y = 6;     // the whole line is level, like a layout on a table

function hills(x, z) {
  return 28 * Math.sin(x * 0.0041 + 1.3) * Math.cos(z * 0.0037 - 0.4)
       + 11 * Math.sin(x * 0.011 - z * 0.009)
       + 4 * Math.sin(x * 0.031 + 2.0) * Math.sin(z * 0.027);
}

/** Compile a layout into the network of segments and points that trains run on. */
export function buildTrack(layout = DEFAULT_LAYOUT) {
  const net = compile(layout);
  for (const problem of [...net.open.map(e => `open end at ${e.seg.piece}`), ...net.misses.map(m => `${m.a.seg.piece} and ${m.b.seg.piece} miss by ${m.gapStuds.toFixed(2)} studs`)]) {
    console.warn(`layout: ${problem}`);
  }
  net.layout = layout;
  return net;
}

const _p = {};
/** Position and orientation at distance d along a segment; dir -1 faces the other way along it. */
export function segFrame(seg, d, dir = 1, out = {}) {
  pose(seg, d, _p);
  out.pos = (out.pos || new THREE.Vector3()).set(_p.x, TRACK_Y, -_p.y);
  out.tan = (out.tan || new THREE.Vector3()).set(Math.cos(_p.th) * dir, 0, -Math.sin(_p.th) * dir);
  out.side = (out.side || new THREE.Vector3()).crossVectors(out.tan, THREE.Object3D.DEFAULT_UP).normalize();
  return out;
}

function ribbon(net, offsets, y, step = 4) {
  // Strips following every segment, with a cross-section given by lateral offsets.
  const pos = [], idx = [];
  const f = {}, w = offsets.length;
  for (const seg of net.segments) {
    const count = seg.k === 0 ? 1 : Math.max(2, Math.ceil(seg.len / step));
    const base = pos.length / 3;
    for (let i = 0; i <= count; i++) {
      segFrame(seg, (i / count) * seg.len, 1, f);
      for (const o of offsets) pos.push(f.pos.x + f.side.x * o, f.pos.y + y, f.pos.z + f.side.z * o);
    }
    for (let i = 0; i < count; i++) for (let j = 0; j < w - 1; j++) {
      const a = base + i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTrackMesh(net) {
  const group = new THREE.Group();
  const ballast = new THREE.Mesh(
    ribbon(net, [-2.6, -1.5, 1.5, 2.6], 0, 2),
    new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 1, side: THREE.DoubleSide }));
  ballast.geometry.translate(0, 0.12, 0);
  ballast.receiveShadow = true;
  group.add(ballast);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x5a5350, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
  for (const sgn of [-1, 1]) {
    const c = sgn * GAUGE / 2;
    const rail = new THREE.Mesh(ribbon(net, [c - 0.04, c - 0.035, c + 0.035, c + 0.04], 0, 1), railMat);
    rail.geometry.translate(0, RAIL_TOP, 0);
    group.add(rail);
    const web = new THREE.Mesh(ribbon(net, [c, c + 0.001], 0, 1), railMat);
    group.add(web);
  }

  // Sleepers. Through a set of points the two routes share long timbers until they are far
  // enough apart for a sleeper each, as on real track.
  const spacing = 0.65, APART = 2.7;
  const counts = net.segments.map(seg => Math.max(1, Math.round(seg.len / spacing)));
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.26, 0.14, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), counts.reduce((a, b) => a + b, 0));
  const m = new THREE.Matrix4(), f = {}, q = new THREE.Quaternion(), look = new THREE.Matrix4();
  const size = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), g = {};
  // For each set of points: how far the diverging route is from the straight one (to its right
  // is positive), by distance along the straight route.
  for (const sw of net.switches) {
    segFrame(sw.legs.straight[0], 0, 1, g);
    const o = g.pos.clone(), along = g.tan.clone(), right = g.side.clone();
    sw.spread = [];
    for (const seg of sw.legs.branch) {
      const n = Math.ceil(seg.len / 0.25);
      for (let i = 0; i <= n; i++) {
        p.copy(segFrame(seg, (i / n) * seg.len, 1, f).pos).sub(o);
        sw.spread.push([p.dot(along), p.dot(right)]);
      }
    }
    sw.offsetAt = u => {
      const s = sw.spread;
      let i = 1;
      while (i < s.length - 1 && s[i][0] < u) i++;
      const [u0, v0] = s[i - 1], [u1, v1] = s[i];
      return u1 === u0 ? v1 : v0 + (v1 - v0) * THREE.MathUtils.clamp((u - u0) / (u1 - u0), 0, 1);
    };
    sw.frame = { o, along, right };
  }
  let n = 0;
  net.segments.forEach((seg, k) => {
    for (let i = 0; i < counts[k]; i++) {
      segFrame(seg, ((i + 0.5) / counts[k]) * seg.len, 1, f);
      p.copy(f.pos);
      size.set(1, 1, 1);
      if (seg.sw) {
        const { o, along, right } = seg.sw.frame;
        const u = g.pos.copy(f.pos).sub(o).dot(along), off = seg.sw.offsetAt(u);
        const shared = Math.abs(off) < APART && u < seg.sw.spread.at(-1)[0];
        if (seg.leg === 'branch') { if (shared) continue; }       // the straight route's timber covers it
        else if (shared) {                                          // one long timber under both routes
          size.z = (2.5 + Math.abs(off)) / 2.5;
          p.addScaledVector(right, off / 2);
        }
      }
      look.makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side);
      q.setFromRotationMatrix(look);
      p.y += 0.2;
      sleepers.setMatrixAt(n++, m.compose(p, q, size));
    }
  });
  sleepers.count = n;
  group.add(sleepers);

  // A lamp beside each set of points shows the route that is set: white for straight on,
  // amber for the diverging route.
  const post = new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8).translate(0, 0.8, 0);
  const lens = new THREE.SphereGeometry(0.24, 12, 8).translate(0, 1.7, 0);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.7 });
  for (const sw of net.switches) {
    const branch = sw.legs.branch[0];
    const awayFromBranch = branch.k > 0 ? 1 : -1;      // stand on the side the branch does not use
    segFrame(sw.legs.straight[0], 0, 1, f);
    sw.lamp = new THREE.Mesh(lens, new THREE.MeshStandardMaterial({ roughness: 0.3 }));
    const stand = new THREE.Group();
    stand.add(new THREE.Mesh(post, postMat), sw.lamp);
    stand.position.copy(f.pos).addScaledVector(f.side, awayFromBranch * 2.3).y += 0.2;
    group.add(stand);
  }
  updatePoints(net);
  return group;
}

/** Make each set of points' lamp show its current state. */
export function updatePoints(net) {
  for (const sw of net.switches) {
    if (sw.shown === sw.state || !sw.lamp) continue;
    const colour = sw.state === 'straight' ? 0xf4f4ee : 0xffa51f;
    sw.lamp.material.color.set(colour);
    sw.lamp.material.emissive.set(colour);
    sw.lamp.material.emissiveIntensity = 0.7;
    sw.shown = sw.state;
  }
}

export function buildTerrain(track, clearings = [], size = 2600, seg = 260) {
  // clearings: [{ pos: Vector3, radius }] level, tree-free ground for stations and depots
  // Sample the line once, then pull the ground level with it inside the corridor.
  const samples = [], f = {};
  for (const seg of track.segments) {
    const n = Math.max(1, Math.round(seg.len / 9));
    for (let i = 0; i < n; i++) samples.push(segFrame(seg, (i / n) * seg.len, 1, f).pos.clone());
  }

  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  const dist = new Float32Array(pos.count), clear = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let best = Infinity, by = 0;
    for (const s of samples) {
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < best) { best = d; by = s.y; }
    }
    const d = Math.sqrt(best);
    dist[i] = d;
    let flat = 6, open = 1;
    for (const c of clearings) {
      const k = 1 - THREE.MathUtils.smoothstep(Math.hypot(c.pos.x - x, c.pos.z - z), c.radius, c.radius + 60);
      flat = Math.max(flat, 6 + 34 * k);
      open = Math.min(open, 1 - k);
    }
    clear[i] = open;
    const t = THREE.MathUtils.smoothstep(d, flat, flat + 64); // 0 on the line, 1 in open country
    const h = hills(x, z) + 6;
    const y = THREE.MathUtils.lerp(by, h, t); // rail-top is RAIL_TOP above this
    pos.setY(i, y);
    col.setHSL(0.27 + 0.04 * Math.sin(x * 0.02 + z * 0.013), 0.42, 0.33 + 0.07 * Math.sin(y * 0.11) + 0.05 * Math.sin(x * 0.05) * Math.cos(z * 0.06));
    colors.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;

  // Trees: cheap instanced cones, kept clear of the line.
  const want = 2600;
  const trees = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.6, 9, 7).translate(0, 5.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f5d34, roughness: 1, flatShading: true }), want);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let seed = 12345, placed = 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let tries = 0; placed < want && tries < want * 8; tries++) {
    const i = Math.floor(rnd() * pos.count);
    if (dist[i] < 16 || clear[i] < 0.6) continue;
    // clump: more trees where a slow noise is high
    const x = pos.getX(i), z = pos.getZ(i);
    if (Math.sin(x * 0.008 + 1) * Math.cos(z * 0.009) + rnd() * 0.9 < 0.55) continue;
    const k = 0.7 + rnd() * 0.9;
    p.set(x + (rnd() - 0.5) * 8, pos.getY(i) - 0.5, z + (rnd() - 0.5) * 8);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() * 6.28);
    trees.setMatrixAt(placed++, m.compose(p, q, s.set(k, k * (0.8 + rnd() * 0.5), k)));
  }
  trees.count = placed;
  trees.castShadow = true;

  const group = new THREE.Group();
  group.add(mesh, trees);
  return group;
}
