// Tunnels. Where one of a scene's hills (terrain.hills) stands more than COVER over the track,
// the ground (world.js, makeGround) still digs the line's cutting straight through it, and this
// file roofs the cutting over: a lid that carries the hillside across, a brick lining inside,
// and a portal wall at each mouth. Nothing here is in a layout: it all follows from the hills.
// Tracks side by side (the main and outer lines) share one bore. Narrow-only track is bored
// smaller than any other. Under a hill that is a mine it leaves the inside to src/mine-look.js, and
// builds the portal in rock.
import * as THREE from 'three';
import { segFrame, sweep, bareGround, TRACK_Y, CUT_FLOOR, CUT_SLOPE, COVER, LID_LAP } from './world.js';
import { narrowOnly } from './gauge.js';

// A single bore, m: half its width at rail level, how high the walls stand before the arch springs,
// and the crown of the arch, both above the track datum.
const BORE = { half: 3.2, spring: 4.6, crown: 6.5 };
// 4.5 m wide, a mine passage. The crown is half a metre over Brass Halcyon, which stands 4.89 above the datum.
const NARROW_BORE = { half: 2.25, spring: 3.4, crown: 5.4 };
const ABREAST = 6;         // another track nearer than this shares the bore
const LOOKS = { real: { brick: 0x7d4a3d, stone: 0xb9b2a3, soot: 0x2b2624, rock: 0x6b6358 }, brick: { brick: 0xa3a8ad, stone: 0xe6e6e6, soot: 0x4a4e52, rock: 0x8a8f94 } };

/** The bore a segment is tunnelled with: { half, spring, crown }. */
export const boreFor = seg => (narrowOnly(seg) ? NARROW_BORE : BORE);

/** The right-hand half of a bore's cross-section, [[sideways, height], ...], from the foot of the wall to the crown. */
export function boreProfile({ half, spring, crown }) {
  // The one corner of the arch, between springing and crown. 13/19 keeps the standard bore's at 5.9 m: do not round it.
  const haunchY = spring + (crown - spring) * 13 / 19;
  return [[half, 0], [half, spring], [half * 0.72, haunchY], [0, crown]];
}

