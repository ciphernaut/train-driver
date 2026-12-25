// The third world, "Thornfield Main Line": the line of generators/thornfield-line.mjs, with the
// first world's countryside and its village of Thornfield stood on it (the user: "build the third
// world off the first one"; "I dont really want to mess up thornfield as it looks great"). The
// scenery itself is scene-ashby-vale.mjs, which is set out from the labels `thornfield`, `ashby`
// and `millbrook`: here those places lie on another line. Every name is invented.
import assert from 'node:assert/strict';
import { compile, pose } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';
import { layout } from './thornfield-line.mjs';

const net = compile(layout);
assert.deepEqual([net.open.length, net.misses.length], [0, 0], 'the line does not close');
assert.deepEqual(fouling(net, pose), [], 'one track is laid across another');
const far = i => Math.max(...net.segments.map(g => Math.abs(i ? g.y : g.x))) + 300;
const sizeM = [0, 1].map(i => Math.ceil(far(i) / 50) * 100);

globalThis.SCENE_WORLD = {
  id: 'scene-thornfield', name: 'Thornfield Main Line', entry: new URL(import.meta.url),
  input: 'A bigger country railway built on the first world: a loop of twelve sides at odd headings with a line each way and a fast middle line worked either way between them, a line across the middle past a yard, a goods depot, the works where the breakdown crane lives and an engine shed, a flyover, a high line on arches through the village of Thornfield, an engine waiting on a siding by Thornfield\'s lake to be found and driven, stations at Ashby Vale and Thornfield. The same gentle farming countryside, lake, woods and village as the first world.',
  layout,
  // A third as much land again as the first world: the same scatter to the square kilometre.
  scale: sizeM[0] * sizeM[1] / (2600 * 2600),
  terrain: {
    reliefM: 24, grass: '#78a45b', fields: ['#cbbb68', '#92b45a', '#9da84e', '#729949', '#d3bb73', '#abb961'], fieldSizeM: 118, sizeM,
    // Thornfield's lake and village as in the first world (the park siding ends 30 m from the shore).
    lakes: [{ near: 'thornfield', alongM: -140, offsetM: 230, radiusM: 120 }, { near: 'ashby', alongM: 420, offsetM: -150, radiusM: 42 }],
    towns: [{ near: 'thornfield', alongM: 23, offsetM: 46, radiusM: 40 }, { near: 'thornfield', alongM: 88, offsetM: 78, radiusM: 62 }],
    forests: [{ near: 'thornfield', alongM: 330, offsetM: -290, radiusM: 200 }, { near: 'millbrook', alongM: -80, offsetM: 330, radiusM: 170 }],
  },
};
await import('./scene-ashby-vale.mjs');
