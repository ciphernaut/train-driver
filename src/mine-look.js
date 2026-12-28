// Draws a mine: the hollow of src/mine.js as rock (floor, walls and roof, one mesh for each mine), the
// timbering that stands along its galleries, its lamps and glowing ore, the light over each point lever,
// and what makes its mouths dark from outside and light from inside. src/tunnel.js draws the portal at
// the mouth and the hillside over it all, and leaves the lining to this file. There is no outer shell:
// every face of the rock is turned inwards, so a camera that has gone into the rock sees through it into
// the gallery.
// Nothing here needs a browser while it builds: the tests build it in Node.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segFrame, TRACK_Y } from './world.js';
import { boreFor, boreProfile } from './tunnel.js';
import { locate } from './layout.js';
import { leverSpots } from './levers.js';
import { MINE, mineParts, mineField, depthAt, thinRock, rockNoise, lampSpots, mapHides } from './mine.js';

const ROCK = { real: 0x3b352f, brick: 0x5a5e62 };
const TIMBER = 0x5a4630;
const FLOOR = 0.1;         // the floor, over the track datum, m
const BEHIND = 0.1;        // how far outside the bore the rock stands where the portal is before it, m
const LAP = 0.3;           // and how far it reaches in behind the portal's inner end, m
const STEEP = 1.5;         // the roof climbs no more than this many metres in one, but where a bore's own arch does
const CLEAR = 0.35;        // no corner of the roof stands nearer the wall than this, m: from one that did, a tall splinter ran down to the wall
const LIFT = 0.03;         // the roof is drawn this much over what the bores need, m: straight from the wall to its first corner in, it cut 2 cm off the bend of a narrow bore's arch
const UNEVEN = 0.8;        // the courses of a wall go up and down by this much between them, m
const LEAST = 0.5;         // no piece of wall is lower than this, m
const TIMBER_M = 0.3;      // a timber is this thick each way
// The curtains: black, thin planes across the way in, seen from outside only, that make it go dark.
const CURTAINS = 5, APART = 3, SHADE = 0.32;       // how many, how far apart, m, and how much of the light each takes
const FIRST = 4, PAST = 2;                         // the first stands this far in from the mouth, or this far past a lit cavern, m,
const LIT_NEAR = 25;                               // if one begins within this of the mouth, m
const OVER = 0.6;                                  // and each reaches this far over the bore, for the rock is rough, m
const CARD_OUT = 0.05, CARD_OVER = 0.5;            // the card: this far outside the mouth (at 1 m the ground between showed unveiled at its foot), and this much bigger than the bore all round, m
/** How many real lights a scene with a mine has, however many lamps: they stand at the nearest that burn. */
export const MINE_LAMPS = 4;
const LAMP = 0xffb060, LAMP_FAR = 120;             // a lamp's colour, and how far from the camera one may be and still have a real light, m
const BURN = 60, GLOW = 20, GLOW_LIT = 180;         // how strong that light is: a lamp's, that of a cavern's ore while its mine is dark, and while it is lit, for the walls to be read
const BULB_HIGH = 2.4, BULB = 0xffd9a0, LEVER_BURN = 8;   // the bulb over a lever in a mine: how high over the datum, m, its colour, and how strong the light there is
const HALO_M = 9;                                  // the glow round a lamp that always burns is this wide, to be seen from the line outside,
const HALO_LOW = 5.5, HALO_NEAR = 35, HALO_FAR = 55;                // from outside it is seen no higher than this from HALO_FAR on, for the mouth hides what is much over it, and within HALO_NEAR it is at its lamp, m
const VEIN = { long: 3.2, high: 2.2, least: 0.05, most: 0.25 };     // the ore: how big its windings are, along and up, and half the width of a vein where it is thinnest and widest, m
const HALVINGS = 14;       // a place on the edge of the hollow is found by halving a square's side so often

/**
 * Every mine of a scene, drawn: a group of `cave` meshes and `sets` of timbers. Its `userData` says
 * which mines there are (`mines`), which of them a place in the world is in (`at`) and how deep
 * (`depth`), and whether the mine a place is in is lit (`lit`). `update(dt, camera, day)` is called each
 * frame with the hour's look as it is in the open: it fades the curtains and the card, moves the few
 * real lights to the nearest lamps that burn, and the one over the levers to the nearest lever's bulb.
 * `light(on)` lights every mine or darkens them: then only the
 * caverns the scene lights and the ore are alight. `glow` is the picture of a lamp's glow. With no mine it is empty.
 */
