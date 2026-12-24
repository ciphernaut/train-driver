// Procedural stand-in world: a closed loop of track through rolling ground.
// All units are metres. Generated scenery packs will replace the ground later;
// the track and the way things ride on it stay.
import * as THREE from 'three';

export const GAUGE = 1.435;
export const RAIL_TOP = 0.35; // rail head height above the track centreline

function hills(x, z) {
  return 28 * Math.sin(x * 0.0041 + 1.3) * Math.cos(z * 0.0037 - 0.4)
       + 11 * Math.sin(x * 0.011 - z * 0.009)
       + 4 * Math.sin(x * 0.031 + 2.0) * Math.sin(z * 0.027);
}

export function buildTrack() {
  // A rounded rectangle: long level straights (where stations and depots sit) joined by
  // sweeping curves. Four collinear control points give an exactly straight stretch.
  const W = 1500, H = 1100, R = 320, a = W / 2 - R, b = H / 2 - R;
  const sides = [
    { from: [-a, -H / 2], to: [a, -H / 2], y: 6, corner: [a, -b], a0: -90 },
    { from: [W / 2, -b], to: [W / 2, b], y: 9, corner: [a, b], a0: 0 },
    { from: [a, H / 2], to: [-a, H / 2], y: 5, corner: [-a, b], a0: 90 },
    { from: [-W / 2, b], to: [-W / 2, -b], y: 3, corner: [-a, -b], a0: 180 },
  ];
  const pts = [], anchors = [];
  sides.forEach((sd, k) => {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      pts.push(new THREE.Vector3(sd.from[0] + (sd.to[0] - sd.from[0]) * t, sd.y, sd.from[1] + (sd.to[1] - sd.from[1]) * t));
    }
    anchors.push(pts[pts.length - 3].clone()); // middle of the straight
    const next = sides[(k + 1) % 4];
    for (const f of [1 / 3, 2 / 3]) {
      const ang = THREE.MathUtils.degToRad(sd.a0 + 90 * f);
      pts.push(new THREE.Vector3(sd.corner[0] + R * Math.cos(ang), THREE.MathUtils.lerp(sd.y, next.y, f), sd.corner[1] + R * Math.sin(ang)));
    }
  });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = 4000;
  const track = { curve, length: curve.getLength() };
  track.anchorS = anchors.map(p => nearestS(track, p));
  return track;
}

/** Distance along the line of the point on it closest to p. */
export function nearestS(track, p) {
  let best = Infinity, bu = 0;
  const q = new THREE.Vector3();
  for (let i = 0; i < 4000; i++) {
    const d = track.curve.getPointAt(i / 4000, q).distanceToSquared(p);
    if (d < best) { best = d; bu = i / 4000; }
  }
  return bu * track.length;
}

/** Position and orientation on the line at distance s (metres), wrapping round the loop. */
export function frameAt(track, s, out = {}) {
  const u = (((s / track.length) % 1) + 1) % 1;
  out.pos = track.curve.getPointAt(u, out.pos || new THREE.Vector3());
  out.tan = track.curve.getTangentAt(u, out.tan || new THREE.Vector3());
  out.side = (out.side || new THREE.Vector3()).crossVectors(out.tan, THREE.Object3D.DEFAULT_UP).normalize();
  return out;
}

function ribbon(track, offsets, y, step = 4) {
  // A strip following the track, with a cross-section given by lateral offsets.
  const count = Math.ceil(track.length / step);
  const pos = [], idx = [];
  const f = {};
  for (let i = 0; i <= count; i++) {
    frameAt(track, (i / count) * track.length, f);
    for (const o of offsets) pos.push(f.pos.x + f.side.x * o, f.pos.y + y, f.pos.z + f.side.z * o);
  }
  const w = offsets.length;
  for (let i = 0; i < count; i++) for (let j = 0; j < w - 1; j++) {
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildTrackMesh(track) {
  const group = new THREE.Group();
  const ballast = new THREE.Mesh(
    ribbon(track, [-2.6, -1.5, 1.5, 2.6], 0),
    new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 1, side: THREE.DoubleSide }));
  ballast.geometry.translate(0, 0.12, 0);
  ballast.receiveShadow = true;
  group.add(ballast);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x5a5350, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
  for (const sgn of [-1, 1]) {
    const c = sgn * GAUGE / 2;
    const rail = new THREE.Mesh(ribbon(track, [c - 0.04, c - 0.035, c + 0.035, c + 0.04], 0, 2), railMat);
    // lift the two middle verts by building a flat head: simple and reads fine at distance
    rail.geometry.translate(0, RAIL_TOP, 0);
    group.add(rail);
    const web = new THREE.Mesh(ribbon(track, [c, c + 0.001], 0, 2), railMat);
    group.add(web);
  }

  const spacing = 0.65;
  const count = Math.floor(track.length / spacing);
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.26, 0.14, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), count);
  const m = new THREE.Matrix4(), f = {}, q = new THREE.Quaternion(), look = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    frameAt(track, i * spacing, f);
    look.makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side);
    q.setFromRotationMatrix(look);
    p.copy(f.pos).y += 0.2;
    sleepers.setMatrixAt(i, m.compose(p, q, one));
  }
  group.add(sleepers);
  return group;
}

export function buildTerrain(track, clearings = [], size = 2600, seg = 260) {
  // clearings: [{ pos: Vector3, radius }] level, tree-free ground for stations and depots
  // Sample the line once, then pull the ground level with it inside the corridor.
  const samples = [];
  const ns = 700;
  for (let i = 0; i < ns; i++) samples.push(track.curve.getPointAt(i / ns));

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
