// The look of Thornfield's engine shed (src/shed-look.js): nothing it draws stands in the way of a
// train, on the shed's roads, the loop or the south line; and the plain look is left as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildTrack, segFrame, makeGround, TRACK_Y, RAIL_TOP } from '../src/world.js';
import { DEFAULT_LAYOUT, STUD_M } from '../src/layout.js';
import { buildYard } from '../src/yard.js';
import { landHole, shedSizes, wreckInPit } from '../src/shed-look.js';
import { FAN, shedDef } from '../src/shed.js';
import { layout } from '../generators/thornfield-line.mjs';

const shedParts = yard => { const all = []; yard.group.updateMatrixWorld(true); yard.group.traverse(o => { if (o.isMesh && o.name.startsWith('shed ')) all.push(o); }); return all; };

/** What the shed draws too near a track: 2.3 m (2 m where a doorway's arch closes in) from above the rail to 5.2 m over it. */
function fouls(l, def) {
  const track = buildTrack(l), yard = buildYard(track, def), P = yard.at.pos, f = {};
  const line = [], ends = yard.roads.map(r => segFrame(r.seg, r.len, 1, f).pos.clone());
  for (const seg of [...track.segments, ...yard.roads.map(r => r.seg)]) for (let d = 0; d <= seg.len; d += 0.25) {
    const p = segFrame(seg, d, 1, f).pos;
    if (Math.hypot(p.x - P.x, p.z - P.z) < 75) line.push([p.x, p.z]);
  }
  const cells = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
  for (const q of line) { const k = key(...q); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
  const near = (x, z) => { let best = 9; for (const i of [-3, 0, 3]) for (const j of [-3, 0, 3]) for (const q of cells.get(key(x + i, z + j)) || []) best = Math.min(best, Math.hypot(q[0] - x, q[1] - z)); return best; };
  let seen = 0, onDeck = 0; const found = new Set(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (const mesh of shedParts(yard)) {
    if (mesh.name === 'shed pool') continue;                                            // (light)
    const deck = mesh.parent === yard.table.group;                                       // (its track is its own middle line)
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    for (let i = 0; i < (idx || pos).count; i += 3) {
      [a, b, c].forEach((v, k) => { v.fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k); if (!deck) v.applyMatrix4(mesh.matrixWorld); });
      const n = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.4));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        p.copy(a).multiplyScalar((n - u - v) / n).addScaledVector(b, u / n).addScaledVector(c, v / n);
        const up = p.y - TRACK_Y;
        if (up < RAIL_TOP + 0.05 || up > RAIL_TOP + 5.2) continue;                     // (pits and kerbs lie under the rail's head)
        seen++; if (deck) onDeck++;
        const gap = deck ? Math.abs(p.z) : near(p.x, p.z);
        if (gap >= (up > RAIL_TOP + 4.2 ? 2.0 : 2.3)) continue;                        // (above that a doorway's arch closes in)
        if (!deck && ends.some(e => Math.hypot(e.x - p.x, e.z - p.z) < 3.6)) continue; // stops at the ends of the roads
        found.add(`${deck ? 'deck: ' : ''}${mesh.name} ${gap.toFixed(2)} m from a track, ${(up - RAIL_TOP).toFixed(1)} m over the rail, ${Math.hypot(p.x - (deck ? 0 : P.x), p.z - (deck ? 0 : P.z)).toFixed(1)} m from the table`);
      }
    }
  }
  assert.ok(seen > 5000 && onDeck > 500);
  return [...found].slice(0, 8);
}

test('the works look keeps 2.3 m clear of every track, and 5.2 m over the rail, on the table too', () => {
  assert.deepEqual(fouls(layout, layout.yard), []);
});

