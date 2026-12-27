// Scene packs: a whole world described by a manifest (the layout, stops, terrain and rules for
// scenery) plus a GLB of props. See `kind: "scene"` in generators/INSTRUCTIONS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { segFrame } from './world.js';
import { locate } from './layout.js';
import { course } from './trails.js';

/** Load a scene pack, or return null (with a warning) so the caller can fall back to the built-in world. */
export async function loadScene(id) {
  try {
    const url = `./packs/${id}`;
    const res = await fetch(`${url}/manifest.json`);
    if (!res.ok) throw new Error('no such pack');
    const meta = await res.json();
    if (meta.kind !== 'scene') throw new Error('not a scene pack');
    if (String(meta.schemaVersion || '1').split('.')[0] !== '1') throw new Error(`unsupported schema ${meta.schemaVersion}`);
    const gltf = await new GLTFLoader().loadAsync(`${url}/${meta.files.model}`);
    // Prop packs the scene stands about (`packs`): a model each, with any animation it carries.
    const models = {};
    for (const pid of new Set((meta.scene.packs || []).map(p => p.pack))) {
      try {
        const pm = await (await fetch(`./packs/${pid}/manifest.json`)).json();
        if (pm.kind !== 'prop') throw new Error('not a prop pack');
        const g = await new GLTFLoader().loadAsync(`./packs/${pid}/${pm.files.model}`);
        models[pid] = { scene: g.scene, clips: g.animations, prop: pm.prop || {} };
      } catch (e) { console.warn(`scene ${id}: prop pack ${pid}: ${e.message}`); }
    }
    return { id, ...meta.scene, props3d: gltf.scene, models };
  } catch (e) {
    console.warn(`scene ${id}: ${e.message}; using the built-in world`);
    return null;
  }
}

/** Where a spot given in a prop's own axes (a chimney top) is once the prop has been stood somewhere: `matrix` is the placed prop's. */
export function placedSpot(at, matrix) { return new THREE.Vector3(...at).applyMatrix4(matrix); }

const TILE = 400;             // scenery is drawn in square patches this wide, each left out when out of sight
const FAR = 420;              // beyond this a patch of much-copied props is drawn from lighter stand-ins
const SEEN = 350;             // a prop is drawn out to this many times its own size (never less than 260 m)

/**
 * A lighter stand-in for a much-copied prop, to draw far off: corners that fall in the same
 * cell of a coarse grid become one, and the faces that collapse are dropped. Parts of one colour
 * are kept apart, and a part too thin to survive (a trunk) becomes a plain box. Null if the
 * mesh is not vertex-coloured, or would not come out much lighter.
 * `cellM` gives the grid in metres instead of as a share of the mesh's size (vehicles: src/train.js).
 */
export function lighter(geo, cells = 4, cellM = 0) {
  if (!geo.attributes.color || geo.attributes.uv) return null;
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, C = g.attributes.color;
  g.computeBoundingBox();
  const cell = cellM || Math.max(...g.boundingBox.getSize(new THREE.Vector3()).toArray()) / cells;
  const parts = new Map();
  const key = i => `${Math.round(C.getX(i) * 24)},${Math.round(C.getY(i) * 24)},${Math.round(C.getZ(i) * 24)}`;
  for (let t = 0; t < P.count; t += 3) { const k = key(t); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(t); }
  const pos = [], col = [];
  for (const tris of parts.values()) {
    const c = [C.getX(tris[0]), C.getY(tris[0]), C.getZ(tris[0])];
    // Where each cell's corners come to rest: the middle of those that fell in it.
    const sum = new Map(), id = i => `${Math.floor(P.getX(i) / cell)},${Math.floor(P.getY(i) / cell)},${Math.floor(P.getZ(i) / cell)}`;
    const box = new THREE.Box3();
    for (const t of tris) for (let i = t; i < t + 3; i++) {
      const k = id(i), s = sum.get(k) || sum.set(k, [0, 0, 0, 0]).get(k);
      s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++;
      box.expandByPoint(new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i)));
    }
    let kept = 0;
    for (const t of tris) {
      const k = [id(t), id(t + 1), id(t + 2)];
      if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
      for (const kk of k) { const s = sum.get(kk); pos.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]); col.push(...c); }
      kept++;
    }
    if (!kept) {                                  // too thin for the grid: its bounding box instead
      const b = new THREE.BoxGeometry(...box.getSize(new THREE.Vector3()).toArray()).toNonIndexed(), mid = box.getCenter(new THREE.Vector3());
      for (let i = 0; i < b.attributes.position.count; i++) { pos.push(b.attributes.position.getX(i) + mid.x, b.attributes.position.getY(i) + mid.y, b.attributes.position.getZ(i) + mid.z); col.push(...c); }
    }
  }
  if (pos.length > P.count * 3 * 0.6) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

