// The pack check for machine parts (Task 4): whatever checkMoving refuses, the pack check
// refuses, and a moving node must be a direct child of the root, unturned and unscaled.
// A three.js Group built in the test stands for the model.
import test from 'node:test';
import assert from './assert.mjs';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { checkExtras, checkWheelsets, checkTrucks, checkOnRails, pickSchemaVersion } from '../generators/pack.mjs';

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

// --- Task 4: glows, a pack's own machine-lit materials and optional halos ------------------------

// A model with real meshes under named root groups: the engine lights the groups listed in
// `glows` and must leave every other mesh alone.
const glowMaterial = (name = 'Paint and masonry') =>
  new THREE.MeshStandardMaterial({ name, color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0 });
const glowMesh = material => new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), material);
const glowModel = () => {
  const s = new THREE.Group();
  for (const n of ['fixed', 'propeller', 'wheelset_1', 'empty']) {
    const o = new THREE.Group(); o.name = n; s.add(o);
  }
  s.getObjectByName('propeller').add(glowMesh(glowMaterial()));
  for (const n of ['port', 'fins', 'nestedGlow']) {
    const o = new THREE.Group(); o.name = n; s.add(o);
  }
  s.getObjectByName('port').add(glowMesh(glowMaterial()));
  s.getObjectByName('fins').add(glowMesh(glowMaterial()));
  s.getObjectByName('fixed').add(s.getObjectByName('nestedGlow'));
  s.getObjectByName('nestedGlow').add(glowMesh(glowMaterial()));
  const basic = new THREE.Group(); basic.name = 'basic'; basic.add(glowMesh(new THREE.MeshBasicMaterial())); s.add(basic);
  const mixed = new THREE.Group(); mixed.name = 'mixed';
  mixed.add(glowMesh([glowMaterial(), new THREE.MeshBasicMaterial()])); s.add(mixed);
  return s;
};
const glow = (patch = {}) => ({ node: 'port', by: 'pile', colour: '#62e4ce', ...patch });

test('glows: a real mesh under a named root group is accepted, halo omitted or 0.9', () => {
  checkExtras(glowModel(), meta({ glows: [glow()] }));
  checkExtras(glowModel(), meta({ glows: [glow({ halo: 0.9 })] }));
  checkExtras(glowModel(), meta({ glows: [glow({ above: 0.6 })] }));
  for (const by of ['revs', 'draught', 'steam', 'pile', 'rods', 'throttle'])
    checkExtras(glowModel(), meta({ glows: [glow({ by })] }));
  checkExtras(glowModel(), meta({ glows: [glow({ by: 'rods' }), glow({ node: 'fins', by: 'throttle', colour: '#902411', above: 0.6 })] }));
  checkExtras(glowModel(), meta({ glows: [] }));
  checkExtras(glowModel(), meta({}));
  // A node may also move: a glow leaves its transform alone.
  checkExtras(glowModel(), meta({ moving: [spin], glows: [glow({ node: 'propeller' })] }));
});

test('glows: halo must be a finite positive number, not coerced or treated as absent', () => {
  for (const halo of [0, -0.9, NaN, Infinity, -Infinity, null, true, false, '0.9', '']) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ halo })] })),
      /port[^\n]*halo/, `halo ${String(halo)}`);
  }
});

test('glows: the list and its entries must be shaped, and faults name the index', () => {
  for (const glows of [null, false, true, 0, 'glow', { node: 'port' }]) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows })), /glows is not a list/);
  }
  for (const bad of [null, 'port', 4, []]) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [bad] })), /#0/);
  }
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow(), null] })), /#1/);
});

test('glows: a missing, empty or non-string node name and a duplicate are refused by name or index', () => {
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: undefined })] })), /#0/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: '' })] })), /#0/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 5 })] })), /#0/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow(), glow({ colour: '#902411' })] })), /port/);
});

test('glows: missing, nested-only or empty targets and non-emissive materials are refused by name', () => {
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 'ghost' })] })), /ghost/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 'nestedGlow' })] })), /nestedGlow/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 'empty' })] })), /empty/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 'basic' })] })), /basic/);
  assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ node: 'mixed' })] })), /mixed/);
});