export function buildMines(track, ground, style = 'real', { glow = null } = {}) {
  const group = new THREE.Group(), mines = [], curtains = [], cards = [], halos = [], lights = [];
  for (const hill of ground.hills || []) if (hill.mine) {
    const name = hill.mine.name, g = {};
    const { parts, mouths, problems } = mineParts(track, hill.mine, {
      covered: (x, z) => ground.at(x, z, g).tunnel,
      within: (x, z) => ground.mineAt(x, z) === hill,
      hill: (x, z) => ground.at(x, z, g).hill,
      boreFor,
    });
    const field = mineField(parts, mouths);
    for (const p of problems) console.warn(`mine "${name}": ${p}`);
    for (const t of thinRock(parts, field)) console.warn(`mine "${name}": under ${MINE.thin} m of rock between two roads for ${t.lengthM.toFixed(0)} m, about ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    const lamps = lampSpots(parts, field).map(l => ({ ...l, y: TRACK_Y + l.y, on: l.always || !!l.glow }));
    mines.push({ name, hill, parts, mouths, problems, field, lamps, lit: false });
    if (!parts.length) continue;
    const rock = cave(parts, mouths, field, ROCK[style] ?? ROCK.real);
    group.add(rock, timbering(track, parts, mouths, field), ...lampsOf(lamps));
    for (const part of parts) if (part.glow) group.add(veins(rock, part));
    if (glow) halos.push(...lamps.filter(l => l.always).map(l => haloAt(l, glow)));
    for (const mouth of mouths) {
      curtains.push(...curtainsAt(mouth, parts, field));
      cards.push(cardAt(mouth));
    }
  }
  if (cards.length) group.add(...curtains, ...cards);
  if (halos.length) group.add(...halos);
  if (mines.some(m => m.lamps.length)) for (let i = 0; i < MINE_LAMPS; i++) {
    const light = new THREE.PointLight(LAMP, 0, 38, 1.6);
    light.name = `lamp-${i}`;
    lights.push(light);
  }
  if (lights.length) group.add(...lights);
  const at = p => mines.find(m => m.field.holds(p.x, p.y - TRACK_Y, p.z)) || null;
  const depth = p => { const m = at(p); return m ? depthAt(m.field, m.mouths, p.x, p.z) : 0; };
  const lit = p => !!at(p)?.lit;
  // A piece of track is left off the map by its middle, 2 m over the rails.
  const hides = seg => {
    const p = segFrame(seg, seg.len / 2, 1, {}).pos;
    p.y += 2;
    const m = at(p);
    return !!m && mapHides(depthAt(m.field, m.mouths, p.x, p.z), m.lit);
  };
  // Over each lever in a mine a bulb that is always alight, and one weak real light for the nearest of them.
  const hung = mines.length ? [...leverSpots(track).values()].map(({ x, z }) => new THREE.Vector3(x, TRACK_Y + BULB_HIGH, z)).filter(at) : [];
  const leverLamp = hung.length ? new THREE.PointLight(LAMP, LEVER_BURN, 7, 1.6) : null;
  if (leverLamp) {
    leverLamp.name = 'lever-lamp';
    leverLamp.position.copy(hung[0]);
    group.add(leverBulbs(hung), leverLamp);
  }
  function light(on) {
    for (const m of mines) { m.lit = on; for (const l of m.lamps) l.on = on || l.always || !!l.glow; }
    for (const o of group.children) o.userData.burn?.();
    return on;
  }
  // (A light with nothing to stand at is put out by its strength: were it hidden, every shader would be made again.)
  function moveLights({ position: p }) {
    const near = mines.flatMap(m => m.lamps.filter(l => l.on).map(l => ({ l, power: !l.glow ? BURN : m.lit ? GLOW_LIT : GLOW, d: Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) }))).filter(n => n.d <= LAMP_FAR).sort((a, b) => a.d - b.d);
    lights.forEach((light, i) => {
      const l = near[i]?.l;
      light.intensity = near[i]?.power ?? 0;
      if (l) { light.position.set(l.x, l.y, l.z); light.color.set(l.glow || LAMP); }
    });
  }
  function update(dt, camera, day) {
    if (lights.length) moveLights(camera);
    if (leverLamp) leverLamp.position.copy(hung.reduce((a, b) => (b.distanceToSquared(camera.position) < a.distanceToSquared(camera.position) ? b : a)));
    const inside = halos.length > 0 && !!at(camera.position);
    for (const h of halos) {                                                   // (in the mine nothing hides a lamp's upper half: there the halo stays on it)
      const { x, z } = h.position, y = h.userData.lampY, off = inside ? 0 : Math.hypot(camera.position.x - x, camera.position.z - z);
      h.position.y = y - Math.max(0, y - TRACK_Y - HALO_LOW) * Math.min(1, Math.max(0, (off - HALO_NEAR) / (HALO_FAR - HALO_NEAR)));
    }
    if (!cards.length) return;
    const { x, z } = camera.position, deep = depth(camera.position);
    const show = (mesh, opacity) => { mesh.material.opacity = opacity; mesh.visible = opacity > 0; };
    for (const c of curtains) {
      const { tx, tz } = c.userData.out, ahead = Math.max(0, (x - c.position.x) * tx + (z - c.position.z) * tz);
      show(c, SHADE * (1 - deep) * Math.min(1, ahead / APART));        // gone by the time it is passed, or the picture would jump
    }
    for (const c of cards) { c.material.color.setHex(day.horizon); show(c, deep); }
  }
  group.userData = { mines, at, depth, lit, hides, light, update };
  return group;
}

/**
 * The lamps of one mine: `fittings`, a cage lamp on a rod for each spot but the ore's, and `bulbs`,
 * the glass in them. None of the materials here has a name, so Sky leaves them alone (`collect` in src/sky.js).
 */
function lampsOf(lamps) {
  const hung = lamps.filter(l => !l.glow), m = new THREE.Matrix4(), c = new THREE.Color();
  if (!hung.length) return [];
  // The glass hangs at the spot. Nothing is more than 0.15 m under it: an engine 4.89 m high passes there, with 1.7 cm to spare in a narrow gallery.
  const rod = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5).translate(0, 0.57, 0), cap = new THREE.CylinderGeometry(0.05, 0.17, 0.08, 10).translate(0, 0.13, 0);
  const bars = [0, 1, 2, 3].map(i => new THREE.BoxGeometry(0.015, 0.23, 0.015).translate(0.13, -0.015, 0).rotateY(i * Math.PI / 2));
  const ring = new THREE.TorusGeometry(0.13, 0.01, 4, 10).rotateX(Math.PI / 2).translate(0, -0.13, 0);
  const fittings = new THREE.InstancedMesh(mergeGeometries([rod, cap, ring, ...bars]), new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.8 }), hung.length);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), hung.length);
  hung.forEach((l, i) => { m.makeTranslation(l.x, l.y, l.z); fittings.setMatrixAt(i, m); bulbs.setMatrixAt(i, m); });
  fittings.name = 'fittings';
  bulbs.name = 'bulbs';
  // (Dead glass is black: this material is seen as it is, and anything lighter would show in the dark.)
  bulbs.userData.burn = () => { hung.forEach((l, i) => bulbs.setColorAt(i, c.setHex(l.on ? 0xffe2b0 : 0x000000))); bulbs.instanceColor.needsUpdate = true; };
  bulbs.userData.burn();
  return [fittings, bulbs];
}

/** The bulbs over the levers: one at each of the places given. Its material has no name, as a lamp's has none. */
function leverBulbs(places) {
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: BULB, fog: false, toneMapped: false }), places.length), m = new THREE.Matrix4();
  places.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  bulbs.name = 'lever-bulbs';
  return bulbs;
}

/** The glow round a lamp that always burns, the same at every hour: it is to be seen in the mouth by day too. */
function haloAt({ x, y, z }, map) {
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: LAMP, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0.9 }));
  halo.position.set(x, y, z);
  halo.userData.lampY = y;
  halo.scale.set(HALO_M, HALO_M, 1);
  halo.raycast = () => {};
  halo.name = 'halo';
  return halo;
}

/**
 * The ore in the walls of a cavern that glows: bands cut from the very triangles of its rock where a
 * smooth noise passes its middle value, brightest along their middle. A vein runs on from facet to facet of the wall, and ends in
 * a straight cut where it comes to a facet that is not all wall: at the floor, and where the roof bends over. Where the noise hardly changes it swells into a patch.
 */
function veins(rock, cavern) {
  const { index, attributes: { position: a } } = rock.geometry, room = mineField([cavern]), pos = [], col = [];
  const [p, q, r] = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e = new THREE.Vector3();
  const winding = (x, y, z) => rockNoise(x * MINE.lattice / VEIN.long, y * MINE.lattice / VEIN.high, z * MINE.lattice / VEIN.long) - 0.5;
  // 0 in the middle of a vein, 1 and -1 at its edges: the noise over how fast it changes there is about the metres to the middle.
  const across = ({ x, y, z }) => {
    const here = winding(x, y, z), fast = 10 * Math.hypot(winding(x + 0.1, y, z) - here, winding(x, y + 0.1, z) - here, winding(x, y, z + 0.1) - here);
    return here / Math.max(fast, 0.02) / (VEIN.least + (VEIN.most - VEIN.least) * rockNoise(x - 71, y, z + 37));
  };
  const onWall = v => { const d = room.sd(v.x, v.z); return d > -1 && d < MINE.rough + 0.1; };
  // What is left of a piece where `t`, times `sign`, is at least `least`. (A side is cut the same from either end, or cracks would show between two facets.)
  const before = (u, v) => u.at.x - v.at.x || u.at.y - v.at.y || u.at.z - v.at.z;
  const keep = (piece, sign, least) => piece.flatMap((u, i) => {
    const v = piece[(i + 1) % piece.length], tu = u.t * sign - least, tv = v.t * sign - least, out = tu >= 0 ? [u] : [];
    if (tu >= 0 !== tv >= 0) { const [a, b] = before(u, v) < 0 ? [u, v] : [v, u], k = (a.t - sign * least) / (a.t - b.t); out.push({ at: a.at.clone().lerp(b.at, k), t: a.t + (b.t - a.t) * k }); }
    return out;
  });
  for (let i = 0; i < index.count; i += 3) {
    [p, q, r].forEach((v, j) => v.fromBufferAttribute(a, index.getX(i + j)));
    n.subVectors(q, p).cross(e.subVectors(r, p)).normalize();
    if (n.y > 0.7 || ![p, q, r].every(onWall)) continue;                  // (the floor has none)
    const piece = [p, q, r].map(v => ({ at: v.clone(), t: across(v) }));
    for (const s of [1, -1]) {
      const band = keep(keep(piece, s, 0), -s, -1);
      for (let k = 2; k < band.length; k++) for (const { at, t } of [band[0], band[k - 1], band[k]]) {
        const bright = 1 - 0.75 * Math.abs(t);
        pos.push(at.x, at.y, at.z);
        col.push(bright, bright, bright);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // (It lies in the very face of the rock, and is drawn as if a hair before it. Its colour is seen as given: toned with the rest it went pale.)
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cavern.glow, vertexColors: true, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
  mesh.name = 'ore';
  return mesh;
}

/** An upright plane across a road at (x, z), facing the way (tx, tz) points, from `low` to `high` over the datum. */
function across({ x, z, tx, tz }, half, low, high, look) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, high - low), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.FrontSide, ...look }));
  mesh.position.set(x, TRACK_Y + (low + high) / 2, z);
  mesh.rotation.y = Math.atan2(tx, tz);
  return mesh;
}

/** The curtains of one mouth: beyond the first lit cavern if one is near, for its glow is to be seen from outside; else just inside the mouth. */
function curtainsAt(mouth, parts, field) {
  // The way in: which end of which gallery the mouth is, and the track from there on.
  const from = parts.filter(p => p.kind === 'gallery').flatMap(p => [{ seg: p.seg, d: p.d0, dir: 1 }, { seg: p.seg, d: p.d1, dir: -1 }])
    .find(({ seg, d, dir }) => { const { pos, tan } = segFrame(seg, d, dir, {}); return Math.hypot(pos.x - mouth.x, pos.z - mouth.z) < 0.05 && tan.x * mouth.tx + tan.z * mouth.tz < 0; });
  const inBy = m => { const { seg, d, dir } = locate({ labels: { mouth: { at: from } } }, 'mouth', m); return { seg, ...segFrame(seg, d, dir, {}) }; };
  let first = FIRST;
  for (const { line, lamp } of parts) if (lamp) {
    const long = line.reduce((sum, [x, z], i) => sum + (i && Math.hypot(x - line[i - 1][0], z - line[i - 1][1])), 0);
    const [near, far] = [line[0], line.at(-1)].map(([x, z]) => {
      for (let m = 0; m <= LIT_NEAR + long + 1; m += 0.1) { const { pos } = inBy(m); if (Math.hypot(pos.x - x, pos.z - z) < 0.1) return m; }
      return Infinity;                                                  // not on this way in
    }).sort((a, b) => a - b);
    if (near <= LIT_NEAR && far < Infinity) first = Math.max(first, far + PAST);
  }
  const all = [];
  for (let i = 0; i < CURTAINS; i++) {
    const { seg, pos, tan } = inBy(first + i * APART);
    if (field.sd(pos.x, pos.z) >= 0) break;                             // the mine is shorter than that, and open at its other end;
    const last = all.at(-1)?.position;
    if (last && Math.hypot(pos.x - last.x, pos.z - last.z) < 0.01) break;       // or it ends at buffers, where `inBy` stops: one there is enough
    const { half, crown } = boreFor(seg), out = { tx: -tan.x, tz: -tan.z };
    const mesh = across({ x: pos.x, z: pos.z, ...out }, half + OVER, 0, crown + OVER, { color: 0x000000, opacity: SHADE });
    mesh.name = 'curtains';
    mesh.userData.out = out;
    all.push(mesh);
  }
  return all;
}

/** The card of one mouth, just outside it and facing in: from deep in the mine the way out is a patch of the hour's sky. */
function cardAt({ x, z, tx, tz, half, crown }) {
  const mesh = across({ x: x + tx * CARD_OUT, z: z + tz * CARD_OUT, tx: -tx, tz: -tz }, half + CARD_OVER, -CARD_OVER, crown + CARD_OVER, { toneMapped: false, opacity: 0 });
  mesh.name = 'card';
  mesh.visible = false;
  return mesh;
}

/** Between two places, the first with `f` true and the other with it false: where it changes. The same from either end. */
function between(a, b, f) {
  if (b.x < a.x || (b.x === a.x && b.z < a.z)) return between(b, a, (x, z) => !f(x, z));
  let k0 = 0, k1 = 1;
  for (let i = 0; i < HALVINGS; i++) { const k = (k0 + k1) / 2; if (f(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) k0 = k; else k1 = k; }
  const k = (k0 + k1) / 2;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

/**
 * What is left of a piece of floor plan with the places where `out` is true cut off it. A piece is its
 * corners in order; a corner with `edge` set stands on the rock's edge, and one with `wall` set has
 * that edge running from it to the next. No wall runs along a cut.
 */
function cutOff(piece, out) {
  const gone = piece.map(p => out(p.x, p.z));
  if (!gone.includes(true)) return piece;
  const left = [];
  piece.forEach((p, i) => {
    const j = (i + 1) % piece.length, q = piece[j];
    if (!gone[i]) left.push(p);
    if (gone[i] !== gone[j]) left.push({ ...between(p, q, (x, z) => out(x, z) === gone[i]), edge: p.wall, wall: p.wall && gone[i] });
  });
  return left;
}

function cave(parts, mouths, field, colour) {
  // The hollow is cut up as if its galleries ran on out of their mouths, as their lines do, and what is
  // outside a mouth's plane is cut off after: so the walls run square up to the plane, and the opening has no wall.
  const hollow = mineField(parts), { sd } = hollow, G = MINE.grid;
  const shut = (x, z) => field.sd(x, z) > sd(x, z) + 1e-6;
  // Is this place on a mouth's road, and less than that far in from its plane?
  const nearMouth = (x, z, deep) => mouths.find(m => {
    const dx = x - m.x, dz = z - m.z, inM = -(dx * m.tx + dz * m.tz);
    return inM < deep && inM > -MINE.out && Math.abs(dx * m.tz - dz * m.tx) < m.half + MINE.rough + BEHIND;
  });

  const pos = [], col = [], idx = [], c = new THREE.Color(), base = new THREE.Color(colour);
  const corner = (x, y, z) => {
    pos.push(x, TRACK_Y + y, z);
    c.copy(base).multiplyScalar(0.9 + 0.2 * rockNoise(x + 31, y + 17, z - 23));       // (another part of the noise than the lumps', or every hollow would be light)
    col.push(c.r, c.g, c.b);
    return pos.length / 3 - 1;
  };
  const kept = new Map(), once = (kind, p, make) => {
    const key = `${kind} ${p.x} ${p.z}`;
    if (!kept.has(key)) kept.set(key, make());
    return kept.get(key);
  };

  const slope = (x, z) => {                       // which way the rock lies from here, and nothing where that is not to be said
    const e = 0.02, gx = sd(x + e, z) - sd(x - e, z), gz = sd(x, z + e) - sd(x, z - e), long = Math.hypot(gx, gz);
    return long > 1e-3 ? [gx / long, gz / long] : [0, 0];
  };
  // Where a corner in the open is drawn: a little further from the wall, if it is close to it.
  const settled = p => once('settled', p, () => {
    const near = CLEAR + sd(p.x, p.z);
    if (near <= 0 || nearMouth(p.x, p.z, MINE.portal)) return p;
    const [nx, nz] = slope(p.x, p.z);
    return { x: p.x - nx * near, z: p.z - nz * near };
  });

  // How high the roof is to be at a corner, before it is roughened. First what the hollow gives it, and what the bores
  // need at the least: in the open the highest within a square's reach (the arch bends between two corners, and straight
  // from one to the other the roof hung up to 0.2 m into the bore), at the wall that of the arch a little way in.
  const REACH = G * Math.SQRT1_2, bores = mineField(parts.filter(q => q.kind !== 'cavern')), lowest = Math.min(...parts.map(q => q.spring));
  const height = p => once('height', p, () => {
    const { x, z } = p.edge ? p : settled(p), [nx, nz] = p.edge ? slope(x, z) : [];
    const spots = p.edge ? [0.25, 0.05].map(k => [-nx * k, -nz * k]) : [[0, 0], [REACH, 0], [-REACH, 0], [0, REACH], [0, -REACH]];
    const over = (f, share) => { const all = spots.map(([dx, dz]) => f.roof(x + dx * share, z + dz * share)); return p.edge ? all.find(y => y > 0) || lowest : Math.max(...all); };
    return { x, z, y: over(hollow, 1) + LIFT, least: over(bores, p.edge ? 1 : 0.7) + LIFT };         // (0.7: enough to keep the bores clear, and less steep beside a wall)
  });
  // Then no steeper than STEEP from any corner to the next: a cavern's end, 6 m over the gallery's roof, comes down to it at a slant.
  function easeRoof(pieces) {
    const pairs = pieces.flatMap(piece => piece.flatMap((p, i) => [[p, piece[(i + 1) % piece.length]], ...(i > 1 && i < piece.length - 1 ? [[piece[0], p]] : [])]))
      .map(([p, q]) => { const a = height(p), b = height(q); return { a, b, most: STEEP * Math.hypot(a.x - b.x, a.z - b.z) }; });
    const lower = (a, b, most) => { const y = Math.max(a.least, b.y + most); if (a.y <= y + 1e-6) return false; a.y = y; return true; };
    for (let more = true; more;) { more = false; for (const { a, b, most } of pairs) if (lower(a, b, most) || lower(b, a, most)) more = true; }
  }

  // A wall's corners at a place on the rock's edge, from the floor up. Each is pushed out into
  // the rock by its own lump, but never past the middle of the rock there, or it would come out in the next road.
  // (Nor further than `MINE.rough` by the field's own count, which where a cavern widens runs up to twice as fast as the metres.)
  const column = p => once('wall', p, () => {
    const [nx, nz] = slope(p.x, p.z), off = k => [p.x + nx * k, p.z + nz * k];
    let room = 0;
    for (let was = Math.max(0, sd(p.x, p.z)); (nx || nz) && room < MINE.rough; room += 0.05) { const is = sd(...off(room + 0.05)); if (is <= was || is > MINE.rough) break; was = is; }
    const portal = nearMouth(p.x, p.z, MINE.portal);
    const top = height(p).y, heights = [FLOOR];
    while (top - heights.at(-1) - MINE.course >= LEAST) heights.push(heights.at(-1) + MINE.course);
    heights.push(top);
    return heights.map((level, i) => {
      // (Between floor and top the courses are uneven, or they stand round a cavern like masonry.)
      const y = i && i < heights.length - 1 ? level + UNEVEN * (rockNoise(p.x - 47, level + 9, p.z + 53) - 0.5) : level;
      const [x, z] = off(Math.min(room, portal ? BEHIND : MINE.rough * rockNoise(p.x, y, p.z)));
      return { x, y, z, n: -1 };
    });
  });
  // (The number of one is given when it is first used: at the mouth only the floor's are.)
  const numberOf = q => { if (q.n < 0) q.n = corner(q.x, q.y, q.z); return q.n; };
  const floorAt = p => (p.edge ? numberOf(column(p)[0]) : once('floor', p, () => { const { x, z } = settled(p); return corner(x, FLOOR, z); }));
  const roofAt = p => (p.edge ? numberOf(column(p).at(-1)) : once('roof', p, () => {
    const { x, y, z } = height(p), portal = nearMouth(p.x, p.z, MINE.portal);
    // Roughened less in the last metre to the wall, where the arch is steep already. Behind the portal level, over its crown: between two corners of an arch the rock would dip below it.
    return corner(x, portal ? Math.max(y, portal.crown) + BEHIND : y + MINE.rough * rockNoise(x, y, z) * Math.min(1, -sd(x, z)), z);
  }));

  function drawFloor(piece) {
    const floor = piece.map(floorAt);
    for (let i = 2; i < floor.length; i++) idx.push(floor[0], floor[i], floor[i - 1]);
  }
  function drawRock(piece) {
    const roof = piece.map(roofAt);
    for (let i = 2; i < roof.length; i++) idx.push(roof[0], roof[i - 1], roof[i]);
    piece.forEach((p, i) => { if (p.wall) wall(column(p), column(piece[(i + 1) % piece.length])); });
  }
  // From one upright of corners to the next, which may have more or fewer of them.
  function wall(a, b) {
    for (let i = 0, j = 0; i < a.length - 1 || j < b.length - 1;) {
      if (j === b.length - 1 || (i < a.length - 1 && a[i + 1].y <= b[j + 1].y)) idx.push(...[a[i], b[j], a[++i]].map(numberOf));
      else idx.push(...[a[i], b[j], b[++j]].map(numberOf));
    }
  }

  // Marching squares: each square's corners in the open, and where its sides cross into rock.
  const { x0, x1, z0, z1 } = hollow.box, i0 = Math.floor(x0 / G) - 1, j0 = Math.floor(z0 / G) - 1, wide = Math.ceil(x1 / G) + 2 - i0, deep = Math.ceil(z1 / G) + 2 - j0;
  const open = new Uint8Array(wide * deep), isOpen = (x, z) => sd(x, z) < 0;
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) open[j * wide + i] = isOpen((i + i0) * G, (j + j0) * G) ? 1 : 0;
  const plan = [];
  for (let j = 0; j < deep - 1; j++) for (let i = 0; i < wide - 1; i++) {
    const ring = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => ({ x: (a + i0) * G, z: (b + j0) * G, open: open[b * wide + a] === 1 }));
    const count = ring.filter(p => p.open).length;
    if (!count) continue;
    const crossing = k => { const p = ring[k % 4], q = ring[(k + 1) % 4]; return { ...between(p, q, (x, z) => isOpen(x, z) === p.open), edge: true, wall: p.open }; };
    let pieces;
    if (count === 2 && ring[0].open === ring[2].open && !isOpen(ring[0].x + G / 2, ring[0].z + G / 2)) {
      pieces = [0, 2].map(n => (ring[0].open ? n : n + 1)).map(k => [ring[k], crossing(k), crossing(k + 3)]);     // two corners across from each other, and rock between
    } else pieces = [ring.flatMap((p, k) => [...(p.open ? [p] : []), ...(p.open !== ring[(k + 1) % 4].open ? [crossing(k)] : [])])];
    const byMouth = mouths.some(m => Math.hypot(ring[0].x - m.x, ring[0].z - m.z) < 2 * MINE.out);
    for (const piece of pieces) { const left = byMouth ? cutOff(piece, shut) : piece; if (left.length > 2) plan.push(left); }
  }
  // The first of the way in is the portal's: its inside is the very surface the rock would have, and two in one place show as torn patches.
  const rock = plan.map(piece => (mouths.length ? cutOff(piece, (x, z) => !!nearMouth(x, z, MINE.portal - LAP)) : piece)).filter(piece => piece.length > 2);
  easeRoof(rock);
  plan.forEach(drawFloor);
  rock.forEach(drawRock);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Shaded by its facets. (The sky's reflections go out for all that is in a mine at once, by `underground` in
  // src/daylight.js: the `envMapIntensity` here says nothing to the scene's picture of the sky.)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0, flatShading: true, side: THREE.FrontSide }));
  mesh.name = 'cave';
  mesh.receiveShadow = true;
  return mesh;
}

/** The galleries of a mine as unbroken runs of track, from points or a dead end to the next, each from its mouth if it has one: [{ pieces: [{ part, back }], mouth }]. */
function galleryRuns(parts, mouths) {
  const left = new Set(parts.filter(p => p.kind === 'gallery'));
  const all = [...left], ends = [p => p.d0 < 0.01, p => p.d1 > p.seg.len - 0.01];
  const beyond = ({ part, back }) => {
    const out = back ? 0 : 1, [on] = part.seg.ends[out];
    if (!ends[out](part) || part.seg.ends[out].length !== 1 || on.seg.ends[on.end].length !== 1) return null;
    const next = all.find(q => q.seg === on.seg && ends[on.end](q));
    return next && left.has(next) ? { part: next, back: on.end === 1 } : null;
  };
  const turned = run => run.map(({ part, back }) => ({ part, back: !back })).reverse();
  const atMouth = ({ part, back }) => { const f = segFrame(part.seg, back ? part.d1 : part.d0, 1, {}).pos; return mouths.some(m => Math.hypot(m.x - f.x, m.z - f.z) < 0.05); };
  const runs = [];
  for (const part of all) {
    if (!left.delete(part)) continue;
    let run = [{ part, back: false }];
    for (let way = 0; way < 2; way++) {
      for (let next; (next = beyond(run.at(-1)));) { left.delete(next.part); run.push(next); }
      run = turned(run);
    }
    if (!atMouth(run[0]) && atMouth(turned(run)[0])) run = turned(run);
    runs.push({ pieces: run, mouth: atMouth(run[0]) });
  }
  return runs;
}

/**
 * The timbers of one set, as [from, to] along the middle of each, [across, height]: a post each side, a
 * raking timber up each haunch, and a cap of two over the crown. They follow the arch from outside, each
 * running on a little into the next. (A level cap was sunk in the roof at both ends, clear of its rakers.)
 */
function setOf(bore) {
  const line = boreProfile(bore), t = TIMBER_M / 2, clear = t + 0.02;        // (a hair more than out of the bore: the portal's own face is on it)
  return [-1, 1].flatMap(s => line.slice(1).map(([x1, y1], i) => {
    const [x0, y0] = i ? line[i] : [line[0][0], -0.3], long = Math.hypot(x1 - x0, y1 - y0), ax = (x1 - x0) / long, ay = (y1 - y0) / long;
    const place = (x, y, on) => [s * (x + ay * clear + ax * on), y - ax * clear + ay * on];           // square out from the bore, and on along it
    return [place(x0, y0, i ? -t / 2 : 0), place(x1, y1, t / 2)];
  }));
}

function timbering(track, parts, mouths, field) {
  const rooms = mineField(parts.filter(p => p.kind !== 'gallery'));
  const f = {}, sets = [];               // { x, z, tx, tz, bore }
  // The middle and the outer face of either post.
  const posts = ({ x, z, tx, tz, bore }) => [-1, 1].flatMap(s => [0.5, 1].map(k => s * (bore.half + k * TIMBER_M))).map(a => [x - tz * a, z + tx * a]);
  for (const { pieces, mouth } of galleryRuns(parts, mouths)) {
    const whole = pieces.reduce((sum, { part }) => sum + part.d1 - part.d0, 0);
    let from = 0, next = mouth ? MINE.sets - 1 : MINE.sets / 2;            // (one stands 1 m outside the mouth)
    for (const { part, back } of pieces) {
      const long = part.d1 - part.d0;
      for (; next < from + long && next < whole; next += MINE.sets) {
        const { pos, tan } = segFrame(part.seg, back ? part.d1 - (next - from) : part.d0 + next - from, 1, f);
        const set = { x: pos.x, z: pos.z, tx: tan.x, tz: tan.z, bore: boreFor(part.seg) };
        if (rooms.sd(set.x, set.z) >= 0 && posts(set).every(p => field.sd(...p) >= 0)) sets.push(set);
      }
      from += long;
    }
  }
  const inBore = ([x, z]) => track.segments.some(seg => {
    const { half } = boreFor(seg);
    for (let i = 0, n = Math.ceil(seg.len / 0.5); i <= n; i++) { const p = segFrame(seg, i / n * seg.len, 1, f).pos; if (Math.hypot(p.x - x, p.z - z) < half - 0.02) return true; }
    return false;
  });
  for (const { x, z, tx, tz, half, spring, crown } of mouths) {
    const set = { x: x + tx, z: z + tz, tx, tz, bore: { half, spring, crown } };
    if (!posts(set).some(inBore)) sets.push(set);
  }

  const timbers = sets.flatMap(set => setOf(set.bore).map(ends => ({ set, ends })));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(TIMBER_M, 1, TIMBER_M), new THREE.MeshStandardMaterial({ color: TIMBER, roughness: 0.95 }), timbers.length);
  const m = new THREE.Matrix4(), side = new THREE.Vector3(), up = new THREE.Vector3(), tan = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  timbers.forEach(({ set, ends }, i) => {
    for (const [v, [across, high]] of [[a, ends[0]], [b, ends[1]]]) v.set(set.x - set.tz * across, TRACK_Y + high, set.z + set.tx * across);
    up.subVectors(b, a);
    tan.set(set.tx, 0, set.tz);
    side.crossVectors(up, tan).normalize();
    m.makeBasis(side, up, tan).setPosition(a.lerp(b, 0.5));
    mesh.setMatrixAt(i, m);
  });
  mesh.name = 'sets';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
