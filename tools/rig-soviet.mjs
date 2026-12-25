// node tools/rig-soviet.mjs scratch/slim.glb (after slim-glb.py, see the pack's provenance).
// AJAY.K's model only. Work in metres throughout, with the same orientation and scale
// as import-model.sh 13.75 noflip. Keep the embedded JPEGs and materials verbatim.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { checkTrucks } from '../generators/pack.mjs';

const dir = 'packs/train-loco-soviet/';
const manifest = JSON.parse(readFileSync(dir + 'manifest.json'));
const train = manifest.train;
const V = (...args) => new T.Vector3(...args);
const shift = (...args) => new T.Matrix4().makeTranslation(...args);
const turn = a => new T.Matrix4().makeRotationX(a);
const scale = (...args) => new T.Matrix4().makeScale(...args);

function glb(json, data) {
  const header = Buffer.from(JSON.stringify(json));
  const n = (header.length + 3) & ~3;
  const out = Buffer.alloc(28 + n + data.length, 32);
  [0x46546c67, 2, out.length, n, 0x4e4f534a].forEach((v, i) => out.writeUInt32LE(v, i * 4));
  header.copy(out, 20);
  out.writeUInt32LE(data.length, 20 + n);
  out.write('BIN\0', 24 + n);
  data.copy(out, 28 + n);
  return out;
}

async function read(path) {
  const bytes = readFileSync(path);
  assert.equal(bytes.readUInt32LE(), 0x46546c67);
  const end = 20 + bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, end)), data = bytes.subarray(end + 8);
  assert(json.buffers.length === 1 && !json.buffers[0].uri && json.images.every(i => i.bufferView != null));
  // Decode only the geometry in Node. No DOM, image decoding or external resources.
  const plain = glb({ ...json, materials: json.materials.map(() => ({})) }, data);
  const { scene, parser } = await new GLTFLoader().parseAsync(plain.buffer, '');
  return { scene, parser, json, data };
}

const { scene, parser, json, data } = await read(process.argv[2]);
const bounds = () => new T.Box3().setFromObject(scene);
scene.scale.setScalar(train.lengthM / bounds().getSize(V()).z);
const box = bounds();
scene.position.copy(box.getCenter(V())).negate();
scene.position.y = -box.min.y;
scene.updateMatrixWorld();
const source = new Map();
scene.traverse(o => {
  if (!o.isMesh) return;
  const mesh = json.meshes[parser.associations.get(o).meshes];
  source.set(mesh.name, { geometry: o.geometry.applyMatrix4(o.matrixWorld), material: mesh.primitives[0].material });
});
assert.equal(source.size, 49);

// Split by connected triangles, welding UV and hard-normal seams for connectivity
// only. Keep the original indices (including both sides of every seam) for export.
function islands({ geometry, material }) {
  const p = geometry.attributes.position, idx = geometry.index.array;
  const parent = [], seen = new Map();
  function root(i) { return parent[i] === i ? i : parent[i] = root(parent[i]); }
  for (let i = 0; i < p.count; i++) {
    const key = V().fromBufferAttribute(p, i).multiplyScalar(1e5).round().toArray().join();
    parent[i] = seen.get(key) ?? i;
    seen.set(key, parent[i]);
  }
  for (let i = 0; i < idx.length; i += 3) {
    for (let j = 1; j <= 2; j++) parent[root(idx[i+j])] = root(idx[i]);
  }
  const groups = new Map();
  for (const i of idx) {
    const k = root(i);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  }
  return Array.from(groups.values(), ids => {
    const b = new T.Box3();
    for (const i of ids) b.expandByPoint(V().fromBufferAttribute(p, i));
    return { geometry, material, ids, c: b.getCenter(V()), size: b.getSize(V()) };
  });
}