test('glows: state, colour and above are validated, naming the node', () => {
  for (const by of ['pilee', '', null, undefined, 4, 'revs ']) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ by })] })), /port/);
  }
  for (const colour of ['#62e4c', '62e4ce', '#gggggg', '#62e4ceff', 'teal', '', null, 0x62e4ce]) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ colour })] })), /port/);
  }
  for (const above of [-0.01, 1, 1.2, NaN, Infinity, -Infinity, '0.5', null, true]) {
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [glow({ above })] })), /port[^\n]*above/);
  }
});

test('schema 1.4.0 for glows alone or present but empty, mixed with steam or jackshaft', () => {
  assert.equal(pickSchemaVersion(true, { glows: [glow()] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { glows: [] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { glows: [glow()], moving: [{ ...spin, by: 'steam' }] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { glows: [glow()], wheelsets: wheelsets() }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { glows: [], moving: [spin] }), '1.4.0');
  assert.equal(pickSchemaVersion(true, { moving: [{ ...spin, by: 'steam' }] }), '1.3.0');
  assert.equal(pickSchemaVersion(true, { moving: [spin] }), '1.2.0');
  assert.equal(pickSchemaVersion(false, { glows: [glow()] }), '1.0.0');
});

test('glows: unknown keys on an entry are refused, naming the node and the key', () => {
  for (const bad of [{ sprites: 42 }, { haloLook: {} }, { level: 0 }, { name: 'port' }]) {
    const key = Object.keys(bad)[0];
    assert.throws(() => checkExtras(glowModel(), meta({ glows: [{ ...glow(), ...bad }] })),
      new RegExp(`port[^\\n]*${key}|${key}[^\\n]*port`), key);
  }
});

// --- Gauges: a vehicle whose wheels slide on their axles (schema 1.5.0) ---------------------------

const points = (name, pts, at = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)),
    new THREE.MeshNormalMaterial());
  mesh.name = name;
  mesh.position.set(...at);
  return mesh;
};
// One wheel of radius 0.35 on the side `s` (+1: +X): hub, tread on the rail line and a flange 0.025 m below it.
const oneWheel = (name, s, { tread = [.665, .77], flange = .65, hub = .634, at = [0, 0, 0] } = {}) => points(name,
  [[hub, 0, 0], ...tread.map(x => [x, -.35, 0]), [flange, -.375, 0]].map(([x, y, z]) => [s * x - at[0], y, z]), at);
const guide = (name, s, y = .2) => points(name, [[.6, y, 0], [.9, .6, 0]].map(([x, h, z]) => [s * x, h, z]), [0, 0, 2.5]);
/** A four-wheeler that changes gauge, sound as it stands; `spoil` is given its parts by name to put something wrong. */
const changer = (spoil = () => {}, extra = {}) => {
  const scene = new THREE.Group(), by = {};
  for (const [i, z] of [[1, 1.7], [2, -1.7]]) {
    const axle = by[`wheelset_${i}`] = points(`wheelset_${i}`, [[-.78, .05, 0], [.78, -.05, 0]], [0, .35, z]);
    axle.add(by[`wheelset_${i}_l`] = oneWheel(`wheelset_${i}_l`, 1), by[`wheelset_${i}_r`] = oneWheel(`wheelset_${i}_r`, -1));
    scene.add(axle);
  }
  scene.add(by.guide_l = guide('guide_l', 1), by.guide_r = guide('guide_r', -1));
  const train = {
    gaugeM: 1.435, gaugesM: [1.435, .861], lengthM: 7.5,
    wheelsets: [{ node: 'wheelset_1', zM: 1.7, radiusM: .35 }, { node: 'wheelset_2', zM: -1.7, radiusM: .35 }],
    gaugeParts: [{ node: 'guide_l', side: 'l', zM: 2.5 }, { node: 'guide_r', side: 'r', zM: 2.5 }], ...extra,
  };
  spoil(by, train, scene);
  return [scene, train];
};
const refused = (why, spoil, extra) => assert.throws(() => checkOnRails(...changer(spoil, extra)), why);

