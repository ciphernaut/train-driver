// Trackside point levers: a hand lever beside the toe of every set of points, which the player
// can click or tap to throw them. The lever leans the way the points lie, and its ball is white
// while the points are left to the trains ("auto") and red once set by hand.
// Two looks, to go with the track: a cast-iron ground lever, or a chunky toy-brick one.
import * as THREE from 'three';
import { RAIL_TOP, segFrame } from './world.js';
import { LEVER } from './mine.js';

const LEAN = 0.6;             // radians the lever leans either way

/**
 * Where each lever stands: a Map from a set of points to { x, z }, beside the toe on whichever side
 * is further from any other rail. Points that get no lever are not in it.
 */
export function leverSpots(net) {
  // Every track, sampled closely, to find the side of the points that has room.
  const pts = [], f = {};
  for (const seg of net.segments) {
    const n = Math.ceil(seg.len);
    for (let i = 0; i <= n; i++) { const p = segFrame(seg, (i / n) * seg.len, 1, f).pos; pts.push(p.x, p.z); }
  }
  const room = p => { let best = Infinity; for (let i = 0; i < pts.length; i += 2) best = Math.min(best, (pts[i] - p.x) ** 2 + (pts[i + 1] - p.z) ** 2); return Math.sqrt(best); };

  const spots = new Map();
  for (const sw of net.switches) {
    if (sw.yard && !net.layout?.shunt?.levers) continue;   // the shunter works the yard's own points (a layout may give them levers too: `shunt.levers`)
    const toe = segFrame(sw.legs.straight[0], 0, 1, {});
    const spot = side => toe.pos.clone().addScaledVector(toe.side, side * LEVER.out).addScaledVector(toe.tan, -LEVER.back);
    const { x, z } = spot(room(spot(1)) >= room(spot(-1)) ? 1 : -1);
    spots.set(sw, { x, z });
  }
  return spots;
}

/** Build a lever for each set of points. Returns a Group; each lever is at sw.lever. */
export function buildLevers(net, style = 'real') {
  const group = new THREE.Group(), brick = style === 'brick';
  const mat = (color, rough = 0.6, metal = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const base = brick ? mat(0xe2b020, 0.5, 0) : mat(0x2a2c2e), iron = brick ? mat(0xc8281e, 0.45, 0) : mat(0x1c1d1f, 0.5, 0.5);
  const k = brick ? 1.5 : 1;  // the toy lever is bigger, to be seen and hit from further off

  for (const [sw, { x, z }] of leverSpots(net)) {
    const toe = segFrame(sw.legs.straight[0], 0, 1, {});
    const g = new THREE.Group();
    g.position.set(x, toe.pos.y + RAIL_TOP - 0.3, z);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(toe.tan, THREE.Object3D.DEFAULT_UP, toe.side));
    g.scale.setScalar(k);
    const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    add(g, new THREE.BoxGeometry(1.1, 0.16, 0.5), base, 0, 0.08, 0);
    if (brick) for (const x of [-0.33, 0.33]) add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.07, 12), base, x, 0.19, 0);
    add(g, new THREE.BoxGeometry(0.22, 0.3, 0.3), base, 0, 0.3, 0);
    const arm = new THREE.Group();
    arm.position.set(0, 0.36, 0);
    add(arm, new THREE.CylinderGeometry(brick ? 0.07 : 0.035, brick ? 0.07 : 0.045, 1.25, 10), iron, 0, 0.62, 0);
    const ball = add(arm, new THREE.SphereGeometry(brick ? 0.17 : 0.13, 14, 10), mat(0xffffff, 0.4, 0), 0, 1.3, 0);
    g.add(arm);
    // Something generous to click or tap on.
    const hit = add(g, new THREE.BoxGeometry(2.4, 2.6, 2.4), new THREE.MeshBasicMaterial({ visible: false }), 0, 1.1, 0);
    hit.castShadow = false;
    hit.userData.sw = sw;
    sw.lever = { arm, ball, hit, lean: 0, shown: null };
    group.add(g);
  }
  group.userData.hits = net.switches.filter(sw => sw.lever).map(sw => sw.lever.hit);
  updateLevers(net, 1);
  return group;
}

/** Lean each lever the way its points lie and colour its ball; call every frame with the time step. */
export function updateLevers(net, dt) {
  for (const sw of net.switches) {
    const l = sw.lever;
    if (!l) continue;
    const want = sw.state === 'straight' ? -LEAN : LEAN;
    l.lean += (want - l.lean) * Math.min(1, dt * 9);
    l.arm.rotation.z = -l.lean;                    // towards the heel for the branch
    const key = sw.mode === 'auto' ? 'auto' : 'hand';
    if (key !== l.shown) { l.ball.material.color.set(key === 'auto' ? 0xf2f2ee : 0xe2331f); l.shown = key; }
  }
}

/**
 * Let the player throw levers with a click or tap (not a drag) on the canvas.
 * `onThrow(sw)` is called with the points whose lever was hit, if `reach(sw)` says it may be thrown.
 */
export function watchLevers(dom, camera, levers, onThrow, reach = () => true) {
  const ray = new THREE.Raycaster(), at = new THREE.Vector2();
  let down = null;
  dom.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  dom.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) return;
    const r = dom.getBoundingClientRect();
    at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(at, camera);
    const hit = ray.intersectObjects(levers().userData.hits, false)[0];
    if (hit && hit.distance < 400 && reach(hit.object.userData.sw)) onThrow(hit.object.userData.sw);
  });
}
