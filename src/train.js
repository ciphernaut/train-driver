// Trains: a placeholder built from boxes, or a generated model loaded from an asset pack.
// A vehicle is an Object3D whose local +X is forward, origin at rail-top level,
// centred along its length. `userData.length` is its length over buffers in metres.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GAUGE, RAIL_TOP, segFrame } from './world.js';
import { TOP_SPEED, topSpeed, pistonPull, handPull, resistance, stepMachine, machineThrottle, partPose, takeMoving, takeGlows, derailPush, brakeHolds, restMachine, dropStored, atomicSafety, atomicPileTarget, hasDrive } from './drive.js';
import { takeLamps } from './lamps.js';
import { glowTarget } from './glows.js';
import { lighter } from './scene.js';
import { curveLimit, limited, oldTip } from './limits.js';
import { GAUGE_M, SLIDE_M, NoRails, canSet, setFor, across, carries, slideAt, craneReaches, CHANGER_MAX, CHANGER_AUTO, blockFor } from './gauge.js';
import { MEET } from './couple.js';

const BY_HAND = 'no crane can reach it · press I to put it back';     // the note of a train off the rails on narrow track

function wheelset(x, r, mat) {
  const g = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 20), mat);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, r, sgn * GAUGE / 2);
    g.add(w);
  }
  return g;
}

export const DANGER_SPEED = 6.7;   // m/s (15 mph): the most a train passing a signal at danger may do

export function placeholderLoco() {
  const v = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: 0x1f6b4a, roughness: 0.5, metalness: 0.2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6, metalness: 0.4 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a44a, roughness: 0.35, metalness: 0.8 });
  const add = (geo, mat, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; v.add(m); return m; };
  add(new THREE.BoxGeometry(11, 0.35, 2.3), black, 0, 1.25);                              // frames
  add(new THREE.CylinderGeometry(1.0, 1.0, 6.6, 24).rotateZ(Math.PI / 2), green, 1.4, 2.45); // boiler
  add(new THREE.CylinderGeometry(1.03, 1.03, 0.9, 24).rotateZ(Math.PI / 2), black, 5.1, 2.45); // smokebox
  add(new THREE.BoxGeometry(2.6, 2.5, 2.5), green, -3.6, 2.7);                            // cab
  add(new THREE.BoxGeometry(3.0, 0.12, 2.8), black, -3.6, 4.0);                           // cab roof
  add(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 16), black, 4.9, 3.85);                  // chimney
  add(new THREE.SphereGeometry(0.45, 16, 12), brass, 1.6, 3.55);                           // dome
  for (const x of [-2.2, 0.0, 2.2]) v.add(wheelset(x, 0.95, black));
  for (const x of [4.0, 5.0]) v.add(wheelset(x, 0.48, black));
  v.userData.length = 11.6;
  v.userData.lampSpec = [];
  return v;
}

/**
 * A stand-in steam breakdown crane, for when the crane pack is missing: a flat wagon with a
 * boiler house that slews and a jib that lifts. Built in pack space (+Z forward) like a pack model.
 */
export function placeholderCrane() {
  const v = new THREE.Group(), model = new THREE.Group();
  model.rotation.y = Math.PI / 2;
  v.add(model);
  const red = new THREE.MeshStandardMaterial({ color: 0x9c2f24, roughness: 0.6, metalness: 0.2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6, metalness: 0.4 });
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  add(model, new THREE.BoxGeometry(2.5, 0.4, 9.4), black, 0, 1.2, 0);
  for (const z of [-3.2, -2.0, 2.0, 3.2]) { const w = wheelset(0, 0.5, black); w.rotation.y = -Math.PI / 2; w.position.z = z; model.add(w); }
  const slew = new THREE.Group(); slew.position.set(0, 1.4, 0); model.add(slew);
  add(slew, new THREE.CylinderGeometry(1.2, 1.2, 0.3, 20), black, 0, 0.15, 0);
  add(slew, new THREE.BoxGeometry(2.4, 2.2, 3.4), red, 0, 1.4, -1.6);
  add(slew, new THREE.CylinderGeometry(0.22, 0.28, 1.6, 12), black, 0, 3.2, -2.4);
  const jib = new THREE.Group(); jib.position.set(0, 1.3, 0.4); slew.add(jib);
  add(jib, new THREE.BoxGeometry(0.45, 0.45, 9), red, 0, 0, 4.5);
  add(jib, new THREE.BoxGeometry(0.08, 2.4, 0.08), black, 0, -1.2, 8.8);
  add(jib, new THREE.BoxGeometry(0.5, 0.5, 0.3), black, 0, -2.5, 8.8);
  v.userData.length = 10;
  v.userData.lampSpec = [];
  v.userData.model = model;
  v.userData.crane = { slew, jib };
  v.userData.exhausts = [{ type: 'steam', at: new THREE.Vector3(0, 5.6, -2.4), beat: 0, idle: 0 }];
  return v;
}

export function placeholderCoach(color = 0x7a2230) {
  const v = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xdfe9f0, roughness: 0.15, metalness: 0.3 });
  const add = (geo, mat, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; v.add(m); return m; };
  add(new THREE.BoxGeometry(19, 2.4, 2.7), body, 0, 2.35);
  add(new THREE.BoxGeometry(19.2, 0.25, 2.5), dark, 0, 3.65);
  add(new THREE.BoxGeometry(18.4, 0.3, 2.2), dark, 0, 1.0);
  for (const sgn of [-1, 1]) add(new THREE.BoxGeometry(17.4, 0.75, 0.04), glass, 0, 2.75, sgn * 1.36);
  for (const x of [-7.4, -5.6, 5.6, 7.4]) v.add(wheelset(x, 0.46, dark));
  v.userData.length = 19.6;
  v.userData.lampSpec = [];
  return v;
}

/**
 * Load a vehicle from a train asset pack directory (pack contract v1, see generators/INSTRUCTIONS.md):
 *   manifest.json: { "kind": "train", "files": { "model": "model.glb" },
 *                    "train": { "lengthM": 21.6, "service": "passenger", "wheelsets": [...] } }
 * Pack geometry is in metres, +Y up, +Z forward, origin at the vehicle's midpoint
 * on the track centreline at rail-top height, with scale already baked in.
 * The engine's vehicles face +X, so the model is only turned, never rescaled.
 * Packs are loaded once and cloned, so a rake of identical coaches costs one download.
 */
/**
 * A vehicle to draw far off (main.js swaps it in beyond FAR_M): the whole model as it stands at
 * rest, its corners gathered on a 0.22 m grid, one mesh for each of its materials. Nothing in it
 * turns or swings. Null for a model that is textured, or that would not come out under half
 * its weight (an import: it is drawn whole at any distance). A glow target's meshes get their
 * own cloned materials, names cleared and dark, so no stand-in shows a glow or a halo and Sky
 * leaves the target alone while an unlisted Molten mesh is still treated as Molten.
 */
export const FAR_M = 300;
export function standIn(scene, meta) {
  scene.updateMatrixWorld(true);
  const by = new Map();
  let whole = 0, light = 0, ok = true;
  const glows = takeGlows(meta?.train?.glows).glows, targetOf = new Map();
  glows.forEach((spec, gi) => {
    const { meshes } = glowTarget(scene, spec);
    for (const mesh of meshes) targetOf.set(mesh, gi);
  });
  const glowMats = glows.map(() => new Map());
  const standMaterial = o => {
    const gi = targetOf.get(o);
    if (gi === undefined) return o.material;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
      const cache = glowMats[gi];
      if (!cache.has(m)) {
        const c = m.clone();
        c.name = '';
        c.emissive.setHex(parseInt(glows[gi].colour.slice(1), 16));
        c.emissiveIntensity = 0;
        cache.set(m, c);
      }
      return cache.get(m);
    });
    return Array.isArray(o.material) ? mats : mats[0];
  };
  scene.traverse(o => {
    if (!o.isMesh || !ok) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), l = lighter(g, 4, 0.22);
    if (!g.attributes.color || g.attributes.uv) { ok = false; return; }
    const use = l || (g.index ? g.toNonIndexed() : g), material = standMaterial(o);
    let part = by.get(material);
    if (!part) { part = { material, pos: [], col: [] }; by.set(material, part); }
    for (const v of use.attributes.position.array) part.pos.push(v);
    for (const v of use.attributes.color.array) part.col.push(v);
    whole += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    light += use.attributes.position.count / 3;
  });
  if (!ok || !whole || light > whole * 0.5) return null;
  return [...by.values()].map(({ material, pos, col }) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geometry.computeVertexNormals();
    return { geometry, material };
  });
}

const packCache = new Map();
export async function loadPackVehicle(id) {
  if (!packCache.has(id)) packCache.set(id, (async () => {
    const url = `./packs/${id}`;
    const res = await fetch(`${url}/manifest.json`);
    if (!res.ok) throw new Error(`${id}: no such pack`);
    const meta = await res.json();
    if (meta.kind !== 'train') throw new Error(`${id}: not a train pack`);
    if (String(meta.schemaVersion || '1').split('.')[0] !== '1') throw new Error(`${id}: unsupported schema ${meta.schemaVersion}`);
    const gltf = await new GLTFLoader().loadAsync(`${url}/${meta.files.model}`);
    gltf.scene.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { meta, scene: gltf.scene, far: standIn(gltf.scene, meta) };
  })());
  const { meta, scene, far } = await packCache.get(id);
  const model = scene.clone(true);
  model.rotation.y = Math.PI / 2; // +Z forward -> +X forward
  return buildPackVehicle(meta, model, far);
}

/** Everything the pack loader works out from a loaded model: usable apart from it, so the tests
 *  can run it in Node on a stub scene graph. `far` is the pack's lighter stand-in (`standIn`),
 *  if it has one: the meshes main.js swaps in beyond FAR_M. */
export function buildPackVehicle(meta, model, far) {
  const v = new THREE.Group();
  v.add(model);
  if (far) {
    const lod = v.userData.far = new THREE.Group();
    for (const { geometry, material } of far) { const m = new THREE.Mesh(geometry, material); m.castShadow = true; lod.add(m); }
    lod.rotation.y = Math.PI / 2; lod.visible = false;
    v.add(lod);
  }
  v.userData.length = meta.train?.lengthM
    ?? new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).x;
  v.userData.meta = meta;
  v.userData.wheels = (meta.train?.wheelsets || [])
    .map(w => ({ name: w.node, node: model.getObjectByName(w.node), radius: w.radiusM, angle: 0 }))
    .filter(w => w.node && w.radius > 0);
  // Steam running gear (see generators/INSTRUCTIONS.md): rods are driven from a wheelset's angle.
  v.userData.rods = (meta.train?.rods || []).map(r => {
    const node = model.getObjectByName(r.node), wheel = v.userData.wheels.find(w => w.name === r.wheelset);
    if (!node || !wheel) return null;
    const crosshead = r.crosshead ? model.getObjectByName(r.crosshead) : null;
    const link = r.link ? model.getObjectByName(r.link) : null;
    if (r.type === 'rocking' && !link) return null;
    return { ...r, node, wheel, crosshead, link, rest: node.position.clone(), crossRest: crosshead?.position.clone() };
  }).filter(Boolean);
  // Parts that follow the track by themselves (see "Parts that swing on curves" in the instructions).
  const t = meta.train || {};
  v.userData.model = model;
  v.userData.restsOn = t.restsOnZM || null;
  v.userData.trucks = (t.trucks || []).map(tr => ({
    name: tr.name, zf: tr.restsOnZM[0], zr: tr.restsOnZM[1],
    nodes: tr.nodes.map(n => model.getObjectByName(n)).filter(Boolean).map(node => {
      node.rotation.order = 'YXZ';              // swing about the vertical after spinning about the axle
      return { node, rest: node.position.clone() };
    }),
  }));
  // What moves in for narrow gauge (see "Wheels that change gauge" in the instructions): `hand` +1
  // for a part on the +X side, `rest` its X as built (standard gauge), `z` where along the vehicle it is.
  const gaugeParts = Array.isArray(t.gaugeParts) ? t.gaugeParts : [];
  if (t.gaugeParts !== undefined && !Array.isArray(t.gaugeParts)) console.warn(`${meta.id}: gauge parts left out: gaugeParts is not a list`);
  if (t.gaugesM) v.userData.sliders = [
    ...(t.wheelsets || []).flatMap(w => [[`${w.node}_l`, 1, w.zM], [`${w.node}_r`, -1, w.zM]]),
    ...gaugeParts.map(p => [p.node, p.side === 'l' ? 1 : -1, p.zM]),
  ].map(([name, hand, z]) => ({ node: model.getObjectByName(name), hand, z })).filter(p => p.node)
    .map(p => ({ ...p, rest: p.node.position.x }));
  // A crane's moving parts (see "Cranes" in the instructions); main.js works them.
  if (t.crane) {
    const slew = model.getObjectByName(t.crane.slew), jib = model.getObjectByName(t.crane.jib);
    if (slew && jib) v.userData.crane = { slew, jib };
  }
  // Machine parts (see "Machine parts" in the instructions): nodes that spin, rock or slide
  // with the engine's machine state. The list is checked as a whole, once: a list that is not
  // a list means no parts, a node named twice keeps its first entry, and anything wrong, or
  // anything naming a node the wheels, rods, crane or gauge changing already own, is left out with one warning;
  // the vehicle still loads and runs, and nothing throws.
  {
    const { parts, problems } = takeMoving(t.moving, [
      ...(t.wheelsets || []).map(w => w.node),
      ...(t.rods || []).flatMap(r => [r.node, r.crosshead, r.link]),
      ...(t.crane ? [t.crane.slew, t.crane.jib] : []),
      ...(t.tip ? [t.tip.node] : []),
      ...gaugeParts.map(p => p.node),
    ].filter(Boolean));
    if (problems.length) console.warn(`${meta.id}: moving parts left out: ${problems.join('; ')}`);
    v.userData.moving = parts.flatMap(p => {
      const node = model.getObjectByName(p.node);
      if (!node) { console.warn(`${meta.id}: machine part ${p.node} left out: its node is not in the model`); return []; }
      return [{ ...p, node, rest: node.position.clone(), run: 0, at: 0 }];
    });
  }
  {
    const { lamps, problems } = takeLamps(t);
    if (problems.length) console.warn(`${meta.id}: lamps left out: ${problems.join('; ')}`);
    v.userData.lampSpec = lamps;
    // A rigid mount independent of the wheels, rods and other moving truck parts.
    for (const tr of v.userData.trucks) if (tr.name && lamps.some(l => l.truck === tr.name)) {
      tr.lampFrame = new THREE.Group();
      v.add(tr.lampFrame);
    }
  }
  // Machine-lit materials (see "Materials that glow with the machine" in the instructions): a
  // glow names a direct child of the model root; the engine clones its meshes' materials once per
  // target and vehicle, clears the clones' names so Sky does not turn them up by name, sets their
  // emissive colour once, and drives emissiveIntensity each frame from the named state. A faulty
  // entry warns and is left out; valid siblings still load and run, and nothing throws.
  {
    const { glows, problems } = takeGlows(t.glows);
    if (problems.length) console.warn(`${meta.id}: glows left out: ${problems.join('; ')}`);
    const loaded = glows.flatMap(g => {
      const { meshes, problem } = glowTarget(model, g);
      if (problem) { console.warn(`${meta.id}: glow ${g.node} left out: ${problem}`); return []; }
      const hex = parseInt(g.colour.slice(1), 16), clones = new Map();
      const copy = m => {
        if (!clones.has(m)) {
          const c = m.clone();
          c.name = '';
          c.emissive.setHex(hex);
          c.emissiveIntensity = 0;
          clones.set(m, c);
        }
        return clones.get(m);
      };
      for (const mesh of meshes)
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
      // The engine's own record: only the validated glow fields from the manifest, never the
      // manifest entry itself (an extra field such as `sprites` must not clobber runtime data).
      const record = { node: g.node, by: g.by, colour: g.colour };
      if (g.above !== undefined) record.above = g.above;
      if (g.halo !== undefined) record.halo = g.halo;
      return [{ ...record, meshes, level: 0 }];
    });
    if (loaded.length) v.userData.glows = loaded;
  }
  v.userData.exhausts = (t.exhausts || []).map(e => ({ type: e.type || 'steam', at: new THREE.Vector3(...e.positionM), beat: [], idle: 0 }));
  // A pot that tips at a stop that says so (see "Tipping" in generators/INSTRUCTIONS.md).
  const pot = t.tip && model.getObjectByName(t.tip.node);
  if (pot) v.userData.tip = { node: pot, max: THREE.MathUtils.degToRad(t.tip.maxDeg || 90), rim: t.tip.rimM || [0.9, 1.2], load: t.load ? model.getObjectByName(t.load) : null, idle: 0 };
  // One driving wheelset for each engine unit (those a connecting rod turns): each beats for itself.
  const main = v.userData.rods.filter(r => r.type === 'connecting');
  v.userData.drivers = [...new Set(main.map(r => r.wheel))];
  // Cylinder drain cocks, under each end of every cylinder. A cylinder lies beyond its crosshead:
  // the piston rod is a stroke and a gland long, so the covers are about one and three crank
  // radii past the middle of the crosshead's travel.
  v.userData.cocks = main.filter(r => r.crosshead).flatMap(r => {
    const side = r.cylinders === 'behind' ? -1 : 1, R = r.crankRadiusM;
    const mid = r.axleZM + side * Math.sqrt(Math.max(r.lengthM ** 2 - (r.axleYM - r.rest.y) ** 2, 0));
    return [R + 0.5, 3 * R + 0.3].map(d => ({ rod: r, z: mid + side * d, side, out: Math.sign(r.crossRest.x) || 1 }));
  });
  return v;
}

