// The third world, "Thornfield Main Line": the line of generators/thornfield-line.mjs on open
// country. So far the railway alone: the land, the village, the works and everything else that
// stands on it are still to come (one milepost is its only scenery). Every name is invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { Worker, isMainThread } from 'node:worker_threads';
import { node, box, save } from './pack.mjs';
import { compile, pose } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';
import { layout } from './thornfield-line.mjs';

const id = 'scene-thornfield';
const input = 'A bigger country railway built on the first world: a loop of twelve sides at odd headings with a line each way and a fast middle line worked either way between them, a line across the middle past the works where the breakdown crane lives, a flyover, a high line on arches through the village of Thornfield, stations at Ashby Vale and Thornfield, goods depots.';

const net = compile(layout);
assert.deepEqual([net.open.length, net.misses.length], [0, 0], 'the line does not close');
assert.deepEqual(fouling(net, pose), [], 'one track is laid across another');
const far = i => Math.max(...net.segments.map(g => Math.abs(i ? g.y : g.x))) + 300;
const sizeM = [0, 1].map(i => Math.ceil(far(i) / 50) * 100);
const terrain = { reliefM: 24, grass: '#78a45b', fields: ['#cbbb68', '#92b45a', '#9da84e', '#729949', '#d3bb73', '#abb961'], fieldSizeM: 118, sizeM };

node('milepost');
box(0, 0.55, 0, 0.16, 1.5, 0.16, 0xe9e4d6);
box(0, 1.05, 0.02, 0.42, 0.3, 0.14, 0xe9e4d6);

await save(id, 'Thornfield Main Line', input, { layout, terrain, scatter: [], along: [], place: [{ prop: 'milepost', near: 'start', alongM: 4, offsetM: 4.2, turnDeg: 90 }], packs: [] });
// Rebuild with independent module state, to prove the pack is made the same way every time.
if (isMainThread) {
  const files = ['model.glb', 'manifest.json'].map(f => new URL('../packs/' + id + '/' + f, import.meta.url));
  const first = files.map(f => readFileSync(f));
  const worker = new Worker(new URL(import.meta.url), { stdout: true });
  worker.stdout.resume();
  const [code] = await once(worker, 'exit');
  assert.equal(code, 0);
  files.forEach((f, i) => assert(first[i].equals(readFileSync(f)), f.href));
  console.log(`track ${net.length | 0} m, ${net.switches.length} sets of points, land ${sizeM.join(' by ')} m; both files byte-identical on rebuild`);
}
