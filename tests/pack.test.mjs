// The pack check for machine parts (Task 4): whatever checkMoving refuses, the pack check
// refuses, and a moving node must be a direct child of the root, unturned and unscaled.
// A three.js Group built in the test stands for the model.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkExtras, checkWheelsets, checkTrucks, pickSchemaVersion } from '../generators/pack.mjs';

const model = () => { const s = new THREE.Group(); for (const n of ['fixed', 'propeller', 'wheelset_1']) { const o = new THREE.Group(); o.name = n; s.add(o); } return s; };
const meta = extra => ({ wheelsets: [{ node: 'wheelset_1', zM: 0, radiusM: 0.3 }], ...extra });
const spin = { node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 };

test('a pack with none of the new fields passes', () => checkExtras(model(), meta({})));

test('a good moving part passes', () => checkExtras(model(), meta({ moving: [spin] })));

test('a moving node must be in the model', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'fan' }] })), /fan/));

test('a moving node must be a direct child of the root, unturned and unscaled', () => {
  const nested = model();
  nested.getObjectByName('fixed').add(nested.getObjectByName('propeller'));
  assert.throws(() => checkExtras(nested, meta({ moving: [spin] })), /propeller/);
  const turned = model();
  turned.getObjectByName('propeller').rotation.y = 0.1;
  assert.throws(() => checkExtras(turned, meta({ moving: [spin] })), /propeller/);
  const scaled = model();
  scaled.getObjectByName('propeller').scale.setScalar(2);
  assert.throws(() => checkExtras(scaled, meta({ moving: [spin] })), /propeller/);
});

test('a wheelset cannot also be a machine part', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'wheelset_1' }] })), /wheelset_1/));

test('whatever checkMoving refuses, the pack check refuses', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, by: 'pilee' }] })), /pilee/));

test('a part moved by pile or rods is accepted, spinning or sliding', () => {
  const slide = by => ({ node: 'propeller', kind: 'slide', axis: 'x', by, travelM: 0.2 });
  checkExtras(model(), meta({ moving: [{ ...spin, by: 'pile' }] }));
  checkExtras(model(), meta({ moving: [{ ...spin, by: 'rods' }] }));
  checkExtras(model(), meta({ moving: [slide('pile')] }));
  checkExtras(model(), meta({ moving: [slide('rods')] }));
});

test('couples and tyres are true or false', () => {
  checkExtras(model(), meta({ couples: false, tyres: true }));
  assert.throws(() => checkExtras(model(), meta({ couples: 'no' })), /couples/);
  assert.throws(() => checkExtras(model(), meta({ tyres: 1 })), /tyres/);
});

test('moving, when the manifest has it, is a list', () => {
  checkExtras(model(), meta({}));
  for (const moving of [false, null, { node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 }])
    assert.throws(() => checkExtras(model(), meta({ moving })), /moving is not a list/);
});

// --- Task 5: a jackshaft, a wheelset that carries no rail wheels ------------------------------------

// A rail wheelset's mesh, as a pack's model would be: a node named on the root, standing on its
// axle at [0, radiusM, zM], with local vertices at the rail lines — the tyre (x = ±0.665) and
// the rail head (x = ±0.77) — at mesh-local Y = -radiusM.
const railWheel = (name, radiusM, zM, xs = [.665, .77]) => {
  const pts = [];
  for (const s of [-1, 1]) for (const x of xs) for (const z of [-0.3, 0.3]) pts.push(s * x, -radiusM, z);
  const wheel = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)),
    new THREE.MeshNormalMaterial());
  wheel.name = name;
  wheel.position.set(0, radiusM, zM);
  return wheel;
};

// A jackshaft mesh: `vertices` are local (x, y, z) about its node at [0, axleYM, zM].
const jackshaftMesh = (vertices, axleYM = 0.99, zM = 3.2) => {
  const shaft = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3)),
    new THREE.MeshNormalMaterial());
  shaft.name = 'jackshaft';
  shaft.position.set(0, axleYM, zM);
  return shaft;
};

// One rail wheelset (r 0.99) at Z 1.5 and one jackshaft (sharing its radius) ahead at Z 3.2;
// `patch` overrides the jackshaft's entry.
const wheelsets = (patch = {}) => [
  { node: 'wheelset_1', zM: 1.5, radiusM: 0.99 },
  { node: 'jackshaft', zM: 3.2, radiusM: 0.99, jackshaft: true, axleYM: 0.99, ...patch },
];

const wheelScene = shaft => {
  const scene = new THREE.Group();
  scene.add(railWheel('wheelset_1', 0.99, 1.5));
  if (shaft) scene.add(shaft);
  scene.updateMatrixWorld(true);
  return scene;
};