/**
 * Release a vehicle's glow resources when it is permanently removed from the scene: its halo
 * sprites leave their meshes, each entry's private halo material is disposed (never Sky's shared
 * radial texture), and the cloned face materials on its glow target meshes are disposed. Shared
 * originals, another vehicle's clones and the pack's dark stand-in materials are left alone.
 */
export function disposeVehicle(v) {
  const glows = v?.userData?.glows;
  if (!glows) return;
  const materials = new Set();
  for (const g of glows) {
    if (g.sprites) { for (const s of g.sprites) s.removeFromParent(); g.sprites = null; }
    if (g.haloLook) { g.haloLook.dispose(); g.haloLook = null; }
    for (const mesh of g.meshes || []) for (const m of [].concat(mesh.material || [])) {
      if (m) materials.add(m);
    }
  }
  for (const m of materials) m.dispose();
}

// A crank pin at radius R, built at angle `phaseRad`, sits at (y, z) = (-R sin a, R cos a) from its
// axle once the wheel has turned so that its pin angle is a.
function moveRod(r) {
  const R = r.crankRadiusM, p0 = r.phaseRad || 0, a = r.wheel.angle + p0;
  if (r.type === 'connecting') {
    // Small end slides level with the crosshead; big end follows the crank pin.
    const pinY = r.axleYM - R * Math.sin(a), pinZ = r.axleZM + R * Math.cos(a);
    // The cylinders, and so the crosshead, are ahead (+Z) of the axle unless the pack says "behind".
    const side = r.cylinders === 'behind' ? -1 : 1;
    const z = h => side * Math.sqrt(Math.max(r.lengthM * r.lengthM - h * h, 0));
    const zc = pinZ + z(pinY - r.rest.y);
    const zc0 = r.axleZM + R * Math.cos(p0) + z(r.axleYM - R * Math.sin(p0) - r.rest.y);
    r.node.position.z = r.rest.z + (zc - zc0);
    r.node.rotation.x = Math.atan2(side * (pinY - r.rest.y), side * (zc - pinZ));
    if (r.crosshead) r.crosshead.position.z = r.crossZ = r.crossRest.z + (zc - zc0);
  } else if (r.type === 'rocking') {
    // Valve gear: the rod runs from a pin on the wheel to the foot of a link that swings about
    // its own pivot. The foot is where a circle round the pivot meets a circle round the pin.
    const pinY = r.axleYM - R * Math.sin(a), pinZ = r.axleZM + R * Math.cos(a);
    const P = r.link.position, alpha = (y, z) => Math.atan2(z - P.z, y - P.y);
    if (r.reach === undefined) {     // worked out once, from the gear as built
      const pin0Y = r.axleYM - R * Math.sin(p0), pin0Z = r.axleZM + R * Math.cos(p0);
      r.reach = Math.hypot(r.rest.y - P.y, r.rest.z - P.z);
      r.hand = Math.sign((pin0Y - P.y) * (r.rest.z - P.z) - (pin0Z - P.z) * (r.rest.y - P.y)) || 1;
      r.alpha0 = alpha(r.rest.y, r.rest.z);
    }
    const dy = pinY - P.y, dz = pinZ - P.z, D = Math.hypot(dy, dz);
    const along = (r.reach * r.reach - r.lengthM * r.lengthM + D * D) / (2 * D);
    const out = r.hand * Math.sqrt(Math.max(r.reach * r.reach - along * along, 0));
    const fy = P.y + (dy * along - dz * out) / D, fz = P.z + (dz * along + dy * out) / D;
    r.node.position.y = fy; r.node.position.z = fz;
    r.node.rotation.x = Math.atan2(pinY - fy, fz - pinZ);
    r.link.rotation.x = alpha(fy, fz) - r.alpha0;
  } else {                           // coupling rod: stays level, carried round by the pins
    r.node.position.y = r.rest.y - R * (Math.sin(a) - Math.sin(p0));
    r.node.position.z = r.rest.z + R * (Math.cos(a) - Math.cos(p0));
  }
}

const CRUISE = 22;        // m/s, about 80 km/h
const DWELL = 14;         // seconds standing at a stop
const TABLE_TURN_S = 14;  // half a turn of a turntable the player works
// At a stop that tips (`tips: 'left' | 'right'` on the layout's stop) each pot in turn goes over
// in TIP_TURN seconds, pours for TIP_POUR and comes back; one starts every TIP_NEXT seconds.
const TIP_WAIT = 3, TIP_NEXT = 2.5, TIP_TURN = 5, TIP_POUR = 6;
const POUR = new THREE.MeshBasicMaterial({ color: 0xffa53a, fog: false, toneMapped: false });
// What is poured runs on down the face of the tip at RUN_SPEED and cools there for RUN_COOL
// seconds: a glowing ribbon laid on whatever the stop's own model has under it, found by
// dropping a line every RUN_STEP metres out from the track, up to RUN_FAR away.
const RUN_SPEED = 2.2, RUN_COOL = 40, RUN_STEP = 1.3, RUN_FAR = 28;
const RUN_HOT = new THREE.Color(0xffa53a), RUN_COLD = new THREE.Color(0x4a1206), DOWN = new THREE.Vector3(0, -1, 0);
const SERVICE_BRAKE = 0.45;
const AHEAD = 1500;       // how far ahead of the engine the route is worked out, metres
const BEHIND = 60;        // and how far behind the last vehicle
const ease = x => x * x * (3 - 2 * x);
const hash = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const HURRY = 40;         // m/s, 144 km/h: the breakdown crane on its way to a train in trouble, whatever its own top speed
const HURRY_PUSH = 1.2;   // m/s²: how smartly it gets away, and pulls up for a curve
const HURRY_STOP = 1.5;   // m/s²: and pulls up at a signal or the wreck
const HURRY_CURVE = 2.8;  // and how many times a curve's limit it takes it at (it cannot come off)
// The crane's rocket (the user, 2026-12-27: "a single use rocket boost (per journey) along a straightish
// stretch would be hilarious"): lit once on each errand, where the road ahead is clear and near enough straight.
export const ROCKET = 75; // m/s, 270 km/h: what it makes under the rocket
const ROCKET_PUSH = 5;    // m/s²: how it gets there, and how it pulls up again after
const ROCKET_RUN = 450;   // m of clear, straightish road ahead before it is lit
const ROCKET_BURN = 20;   // s the rocket burns for, all told
export const WRECK_SPEED = 28;     // m/s: off the rails faster than this is an accident on any curve, however gentle
const OWN_TRACK = 600;    // m: how much further round the crane will go to stand beside a wreck and not behind it
const KEEP = 6;           // m: how near a train may come to the tail of one it is let into the same section with (`follows`)
const SHORT = 14;         // m: how near the crane draws up to a train in trouble on its own track
const ABEAM = 7.5;        // two tracks side by side are closer than this, m

export class Train {
  constructor(track, vehicles, stops = []) {
    this.track = track;
    this.vehicles = vehicles;
    // The gauges each vehicle can be set to, and the one it is set to: `place` sets it for the track it is stood on.
    for (const { userData: u } of vehicles) { u.can ??= canSet(u.meta); u.gauge ??= u.can[0]; u.slide ??= u.gauge === 'narrow' ? 1 : 0; }
    this.stops = stops;
    this.service = vehicles[0].userData.meta?.train?.service || 'passenger';
    this.group = new THREE.Group();
    // The train remembers the stretch of line it is on as a list of segments, `path`, and `s`
    // is how far its front has come along that list (it only has meaning against the path).
    this.path = [];
    this.s = 0;
    this.speed = 0;      // m/s, negative when reversing
    this.auto = true;    // the auto-driver runs the timetable; manual hands over the regulator
    this.throttle = 0;   // manual: 0..1
    this.brake = 0;      // manual: 0..1
    this.dir = 1;        // manual: reverser, +1 / -1
    this.machine = null; // the engine's machine state { revs, draught } (src/drive.js), after the first update
    this.dwell = 0;
    this.served = null;  // the stop we last called at, ignored until we have left it
    this.servedS = 0;    // where on our route we called at it
    this.status = '';
    this.trailT = 0;           // weight of everything behind the engine, tonnes
    this._measure();
    this._a = {}; this._b = {};
    this._m = new THREE.Matrix4(); this._x = new THREE.Vector3(); this._z = new THREE.Vector3(); this._y = new THREE.Vector3();
    this._p = new THREE.Vector3(); this._q = new THREE.Vector3(); this._r = new THREE.Vector3();
    this.claims = new Set();   // blocks set for this train that it has yet to enter
    this.owned = new Set();    // every block this train holds, entered or not
    this.behind = new Set();   // blocks taken behind the tail while the player backs the train
    this.hasDriven = false;    // latched even during a warp, before Sky sees the train
    this.waits = null;         // an engine that waits to be taken out: the service that brings it home again (a layout train's `waits`)
    this.parked = false;       // and whether it is standing there now, until the player takes the regulator
    this.waiting = false;      // standing at a signal
    this.danger = false;       // the player is passing a signal at danger (`passDanger`): no protection, 15 mph, until clear road again
    this.dangerIn = new Set(); // the sections gone into that way
    this.callsMade = 0;        // station calls so far: a line of its own is taken after every so many (see layout `high`)
    this.express = false;      // driven flat out: takes a fast line where there is one
    this.derailed = null;      // after an accident (see _wreck)
    this.outer = false;        // keeps to the outer line when it has the choice (the breakdown crane)
    this.toShed = false;       // a light engine making for the turntable (see yard.js)
    this.home = false;         // stays at its stop until sent on an errand
    this.engine = null;        // the leading engine's figures (src/roster.js); null runs a middling default
    this.unsignalled = false;  // yard stock: it neither asks for blocks nor holds any (src/shunt.js)
    this.picked = 0;           // how many vehicles at the tail were coupled on plain track (src/wagons.js): what is set down first
    this.tows = [];            // the cuts of wagons coupled to it (kept by the yard, src/shunt.js); they hold no block of their own
    this.held = null;          // set to a status line, the train stays at the stop it is calling at (a yard at work on it)
    this.onCall = null;        // stop => {...}: told when the train comes to a stand at a stop
    this.overdrive = false;    // the player has the engine working beyond its figures
    this.settle = null;        // (vehicle, length, how far over) => lay a derailed vehicle where the ground is dug out (src/shed-look.js)
    this.groundY = null;       // (x, z) => height of the land, so a derailed train can lie on it
    this.errand = null;        // { train, pos, stop, arrived }: go and stand abeam of a train in trouble
    this.follows = null;       // a train standing in the section this one is in too (the breakdown crane, at an engine shed's pit: set by src/yard.js): it keeps clear of its tail
    this.accidents = true;     // whether too much speed on a curve derails this train
    this.smoke = null;   // a Smoke pool to draw exhaust into, if the scene has one
    this.heat = 0;       // 0..1: how hard the engine has been worked lately (the fire stays hot after)
    this.pressure = 0.3 + 0.6 * Math.random();   // 0..1 of what lifts the safety valves
    this.blowing = false;                        // the boiler is blowing off through them
    this.ventS = 0;      // seconds of pile steam dropped on a change of hands, still going up
    this.pileLift = false;                       // the pile is lifting the safety valves (src/drive.js)
    this._safety = { open: false, remainingS: 0 };   // its timing: kept here, outside the machine
    this.stood = 20;     // seconds at a stand: long enough and the cylinders want draining
    this.drains = 0;     // metres still to run with the drain cocks open
    this._was = 0;       // last frame's speed, to tell working hard from coasting
  }