const parts = [];
function part(name, pos = V(), angle = 0) {
  const groups = new Map();
  parts.push({ name, pos, angle, groups });
  // Transforms passed to add() map from the slim model in pack space to node space.
  return function add(piece, matrix = new T.Matrix4()) {
    const { geometry, material, ids = geometry.index.array } = piece;
    if (!groups.has(material)) groups.set(material, { positions: [], normals: [], uv: [], indices: [] });
    const { positions, normals, uv, indices } = groups.get(material);
    const a = geometry.attributes, normal = new T.Matrix3().getNormalMatrix(matrix), used = new Map();
    for (const i of ids) {
      if (!used.has(i)) {
        used.set(i, positions.length / 3);
        positions.push(...V().fromBufferAttribute(a.position, i).applyMatrix4(matrix));
        normals.push(...V().fromBufferAttribute(a.normal, i).applyNormalMatrix(normal));
        uv.push(a.uv.getX(i), a.uv.getY(i));
      }
      indices.push(used.get(i));
    }
  };
}

const body = part('body'), pony = part('pony');
const pieces = {};
for (const [name, mesh] of source) {
  const key = name.split('_')[0];
  (pieces[key] ??= []).push(mesh);
}
function take(key) {
  const meshes = pieces[key];
  delete pieces[key];
  return meshes.flatMap(islands);
}

const wheelsets = [], rods = [];
const driverY = .666, smallY = .32975;
const wheels = ['Cylinder.007', 'wheel1', 'wheel2', 'wheel2.001', 'wheel2.002',
                'Cylinder.128', 'Cylinder.001', 'Cylinder.005', 'Cylinder.006'].map((key, i) => {
  const driver = key.startsWith('wheel');
  const meshes = pieces[key];
  delete pieces[key];
  // Full circular tyre, not the asymmetric balance weight or bolt heads.
  const tyre = meshes.find(m => m.geometry.boundingBox.getSize(V()).y > (driver ? 1.4 : .65));
  const centre = tyre.geometry.boundingBox.getCenter(V());
  const radiusM = driver ? driverY : smallY, zM = centre.z;
  const node = 'wheelset_' + (i + 1), add = part(node, V(0, radiusM, zM));
  wheelsets.push({ node, zM, radiusM });
  for (const mesh of meshes) {
    const p = mesh.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = V().fromBufferAttribute(p, k).sub(centre);
      if (driver) {
        // The import stood on its .713 m flange. Level the conical .654-.674 m
        // tread at the rail and turn down the deep flange to 28 mm.
        const r = Math.hypot(v.y, v.z);
        if (mesh === tyre && r > .65) {
          const f = (r > .7 ? radiusM + .028 : radiusM) / r;
          v.y *= f; v.z *= f;
        }
        // The download mirrors the gear. Bake a quarter turn into the right wheel.
        if (v.x < 0) [v.y, v.z] = [-v.z, v.y];
      }
      p.setXYZ(k, ...v);
    }
    if (driver) {
      const n = mesh.geometry.attributes.normal;
      for (let k = 0; k < n.count; k++) if (p.getX(k) < 0) n.setXYZ(k, n.getX(k), -n.getZ(k), n.getY(k));
    }
    add(mesh);
  }
  return { add, centre, zM, node };
});
const main = wheels[3];
for (const piece of take('Cylinder.136')) {
  const w = wheels.find(w => Math.abs(w.zM - piece.c.z) < .01);
  w.add(piece, shift(.00145, -piece.c.y, -piece.c.z));
}
const slides = [], links = [];
for (const piece of take('sIde guns')) {
  const { x, y, z } = piece.c;
  if (Math.abs(z - 5.787) < .01 && Math.abs(x) < .7) wheels[0].add(piece, shift(.00226, -y, -z));
  else if (Math.abs(x) < .01 && y < .5) pony(piece);
  // Fixed covers on the front of both cylinders project across the pony
  // wheel in the source. Keep their bases, ending before the tyre.
  else if (Math.abs(x) > .8 && y < 1.1 && z > 5.4)
    body(piece, shift(0, 0, 5.305).multiply(scale(1, 1, .15)).multiply(shift(0, 0, -5.305)));
  else if (z > 3.35 && z < 3.9 && y < 1) slides.push(piece);
  else body(piece);
}
for (const piece of take('Cylinder.110')) {
  const { x, y, z } = piece.c;
  if (Math.abs(x) > 1.1 && y < 1.1 && Math.abs(z - 3.325) < .12) slides.push(piece);
  else body(piece);
}
for (const piece of take('front iron1')) {
  const { x, y, z } = piece.c;
  if (Math.abs(x) > .98 && z < 2.95 && y < 1.3) links.push(piece);
  else body(piece);
}
const p1 = take('p1'), p2 = take('p2'), p3 = take('p3');
for (const meshes of Object.values(pieces)) for (const mesh of meshes) body(mesh);

