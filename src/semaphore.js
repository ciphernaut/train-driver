// Semaphore signals and speed boards, drawn. British upper-quadrant practice of the steam age:
//
//  - a stop arm is red with a white stripe (white with a black one behind), level for danger
//    and raised 45 degrees for clear; it points to the left of its post as the driver sees it;
//  - a distant arm, yellow with a black chevron and a fishtail end, stands under the stop arm
//    where the next signal can be at danger: level says it is;
//  - at a junction there is a post (a "doll") for each way on, the tallest the main route and a
//    lower one to the side its branch leaves by; only the arm of the road that is set clears;
//  - a road that only joins the line (off shed, out of a siding) has a ground disc: white with
//    a red bar, turned 45 degrees for clear;
//  - a lamp beside each arm shows red, yellow or green, as the arm's spectacle glass would.
//
// A permanent speed restriction is marked where it begins by cut-out numerals on a post, miles
// an hour (src/limits.js says where and what).
//
// The shapes are this project's own, made here from boxes and flat plates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ARM = 1.3, DEEP = 0.27;                    // an arm: metres out from its pivot, and top to bottom
const UP = Math.PI / 4;                          // clear: 45 degrees above level
const SPREAD = 1.5, STEP = 0.8;                  // a junction's dolls: metres apart, and each one lower by this
const RUST = 0x6b3f2a, RED = 0xb3261a, WHITE = 0xece8dc, YELLOW = 0xe6b012, BLACK = 0x15171a, IRON = 0x3a4147;
const LAMPS = { red: 0xff0800, yellow: 0xffb300, green: 0x2cff6a };

const tint = (geo, hex) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
/** A flat plate cut to an outline of [x, y] points, from z0 to z1. */
const plate = (points, z0, z1, hex) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return tint(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), hex);
};
const box = (w, h, d, x, y, z, hex) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

let made = null;
/** The shared paint and the arms' shapes, made once. (The front of a head is its -Z side.) */
function parts() {
  if (made) return made;
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  const h = DEEP / 2, tail = -0.34, cut = 0.2;
  const stop = [[tail, -h], [ARM, -h], [ARM, h], [tail, h]];
  const fish = [[tail, -h], [ARM, -h], [ARM - cut, 0], [ARM, h], [tail, h]];
  const stripe = x => [[x, -h], [x + 0.17, -h], [x + 0.17, h], [x, h]];
  const chevron = x => [[x, -h], [x + 0.15, -h], [x + 0.15 - cut, 0], [x + 0.15, h], [x, h], [x - cut, 0]];
  const spectacle = box(0.2, 0.34, 0.05, tail + 0.02, 0, 0, BLACK);
  made = {
    paint,
    stop: mergeGeometries([plate(stop, -0.02, 0, RED), plate(stop, 0, 0.02, WHITE), plate(stripe(ARM - 0.42), -0.028, -0.02, WHITE), plate(stripe(ARM - 0.42), 0.02, 0.028, BLACK), spectacle]),
    distant: mergeGeometries([plate(fish, -0.02, 0, YELLOW), plate(fish, 0, 0.02, WHITE), plate(chevron(ARM - 0.42), -0.028, -0.02, BLACK), plate(chevron(ARM - 0.42), 0.02, 0.028, BLACK), spectacle]),
    disc: mergeGeometries([
      tint(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20).rotateX(Math.PI / 2), WHITE),
      box(0.6, 0.1, 0.012, 0, 0, -0.026, RED), box(0.6, 0.1, 0.012, 0, 0, 0.026, BLACK),
    ]),
    lamp: new THREE.SphereGeometry(0.075, 10, 8),
  };
  return made;
}

/**
 * One signal. `base` is where it stands: 'post' (its own post, the origin at the foot),
 * 'boom' (dolls standing on a signal bridge, the origin on the boom's top) or 'ground' (a
 * disc). `junction` is the signal's route arms ({ side, n }: src/signals.js), `distant`
 * whether a distant arm goes under the stop arm. `left` is +1 or -1: which way along the
 * head's X a junction arm's `side` of +1 lies.
 * The group's userData.arms lists what moves: { node, lamp, role: 'main' | 'route' | 'distant', route }.
 */