export function buildTunnels(track, ground, style = 'real') {
  const group = new THREE.Group();
  if (!ground.hills?.length) return group;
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
  const rock = new THREE.MeshStandardMaterial({ color: look.rock, roughness: 0.95, side: THREE.DoubleSide });      // a mine's portal
  const soot = new THREE.MeshStandardMaterial({ color: look.soot, roughness: 1, side: THREE.DoubleSide });

  // The lining: a wall and half an arch on each open side; towards a neighbour the roof runs
  // level from the crown to half way across, where the neighbour's meets it.
  const half = (s, shared, bore) => (shared ? [[s * shared / 2, bore.crown]] : boreProfile(bore).slice(0, -1).reverse().map(([x, y]) => [s * x, y]));
  const linings = [];
  for (const st of stretches) {
    const mid = (st.d0 + st.d1) / 2, left = beside(st.seg, mid, -1), right = beside(st.seg, mid, 1);
    const bore = boreFor(st.seg), { x, z } = segFrame(st.seg, mid, 1, f).pos;
    st.left = left; st.right = right; st.bore = bore; st.mine = !!ground.mineAt(x, z);
    if (st.mine) continue;                  // src/mine-look.js draws the inside of a mine
    linings.push(sweep([st], [...half(-1, left, bore).reverse(), [0, bore.crown], ...half(1, right, bore)], 2));
    linings.push(sweep([st], [[left ? -left / 2 : -bore.half, 0.1], [right ? right / 2 : bore.half, 0.1]], 2));   // cinders between the walls, not grass
  }
  for (const geo of linings) { const m = new THREE.Mesh(geo, soot); m.receiveShadow = true; group.add(m); }

  // A portal at every end of a stretch where the line comes out into the open: piers out into
  // the sides of the cutting and a wall over the mouth, up to the lip of the hill, with a coping.
  let TOP = COVER + 1.5, OUT = CUT_FLOOR + CUT_SLOPE * TOP + 1.5;
  const m4 = new THREE.Matrix4();
  const slab = (fr, mat, x0, x1, y0, y1, z0, z1) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(m4);
    b.quaternion.setFromRotationMatrix(m4);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
  };
  // The corner between the arch and the square of the mouth, filled in.
  const haunch = (mat, s, z0, z1, bore) => {
    const [, spring, knee, top] = boreProfile(bore).map(([x, y]) => [s * x, y]);
    const q = [[s * bore.half, bore.crown], top, knee, spring], v = [];
    const tri = (a, b, c) => { for (const [p, z] of [a, b, c]) v.push(...new THREE.Vector3(p[0], p[1], z).applyMatrix4(m4)); };
    for (const z of [z0, z1]) { tri([q[0], z], [q[1], z], [q[2], z]); tri([q[0], z], [q[2], z], [q[3], z]); }
    for (const [a, b] of [[q[1], q[2]], [q[2], q[3]]]) { tri([a, z0], [b, z0], [a, z1]); tri([a, z1], [b, z0], [b, z1]); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; group.add(m);
  };
  const mouths = [];
  for (const st of stretches) for (const [d, way] of [[st.d0, -1], [st.d1, 1]]) {
    const fr = segFrame(st.seg, d, 1, {}), beyond = fr.pos.clone().addScaledVector(fr.tan, way * (st.mine ? 0.02 : 2.5));      // (2.5 m gives a mouth just before a joint a second portal at the joint: unseen in brick, but a mine's rock is fitted to one)
    if (ground.at(beyond.x, beyond.z, g).tunnel) continue;              // the tunnel goes on in the next piece of track
    mouths.push({ st, way, fr });
  }
  for (const { st, way, fr } of mouths) {
    // Tracks abreast come out through one wall: the one whose mouth is further in is brought out to the other's.
    let back = 4.6;       // deep enough to stand over the seam between the roof's skin and the cutting's (see the skin below)
    for (const o of mouths) {
      const dx = o.fr.pos.x - fr.pos.x, dz = o.fr.pos.z - fr.pos.z, out = (dx * fr.tan.x + dz * fr.tan.z) * way, across = Math.abs(dx * fr.side.x + dz * fr.side.z);
      if (o.st !== st && across > 2 && across < ABREAST && out > 0 && out < 8) { fr.pos.addScaledVector(fr.tan, way * out); back += out; }
    }
    // The wall stands as high as the hillside does anywhere across the mouth (and at least COVER
    // and a bit), and as wide as the cutting is there: a hill that is steeper to one side showed
    // a slit over a lower wall, between the roof and the cutting's side.
    let high = COVER;
    for (let x = -22; x <= 22; x += 2) for (const z of [0, -way * 4]) high = Math.max(high, ground.at(fr.pos.x + fr.side.x * x + fr.tan.x * z, fr.pos.z + fr.side.z * x + fr.tan.z * z, g).hill);
    TOP = Math.min(high, 20) + 1.5; OUT = CUT_FLOOR + CUT_SLOPE * TOP + 1.5;
    // x across (to the left, looking out), y up, z out of the mouth
    m4.makeBasis(fr.side.clone().multiplyScalar(-way), THREE.Object3D.DEFAULT_UP, fr.tan.clone().multiplyScalar(way)).setPosition(fr.pos);
    const l = way > 0 ? st.right : st.left, r = way > 0 ? st.left : st.right;      // the neighbours on the -x and +x sides
    const wall = st.mine ? rock : brick, trim = st.mine ? rock : stone;
    const { bore } = st, { half: wide, crown } = bore;
    const xl = l ? -l / 2 : -wide, xr = r ? r / 2 : wide;
    if (!l) slab(fr, wall, -OUT, -wide, -0.3, TOP, -back, 0.8);
    if (!r) slab(fr, wall, wide, OUT, -0.3, TOP, -back, 0.8);
    slab(fr, wall, xl, xr, crown, TOP, -back, 0.8);
    slab(fr, trim, l ? xl : -OUT - 0.2, r ? xr : OUT + 0.2, TOP, TOP + 0.35, -back - 0.2, 1.0);            // coping
    slab(fr, trim, xl - (l ? 0 : 0.5), xr + (r ? 0 : 0.5), crown, crown + 0.5, 0.8, 1.0);          // a band over the mouth
    if (!l) haunch(wall, -1, -back, 0.8, bore);
    if (!r) haunch(wall, 1, -back, 0.8, bore);
    for (const [x, open] of [[xl, !l], [xr, !r]]) if (open) slab(fr, trim, x - (x < 0 ? 0.5 : 0), x + (x < 0 ? 0 : 0.5), -0.3, crown, 0.8, 1.0);   // and down its sides
  }

  // The skin: the true ground laid finely over every cutting through a hill, and the hillside
  // carried across where the cutting is a tunnel (the lid). The land's own mesh has a corner
  // every 10 m and lies flat under all this (buildTerrain in world.js).
  const STEP = 2.5, cells = new Set(), top = Math.max(...ground.hills.map(h => h.heightM));
  for (const seg of track.segments) for (let d = 0; d <= seg.len; d += 2.5) {
    const p = segFrame(seg, Math.min(d, seg.len), 1, f).pos;
    if (!ground.hills.some(h => Math.hypot(h.cx - p.x, h.cz - p.z) < h.r * 1.3 + 30)) continue;
    const reach = CUT_FLOOR + CUT_SLOPE * Math.min(top, ground.bump(p.x, p.z) + 16) + LID_LAP + 2, n = Math.ceil(reach / STEP);
    const ci = Math.round(p.x / STEP), cj = Math.round(p.z / STEP);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= n * n) cells.add((ci + i) + ',' + (cj + j));
  }
  const corners = new Map();
  const corner = (i, j) => {
    const k = i + ',' + j;
    if (!corners.has(k)) {
      const x = i * STEP, z = j * STEP, a = ground.at(x, z, {});
      const side = (a.dist - CUT_FLOOR) / CUT_SLOPE;
      // Over a tunnel the hillside; in the open the cutting itself, a finger above the land and no higher than the ballast's foot by the track.
      corners.set(k, { x, z, on: a.skin, tunnel: a.tunnel, y: a.tunnel ? a.top + 0.12 : a.y + 0.03, cut: a.y + 0.03,
        earth: a.tunnel ? 0 : 0.75 * THREE.MathUtils.smoothstep(a.hill, 0.6, 2.5) * (1 - THREE.MathUtils.smoothstep(side, a.hill - 1.5, a.hill + 1)) });
    }
    return corners.get(k);
  };
  const cv = {}, bare = new THREE.Color();
  const pos = [], col = [], nor = [], c = new THREE.Color(), grass = ground.grass || { h: 0.27, s: 0.42, l: 0.33 };
  const earth = new THREE.Color(0x7d705c);
  const vert = (q, open) => {
    const { x, z } = q, y = open ? q.cut : q.y;
    pos.push(x, y, z);
    // Shaded as the rounded ground it stands for, not as its facets: the slope from the corners
    // round about (those on the same side of a tunnel's mouth).
    const i = Math.round(x / STEP), j = Math.round(z / STEP), h = (di, dj) => { const o = corner(i + di, j + dj); return open ? o.cut : o.tunnel === q.tunnel ? o.y : y; };
    const nx = h(-1, 0) - h(1, 0), nz = h(0, -1) - h(0, 1), nl = Math.hypot(nx, 2 * STEP, nz);
    nor.push(nx / nl, 2 * STEP / nl, nz / nl);
    // The colour the terrain gives plain grass here (world.js, buildTerrain), so the join does not show.
    const shade = 0.07 * Math.sin((y - 0.12) * 0.11) + 0.05 * Math.sin(x * 0.05) * Math.cos(z * 0.06);
    c.setHSL(grass.h + 0.03 * Math.sin(x * 0.02 + z * 0.013), grass.s, grass.l + 0.04);
    if (ground.countries.length && ground.cover(x, z, cv).dry < 1.14 && cv.land.ground) c.lerp(bareGround(cv.land, x, z, 0.5, bare), 1 - THREE.MathUtils.smoothstep(cv.dry, 0.94, 1.14));   // in another country, its ground
    c.multiplyScalar(0.86 + shade * 1.6);
    if (q.earth && !q.tunnel) c.lerp(earth, q.earth);
    col.push(c.r, c.g, c.b);
  };
  for (const key of cells) {
    const [i, j] = key.split(',').map(Number), q = [corner(i, j), corner(i, j + 1), corner(i + 1, j), corner(i + 1, j + 1)];
    if (!q.every(a => a.on)) continue;
    // At a tunnel's mouth the cutting's skin runs one square on into the portal's wall, which stands over the seam.
    const open = q.some(a => a.tunnel) && !q.every(a => a.tunnel);
    for (const k of [0, 1, 2, 2, 1, 3]) vert(q[k], open);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const lid = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  lid.castShadow = lid.receiveShadow = true;
  group.add(lid);
  group.userData = { stretches: stretches.length, metres: Math.round(stretches.reduce((n, st) => n + st.d1 - st.d0, 0)) };
  return group;
}