  /** Work out where each vehicle rides behind the front, the length over all, and the weight hauled (where vehicles say theirs). */
  _measure() {
    let off = 0;
    for (const v of this.vehicles) {
      v.userData.offset = off + v.userData.length / 2; // centre, measured back from the front
      off += v.userData.length + MEET.gap;
      if (v.parent !== this.group) this.group.add(v);
    }
    this.length = off - MEET.gap;
    const hauled = this.vehicles.slice(1);
    if (hauled.length && hauled.every(v => v.userData.weightT)) this.trailT = hauled.reduce((sum, v) => sum + v.userData.weightT, 0);
    else if (!hauled.length) this.trailT = 0;
  }

  /** Uncouple: the last n vehicles become a train of their own, standing where they are. */
  split(n) {
    const whole = this.length, cut = new Train(this.track, this.vehicles.splice(-n), []);
    this._measure();
    this.picked = Math.max(0, this.picked - n);
    Object.assign(cut, { auto: false, accidents: false, unsignalled: true, service: 'wagons', path: this.path.map(e => ({ ...e })), s: this.s - (whole - cut.length) });
    return cut;
  }

  /** Couple: a train standing buffer to buffer behind this one becomes part of it. */
  join(other) {
    this.vehicles.push(...other.vehicles);
    other.vehicles = [];
    other.group.removeFromParent();
    this._measure();
    // (What has been coupled on may have no rails on the way the train was going to take.)
    if (this._routeFits()) this._extend(); else this.reroute();
  }

  /** Can any vehicle of this train be set to either gauge? */
  get changes() { return this.vehicles.some(v => v.userData.can.length > 1); }

  /** Has a segment rails for every vehicle? `sets`: the gauge each is set to, in order (as they are now, if not given). */
  fits(seg, sets = this._sets()) { return sets.every(g => carries(seg, g)); }

  /** The gauge each vehicle is set to now, in order. */
  _sets() { return this.vehicles.map(v => v.userData.gauge); }

  /** What vehicles set to `sets` are set to once they have crossed a segment (`dir` +1: end 0 to end 1). */
  _crossed(sets, seg, dir) {
    return seg.changer ? sets.map((g, i) => across(g, this.vehicles[i].userData.can, seg, dir)) : sets;
  }

  /** What each vehicle will be set to once off the end of the route: its far end (`way` 1), or the end behind the train (-1). */
  _setsAtEnd(way) {
    return this.vehicles.map(({ userData: u }) => {
      let g = u.gauge;
      for (let i = this._at(this.s - u.offset); this.path[i]; i += way) g = this._over(u, g, this.path[i], way);
      return g;
    });
  }

  /**
   * How far the train may go along its route, ahead (`way` 1) or back (-1), before some vehicle of
   * it runs off rails of the gauge it will be set to there (m; Infinity if none does). What lies
   * beyond the train was laid for all of it (`_onward`), but not what it was stood or coupled on.
   */
  _railsLeft(way) {
    if (!this.path.some(e => e.seg.gauge)) return Infinity;       // (standard track alone: nothing to look for)
    let left = Infinity;
    for (const { userData: u } of this.vehicles) {
      const mid = this.s - u.offset, end = mid + way * u.length / 2;
      let g = u.gauge;
      for (let i = this._at(mid), e; (e = this.path[i]); i += way) {
        if (!carries(e.seg, g)) { left = Math.min(left, way > 0 ? e.s0 - end : end - e.s0 - e.seg.len); break; }
        g = this._over(u, g, e, way);
      }
    }
    return left;
  }

  /** Has the whole route worked out, ahead and behind, rails for every vehicle as it will be set on getting there? */
  _routeFits() { return this._railsLeft(1) === Infinity && this._railsLeft(-1) === Infinity; }

  /** Those of these ways on that have rails for a train set to `sets`: the others are not there for it. */
  _open(conns, sets) {
    const open = conns.filter(c => this.fits(c.seg, sets));
    return open.length < conns.length ? open : conns;
  }

  /**
   * Set every vehicle for the track it stands on, by the route as it lies under the train. Throws
   * a `NoRails` and sets none of them if a vehicle has no rails under some part of it. `where`
   * names the place in the error.
   */
  setOn(where) {
    const { path } = this, from = this._at(0);
    // Set alike at the place the train was put, what is each vehicle set to where its middle stands? On a changer, by which half of it.
    const setAs = start => this.vehicles.map(({ userData: u }) => {
      const mid = this.s - u.offset, at = this._at(mid), way = at < from ? -1 : 1, e = path[at];
      let g = u.can.includes(start) ? start : u.can[0];
      for (let i = from; i !== at; i += way) g = across(g, u.can, path[i].seg, path[i].dir * way);
      return across(g, u.can, e.seg, mid > e.s0 + e.seg.len / 2 ? e.dir : -e.dir);
    });
    // Has it rails from end to end, so set? (What hangs off the end of the line is not asked about.)
    const stands = ({ userData: u }, set) => [1, -1].every(way => {
      const mid = this.s - u.offset, half = u.length / 2;
      let g = set;
      for (let i = this._at(mid), e; (e = path[i]) && (way > 0 ? e.s0 < mid + half : e.s0 + e.seg.len > mid - half); i += way) {
        if (!carries(e.seg, g)) return false;
        g = across(g, u.can, e.seg, e.dir * way);
      }
      return true;
    });
    // The first of these that stands them all: each set standard where it can be, then each narrow where it
    // can be; failing both, each as it can. (So a vehicle that changes, coupled to a narrow-only one on
    // four rails, is set standard beside it, and the two are held to four-rail track though both could run narrow.)
    const ways = Object.keys(GAUGE_M).map(setAs);
    const sets = ways.find(w => this.vehicles.every((v, i) => stands(v, w[i])))
      || this.vehicles.map((v, i) => ways.map(w => w[i]).find(g => stands(v, g)));
    const none = sets.indexOf(undefined);
    if (none >= 0) throw new NoRails(this.vehicles[none].userData.meta?.id || 'vehicle', where);
    this.vehicles.forEach((v, i) => { v.userData.gauge = sets[i]; });
    for (const v of this.vehicles) v.userData.strips = null;      // (put down afresh: it has come on to no strip from anywhere)
    this._change(this.s);        // (and its wheels as far across as the place asks)
  }

  /**
   * Put the front of the train at a place on the line: { seg, d, dir } (see layout.js `locate`), or
   * `on` metres further along its own route. Throws, and leaves the train as it was, if a vehicle
   * has no rails where it would stand (`setOn`).
   */
  place(loc, on = 0) {
    const { path, s } = this;
    this._stand(loc, on);
    try {
      this._lieOn();
      this.setOn(loc.label ? `"${loc.label}"` : `${loc.seg.piece} at ${loc.seg.x.toFixed(0)}, ${loc.seg.y.toFixed(0)} m`);
    } catch (e) { this.path = path; this.s = s; throw e; }
    // On standard track alone the route is left to be worked out at the first update, as the points lie then.
    if (!this.path.some(e => e.seg.gauge)) this._stand(loc, on);
  }

  /** The front of the train is at a place on the line, or `on` metres further, every vehicle set as it is. */
  _stand(loc, on = 0) {
    this.path = [{ seg: loc.seg, dir: loc.dir, s0: -(loc.dir > 0 ? loc.d : loc.seg.len - loc.d) }];
    this.s = on;
  }

  /** Work the route out as far as the train lies and no further: by track with rails for it where there is a choice, but over any there is. */
  _lieOn() {
    const { path } = this, start = this.vehicles.map(({ userData: u }) => setFor(u.can, path[0].seg) ?? u.can[0]);
    const next = (e, way, sets) => {
      const conns = e.seg.ends[e.dir * way > 0 ? 1 : 0];
      return conns.length ? this._onward(conns, way > 0, sets) || this._pick(conns, way > 0, sets) : null;
    };
    let sets = start;
    for (let e = path[0], c; e.s0 + e.seg.len < this.s; e = path.at(-1)) {
      sets = this._crossed(sets, e.seg, e.dir);
      if (!(c = next(e, 1, sets))) break;
      path.push({ seg: c.seg, dir: c.end === 0 ? 1 : -1, s0: e.s0 + e.seg.len });
    }
    sets = start;
    for (let e = path[0], c; e.s0 > this.s - this.length; e = path[0]) {
      sets = this._crossed(sets, e.seg, -e.dir);
      if (!(c = next(e, -1, sets))) break;
      path.unshift({ seg: c.seg, dir: c.end === 1 ? 1 : -1, s0: e.s0 - c.seg.len });
    }
  }

  /** The turntable (a TT96 piece) the whole train is standing on: its entry in the route, or null. */
  onTable() {
    const a = this.path[this._at(this.s - this.length)], b = this.path[this._at(this.s)];
    return a === b && a.seg.piece === 'TT96' && this.s - this.length >= a.s0 - 0.3 && this.s <= a.s0 + a.seg.len + 0.3 ? a : null;
  }

  /** The player turns the table the train stands on, end for end. Gives '' or why not. */
  turnTable() {
    if (this.turning) return '';
    if (!this.onTable()) return 'stand the whole train on a turntable to turn it';
    if (Math.abs(this.speed) > 0.05) return 'stop before turning the table';
    this.auto = false; this.parked = false; this.throttle = 0; this.brake = 1;
    this.turning = { seg: this.onTable().seg, t: 0 };
    return '';
  }

  /** The table turning under the train: it rides round about the table's middle, then stands the other way on the same track. */
  _turn(dt) {
    const u = this.turning, seg = u.seg;
    u.t += dt;
    const k = Math.min(1, u.t / TABLE_TURN_S), phi = Math.PI * k * k * (3 - 2 * k);
    const c = segFrame(seg, seg.len / 2, 1, this._b).pos, cos = Math.cos(phi), sin = Math.sin(phi);
    seg.turned = phi;
    this.group.rotation.y = phi;
    this.group.position.set(c.x - (c.x * cos + c.z * sin), 0, c.z - (-c.x * sin + c.z * cos));
    this.speed = 0; this.status = 'turning on the table';
    if (k < 1) return;
    const e = this.path[this._at(this.s)], front = e.dir > 0 ? this.s - e.s0 : seg.len - (this.s - e.s0);
    for (const b of this.claims) { b.owner = null; this.owned.delete(b); }
    this.claims.clear(); this.behind.clear();
    this._stand({ seg, d: seg.len - front, dir: -e.dir });
    this.served = null; this.dir = 1; this.turning = null;
    seg.turned = 0; seg.turnedBy = ((seg.turnedBy || 0) + Math.PI) % (2 * Math.PI);
    this.group.rotation.y = 0; this.group.position.set(0, 0, 0);
    this._extend();
  }

  /**
   * Which way to go where the line divides: the player's setting for those points, or on
   * "auto" the route to a stop this train serves. This only plans the route; the points are
   * moved when the train is given the block (see `_signals`).
   */
  _pick(conns, ahead, sets) {
    if (conns.length === 1) return conns[0];
    // Wagons coupled to a driven train go the way it goes (`towedBy`, set by the yard): the leg its
    // own route runs over, whatever the points would have a train running by itself do.
    if (this.towedBy) { const c = conns.find(c => this.towedBy.path.some(e => e.seg === c.seg)); if (c) return c; }
    const sw = conns[0].seg.sw;
    let leg = sw.state;
    // (Under the player's hand an engine off shed goes where the points lie, like any other.)
    if (ahead && this.toShed && this.auto && sw.toShed) return conns.find(c => c.seg.leg === sw.toShed) || conns[0];   // going on shed
    // (The breakdown crane finds its own way at the points of a through engine shed, however the player left them: to a train at the pit.)
    if (ahead && sw.through && this.hurrying) leg = this._errandLeg(conns);
    // Set by hand: but the auto-driver will not be sent up a siding to stand at the buffers for ever.
    else if (sw.mode !== 'auto') leg = (sw.dead === sw.mode || (sw.trail && sw.mode === 'branch')) && this.auto && ahead ? (sw.mode === 'branch' ? 'straight' : 'branch') : sw.mode;
    // A way in only: its branch leads on to another line against its traffic. But a train driven
    // against the traffic of its own line is let off it there, on to a line worked either way.
    else if (ahead && sw.trail) leg = sw.escape && !this.auto ? 'branch' : 'straight';
    else if (ahead && this.errand && !this.errand.arrived) leg = this._errandLeg(conns);
    else if (ahead && sw.high?.[this.service] && !this.express && !this.outer && this.callsMade % sw.high[this.service] === 0) leg = 'branch';
    else if (ahead && sw.fast) leg = this.express || this.outer || this._outerService() ? 'branch' : 'straight';
    else if (ahead && sw.rejoin) leg = this.express || this.outer || this.service === 'trip' || this._outerService() ? 'straight' : 'branch';   // a trip to the yard stays on the outer line
    else if (ahead) {
      let best = Infinity;
      leg = 'straight';
      for (const c of conns) {
        const d = this._stopBeyond(c, sets);
        if (d < best - 1) { best = d; leg = c.seg.leg; }
      }
    }
    return conns.find(c => c.seg.leg === leg) || conns[0];
  }

  /** Does this train's service live on the outer line (layout `outerServices`)? */
  _outerService() { return !!this.track.layout?.outerServices?.includes(this.usual || this.service); }

  /** On its way to a train in trouble: it makes haste, and the sections that train holds do not stop it. */
  get hurrying() { return !!this.errand && !this.errand.arrived && this.auto; }

  /** Under its rocket: from the lighting of it until it is back down to its hurrying speed. */
  get rocketing() { return this.hurrying && !!this.errand.rocket && !this.errand.rocket.done; }

  /** How far the road ahead is clear and near enough straight for the rocket (m). */
  _clearRun() {
    let run = Math.min(this._red, AHEAD);
    for (let i = this._at(this.s); i < this.path.length; i++) {
      const e = this.path[i], d = Math.max(0, e.s0 - this.s);
      if (d > run) break;
      if (e.seg.old || e.seg.piece === 'TT96' || (limited(e.seg) && curveLimit(e.seg) * HURRY_CURVE < ROCKET * 0.6)) { run = d; break; }
    }
    const last = this.path.at(-1);
    return Math.min(run, last.s0 + last.seg.len - this.s);
  }