export function semaphoreHead({ base = 'post', junction = [], distant = false, left = 1, dead = false } = {}) {
  const P = parts(), g = new THREE.Group(), fixed = [], arms = [];
  if (dead) {
    // A relic: a weathered post leaning a little, its arm hanging at the foot of its travel, no lamp.
    const grey = 0x8d897f, H = 5.4;
    fixed.push(box(0.15, H + 0.4, 0.15, 0, (H + 0.4) / 2, 0, grey), box(0.17, 1.1, 0.17, 0, 0.55, 0, 0x4a4039), box(0.3, 0.05, 0.05, -0.12, H, -0.08, RUST));
    const arm = new THREE.Mesh(P.stop, P.paint);
    arm.position.set(0.02, H, -0.12); arm.rotation.z = -1.25; arm.scale.setScalar(0.96);
    const still = new THREE.Mesh(mergeGeometries(fixed), P.paint);
    const lean = new THREE.Group();
    lean.add(still, arm); lean.rotation.set(0.05, 0, 0.07);
    lean.traverse(o => { o.castShadow = true; });
    g.add(lean);
    g.userData.arms = [];
    return g;
  }
  const lamp = () => new THREE.Mesh(P.lamp, new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.4 }));
  const arm = (kind, x, y, role, route = -1) => {
    const node = new THREE.Mesh(P[kind], P.paint);
    node.position.set(x + 0.02, y, -0.12);
    node.castShadow = true;
    const light = lamp();
    light.position.set(x - 0.3, y, -0.16);
    fixed.push(box(0.36, 0.05, 0.05, x - 0.14, y, -0.08, IRON));     // the lamp's bracket
    g.add(node, light);
    arms.push({ node, lamp: light, role, route, at: undefined, vel: 0 });
  };
  if (base === 'ground') {
    fixed.push(box(0.1, 0.62, 0.1, 0, 0.31, 0, BLACK), box(0.34, 0.2, 0.3, 0, 0.1, 0, IRON));
    const node = new THREE.Mesh(P.disc, P.paint);
    node.position.set(0, 0.78, -0.08);
    node.castShadow = true;
    const light = lamp();
    light.scale.setScalar(0.8);
    light.position.set(0, 1.18, -0.06);
    fixed.push(box(0.14, 0.18, 0.12, 0, 1.18, 0, BLACK));
    g.add(node, light);
    arms.push({ node, lamp: light, role: 'main', route: -1, at: undefined, vel: 0 });
  } else {
    const post = base === 'post';
    const H = post ? (junction.length ? 7.7 : distant ? 6.5 : 5.7) : distant ? 2.7 : junction.length ? 2.1 : 1.6;   // the main arm's pivot
    const doll = (x, from, y) => {
      fixed.push(box(0.15, y + 0.42 - from, 0.15, x, (from + y + 0.42) / 2, 0, WHITE));
      fixed.push(tint(new THREE.ConeGeometry(0.1, 0.24, 8).translate(x, y + 0.54, 0), RED));          // the finial
    };
    const stage = post && junction.length ? H - 2.7 : 0;      // the bracket's platform (a boom is its own)
    doll(0, post ? 0 : -0.1, H);
    if (post) fixed.push(box(0.17, 1.2, 0.17, 0, 0.6, 0, BLACK));     // the foot of a post is black
    arm('stop', 0, H, 'main');
    if (distant) arm('distant', 0, H - 1.3, 'distant');
    junction.forEach(({ side, n }, i) => {
      const x = left * side * (n + 1) * SPREAD, y = H - (n + 1) * STEP;
      doll(x, stage - 0.1, y);
      arm('stop', x, y, 'route', i);
    });
    if (stage) {
      const xs = [0, ...junction.map(({ side, n }) => left * side * (n + 1) * SPREAD)], lo = Math.min(...xs) - 0.5, hi = Math.max(...xs) + 0.5;
      fixed.push(box(hi - lo, 0.16, 0.7, (lo + hi) / 2, stage - 0.08, 0, IRON));
      for (const z of [-0.33, 0.33]) fixed.push(box(hi - lo, 0.05, 0.05, (lo + hi) / 2, stage + 1, z, IRON));        // handrails
      for (const x of [lo + 0.03, hi - 0.03]) for (const z of [-0.33, 0.33]) fixed.push(box(0.05, 1, 0.05, x, stage + 0.5, z, IRON));
      for (const x of [lo, hi]) if (Math.abs(x) > 0.6) {            // a strut from the post out under each end
        const len = Math.hypot(x, 1.4) * 0.8;
        fixed.push(tint(new THREE.BoxGeometry(0.09, len, 0.09).rotateZ(Math.atan2(-x, 1.4)).translate(x * 0.4, stage - 0.16 - 0.56, 0), IRON));
      }
    }
  }
  const still = new THREE.Mesh(mergeGeometries(fixed), P.paint);
  still.castShadow = true;
  g.add(still);
  g.userData.arms = arms;
  return g;
}

