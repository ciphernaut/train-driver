// Scene packs: a whole world described by a manifest (the layout, stops, terrain and rules for
// scenery) plus a GLB of props. See `kind: "scene"` in generators/INSTRUCTIONS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { segFrame } from './world.js';
import { locate } from './layout.js';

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
    return { id, ...meta.scene, props3d: gltf.scene };
  } catch (e) {
    console.warn(`scene ${id}: ${e.message}; using the built-in world`);
    return null;
  }
}

/** Put the scene's props on the ground by its scatter, along and place rules. Returns one Group. */
export function buildScenery(scene, track, ground, size = 2600) {
  const group = new THREE.Group();
  const spots = new Map();                  // prop name -> list of matrices
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const g = {}, f = {};
  const put = (name, x, z, yaw, scale = 1, sink = 0.08, afloat = false) => {
    if (!spots.has(name)) spots.set(name, []);
    ground.at(x, z, g);
    p.set(x, afloat ? g.water : g.y - sink, z);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    spots.get(name).push(m.compose(p, q, s.set(scale, scale, scale)).clone());
  };
  let seed = 20261224;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  (scene.scatter || []).forEach((rule, n) => {
    const [near, far] = rule.fromTrackM || [16, Infinity], [s0, s1] = rule.scale || [1, 1];
    const clump = rule.clump ?? 0, on = rule.on || 'any';
    // Forest, shore and water rules draw their spots from the scene's forests and lakes only.
    const patches = on === 'forest' ? ground.forests : on === 'shore' || on === 'water' ? ground.lakes : null;
    if (patches && !patches.length) return;
    const weight = patches?.reduce((sum, a) => sum + a.r * a.r, 0);
    let placed = 0;
    for (let tries = 0; placed < rule.count && tries < rule.count * (patches ? 400 : 60); tries++) {
      let x, z;
      if (patches) {
        let pick = rnd() * weight, a = patches[0];
        for (const c of patches) { a = c; if ((pick -= c.r * c.r) < 0) break; }
        x = a.cx + (rnd() * 2 - 1) * a.r * 1.4; z = a.cz + (rnd() * 2 - 1) * a.r * 1.4;
      } else { x = (rnd() - 0.5) * (size - 60); z = (rnd() - 0.5) * (size - 60); }
      ground.at(x, z, g);
      if (g.dist < near || g.dist > far || g.open < 0.6) continue;
      if (patches) {
        if (on === 'forest' ? !g.wood || g.wet : on === 'shore' ? !g.shore : !(g.lake < 0.78)) continue;
        const afloat = on === 'water';
        put(rule.props[Math.floor(rnd() * rule.props.length)], x, z, rnd() * Math.PI * 2, s0 + rnd() * (s1 - s0), afloat ? 0 : 0.25, afloat);
        placed++;
        continue;
      }
      if (g.wet || g.wood || g.built) continue;
      if ((on === 'grass' && g.field >= 0) || (on === 'fields' && g.field < 0)) continue;
      // Woods: a slow pattern, different for each rule, that the clump setting sharpens.
      const wood = 0.5 + 0.5 * Math.sin(x * 0.0083 + n * 1.7) * Math.cos(z * 0.0091 - n * 2.3);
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
          if (g.dist < rule.offsetM - 0.6 || g.open < 0.5) continue;   // another track in the way, or a stop
          put(rule.prop, x, z, Math.atan2(f.tan.x, f.tan.z));
        }
      }
      run += seg.len;
    }
  }

  // Hedgerows and walls along the boundaries between fields.
  for (const rule of scene.edges || []) {
    ground.edges(rule.everyM, rule.share ?? 1, size / 2 - 40, rule.maxFromTrackM ?? 400, (x, z, yaw, n) => put(rule.props[n % rule.props.length], x, z, yaw, 1, 0.2));
  }

  for (const item of scene.place || []) {
    try {
      const loc = locate(track, item.near, item.alongM || 0);
      segFrame(loc.seg, loc.d, loc.dir, f);
      const off = item.offsetM || 0;
      // Track laid since the scene was made (a yard, a new siding) wins over a prop standing on it.
      if (ground.at(f.pos.x + f.side.x * off, f.pos.z + f.side.z * off).dist < 3.5) continue;
      put(item.prop, f.pos.x + f.side.x * off, f.pos.z + f.side.z * off,
          Math.atan2(f.tan.x, f.tan.z) + THREE.MathUtils.degToRad(item.turnDeg || 0), item.scale || 1, 0.15);
    } catch (e) { console.warn(`scene ${scene.id}: cannot place ${item.prop}: ${e.message}`); }
  }

  // One instanced mesh per mesh of each prop, so thousands of copies cost a handful of draw calls.
  let copies = 0, triangles = 0;
  for (const [name, list] of spots) {
    const node = scene.props3d.getObjectByName(name);
    if (!node) { console.warn(`scene ${scene.id}: no prop called ${name}`); continue; }
    node.position.set(0, 0, 0);
    node.updateMatrixWorld(true);
    node.traverse(o => {
      if (!o.isMesh) return;
      const mesh = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      list.forEach((mat, i) => mesh.setMatrixAt(i, m.multiplyMatrices(mat, o.matrixWorld)));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
      triangles += list.length * (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    copies += list.length;
  }
  group.userData = { copies, triangles: Math.round(triangles) };
  return group;
}
