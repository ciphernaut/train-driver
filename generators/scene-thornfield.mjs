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

// The park beside the Copper Kestrel's siding and turntable (the stop `park`), on the side away
// from the running lines, which pass 35 m off on the other: a row of limes and gas lamps along
// the siding, benches facing it, a lawn with rose beds and a bandstand, and a few people.
// Everything stands 12 m or more from any rails (the scenery's own rule). A place is set out
// along the track (`alongM` is towards the buffers, where the track ends) and to one side.
const park = (prop, alongM, offsetM, turnDeg = 0) => ({ prop, near: 'park', alongM, offsetM, turnDeg });
const PARK = [
  ...[-42, -29, -16, -3, 10].map(a => park('lime_tree', a, 20)),
  ...[-36, -10, 13].map(a => park('gas_lamp', a, 14.5)),
  park('park_bench', -23, 16, 90), park('park_bench', 3, 16, 90),
  park('bandstand', -16, 48), park('rose_bed', -34, 36), park('rose_bed', 2, 36), park('rose_bed', -16, 66),
  ...[-40, 8].flatMap(a => [park('lime_tree', a, 56), park('lime_tree', a, 76)]), park('lime_tree', -16, 82),
  park('gas_lamp', -28, 44), park('gas_lamp', -4, 44), park('park_bench', -30, 52, 240), park('park_bench', -2, 52, 120),
  park('lime_tree', 9, -17), park('gas_lamp', 12, -14.5),
  park('park_reader', -23, 17.2, 90), park('parasol_lady', -6, 40, 200), park('schoolboy', -24, 41, 20), park('schoolgirl', -25.5, 42, 300), park('alderman', -14, 39, 160), park('perambulator', 0, 30, 90),
];

// The land (the user, 2026-12-26: "more scenery, hills and a river (that doesn't cross itself!)").
// Plan coordinates in metres, x east and y north, from the middle of the land.
// The river comes in from the east, under the three lines of the east side, wanders south-west
// across the empty country inside the loop, under the level way in from the down line and into
// Thornfield's lake from the north. A brook comes in from the west under the three lines of the
// west side to a tarn. Neither meets itself or the other (checked below), and each passes only
// under plain level track, 60 m or more from any points.
const RIVERS = [
  { name: 'the river', widthM: 26, points: [[1600, 130], [1460, 40], [1330, -95], [1195, -62], [1060, -30], [900, -110], [760, -80], [620, -190], [520, -330], [380, -340], [300, -400], [227, -460], [100, -655], [50, -770]] },
  { name: 'the brook', widthM: 12, depthM: 1.6, points: [[-1600, -20], [-1420, -70], [-1250, -50], [-1100, -35], [-960, -110], [-850, -95]] }];