/** Load a kit (the scenery of one kind of country, for a grown world): { id, kit, props3d }, or null with a warning. */
export async function loadKit(id) {
  try {
    const meta = await (await fetch(`./packs/${id}/manifest.json`)).json();
    if (meta.kind !== 'kit') throw new Error('not a kit');
    if (String(meta.schemaVersion || '1').split('.')[0] !== '1') throw new Error(`unsupported schema ${meta.schemaVersion}`);
    const gltf = await new GLTFLoader().loadAsync(`./packs/${id}/${meta.files.model}`);
    return { id, kit: meta.kit, props3d: gltf.scene };
  } catch (e) {
    console.warn(`kit ${id}: ${e.message}; that country is left out`);
    return null;
  }
}

// What a scatter rule's `on` may say besides a kind of country (the `kind` of one of `terrain.countries`).
const ORDINARY = ['any', 'grass', 'fields', 'forest', 'shore', 'water'];

/** Put the scene's props on the ground by its scatter, along and place rules. Returns one Group. */
export function buildScenery(scene, track, ground, size = 2600) {
  const [wide, deep] = Array.isArray(size) ? size : [size, size];     // the land: square, or [east-west, north-south]
  const group = new THREE.Group();
  const spots = new Map();                  // prop name -> list of matrices
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const g = {}, f = {};
  const put = (name, x, z, yaw, scale = 1, sink = 0.08, afloat = false) => {
    if (!spots.has(name)) spots.set(name, []);
    ground.at(x, z, g);
    p.set(x, afloat ? g.water : (g.under ? g.top : g.y) - sink, z);      // over a tunnel, things stand on the hill, not down in its cutting
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    spots.get(name).push(m.compose(p, q, s.set(scale, scale, scale)).clone());
  };
  // Footpaths keep a way clear (a scene's `trails`): nothing scattered stands on one, and a hedge,
  // a wall or a fence leaves a gap where one passes. `onWay(x, z, r)`: a path within r metres;
  // `acrossWay`: the same for something long, `half` metres each way along its length (+Z turned by yaw).
  const ways = new Map(), CELL = 8;
  for (const t of scene.trails || []) for (const c of course(t.points)) {
    const k = Math.floor(c.x / CELL) + ',' + Math.floor(c.z / CELL);
    if (!ways.has(k)) ways.set(k, []);
    ways.get(k).push(c);
  }
  const onWay = (x, z, r) => {
    if (!ways.size) return false;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (const c of ways.get(i + ',' + j) || []) if (Math.hypot(c.x - x, c.z - z) < r) return true;
    return false;
  };
  const acrossWay = (x, z, yaw, half, r = 1.8) => {
    if (!ways.size) return false;
    for (let d = -half; d <= half; d += 1) if (onWay(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, r)) return true;
    return false;
  };
  // How far the nearest path is from a spot (Infinity when none is within r).
  const wayOff = (x, z, r) => {
    let best = Infinity;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (const c of ways.get(i + ',' + j) || []) best = Math.min(best, Math.hypot(c.x - x, c.z - z));
    return best < r ? best : Infinity;
  };
  // A gate or stile where a path passes through a field boundary (a scene's `gates`: { hedge:
  // [props], wall: [props], fill, fillM }): it stands where the path crosses the piece left out,
  // and panels of `fill` (`fillM` long) close what is left of the gap each side. One gate to a
  // crossing: a second piece left out for the same path is fenced right across.
  const gatesAt = [];
  const gate = (x, z, yaw, len, wall) => {
    const G = scene.gates, list = G && (wall ? G.wall || G.hedge : G.hedge);
    if (!list?.length) return;
    const sx = Math.sin(yaw), cz = Math.cos(yaw), half = len / 2, GATE = 1.8;
    let d0 = 0, best = Infinity, on = 0;
    for (let d = -half; d <= half; d += 0.5) { const r = wayOff(x + sx * d, z + cz * d, 6); if (r < best) { best = r; d0 = d; } if (r < 1.8) on++; }
    if (on > 11) return;                      // the path runs along this boundary, not through it: the way stays open
    d0 = Math.max(-half + GATE, Math.min(half - GATE, d0));
    const gx = x + sx * d0, gz = z + cz * d0, again = gatesAt.some(o => Math.hypot(o[0] - gx, o[1] - gz) < 9);
    const fill = (from, to) => { if (G.fill) for (let d = from + (G.fillM || 3) / 2; d - (G.fillM || 3) / 2 < to - 0.4; d += G.fillM || 3) put(G.fill, x + sx * d, z + cz * d, yaw, 1, 0.1); };
    if (again) { fill(-half, half); return; }
    gatesAt.push([gx, gz]);
    put(list[Math.floor(hash2(gx, gz) * list.length)], gx, gz, yaw, 1, 0.06);
    fill(-half, d0 - GATE); fill(d0 + GATE, half);
  };
  const hash2 = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  const LONG = /^(hedge|wall|garden_wall|fence)/;      // placed by hand, and still gives way to a path
  let seed = 20261224;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  (scene.scatter || []).forEach((rule, n) => {
    const [near, far] = rule.fromTrackM || [16, Infinity], [s0, s1] = rule.scale || [1, 1];
    const clump = rule.clump ?? 0, on = rule.on || 'any';
    // Forest, shore and water rules draw their spots from the scene's forests and lakes only.
    // And a rule `on` another kind of country (the scene's own, or a kit's in a grown world) from the patches of that country.
    const abroad = !ORDINARY.includes(on);
    const patches = on === 'forest' ? ground.forests : on === 'shore' || on === 'water' ? ground.lakes : abroad ? ground.countries.filter(c => c.kind === on) : null;
    if (patches && !patches.length) { if (abroad) console.warn(`scatter rule ${n}: no country of kind "${on}" (a mistyped \`on\`?); nothing placed`); return; }
    const weight = patches?.reduce((sum, a) => sum + a.r * a.r, 0);
    let placed = 0;
    for (let tries = 0; placed < rule.count && tries < rule.count * (patches ? 400 : 60); tries++) {
      let x, z;
      if (patches) {
        let pick = rnd() * weight, a = patches[0];
        for (const c of patches) { a = c; if ((pick -= c.r * c.r) < 0) break; }
        x = a.cx + (rnd() * 2 - 1) * a.r * 1.4; z = a.cz + (rnd() * 2 - 1) * a.r * 1.4;
      } else { x = (rnd() - 0.5) * (wide - 60); z = (rnd() - 0.5) * (deep - 60); }
      ground.at(x, z, g);
      if (g.dist < near || g.dist > far || g.open < 0.6 || onWay(x, z, 3.5)) continue;
      if (abroad) { if (!g.arid || g.land.kind !== on) continue; }
      else if (patches) {
        if (on === 'forest' ? !g.wood || g.wet : on === 'shore' ? !g.shore : !(g.lake < 0.78)) continue;
        const afloat = on === 'water';
        put(rule.props[Math.floor(rnd() * rule.props.length)], x, z, rnd() * Math.PI * 2, s0 + rnd() * (s1 - s0), afloat ? 0 : 0.25, afloat);
        placed++;
        continue;
      }
      if (g.wet || g.wood || g.built || (g.arid && !abroad)) continue;
      if ((on === 'grass' && g.field >= 0) || (on === 'fields' && g.field < 0)) continue;
      // Woods: a slow pattern, different for each rule, that the clump setting sharpens.
      const fine = abroad ? 3.7 : 1;       // smaller clumps in a country that is itself only a patch
      const wood = 0.5 + 0.5 * Math.sin(x * 0.0083 * fine + n * 1.7) * Math.cos(z * 0.0091 * fine - n * 2.3);
      if (rnd() > THREE.MathUtils.lerp(1, THREE.MathUtils.smoothstep(wood, 0.5, 0.8), clump)) continue;
      put(rule.props[Math.floor(rnd() * rule.props.length)], x, z, rnd() * Math.PI * 2, s0 + rnd() * (s1 - s0), 0.25);
      placed++;
    }
  });

  for (const rule of scene.along || []) {
    const sides = rule.side === 'both' ? [1, -1] : [rule.side === 'left' ? -1 : 1];
    let run = 0;
    for (const seg of track.segments) {
      if (seg.sw) continue;                                   // nothing among the rails of a set of points
      for (let d = (rule.everyM - (run % rule.everyM)) % rule.everyM; d < seg.len; d += rule.everyM) {
        segFrame(seg, d, 1, f);
        for (const side of sides) {
          const x = f.pos.x + f.side.x * side * rule.offsetM, z = f.pos.z + f.side.z * side * rule.offsetM;
          ground.at(x, z, g);
          if (g.dist < rule.offsetM - 0.6 || g.open < 0.5 || g.tunnel || g.hill > 1.5 || g.stream < 2 || onWay(x, z, 2.6)) continue;   // another track in the way, a stop, a tunnel, a cutting or a bridge
          // Beside long-disused track most of the fence has gone: two panels in five are left, and none on a works' own ground.
          if (seg.old) { const h = Math.sin((seg.i + side) * 127.1 + Math.round(d) * 311.7) * 43758.5453; if (g.built || h - Math.floor(h) > 0.4) continue; }
          put(rule.prop, x, z, Math.atan2(f.tan.x, f.tan.z));
        }
      }
      run += seg.len;
    }
  }

  // A wall or fence round a country (`fence` on one of terrain.countries: a prop of the scene's
  // own, a panel `fenceM` long with its length along +Z). It follows the country's outline, leaves
  // a gap wherever a track, a stop, a river or a lake is in the way, and is left out where the
  // outline runs inside another patch of the same kind (so patches that overlap have one wall round them all).
  for (const c of ground.countries) {
    if (!c.fence) continue;
    const len = c.fenceM || 6, n = Math.max(8, Math.round(2 * Math.PI * c.r / len));
    const at = i => { const th = i / n * Math.PI * 2, R = 0.985 / c.w(c.cx + Math.cos(th), c.cz + Math.sin(th)); return [c.cx + Math.cos(th) * R, c.cz + Math.sin(th) * R]; };
    for (let i = 0, a = at(0); i < n; i++) {
      const b = at(i + 1), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, span = Math.hypot(b[0] - a[0], b[1] - a[1]);
      ground.at(x, z, g);
      const inside = ground.countries.some(o => o !== c && o.kind === c.kind && o.w(x, z) < 1);
      if (!inside && g.dist > 7 && g.open > 0.5 && !g.wet && !(g.stream < 2) && !g.tunnel && !acrossWay(x, z, Math.atan2(b[0] - a[0], b[1] - a[1]), span / 2)) put(c.fence, x, z, Math.atan2(b[0] - a[0], b[1] - a[1]), span / len, 0.1);
      a = b;
    }
  }

  // Hedgerows and walls along the boundaries between fields.
  for (const rule of scene.edges || []) {
    ground.edges(rule.everyM, rule.share ?? 1, [wide / 2 - 40, deep / 2 - 40], rule.maxFromTrackM ?? 400, (x, z, yaw, n) => { const prop = rule.props[n % rule.props.length]; if (!acrossWay(x, z, yaw, rule.everyM / 2)) put(prop, x, z, yaw, 1, 0.2); else gate(x, z, yaw, rule.everyM, /^wall/.test(prop)); });
  }

  for (const item of scene.place || []) {
    try {
      // By plan coordinates (`at: [x, y]`, metres east and north; `turnDeg` from north, clockwise): out in the country, away from any label.
      if (Array.isArray(item.at)) {
        const x = item.at[0], z = -item.at[1];
        if (ground.at(x, z).dist >= 3.5 && !onWay(x, z, 1.5)) put(item.prop, x, z, Math.PI - THREE.MathUtils.degToRad(item.turnDeg || 0), item.scale || 1, 0.15);
        continue;
      }
      const loc = locate(track, item.near, item.alongM || 0);
      segFrame(loc.seg, loc.d, loc.dir, f);
      const off = item.offsetM || 0;
      // Track laid since the scene was made (a yard, a new siding) wins over a prop standing on it.
      if (ground.at(f.pos.x + f.side.x * off, f.pos.z + f.side.z * off).dist < 3.5) continue;
      const yaw = Math.atan2(f.tan.x, f.tan.z) + THREE.MathUtils.degToRad(item.turnDeg || 0);
      if (LONG.test(item.prop) ? acrossWay(f.pos.x + f.side.x * off, f.pos.z + f.side.z * off, yaw, /^hedge/.test(item.prop) ? 6 : 3) : onWay(f.pos.x + f.side.x * off, f.pos.z + f.side.z * off, 1.5)) continue;
      put(item.prop, f.pos.x + f.side.x * off, f.pos.z + f.side.z * off,
          Math.atan2(f.tan.x, f.tan.z) + THREE.MathUtils.degToRad(item.turnDeg || 0), item.scale || 1, 0.15);
    } catch (e) { console.warn(`scene ${scene.id}: cannot place ${item.prop}: ${e.message}`); }
  }

  // Wires strung from tower to tower (`wires` in the scene): each conductor hangs in a curve
  // between the same fixing on one tower and the next, sagging more the longer the span.
  const strung = [];
  for (const run of scene.wires || []) {
    let before = null;
    for (const t of run.towers || []) {
      let here = null;
      try {
        const loc = locate(track, t.near, t.alongM || 0);
        segFrame(loc.seg, loc.d, loc.dir, f);
        const off = t.offsetM || 0, x = f.pos.x + f.side.x * off, z = f.pos.z + f.side.z * off;
        const yaw = Math.atan2(f.tan.x, f.tan.z) + THREE.MathUtils.degToRad(t.turnDeg || 0), c = Math.cos(yaw), sn = Math.sin(yaw), y = ground.at(x, z, g).y;
        here = (run.fixings || []).map(([across, up]) => [x + across * c, y + up, z - across * sn]);
      } catch (e) { console.warn(`scene ${scene.id}: wires: ${e.message}`); }
      if (before && here) before.forEach((a, k) => {
        const b = here[k], span = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = (run.sagAt100M ?? 3) * (span / 100) ** 2, N = 14;
        for (let i = 0; i < N; i++) for (const u of [i / N, (i + 1) / N]) strung.push(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u);
      });
      if (here) before = here;
    }
  }
  if (strung.length) {
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(strung, 3)), new THREE.LineBasicMaterial({ color: 0x23262a, transparent: true, opacity: 0.75 }));
    group.add(lines);
  }

  // One instanced mesh per mesh of each prop, so thousands of copies cost a handful of draw calls.
  // Prop packs: one copy of the pack's model at each spot, its animation playing round and round.
  const mixers = [], stood = [];
  let extra = 0;
  for (const item of scene.packs || []) {
    const model = scene.models?.[item.pack];
    if (!model) continue;
    try {
      // By plan coordinates (`at: [x, y]`, metres east and north; `turnDeg` from north, clockwise), or set out from a label as `place` is.
      // `onLine`: the pack is built round the track at its label and stands on it (a works a line runs through).
      const plan = Array.isArray(item.at);
      if (!plan) { const loc = locate(track, item.near, item.alongM || 0); segFrame(loc.seg, loc.d, loc.dir, f); }
      const off = item.offsetM || 0, x = plan ? item.at[0] : f.pos.x + f.side.x * off, z = plan ? -item.at[1] : f.pos.z + f.side.z * off;
      if (ground.at(x, z, g).dist < 3.5 && !item.onLine) continue;
      const copy = model.scene.clone(true);
      copy.position.set(x, model.prop.afloat && g.water != null ? g.water : g.y, z);   // a boat rides on the water
      copy.rotation.y = plan ? Math.PI - THREE.MathUtils.degToRad(item.turnDeg || 0) : Math.atan2(f.tan.x, f.tan.z) + THREE.MathUtils.degToRad(item.turnDeg || 0);
      copy.scale.setScalar(item.scale || 1);
      copy.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; extra += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
      group.add(copy);
      stood.push({ copy, spec: model.prop, id: item.pack, sound: item.sound });
      if (model.clips.length) {
        const mixer = new THREE.AnimationMixer(copy);
        for (const clip of model.clips) mixer.clipAction(clip).play();
        mixers.push(mixer);
      }
    } catch (e) { console.warn(`scene ${scene.id}: cannot place ${item.pack}: ${e.message}`); }
  }

  // A prop may have moving parts (a flywheel, a rocking beam) and chimneys that smoke: see
  // "Moving parts and smoke" in generators/INSTRUCTIONS.md. Each moving node's meshes are
  // instanced apart from the rest of the prop and their matrices rewritten every frame.
  let copies = 0, triangles = 0;
  const movers = [], stacks = [], vents = [], patches = [];
  const count = geo => (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  const turned = new THREE.Matrix3();
  const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  // A prop pack of its own (a generated plant) may have the same: each copy's parts are moved
  // as nodes, and its chimneys and leaks stand where the copy was turned to.
  const parts = [];
  for (const { copy, spec, id } of stood) {
    copy.updateMatrixWorld(true);
    for (const vent of spec.vents || []) vents.push({ ...vent, pos: placedSpot(vent.at, copy.matrixWorld),
      dir: new THREE.Vector3(...(vent.dir || [0, 1, 0])).applyMatrix3(turned.setFromMatrix4(copy.matrixWorld)).normalize(),
      wait: (vent.everyS || 30) * Math.random(), left: 0, due: 0 });
    for (const sm of spec.smoke || []) stacks.push({ ...sm, pos: placedSpot(sm.at, copy.matrixWorld), due: Math.random() });
    for (const how of spec.moving || []) {
      const node = copy.getObjectByName(how.node);
      if (!node || !AXES[how.axis]) { console.warn(`prop pack ${id}: no moving part called ${how.node}`); continue; }
      parts.push({ node, how, home: node.position.clone() });
    }
  }
  for (const [name, list] of spots) {
    const spec = (scene.props || []).find(x => x.node === name);
    for (const vent of spec?.vents || []) for (const mat of list) {
      vents.push({ ...vent, pos: new THREE.Vector3(...vent.at).applyMatrix4(mat),
        dir: new THREE.Vector3(...(vent.dir || [0, 1, 0])).applyMatrix3(turned.setFromMatrix4(mat)).normalize(),
        wait: (vent.everyS || 30) * Math.random(), left: 0, due: 0 });
    }
    for (const sm of spec?.smoke || []) for (const mat of list) stacks.push({ ...sm, pos: new THREE.Vector3(...sm.at).applyMatrix4(mat), due: Math.random() });
    const node = scene.props3d.getObjectByName(name);
    if (!node) { console.warn(`scene ${scene.id}: no prop called ${name}`); continue; }
    node.position.set(0, 0, 0);
    node.updateMatrixWorld(true);
    node.traverse(o => {
      if (!o.isMesh) return;
      const make = (geo, mats) => {
        const mesh = new THREE.InstancedMesh(geo, o.material, mats.length);
        mats.forEach((mat, i) => mesh.setMatrixAt(i, m.multiplyMatrices(mat, o.matrixWorld)));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
        return mesh;
      };
      triangles += list.length * count(o.geometry);
      let part = null, how = null;
      for (let a = o; a && a !== node && !how; a = a.parent) { how = spec?.moving?.find(x => x.node === a.name); part = a; }
      if (how && AXES[how.axis]) {
        const mesh = make(o.geometry, list);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;                 // its bounds move
        movers.push({ mesh, list, how, base: part.matrixWorld.clone(), rest: part.matrixWorld.clone().invert().multiply(o.matrixWorld) });
        return;
      }
      // Everything else is drawn patch by patch, so that what is behind the camera, outside the
      // sun's shadow box or too far off to make out costs nothing; and a prop with many copies
      // (the trees) is drawn from a lighter stand-in in the patches far away.
      const sorted = new Map();
      for (const mat of list) {
        const k = `${Math.floor(mat.elements[12] / TILE)},${Math.floor(mat.elements[14] / TILE)}`;
        if (!sorted.has(k)) sorted.set(k, []);
        sorted.get(k).push(mat);
      }
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const light = list.length >= 24 && count(o.geometry) >= 100 ? lighter(o.geometry) : null;
      for (const mats of sorted.values()) {
        const near = make(o.geometry, mats), far = light ? make(light, mats) : null;
        if (far) far.visible = false;
        patches.push({ near, far, at: near.boundingSphere.center, r: near.boundingSphere.radius, reach: Math.max(260, o.geometry.boundingSphere.radius * SEEN) });
      }
    });
    copies += list.length;
  }
  group.userData = { copies, triangles: Math.round(triangles + extra), moving: movers.length + parts.length, chimneys: stacks.length, vents: vents.length, models: mixers.length, steam: true, gates: gatesAt.map(([x, z]) => [Math.round(x), Math.round(-z)]) };   // (gates: where a path's gate or stile stands, east and north)
  /** Call before drawing: shows each patch of scenery, in full or as stand-ins, or not at all, by how far the camera is. */
  // What the plant sounds like and where it stands, for src/sound.js (a `sound` on a scene's `packs` entry).
  group.userData.plant = stood.filter(s => s.sound).map(({ copy, spec, sound }) => ({ sound, cx: copy.position.x, cz: copy.position.z, r: Math.min(spec.lengthM || 20, spec.widthM || 20) / 2 }));
  group.userData.cull = camera => {
    let shown = 0;
    for (const t of patches) {
      const d = camera.position.distanceTo(t.at) - t.r, seen = d < t.reach;
      t.near.visible = seen && !(t.far && d > FAR);
      if (t.far) t.far.visible = seen && d > FAR;
      if (seen) shown++;
    }
    group.userData.patches = `${shown}/${patches.length}`;
  };
  let clock = 0;
  const turn = new THREE.Matrix4(), a = new THREE.Matrix4(), v = new THREE.Vector3();
  if (movers.length || parts.length || stacks.length || vents.length || mixers.length) group.userData.tick = (dt, smoke) => {
    clock += dt;
    for (const mixer of mixers) mixer.update(dt);
    for (const { node, how, home } of parts) {
      const angle = clock * (how.perMin || 0) * Math.PI / 30 + THREE.MathUtils.degToRad(how.phase || 0), axis = AXES[how.axis];
      if (how.kind === 'spin') node.quaternion.setFromAxisAngle(axis, angle);
      else if (how.kind === 'rock') node.quaternion.setFromAxisAngle(axis, THREE.MathUtils.degToRad(how.swing || 0) * Math.sin(angle));
      else node.position.copy(home).addScaledVector(axis, (how.swing || 0) * Math.sin(angle));
    }
    for (const { mesh, list, how, base, rest } of movers) {
      const angle = clock * (how.perMin || 0) * Math.PI / 30 + THREE.MathUtils.degToRad(how.phase || 0), axis = AXES[how.axis];
      if (how.kind === 'spin') turn.makeRotationAxis(axis, angle);
      else if (how.kind === 'rock') turn.makeRotationAxis(axis, THREE.MathUtils.degToRad(how.swing || 0) * Math.sin(angle));
      else turn.makeTranslation(v.copy(axis).multiplyScalar((how.swing || 0) * Math.sin(angle)));
      a.multiplyMatrices(base, turn).multiply(rest);
      list.forEach((mat, i) => mesh.setMatrixAt(i, m.multiplyMatrices(mat, a)));
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (!group.userData.steam) return;          // chimneys and leaks can be turned off to save work
    // A leak: now and then a jet of white steam for a couple of seconds.
    if (smoke) for (const vent of vents) {
      if (vent.left <= 0) {
        if ((vent.wait -= dt) > 0) continue;
        vent.wait = (vent.everyS || 30) * (0.5 + Math.random());
        vent.left = 1.2 + Math.random() * 1.6;
      }
      vent.left -= dt;
      for (vent.due -= dt * 14; vent.due < 0; vent.due += 1) {
        const size = vent.sizeM || 0.3, sp = 3 + Math.random() * 2, j = () => (Math.random() - 0.5) * 0.7;
        smoke.emit(vent.pos, { x: vent.dir.x * sp + j(), y: vent.dir.y * sp + j(), z: vent.dir.z * sp + j() }, size, size * 6, 1.8, 0.4, 1);
      }
    }
    if (smoke) for (const st of stacks) {
      if ((st.due -= dt * (st.perSecond || 1)) > 0) continue;
      st.due += 1;
      const size = st.sizeM || 1, j = () => (Math.random() - 0.5) * 0.8;
      smoke.emit(st.pos, { x: j(), y: 1.6 + Math.random(), z: j() }, size, size * 6, 7, 0.34, st.shade ?? 0.3);
    }
  };
  return group;
}