// End centres measured on the round eyes of p1/p2 and the cap and return
// crank on p3. Fit each bar between its bearings, preserving the transverse
// section. The two piston rods on each side have separate lines of stroke.
const angle = (a, b) => Math.atan2(b.y - a.y, a.z - b.z);
function bar(a, b, length) {
  return scale(1, 1, length / a.distanceTo(b)).multiply(turn(-angle(a, b)))
    .multiply(shift(-a.x, -a.y, -a.z));
}
const axle = V(0, driverY, main.zM);
for (const side of [1, -1]) {
  const suffix = side > 0 ? 'L' : 'R', quarter = side > 0 ? 0 : Math.PI / 2;
  const here = piece => side * piece.c.x > 0;
  const crank = (y, z) => {
    const dy = y - main.centre.y, dz = z - main.zM;
    const phaseRad = Math.atan2(-dy, dz) + quarter, crankRadiusM = Math.hypot(dy, dz);
    const offset = V(0, -crankRadiusM * Math.sin(phaseRad), crankRadiusM * Math.cos(phaseRad));
    return { offset, pin: axle.clone().add(offset), fields: { wheelset: main.node, crankRadiusM, phaseRad } };
  };
  const { offset, pin, fields } = crank(.393, .475);
  const driven = { axleYM: driverY, axleZM: main.zM };
  const coupling = 'rod_coupling_' + suffix, couple = part(coupling, pin);
  rods.push({ type: 'coupling', node: coupling, ...fields });

  // Only the rear span is modelled. Repeat its shank, bearing and pin at
  // the actual axle spacing. The original rear pin is slightly out of line.
  const rear = p3.filter(p => here(p) && p.c.z < 0);
  for (const w of wheels.slice(1, 5)) {
    const dz = w.zM - main.zM;
    const next = wheels[wheels.indexOf(w) + 1];
    for (const piece of rear) {
      const { c, size } = piece;
      if (size.z > 1) {
        if (w !== wheels[4]) couple(piece, shift(side * .852, 0, dz)
          .multiply(scale(1, 1, (w.zM - next.zM) / size.z)).multiply(shift(-c.x, -c.y, -c.z - size.z / 2)));
      } else if (size.y > .25) {
        couple(piece, shift(side * .852 - c.x * .5, 0, dz)
          .multiply(scale(.5, 1, 1)).multiply(shift(0, -c.y, -c.z)));
      } else if (size.y < .13) {
        const end = w === main ? 1.042 : .876;
        w.add(piece, shift(side * (.765 + end) / 2, offset.y, offset.z)
          .multiply(scale((end - .765) / size.x, 1, 1)).multiply(shift(-c.x, -c.y, -c.z)));
      } else if (c.x * side > .92 && w !== main) {
        w.add(piece, shift(side * .88, offset.y, offset.z)
          .multiply(shift(-side * .935, -.373, 1.121)));
      }
    }
  }

  for (const upper of [true, false]) {
    const id = (upper ? 'upper_' : 'lower_') + suffix;
    const node = 'rod_main_' + id, crosshead = 'crosshead_' + id;
    const x = side * (upper ? .936 : .996), y = upper ? .874 : .450;
    const start = V(x, y, 3.266);
    const lengthM = Math.hypot(start.z - .475, y - (driverY + .393 - main.centre.y));
    start.z = pin.z + Math.sqrt(lengthM ** 2 - (pin.y - y) ** 2);
    const add = part(node, start, angle(start, pin)), slide = part(crosshead, start);
    rods.push({ type: 'connecting', node, ...fields, lengthM, ...driven, crosshead });
    for (const piece of p1.filter(here)) {
      if ((Math.abs(piece.c.x) < .88) !== upper || piece.size.x > .1) continue;
      const a = V(piece.c.x, upper ? .904 : .566, upper ? 3.300 : 3.293);
      const b = V(piece.c.x, upper ? .452 : .391, upper ? .585 : .557);
      if (piece.size.z > 2) add(piece, bar(a, b, lengthM));
      else slide(piece, shift(-piece.c.x, -piece.c.y, -.04 - piece.c.z));
    }
    for (const piece of slides.filter(here)) {
      const c = piece.c;
      if ((c.y > .7) !== upper) continue;
      // Crosshead castings were in the full-width body mesh. Centre them
      // over the rod eyes and run the piston shafts into their glands even
      // at the back of the stroke.
      if (Math.abs(c.x) > 1.1) slide(piece, scale(.28, 1, 1)
        .multiply(shift(-side * 1.297, -(upper ? .911 : .488), -3.325)));
      else if (piece.size.z > .6) slide(piece, scale(.65, .75, 1.83)
        .multiply(shift(-c.x, -c.y, -3.35)));
      else slide(piece, scale(.65, .75, 1).multiply(shift(-side * .962, -y, -3.36)));
    }
  }

  const eccentric = crank(.51177, .57931);
  const pivot = V(side * 1.122, 1.466, 2.784);
  const foot0 = V(0, 1.149, 2.887), reach = Math.hypot(foot0.y - pivot.y, foot0.z - pivot.z);
  const lengthM = Math.hypot(foot0.y - (driverY + .51177 - main.centre.y), foot0.z - .57931);
  const D = Math.hypot(axle.y - pivot.y, axle.z - pivot.z);
  assert(Math.abs(lengthM - reach) < D - eccentric.fields.crankRadiusM &&
         lengthM + reach > D + eccentric.fields.crankRadiusM);
  // Lower of the two circle intersections (the link hangs from its top).
  const delta = eccentric.pin.clone().sub(pivot); delta.x = 0;
  const d = delta.length(), along = (reach ** 2 + d ** 2 - lengthM ** 2) / (2 * d);
  const out = Math.sqrt(reach ** 2 - along ** 2);
  const foot = pivot.clone().addScaledVector(delta, along / d);
  foot.y += delta.z * out / d;
  foot.z -= delta.y * out / d;
  foot.x = side * 1.073;
  const swing = Math.atan2(foot.z - pivot.z, foot.y - pivot.y) - Math.atan2(foot0.z - pivot.z, foot0.y - pivot.y);
  const link = 'link_' + suffix, node = 'rod_eccentric_' + suffix;
  const rock = part(link, pivot), add = part(node, foot, angle(foot, eccentric.pin));
  rods.push({ type: 'rocking', node, ...eccentric.fields, link, lengthM, ...driven });
  for (const piece of links.filter(here)) rock(piece, turn(swing)
    .multiply(shift(-side * 1.009, -pivot.y, -pivot.z)));
  for (const piece of p2.filter(here)) {
    const { c, size } = piece;
    if (size.z > 2) add(piece, bar(V(c.x, 1.150, 2.920), V(c.x, .520, .584), lengthM));
    else if (size.x > .2) {
      rock(piece, shift(-side * .03, foot.y - pivot.y, foot.z - pivot.z)
        .multiply(scale(.44, 1, 1)).multiply(shift(-c.x, -c.y, -c.z)));
      body(piece, shift(side * .69, pivot.y, pivot.z).multiply(scale(3.3, 1, 1)).multiply(shift(-c.x, -c.y, -c.z)));
    } else if (c.z > 2) add(piece, shift(-c.x, -c.y, -.04 - c.z));
    else {
      // Bridge the outer end of the common crank pin to the eccentric eye.
      const arm = size.y > .12;
      main.add(piece, turn(quarter).multiply(shift(side * (arm ? 1.044 : 1.073), 0, 0))
        .multiply(scale(arm ? 2.5 : 1, 1, 1)).multiply(shift(-c.x, -main.centre.y, -main.zM)));
    }
  }
}