const TARN = { at: [-800, -100], radiusM: 70 };
// Hills: two the three lines pass under (north-east side, south-west side), three inside the loop
// and one at each corner of the land for a skyline. Each stands clear of every stop (so none is
// pressed flat), of all points and of raised track.
const HILLS = [
  { at: [700, 937], radiusM: 150, heightM: 30 }, { at: [-1105, -600], radiusM: 110, heightM: 24 },
  { at: [650, 375], radiusM: 190, heightM: 42 }, { at: [-725, 500], radiusM: 210, heightM: 46 }, { at: [-640, -560], radiusM: 170, heightM: 34 },
  { at: [1300, 1150], radiusM: 240, heightM: 60 }, { at: [1330, -1150], radiusM: 230, heightM: 52 }, { at: [-1330, 1150], radiusM: 240, heightM: 58 }, { at: [-1300, -1180], radiusM: 220, heightM: 48 }];
{
  const samples = net.segments.flatMap(seg => Array.from({ length: Math.ceil(seg.len / 3) + 1 }, (_, i) => ({ ...pose(seg, Math.min(seg.len, i * 3)), seg })));
  const pts = samples.filter(p => p.seg.sw), stopsAt = layout.stops.map(st => { const L = net.labels[st.at].at; return pose(L.seg, L.d); });
  const legs = RIVERS.flatMap((rv, r) => rv.points.slice(1).map((b, i) => ({ r, i, a: rv.points[i], b })));
  const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (const p of legs) for (const q of legs) if ((p.r !== q.r || Math.abs(p.i - q.i) > 1) && turn(p.a, p.b, q.a) !== turn(p.a, p.b, q.b) && turn(q.a, q.b, p.a) !== turn(q.a, q.b, p.b)) assert.fail(`${RIVERS[p.r].name} crosses ${p.r === q.r ? 'itself' : RIVERS[q.r].name}`);
  const off = (p, { a, b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy); };
  for (const rv of RIVERS) {
    const mine = legs.filter(l => RIVERS[l.r] === rv), under = samples.filter(p => mine.some(l => off(p, l) < rv.widthM / 2 + 6));
    for (const p of under) {
      assert(p.h < 0.1 && !p.seg.sw && !p.seg.yard, `${rv.name} passes under raised track, points or a yard at ${Math.round(p.x)}, ${Math.round(p.y)}`);
      assert(pts.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 60), `${rv.name} passes within 60 m of points at ${Math.round(p.x)}, ${Math.round(p.y)}`);
      assert(stopsAt.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 150), `${rv.name} passes a stop`);
    }
    console.log(rv.name, 'passes under', new Set(under.map(p => p.seg)).size, 'pieces of track');
  }
  for (const h of HILLS) {
    for (const q of stopsAt) assert(Math.hypot(q.x - h.at[0], q.y - h.at[1]) > h.radiusM + 130, `the hill at ${h.at} stands over a stop`);
    for (const p of samples) if (p.seg.sw || p.h > 0.1 || p.seg.yard) assert(Math.hypot(p.x - h.at[0], p.y - h.at[1]) > h.radiusM + 20, `the hill at ${h.at} stands over points, a yard or raised track`);
    for (const rv of RIVERS) for (const [x, y] of rv.points) assert(Math.hypot(x - h.at[0], y - h.at[1]) > h.radiusM + 40, `the hill at ${h.at} stands in ${rv.name}`);
  }
}

globalThis.SCENE_WORLD = {
  id: 'scene-thornfield', name: 'Thornfield Main Line', entry: new URL(import.meta.url),
  input: 'A bigger country railway built on the first world: a loop of twelve sides at odd headings with a line each way and a fast middle line worked either way between them, a line across the middle past a yard, a goods depot, the works where the breakdown crane lives and an engine shed, a flyover, a high line on arches through the village of Thornfield, an engine waiting on a siding by Thornfield\'s lake to be found and driven, stations at Ashby Vale and Thornfield. The same gentle farming countryside, lake, woods and village as the first world.',
  layout, place: PARK,
  // A third as much land again as the first world: the same scatter to the square kilometre.
  scale: sizeM[0] * sizeM[1] / (2600 * 2600),
  terrain: {
    reliefM: 24, grass: '#78a45b', fields: ['#cbbb68', '#92b45a', '#9da84e', '#729949', '#d3bb73', '#abb961'], fieldSizeM: 118, sizeM,
    // Thornfield's lake and village as in the first world.
    lakes: [{ near: 'thornfield', alongM: -140, offsetM: 230, radiusM: 120 }, { near: 'ashby', alongM: 420, offsetM: -150, radiusM: 42 }, TARN],
    rivers: RIVERS.map(({ points, widthM, depthM }) => ({ points, widthM, ...(depthM ? { depthM } : {}) })), hills: HILLS,
    towns: [{ near: 'thornfield', alongM: 23, offsetM: 46, radiusM: 40 }, { near: 'thornfield', alongM: 88, offsetM: 78, radiusM: 62 }],
    forests: [{ near: 'thornfield', alongM: 330, offsetM: -290, radiusM: 200 }, { near: 'millbrook', alongM: -80, offsetM: 330, radiusM: 170 },
      { at: [650, 375], radiusM: 150 }, { at: [-725, 500], radiusM: 170 }, { at: [-1330, 1150], radiusM: 200 }],
  },
};
await import('./scene-ashby-vale.mjs');