test('a jackshaft stands off the rails and is accepted', () => {
  // A plain cylinder along the shaft, with its crank pins at the wheels' crank radius.
  const shaft = jackshaftMesh([[0.8, 0, 0], [-0.8, 0, 0], [1.15, -0.28, 0.28], [1.15, 0.28, -0.28]]);
  checkWheelsets(wheelScene(shaft), { wheelsets: wheelsets() });
});

test('a jackshaft that reaches the rails is refused', () => {
  // A vertex at Y 0.05, below the 0.1 m the shaft must keep above the rails at any angle.
  assert.throws(() =>
    checkWheelsets(wheelScene(jackshaftMesh([[0.8, -0.94, 0]])), { wheelsets: wheelsets() }), /jackshaft/);
});

test('a shaft clear as built but too low a quarter turn later is refused', () => {
  // A vertex 0.91 m ahead of the axis: 0.99 - 0.91 = 0.08 m above the rails once turned.
  assert.throws(() =>
    checkWheelsets(wheelScene(jackshaftMesh([[0.8, 0, 0.91]])), { wheelsets: wheelsets() }), /jackshaft/);
});

test('a jackshaft\'s clearance uses a nested mesh\'s world matrix', () => {
  const shaft = new THREE.Group();
  shaft.name = 'jackshaft';
  shaft.position.set(0, 0.99, 0);
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.99, 0], 3)),
    new THREE.MeshNormalMaterial());
  // Nested and offset below the shaft's axis: its local vertex looks clear about (y 0.99, z 0),
  // but in the world it stands at y = 0.08, below Y = 0.1.
  mesh.position.set(0, -1.9, 0);
  shaft.add(mesh);
  assert.throws(() => checkWheelsets(wheelScene(shaft), { wheelsets: wheelsets({ zM: 0 }) }), /jackshaft/);
  // Offset so the same vertex is at the shaft's height in the world, it is accepted.
  mesh.position.set(0, -0.99, 0);
  assert.doesNotThrow(() => checkWheelsets(wheelScene(shaft), { wheelsets: wheelsets({ zM: 0 }) }));
});

test('the flag must be boolean, the shaft nonempty and its radius finite and positive', () => {
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: wheelsets({ jackshaft: 'yes' }) }), /true or false/);
  assert.throws(() => checkWheelsets(wheelScene(jackshaftMesh([])), { wheelsets: wheelsets() }), /no mesh/);
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: wheelsets({ radiusM: 0 }) }), /finite and positive/);
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: wheelsets({ radiusM: NaN }) }), /finite and positive/);
});

test('a jackshaft whose radiusM is no rail wheel\'s is refused', () => {
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: wheelsets({ radiusM: 0.5 }) }), /radiusM/);
});

test('a jackshaft and its rail wheelset may not be the same node', () => {
  // One node declared twice in wheelsets, once as a rail wheelset and once as a jackshaft: the
  // nested mesh satisfies both the rail-contact and the clearance checks, so only the node
  // rules catch it.
  const scene = new THREE.Group();
  const node = new THREE.Group();
  node.name = 'shaft';
  node.position.set(0, 0.99, 1.5);
  const pts = [];
  for (const s of [-1, 1]) for (const x of [.665, .77]) for (const z of [-0.3, 0.3]) pts.push(s * x, -0.99, z);
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)),
    new THREE.MeshNormalMaterial());
  mesh.position.set(0, 0.99, 0);
  node.add(mesh);
  scene.add(node);
  scene.updateMatrixWorld(true);
  const rail = { node: 'shaft', zM: 1.5, radiusM: 0.99 };
  assert.throws(() => checkWheelsets(scene, { wheelsets: [rail, { ...rail, jackshaft: true, axleYM: 0.99 }] }), /shaft.*listed twice/);
  // A proper shaft whose matching rail wheelset is a distinct node still passes.
  checkWheelsets(wheelScene(jackshaftMesh([[0.8, 0, 0]])), { wheelsets: wheelsets() });
});

test('a jackshaft without axleYM, or with one that is not a number, is refused', () => {
  const without = [
    { node: 'wheelset_1', zM: 1.5, radiusM: 0.99 },
    { node: 'jackshaft', zM: 3.2, radiusM: 0.99, jackshaft: true },
  ];
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: without }), /axleYM/);
  assert.throws(() => checkWheelsets(wheelScene(), { wheelsets: wheelsets({ axleYM: 'high' }) }), /axleYM/);
});

test('a rail wheelset is checked as it always was', () => {
  // Contacts missing at the tyre line x = ±0.665: the mesh meets only the rail head.
  const narrow = new THREE.Group();
  narrow.add(railWheel('wheelset_1', 0.99, 1.5, [0.77]));
  narrow.updateMatrixWorld(true);
  assert.throws(() => checkWheelsets(narrow, { wheelsets: [wheelsets()[0]] }), assert.AssertionError);
  // The wheel standing off its axle height.
  const high = wheelScene();
  high.getObjectByName('wheelset_1').position.y = 1.09;
  assert.throws(() => checkWheelsets(high, { wheelsets: [wheelsets()[0]] }), assert.AssertionError);
});