test('a vehicle that changes gauge passes, is left as it was built, and gets schema 1.5.0', () => {
  const [scene, train] = changer();
  checkOnRails(scene, train);
  for (const n of ['wheelset_1_l', 'wheelset_2_r', 'guide_l']) assert.equal(scene.getObjectByName(n).position.x, 0, n);
  assert.equal(pickSchemaVersion(true, train), '1.5.0');
  assert.equal(pickSchemaVersion(true, { ...train, glows: [], moving: [{ ...spin, by: 'steam' }] }), '1.5.0');
  // A wheel's node may stand anywhere along the axle, so long as its mesh is where it should be.
  checkOnRails(...changer(by => { by.wheelset_1.remove(by.wheelset_1_l); by.wheelset_1.add(oneWheel('wheelset_1_l', 1, { at: [.7, 0, 0] })); }));
  // Guide wheels are not a must.
  checkOnRails(...changer((by, t) => { delete t.gaugeParts; }));
});

test('every wheelset of it has its two wheels as children, by name', () => {
  refused(/wheelset_2.*wheelset_2_l/, by => by.wheelset_2.remove(by.wheelset_2_l));
  refused(/wheelset_1.*wheelset_1_r/, by => { by.wheelset_1_r.name = 'wheel_r'; });
  refused(/wheelset_1/, by => { const other = new THREE.Group(); other.name = 'brake'; by.wheelset_1.add(other); });
  refused(/wheelset_1_l is turned/, by => { by.wheelset_1_l.rotation.x = .1; });
  refused(/wheelset_1_r is scaled/, by => { by.wheelset_1_r.scale.setScalar(2); });
});

test('_l is the wheel at +X and _r the one at -X, and neither would cross the middle', () => {
  refused(/wheelset_1_l/, by => { by.wheelset_1_l.name = 'wheelset_1_r'; by.wheelset_1_r.name = 'wheelset_1_l'; });
  refused(/wheelset_1_l/, by => by.wheelset_1_l.add(points('hub', [[.2, 0, 0]])));
});

test('the axle left in the wheelset has a mesh, and nothing of a wheel in it', () => {
  refused(/wheelset_1.*axle/, by => { by.wheelset_1.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); });
  refused(/wheelset_1.*axle/, by => by.wheelset_1.add(points('rim', [[.7, 0, .3]])));
});

test('the treads and flanges are held to the rails at both gauges', () => {
  refused(/wheelset_1 has no tyre at X = 0\.665$/, by => { by.wheelset_1.remove(by.wheelset_1_l); by.wheelset_1.add(oneWheel('wheelset_1_l', 1, { tread: [.77] })); });
  refused(/wheelset_1_l comes below the rail top at 0\.7,/, by => { by.wheelset_1.remove(by.wheelset_1_l); by.wheelset_1.add(oneWheel('wheelset_1_l', 1, { flange: .7 })); });
  refused(/guide_l comes below the rail top/, by => { by.guide_l.position.y = -.25; });       // only a wheel comes below the rail top
  // The wheels moved in: as a check of the narrow position alone, a model already there fails at rest.
  const [scene, train] = changer(by => { for (const i of [1, 2]) { by[`wheelset_${i}_l`].position.x = -.287; by[`wheelset_${i}_r`].position.x = .287; } });
  checkWheelsets(scene, train, .287);
  assert.throws(() => checkWheelsets(scene, train), /wheelset_1 has no tyre at X = -0\.665$/);
});

test('a model right as built and wrong once its wheels are moved in is refused', () => {
  // A third pair of wheels left out of the manifest: on the rails as built, and left standing there when the rest move in.
  refused(/wheel_3 comes below the rail top at 0\.65,.*its wheels moved in$/, (by, t, scene) => {
    const axle = new THREE.Group();
    axle.name = 'wheelset_3'; axle.position.set(0, .35, 0);
    axle.add(oneWheel('wheel_3', 1));
    scene.add(axle);
  });
});