/**
 * Show a signal's arms: each goes to where the signal's state puts it, with the little bounce
 * of an arm on its wire. `dt` is the seconds gone by; with none (or a long step, or ?step=0)
 * the arms are simply where they belong.
 */
export function showSemaphore(sig, dt) {
  const snap = !(dt > 0) || dt > 0.5;
  for (const a of sig.head.userData.arms) {
    const off = a.role === 'distant' ? sig.aspect === 'green' : a.role === 'route' ? sig.clear && sig.route === a.route : sig.clear && !(sig.junction && sig.route >= 0);
    const want = off ? UP : 0;
    if (a.off !== off) {
      a.off = off;
      const hex = off ? LAMPS.green : a.role === 'distant' ? LAMPS.yellow : LAMPS.red;
      a.lamp.material.color.set(hex); a.lamp.material.emissive.set(hex); a.lamp.material.emissiveIntensity = 1.3;
    }
    if (a.at === want && !a.vel) continue;
    if (snap || a.at === undefined) { a.at = want; a.vel = 0; }
    else {
      for (let i = 0, h = dt / 4; i < 4; i++) { a.vel += (70 * (want - a.at) - 9 * a.vel) * h; a.at += a.vel * h; }
      if (Math.abs(want - a.at) < 0.002 && Math.abs(a.vel) < 0.01) { a.at = want; a.vel = 0; }
    }
    a.node.rotation.z = a.at;
  }
}

const faces = new Map();
/** The numerals of a board, cut out: a picture with nothing round them (none where there is no page to draw on). */
function numerals(mph) {
  if (faces.has(mph)) return faces.get(mph);
  let map = null;
  if (typeof document !== 'undefined') {
    const text = String(mph), c = document.createElement('canvas');
    c.width = 112 * text.length + 16; c.height = 176;
    const x = c.getContext('2d');
    x.font = '900 168px "Arial Black", "DejaVu Sans", Arial, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = '#3b2f08'; x.lineJoin = 'round';
    x.strokeText(text, c.width / 2, 96, c.width - 12);
    x.fillStyle = '#f2cf3a';
    x.fillText(text, c.width / 2, 96, c.width - 12);
    map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  const face = { map, wide: 0.42 * String(mph).length + 0.06 };
  faces.set(mph, face);
  return face;
}

/** A speed board: a post with the limit in cut-out numerals, the origin at its foot, read from its -Z side. */
export function speedBoard(mph) {
  const P = parts(), g = new THREE.Group(), face = numerals(mph);
  const post = new THREE.Mesh(mergeGeometries([box(0.1, 2.3, 0.1, 0, 1.15, 0, BLACK), box(face.wide, 0.05, 0.08, 0, 2.3, 0, BLACK)]), P.paint);
  post.castShadow = true;
  g.add(post);
  if (face.map) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(face.wide, 0.66).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: face.map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));
    sign.position.set(0, 2.66, 0);
    g.add(sign);
  }
  return g;
}
