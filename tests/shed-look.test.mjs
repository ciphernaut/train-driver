// The look of Thornfield's engine shed (src/shed-look.js): nothing it draws stands in the way of a
// train, on the shed's roads, the loop or the south line; and the plain look is left as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTrack, segFrame, makeGround, TRACK_Y, RAIL_TOP } from '../src/world.js';
import { DEFAULT_LAYOUT } from '../src/layout.js';
import { buildYard } from '../src/yard.js';
import { landHole } from '../src/shed-look.js';
import { shedDef } from '../src/shed.js';
import { layout } from '../generators/thornfield-line.mjs';

const shedParts = yard => { const all = []; yard.group.updateMatrixWorld(true); yard.group.traverse(o => { if (o.isMesh && o.name.startsWith('shed ')) all.push(o); }); return all; };

test('the works look keeps 2.3 m clear of every track, and 5.2 m over the rail', () => {
  const track = buildTrack(layout), yard = buildYard(track, layout.yard), P = yard.at.pos, f = {};
  const line = [], ends = yard.roads.map(r => segFrame(r.seg, r.len, 1, f).pos.clone());
  for (const seg of [...track.segments, ...yard.roads.map(r => r.seg)]) for (let d = 0; d <= seg.len; d += 0.25) {
    const p = segFrame(seg, d, 1, f).pos;
    if (Math.hypot(p.x - P.x, p.z - P.z) < 75) line.push([p.x, p.z]);
  }
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
  for (const q of line) { const k = key(...q); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
  const near = (x, z) => { let best = 9; for (const i of [-3, 0, 3]) for (const j of [-3, 0, 3]) for (const q of cells.get(key(x + i, z + j)) || []) best = Math.min(best, Math.hypot(q[0] - x, q[1] - z)); return best; };
  let seen = 0; const fouls = new Set(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (const mesh of shedParts(yard)) {
    if (mesh.parent === yard.table.group || mesh.name === 'shed pool') continue;       // (the table's own, and light)
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    for (let i = 0; i < (idx || pos).count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
      const n = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.4));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        p.copy(a).multiplyScalar((n - u - v) / n).addScaledVector(b, u / n).addScaledVector(c, v / n);
        const up = p.y - TRACK_Y;
        if (up < RAIL_TOP + 0.05 || up > RAIL_TOP + 5.2) continue;                     // (pits and kerbs lie under the rail's head)
        seen++;
        const gap = near(p.x, p.z);
        if (gap >= (up > RAIL_TOP + 4.2 ? 2.0 : 2.3)) continue;                        // (above that a doorway's arch closes in)
        if (ends.some(e => Math.hypot(e.x - p.x, e.z - p.z) < 3.6)) continue;          // stops at the ends of the roads
        fouls.add(`${mesh.name} ${gap.toFixed(2)} m from a track, ${(up - RAIL_TOP).toFixed(1)} m over the rail, ${Math.hypot(p.x - P.x, p.z - P.z).toFixed(1)} m from the table`);
      }
    }
  }
  assert.ok(seen > 10000);
  assert.deepEqual([...fouls].slice(0, 8), []);
});

test('it is a few meshes, and says how it is lit at dark', () => {
  const parts = shedParts(buildYard(buildTrack(layout), layout.yard));
  assert.ok(parts.length <= 20, `${parts.length} meshes`);
  const of = name => parts.find(m => m.name === name).material;
  assert.ok(of('shed glass').userData.lit > 0 && of('shed pool').userData.lit > 0);
  assert.deepEqual([of('shed lamp').name, of('shed coals').name], ['Lamp glass', 'Molten']);
});

test('the land has a hole for its pit, and none for the plain look, which draws none of this', () => {
  assert.equal(shedParts(buildYard(buildTrack(DEFAULT_LAYOUT), DEFAULT_LAYOUT.yard)).length, 0);
  assert.equal(landHole(shedDef(DEFAULT_LAYOUT.yard)), 0);
  const track = buildTrack(layout), pos = new THREE.Vector3(5, 6, 7), pit = landHole(layout.yard);
  assert.ok(pit > 13.8 && pit < 14.8);
  assert.deepEqual(makeGround(track, [{ pos, radius: 60, pit }]).pits, [{ x: 5, z: 7, r: pit }]);
  assert.deepEqual(makeGround(track, [{ pos, radius: 60, pit: 0 }, { pos, radius: 60 }]).pits, []);
});