train.animation = 'rods';
train.restsOnZM = [wheels[1].zM, wheels[4].zM];
train.trucks = [
  { name: 'pony', restsOnZM: [wheels[0].zM, wheels[0].zM], nodes: ['pony', wheels[0].node] },
  { name: 'trailing truck', restsOnZM: [wheels[5].zM, wheels[8].zM], nodes: wheels.slice(5).map(w => w.node) },
];
Object.assign(train, { wheelsets, rods });

// Repack the indexed primitives, one per material within each moving part.
const output = { ...json, nodes: [], meshes: [], scenes: [{ nodes: [] }], scene: 0,
  accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
const chunks = [];
function view(bytes) {
  const buffer = output.buffers[0], byteLength = bytes.length;
  const index = output.bufferViews.push({ buffer: 0, byteOffset: buffer.byteLength, byteLength }) - 1;
  const pad = (4 - byteLength % 4) % 4;
  chunks.push(bytes, Buffer.alloc(pad));
  buffer.byteLength += byteLength + pad;
  return index;
}
output.images = json.images.map(image => {
  const { byteOffset, byteLength } = json.bufferViews[image.bufferView];
  return { ...image, bufferView: view(data.subarray(byteOffset, byteOffset + byteLength)) };
});
function accessor(values, type, extent = {}) {
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type];
  const array = width > 1 ? Float32Array.from(values) :
    values.some(i => i > 65535) ? Uint32Array.from(values) : Uint16Array.from(values);
  const componentType = width > 1 ? 5126 : array.BYTES_PER_ELEMENT === 4 ? 5125 : 5123;
  return output.accessors.push({ bufferView: view(Buffer.from(array.buffer)), componentType,
    count: array.length / width, type, ...extent }) - 1;
}
for (const { name, pos, angle, groups } of parts) {
  assert(groups.size, name);
  const primitives = Array.from(groups, ([material, { positions, normals, uv, indices }]) => {
    const b = new T.Box3().setFromArray(Float32Array.from(positions));
    const POSITION = accessor(positions, 'VEC3', { min: b.min.toArray(), max: b.max.toArray() });
    return { material, indices: accessor(indices, 'SCALAR'),
      attributes: { POSITION, NORMAL: accessor(normals, 'VEC3'), TEXCOORD_0: accessor(uv, 'VEC2') } };
  });
  const mesh = output.meshes.push({ primitives }) - 1;
  const node = { name, mesh, translation: pos.toArray() };
  if (angle) node.rotation = [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)];
  output.scenes[0].nodes.push(output.nodes.push(node) - 1);
}
const file = dir + 'model.glb', bytes = glb(output, Buffer.concat(chunks));
writeFileSync(file, bytes);
const result = (await read(file)).scene;
checkTrucks(result, train);
// Check the exported transforms and rolling surfaces, including the less
// visible side. A flange can extend below the rail, never the tread.
for (const w of wheelsets) {
  const obj = result.children.find(o => o.name === w.node);
  assert.deepEqual(obj.position.toArray(), [0, w.radiusM, w.zM]);
  assert.deepEqual(obj.quaternion.toArray(), [0, 0, 0, 1]);
  assert.deepEqual(obj.scale.toArray(), [1, 1, 1]);
  const tread = [0, 0];
  obj.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), r = Math.hypot(p.getY(i), p.getZ(i));
      assert(r <= w.radiusM + .03);
      if (Math.abs(Math.abs(x) - .7175) < .05 && Math.abs(r - w.radiusM) < .001)
        tread[Number(x > 0)]++;
    }
  });
  assert(tread.every(n => n >= 16), w.node);
}
for (const r of rods) {
  const obj = result.children.find(o => o.name === r.node);
  const end = V(0, 0, -(r.lengthM || 0)).applyQuaternion(obj.quaternion).add(obj.position);
  const a = result.getObjectByName(r.wheelset).position;
  assert(Math.abs(end.y - a.y + r.crankRadiusM * Math.sin(r.phaseRad)) < 1e-6);
  assert(Math.abs(end.z - a.z - r.crankRadiusM * Math.cos(r.phaseRad)) < 1e-6);
}
const b = new T.Box3().setFromObject(result, true), size = b.getSize(V());
let triangles = 0;
result.traverse(o => { if (o.isMesh) triangles += o.geometry.index.count / 3; });
console.log({ triangles, materials: output.materials.length, bytes: bytes.length, bounds: b });
assert(Math.abs(size.z - train.lengthM) < .01 && size.x <= 3.1 && b.max.y <= 4.6 && b.min.y >= -.03);
train.widthM = +size.x.toFixed(3);
train.heightM = +b.max.y.toFixed(3);
writeFileSync(dir + 'manifest.json', JSON.stringify(manifest, null, 2) + '\n');
