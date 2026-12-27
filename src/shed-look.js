// What an engine shed with `look: 'works'` looks like (Thornfield's): a brick roundhouse with a
// slate roof over the whole length of its roads, the turntable in a sunk pit, open roads with
// lamps and an ash pit, a coal stage beside the way in and a water tower beside the way out, on
// a cinder yard. Everything is made here, from the roads src/shed.js works out: no pack, no
// picture files. src/yard.js calls `drawWorks` once; nothing here moves but what is hung on the
// table's own group, and nothing is worked out per frame. (The shed's working is in src/yard.js,
// and so is the plain look.)
//
// Heights are metres above the level of the ground (TRACK_Y); the rail is RAIL_TOP higher.
// Nothing stands within 2.3 m of the middle of a track but what belongs there (pits between the
// rails, buffer stops, the pit's kerb); a doorway is 4.8 m wide, and 5.2 m or more above the
// rail over the middle 4.1 m of it. Everything is gathered into one mesh a material.
//
// Night: a material's `userData.lit` is how brightly src/sky.js lights it once it is half dark
// (the windows and the pools of light); 'Lamp glass' and 'Molten' are the pack writer's names,
// and glow, and light what is round them, as in any pack.
import * as THREE from 'three';
import { TABLE_R as R, FAN } from './shed.js';
import { pose } from './layout.js';
import { TRACK_Y, RAIL_TOP } from './world.js';

const PIT_R = R + 0.03;              // the pit's wall
/** How wide a hole a shed's pit wants in the land (`pit` of a clearing, src/world.js): to under the kerb; none for the plain look. */
export const landHole = def => (def.look === 'works' ? PIT_R + 0.5 : 0);
const PIT_FLOOR = -2.1;
const OPENING = 2.4, SPRING = RAIL_TOP + 4.2;                       // a doorway: half its width, and where its arch begins
const FRONT = 8.3, EAVE = 6.6, LOW = 7.5, RIDGE = 10.8;             // top of the front wall; the roof at the back wall, behind the front wall and at the lantern
const FLOOR = 0.27;                                                // the shed's floor: over the sleepers, 8 cm under the rail
const C = {
  brick: 0x9c6350, brickDark: 0x79473a, brickBlue: 0x565560, stone: 0xc2b7a0, stoneOld: 0x9a9080, slate: 0x5b6570, slateDark: 0x3d444c,
  iron: 0x30363a, girder: 0x8f3026, cream: 0xd9cba6, green: 0x2f4a3c, timber: 0x6d5139, tar: 0x3a3029, coal: 0x1b1b1e,
  floor: 0x4a443e, cinder: 0x57504a, black: 0x0c0b0a, red: 0xa8322a, water: 0x24404a, ash: 0x77726a,
};

// --- a little noise, the same every time ---
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i, 0, 1), v = smooth(y - j, 0, 1);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** A small repeating picture: `shade(x, y)` gives each pixel's brightness, 0 to 1. */
function tile(w, h, shade) {
  const px = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.round(255 * Math.min(1, shade(i, j))); px.set([v, v, v, 255], (j * w + i) * 4); }
  const t = new THREE.DataTexture(px, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// Bricks or slates in courses: `bw` by `bh` pixels each, every other course set over by half.
const coursed = (w, h, bw, bh, joint, spread) => tile(w, h, (i, j) => {
  const row = Math.floor(j / bh), x = (i + (row % 2 ? bw / 2 : 0)) % w;
  return j % bh === 0 || x % bw < 1 ? joint : 1 - spread * hash(Math.floor(x / bw) + 3, row + 7);
});

function materials() {
  const std = (o, tileM) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, ...o }); m.userData.tileM = tileM || [1, 1]; return m; };
  const grit = tile(64, 64, (i, j) => 0.86 + 0.14 * hash(i, j) - 0.1 * hash(i >> 2, (j >> 2) + 50));
  const glow = tile(64, 64, (i, j) => { const d = Math.hypot(i - 31.5, j - 31.5) / 31; return d < 1 ? (1 - d * d) ** 2 * 0.95 : 0; });
  glow.wrapS = glow.wrapT = THREE.ClampToEdgeWrapping;
  const m = {
    brick: std({ map: coursed(128, 64, 32, 8, 0.8, 0.2) }, [1.4, 0.9]),
    slate: std({ map: coursed(64, 64, 16, 16, 0.72, 0.18), roughness: 0.8 }, [1.5, 1.7]),
    plain: std({ map: grit }, [3, 3]),                                           // stone, timber, coal, ash
    iron: std({ roughness: 0.6, metalness: 0.35 }),
    apron: std({ map: grit, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, [5, 5]),
    glass: std({ vertexColors: false, color: 0x9db0b4, roughness: 0.2, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0xffbc68, emissiveIntensity: 0 }),
    lamp: new THREE.MeshStandardMaterial({ name: 'Lamp glass', color: 0xfff0cc, roughness: 0.4, emissive: 0xffcf88, emissiveIntensity: 0.3 }),
    ember: new THREE.MeshStandardMaterial({ name: 'Molten', color: 0x3a1408, roughness: 1, emissive: 0xff5a18, emissiveIntensity: 0.7, flatShading: true }),
    // Light lying on floors and walls: black, so nothing by day, and added to what is under it at dark.
    pool: new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffa850, emissiveIntensity: 0, emissiveMap: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  };
  m.glass.userData.lit = 0.95; m.pool.userData.lit = 0.42;
  return m;
}

/**
 * Gathers geometry, by material, into one mesh each. `add(mat, geo, colour, matrix, shade)`:
 * `shade(p)` (p in the gatherer's own space) darkens or lightens each corner; pictures are laid
 * on flat to each face, by the metre.
 */
class Gather {
  constructor(mats) { this.mats = mats; this.lists = {}; }
  add(mat, geo, colour = 0xffffff, matrix = null, shade = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    g.computeVertexNormals();
    const l = this.lists[mat] ||= { position: [], normal: [], uv: [], color: [] };
    const pos = g.attributes.position, own = mat === 'pool' && g.attributes.uv, [tu, tv] = this.mats[mat].userData.tileM || [1, 1];
    const col = new THREE.Color(colour), p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(g.attributes.normal, i);
      if (Math.abs(n.y) > 0.999) { t.set(1, 0, 0); b.set(0, 0, 1); } else { t.set(n.z, 0, -n.x).normalize(); b.crossVectors(n, t); }
      const k = shade ? shade(p) : 1;
      l.position.push(p.x, p.y, p.z); l.normal.push(n.x, n.y, n.z); l.color.push(col.r * k, col.g * k, col.b * k);
      if (own) l.uv.push(own.getX(i), own.getY(i)); else l.uv.push(p.dot(t) / tu, p.dot(b) / tv);
    }
    return this;
  }
  box(mat, colour, m, w, h, d, x, y, z, turn = null) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (turn) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
    return this.add(mat, g.translate(x, y, z), colour, m);
  }
  rod(mat, colour, m, a, b, r, r2 = r, sides = 8) {
    const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), len = d.length();
    const g = new THREE.CylinderGeometry(r2, r, len, sides).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a);
    return this.add(mat, g, colour, m);
  }
  /** One flat face through the points (in order round it). */
  face(mat, colour, points, shade = null) {
    const pos = [];
    for (let i = 2; i < points.length; i++) for (const p of [points[0], points[i - 1], points[i]]) pos.push(p.x, p.y, p.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return this.add(mat, g, colour, null, shade);
  }
  /** A round pool of light, `w` by `d` across, lying on the ground at `m` (or, `up`, on a wall facing along x). */
  pool(m, x, y, z, w, d, up = false) {
    const g = new THREE.PlaneGeometry(w, d);
    if (up) g.rotateY(Math.PI / 2); else g.rotateX(-Math.PI / 2);
    return this.add('pool', g.translate(x, y, z), 0xffffff, m);
  }
  into(group) {
    for (const [mat, l] of Object.entries(this.lists)) {
      const g = new THREE.BufferGeometry(), solid = !this.mats[mat].transparent;
      for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l[k], size));
      const mesh = new THREE.Mesh(g, this.mats[mat]);
      mesh.name = `shed ${mat}`;
      mesh.castShadow = solid && mat !== 'lamp'; mesh.receiveShadow = mat !== 'pool' && mat !== 'glass';
      mesh.renderOrder = mat === 'pool' ? 2 : 0;
      group.add(mesh);
    }
  }
}

