// Footpaths across a scene's country (`trails` in a scene pack: [{ name, points: [[x, y], ...],
// widthM }], plan metres, x east and y north). A path is a ribbon of beaten earth laid on the
// land. Where it meets water it goes over on a stone footbridge of as many arches as the water
// is wide, and where it meets a railway on the level it goes over on a boarded foot crossing
// between white posts. Everything is worked out from the ground, so a scene only gives the way.
import * as THREE from 'three';
import { TRACK_Y, RAIL_TOP } from './world.js';

const STEP = 2;          // metres between the points of a path
const WET = 1.12;        // in a river's or lake's own measure: nearer than this is water or its edge
const RAILS = 3.3;       // metres from a track's middle: on the crossing

/** The way itself: the scene's points smoothed (Catmull-Rom), one about every STEP metres. [{ x, z }] */
export function course(points) {
  const raw = points.map(([x, y]) => [x, -y]), out = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < raw.length - 1; i++) {
    const p0 = raw[Math.max(0, i - 1)], p1 = raw[i], p2 = raw[i + 1], p3 = raw[Math.min(raw.length - 1, i + 2)];
    const steps = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / STEP));
    for (let k = 0; k < steps; k++) out.push({ x: cr(p0[0], p1[0], p2[0], p3[0], k / steps), z: cr(p0[1], p1[1], p2[1], p3[1], k / steps) });
  }
  out.push({ x: raw.at(-1)[0], z: raw.at(-1)[1] });
  return out;
}

/** How high the drawn land is at a spot: the land's own mesh (a corner every 10 m), not the true ground between. */
function drawnLand(terrain) {
  const mesh = terrain?.children?.find(o => o.isMesh && o.geometry?.parameters?.widthSegments);
  if (!mesh) return null;
  const { width, height, widthSegments: nx, heightSegments: nz } = mesh.geometry.parameters, pos = mesh.geometry.attributes.position;
  return (x, z) => {
    const u = (x + width / 2) / width * nx, v = (z + height / 2) / height * nz;
    const i = Math.max(0, Math.min(nx - 1, Math.floor(u))), j = Math.max(0, Math.min(nz - 1, Math.floor(v))), fu = u - i, fv = v - j;
    const y = (a, b) => pos.getY((j + b) * (nx + 1) + i + a);
    // (PlaneGeometry cuts each square from its far-left corner to its near-right one.)
    return fu + fv < 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * fu + (y(0, 1) - y(0, 0)) * fv
      : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - fu) + (y(1, 0) - y(1, 1)) * (1 - fv);
  };
}

/**
 * trails: a scene's `trails`.  ground: makeGround's.  terrain: buildTerrain's group.
 * Returns a group; group.userData.ways is [{ name, points: [{ x, y, z }] }], the paths as walked
 * (over the bridges and crossings), for the map and the walking view.
 */