// Sizes other than Thornfield's: its own line with another shed on it, and the first world's, whose roads cross at the table.
const at = (l, more) => ({ arrive: l.yard.arrive, depart: l.yard.depart, look: 'works', ...more });
const OTHERS = {
  'nothing said but the look (six roads, all roofed)': {}, 'one open road at each end': { open: 1 },
  'three roofed roads': { stalls: 5, open: 1 }, 'three roads of Thornfield\'s size, none open': { stalls: 3, road: 130, roofFrom: 8 },
  'one roofed road': { stalls: 3, open: 1 }, 'two roofed roads': { stalls: 2 }, 'Thornfield\'s with no open roads': { stalls: 11, road: 130, roofFrom: 8 },
};
for (const [name, more] of Object.entries(OTHERS)) test(`the works look at another size: ${name}`, () => {
  for (const l of [layout, DEFAULT_LAYOUT]) assert.deepEqual(fouls(l, at(l, more)), []);
  const def = shedDef(at(layout, more)), len = def.road * STUD_M, bays = def.stalls - 2 * def.open, s = shedSizes(def, len, bays), deep = s.r1 - s.r0;
  // Every window is a hole within its wall, with brick round it.
  assert.ok(s.endWindows.length && s.endWindows.every(x => x - 1.1 > 0.5 && x + 1.1 < deep - 0.5), `end windows ${s.endWindows} in ${deep}`);
  assert.ok(s.backWindows.every(x => Math.abs(x) + 1.15 < s.r1 * Math.sin(FAN / 2) - 0.45));
  // The lantern, the vent and the rooflights are on the roof, in order from front to back.
  assert.ok(s.vent - 1.55 > s.r0 && s.vent + 1.55 < s.rr - 1.5 && s.rr + 1.5 < s.r1 - 3);
  for (const [light, from, to] of [[s.frontLight, s.vent + 1.55, s.rr - 1.5], [s.backLight, s.rr + 1.5, s.r1]]) if (light) assert.ok(from < light[0] && light[0] < light[1] && light[1] < to, `${from} ${light} ${to}`);
  // Columns, lamps and stoves are under it, and not in one another.
  const stood = [...s.columns, ...s.lamps, ...(s.stoves.length ? [s.stoveAt] : [])].sort((a, b) => a - b);
  assert.ok(stood[0] > s.r0 + 1 && stood.at(-1) < s.r1 - 1 && stood.every((r, i) => !i || r - stood[i - 1] > 0.5), `${stood}`);
  assert.ok(s.stoves.every(i => i > 0 && i < bays));
  // And nothing of it stands out past the back wall: the gutter, the pilasters and the eaves reach 1.2 m; behind that only buffer stops and heaps, on open roads.
  const yard = buildYard(buildTrack(layout), at(layout, more)), P = yard.at.pos;
  for (const mesh of shedParts(yard)) if (/brick|slate|glass|lamp$/.test(mesh.name) && mesh.parent !== yard.table.group) {
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) - P.x, z = pos.getZ(i) - P.z, r = Math.hypot(x, z), off = Math.atan2(-z, x) - yard.at.out;
      if (r > 15.5 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < bays / 2 * FAN - 0.03) assert.ok(r < s.r1 + 1.25 && r > s.r0 - 1.6, `${mesh.name} ${r.toFixed(1)} m out, the shed from ${s.r0.toFixed(1)} to ${s.r1.toFixed(1)}`);
    }
  }
});

test('Thornfield\'s sizes are those it was drawn with, and a roof with no depth is refused', () => {
  const def = shedDef(layout.yard), s = shedSizes(def, def.road * STUD_M, 7), near = (a, b) => assert.ok(a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6), `${a}`);
  near(s.endWindows, [4.6, 10.2, 15.8, 21.4, 27]); near(s.stoves, [2, 5]);
  near([s.rr - s.r0, s.columns[2], ...s.lamps.slice(1), s.stoveAt], [13, 46, 41, 48.5, 38.5]);
  assert.throws(() => shedSizes(shedDef(at(layout, { road: 60 })), 60 * STUD_M, 6), /12 m deep/);
});

test('a wreck lies on the pit\'s floor, tips over its edge, or stays on the ground, as its middle and ends come', () => {
  const lay = wreckInPit([{ x: 100, z: 50, r: 14 }]);
  // A vehicle `len` long heading along +x with its middle `x` from the pit's: how far down its middle, its front and its back come.
  const put = (x, len, over = 1, z = 0) => { const v = new THREE.Object3D(); v.position.set(100 + x, 6, 50 + z); lay(v, len, over); v.updateMatrixWorld(); return [0, len / 2, -len / 2].map(a => +(6 - new THREE.Vector3(a, 0, 0).applyMatrix4(v.matrixWorld).y).toFixed(2)); };
  assert.deepEqual(put(-30, 10), [0, 0, 0]);               // clear of it
  assert.deepEqual(put(-16, 10), [0, 0, 0]);               // its nose out over the edge
  assert.deepEqual(put(0, 40), [0, 0, 0]);                 // right across
  assert.deepEqual(put(0, 10), [2.1, 2.1, 2.1]);           // wholly in
  assert.deepEqual(put(0, 10, 0), [0, 0, 0]);              // not yet over, or set back on the rails
  for (const x of [-10, 10]) {                             // tipped in from either side: the end over the pit on the floor, the other up in the air
    const [mid, front, back] = put(x, 20), [low, high] = x < 0 ? [front, back] : [back, front];
    assert.ok(Math.abs(low - 2.1) < 0.02 && mid > 0 && mid < 2.1 && high < 0, `${[mid, front, back]}`);
  }
  assert.ok(Math.abs(put(-13.99, 20)[1]) < 0.01);          // and it goes over smoothly
  let last = 0; for (let x = -16; x < 0; x += 0.05) { const low = put(x, 10)[1]; assert.ok(Math.abs(low - last) < 0.2, `${x} ${last} ${low}`); last = low; }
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
