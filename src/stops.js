// Stations and depots: places on the line where trains of the matching kind halt.
// A stop is drawn from a "stop" asset pack if one exists, otherwise from a plain placeholder.
// Pack space: origin on the track centreline at rail-top, +Z along the track, +Y up;
// facing +Z the right-hand side is -X.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RAIL_TOP, segFrame } from './world.js';
import { locate } from './layout.js';

function box(w, h, d, color, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function placeholder(type, railHeightM = 0, lengthM = 80) {
  const g = new THREE.Group();
  if (type === 'yard' || type === 'park') return g;     // a place to stand among the sidings, or where an engine waits: nothing is built
  if (railHeightM > 0.2) {           // on raised track: a plain trestle carrying the rails, with a row of bins under it
    box(5.8, 0.7, lengthM, 0x4a4e57, 0, -0.9, 0, g);
    for (let z = -lengthM / 2 + 1; z <= lengthM / 2 - 0.9; z += (lengthM - 2) / Math.round(lengthM / 9)) {
      for (const x of [-2.4, 2.4]) box(0.6, railHeightM - 0.9, 0.6, 0x3d3a38, x, -1.25 - (railHeightM - 0.9) / 2, z, g);
      box(5.4, 0.4, 0.5, 0x3d3a38, 0, -railHeightM * 0.55, z, g);
    }
    box(4.2, Math.max(1, railHeightM - 3.4), lengthM * 0.6, 0x6b4a32, 0, -1.25 - Math.max(1, railHeightM - 3.4) / 2, 0, g);
    return g;
  }
  if (type === 'depot') {            // loading dock and shed on the left (+X)
    box(5, 1.45, 80, 0x8a8378, 4.25, 0.375, 0, g);
    box(12, 7, 30, 0x6b4a32, 13, 3.15, -10, g);
    box(13, 0.4, 31, 0x3d3a38, 13, 6.85, -10, g);
    for (let i = 0; i < 6; i++) box(1.1, 1.1, 1.1, 0x9a7446, 3.4 + (i % 2) * 1.3, 1.65, 18 + i * 1.6, g);
  } else {                           // platform and building on the right (-X)
    box(4.5, 1.11, 120, 0x9a958c, -4, 0.205, 0, g);
    box(6, 4.2, 16, 0x9b5a45, -9.5, 1.75, 0, g);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 17, 3, 1), new THREE.MeshStandardMaterial({ color: 0x4a4e57, roughness: 0.8 }));
    roof.rotation.set(Math.PI / 2, 0, 0); roof.scale.set(1, 1, 0.45); roof.position.set(-9.5, 4.9, 0);
    roof.castShadow = true; g.add(roof);
    box(4.2, 0.15, 18, 0x4a4e57, -4.2, 3.6, 0, g);
  }
  return g;
}

/** def: { id, name, type: 'station'|'depot', serves: [...], at: <layout label> } -> stop with .object placed on the line */
export async function buildStop(track, def) {
  let object, meta = null;
  try {
    if (!def.id) throw new Error('no pack');
    const url = `./packs/${def.id}`;
    const res = await fetch(`${url}/manifest.json`);
    if (!res.ok) throw new Error('no pack');
    meta = await res.json();
    if (meta.kind !== 'stop') throw new Error(`${def.id}: not a stop pack`);
    object = (await new GLTFLoader().loadAsync(`${url}/${meta.files.model}`)).scene;
    object.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  } catch (e) {
    if (e.message !== 'no pack') console.warn(`stop pack ${def.id} failed, using placeholder:`, e.message);
  }
  const loc = locate(track, def.at, def.offsetM || 0);
  // A stop may stand on raised track if it is level there; its rails are that high over the ground.
  if (Math.abs(loc.seg.h1 - loc.seg.h0) > 1e-6) throw new Error(`stop "${def.name || def.at}" stands on a gradient: stops are on the level`);
  const railHeightM = loc.seg.h0;
  object ||= def.bare ? new THREE.Group() : placeholder(def.type, railHeightM, def.lengthM);   // (`bare`: another stop's pack has this one's platform)
  const f = segFrame(loc.seg, loc.d, loc.dir);
  const z = f.tan.clone().setY(0).normalize();
  const y = THREE.Object3D.DEFAULT_UP;
  const x = new THREE.Vector3().crossVectors(y, z);
  const holder = new THREE.Group();
  holder.add(object);
  holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  holder.position.copy(f.pos).y += RAIL_TOP;
  // The viaduct's gap for a raised stop is cut from the layout's lengthM (it is built before any pack loads).
  if (railHeightM > 0.2 && meta?.stop?.lengthM && Math.abs(meta.stop.lengthM - (def.lengthM || 80)) > 0.5) console.warn(`stop "${def.name || def.at}": its pack is ${meta.stop.lengthM} m long but the layout leaves a gap of ${def.lengthM || 80} m in the viaduct; give the layout entry the pack's lengthM`);
  const stop = {
    ...def,
    type: meta?.stop?.type || def.type,
    serves: def.serves || meta?.stop?.serves,   // the layout says who calls here; the pack only suggests
    pos: f.pos.clone(),
    lengthM: meta?.stop?.lengthM || def.lengthM || 60,
    railHeightM,
    seg: loc.seg, d: loc.d,              // where a train's middle stands when it calls here
    object: holder,
  };
  loc.seg.stops.push(stop);              // the track knows its stops, so a train can find them on its route
  return stop;
}