// --- shapes the walls are cut from, in a wall's own plane (x along it, y up) ---
const roundHead = (path, x, half, sill, spring) => path.moveTo(x - half, sill).lineTo(x + half, sill).lineTo(x + half, spring).absarc(x, spring, half, 0, Math.PI, false).lineTo(x - half, sill);
const slab = (shape, z, thick) => new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, z);
const ring = (x, y, r, w) => { const s = new THREE.Shape(); s.absarc(x, y, r + w, 0, Math.PI, false); s.absarc(x, y, r, Math.PI, 0, true); return s; };

/** A round-headed window in a wall `thick` deep (the hole is the wall's to cut): panes, glazing bars, sill and arch. */
function windowIn(g, wall, thick, x, half, sill, spring) {
  g.add('glass', new THREE.ShapeGeometry(roundHead(new THREE.Shape(), x, half, sill, spring), 9).translate(0, 0, thick / 2), 0xffffff, wall);
  for (const k of [-1, 0, 1]) g.box('iron', C.cream, wall, 0.07, spring - sill + (k ? half * 0.8 : half), 0.08, x + k * half * 0.5, (sill + spring + (k ? half * 0.8 : half)) / 2, thick / 2);
  const rows = Math.round((spring - sill) / 0.8);
  for (let k = 0; k <= rows; k++) g.box('iron', C.cream, wall, 2 * half, 0.07, 0.08, x, sill + 0.03 + (spring - sill) * k / rows, thick / 2);
  g.add('plain', slab(ring(x, spring, half, 0.26), -0.06, thick + 0.12), C.stone, wall);
  g.box('plain', C.stone, wall, 2 * half + 0.5, 0.2, thick + 0.3, x, sill - 0.1, thick / 2);
}

/** Between the rails from `x0` to `x1` of a road (in its matrix `m`): dark, with a stone edge and steps down at the far end. */
function railPit(g, m, x0, x1) {
  const len = x1 - x0, mid = (x0 + x1) / 2;
  g.box('plain', C.black, m, len, 0.03, 1.06, mid, 0.235, 0);
  for (const z of [-0.56, 0.56]) g.box('plain', C.stone, m, len + 0.3, 0.12, 0.13, mid, 0.255, z);
  for (const x of [x0 - 0.1, x1 + 0.1]) g.box('plain', C.stone, m, 0.2, 0.12, 1.2, x, 0.255, 0);
  for (let k = 0; k < 4; k++) g.box('plain', C.stoneOld, m, 0.26, 0.03, 0.98, x1 - 0.2 - k * 0.32, 0.262 - k * 0.004, 0, null);
}

function lampPost(g, m, height, reach, poolM) {
  g.rod('iron', C.green, m, [0, 0, 0], [0, 0.9, 0], 0.15, 0.13);
  g.rod('iron', C.green, m, [0, 0.9, 0], [0, height, 0], 0.09, 0.06);
  for (const s of [-1, 1]) {
    g.rod('iron', C.green, m, [0, height - 0.5, 0], [s * reach, height, 0], 0.035);
    lantern(g, m, s * reach, height - 0.05, 0);
  }
  g.rod('iron', C.green, m, [-reach, height, 0], [reach, height, 0], 0.035);
  g.pool(m, 0, 0.23, 0, poolM, poolM);
}
/** A lamp under a tin shade, hanging at (x, y, z). */
function lantern(g, m, x, y, z) {
  g.add('iron', new THREE.CylinderGeometry(0.08, 0.36, 0.2, 10, 1, true).translate(x, y - 0.12, z), C.green, m);
  g.add('lamp', new THREE.SphereGeometry(0.15, 8, 6).translate(x, y - 0.25, z), 0xffffff, m);
}

const HALF = 1.5, END_FIRST = 4.6, END_PITCH = 5.6, LIGHT_MIN = 1.5;   // half the lantern's width; the end walls' windows; the shortest rooflight worth having
/**
 * Where the parts of the roundhouse come, worked out from how long its roof is: distances from the
 * middle of the table (the windows': along their own wall). What has no room is left out.
 * `len`: a roofed road's length, m; `bays`: how many there are.
 */
export function shedSizes(def, len, bays) {
  const r0 = R + def.roofFrom, r1 = R + len + 2.5, deep = r1 - r0;                       // the front and the back
  if (deep < 12) throw new Error(`yard: look 'works' wants a roof 12 m deep or more, not ${deep.toFixed(1)} m: make \`road\` longer or \`roofFrom\` less`);
  const rr = r0 + Math.min(13, Math.max(7.1, 0.42 * deep));                               // the lantern's middle: the front slope holds a vent at least
  const roofY = r => (r < rr ? LOW + (RIDGE - LOW) * (r - r0) / (rr - HALF - r0) : RIDGE - (RIDGE - EAVE) * (r - rr - HALF) / (r1 - rr - HALF));
  const light = (a, b) => (b - a >= LIGHT_MIN ? [a, b] : null);
  const v = r1 * Math.sin(FAN / 2), backWindows = [-4.3, 0, 4.3].filter(x => Math.abs(x) + 1.5 <= v - 0.45);
  const endWindows = [];
  for (let x = END_FIRST; x <= deep - 2.6; x += END_PITCH) endWindows.push(x);
  const columns = [rr - HALF, rr + HALF, r1 - 7.586].filter((r, i) => i < 2 || r > rr + HALF + 4);
  const lamps = [Math.min(r0 + 6, rr - HALF - 1.5)];
  for (const r of [r1 - 12.586, r1 - 5.086]) if (r >= lamps.at(-1) + 5 && columns.every(c => Math.abs(c - r) > 0.7)) lamps.push(r);
  // A stove stands between two bays, not under the lantern nor against a column.
  const stoveAt = [r1 - 15.086, (r0 + rr - HALF) / 2].find(r => r > r0 + 2 && Math.abs(r - rr) > HALF + 0.8 && columns.every(c => Math.abs(c - r) > 0.8));
  const between = [...new Set(bays === 2 ? [1] : [2, bays - 2])].filter(i => i > 0 && i < bays);
  return {
    r0, r1, rr, roofY, vent: r0 + 4, frontLight: light(r0 + 6.2, rr - HALF - 0.7), backLight: light(rr + HALF + 1.2, r1 - 4.6),
    backWindows, endWindows, columns, lamps, stoveAt, stoves: stoveAt ? between : [], bench: backWindows.length === 3 && (r1 - 1.7) * Math.tan(FAN / 2) > 6.12,
  };
}

/**
 * How a wreck lies where a pit is: `(vehicle, its length, how far over it has gone, 0 to 1)` lets it
 * down to the pit's floor if both its ends are over the pit; tips it over the edge, one end on the
 * floor, if its middle is; and else leaves it as it lies (its nose over the edge, or right across).
 * `pits`: a ground's (src/world.js). Called for a derailed vehicle only (`settle` in src/train.js).
 */