  /** On an errand: how far it has still to run to reach the train in trouble by the way it will take (m), or null if no way is found. */
  errandDistance() {
    if (!this.errand) return null;
    if (this.errand.arrived) return 0;
    const near = this._abeam();
    if (near !== null) return Math.max(0, near);
    const e = this.path.at(-1), r = this._seek({ seg: e.seg, end: e.dir > 0 ? 0 : 1 }, e.s0 - (this.s - this.length / 2), 0);
    return r ? r.d : null;
  }

  /** On an errand: the way at these points that comes abeam of the train in trouble, on a track it is not blocking. */
  _errandLeg(conns) {
    let best = null;
    for (const c of conns) {
      const r = this._seek(c, 0, 0);
      if (r && (!best || (r.ok && !best.ok) || (r.ok === best.ok && r.d < best.d))) best = { ...r, leg: c.seg.leg };
    }
    return best?.leg || 'straight';
  }

  /**
   * The shortest way on through a connection to the train in trouble, trying both ways at every
   * points it meets toe first (but not the branch of a way in only, which `_pick` never takes):
   * { ok, d } where it comes abeam or on to the wreck's own track, or null if no way does.
   */
  _seek(conn, gone) {
    const { pos, train } = this.errand, far = Math.max(5000, (this.track.lapM || 0) * 1.1);       // as far as once round
    const sets = this._sets(), seen = new Set(), q = [[gone, conn.seg, conn.end]];           // kept furthest first: the nearest is popped
    let own = null;
    while (q.length) {
      const [d, seg, end] = q.pop(), key = seg.i * 2 + end;
      if (own && d >= own.d) return own;
      if (seen.has(key) || d > far) continue;
      seen.add(key);
      // (The train in trouble's own track will do: the crane draws up short of it. But there it stands a train's length
      // from the engine, so the track beside it is taken unless that is `OWN_TRACK` further round.)
      if (blockFor(seg)?.owner === train && train.path.some(e => e.seg === seg && e.s0 <= train.s && e.s0 + e.seg.len >= train.s - train.length)) { if (!own || d + OWN_TRACK < own.d) own = { ok: true, d: d + OWN_TRACK }; continue; }
      const p = segFrame(seg, end === 0 ? 0 : seg.len, 1, this._b).pos;
      if (Math.hypot(p.x - pos.x, p.z - pos.z) < ABEAM) return { ok: true, d };       // (nearer than any way on to its own track, or that was returned above)
      let on = this._open(seg.ends[end === 0 ? 1 : 0], sets);
      if (on[0]?.seg.piece === 'yard') continue;                        // (not over an engine shed's turntable)
      if (on.length > 1 && on[0].seg.sw?.trail) on = on.filter(c => c.seg.leg === 'straight');
      for (const c of on) {
        const nd = d + seg.len;
        let i = q.length;
        while (i > 0 && q[i - 1][0] < nd) i--;
        q.splice(i, 0, [nd, c.seg, c.end]);
      }
    }
    return own;
  }