test('a wheelset out of its place, turned or scaled is refused by name', () => {
  refused(/wheelset_2 .*\[0, radiusM, zM\]/, by => { by.wheelset_2.position.z = -1.6; });
  refused(/wheelset_2 is turned/, by => { by.wheelset_2.rotation.x = .1; });
  refused(/wheelset_2 is scaled/, by => { by.wheelset_2.scale.setScalar(1.1); });
});

test('a gauge part is a direct child of the root, unturned and unscaled, on the side it says', () => {
  refused(/guide_l.*direct child/, (by, t, scene) => { const body = new THREE.Group(); scene.add(body); body.add(by.guide_l); });
  refused(/guide_l is turned/, by => { by.guide_l.rotation.y = .1; });
  refused(/guide_l is scaled/, by => { by.guide_l.scale.setScalar(2); });
  refused(/guide_l.*side/, (by, t) => { t.gaugeParts[0].side = 'left'; });
  refused(/guide_l.*side/, (by, t) => { t.gaugeParts[0].side = 'r'; });
  refused(/guide_l.*zM/, (by, t) => { delete t.gaugeParts[0].zM; });
  refused(/guide_l.*zM/, (by, t) => { t.gaugeParts[0].zM = 9; });
  refused(/guide_l.*"z"/, (by, t) => { t.gaugeParts[0].z = 2; });
  refused(/guide_l.*twice/, (by, t) => { t.gaugeParts.push(t.gaugeParts[0]); });
  refused(/wheelset_1/, (by, t) => { t.gaugeParts.push({ node: 'wheelset_1', side: 'l', zM: 1.7 }); });
  refused(/gaugeParts is not a list/, (by, t) => { t.gaugeParts = {}; });
});

test('a gauge part is moved by the changer alone: it cannot be a machine part too', () => {
  const [scene, train] = changer((by, t) => { t.moving = [{ ...spin, node: 'guide_l' }]; });
  assert.throws(() => checkExtras(scene, train), /guide_l/);
});

test('gaugesM is the two gauges, on a model built at standard; no rods, no jackshaft; and gaugeParts need it', () => {
  for (const gaugesM of [[1.435], [.861], [.861, 1.435], [1.435, 1], 1.435, null]) refused(/gaugesM/, undefined, { gaugesM });
  refused(/gaugeM/, undefined, { gaugeM: .861 });
  refused(/rods/, undefined, { rods: [{ type: 'coupling', node: 'rod', wheelset: 'wheelset_1' }] });
  refused(/jackshaft/, (by, t) => { t.wheelsets[1].jackshaft = true; });
  refused(/gaugeParts/, (by, t) => { delete t.gaugesM; });
});

test('packs that say nothing of gauges are checked, and numbered, as they were', () => {
  checkOnRails(wheelScene(), { wheelsets: [wheelsets()[0]] });
  for (const id of ['train-loco-atomic', 'train-wagon-open', 'train-loco-saddle', 'train-loco-turbine']) {
    const { schemaVersion, train } = JSON.parse(readFileSync(new URL(`../packs/${id}/manifest.json`, import.meta.url)));
    assert.equal(pickSchemaVersion(true, train), schemaVersion, id);
  }
});

test('a lamps list takes schema 1.6.0 even when empty or on a vehicle that changes gauge', () => {
  assert.equal(pickSchemaVersion(true, { lamps: [] }), '1.6.0');
  assert.equal(pickSchemaVersion(true, { lamps: [], gaugesM: [1.435, .861] }), '1.6.0');
  assert.equal(pickSchemaVersion(false, { lamps: [] }), '1.0.0');
});

test('the pack check accepts driving lamps but refuses unknown keys', () => {
  const lamp = { at: [0, 2, 4], kind: 'arc' };
  checkExtras(model(), meta({ lamps: [lamp] }));
  assert.throws(() => checkExtras(model(), meta({ lamps: [{ ...lamp, arc: true }] })), /unknown key.*arc/);
});

test('the pack check refuses headlamp with or without a lamps list', () => {
  const headlamp = { at: [0, 2, 4] };
  for (const train of [{ headlamp, lamps: [] }, { headlamp }])
    assert.throws(() => checkExtras(model(), meta(train)), /headlamp is now lamps/);
});
