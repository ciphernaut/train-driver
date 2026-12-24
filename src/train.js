// Trains: a placeholder built from boxes, or a generated model loaded from an asset pack.
// A vehicle is an Object3D whose local +X is forward, origin at rail-top level,
// centred along its length. `userData.length` is its length over buffers in metres.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GAUGE, RAIL_TOP, frameAt } from './world.js';

const COUPLING_GAP = 0.6;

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
    return { meta, scene: gltf.scene };
  })());
  const { meta, scene } = await packCache.get(id);
  const model = scene.clone(true);
  model.rotation.y = Math.PI / 2; // +Z forward -> +X forward
  const v = new THREE.Group();
  v.add(model);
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
    return { ...r, node, wheel, crosshead, rest: node.position.clone(), crossRest: crosshead?.position.clone() };
  }).filter(Boolean);
  return v;
}

// A crank pin at radius R, built at angle `phaseRad`, sits at (y, z) = (-R sin a, R cos a) from its
// axle once the wheel has turned so that its pin angle is a.
function moveRod(r) {
  const R = r.crankRadiusM, p0 = r.phaseRad || 0, a = r.wheel.angle + p0;
  if (r.type === 'connecting') {
    // Small end slides level with the crosshead; big end follows the crank pin.
    const pinY = r.axleYM - R * Math.sin(a), pinZ = r.axleZM + R * Math.cos(a);
    const z = h => Math.sqrt(Math.max(r.lengthM * r.lengthM - h * h, 0));
    const zc = pinZ + z(pinY - r.rest.y);
    const zc0 = r.axleZM + R * Math.cos(p0) + z(r.axleYM - R * Math.sin(p0) - r.rest.y);
    r.node.position.z = r.rest.z + (zc - zc0);
    r.node.rotation.x = Math.atan2(pinY - r.rest.y, zc - pinZ);
    if (r.crosshead) r.crosshead.position.z = r.crossRest.z + (zc - zc0);
  } else {                           // coupling rod: stays level, carried round by the pins
    r.node.position.y = r.rest.y - R * (Math.sin(a) - Math.sin(p0));
    r.node.position.z = r.rest.z + R * (Math.cos(a) - Math.cos(p0));
  }
}

const CRUISE = 22;        // m/s, about 80 km/h
const DWELL = 14;         // seconds standing at a stop
const SERVICE_BRAKE = 0.45;

export class Train {
  constructor(track, vehicles, stops = []) {
    this.track = track;
    this.vehicles = vehicles;
    this.stops = stops;
    this.service = vehicles[0].userData.meta?.train?.service || 'passenger';
    this.group = new THREE.Group();
    this.s = 0;          // distance of the front of the train along the line
    this.speed = 0;      // m/s, negative when reversing
    this.auto = true;    // the auto-driver runs the timetable; manual hands over the regulator
    this.throttle = 0;   // manual: 0..1
    this.brake = 0;      // manual: 0..1
    this.dir = 1;        // manual: reverser, +1 / -1
    this.dwell = 0;
    this.served = null;  // the stop we last called at, ignored until we have left it
    this.status = '';
    let off = 0;
    for (const v of vehicles) {
      v.userData.offset = off + v.userData.length / 2; // centre, measured back from the front
      off += v.userData.length + COUPLING_GAP;
      this.group.add(v);
    }
    this.length = off - COUPLING_GAP;
    this._a = {}; this._b = {};
    this._m = new THREE.Matrix4(); this._x = new THREE.Vector3(); this._z = new THREE.Vector3(); this._y = new THREE.Vector3();
  }

  /** The next stop this kind of train calls at, and how far its stopping point is ahead. */
  nextStop() {
    const L = this.track.length, mid = this.s - this.length / 2;
    let best = null;
    for (const stop of this.stops) {
      if (!stop.serves.includes(this.service)) continue;
      let d = (((stop.s - mid) % L) + L) % L;
      if (stop === this.served) { if (d > L - 80) continue; this.served = null; }
      if (L - d < 1.5) d -= L;               // a touch past the mark still counts as here
      if (!best || d < best.distance) best = { stop, distance: d };
    }
    return best;
  }

  _drive(dt) {
    const next = this.nextStop();
    if (!this.auto) {
      this.speed += this.dir * this.throttle * 0.45 * dt;
      const drag = (0.03 + this.brake * 1.1 + 0.0003 * this.speed * this.speed) * dt;
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), drag);
      this.speed = THREE.MathUtils.clamp(this.speed, -15, 45);
      this.status = next ? `next: ${next.stop.name} ${Math.max(0, next.distance).toFixed(0)} m` : '';
      return;
    }
    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = 0;
      this.status = `standing at ${this.served.name} (${Math.ceil(this.dwell)} s)`;
      return;
    }
    let want = CRUISE;
    if (next) {
      const d = next.distance;
      if (d < 0.4 && Math.abs(this.speed) < 0.4) {
        this.speed = 0; this.dwell = DWELL; this.served = next.stop;
        return;
      }
      want = Math.min(CRUISE, Math.sqrt(2 * SERVICE_BRAKE * Math.max(d, 0)) + 0.25);
      this.status = `next: ${next.stop.name} ${Math.max(0, d).toFixed(0)} m`;
    } else this.status = 'non-stop';
    const dv = THREE.MathUtils.clamp(want - this.speed, -0.9 * dt, 0.32 * dt);
    this.speed += dv;
  }

  update(dt) {
    this._drive(dt);
    const ds = this.speed * dt;
    this.s += ds;
    for (const v of this.vehicles) {
      // Each vehicle rides on two points a bogie-spacing apart, like the real thing,
      // so long coaches cut the inside of curves correctly.
      const half = v.userData.length * 0.36;
      const sc = this.s - v.userData.offset;
      const a = frameAt(this.track, sc + half, this._a), b = frameAt(this.track, sc - half, this._b);
      this._x.subVectors(a.pos, b.pos).normalize();
      this._z.crossVectors(this._x, THREE.Object3D.DEFAULT_UP).normalize();
      this._y.crossVectors(this._z, this._x);
      this._m.makeBasis(this._x, this._y, this._z);
      v.quaternion.setFromRotationMatrix(this._m);
      v.position.addVectors(a.pos, b.pos).multiplyScalar(0.5);
      v.position.y += RAIL_TOP;
      if (v.userData.wheels) for (const w of v.userData.wheels) { w.angle += ds / w.radius; w.node.rotation.x = w.angle; }
      if (v.userData.rods) for (const r of v.userData.rods) moveRod(r);
    }
  }

  get lead() { return this.vehicles[0]; }
}