  /** On an errand: how far on the middle of this train comes abeam of the train in trouble, or null if its route never does. */
  _abeam() {
    const mid = this.s - this.length / 2, { pos } = this.errand;
    let best = null, near = ABEAM;
    for (let i = this._at(mid); i < this.path.length; i++) {
      const e = this.path[i], p = segFrame(e.seg, e.dir > 0 ? 0 : e.seg.len, 1, this._b).pos;
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < near) { near = d; best = e.s0 - mid; } else if (best !== null && d > ABEAM * 3) break;
      // On the train in trouble's own track: up to SHORT of its nearer end, and no nearer.
      const t = this.errand.train, on = t.path.find(x => x.seg === e.seg && x.s0 <= t.s && x.s0 + x.seg.len >= t.s - t.length);
      if (on) {
        // Where the train lies in this piece, measured from the end we come in by.
        const len = e.seg.len, a = Math.max(on.s0, t.s - t.length) - on.s0, b = Math.min(on.s0 + len, t.s) - on.s0;
        const lo = on.dir > 0 ? a : len - b, hi = on.dir > 0 ? b : len - a, same = e.dir === on.dir;
        const nearEnd = e.dir > 0 ? lo : len - hi;
        // (Meeting it head on, what it slid on by is allowed for too.)
        return e.s0 + nearEnd - SHORT - (same ? 0 : Math.abs(t.derailed?.slide || 0)) - this.s;
      }
    }
    return best;
  }

  /** On an errand: the pieces of its route it will stand on where `_abeam` has it stop (none if its route never comes there). */
  _placeAbeam() {
    const d = this._abeam();
    return d === null ? [] : this.path.slice(this._at(this.s + d - this.length), this._at(this.s + d) + 1).map(e => e.seg);
  }

  /** Distance to the first stop this train serves going on through a connection, by whichever way at further points is nearer. */
  _stopBeyond(conn, sets, reach = 1200, gone = 0, depth = 0) {
    let { seg, end } = conn;
    while (gone < reach) {
      for (const st of seg.stops) if (st.serves.includes(this.service)) return gone + (end === 0 ? st.d : seg.len - st.d);
      gone += seg.len;
      sets = this._crossed(sets, seg, end === 0 ? 1 : -1);
      const on = this._open(seg.ends[end === 0 ? 1 : 0], sets);
      if (!on.length || on[0].seg.piece === 'yard') break;            // (an engine shed's turntable is no way to a stop)
      if (on.length > 1 && depth < 4) return Math.min(...on.map(c => this._stopBeyond(c, sets, reach, gone, depth + 1)));
      ({ seg, end } = on.find(c => c.seg.leg === c.seg.sw?.state) || on[0]);
    }
    return Infinity;
  }

  /**
   * Which way the route goes on through these connections (`_pick`), or null if there is none.
   * Track without rails for every vehicle, as `sets` has them on arriving there, is not there for
   * this train. At points the auto-driver takes the other leg; a train in the player's hand goes
   * where the lever is thrown, so if that is to a leg it has no rails for, the way ends there.
   */
  _onward(conns, ahead, sets) {
    const open = this._open(conns, sets), mode = conns.length > 1 ? conns[0].seg.sw.mode : 'auto';
    if (!open.length || (open !== conns && !this.auto && mode !== 'auto' && !open.some(c => c.seg.leg === mode))) return null;
    return this._pick(open, ahead, sets);
  }

  /** Keep the path covering from behind the train to well ahead of it. */
  _extend() {
    const path = this.path, front = this.s + AHEAD, back = this.s - this.length - (this.backing ? 260 : BEHIND);
    let sets = null;             // what each vehicle is set to on arriving at the end of the path
    for (let e = path.at(-1); e.s0 + e.seg.len < front; e = path.at(-1)) {
      const conns = e.seg.ends[e.dir > 0 ? 1 : 0];
      if (!conns.length) break;                                  // end of the line
      sets = sets ? this._crossed(sets, e.seg, e.dir) : this._setsAtEnd(1);
      const c = this._onward(conns, true, sets);
      if (!c) break;                                             // or of this train's rails
      path.push({ seg: c.seg, dir: c.end === 0 ? 1 : -1, s0: e.s0 + e.seg.len });
    }
    sets = null;
    for (let e = path[0]; e.s0 > back; e = path[0]) {
      const conns = e.seg.ends[e.dir > 0 ? 0 : 1];
      if (!conns.length) break;
      sets = sets ? this._crossed(sets, e.seg, -e.dir) : this._setsAtEnd(-1);
      // (What the train stands on is its way back, rails for all of it or not: a vehicle coupled on behind may be on track the others cannot follow it to.)
      const c = this._onward(conns, false, sets) || (e.s0 > this.s - this.length ? this._pick(conns, false, sets) : null);
      if (!c) break;
      path.unshift({ seg: c.seg, dir: c.end === 1 ? 1 : -1, s0: e.s0 - c.seg.len });
    }
    while (path.length > 1 && path[0].s0 + path[0].seg.len < back - 200) path.shift();
    while (path.length > 1 && path.at(-1).s0 > front + 400) path.pop();
  }

  /** Index of the path entry holding distance s (the nearest entry if s is off either end). */
  _at(s) {
    const path = this.path;
    let lo = 0, hi = path.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (path[mid].s0 <= s) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /** Position and orientation on the train's own route at distance s (the front is at this.s). */
  frameAt(s, out = {}) {
    const e = this.path[this._at(s)];
    const d = THREE.MathUtils.clamp(s - e.s0, 0, e.seg.len);
    return segFrame(e.seg, e.dir > 0 ? d : e.seg.len - d, e.dir, out);
  }

  /**
   * Where another train lies on this one's route: { from, to, same }, the stretch of `path` it stands on in
   * this train's own metres (the front of this train is at `s`, its tail at `s - length`), and whether it
   * faces the same way along it; null if none of it is on this route. (Wagons to be coupled, src/wagons.js.)
   */
  spanOf(other) {
    const lo = other.s - other.length, hi = other.s, on = new Map();
    for (const x of other.path) if (x.s0 <= hi && x.s0 + x.seg.len >= lo) on.set(x.seg, x);
    let from = Infinity, to = -Infinity, same = true;
    for (const e of this.path) {
      const x = on.get(e.seg);
      if (!x) continue;
      const a = Math.max(lo, x.s0) - x.s0, b = Math.min(hi, x.s0 + x.seg.len) - x.s0, fwd = x.dir === e.dir;
      from = Math.min(from, e.s0 + (fwd ? a : e.seg.len - b)); to = Math.max(to, e.s0 + (fwd ? b : e.seg.len - a)); same = fwd;
    }
    return to >= from ? { from, to, same } : null;
  }

  /** Standing wagons ahead on this train's route, within the distance it asks for signals in: { d, cut }, how far it may still go (`MEET.standOff` short of them), or null. */
  _wagonsAhead() {
    const need = this.speed * this.speed / (2 * SERVICE_BRAKE * 0.8) + 150;
    let best = null;
    for (let i = this._at(this.s); i < this.path.length && this.path[i].s0 - this.s < need; i++) {
      for (const cut of this.path[i].seg.wagons || []) {
        const span = this.spanOf(cut);
        if (!span || span.to <= this.s) continue;          // (behind the front: none of its business)
        const d = span.from - this.s - MEET.standOff;
        if (!best || d < best.d) best = { d, cut };
      }
    }
    return best;
  }

  /** The segments under the train, from its tail to its front. */
  standsOn() { return this.path.slice(this._at(this.s - this.length), this._at(this.s) + 1).map(e => e.seg); }

  /** Could the breakdown crane come to this train? Not if any of it is on narrow-only track. */
  get inCranesReach() { return this.standsOn().every(craneReaches); }

  /** Is any part of the train standing on these points? */
  occupies(sw) {
    for (let i = this._at(this.s - this.length); i < this.path.length && this.path[i].s0 <= this.s; i++) {
      if (this.path[i].seg.sw === sw) return true;
    }
    return false;
  }

  /** The next points the train will meet toe-first, and how far ahead they are. */
  nextPoints() {
    // With the reverser back under the player's hand, they are the points behind the tail.
    if (!this.auto && this.dir < 0) {
      for (let i = this._at(this.s - this.length); i >= 0; i--) {
        const e = this.path[i], conns = e.seg.ends[e.dir > 0 ? 0 : 1];
        if (conns.length > 1) return { sw: conns[0].seg.sw, distance: this.s - this.length - e.s0, leg: this.path[i - 1]?.seg.leg || conns[0].seg.sw.state };
      }
      return null;
    }
    for (let i = this._at(this.s); i < this.path.length; i++) {
      const e = this.path[i], conns = e.seg.ends[e.dir > 0 ? 1 : 0];
      if (conns.length > 1) return { sw: conns[0].seg.sw, distance: e.s0 + e.seg.len - this.s, leg: this.path[i + 1]?.seg.leg || conns[0].seg.sw.state };
    }
    return null;
  }

  /** The next signal the train will pass, and how far off it is: { signal, distance }, or null. */
  nextSignal() {
    for (let i = this._at(this.s); i < this.path.length; i++) {
      const e = this.path[i], sig = e.dir === e.seg.fwd ? e.seg.sig : e.seg.sigBack;
      if (!sig) continue;
      const distance = e.s0 + e.seg.len - 4 - sig.back - this.s;
      if (distance > -2) return { signal: sig, distance };
    }
    return null;
  }

  /** Forget the route worked out beyond the train, after points have been changed. */
  reroute() {
    this.path = this.path.filter(e => e.s0 <= this.s && e.s0 + e.seg.len >= this.s - this.length);
    for (const b of this.claims) { b.owner = null; this.owned.delete(b); }   // hand back what was set for the old route
    this.claims.clear();
    this._extend();
  }

  /** The next stop this kind of train calls at on its route, and how far its stopping point is ahead. */
  nextStop() {
    if (this.errand) {
      const d = this.errand.arrived ? null : this._abeam();
      return d === null || d < -3 ? null : { stop: this.errand.stop, distance: d };
    }
    const mid = this.s - this.length / 2;
    let best = null;
    // (From the piece behind the train's middle: a stop's mark is at the start of its piece, which
    // is that piece's far end to a train running against the way the line is laid, and "a touch
    // past the mark" is then already on the next piece.)
    for (let i = Math.max(0, this._at(mid) - 1); i < this.path.length; i++) {
      const e = this.path[i];
      if (best && e.s0 - mid > best.distance) break;
      for (const stop of e.seg.stops) {
        if (!stop.serves.includes(this.service)) continue;
        const d = e.s0 + (e.dir > 0 ? stop.d : e.seg.len - stop.d) - mid;
        if (d < -1.5) continue;                 // a touch past the mark still counts as here
        if (stop === this.served && d < 80 && this.s - this.servedS < 200) continue;   // still standing at it, or just leaving (not: back again a lap later)
        if (!best || d < best.distance) best = { stop, distance: d };
      }
    }
    return best;
  }

  /**
   * How far this train may go behind another that is ahead of it on its route, going the same way (m;
   * Infinity when none of it is): not on to the piece of track its tail stands on, or if this train is
   * on that already, to `KEEP` short of the tail.
   */
  _roomBehind(t) {
    for (let i = this._at(this.s); i < this.path.length; i++) {
      const e = this.path[i], x = t.path.find(x => x.seg === e.seg && x.dir === e.dir && x.s0 <= t.s && x.s0 + x.seg.len >= t.s - t.length);
      if (!x) continue;
      const start = e.s0 - this.s, tail = start + Math.max(0, t.s - t.length - x.s0);
      if (tail > -KEEP) return start > 2 ? start - 2 : tail - KEEP;
    }
    return Infinity;
  }

  /** Hold the blocks the train is standing in, and give up those its tail has left. */
  _hold() {
    const here = new Set();
    for (let i = this._at(this.s - this.length); i < this.path.length && this.path[i].s0 <= this.s; i++) {
      const b = blockFor(this.path[i].seg);
      if (b) here.add(b);
    }
    for (const b of here) { b.owner = this; this.owned.add(b); this.claims.delete(b); }
    // A block taken behind in backing is given up like any other once the whole train has backed
    // through it: when none of it is left behind the tail.
    if (this.behind.size) {
      const tail = this._at(this.s - this.length);
      for (const b of this.behind) {
        if (here.has(b)) continue;
        let left = false;
        for (let i = 0; i < tail && !left; i++) left = blockFor(this.path[i].seg) === b;
        if (!left) this.behind.delete(b);
      }
    }
    for (const b of this.owned) {
      if (here.has(b) || this.claims.has(b) || this.behind.has(b)) continue;
      if (b.owner === this) b.owner = null;
      this.owned.delete(b);
    }
  }

  /**
   * Backing under the player's hand: the blocks behind the tail are asked for as those ahead
   * are, and one that another train holds is as good as a red signal behind. Gives the distance
   * the tail may still go back (Infinity when the road behind is clear). Going forward again
   * gives back what was taken.
   */
  _behind() {
    if (!this.backing) { this.behind.clear(); return Infinity; }
    const path = this.path, tail = this.s - this.length;
    const need = this.speed * this.speed / (2 * SERVICE_BRAKE * 0.8) + 40;
    let i = this._at(tail), cur = blockFor(path[i].seg);
    for (i--; i >= 0; i--) {
      const e = path[i], b = blockFor(e.seg), d = tail - (e.s0 + e.seg.len);
      if (d > need) break;
      if (!b || b === cur) continue;
      if (b.owner !== this) {
        // Points go with the section beyond them, as they do ahead: a train backing out of a
        // siding waits there for the line to be clear, and never stands holding the points
        // against a train that already has the section up to them.
        const want = [[b, e.seg]];
        for (let j = i - 1; b.kind === 'points' && j >= 0; j--) {
          const nb = blockFor(path[j].seg);
          if (!nb) break;
          if (want.some(w => w[0] === nb)) continue;
          if (nb.owner !== this) want.push([nb, path[j].seg]);
          if (nb.kind !== 'points') break;
        }
        const other = want.find(w => w[0].owner)?.[0].owner;
        if (other) { this._blocker = other; return d - 10; }
        for (const [x, seg] of want) {
          if (x.kind === 'points') {
            for (let j = path.findIndex(p => p.seg === seg); j >= 0 && blockFor(path[j].seg) === x; j--) if (x.sw && path[j].seg.sw === x.sw) { x.sw.state = path[j].seg.leg; break; }
          }
          x.owner = this; this.owned.add(x); this.behind.add(x);
        }
      }
      cur = b;
    }
    return Infinity;
  }

  /**
   * Look at the signals ahead. Blocks within braking distance are asked for; one that cannot
   * be had is a red signal, and the distance to the stopping point before it is returned
   * (Infinity when the road is clear). Points are taken together with the section beyond them,
   * and are set for this train as it gets them.
   */
  _signals() {
    const path = this.path;
    if (this.auto) this.danger = false;
    let passed = false;
    // Ask only as far as the train is about to run: not past a stop it will call at, and
    // nothing while it stands there, so the points beyond stay free for a train overtaking.
    let need = this.speed * this.speed / (2 * SERVICE_BRAKE * 0.8) + 150;
    if (this.backing && !this.tows.length) need = 0;   // (backing under the player's hand, it is not about to run on to anything ahead; but see `update` on wagons)
    if (this.auto) {
      const call = this.dwell > 0 ? null : this.nextStop();
      if (this.dwell > 0 || this.parked) need = 0;
      else if (call) need = Math.min(need, call.distance + this.length / 2 + 2);
    }
    // Nor past a train it stands in one section with (`follows`): what lies beyond is that train's to ask for. (But on its
    // errand to that train it draws up to it as `_abeam` says.)
    const behind = this.follows && this.auto && this.follows !== this.errand?.train ? this._roomBehind(this.follows) : Infinity;
    need = Math.min(need, behind);
    // (Track with no blocks is not signalled: a yard, a turntable. Coming off it, the first block ahead is asked for.)
    let i = this._at(this.s), cur = blockFor(path[i].seg);
    for (i++; i < path.length; i++) {
      const e = path[i], b = blockFor(e.seg);
      if (!b || b === cur) continue;
      const d = e.s0 - this.s;
      if (b.owner !== this) {
        if (d > need) break;
        // Points go with whatever lies beyond them, through any further points (a crossover is
        // two sets) to the first plain section, so the train can always clear them.
        const want = [b], into = new Map([[b, i]]);
        if (b.kind === 'points') {
          for (let j = i; j < path.length; j++) {
            const nb = blockFor(path[j].seg);
            if (!nb) break;                            // track with no blocks beyond (a yard): the points alone
            if (into.has(nb)) continue;
            into.set(nb, j);
            if (nb.owner !== this) want.push(nb);
            if (nb.kind !== 'points') break;
          }
        }
        this._blocker = want.find(x => x.owner)?.owner || null;   // whose train shows us the red
        // Standing wagons close a section to a train with its own driver, as a train in it would (src/wagons.js marks it).
        // (To the breakdown crane too, even where the train in trouble holds it: let in, it would stand there when its work is
        // done, shut in by the wagons, and hold the section against the player coming back for them. Its gang walks: `_drive`.)
        const cut = this.auto && want.map(x => (x.wagons?.size ? [...x.wagons][0] : null)).find(Boolean) || null;
        if (cut && (!this._blocker || (this.hurrying && this._blocker === this.errand.train))) this._blocker = cut;
        // The breakdown crane is out (`giveWay`: the sections on its road ahead, and the crane): a train with its own
        // driver takes none of them, and waits at its signal. One already on that road runs on, to clear it.
        if (this.giveWay && this.auto && !this._blocker && this.giveWay.crane.follows !== this && !this.giveWay.road.has(blockFor(path[this._at(this.s)].seg)) && want.some(x => this.giveWay.road.has(x))) this._blocker = this.giveWay.crane;
        // (Short of the signal, which may stand further back than usual: `back` in signals.js.)
        if (this._blocker && this.danger) {
          // Passing at danger: the section is another train's and stays so, and its points lie as that train has them.
          for (const x of want) this.dangerIn.add(x);
          passed = true; cur = b;
          continue;
        }
        // The breakdown crane goes into the sections the train in trouble holds (and no other train's), to work close up.
        if (this._blocker && !cut && this.hurrying && want.every(x => !x.owner || x.owner === this.errand.train)) { cur = b; continue; }
        if (this._blocker) { const p = path[i - 1]; return d - 10 - ((p.dir === p.seg.fwd ? p.seg.sig : p.seg.sigBack)?.back || 0); }
        for (const x of want) {
          x.owner = this; this.claims.add(x); this.owned.add(x);
          x.via = path[into.get(x) - 1].seg;
          if (x.kind === 'points') {             // (a points block may begin with a short piece of plain line)
            for (let j = into.get(x); x.sw && j < path.length && blockFor(path[j].seg) === x; j++) if (path[j].seg.sw === x.sw) { x.sw.state = path[j].seg.leg; break; }
          }
        }
      }
      cur = b;
    }
    // The route ends at a turntable that is turned away (`shut`, set by src/yard.js: what has it):
    // the signal there is at red, whoever asks.
    const end = path.at(-1);
    if (i === path.length && end.dir > 0 && end.seg.shut) {
      const d = end.s0 + end.seg.len - this.s;
      if (d <= need) {
        this._blocker = end.seg.shut;
        if (!this.danger) return d - 10;
        passed = true;
      }
    }
    // Clear road again once the train is out of every section it went into at danger and nothing ahead is held against it.
    if (this.danger && !passed) {
      let on = false;
      for (let j = this._at(this.s - this.length); j < path.length && path[j].s0 <= this.s; j++) if (this.dangerIn.has(blockFor(path[j].seg))) on = true;
      if (!on) { this.danger = false; this.dangerIn.clear(); }
    }
    if (behind < Infinity) this._blocker = this.follows;
    return behind;
  }

  /**
   * The player takes the train past the signal it is held at (a train of its own driver never
   * does). Nothing protects it then: the section ahead is still the other train's, the points
   * lie as that train has them, and it may run into it. It goes at `DANGER_SPEED` at most until
   * it is out of that section with a clear road. Says whether there was a signal to pass.
   */
  passDanger() {
    if (this.auto || this.derailed || !this.waiting || this.backing || !this._blocker) return false;
    this.danger = true;
    return true;
  }

  /**
   * The limit of the line here, for the desk: `now` (m/s) is the slowest curve under the train,
   * or the line's own speed; `next` the first slower one ahead and `nextM` how far off it
   * begins (null when there is none within a kilometre and a half).
   */
  lineLimit() {
    let now = CRUISE, next = null, nextM = 0;
    for (let i = this._at(this.s - this.length); i < this.path.length; i++) {
      const e = this.path[i], d = e.s0 - this.s;
      if (d > AHEAD) break;
      const v = curveLimit(e.seg);
      if (d <= 0) now = Math.min(now, v);
      else if (v < now - 0.3) { next = v; nextM = d; break; }
    }
    return { now, next, nextM };
  }

  /** The fastest the auto-driver may go now so as to be slow enough for every curve ahead. */
  _limit() {
    // (Once the rocket has been lit its brake, as fierce, is kept for the rest of the errand: it has to pull up from that speed.)
    const R = this.hurrying && !!this.errand.rocket, pull = R ? ROCKET_PUSH : HURRY_PUSH, stop = R ? ROCKET_PUSH : this.hurrying ? HURRY_STOP : SERVICE_BRAKE;
    let limit = this.hurrying ? (this.rocketing && this.errand.rocket.t < ROCKET_BURN ? ROCKET : HURRY) : Math.min(CRUISE, this.top * 0.85);
    for (let i = this._at(this.s - this.length); i < this.path.length; i++) {
      const e = this.path[i], d = Math.max(0, e.s0 - this.s);
      if (d > 800) break;
      if (limited(e.seg)) limit = Math.min(limit, this.hurrying ? Math.sqrt((curveLimit(e.seg) * HURRY_CURVE) ** 2 + 2 * pull * 0.8 * d) : Math.sqrt(curveLimit(e.seg) ** 2 + 2 * SERVICE_BRAKE * 0.8 * d));
      if (e.seg.changer && this.changes) limit = Math.min(limit, Math.sqrt(CHANGER_AUTO ** 2 + 2 * SERVICE_BRAKE * 0.8 * d));
    }
    const last = this.path.at(-1), room = Math.min(last.s0 + last.seg.len - this.s, this._railsLeft(1));
    if (room < AHEAD - 1) limit = Math.min(limit, Math.sqrt(2 * stop * 0.8 * Math.max(room - 4, 0)));
    if (this._red < Infinity) limit = Math.min(limit, Math.sqrt(2 * stop * 0.8 * Math.max(this._red, 0)));
    return limit;
  }

  /**
   * An accident: the train leaves the rails and ploughs straight on, each vehicle the way it was
   * heading, heeling over to the outside of the curve. On the line it stays where it came off
   * (`s` does not move) and keeps its blocks, so the signals hold everything else clear. It lies
   * there until something sets `derailed.lift` (the breakdown crane, see main.js), then it is
   * drawn back onto the rails and the auto-driver takes it on.
   * derailed = { out: side it fell, p: 0..1 how far over, v: sliding speed, slide: how far it
   * has slid, t: seconds lying still, lift, back: 1..0 as it is recovered }.
   */
  _wreck(dt) {
    const w = this.derailed;
    this.throttle = 0; this.brake = 1; this.speed = 0;
    w.p = Math.min(1, w.p + dt / 1.4);
    if (w.v !== 0) {                             // ploughing on, straight ahead, off the track
      w.slide += w.v * dt;
      w.v -= Math.sign(w.v) * Math.min(Math.abs(w.v), w.drag * dt);
      this.status = 'derailed';
      return;
    }
    w.t += dt;
    if (w.t > (w.selfRight || 600)) w.lift = true;   // nobody came (or, in a yard, nobody is sent for): the crew manage by themselves
    if (!w.lift && !this.inCranesReach) this.rescue = BY_HAND;
    if (!w.lift) { this.status = `${w.minor ? 'off the rails' : 'wrecked'}: ${this.rescue || 'waiting for the breakdown crane'}`; return; }
    this.status = 'being set back on the rails';
    w.back -= dt / (w.minor ? 3 : 7);
    if (w.back <= 0) { this.derailed = null; this._rerail(); if (this.rescue === BY_HAND) this.rescue = null; this.auto = !w.selfRight; this.dir = 1; this.brake = w.selfRight ? 1 : 0; this.machine = restMachine(this.engine); }   // (in a yard it is left to whoever was driving)
  }

  /**
   * The player puts a rail explorer that is off the rails straight back on them, with no crane:
   * at once, where it stood, in the player's hand (its party carry jacks and ramps; the user,
   * 2026-12-27). So too any train lying where the crane cannot come; any other waits for the
   * crane. Says whether it was put back.
   */
  get selfRecovers() { return (Number.isFinite(this.engine?.oldTrack) && this.engine.oldTrack > 0) || (!!this.derailed && !this.inCranesReach); }

  recover() {
    if (!this.derailed || !this.selfRecovers) return false;
    this.derailed = null; this.speed = 0; this.throttle = 0; this.brake = 1; this.dir = 1; this.rescue = null;
    this.machine = restMachine(this.engine);
    this._rerail();
    return true;
  }

  /** Back on the rails, each vehicle stands on rails of the gauge it is set to: set right, if it is not. */
  _rerail() {
    for (const { userData: u } of this.vehicles) {
      const { seg } = this.path[this._at(this.s - u.offset)];
      if (!carries(seg, u.gauge)) u.gauge = setFor(u.can, seg) ?? u.gauge;
    }
  }

  /** Throw the train off the rails where it is, to fall to the right (+1) or left (-1). `force`: even one that has no accidents. */
  derail(out, accident = false, force = false) {
    if (this.derailed || !(this.accidents || force)) return;       // (wagons struck too hard are forced off, src/wagons.js; any other train with no accidents, the breakdown crane or an engine off an engine shed, stays on)
    // A derailment (`minor`): off the rails and stopped within a few lengths of rail, still on its
    // wheels. An accident (off at half as fast again as would tip it, or into a turntable's pit):
    // over on its side after ploughing on, 45 m at most. Either waits for the breakdown crane,
    // or for the player to put it back (`recover`).
    this.derailed = accident
      ? { t: 0, p: 0, out, v: this.speed, slide: 0, lift: false, back: 1, drag: Math.max(9, this.speed * this.speed / 90) }
      : { t: 0, p: 0, out, v: this.speed, slide: 0, lift: false, back: 1, drag: Math.max(14, this.speed * this.speed / 16), minor: true };   // 8 m at most
    // A wreck closes the pile's lift and vent at once, in the same call; the ordinary boiler may
    // still be blowing on its own. The machine itself is left alone.
    this.ventS = 0;
    this.pileLift = false;
    this._safety = { open: false, remainingS: 0 };
    this.safetyOpen = this.blowing;
    this.speed = 0;
  }

  /** Is any part of a vehicle that can change gauge on this entry of the route? */
  _changingOn({ s0, seg }) {
    return this.vehicles.some(({ userData: u }) => u.can.length > 1 && Math.abs(this.s - u.offset - s0 - seg.len / 2) < (u.length + seg.len) / 2);
  }

  /**
   * What a vehicle set to `g` is set to once over an entry of the route, going ahead (`way` 1) or
   * back (-1): as `across` says, but for a changer's strip it is on now and came on to set as it
   * would leave it (`strips`), which leaves it as it is whichever end it goes off by.
   */
  _over(u, g, e, way) { return this._under(u, e) && u.strips?.get(e.seg) ? g : across(g, u.can, e.seg, e.dir * way); }

  /** Is any part of a vehicle on this entry of the route, or was it with the front at `from` or on the way from there? */
  _under(u, { s0, seg }, from = this.s) {
    return s0 <= Math.max(this.s, from) - u.offset + u.reach && s0 + seg.len >= Math.min(this.s, from) - u.offset - u.reach;
  }

  /**
   * A vehicle that can change keeps a note (`strips`) of each changer's strip any part of it is on:
   * was it set, when it came on, to what crossing gives? Such a one (come to the narrow end over
   * four rails, set standard) is not changed there, and its wheels stay where they are.
   */
  _meetStrips(u, from) {
    if (!u.strips) {
      u.strips = new Map();
      u.reach = Math.max(u.length / 2, ...(u.sliders || []).map(p => Math.abs(p.z)));
    }
    const was = this._at(from - u.offset);
    for (const way of [1, -1]) {
      let g = u.gauge;
      for (let i = was, e; (e = this.path[i]) && this._under(u, e, from); i += way) {
        const over = across(g, u.can, e.seg, e.dir * way);
        // (One its middle is on already was put down there, and is set by the half it is on.)
        if (e.seg.changer && !u.strips.has(e.seg)) u.strips.set(e.seg, i !== was && over === g);
        if (!u.strips.get(e.seg)) g = over;
      }
    }
  }

  /**
   * The vehicles as the gauge changers have them, the front having come from `from` on the route:
   * one that can change is set for the half of the strip its middle is on, or the side it left by,
   * unless it came on set as it will leave (`_meetStrips`).
   * `slide` is how far its wheels are across, 0 (standard) to 1 (narrow).
   */
  _change(from) {
    for (const { userData: u } of this.vehicles) {
      if (u.can.length > 1) {
        this._meetStrips(u, from);
        // Every strip its middle has met on the way, in order: a long step may take it right over one.
        const mid = this.s - u.offset, at = this._at(mid), was = this._at(from - u.offset), way = at < was ? -1 : 1;
        for (let i = was; i !== at + way; i += way) {
          const { seg, dir, s0 } = this.path[i];
          if (seg.changer && !u.strips.get(seg)) u.gauge = across(u.gauge, u.can, seg, mid > s0 + seg.len / 2 ? dir : -dir);
        }
        for (const seg of u.strips.keys()) if (!this.path.some(e => e.seg === seg && this._under(u, e))) u.strips.delete(seg);      // (right off it)
      }
      u.slide = this._slideOf(u, 0);
    }
  }

  /**
   * How far across a vehicle's wheels are, 0 (standard) to 1 (narrow), on an axle `z` metres ahead
   * of its middle: by the axle's own place along a changer's strip, and off the strip by the side
   * of it the axle is on, which on a long vehicle may not be the side its middle is. Where the
   * vehicle came on to the strip set as it will leave it, there is nothing to slide.
   */
  _slideOf(u, z) {
    const mid = this.s - u.offset, on = this._at(mid + z), { seg, dir, s0 } = this.path[on], along = (mid + z - s0) / seg.len;
    if (seg.changer && u.can.length > 1 && !u.strips?.get(seg)) return slideAt('narrow', dir > 0 ? along : 1 - along);
    let g = u.gauge;
    for (let i = this._at(mid), way = on < i ? -1 : 1; i !== on; i += way) g = this._over(u, g, this.path[i], way);
    return g === 'narrow' ? 1 : 0;
  }

  /** Is the train going too fast for a curve it is standing on? Returns the way it will fall (+1 right, -1 left) or 0. */
  _tooFast() {
    const v2 = this.speed * this.speed, push = derailPush(this.engine);
    for (let i = this._at(this.s - this.length); i < this.path.length && this.path[i].s0 <= this.s; i++) {
      const e = this.path[i], seg = e.seg;
      // Over a gauge changer a vehicle that is changing must go slowly; to one that cannot change it is plain track.
      if (seg.changer && Math.abs(this.speed) > CHANGER_MAX && this._changingOn(e)) { this._hard = false; return hash(seg.i) > 0.5 ? 1 : -1; }
      // Long-disused track throws an engine off at no great speed, curve or none: to whichever side that length leans.
      if (seg.old && Math.abs(this.speed) > oldTip(this.engine)) { this._hard = Math.abs(this.speed) > 1.5 * oldTip(this.engine); return hash(seg.i) > 0.5 ? 1 : -1; }
      if (!seg.k || v2 * Math.abs(seg.k) < push) continue;
      this._hard = v2 * Math.abs(seg.k) > push * 2.25 || Math.abs(this.speed) > WRECK_SPEED;                  // half as fast again as would tip it: an accident, not a derailment
      const a = segFrame(seg, e.dir > 0 ? 0 : seg.len, e.dir, this._a), b = segFrame(seg, e.dir > 0 ? seg.len : 0, e.dir, this._b);
      this._z.crossVectors(a.tan, THREE.Object3D.DEFAULT_UP);           // the right-hand side going in
      return b.tan.dot(this._z) > 0 ? -1 : 1;                           // turning right throws it left
    }
    return 0;
  }

  /** The engine's highest speed in service, m/s (further in overdrive). */
  get top() {
    return topSpeed(this.engine, this.overdrive && !this.auto);
  }

  /** May anything be coupled to this train? A vehicle whose pack says it runs alone is never
   *  part of a train (a consist that asks for it is told so), so a train that has one anyway
   *  means nothing may be coupled to it. */
  get couples() {
    return this.vehicles.every(v => v.userData.meta?.train?.couples !== false);
  }

  /** Runs on tyres (`tyres: true` in the lead vehicle's manifest): the wheels hum on a hard
   *  road instead of rumbling on rails, and there are no joints to knock on (src/sound.js). */
  get tyres() {
    return this.lead.userData.meta?.train?.tyres === true;
  }

  /**
   * The acceleration the engine can give at speed v, m/s^2: the piston law (src/drive.js), which
   * is what the auto-driver always drives by, whatever a roster entry's `drive` says.
   */
  _pull(v) {
    return pistonPull(this.engine, v, this.trailT, this.overdrive && !this.auto);
  }

  /** How steeply the line climbs under the train, front above back: rise over length. */
  /** Come to a stand at a stop: how long for, and whether the pots tip there or are filled. */
  _call(stop) {
    const pots = this.vehicles.filter(v => v.userData.tip);
    this.dwell = DWELL; this.tipT = null;
    if (!pots.length) return;
    if (stop.tips) {
      this.tipT = 0; this.tipSide = stop.tips === 'right' ? -1 : 1; this.tipStop = stop;
      for (const v of pots) v.userData.tip.ran = false;
      this.dwell = TIP_WAIT + (pots.length - 1) * TIP_NEXT + 2 * TIP_TURN + TIP_POUR + 2;
    } else for (const v of pots) { v.userData.tip.empty = false; if (v.userData.tip.load) v.userData.tip.load.visible = true; }   // filled again
  }

  // Lay the ribbon for one pot's pour down the face of the stop it stands at.
  _runDown(u, tp, bx, by, side) {
    const holder = this.tipStop?.object;
    if (!holder) return;
    if (tp.run) { tp.run.mesh.removeFromParent(); tp.run.mesh.geometry.dispose(); tp.run.mesh.material.dispose(); tp.run = null; }
    const from = u.model.localToWorld(new THREE.Vector3(bx, by, tp.node.position.z));
    const out = new THREE.Vector3(side, 0, 0).transformDirection(u.model.matrixWorld).setY(0).normalize();
    const along = new THREE.Vector3(-out.z, 0, out.x), ray = new THREE.Raycaster(), at = new THREE.Vector3();
    ray.far = 40;
    holder.updateMatrixWorld(true);
    const pos = [], index = [];
    let drift = 0, n = 0;
    for (let d = 0; d <= RUN_FAR; d += RUN_STEP, n++) {
      drift += (Math.random() - 0.5) * 0.6;
      at.copy(from).addScaledVector(out, d).addScaledVector(along, drift); at.y = from.y + 4;
      ray.set(at, DOWN);
      const hit = ray.intersectObject(holder, true)[0];
      if (!hit) break;                                         // off the end of the tip
      const half = 0.2 + 0.55 * d / RUN_FAR + 0.15 * Math.random();
      for (const sgn of [-1, 1]) {
        at.copy(hit.point).addScaledVector(along, sgn * half); at.y += 0.08;
        holder.worldToLocal(at);
        pos.push(at.x, at.y, at.z);
      }
      if (n) index.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2);
    }
    if (n < 2) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index); geo.computeBoundingSphere(); geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({ color: RUN_HOT, fog: false, toneMapped: false, side: THREE.DoubleSide, transparent: true });
    mat.name = 'Molten';                                       // so it glows at dark (src/sky.js)
    const mesh = new THREE.Mesh(geo, mat);
    mesh.raycast = () => {};                                   // the next pour runs on the tip, not on this
    holder.add(mesh);
    tp.run = { mesh, parts: n - 1, t: 0 };
  }

  // The ribbon creeps down, then cools from orange to a dull red and is gone.
  _cool(run, dt) {
    run.t += dt;
    const { mesh } = run, reach = run.parts * RUN_STEP / RUN_SPEED, k = Math.max(0, (run.t - reach - TIP_POUR * 0.5) / RUN_COOL);
    mesh.geometry.setDrawRange(0, Math.min(run.parts, Math.floor(run.t * RUN_SPEED / RUN_STEP)) * 6);
    mesh.material.color.lerpColors(RUN_HOT, RUN_COLD, Math.min(1, k * 1.6));
    mesh.material.opacity = 1 - k * k;
    mesh.visible = k < 1;
  }

  /** One pot, the k-th of the train: turned as far as the time says, pouring while it is over. */
  _tip(u, k, dt) {
    const tp = u.tip, t = this.tipT == null ? -1 : this.tipT - TIP_WAIT - k * TIP_NEXT, back = TIP_TURN + TIP_POUR;
    const over = t < 0 ? 0 : t < TIP_TURN ? ease(t / TIP_TURN) : t < back ? 1 : t < back + TIP_TURN ? ease((back + TIP_TURN - t) / TIP_TURN) : 0;
    const th = over * tp.max, side = this.tipSide || 1;
    tp.node.rotation.z = -side * th;
    const pouring = over > 0.6 && t < back - 0.5 && !tp.empty;
    if (t >= back - 0.5 && this.tipT != null && !tp.empty) { tp.empty = true; if (tp.load) tp.load.visible = false; }
    if (tp.run) this._cool(tp.run, dt);
    if (!pouring) { if (tp.stream) tp.stream.visible = false; return; }
    // The low point of the turned rim, and where the stream lands just beyond the sleeper ends.
    const [r, h] = tp.rim, p = tp.node.position;
    const ax = p.x + side * (r * Math.cos(th) + h * Math.sin(th)), ay = p.y - r * Math.sin(th) + h * Math.cos(th);
    const bx = side * Math.max(Math.abs(ax) + 0.7, 2.7), by = -0.75;
    if (!tp.stream) { tp.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 1, 7, 1, true), POUR); u.model.add(tp.stream); }
    if (!tp.ran) { tp.ran = true; this._runDown(u, tp, bx, by, side); }
    const s = tp.stream, len = Math.hypot(bx - ax, by - ay);
    s.visible = true;
    s.position.set((ax + bx) / 2, (ay + by) / 2, p.z);
    s.rotation.set(0, 0, Math.atan2(bx - ax, ay - by));
    s.scale.set(0.85 + 0.3 * Math.random(), len, 0.85 + 0.3 * Math.random());
    if (this.smoke) for (tp.idle += dt * 7; tp.idle > 1; tp.idle -= 1) {
      const out = u.model.localToWorld(this._p.set(bx + side * Math.random(), by, p.z + (Math.random() - 0.5)));
      this.smoke.emit(out, { x: (Math.random() - 0.5) * 1.2, y: 2.2 + Math.random() * 1.5, z: (Math.random() - 0.5) * 1.2 }, 0.7, 5, 3.2, 0.32, 0.86);
    }
  }

  _slope() {
    return (this.frameAt(this.s, this._a).pos.y - this.frameAt(this.s - this.length, this._b).pos.y) / Math.max(this.length, 1);
  }

  _drive(dt) {
    if (this.derailed) { this.overdrive = false; return this._wreck(dt); }
    const next = this.nextStop();
    // What the line allows here, for the driver's desk as well as the auto-driver.
    const limit = this.permitted = this._limit();
    // The gradient under the whole train: uphill takes speed off, downhill gives it.
    const fall = 9.81 * this._slope() * Math.sign(this.speed || this.dir);         // m/s² against the way it is going
    if (!this.auto && this.held && Math.abs(this.speed) < 0.3) {      // a yard is at work on the train: it stays, whoever is driving
      this.speed = 0; this.status = this.held;
      return;
    }
    if (!this.auto) {
      const s = { v: Math.abs(this.speed), throttle: this.throttle, brake: this.brake, dir: this.dir, trailT: this.trailT, overdrive: this.overdrive, machine: this.machine };
      const pull = handPull(this.engine, s);
      // An engine with a drive of its own is held at a stand by its brake full on: no bank can
      // start it moving. An engine without one rolls down a bank, as it always did.
      if (!brakeHolds(this.engine, s) && (this.speed !== 0 || pull > fall)) {
        const was = this.speed;
        this.speed += this.dir * pull * dt - Math.sign(this.speed || this.dir) * fall * dt;
        if (was * this.speed < 0) this.speed = 0;      // a gradient stops a train; it does not send it back down
      }
      // Rolling and air resistance: small, as on a real railway, so a train coasts a long way.
      const drag = resistance(this.speed, this.brake) * dt;
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), drag);
      this.speed = THREE.MathUtils.clamp(this.speed, -15, TOP_SPEED);
      // Train protection: the brakes come on rather than let the driver pass a red signal.
      if (this._red < Infinity) this.speed = Math.min(this.speed, Math.sqrt(2 * 0.9 * Math.max(this._red, 0)));
      if (this.danger) this.speed = Math.min(this.speed, DANGER_SPEED);
      if (this._back < Infinity) this.speed = Math.max(this.speed, -Math.sqrt(2 * 0.9 * Math.max(this._back, 0)));
      if (this.backing && this._back < 14 && Math.abs(this.speed) < 0.3) { this.status = 'held: a train behind'; return; }
      if (this.waiting) { this.status = this._blocker?.name ? `held at a red signal: ${this._blocker.name} has the line ahead` : 'held at a red signal'; return; }
      if (this.danger) { this.status = 'passing a signal at danger'; return; }
      this.status = next ? `next: ${next.stop.name} ${Math.max(0, next.distance).toFixed(0)} m` : '';
      return;
    }
    if (this.parked) {                            // waiting to be found and driven away
      this.speed = 0; this.throttle = 0; this.brake = 1; this.dir = 1;
      this.status = 'waiting to be taken out';
      return;
    }
    if (this.errand?.arrived) {
      this.speed = 0; this.throttle = 0; this.brake = 1;
      this.burning = false;
      this.status = this.errand.far ? 'breakdown gang gone forward on foot' : 'breakdown crane at work';
      return;
    }
    if (this.errand) {
      // Held at a signal by the wreck itself, or behind a train that stands waiting on the wreck (`far`:
      // it cannot draw up, so its gang walk forward with jacks and the job takes longer).
      let b = this.waiting ? this._blocker : null, far = false;
      for (let n = 0; n < 6 && b && b !== this.errand.train && b.waiting && Math.abs(b.speed) < 0.1; n++) { b = b._blocker; far = true; }
      // Wagons standing in the wreck's own section, or in one the crane would stand in to work, are part of the wreck: the crane
      // can draw no nearer (src/wagons.js).
      if (b && b.service === 'wagons') {
        const on = new Set([...this.errand.train.standsOn(), ...this._placeAbeam()].map(x => x.block).filter(Boolean));
        if (b.standsOn().some(x => on.has(x.block))) { b = this.errand.train; far = true; }
      }
      this.errand.stuck = b && b === this.errand.train ? (this.errand.stuck || 0) + dt : 0;
      if (this.errand.stuck > 6) { this.errand.arrived = true; this.errand.far = far; }
    }
    if (this.dwell > 0 && this.home && !this.errand) {
      this.dwell = DWELL; this.speed = 0; this.throttle = 0; this.brake = 1;
      this.status = `in steam at ${this.served.name}`;
      return;
    }
    if (this.dwell > 0 && this.held) {            // a yard is at work on the train: it stays
      this.dwell = Math.max(this.dwell, 2); this.speed = 0; this.throttle = 0; this.brake = 1;
      this.status = this.held;
      return;
    }
    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = 0;
      this.throttle = 0; this.brake = 1;
      this.status = `standing at ${this.served.name} (${Math.ceil(this.dwell)} s)`;
      return;
    }
    let want = limit;
    if (next) {
      const d = next.distance;
      if (d < 0.4 && Math.abs(this.speed) < 0.4) {
        this.speed = 0;
        if (this.errand) this.errand.arrived = true;
        else { this._call(next.stop); this.served = next.stop; this.servedS = this.s; this.callsMade++; this.onCall?.(next.stop); this.reroute(); if (this.waits) this.parked = true; }   // the high line after every other call
        return;
      }
      want = Math.min(limit, Math.sqrt(2 * (!this.hurrying ? SERVICE_BRAKE : this.errand.rocket ? ROCKET_PUSH * 0.8 : HURRY_STOP * 0.8) * Math.max(d, 0)) + 0.25);
      this.status = `next: ${next.stop.name} ${Math.max(0, d).toFixed(0)} m`;
    } else this.status = limit === 0 ? 'end of the line' : 'non-stop';
    // An engine that waits, left by the player at the buffers of its own siding, is home.
    if (this.waits && limit === 0 && Math.abs(this.speed) < 0.05) {
      const p = this.frameAt(this.s - this.length / 2, this._b).pos;
      if (this.stops.some(st => st.serves.includes(this.waits) && Math.hypot(st.pos.x - p.x, st.pos.z - p.z) < 40)) this.parked = true;
    }
    if (this.waiting) this.status = this.giveWay && this._blocker === this.giveWay.crane ? `waiting for ${this._blocker.name} to pass` : 'waiting at a red signal';
    // The auto-driver never thrashes it, except up a bank, where it gives the engine everything
    // and takes what speed that leaves (never less than a crawl).
    const climbing = fall > 0.02;
    // The crane's rocket: lit once an errand, when it is well away and the road ahead is clear and straightish.
    const rk = this.hurrying ? this.errand.rocket : null;
    if (this.hurrying && !rk && this.rocket !== false && this.speed > 15 && Math.min(this._clearRun(), next ? next.distance : Infinity) > ROCKET_RUN) this.errand.rocket = { t: 0, peak: false, done: false };
    this.burning = false;
    if (rk && !rk.done) {
      this.burning = rk.t < ROCKET_BURN && want > this.speed + 0.01;
      if (this.burning) rk.t += dt;
      if (this.speed > HURRY + 5) rk.peak = true;
      if ((rk.peak || rk.t >= ROCKET_BURN) && !this.burning && this.speed <= HURRY + 0.5) rk.done = true;
      if (this.burning) this.status = 'rocket away';
    }
    const R = !!rk;
    const push = this.burning ? ROCKET_PUSH : this.hurrying ? HURRY_PUSH : climbing ? Math.min(0.32, this._pull(Math.abs(this.speed)) - fall) : Math.min(0.32, 0.85 * this._pull(Math.abs(this.speed)));
    let dv = THREE.MathUtils.clamp(want - this.speed, -(R ? ROCKET_PUSH : this.hurrying ? HURRY_STOP : 0.9) * dt, push * dt);
    if (push < 0 && this.speed + dv < 2.5 && want > 2.5) dv = Math.max(dv, Math.min(0, 2.5 - this.speed));
    this.speed += dv;
    // Show the auto-driver's hand on the controls: the levers on the desk follow these.
    if (dt > 0) { this.throttle = climbing && want > this.speed ? 1 : Math.max(0, dv / (Math.max(push, 0.01) * dt)); this.brake = climbing ? 0 : Math.max(0, -dv / (0.9 * dt)); }
    if (this.speed === 0 && want === 0) { this.throttle = 0; this.brake = 1; }
  }

  update(dt) {
    if (this.turning) { this._turn(dt); return; }
    if (this.waits) {
      if (this.speed !== 0 || (!this.auto && this.throttle > 0)) this.hasDriven = true;
      // Taken out by the player it calls nowhere; left to itself it makes for home (the stop
      // that serves `waits`), the way it happens to be facing, and waits there again.
      if (this.parked && !this.auto) this.parked = false;
      const service = this.auto ? this.waits : 'light';
      if (service !== this.service) { this.service = service; this.reroute(); }
    }
    this._extend();
    if (!this.unsignalled) this._hold();
    const backing = !this.auto && !this.derailed && !this.unsignalled && (this.speed < -0.05 || (this.dir < 0 && this.speed <= 0));
    // Forward again after backing: the road ahead is looked at afresh, so an engine backed out of
    // a siding clear of its points does not run straight back in.
    if (this.backing && !backing) { this.backing = false; this.reroute(); }
    // Backing: what was asked for ahead is handed back, and nothing more is asked for there until it
    // goes forward again (`_signals`). A train backed out of a road does not go on holding it.
    // Not with wagons coupled to it (`tows`), which hold no block of their own: it asks ahead as it
    // does going forward, and that is all that keeps another train out of wagons in front of it.
    if (backing && !this.tows.length && this.claims.size) {
      for (const b of this.claims) { if (b.owner === this) b.owner = null; this.owned.delete(b); }
      this.claims.clear();
    }
    this.backing = backing;
    this._red = this.unsignalled ? Infinity : this._signals();
    // A train with its own driver stops short of wagons standing in its own section (set down there, or met by the crane).
    if (this.auto && !this.unsignalled && !this.derailed) { const w = this._wagonsAhead(); if (w && w.d < this._red) { this._red = w.d; this._blocker = w.cut; } }
    this._back = this._behind();
    const was = this.waiting;
    this.waiting = this._red < 14 && Math.abs(this.speed) < 0.3 && !this.derailed;
    // Flat out on the regulator asks for the fast line; easing well off gives it up again.
    const express = !this.auto && !this.derailed && this.throttle >= (this.express ? 0.5 : 0.95);
    if (express !== this.express) { this.express = express; this.reroute(); this._extend(); }
    if (this.waiting && !was) this.holds = (this.holds || 0) + 1;
    // Dropped pile steam ages with the simulation, to zero, before any new loss is accepted,
    // so an old vent is never stretched by a fresh one arriving on top of it.
    this.ventS = Math.max(0, this.ventS - dt);
    // Stored pull (steam kept at the turbine's blades after the regulator is shut) is dropped
    // when the train changes hands or the reverser moves: the incoming regulator is what counts.
    if (this._hand !== undefined && (this._hand !== this.auto || this._way !== this.dir)) {
      this.machine = dropStored(this.machine, this.engine, this.throttle, (state, amount) => {
        if (state === 'pile' && !this.derailed) this.ventS = Math.max(this.ventS, 0.5 + 2 * amount);   // it is vented
      });
    }
    this._hand = this.auto; this._way = this.dir;
    // The engine's machine state follows the regulator (or a derailment) towards what it asks.
    // Under the auto-driver an engine with a drive of its own follows the regulator that would
    // hold its speed, not the one shown, which is 0 at a steady speed (src/drive.js).
    const throttleState = {
      auto: this.auto, throttle: this.throttle, speed: this.speed, brake: this.brake, derailed: !!this.derailed,
    };
    const machineFeed = machineThrottle(this.engine, throttleState);
    const atomic = hasDrive(this.engine) && this.engine.drive === 'atomic';
    const pileTarget = atomic ? atomicPileTarget(this.engine, throttleState) : machineFeed;
    this.machine = stepMachine(this.machine, this.engine, {
      throttle: machineFeed, derailed: !!this.derailed, speed: this.speed, brake: this.brake,
    }, dt, atomic ? pileTarget : undefined);
    const brakeIn = this.brake;
    this._drive(dt);
    const brakeOut = this.brake;
    // Never run off either end of the line, nor any vehicle off its own rails.
    const first = this.path[0], last = this.path.at(-1);
    let to = THREE.MathUtils.clamp(this.s + this.speed * dt, first.s0 + this.length + 0.5, last.s0 + last.seg.len - 0.5);
    if (to > this.s) to = Math.min(to, this.s + Math.max(0, this._railsLeft(1) - 0.5));
    else if (to < this.s) to = Math.max(to, this.s - Math.max(0, this._railsLeft(-1) - 0.5));
    const ds = to - this.s;
    if (this.waits && ds !== 0) this.hasDriven = true;
    if (Math.abs(ds - this.speed * dt) > 1e-9) {
      // The end of a siding, or of some vehicle's rails. Into the buffers at more than a walking pace and it comes off.
      const hard = Math.abs(this.speed) > MEET.bump && this.accidents && !this.derailed;
      if (hard) { this.speed *= 0.3; this.derail(1); } else this.speed = 0;
    }
    const from = this.s;
    this.s = to;
    this._change(from);
    // Points under the train lie the way the train is standing on them (a wreck no longer holds them).
    for (let i = this._at(this.s - this.length); !this.derailed && i < this.path.length && this.path[i].s0 <= this.s; i++) {
      const e = this.path[i], seg = e.seg, sw = seg.sw;
      if (!sw) continue;
      // Trailing through points set against it by hand, the train bursts them open: the lever is
      // thrown over and left to the trains again. Under the player's hand, at more than a
      // walking pace, that puts it on the ground (the auto-driver has them set right first).
      if (sw.mode !== 'auto' && sw.mode !== seg.leg && e.dir * (this.speed < 0 ? -1 : 1) < 0) {
        sw.mode = 'auto';
        sw.burst = true;
        if (!this.auto && Math.abs(this.speed) > 4 && this.accidents) { this.derail(seg.leg === 'branch' ? 1 : -1); break; }
      }
      sw.state = seg.leg;
    }
    if (!this.unsignalled) this._hold();
    if (this.accidents && !this.derailed) {
      const out = this._tooFast();
      if (out) this.derail(out, this._hard);
    }
    // The pile lifts the safety valves while it outruns the regulator (the named policy and the
    // timing's shape are src/drive.js's; the timing itself is kept here, outside the machine).
    // Only an atomic engine has a pile safety to work out: every other engine leaves it alone.
    if (atomic) {
      this._safety = atomicSafety(this._safety, {
        pile: this.machine?.pile, target: pileTarget, auto: this.auto, brakeIn, brakeOut, derailed: !!this.derailed,
      }, dt);
      this.pileLift = this._safety.open;
    } else this.pileLift = false;
    const pull = dt > 0 ? (Math.abs(this.speed) - Math.abs(this._was)) / dt : 0;
    this._was = this.speed;
    // The boiler: worked hard, the fire stays hot after the regulator is shut, the pressure climbs
    // and the safety valves lift for a few seconds. Standing, it does so only now and then.
    const working = Math.abs(this.speed) > 0.3 && !this.derailed ? this.throttle : 0;
    this.heat += (working - this.heat) * Math.min(1, dt / 45);
    this.pressure = THREE.MathUtils.clamp(this.pressure + (this.blowing ? -0.05 : working > 0.15 ? -0.03 * working : 0.002 + 0.05 * this.heat) * dt, 0, 1);
    if (this.pressure >= 1) this.blowing = true; else if (this.pressure < 0.8) this.blowing = false;
    // The dome is open for any of three reasons, each its own: the boiler blowing off through
    // its own valves, the pile lifting them faster than the regulator follows, and pile steam
    // dropped on a change of hands, still going up. The three never latch each other.
    this.safetyOpen = this.blowing || this.pileLift || this.ventS > 0;
    // Starting after a long stand, the drain cocks are open for the first few lengths.
    if (Math.abs(this.speed) < 0.2) this.stood += dt;
    else { if (this.stood > 12) this.drains = 30; this.stood = 0; this.drains = Math.max(0, this.drains - Math.abs(ds)); }
    if (this.tipT != null) { this.tipT += dt; if (this.dwell <= 0) this.tipT = null; }
    let pot = 0;
    for (const v of this.vehicles) {
      // Each vehicle rides on two points like the real thing (its bogie centres, or a steam
      // engine's outer driving axles), so long vehicles cut the inside of curves correctly.
      const u = v.userData, sc = this.s - u.offset;
      const zf = u.restsOn ? u.restsOn[0] : u.length * 0.36, zr = u.restsOn ? u.restsOn[1] : -u.length * 0.36;
      const a = this.frameAt(sc + zf, this._a), b = this.frameAt(sc + zr, this._b);
      this._x.subVectors(a.pos, b.pos).normalize();
      this._z.crossVectors(this._x, THREE.Object3D.DEFAULT_UP).normalize();
      this._y.crossVectors(this._z, this._x);
      this._m.makeBasis(this._x, this._y, this._z);
      v.quaternion.setFromRotationMatrix(this._m);
      v.position.addVectors(a.pos, b.pos).multiplyScalar(0.5).addScaledVector(this._x, -(zf + zr) / 2);
      v.position.y += RAIL_TOP;
      // On long-disused track every length sits a little differently: the vehicle leans and
      // dips with the place it has reached (by distance, not by the clock: it stands as it stopped).
      if (!this.derailed && this.path[this._at(sc)].seg.old) {
        const i = this.vehicles.indexOf(v), easy = this.engine?.steady ? 0.3 : 1;      // a gyroscope holds its car all but level
        v.rotateX(easy * (0.028 * Math.sin(sc * 0.83 + i * 1.7) + 0.014 * Math.sin(sc * 2.3 + i)));
        v.rotateZ(easy * 0.006 * Math.sin(sc * 1.31 + i * 0.6));
        v.position.y += easy * 0.025 * Math.sin(sc * 1.9 + i);
      }
      if (this.derailed) {                       // heeled over, slewed and shoved off the track
        const w = this.derailed, i = this.vehicles.indexOf(v), back = ease(Math.max(0, w.back)), p = ease(w.p) * back;
        const track = v.position.y;
        v.position.addScaledVector(this._x, w.slide * Math.max(0.5, 1 - 0.06 * i) * back);
        if (w.minor) {
          // A derailment: wheels in the ballast beside the rail, a slight lean, a little askew. Not every vehicle is off.
          const off = i === 0 || hash(i + 3) > 0.45 ? 1 : 0.15;
          v.position.addScaledVector(this._z, w.out * p * off * (0.3 + 0.25 * hash(i + 9)));
          v.position.y -= 0.14 * p * off;
          v.rotateY(p * off * 0.035 * (i % 2 ? 1 : -1));
          v.rotateX(w.out * p * off * (0.06 + 0.07 * hash(i)));
        } else {
        const roll = p * (i === 0 ? 1.15 : 0.25 + 0.95 * hash(i));
        v.position.addScaledVector(this._z, w.out * p * (1.6 + 2.4 * hash(i + 9)));
        // Once clear of the trackbed it lies on the ground, whatever height that is.
        if (this.groundY) v.position.y = THREE.MathUtils.lerp(track, this.groundY(v.position.x, v.position.z) + 0.75, Math.min(1, w.slide * back / 12));
        v.position.y += Math.sin(roll) * 1.3;
        v.rotateY(p * 0.16 * (i % 2 ? 1 : -1));
        if (this.settle) this.settle(v, u.length, p);
        v.rotateX(w.out * roll);
        }
      }
      if (u.wheels) for (const w of u.wheels) { w.angle += ds / w.radius; w.node.rotation.x = w.angle; }
      if (u.trucks) for (const tr of u.trucks) for (const n of tr.nodes) n.node.position.copy(n.rest);
      if (u.sliders) for (const p of u.sliders) p.node.position.x = p.rest - p.hand * SLIDE_M * this._slideOf(u, p.z);   // before its truck swings it
      if (u.rods) for (const r of u.rods) moveRod(r);
      if (u.tip) this._tip(u, pot++, dt);
      if (u.glows) for (const gl of u.glows) {
        const raw = gl.by === 'throttle' ? this.throttle : this.machine?.[gl.by];
        const value = Number.isFinite(raw) ? raw : 0;
        const above = gl.above ?? 0;
        const level = Math.max(0, Math.min(1, (value - above) / (1 - above)));
        gl.level = level;
        for (const mesh of gl.meshes) for (const m of [].concat(mesh.material)) m.emissiveIntensity = level;
      }
      // Machine parts: after the rods are moved and before the trucks swing, so a part in a
      // swinging truck turns with the machine and then swings with the truck. The part's own
      // motion is always applied on top of whatever its truck last gave it, so a part keeps
      // turning through a derailment, when the truck freezes where it was.
      if (u.moving) for (const p of u.moving) {
        const value = p.by === 'throttle' ? this.throttle : this.machine?.[p.by] ?? 0;
        const pose = partPose(p, p.run, value, dt);
        p.run = pose.phase;
        p.at = pose.turn ?? pose.shift ?? 0;
        p.node.position.copy(p.rest);
        if (p.kind === 'slide') p.node.position[p.axis] += pose.shift || 0;
        else if (p.axis === 'y') {
          p.node.userData.turnY = pose.turn || 0;             // _swing carries it
          p.node.rotation.y = (p.node.userData.truckYaw || 0) + pose.turn;
        }
        else p.node.rotation[p.axis] = pose.turn || 0;
      }
      if (u.trucks?.length || u.exhausts?.length) v.updateMatrixWorld(true);
      if (u.trucks && !this.derailed) for (const tr of u.trucks) this._swing(u.model, tr, sc);
      if (this.smoke && u.exhausts) for (const e of u.exhausts) this._puff(u, e, dt, pull);
      if (this.smoke && this.drains > 0 && u.cocks?.length && !this.derailed) this._drain(u, dt);
    }
  }

  /** Put a truck's two points on the track: turn its nodes about the vertical and shift them sideways. */
  _swing(model, tr, sc) {
    const single = tr.zf === tr.zr, zf = tr.zf + (single ? 0.5 : 0), zr = tr.zr - (single ? 0.5 : 0);
    // Work in the model's own frame (pack space: X across, Z forward), where the nodes live.
    const A = model.worldToLocal(this._p.copy(this.frameAt(sc + zf, this._a).pos));
    const B = model.worldToLocal(this._q.copy(this.frameAt(sc + zr, this._b).pos));
    const yaw = Math.atan2(A.x - B.x, A.z - B.z), c = Math.cos(yaw), s = Math.sin(yaw);
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, z0 = (zf + zr) / 2;
    if (tr.lampFrame) {
      // The same swing at the pack origin, expressed in vehicle axes (Z, Y, -X).
      tr.lampFrame.position.set(mz - z0 * c, 0, z0 * s - mx);
      tr.lampFrame.rotation.y = yaw;
    }
    for (const { node } of tr.nodes) {
      node.userData.truckYaw = yaw;                          // a machine part turns on top of it, through a derailment too
      const x = node.position.x, z = node.position.z - z0;
      node.position.x = mx + x * c + z * s;
      node.position.z = mz - x * s + z * c;
      node.rotation.y = yaw + (node.userData.turnY || 0);   // a machine part keeps its own turn
    }
  }

  /** Steam from the drain cocks under the cylinders: white jets low down, out to the side and ahead. */
  _drain(u, dt) {
    u.cockDue = (u.cockDue || 0) - dt * 9;
    for (; u.cockDue < 0; u.cockDue += 1) for (const c of u.cocks) {
      // The cock is fixed to the cylinder, which goes with its crosshead's node (a truck swings it).
      const n = c.rod.crosshead, yaw = n.rotation.y, dz = c.z - (c.rod.crossZ ?? n.position.z), cs = Math.cos(yaw), sn = Math.sin(yaw);
      const at = (x, y, z) => u.model.localToWorld(this._q.set(n.position.x + x * cs + z * sn, n.position.y + y, n.position.z - x * sn + z * cs));
      const p = this._p.copy(at(0, -0.42, dz)), q = at(c.out * 1.0, -0.5, dz + 0.7 * Math.sign(this.speed || 1));
      const sp = 3.5 + Math.random() * 2, j = () => (Math.random() - 0.5) * 0.5;
      this.smoke.emit(p, { x: (q.x - p.x) * sp + j(), y: (q.y - p.y) * sp + 0.3, z: (q.z - p.z) * sp + j() }, 0.3, 2.6, 1.5, 0.42, 1);
    }
  }

  /** Exhaust from one outlet: steam beats in time with the wheels when moving (a wisp when
   *  standing), diesel streams, wisp is a lazy plume at any speed, safety is the safety
   *  valves, which roar straight up while the boiler blows off, plume is a steady stream
   *  whose strength follows the machine's draught, and gush is the low white cloud at the
   *  gear case while the drain cocks are open after a stand. */
  _puff(u, e, dt, pull) {
    const speed = Math.abs(this.speed), steam = e.type !== 'diesel';
    const out = u.model.localToWorld(this._p.copy(e.at));
    if (e.type === 'safety') {
      if (!this.safetyOpen) return;
      for (e.idle -= dt * 16; e.idle < 0; e.idle += 1) {
        const j = () => (Math.random() - 0.5) * 0.9;
        this.smoke.emit(out, { x: j(), y: 9 + Math.random() * 4, z: j() }, 0.25, 2.4, 1.5, 0.5, 1);
      }
      return;
    }
    if (e.type === 'plume') {
      const d = this.machine?.draught ?? 0;
      if (d >= 0.02) {
        const fwd = this._q.set(1, 0, 0).applyQuaternion(u.model.parent.quaternion).multiplyScalar(this.speed);
        e.idle += dt / 0.08;
        while (e.idle >= 1) {
          e.idle -= 1;
          const j = () => (Math.random() - 0.5) * 1.6;
          this.smoke.emit(out, { x: fwd.x * 0.25 + j(), y: 2 + 5 * d, z: fwd.z * 0.25 + j() },
            0.45, 0.45 * (5 + 5 * d), 2 + 1.5 * d, 0.12 + 0.4 * d, 0.6);
        }
      }
      return;
    }
    if (e.type === 'gush') {
      if (this.drains > 0 && !this.derailed) {
        const a = u.model.localToWorld(this._q.set(e.at.x - 0.5, e.at.y, e.at.z));
        const side = u.model.localToWorld(this._r.set(e.at.x + 0.5, e.at.y, e.at.z)).sub(a).normalize();
        e.idle += dt * 14;
        while (e.idle >= 1) {
          e.idle -= 1;
          e.side = -(e.side || 1);
          const sp = 2 + Math.random() * 2;
          this.smoke.emit(out, { x: side.x * sp * e.side, y: 0.3, z: side.z * sp * e.side }, 0.4, 3.2, 1.8, 0.45, 1);
        }
      }
      return;
    }
    const fwd = this._q.set(1, 0, 0).applyQuaternion(u.model.parent.quaternion).multiplyScalar(this.speed);
    const work = THREE.MathUtils.clamp(0.35 + pull * 2.2, 0.2, 1) * (this.overdrive && !this.auto ? 1.7 : 1);   // harder when accelerating
    const shade = steam ? 1 - 0.14 * work * Math.random() : 0.22;
    const one = (rise, size, life, alpha) => {
      const j = () => (Math.random() - 0.5) * 1.6;
      this.smoke.emit(out, { x: fwd.x * 0.25 + j(), y: rise, z: fwd.z * 0.25 + j() }, size, size * (5 + 5 * work), life, alpha, shade);
    };
    if (e.type === 'wisp' || speed < 0.3) {                               // standing or wisp: a lazy plume
      e.idle += dt;
      if (e.idle > 0.3) { e.idle = 0; one(1.4, 0.6, 4, 0.3); }
      return;
    }
    const drivers = u.drivers?.length ? u.drivers : [u.rods?.[0]?.wheel || u.wheels?.[0]].filter(Boolean);
    if (steam && drivers.length) {
      // Two beats to a turn for each cylinder (four for two cylinders, six for three), and each
      // engine unit of a Garratt beating for itself, a little out of step with the other.
      const step = Math.PI / (this.engine?.facts?.cylinders || 2);
      let beats = 0;
      drivers.forEach((d, k) => { const b = Math.floor(d.angle / step + k * 0.37); if (b !== e.beat[k]) { e.beat[k] = b; beats++; } });
      for (let i = 0; i < beats * (drivers.length > 1 ? 2 : 3); i++) one(2.5 + 3.5 * work + Math.random(), 0.8, 3 + 2.5 * work, 0.28 + 0.3 * work);
    } else {
      e.idle += dt;
      if (e.idle > 0.08) { e.idle = 0; one(3 + 3 * work, 0.5, 2.5, 0.3 + 0.3 * work); }
    }
  }

  get lead() { return this.vehicles[0]; }
}