export function wreckInPit(pits) {
  const axis = new THREE.Vector3(), tip = new THREE.Vector3(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  return (v, length, over) => {
    axis.set(1, 0, 0).applyQuaternion(v.quaternion).setY(0).normalize();
    const h = length / 2;
    for (const p of pits) {
      const dx = v.position.x - p.x, dz = v.position.z - p.z, along = dx * axis.x + dz * axis.z, off2 = dx * dx + dz * dz - along * along, r2 = p.r * p.r;
      if (off2 >= r2) continue;
      const w = Math.sqrt(r2 - off2);
      let a = -along - w, b = -along + w, way = 1;                       // the pit is from a to b along the vehicle, its middle at 0
      if (a >= 0 || b <= 0 || (a <= -h ? false : b < h)) continue;       // its middle is on the ground, or it lies right across
      if (b < h) { [a, b] = [-b, -a]; way = -1; }                        // it is the other end that is in
      const flat = smooth(-h - a, 0, 2), deep = -PIT_FLOOR, slant = Math.min(0.9, deep / (h - Math.max(a, -h))) * smooth(-a, 0, 2);
      v.position.y -= over * (flat * deep + (1 - flat) * slant * Math.min(-a, h));
      tip.crossVectors(axis, up);
      v.quaternion.premultiply(turn.setFromAxisAngle(tip, -way * over * (1 - flat) * Math.asin(slant)));
      return;
    }
  };
}

/**
 * Draw it: { at (src/yard.js's `yardPlace`), def (`shedDef`), roads (`shedRoads`), table: { group }
 * (turned by the yard: x along the deck, y the world's), fixed (the group for all that stands still) }.
 */
export function drawWorks({ at, def, roads, table, fixed }) {
  const mats = materials(), g = new Gather(mats), deck = new Gather(mats);
  const home = new THREE.Vector3(at.x, TRACK_Y, -at.y), up = new THREE.Vector3(0, 1, 0);
  // Along a line out from the middle of the table at an angle: x outwards, y up, z to the right of it.
  const out = (angle, r = 0) => new THREE.Matrix4().makeRotationY(angle).setPosition(home.x + r * Math.cos(angle), home.y, home.z - r * Math.sin(angle));
  const point = (r, angle, y) => new THREE.Vector3(home.x + r * Math.cos(angle), home.y + y, home.z - r * Math.sin(angle));
  // A place beside the road on or off shed, `back` metres from the pit: x along the track to the table, z away from it on the fan's side.
  const beside = (end, back) => {
    let s = end.seg, e = 0, d = back;
    for (let on; d > s.len && (on = s.ends[e][0]); ) { d -= s.len; s = on.seg; e = 1 - on.end; }
    const p = pose(s, e ? d : s.len - d), th = p.th + (e ? Math.PI : 0);
    const right = Math.sin(th - at.out) > 0 ? 1 : -1;                 // is the fan to the right of the way to the table?
    const x = new THREE.Vector3(Math.cos(th), 0, -Math.sin(th)).multiplyScalar(right), z = new THREE.Vector3().crossVectors(x, up);
    return new THREE.Matrix4().makeBasis(x, up, z).setPosition(p.x, TRACK_Y, -p.y);
  };
  const roofed = roads.filter(r => r.roofed), bays = roofed.length, a0 = roofed[0].angle - FAN / 2;
  const S = shedSizes(def, roofed[0].len, bays), { r0, r1, rr } = S, half = HALF;
  const roofY = S.roofY;
  const quarter = new THREE.Matrix4().makeRotationY(Math.PI / 2);                // a wall's own plane set across a road, its depth outwards
  const chord = (r, i) => ({ m: out(a0 + (i + 0.5) * FAN, r * Math.cos(FAN / 2)).multiply(quarter), len: 2 * r * Math.sin(FAN / 2) });
  const damp = p => 0.72 + 0.28 * smooth(p.y - TRACK_Y, 0, 1.6);                // brick darkens towards the ground
  const sooty = p => damp(p) * (1 - 0.35 * smooth(p.y - TRACK_Y, SPRING + 0.5, FRONT));
  // The tracks round about, a point every metre: the shed's roads, and all that the roads on and off shed lead to within 90 m.
  const tracks = [];
  for (const r of roads) for (let d = R; d <= R + r.len; d++) tracks.push(point(d, r.angle, 0));
  {
    const seen = new Set([at.arrive.seg, at.depart.seg]);
    for (const s of seen) {                                          // (it grows as it is gone through)
      let near = false;
      for (let d = 0, n = Math.ceil(s.len); d <= n; d++) { const p = pose(s, s.len * d / n), q = new THREE.Vector3(p.x, TRACK_Y, -p.y); if (q.distanceTo(home) < 90) { near = true; tracks.push(q); } }
      if (near) for (const e of s.ends.flat()) seen.add(e.seg);
    }
  }
  /** Is a block of ground, from (x0, z0) to (x1, z1) in the place `m`, 2.35 m clear of every track (they are a metre between points)? */
  const clear = (m, x0, x1, z0, z1) => {
    const back = m.clone().invert(), q = new THREE.Vector3();
    return tracks.every(t => { q.copy(t).applyMatrix4(back); return Math.hypot(Math.max(x0 - q.x, 0, q.x - x1), Math.max(z0 - q.z, 0, q.z - z1)) >= 2.35; });
  };
  // What stands beside the roads on and off shed: at the first of these distances from the pit where it has room, or not at all.
  const room = (end, backs, ...box) => backs.map(b => beside(end, b)).find(m => clear(m, ...box)) || null;
  const stage = room(at.arrive, [19, 16, 13, 22, 25], -6.4, 9.6, 2.45, 7.7), tower = room(at.depart, [18, 15, 21, 24], -2.7, 2.7, 2.45, 8.1), column = room(at.depart, [8, 6, 10], -0.4, 2.65, 2.4, 2.9);

  pit(); turntable(); apron(); roundhouse(); inside(); openRoads(); if (stage) coalStage(); if (tower) waterTower(); if (column) waterColumn();
  g.into(fixed); deck.into(table.group);

  /** The pit: a brick well with a stone kerb the rails run over, a floor falling to a ring rail. (The land is cut away over it: `pits` in src/world.js.) */
  function pit() {
    const N = 96, turn = 2 * Math.PI / N;
    const dim = p => 0.42 + 0.58 * smooth(p.y - TRACK_Y, PIT_FLOOR, 0.1);
    for (let i = 0; i < N; i++) {
      const a = i * turn, b = a + turn, band = (list, mat, colour, shade) => { for (let k = 1; k < list.length; k++) g.face(mat, colour, [point(list[k - 1][0], a, list[k - 1][1]), point(list[k - 1][0], b, list[k - 1][1]), point(list[k][0], b, list[k][1]), point(list[k][0], a, list[k][1])], shade); };
      band([[PIT_R, PIT_FLOOR], [PIT_R, -0.9], [PIT_R, -0.2]], 'brick', C.brick, dim);
      band([[PIT_R, -0.2], [PIT_R, 0.24], [R + 1.05, 0.24], [R + 1.12, 0]], 'plain', i % 2 ? C.stone : 0xb8ad97, dim);
      // The floor, darker towards the wall and streaked, with the ring rail on its own stone course.
      band([[R - 2.1, PIT_FLOOR], [R - 0.7, PIT_FLOOR], [PIT_R, PIT_FLOOR]], 'plain', C.floor, p => 0.95 - 0.5 * smooth(Math.hypot(p.x - home.x, p.z - home.z), R - 2, R));
      band([[0.01, PIT_FLOOR + 0.1], [R * 0.45, PIT_FLOOR + 0.04], [R - 2.1, PIT_FLOOR]], 'plain', C.floor, p => 0.95 + 0.35 * noise(p.x * 0.5, p.z * 0.5));
      band([[R - 1.55, PIT_FLOOR], [R - 1.5, PIT_FLOOR + 0.16], [R - 0.95, PIT_FLOOR + 0.16], [R - 0.9, PIT_FLOOR]], 'plain', C.stoneOld);
      band([[R - 1.29, PIT_FLOOR + 0.16], [R - 1.27, PIT_FLOOR + 0.3], [R - 1.19, PIT_FLOOR + 0.3], [R - 1.17, PIT_FLOOR + 0.16]], 'iron', 0x8a8580);
    }
    g.add('plain', new THREE.CylinderGeometry(1.7, 2, 0.5, 20).translate(0, PIT_FLOOR + 0.3, 0), C.stoneOld, out(0));
    // Rungs up the wall, on the side away from the shed.
    const m = out(at.out + Math.PI * 0.86);
    for (let y = PIT_FLOOR + 0.3; y < 0.1; y += 0.3) g.box('iron', C.iron, m, 0.06, 0.05, 0.55, PIT_R - 0.14, y, 0);
    for (const z of [-0.3, 0.3]) g.box('iron', C.iron, m, 0.06, 2.9, 0.05, PIT_R - 0.14, -0.65, z);
  }

  /** The deck: two deep girders down in the pit on wheels that run on the ring rail, a boarded walk each side with a handrail, and the cabin. */
  function turntable() {
    const m = new THREE.Matrix4().makeTranslation(0, TRACK_Y, 0), L = R - 0.45, RAIL_OUT = 2.34;      // (the handrails, clear of a train by the 2.3 m of everything else)
    deck.box('iron', C.iron, m, 2 * R - 0.04, 0.16, 2.7, 0, 0.1, 0);
    for (const s of [-1, 1]) {
      deck.box('plain', C.timber, m, 2 * L, 0.1, 1.1, 0, 0.15, s * 1.9);
      const side = new THREE.Shape([[-L, 0.02], [-L, -0.5], [-L * 0.55, -1.45], [L * 0.55, -1.45], [L, -0.5], [L, 0.02]].map(p => new THREE.Vector2(...p)));
      deck.add('iron', slab(side, s * 1.35 - 0.06, 0.12), C.girder, m);
      deck.box('iron', C.girder, m, 2 * L, 0.1, 0.42, 0, 0.02, s * 1.35);
      deck.box('iron', C.girder, m, 2 * L * 0.55, 0.1, 0.42, 0, -1.45, s * 1.35);
      for (let k = -8; k <= 8; k++) {
        const x = k * L / 8.6, low = Math.abs(x) < L * 0.55 ? -1.45 : -0.5 - 0.95 * (L - Math.abs(x)) / (L * 0.45);
        deck.box('iron', C.girder, m, 0.08, -low, 0.24, x, low / 2, s * 1.47);
        deck.box('iron', C.iron, m, 0.1, 0.12, 1.1, x, 0.02, s * 1.9);
        if (s > 0 && x > R - 3.6) continue;                                       // (the cabin stands here)
        deck.rod('iron', C.cream, m, [x, 0.15, s * RAIL_OUT], [x, 1.2, s * RAIL_OUT], 0.03, 0.03, 6);
      }
      for (const y of [0.7, 1.2]) deck.rod('iron', C.cream, m, [-L * 8 / 8.6, y, s * RAIL_OUT], [s > 0 ? L * 6 / 8.6 : L * 8 / 8.6, y, s * RAIL_OUT], 0.028, 0.028, 6);
      for (const e of [-1, 1]) {
        deck.add('iron', new THREE.CylinderGeometry(0.34, 0.34, 0.14, 16).rotateZ(Math.PI / 2).translate(e * (R - 1.23), PIT_FLOOR + 0.64, s * 1.35), 0x54595c, m);   // (the wheel's axle lies along the deck)
        deck.box('iron', C.girder, m, 0.6, 0.95, 0.5, e * (R - 1.23), -0.68, s * 1.35);
      }
    }
    for (let k = -5; k <= 5; k++) deck.box('iron', C.girder, m, 0.12, 0.5, 2.6, k * L / 5.6, -0.3, 0);
    deck.add('iron', new THREE.CylinderGeometry(0.7, 1.1, 0.6, 16).translate(0, -1.35, 0), C.iron, m);
    // The cabin of whoever turns it, on brackets out from the deck: boards below, glass above, a slate roof, a lamp.
    const x = R - 2.4, z = 3.1;
    deck.box('iron', C.iron, m, 2.1, 0.12, 1.5, x, 0.14, z - 0.05);
    deck.box('plain', C.green, m, 1.7, 1.0, 1.25, x, 0.7, z);
    deck.box('glass', 0xffffff, m, 1.62, 0.95, 1.17, x, 1.67, z);
    for (const [px, pz] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 1], [0, -1]]) deck.box('plain', C.cream, m, 0.1, 1.0, 0.1, x + px * 0.8, 1.68, z + pz * 0.58);
    deck.box('plain', C.cream, m, 1.75, 0.12, 1.3, x, 2.18, z);
    for (const s of [-1, 1]) deck.box('slate', C.slateDark, m, 2.0, 0.07, 0.9, x, 2.43, z + s * 0.38, [s * 0.5, 0, 0]);
    lantern(deck, m, x - 1.15, 2.35, z);
    deck.rod('iron', C.iron, m, [x + 0.5, 2.3, z - 0.3], [x + 0.5, 3.1, z - 0.3], 0.06);
    deck.pool(m, x - 1.1, 0.24, 1.2, 3.4, 2.2);
  }

  /** Cinders over the yard: the fan of roads, round the pit, and by the coal stage and the tower; ragged, and gone into the grass at its edge. */
  function apron() {
    const spots = [];
    for (const e of [at.arrive, at.depart]) for (let d = 2; d < 26; d += 4) spots.push([new THREE.Vector3().setFromMatrixPosition(beside(e, d)), 4.6]);
    const heap = stage && new THREE.Vector3(0, 0, 5).applyMatrix4(stage);
    if (stage) spots.push([heap, 9.5]);
    if (tower) spots.push([new THREE.Vector3(0, 0, 5).applyMatrix4(tower), 6.5]);
    const fanEdge = (roads.length - 1) / 2 * FAN + 7 * Math.PI / 180;                         // how far round the cinders go, either side of the fan's axis
    const NA = 180, rs = [R + 0.6];
    while (rs.at(-1) < r1 + 10) rs.push(rs.at(-1) + 1.6);
    const pos = [], normal = [], uv = [], color = [], index = [], c = new THREE.Color(), p = new THREE.Vector3();
    for (let i = 0; i <= NA; i++) for (const r of rs) {
      const a = at.out + (i / NA * 2 - 1) * Math.PI, off = Math.abs(i / NA * 2 - 1) * Math.PI, edge = off - fanEdge;
      p.copy(point(r, a, 0.045));
      let d = Math.min(r - R - 6, Math.max(r - r1 - 4, edge < Math.PI / 2 ? r * Math.sin(edge) : r));
      for (const [q, size] of spots) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z) - size);
      const n = noise(p.x * 0.35, p.z * 0.35), wide = noise(p.x * 0.09 + 40, p.z * 0.09);
      const coal = heap ? 1 - smooth(Math.hypot(p.x - heap.x, p.z - heap.z), 5, 11) : 0, oil = off < fanEdge - 0.08 ? 1 - smooth(r, R + 3, r0 + 3) : 0;
      c.setHex(C.cinder).multiplyScalar((0.8 + 0.5 * n * wide + 0.25 * wide) * (1 - 0.5 * coal) * (1 - 0.18 * oil));
      pos.push(p.x, p.y, p.z); normal.push(0, 1, 0); uv.push(p.x / 5, p.z / 5);
      color.push(c.r, c.g, c.b, 1 - smooth(d + 3.2 * (n - 0.5), -1.8, 2.6));
    }
    const w = rs.length;
    for (let i = 0; i < NA; i++) for (let k = 0; k < w - 1; k++) {
      const q = i * w + k, quad = [q, q + 1, q + w, q + 1, q + w + 1, q + w];
      if ([q, q + 1, q + w, q + w + 1].some(v => color[v * 4 + 3] > 0.004)) index.push(...quad);
    }
    const geo = new THREE.BufferGeometry();
    for (const [k, list, size] of [['position', pos, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 4]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(list, size));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, mats.apron);
    mesh.name = 'shed apron'; mesh.receiveShadow = true; mesh.renderOrder = -1;
    fixed.add(mesh);
  }

  /** Walls, roof, lantern and vents over the roofed roads. */
  function roundhouse() {
    for (let i = 0; i < bays; i++) { doorway(i); backWall(i); roofBay(i); vent(i); lanternBay(i); }
    for (let i = 0; i <= bays; i++) pier(i);
    for (const i of [0, bays]) endWall(i);
  }
  /** The front of a bay: one arched doorway, open. */
  function doorway(i) {
    const f = chord(r0, i), w = f.len / 2, s = new THREE.Shape();
    s.moveTo(-w, -0.3).lineTo(-OPENING, -0.3).lineTo(-OPENING, SPRING).absarc(0, SPRING, OPENING, Math.PI, 0, true).lineTo(OPENING, -0.3).lineTo(w, -0.3).lineTo(w, FRONT).lineTo(-w, FRONT).lineTo(-w, -0.3);
    g.add('brick', slab(s, 0, 0.7), C.brick, f.m, sooty);
    g.add('plain', slab(ring(0, SPRING, OPENING, 0.36), -0.09, 0.3), C.stone, f.m, p => 1 - 0.3 * smooth(p.y - TRACK_Y, SPRING + 1, SPRING + 3));
    g.box('plain', C.stone, f.m, 0.5, 0.75, 0.42, 0, SPRING + OPENING + 0.28, -0.02);
    for (const x of [-1, 1]) g.box('plain', C.stone, f.m, 0.5, 0.28, 0.9, x * (OPENING + 0.2), SPRING - 0.14, 0.34);
    g.box('brick', C.brickDark, f.m, f.len, 0.22, 0.86, 0, FRONT - 0.45, 0.32);
    g.box('plain', C.stone, f.m, f.len + 0.1, 0.24, 1.0, 0, FRONT + 0.12, 0.34);
  }
  /** The back of a bay: tall round-headed windows (three, if there is room). */
  function backWall(i) {
    const b = chord(r1, i), v = b.len / 2, back = new THREE.Shape().moveTo(-v, -0.3).lineTo(v, -0.3).lineTo(v, EAVE - 0.13).lineTo(-v, EAVE - 0.13).lineTo(-v, -0.3);
    for (const x of S.backWindows) back.holes.push(roundHead(new THREE.Path(), x, 1.15, 1.5, 4.1));
    g.add('brick', slab(back, 0, 0.5), C.brick, b.m, damp);
    for (const x of S.backWindows) windowIn(g, b.m, 0.5, x, 1.15, 1.5, 4.1);
    g.box('brick', C.brickBlue, b.m, b.len, 0.75, 0.66, 0, 0.3, 0.25);
    g.box('brick', C.brickDark, b.m, b.len, 0.3, 0.7, 0, EAVE - 0.6, 0.3);
    g.box('iron', C.iron, b.m, b.len + 0.12, 0.2, 0.24, 0, EAVE - 0.12, 0.98);          // the gutter
  }
  /** A bay's roof, in small squares so that soot can lie on it; a rooflight over the engine on each side of the lantern, where the slope is long enough. */
  function roofBay(i) {
    const road = a0 + (i + 0.5) * FAN;
    const across = (r, t) => point(r, a0 + i * FAN, 0).lerp(point(r, a0 + (i + 1) * FAN, 0), t).setY(TRACK_Y + roofY(r));
    const soot = p => {
      const d = new THREE.Vector3().subVectors(p, home), x = d.x * Math.cos(road) - d.z * Math.sin(road), z = d.x * Math.sin(road) + d.z * Math.cos(road);
      const below = x < S.vent ? smooth(x, S.vent - 6, S.vent - 1) : 1 - smooth(x, S.vent + 0.8, S.vent + 3);
      return (0.86 + 0.28 * noise(p.x * 0.6, p.z * 0.6)) * (1 - 0.85 * below * (1 - smooth(Math.abs(z), 0.7, 2.4 + 0.5 * noise(p.x, p.z))));
    };
    const ts = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.55, 0.64, 0.73, 0.82, 0.91, 1];
    const slope = (from, to, rows, light, mind) => {
      const step = (to - from) / rows, [k0, k1] = light ? light.map(r => Math.round((r - from) / step)) : [0, 0], rowAt = k => from + k * step;
      for (let k = 0; k < rows; k++) for (let j = 0; j < ts.length - 1; j++) {
        if (k >= k0 && k < k1 && j >= 3 && j <= 7) continue;
        g.face('slate', C.slate, [across(rowAt(k), ts[j]), across(rowAt(k), ts[j + 1]), across(rowAt(k + 1), ts[j + 1]), across(rowAt(k + 1), ts[j])], mind);
      }
      if (!light) return;
      const [q0, q1, t0, t1] = [rowAt(k0), rowAt(k1), ts[3], ts[8]], bar = (a, b, thick) => g.rod('iron', C.slateDark, null, a.toArray(), b.toArray(), thick, thick, 4);
      g.face('glass', 0xffffff, [across(q0, t0), across(q0, t1), across(q1, t1), across(q1, t0)]);
      for (let j = 0; j <= 5; j++) bar(across(q0, t0 + (t1 - t0) * j / 5), across(q1, t0 + (t1 - t0) * j / 5), j % 5 ? 0.04 : 0.09);
      for (const q of [q0, (q0 + q1) / 2, q1]) bar(across(q, t0), across(q, t1), 0.07);
    };
    slope(r0 + 0.5, rr - half, 14, S.frontLight, soot);
    slope(rr + half, r1 + 0.9, 16, S.backLight, p => 0.86 + 0.28 * noise(p.x * 0.6, p.z * 0.6));
  }
  /** The vent over the chimney of an engine that stands nose out: a louvred box with its own small roof. */
  function vent(i) {
    const lane = out(a0 + (i + 0.5) * FAN), at = S.vent;
    const vy = roofY(at);
    for (const z of [-0.68, 0.68]) {
      g.box('plain', C.tar, lane, 2.7, 1.0, 0.1, at, vy + 0.05, z);
      for (const y of [0.72, 0.95, 1.18]) g.box('plain', C.timber, lane, 2.6, 0.05, 0.26, at, vy + y, z, [z * 0.9, 0, 0]);
      g.box('slate', C.slateDark, lane, 3.1, 0.08, 1.15, at, vy + 1.62, z * 0.72, [z * 0.75, 0, 0]);
    }
    for (const x of [-1.32, 1.32]) { g.box('plain', C.tar, lane, 0.1, 1.9, 1.4, at + x, vy + 0.45, 0); }
  }
  /** A bay of the lantern along the ridge: glass both sides, a slate roof. */
  function lanternBay(i) {
    const q = [rr - half, rr + half].map(r => chord(r, i));
    q.forEach((c, k) => {
      g.box('plain', C.cream, c.m, c.len, 0.24, 0.16, 0, RIDGE + 0.08, 0);
      g.box('plain', C.cream, c.m, c.len, 0.16, 0.16, 0, RIDGE + 1.1, 0);
      g.add('glass', new THREE.PlaneGeometry(c.len, 0.85).translate(0, RIDGE + 0.6, 0), 0xffffff, c.m);
      for (let j = 0; j <= 8; j++) g.box('plain', C.cream, c.m, j % 4 ? 0.06 : 0.18, 0.95, 0.1, (j / 8 - 0.5) * c.len, RIDGE + 0.6, 0);
      const edge = (t, r, y) => point(r, a0 + (i + t) * FAN, y), over = k ? rr + half + 0.35 : rr - half - 0.35;
      g.face('slate', C.slate, [edge(0, over, RIDGE + 1.08), edge(1, over, RIDGE + 1.08), edge(1, rr, RIDGE + 1.85), edge(0, rr, RIDGE + 1.85)], p => 0.8 + 0.3 * noise(p.x, p.z));
    });
    const top = chord(rr, i);
    g.box('iron', C.slateDark, top.m, top.len + 0.05, 0.14, 0.24, 0, RIDGE + 1.88, 0);
  }
  /** A pier between two doorways, with a lamp on a bracket; a pilaster and a downpipe at the back. */
  function pier(i) {
    const m = out(a0 + i * FAN);
    g.box('brick', C.brick, m, 0.9, FRONT, 0.84, r0 + 0.1, FRONT / 2 - 0.1, 0);
    g.box('plain', C.stoneOld, m, 1.1, 0.9, 0.9, r0 + 0.1, 0.35, 0);
    g.box('plain', C.stone, m, 1.1, 0.24, 0.96, r0 + 0.1, FRONT + 0.14, 0);
    g.box('plain', C.stone, m, 0.7, 0.4, 0.6, r0 + 0.1, FRONT + 0.42, 0);
    g.rod('iron', C.green, m, [r0 - 0.3, 5.3, 0], [r0 - 1.1, 5.6, 0], 0.035);
    lantern(g, m, r0 - 1.1, 5.6, 0);
    g.pool(m, r0 - 0.38, 4.4, 0, 3.4, 5.5, true);
    g.pool(m, r0 - 2, 0.25, 0, 7, 7);
    g.box('brick', C.brickDark, m, 0.9, EAVE - 0.4, 0.9, r1 + 0.3, EAVE / 2 - 0.3, 0);
    g.box('plain', C.stone, m, 1.0, 0.2, 1.0, r1 + 0.3, EAVE - 0.4, 0);
    g.rod('iron', C.iron, m, [r1 + 0.86, 0, 0], [r1 + 0.86, EAVE - 0.1, 0], 0.07);
  }
  /** An end wall, up to the roof and a little over it, with windows on to the open roads and a stone coping. */
  function endWall(i) {
    const wall = out(a0 + i * FAN, r0).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.25));
    const L = r1 - r0, x1 = rr - half - r0, x2 = rr + half - r0, line = [[0, LOW + 0.45], [x1, RIDGE + 0.4], [x1, RIDGE + 1.3], [rr - r0, RIDGE + 2.1], [x2, RIDGE + 1.3], [x2, RIDGE + 0.4], [L + 0.5, EAVE + 0.35]];
    const s = new THREE.Shape([[0, -0.3], ...line, [L + 0.5, -0.3]].map(p => new THREE.Vector2(...p)));
    for (const x of S.endWindows) s.holes.push(roundHead(new THREE.Path(), x, 1.1, 1.6, 4.3));
    g.add('brick', slab(s, 0, 0.5), C.brick, wall, damp);
    for (const x of S.endWindows) windowIn(g, wall, 0.5, x, 1.1, 1.6, 4.3);
    g.box('brick', C.brickBlue, wall, L, 0.75, 0.62, L / 2, 0.3, 0.25);
    for (const x of S.endWindows.slice(1).map(x => x - END_PITCH / 2)) g.box('brick', C.brickDark, wall, 0.7, 5.8, 0.8, x, 2.7, 0.25);
    for (let k = 1; k < line.length; k++) {
      const [xa, ya] = line[k - 1], [xb, yb] = line[k];
      g.box('plain', C.stone, wall, Math.hypot(xb - xa, yb - ya) + 0.16, 0.2, 0.74, (xa + xb) / 2, (ya + yb) / 2, 0.25, [0, 0, Math.atan2(yb - ya, xb - xa)]);
    }
  }

  /** The floor, the pits between the rails, columns and beams, lamps, a stove or two and benches under the windows. */
  function inside() {
    for (let i = 0; i < bays; i++) {
      const road = a0 + (i + 0.5) * FAN, m = out(road), pitFrom = r0 + 1.6, pitTo = r1 - 7;
      const onFloor = (r, z) => new THREE.Vector3(r, FLOOR, z).applyMatrix4(m);
      const stains = p => 0.6 + 0.5 * noise(p.x * 0.45, p.z * 0.45);
      const rows = 12, z = 0.6, rAt = k => r0 * Math.cos(FAN / 2) + (r1 - r0) * Math.cos(FAN / 2) * k / rows;
      for (let k = 0; k < rows; k++) {
        // (each side of the pit; the floor is one with the rails, which stand 8 cm out of it)
        const [a, b] = [rAt(k), rAt(k + 1)], ea = a * Math.tan(FAN / 2), eb = b * Math.tan(FAN / 2);
        for (const s of [-1, 1]) g.face('plain', C.floor, [onFloor(a, s * z), onFloor(b, s * z), onFloor(b, s * eb), onFloor(a, s * ea)], stains);
      }
      for (const [a, b] of [[rAt(0), pitFrom], [pitTo, rAt(rows)]]) g.face('plain', C.floor, [onFloor(a, -z), onFloor(b, -z), onFloor(b, z), onFloor(a, z)], stains);
      railPit(g, m, pitFrom, pitTo);
      g.box('plain', C.timber, m, 0.35, 0.5, 2.3, r1 - 2.7, 0.55, 0);                    // the stop block at the end of the road
      // A bench with a vice and a rack under a back window, clear of the road's end.
      if (S.bench) {
        g.box('plain', C.timber, m, 0.8, 0.12, 3.6, r1 - 1.3, 1.1, 4.3);
        for (const q of [-1.5, 1.5]) g.box('plain', C.tar, m, 0.6, 0.85, 0.16, r1 - 1.3, 0.65, 4.3 + q);
        g.box('iron', C.iron, m, 0.3, 0.3, 0.3, r1 - 1.5, 1.3, 3.4);
      }
      g.pool(m, r1 - 1.0, 3.4, 0, 13, 8, true);
      g.pool(m, r0 + 5, 0.32, 0, 11, 6);
    }
    for (let i = 0; i <= bays; i++) {
      const m = out(a0 + i * FAN), inner = i > 0 && i < bays, k = i === 0 ? -1 : 1;    // (at an end wall the lamps hang a little inside it)
      if (inner) {
        for (const [r, h] of S.columns.map(r => [r, Math.abs(r - rr) <= half ? RIDGE : roofY(r) - 0.3406])) {
          g.rod('iron', C.green, m, [r, FLOOR, 0], [r, h - 0.2, 0], 0.15, 0.11, 10);
          g.rod('iron', C.green, m, [r, FLOOR, 0], [r, FLOOR + 0.5, 0], 0.26, 0.2, 10);
          for (const s of [-1, 1]) g.rod('iron', C.green, m, [r, h - 1.6, 0], [r, h - 0.4, s * 1.1], 0.05);
        }
        g.box('iron', C.green, m, r1 - r0, 0.24, 0.12, (r0 + r1) / 2, EAVE - 0.05, 0);         // tie and rafters
        const rafter = (xa, ya, xb, yb) => g.box('iron', C.green, m, Math.hypot(xb - xa, yb - ya), 0.2, 0.12, (xa + xb) / 2, (ya + yb) / 2 - 0.16, 0, [0, 0, Math.atan2(yb - ya, xb - xa)]);
        rafter(r0 + 0.5, LOW, rr - half, RIDGE); rafter(rr + half, RIDGE, r1, EAVE);
      }
      for (const r of S.lamps) {
        const z = inner ? 0 : k * 2.6, y = EAVE - 0.5;
        g.rod('iron', C.iron, m, [r, y, z], [r, y + 0.5, z], 0.02, 0.02, 4);
        lantern(g, m, r, y, z);
        g.pool(m, r, 0.33, z, inner ? 9 : 5, inner ? 9 : 5);
      }
    }
    // Stoves (their coals light the engines round them at night: src/sky.js puts a lamp at the fires nearest the camera).
    for (const i of S.stoves) {
      const m = out(a0 + i * FAN, S.stoveAt), top = roofY(S.stoveAt) + 0.9396;
      g.rod('iron', C.iron, m, [0, FLOOR, 0], [0, 1.5, 0], 0.42, 0.36, 12);
      g.rod('iron', C.iron, m, [0, 1.5, 0], [0, top, 0], 0.09);
      g.rod('iron', C.iron, m, [0, top, 0], [0, top + 0.2, 0], 0.24, 0.05);
      coals(m, -0.42, 0.75, 0, 0.16);
    }
  }
  /** A handful of live coals: a mesh of its own, so that the light stands where they are. */
  function coals(m, x, y, z, r) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.6, 1.3), mats.ember);
    mesh.position.set(x, y, z).applyMatrix4(m); mesh.quaternion.setFromRotationMatrix(m);
    mesh.name = 'shed coals';
    fixed.add(mesh);
  }

  /** The roads with no roof: a buffer stop at the end of each, lamps between them, an ash pit on one. */
  function openRoads() {
    roads.forEach((road, i) => {
      if (road.roofed) return;
      const m = out(road.angle), end = R + road.len;
      g.box('plain', C.red, m, 0.32, 0.5, 2.7, end - 0.35, RAIL_TOP + 0.75, 0);
      for (const z of [-0.85, 0.85]) {
        g.box('plain', C.tar, m, 0.3, 1.5, 0.3, end - 0.1, 0.75, z);
        g.box('plain', C.tar, m, 2.0, 0.24, 0.24, end + 0.65, 0.72, z, [0, 0, -0.62]);
        g.rod('iron', C.iron, m, [end - 0.5, RAIL_TOP + 0.75, z], [end - 0.85, RAIL_TOP + 0.75, z], 0.09);
        g.rod('iron', C.iron, m, [end - 0.85, RAIL_TOP + 0.75, z], [end - 0.92, RAIL_TOP + 0.75, z], 0.22, 0.22, 12);
      }
      g.add('plain', heap(3.4, 4.2, 0.95, 5), C.cinder, out(road.angle, end + 2.6));            // cinders banked behind it
    });
    if (def.open > 0) {
      ashPit(roads[def.open - 1].angle);
      for (const s of [-1, 1]) {
        const edge = at.out + s * ((bays / 2 + 1) * FAN);                                         // beyond the open road next to the shed: half way to the next, if there is one
        for (const r of [R + 12.5, R + Math.min(31, roads[0].len - 4)]) post(out(edge, r), 1.1, 15);
      }
    }
    for (const s of [-1, 1]) post(out(at.out + Math.PI - s * 0.72, R + 5.2), 0.9, 9.5);            // and two by the pit on the line's side
  }
  /** A lamp standard, unless it would be in the way of a track. */
  function post(m, reach, poolM) {
    if (!clear(m, -reach - 0.4, reach + 0.4, -0.4, 0.4)) return;
    lampPost(g, m, 6.2, reach, poolM);
  }
  /** The ash pit: on an open road, near the turntable, with the ashes raked out beside it. */
  function ashPit(angle) {
    const m = out(angle), from = R + 1.6;
    railPit(g, m, from, R + 9.2);
    g.add('plain', heap(4.5, 0.8, 0.1, 9), C.ash, m.clone().multiply(new THREE.Matrix4().makeTranslation(from + 3, 0.23, 0)));
    coals(m, from + 2.2, 0.21, 0.1, 0.3);
    g.add('plain', heap(3.4, 2.6, 0.9, 3), C.ash, out(angle - FAN / 2, R + 17));
  }
  /** A heap `w` by `d` and `h` high, lumpy, its middle at the origin. */
  function heap(w, d, h, seed, rough = 0.08) {
    const geo = new THREE.PlaneGeometry(w, d, Math.max(6, Math.round(w * 3.5)), Math.max(5, Math.round(d * 3.5))).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), k = Math.max(0, 1 - (2 * x / w) ** 2) * Math.max(0, 1 - (2 * z / d) ** 2);
      p.setY(i, k > 0 ? h * Math.sqrt(k) * (0.75 + 0.3 * noise(x * 1.1 + seed, z * 1.1) + rough * hash(i, seed)) : -0.05);
      if (k > 0) { p.setX(i, x + 0.12 * (hash(i, seed + 1) - 0.5)); p.setZ(i, z + 0.12 * (hash(i, seed + 2) - 0.5)); }
    }
    return geo;
  }

  /** The coal stage: a brick bank with a boarded deck beside the way in, coal in a timber pen, tubs, a jib to swing them out, half of it under a roof. */
  function coalStage() {
    const m = stage, H = 2.5, zf = 2.55, zb = 7.4, zc = (zf + zb) / 2, X = 6.2;
    g.box('brick', C.brick, m, 2 * X, H, zb - zf, 0, H / 2, zc);
    g.box('brick', C.brickBlue, m, 2 * X + 0.16, 0.6, zb - zf + 0.16, 0, 0.3, zc + 0.02);
    for (let x = -X + 0.3; x <= X; x += (2 * X - 0.6) / 4) for (const z of [zf + 0.05, zb - 0.05]) g.box('brick', C.brickDark, m, 0.6, H, 0.3, x, H / 2, z);
    g.box('plain', C.stone, m, 2 * X + 0.3, 0.18, zb - zf + 0.2, 0, H + 0.02, zc + 0.05);
    for (let k = 0; k < 16; k++) g.box('plain', k % 3 ? C.timber : 0x7b5f45, m, 2 * X / 16 - 0.04, 0.08, zb - zf - 0.1, -X + (k + 0.5) * 2 * X / 16, H + 0.15, zc);
    // The pen and what is in it.
    const D = H + 0.19;
    for (let k = 0; k < 3; k++) { g.box('plain', C.timber, m, 7.6, 0.3, 0.1, 2.1, D + 0.2 + k * 0.34, zb - 0.2); for (const x of [-1.7, 5.9]) g.box('plain', C.timber, m, 0.1, 0.3, 2.7, x, D + 0.2 + k * 0.34, zb - 1.55); }
    for (const x of [-1.7, 0.2, 2.1, 4, 5.9]) g.box('plain', C.tar, m, 0.16, 1.3, 0.16, x, D + 0.6, zb - 0.1);
    g.add('plain', heap(8.4, 3.6, 1.5, 11, 0.3), C.coal, m.clone().multiply(new THREE.Matrix4().makeTranslation(2.1, D - 0.02, zb - 1.65)));
    // Tubs at the edge.
    for (const x of [-0.4, 1.4, 4.6]) {
      g.add('iron', new THREE.CylinderGeometry(0.72, 0.52, 0.75, 4, 1).rotateY(Math.PI / 4).translate(x, D + 0.55, zf + 0.85), 0x5a4a40, m);
      g.add('plain', heap(1.0, 1.0, 0.3, 20 + x), C.coal, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, D + 0.9, zf + 0.85)));
      for (const s of [-0.35, 0.35]) g.add('iron', new THREE.CylinderGeometry(0.16, 0.16, 0.9, 10).rotateX(Math.PI / 2).translate(x + s, D + 0.14, zf + 0.85), C.iron, m);
    }
    // The jib, swung along the stage out of the way of trains.
    g.rod('iron', C.green, m, [3, D, zf + 0.6], [3, D + 3.1, zf + 0.6], 0.13, 0.1);
    g.rod('iron', C.green, m, [3, D + 0.9, zf + 0.6], [5.4, D + 2.9, zf + 0.75], 0.07);
    g.rod('iron', C.green, m, [3, D + 3.0, zf + 0.6], [5.4, D + 2.9, zf + 0.75], 0.03);
    g.rod('iron', C.iron, m, [5.4, D + 2.9, zf + 0.75], [5.4, D + 1.5, zf + 0.75], 0.02, 0.02, 4);
    // The shelter over the near half.
    for (const x of [-5.8, -2.3]) for (const z of [zf + 0.25, zb - 0.3]) g.box('plain', C.timber, m, 0.2, 2.7, 0.2, x, D + 1.35, z);
    for (const z of [zf + 0.25, zb - 0.3]) g.box('plain', C.timber, m, 4.1, 0.2, 0.2, -4.05, D + 2.7, z);
    for (const s of [-1, 1]) g.box('slate', C.slate, m, 4.7, 0.1, 2.85, -4.05, D + 3.25, zc + s * 1.24, [s * 0.42, 0, 0]);
    for (const x of [-6.0, -2.1]) g.add('plain', slab(new THREE.Shape([[-2.4, 0], [2.4, 0], [0, 1.05]].map(p => new THREE.Vector2(...p))), 0, 0.08).rotateY(Math.PI / 2).translate(x, D + 2.7, zc), C.timber, m);
    for (let k = 0; k < 6; k++) g.box('plain', C.timber, m, 0.08, 0.32, zb - zf - 0.6, -5.85, D + 0.25 + k * 0.33, zc);
    lantern(g, m, -2.1, D + 2.55, zf + 0.5);
    g.pool(m, -2.2, D + 0.04, zc - 0.4, 6.5, 4.6); g.pool(m, -2.2, 0.24, zf - 1.4, 9, 6);
    // Steps up at the end, along the back.
    for (let k = 0; k < 9; k++) g.box('plain', C.timber, m, 0.34, 0.07, 1.1, X + 0.2 + (8 - k) * 0.33, 0.28 + k * 0.29, zb - 0.9);
    for (const z of [zb - 1.47, zb - 0.33]) { g.rod('plain', C.tar, m, [X + 3.1, 0.1, z], [X, D - 0.1, z], 0.08, 0.08, 4); g.rod('iron', C.iron, m, [X + 3.0, 1.1, z], [X, D + 0.95, z], 0.03, 0.03, 5); }
  }

  /** The water tower beside the way out, an iron tank on a brick house. */
  function waterTower() {
    const m = tower, H = 5.6, zc = 5.05, w = 2.1;
    const walls = [0, 1, 2, 3].map(k => new THREE.Matrix4().makeTranslation(0, 0, zc).premultiply(m).multiply(new THREE.Matrix4().makeRotationY(k * Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, 0, w - 0.35)));
    for (const wall of walls) {
      const s = new THREE.Shape().moveTo(-w, -0.3).lineTo(w, -0.3).lineTo(w, H).lineTo(-w, H).lineTo(-w, -0.3);
      s.holes.push(roundHead(new THREE.Path(), 0, 0.75, 1.5, 3.4));
      g.add('brick', slab(s, 0, 0.35), C.brick, wall, p => 0.72 + 0.28 * smooth(p.y - TRACK_Y, 0, 1.6));
      windowIn(g, wall, 0.35, 0, 0.75, 1.5, 3.4);
      g.box('brick', C.brickBlue, wall, 2 * w + 0.16, 0.7, 0.4, 0, 0.3, 0.23);
      for (const x of [-w + 0.2, w - 0.2]) g.box('brick', C.brickDark, wall, 0.5, H, 0.2, x, H / 2, 0.36);
      g.box('plain', C.stone, wall, 2 * w + 0.3, 0.26, 0.5, 0, H - 0.05, 0.25);
      // The tank's side: cast plates with flanges.
      const T = 2.55, top = H + 2.45;
      g.box('iron', 0x47564f, wall, 2 * T, 2.3, 0.06, 0, H + 1.3, T - w + 0.32);
      for (let k = 0; k <= 4; k++) g.box('iron', 0x3b4843, wall, 0.09, 2.3, 0.14, -T + 0.05 + k * (2 * T - 0.1) / 4, H + 1.3, T - w + 0.35);
      for (const y of [H + 0.2, H + 1.3, top]) g.box('iron', 0x3b4843, wall, 2 * T, 0.11, 0.16, 0, y, T - w + 0.35);
    }
    g.box('iron', C.iron, m, 5.1, 0.14, 5.1, 0, H + 0.16, zc);
    g.box('iron', C.water, m, 5.0, 0.04, 5.0, 0, H + 2.15, zc);
    for (const x of [-0.25, 0.25]) g.rod('iron', C.iron, m, [x, 0, zc + 2.85], [x, H + 2.9, zc + 2.85], 0.03, 0.03, 5);
    for (let y = 0.4; y < H + 2.6; y += 0.4) g.rod('iron', C.iron, m, [-0.25, y, zc + 2.85], [0.25, y, zc + 2.85], 0.02, 0.02, 4);
    lantern(g, m, 0, 5.0, zc - w - 0.5);
    g.rod('iron', C.green, m, [0, 5.05, zc - w - 0.5], [0, 5.05, zc - w], 0.03);
    g.pool(m, 0, 0.24, 2, 9, 7);
  }
  /** The water column by the rails: its arm lies along the track until it is wanted. */
  function waterColumn() {
    const c = column, z = 2.75;
    g.rod('plain', C.stone, c, [0, 0, z], [0, 0.3, z], 0.4, 0.4, 12);
    g.rod('iron', C.green, c, [0, 0.3, z], [0, 1.0, z], 0.24, 0.17, 12);
    g.rod('iron', C.green, c, [0, 1.0, z], [0, 4.3, z], 0.14, 0.12, 12);
    g.add('iron', new THREE.SphereGeometry(0.2, 10, 8).translate(0, 4.3, z), C.green, c);
    g.rod('iron', C.green, c, [0, 4.15, z], [2.5, 4.15, z], 0.1, 0.09, 10);
    g.rod('iron', C.iron, c, [0, 5.0, z], [2.4, 4.2, z], 0.02, 0.02, 4); g.rod('iron', C.iron, c, [0, 4.3, z], [0, 5.0, z], 0.04, 0.03, 6);
    g.rod('plain', 0x4a3527, c, [2.5, 4.2, z], [2.5, 2.3, z], 0.13, 0.1, 10);
    g.rod('iron', C.red, c, [-0.28, 1.5, z], [0.28, 1.5, z], 0.03); g.rod('iron', C.red, c, [0, 1.22, z], [0, 1.78, z], 0.03);
  }
}