export function buildTrails(trails, ground, terrain) {
  const group = new THREE.Group();
  group.userData.ways = [];
  group.userData.spots = [];       // footbridges and foot crossings, for the map: [{ name, kind, x, z }]
  if (!trails?.length) return group;
  const land = drawnLand(terrain), g = {};
  const pos = [], col = [], c = new THREE.Color();
  const quad = (a, b, d, e, hex, shade = 1) => {
    for (const p of [a, b, d, d, b, e]) pos.push(p[0], p[1], p[2]);
    c.set(hex).multiplyScalar(shade);
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
  };
  // A box lying along a to b (level ends), `w` wide and from `lo` to `hi` at each end.
  const slab = (a, b, w, lo0, hi0, lo1, hi1, hex, shade = 1) => {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l * w / 2, sz = dx / l * w / 2;
    const P = (p, s, y) => [p.x + sx * s, y, p.z + sz * s];
    quad(P(a, -1, hi0), P(a, 1, hi0), P(b, -1, hi1), P(b, 1, hi1), hex, shade);
    quad(P(a, -1, lo0), P(a, -1, hi0), P(b, -1, lo1), P(b, -1, hi1), hex, shade * 0.82);
    quad(P(a, 1, hi0), P(a, 1, lo0), P(b, 1, hi1), P(b, 1, lo1), hex, shade * 0.9);
    quad(P(a, 1, lo0), P(a, -1, lo0), P(b, 1, lo1), P(b, -1, lo1), hex, shade * 0.6);
  };
  const post = (x, z, y, h, r, hex) => slab({ x: x - r, z }, { x: x + r, z }, r * 2, y, y + h, y, y + h, hex);

  for (const def of trails) {
    const way = course(def.points), w = def.widthM ?? 1.6, n = way.length;
    const kind = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = way[i], a = ground.at(p.x, p.z, g);
      p.ground = Math.max(a.under ? a.top : a.y, land && !a.under ? land(p.x, p.z) : -Infinity);
      p.water = a.water ?? (a.stream < WET ? a.flow?.level : null) ?? null;
      kind[i] = a.dist < RAILS ? 'rails' : (a.stream < WET || a.lake < 1.02) ? 'water' : 'land';
      p.y = kind[i] === 'rails' ? TRACK_Y + RAIL_TOP : p.ground;
    }
    // The sides of the ribbon, square to the way.
    const side = i => { const a = way[Math.max(0, i - 1)], b = way[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; };
    for (let i = 0; i < n; i++) {
      // Runs of one kind.
      let j = i;
      while (j + 1 < n && kind[j + 1] === kind[i]) j++;
      if (kind[i] === 'land') {
        for (let k = Math.max(0, i - 1); k < Math.min(n - 1, j + 1); k++) {
          if (kind[k] !== 'land' && kind[k + 1] !== 'land') continue;
          const a = way[k], b = way[k + 1], [ax, az] = side(k), [bx, bz] = side(k + 1), lift = 0.09;
          const edge = (p, sx, sz, s) => { const x = p.x + sx * s * w / 2, z = p.z + sz * s * w / 2, t = ground.at(x, z, g); return [x, Math.max(t.under ? t.top : t.y, land && !t.under ? land(x, z) : -Infinity, kind[k] === 'land' && kind[k + 1] === 'land' ? -Infinity : p.y - lift) + lift, z]; };
          const shade = 0.92 + 0.1 * Math.sin(a.x * 0.31 + a.z * 0.17);
          quad(edge(a, ax, az, -1), edge(a, ax, az, 1), edge(b, bx, bz, -1), edge(b, bx, bz, 1), 0x9c8a66, shade);
        }
      } else if (kind[i] === 'rails') {
        // Boards between and beside the rails, a hand's breadth under the rail head, and a white post at each corner.
        const a = way[Math.max(0, i - 1)], b = way[Math.min(n - 1, j + 1)], y = TRACK_Y + RAIL_TOP - 0.03;
        slab(a, b, w + 0.5, y - 0.12, y, y - 0.12, y, 0x5d4a35);
        group.userData.spots.push({ name: `Foot crossing, ${def.name || 'footpath'}`, kind: 'foot crossing', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
        for (const p of [a, b]) { const [sx, sz] = side(way.indexOf(p)); for (const s of [-1, 1]) post(p.x + sx * s * (w / 2 + 0.45), p.z + sz * s * (w / 2 + 0.45), TRACK_Y - 0.1, 1.25, 0.07, 0xe8e4d8); }
      } else {
        // A stone footbridge from bank to bank, six metres on to the land at each end: a hump-backed
        // deck, parapets, and under it an arch for about every nine metres, on piers that stand in the bed.
        const i0 = Math.max(0, i - 3), i1 = Math.min(n - 1, j + 3), a = way[i0], b = way[i1], span = Math.hypot(b.x - a.x, b.z - a.z);
        const water = way.slice(i, j + 1).map(p => p.water).find(v => v != null) ?? Math.min(a.ground, b.ground) - 1.5;
        const arches = Math.max(1, Math.round(span / 9)), hump = Math.min(1.7, 0.5 + span * 0.045), N = arches * 10;
        const at = t => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
        const deck = t => a.ground + (b.ground - a.ground) * t + hump * Math.sin(Math.PI * t) + 0.12;
        const soffit = t => {
          const u = (t * arches) % 1, m = 0.08, v = (u - m) / (1 - 2 * m);
          if (t <= 0 || t >= 1 || v <= 0 || v >= 1) return water - 2.5;                      // a pier, or an abutment
          const spring = water + 0.15, crown = Math.max(spring + 0.6, deck(t) - 0.5);
          return spring + (crown - spring) * Math.sqrt(1 - (2 * v - 1) ** 2);
        };
        for (let k = 0; k < N; k++) {
          const t0 = k / N, t1 = (k + 1) / N, p = at(t0), q = at(t1), shade = 0.9 + 0.12 * Math.sin(k * 2.4);
          slab(p, q, w + 0.7, Math.min(soffit(t0 + 1e-6), deck(t0) - 0.3), deck(t0), Math.min(soffit(t1 - 1e-6), deck(t1) - 0.3), deck(t1), 0x9a927f, shade);
          const [sx, sz] = [-(b.z - a.z) / span, (b.x - a.x) / span];
          for (const s of [-1, 1]) slab({ x: p.x + sx * s * (w / 2 + 0.2), z: p.z + sz * s * (w / 2 + 0.2) }, { x: q.x + sx * s * (w / 2 + 0.2), z: q.z + sz * s * (w / 2 + 0.2) }, 0.3, deck(t0), deck(t0) + 0.95, deck(t1), deck(t1) + 0.95, 0x8d8573, shade);
        }
        for (let k = i0; k <= i1; k++) way[k].y = deck((k - i0) / (i1 - i0));
        group.userData.spots.push({ name: `Footbridge, ${def.name || 'footpath'}`, kind: 'footbridge', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
      }
      i = j;
    }
    group.userData.ways.push({ name: def.name || 'Footpath', points: way.map(p => ({ x: p.x, y: p.y, z: p.z })) });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.triangles = pos.length / 9;
  return group;
}
