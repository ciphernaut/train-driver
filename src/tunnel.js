// Tunnels. Where one of a scene's hills (terrain.hills) stands more than COVER over the track,
// the ground (world.js, makeGround) still digs the line's cutting straight through it, and this
// file roofs the cutting over: a lid that carries the hillside across, a brick lining inside,
// and a portal wall at each mouth. Nothing here is in a layout: it all follows from the hills.
// Tracks side by side (the main and outer lines) share one bore.
import * as THREE from 'three';
import { segFrame, sweep, bareGround, TRACK_Y, CUT_FLOOR, CUT_SLOPE, COVER } from './world.js';

const HALF = 3.2;          // half the width of a single bore at rail level, m
const SPRING = 4.6;        // the walls stand this high before the arch springs
const CROWN = 6.5;         // the crown of the arch above the track datum
const ABREAST = 6;         // another track nearer than this shares the bore
const LOOKS = { real: { brick: 0x7d4a3d, stone: 0xb9b2a3, soot: 0x2b2624 }, brick: { brick: 0xa3a8ad, stone: 0xe6e6e6, soot: 0x4a4e52 } };

export function buildTunnels(track, ground, style = 'real') {
  const group = new THREE.Group();
  if (!ground.hills?.length || !ground.tunnels.length) return group;
  const look = LOOKS[style] || LOOKS.real, f = {}, g = {};
  const inside = (seg, d) => { const p = segFrame(seg, d, 1, f).pos; return ground.at(p.x, p.z, g).tunnel; };

  // Every stretch of track in a tunnel: { seg, d0, d1 }, its ends found to a hand's breadth.
  const stretches = [], points = [];
  for (const seg of track.segments) {
    const n = Math.max(1, Math.ceil(seg.len)), edge = (a, b) => { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (inside(seg, m) === inside(seg, a)) a = m; else b = m; } return (a + b) / 2; };
    let from = null;
    for (let i = 0; i <= n; i++) {
      const d = (i / n) * seg.len, on = inside(seg, d);
      if (on && from === null) from = i === 0 ? 0 : edge((i - 1) / n * seg.len, d);
      if ((!on || i === n) && from !== null) { stretches.push({ seg, d0: from, d1: on ? seg.len : edge((i - 1) / n * seg.len, d) }); from = null; }
    }
  }
  for (const st of stretches) for (let d = st.d0; d <= st.d1; d += 1) { const p = segFrame(st.seg, d, 1, f).pos; points.push({ x: p.x, z: p.z, seg: st.seg }); }
  if (!stretches.length) return group;
  // Is there another track in the tunnel beside this place, on the side `s` (+1 right, -1 left)?
  const beside = (seg, d, s) => {
    const fr = segFrame(seg, d, 1, f);
    for (const p of points) {
      if (p.seg === seg) continue;
      const dx = p.x - fr.pos.x, dz = p.z - fr.pos.z, across = (dx * fr.side.x + dz * fr.side.z) * s, along = dx * fr.tan.x + dz * fr.tan.z;
      if (across > 2 && across < ABREAST && Math.abs(along) < 1.5) return across;
    }
    return 0;
  };

  const brick = new THREE.MeshStandardMaterial({ color: look.brick, roughness: 0.95, side: THREE.DoubleSide });
  const stone = new THREE.MeshStandardMaterial({ color: look.stone, roughness: 0.9 });
  const soot = new THREE.MeshStandardMaterial({ color: look.soot, roughness: 1, side: THREE.DoubleSide });

  // The lining: a wall and half an arch on each open side; towards a neighbour the roof runs
  // level from the crown to half way across, where the neighbour's meets it.
  const half = (s, shared) => (shared ? [[s * shared / 2, CROWN]] : [[s * HALF * 0.72, SPRING + 1.3], [s * HALF, SPRING], [s * HALF, 0]]);
  const linings = [];
  for (const st of stretches) {
    const mid = (st.d0 + st.d1) / 2, left = beside(st.seg, mid, -1), right = beside(st.seg, mid, 1);
    st.left = left; st.right = right;
    linings.push(sweep([st], [...half(-1, left).reverse(), [0, CROWN], ...half(1, right)], 2));
    linings.push(sweep([st], [[left ? -left / 2 : -HALF, 0.1], [right ? right / 2 : HALF, 0.1]], 2));   // cinders between the walls, not grass
  }
  for (const geo of linings) { const m = new THREE.Mesh(geo, soot); m.receiveShadow = true; group.add(m); }

  // A portal at every end of a stretch where the line comes out into the open: piers out into
  // the sides of the cutting and a wall over the mouth, up to the lip of the hill, with a coping.
  const TOP = COVER + 1.5, OUT = CUT_FLOOR + CUT_SLOPE * TOP + 1.5, m4 = new THREE.Matrix4();
  const slab = (fr, mat, x0, x1, y0, y1, z0, z1) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(m4);
    b.quaternion.setFromRotationMatrix(m4);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
  };
  // The corner between the arch and the square of the mouth, filled in.
  const haunch = (s, z0, z1) => {
    const q = [[s * HALF, CROWN], [0, CROWN], [s * HALF * 0.72, SPRING + 1.3], [s * HALF, SPRING]], v = [];
    const tri = (a, b, c) => { for (const [p, z] of [a, b, c]) v.push(...new THREE.Vector3(p[0], p[1], z).applyMatrix4(m4)); };
    for (const z of [z0, z1]) { tri([q[0], z], [q[1], z], [q[2], z]); tri([q[0], z], [q[2], z], [q[3], z]); }
    for (const [a, b] of [[q[1], q[2]], [q[2], q[3]]]) { tri([a, z0], [b, z0], [a, z1]); tri([a, z1], [b, z0], [b, z1]); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, brick); m.castShadow = m.receiveShadow = true; group.add(m);
  };
  const mouths = [];
  for (const st of stretches) for (const [d, way] of [[st.d0, -1], [st.d1, 1]]) {
    const fr = segFrame(st.seg, d, 1, {}), beyond = fr.pos.clone().addScaledVector(fr.tan, way * 2.5);
    if (ground.at(beyond.x, beyond.z, g).tunnel) continue;              // the tunnel goes on in the next piece of track
    mouths.push({ st, way, fr });
  }
  for (const { st, way, fr } of mouths) {
    // Tracks abreast come out through one wall: the one whose mouth is further in is brought out to the other's.
    let back = 1.2;
    for (const o of mouths) {
      const dx = o.fr.pos.x - fr.pos.x, dz = o.fr.pos.z - fr.pos.z, out = (dx * fr.tan.x + dz * fr.tan.z) * way, across = Math.abs(dx * fr.side.x + dz * fr.side.z);
      if (o.st !== st && across > 2 && across < ABREAST && out > 0 && out < 8) { fr.pos.addScaledVector(fr.tan, way * out); back += out; }
    }
    // x across (to the left, looking out), y up, z out of the mouth
    m4.makeBasis(fr.side.clone().multiplyScalar(-way), THREE.Object3D.DEFAULT_UP, fr.tan.clone().multiplyScalar(way)).setPosition(fr.pos);
    const l = way > 0 ? st.right : st.left, r = way > 0 ? st.left : st.right;      // the neighbours on the -x and +x sides
    const xl = l ? -l / 2 : -HALF, xr = r ? r / 2 : HALF;
    if (!l) slab(fr, brick, -OUT, -HALF, -0.3, TOP, -back, 0.8);
    if (!r) slab(fr, brick, HALF, OUT, -0.3, TOP, -back, 0.8);
    slab(fr, brick, xl, xr, CROWN, TOP, -back, 0.8);
    slab(fr, stone, l ? xl : -OUT - 0.2, r ? xr : OUT + 0.2, TOP, TOP + 0.35, -back - 0.2, 1.0);            // coping
    slab(fr, stone, xl - (l ? 0 : 0.5), xr + (r ? 0 : 0.5), CROWN, CROWN + 0.5, 0.8, 1.0);          // a band over the mouth
    if (!l) haunch(-1, -back, 0.8);
    if (!r) haunch(1, -back, 0.8);
    for (const [x, open] of [[xl, !l], [xr, !r]]) if (open) slab(fr, stone, x - (x < 0 ? 0.5 : 0), x + (x < 0 ? 0 : 0.5), -0.3, CROWN, 0.8, 1.0);   // and down its sides
  }

  // The lid: the hillside carried across the cutting, as a fine grid of the hill's own surface.
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const reach = CUT_FLOOR + CUT_SLOPE * Math.max(...ground.hills.map(h => h.heightM)) + 6, STEP = 2.5;
  x0 -= reach; z0 -= reach;
  const nx = Math.ceil((x1 + reach - x0) / STEP), nz = Math.ceil((z1 + reach - z0) / STEP);
  const info = new Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const a = ground.at(x0 + i * STEP, z0 + j * STEP, {});
    info[j * (nx + 1) + i] = { lid: a.lid, y: a.top + 0.12 };
  }
  const cv = {}, bare = new THREE.Color();
  const pos = [], col = [], c = new THREE.Color(), grass = ground.grass || { h: 0.27, s: 0.42, l: 0.33 };
  const vert = (i, j) => {
    const x = x0 + i * STEP, z = z0 + j * STEP, y = info[j * (nx + 1) + i].y;
    pos.push(x, y, z);
    // The colour the terrain gives plain grass here (world.js, buildTerrain), so the join does not show.
    const shade = 0.07 * Math.sin((y - 0.12) * 0.11) + 0.05 * Math.sin(x * 0.05) * Math.cos(z * 0.06);
    c.setHSL(grass.h + 0.03 * Math.sin(x * 0.02 + z * 0.013), grass.s, grass.l + 0.04);
    if (ground.countries.length && ground.cover(x, z, cv).dry < 1.14 && cv.land.ground) c.lerp(bareGround(cv.land, x, z, 0.5, bare), 1 - THREE.MathUtils.smoothstep(cv.dry, 0.94, 1.14));   // in another country, its ground
    c.multiplyScalar(0.86 + shade * 1.6);
    col.push(c.r, c.g, c.b);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    if (!(info[k].lid && info[k + 1].lid && info[k + nx + 1].lid && info[k + nx + 2].lid)) continue;
    vert(i, j); vert(i, j + 1); vert(i + 1, j); vert(i + 1, j); vert(i, j + 1); vert(i + 1, j + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const lid = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  lid.castShadow = lid.receiveShadow = true;
  group.add(lid);
  group.userData = { stretches: stretches.length, metres: Math.round(stretches.reduce((n, st) => n + st.d1 - st.d0, 0)) };
  return group;
}