test('a jackshaft ahead of what the vehicle rests on is not an unassigned axle', () => {
  const scene = wheelScene(jackshaftMesh([[0.8, 0, 0]]));
  checkTrucks(scene, { restsOnZM: [1.5, -1.5], wheelsets: wheelsets() });
  assert.throws(() => checkTrucks(scene, { restsOnZM: [1.5, -1.5], wheelsets: [
    { node: 'wheelset_1', zM: 1.5, radiusM: 0.99 },
    { node: 'jackshaft', zM: 3.2, radiusM: 0.99, axleYM: 0.99 },
  ] }), /Unassigned axle jackshaft/);
});

test('a jackshaft listed in a truck is refused, even with valid rail axles at its ends', () => {
  const scene = wheelScene(jackshaftMesh([[0.8, 0, 0]]));
  assert.throws(() => checkTrucks(scene, {
    restsOnZM: [1.5, -1.5],
    trucks: [{ name: 'shaft truck', restsOnZM: [1.5, 1.5], nodes: ['wheelset_1', 'jackshaft'] }],
    wheelsets: wheelsets(),
  }), /jackshaft/);
});

test('a jackshaft at an end of a truck\'s span is refused', () => {
  const scene = wheelScene(jackshaftMesh([[0.8, 0, 0]], 0.99, 1.5));
  assert.throws(() => checkTrucks(scene, {
    restsOnZM: [2, -1.5],
    trucks: [{ name: 'shaft span truck', restsOnZM: [1.5, 1.5], nodes: ['wheelset_1'] }],
    wheelsets: wheelsets({ zM: 1.5 }),
  }), /jackshaft/);
});

test('a jackshaft at an end of restsOnZM is refused', () => {
  const scene = wheelScene(jackshaftMesh([[0.8, 0, 0]]));
  assert.throws(() =>
    checkTrucks(scene, { restsOnZM: [3.2, -1.5], wheelsets: wheelsets() }), /jackshaft/);
});

test('schema 1.3.0 for a jackshaft, a steam-driven part, or both together', () => {
  assert.equal(pickSchemaVersion(true, { wheelsets: wheelsets() }), '1.3.0');
  assert.equal(pickSchemaVersion(true, { moving: [{ ...spin, by: 'steam' }] }), '1.3.0');
  assert.equal(pickSchemaVersion(true, { wheelsets: wheelsets(), moving: [{ ...spin, by: 'steam' }] }), '1.3.0');
});

test('schema 1.4.0 for a part moved by pile or rods, alone or mixed with the older kinds', () => {
  assert.equal(pickSchemaVersion(true, { moving: [{ ...spin, by: 'pile' }] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { moving: [{ ...spin, by: 'rods' }] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { moving: [spin] }), '1.2.0');
  assert.equal(pickSchemaVersion(true, { moving: [{ ...spin, by: 'steam' }] }), '1.3.0');
  // Both orders mixed with a jackshaft: the newest rule wins whichever way round the list is.
  assert.equal(pickSchemaVersion(true, { wheelsets: wheelsets(), moving: [{ ...spin, by: 'pile' }, { ...spin, by: 'steam' }] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { wheelsets: wheelsets(), moving: [{ ...spin, by: 'steam' }, { ...spin, by: 'rods' }] }), '1.4.0');
  // A non-train pack never rises above 1.0.0 for its own fields.
  assert.equal(pickSchemaVersion(false, { moving: [{ ...spin, by: 'pile' }] }), '1.0.0');
});

test('the older schema rules stand: plain machine parts 1.2.0, rods, trucks and exhausts 1.1.0', () => {
  assert.equal(pickSchemaVersion(true, { moving: [spin] }), '1.2.0');
  assert.equal(pickSchemaVersion(true, { couples: false }), '1.2.0');
  assert.equal(pickSchemaVersion(true, { tyres: true }), '1.2.0');
  assert.equal(pickSchemaVersion(true, { restsOnZM: [2, -2] }), '1.1.0');
  assert.equal(pickSchemaVersion(true, { trucks: [{ name: 't', restsOnZM: [2, -2], nodes: ['fixed'] }] }), '1.1.0');
  assert.equal(pickSchemaVersion(true, { exhausts: [{ type: 'plume', node: 'propeller' }] }), '1.1.0');
  assert.equal(pickSchemaVersion(true, {}), '1.0.0');
  assert.equal(pickSchemaVersion(false, { moving: [spin], wheelsets: wheelsets() }), '1.0.0');
});
