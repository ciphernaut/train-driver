// Makes a third-party model into a prop pack's model.glb: scaled to a real size, turned so its
// longer side lies along X, stood on the ground with the middle of its footprint at the origin
// (generators/INSTRUCTIONS.md, kind "prop"). Only the GLB's own description is rewritten (one
// new root node over what was there); meshes and textures are passed through untouched, and
// nothing in the file is run. Slim a heavy model with tools/slim-glb.py first.
//
//   node tools/import-prop.mjs <in.glb> <pack-id> (--height <m> | --length <m>) [--drop '<regex>'] [--sink <m>]
//
// --drop leaves out the nodes whose name matches (a backdrop, a ground plane) and all under them.
// --sink stands it that much lower (a boat's draught). Prints what goes in the manifest's "prop".
import fs from 'node:fs';
import * as THREE from 'three';

const [src, id, ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
if (!src || !id || !(opt.height || opt.length)) { console.error('usage: node tools/import-prop.mjs <in.glb> <pack-id> (--height <m> | --length <m>) [--drop <regex>] [--sink <m>]'); process.exit(1); }

const buf = fs.readFileSync(src);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jsonLen = buf.readUInt32LE(12), doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')), bin = buf.subarray(20 + jsonLen);

const drop = opt.drop ? new RegExp(opt.drop) : null;
const kept = list => (list || []).filter(n => !(drop && drop.test(doc.nodes[n].name || '')));
const local = n => {
  const m = new THREE.Matrix4();
  if (n.matrix) return m.fromArray(n.matrix);
  return m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
};
const box = new THREE.Box3(), corner = new THREE.Vector3();
let triangles = 0;
function walk(i, parent) {
  const n = doc.nodes[i], world = parent.clone().multiply(local(n));
  n.children = kept(n.children);
  if (n.mesh != null) for (const p of doc.meshes[n.mesh].primitives) {
    const a = doc.accessors[p.attributes.POSITION];
    if (!a.min || !a.max) throw new Error('a mesh has no bounds');
    for (let k = 0; k < 8; k++) box.expandByPoint(corner.set(k & 1 ? a.max[0] : a.min[0], k & 2 ? a.max[1] : a.min[1], k & 4 ? a.max[2] : a.min[2]).applyMatrix4(world));
    triangles += (p.indices != null ? doc.accessors[p.indices].count : a.count) / 3;
  }
  for (const c of n.children) walk(c, world);
}
const scene = doc.scenes[doc.scene || 0];
scene.nodes = kept(scene.nodes);
for (const i of scene.nodes) walk(i, new THREE.Matrix4());

const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
const turn = size.z > size.x;                                 // the longer side goes along X
const scale = opt.height ? Number(opt.height) / size.y : Number(opt.length) / Math.max(size.x, size.z);
const fix = new THREE.Matrix4().makeTranslation(0, -Number(opt.sink || 0), 0)
  .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))
  .multiply(new THREE.Matrix4().makeRotationY(turn ? Math.PI / 2 : 0))
  .multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z));
doc.nodes.push({ name: 'prop', matrix: fix.toArray(), children: scene.nodes });
scene.nodes = [doc.nodes.length - 1];

let json = Buffer.from(JSON.stringify(doc), 'utf8');
if (json.length % 4) json = Buffer.concat([json, Buffer.alloc(4 - json.length % 4, 0x20)]);
const head = Buffer.alloc(20);
head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + json.length + bin.length, 8);
head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
fs.mkdirSync(`packs/${id}`, { recursive: true });
fs.writeFileSync(`packs/${id}/model.glb`, Buffer.concat([head, json, bin]));
const r = v => Math.round(v * 100) / 100;
console.log(JSON.stringify({ id, lengthM: r((turn ? size.z : size.x) * scale), widthM: r((turn ? size.x : size.z) * scale), heightM: r(size.y * scale - Number(opt.sink || 0)), scale: +scale.toPrecision(5), turned: turn, triangles: Math.round(triangles), bytes: 20 + json.length + bin.length, asset: doc.asset.extras || null }));
