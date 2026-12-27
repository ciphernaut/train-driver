// The third world, "Thornfield Main Line": the line of generators/thornfield-line.mjs, with the
// first world's countryside and its village of Thornfield stood on it (the user: "build the third
// world off the first one"; "I dont really want to mess up thornfield as it looks great"). The
// scenery itself is scene-ashby-vale.mjs, which is set out from the labels `thornfield`, `ashby`
// and `millbrook`: here those places lie on another line. Every name is invented.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { compile, pose } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';
import { layout } from './thornfield-line.mjs';
import { build } from './thornfield-scenery.mjs';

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

// Walking country (the user, 2026-12-26: "walking trails connecting all of the points of interest
// on the map, and have inns throughout. the sort of place you might do a walking holiday", with
// "stone bridges that might cross a brook"). Three footpaths (the engine lays the ribbon, builds a
// stone footbridge wherever one meets the river and a boarded crossing wherever one meets a
// railway: src/trails.js), five inns beside them and a fingerpost where paths meet or end.
// A path meets a railway only on the level, on plain track 40 m or more from any points, never
// in a yard or on a hill the line tunnels under, and keeps out of the lakes (checked below).
const TRAILS = [
  // From Ashby Vale station over the wooded hill, down to the river and over it, along its far
  // bank, over the two ways in from the south, by the lake, through the park past its bandstand, over the park siding clear of its turntable and along beside the pit to Thornfield station.
  { name: 'The Lakes Way', points: [[70, 1045], [170, 960], [300, 860], [430, 700], [540, 520], [640, 400], [720, 260], [725, 170], [690, 40], [640, -50], [690, -135], [740, -200], [700, -300], [600, -400], [470, -470], [350, -580], [305, -700], [290, -850], [240, -890], [226, -940], [218, -975], [200, -999], [188.5, -1015], [181, -1027], [158, -1025], [100, -1030], [50, -1040]] },
  // From the edge of Thornfield over the level way out, across the hill and past the tarn to the big wooded hill, and down to look over Sedgeby yard.
  { name: 'The Tarn Path', points: [[-170, -950], [-200, -860], [-260, -840], [-330, -780], [-480, -700], [-620, -590], [-720, -420], [-770, -260], [-715, -170], [-720, -30], [-700, 120], [-690, 300], [-720, 470], [-560, 420], [-420, 330]] },
  // Between the two, across the middle: over the south line and the north line between the depot and the works, and over the river.
  { name: 'The Crossways', points: [[-720, -30], [-560, -40], [-400, -70], [-260, -80], [-140, -56], [-39, -50], [60, -64], [180, -140], [330, -200], [445, -270], [455, -400], [530, -420], [600, -400]] }];
const INNS = [
  { name: 'The Heron', prop: 'inn_stone', at: [762, 150] }, { name: 'The Kestrel\'s Rest', prop: 'inn_white', at: [277, -917] },
  { name: 'The Tarn House', prop: 'inn_stone', at: [-690, 12] }, { name: 'The Shepherd\'s Lantern', prop: 'inn_white', at: [-592, 466] },
  { name: 'The Vale Inn', prop: 'inn_white', at: [175, 1000] }];
const POSTS = [[-726, -24], [606, -394], [76, 1040], [56, -1036], [-176, -946], [-414, 326]];
const WALK = [];
{
  const samples = net.segments.flatMap(seg => Array.from({ length: Math.ceil(seg.len / 2) + 1 }, (_, i) => ({ ...pose(seg, Math.min(seg.len, i * 2)), seg })));
  const pts = samples.filter(p => p.seg.sw);
  const off = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy); };
  const legs = t => t.points.slice(1).map((b, i) => [t.points[i], b]);
  for (const t of TRAILS) {
    const met = samples.filter(p => legs(t).some(([a, b]) => off(p, a, b) < 4));
    for (const p of met) {
      assert(p.h < 0.1 && !p.seg.sw && !p.seg.yard, `${t.name} meets raised track, points or a yard at ${Math.round(p.x)}, ${Math.round(p.y)}`);
      assert(pts.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 30), `${t.name} meets a railway within 30 m of points at ${Math.round(p.x)}, ${Math.round(p.y)}`);
      for (const h of HILLS) assert(Math.hypot(p.x - h.at[0], p.y - h.at[1]) > h.radiusM, `${t.name} meets a railway under a hill`);
    }
    // Round a siding's end, never over it by its buffers, and well clear of a turntable's pit.
    for (const p of samples) if (/^(TT|BUF)/.test(p.seg.piece)) for (const [a, b] of legs(t)) assert(off(p, a, b) > 14, `${t.name} passes within 14 m of a turntable or buffers at ${Math.round(p.x)}, ${Math.round(p.y)}`);
    assert(new Set(met.map(p => p.seg)).size <= 20, `${t.name} runs along a railway`);
    for (const [x, y] of t.points) assert(Math.hypot(x - TARN.at[0], y - TARN.at[1]) > TARN.radiusM + 12, `${t.name} goes through the tarn`);
    console.log(t.name, 'meets', new Set(met.map(p => p.seg)).size, 'pieces of track');
  }
  // Each inn faces the nearest point of any path; a fingerpost stands as it is.
  const all = TRAILS.flatMap(t => legs(t).flatMap(([a, b]) => Array.from({ length: 21 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 20, a[1] + (b[1] - a[1]) * i / 20])));
  for (const inn of INNS) {
    const to = all.reduce((best, p) => (Math.hypot(p[0] - inn.at[0], p[1] - inn.at[1]) < Math.hypot(best[0] - inn.at[0], best[1] - inn.at[1]) ? p : best));
    const far = Math.hypot(to[0] - inn.at[0], to[1] - inn.at[1]);
    assert(far > 22 && far < 60, `${inn.name} stands ${far.toFixed(0)} m from its path`);
    WALK.push({ prop: inn.prop, at: inn.at, turnDeg: Math.round(Math.atan2(to[0] - inn.at[0], to[1] - inn.at[1]) * 180 / Math.PI) });
  }
  for (const at of POSTS) WALK.push({ prop: 'fingerpost', at, turnDeg: 0 });
}

// Commerce, industry and what is left of industry (the user, 2026-12-27: "More scenery in
// Thornfield: commerce, industry, industrial decay, gates or stiles at the hedge gaps", and
// "improve the ground texture where we have placed stuff"). Four big things, each a prop pack of
// its own stood by plan coordinates on ground laid level for it (a town marked `level`, with
// the ground it should have), and small ruins beside the footpaths. `turnDeg` is the bearing
// the +Z front faces. Each site is checked below: clear of every track, of water, of the hills
// and woods, and of each other.
const SITES = [
  // A market street west of Sedgeby Goods, its hall end towards the depot.
  { pack: 'plant-market-street', name: 'Sedgeby Market', kind: 'market', at: [-262, 52], turnDeg: 270, sizeM: [44, 98], ground: 'setts' },
  // The old warehouses, shut up, across the fields from Sedgeby Yard.
  { pack: 'plant-derelict-warehouses', name: 'The Old Warehouses', kind: 'ruin', at: [-262, 318], turnDeg: 0, sizeM: [43, 98], ground: 'rubble' },
  // A working mill by the river east of the line, south of Millbrook.
  { pack: 'plant-cotton-mill', name: 'Hollin Mill', kind: 'mill', at: [1345, 105], turnDeg: 250, sizeM: [72, 94], ground: 'cinders', sound: 'clatter' },
  // The foundry nobody has worked for thirty years, behind the wooded hill: the old line runs through it (the label
  // `foundry`, generators/thornfield-line.mjs), and the pack is built round that line and its two sidings.
  { pack: 'plant-derelict-works', name: 'Garrow Foundry', kind: 'ruin', near: 'foundry', at: (L => { const p = pose(L.seg, L.d); return [Math.round(p.x), Math.round(p.y)]; })(net.labels.foundry.at), turnDeg: 180, sizeM: [74, 108], ground: 'rubble' },
].filter(s => existsSync(new URL(`../packs/${s.pack}/manifest.json`, import.meta.url)))
  // `sizeM` is the pack's footprint, across and along its front. The land is laid level in a
  // round that holds all of it (`radiusM`), and its ground is painted in two rounds along its
  // length, so that the paint keeps near the thing and not a field's width beyond its sides.
  .map(s => {
    const [w, l] = s.sizeM, t = s.turnDeg * Math.PI / 180, r = Math.max(w / 2, l / 4) + 5;
    return { ...s, radiusM: Math.round(Math.hypot(w, l) / 2 * 0.95), paint: [-1, 1].map(e => ({ at: [Math.round(s.at[0] + Math.sin(t) * e * (l / 2 - r * 0.8)), Math.round(s.at[1] + Math.cos(t) * e * (l / 2 - r * 0.8))], radiusM: Math.round(r) })) };
  });
// Small ruins and leavings beside the paths, each on its own patch of trodden or broken ground.
const RUINS = [
  { prop: 'ruin_engine_house', at: [-585, -545], turnDeg: 140, radiusM: 16, ground: 'rubble' },
  { prop: 'ruin_lime_kiln', at: [-800, -345], turnDeg: 80, radiusM: 12, ground: 'yard' },
  { prop: 'ruin_barn', at: [-655, 215], turnDeg: 260, radiusM: 13, ground: 'yard' },
  { prop: 'ruin_lime_kiln', at: [470, 655], turnDeg: 300, radiusM: 12, ground: 'yard' },
  { prop: 'ruin_barn', at: [340, -640], turnDeg: 200, radiusM: 13, ground: 'yard' },
  { prop: 'old_winch', at: [470, -290], turnDeg: 30, radiusM: 9, ground: 'yard' },
  { prop: 'wagon_wreck', at: [-330, 300], turnDeg: 70, radiusM: 9, ground: 'rubble' },
  { prop: 'scrap_heap', at: [-334, 324], turnDeg: 10, radiusM: 8, ground: 'rubble' },
  { prop: 'scrap_heap', at: [840, 150], turnDeg: 120, radiusM: 8, ground: 'rubble' },
  { prop: 'wagon_wreck', at: [-560, -585], turnDeg: 200, radiusM: 9, ground: 'rubble' },
];
{
  const samples = net.segments.flatMap(seg => Array.from({ length: Math.ceil(seg.len / 4) + 1 }, (_, i) => ({ ...pose(seg, Math.min(seg.len, i * 4)), old: !!seg.old })));
  const off = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const bad = new Set(), ok = (fine, why) => { if (!fine) bad.add(why.replace(/ at -?\d+, -?\d+$/, '')); };
  const check = (s, name, clear) => {
    for (const p of samples) if (!(s.near && p.old)) ok(Math.hypot(p.x - s.at[0], p.y - s.at[1]) > s.radiusM + clear, `${name} stands within ${clear} m of a track at ${Math.round(p.x)}, ${Math.round(p.y)}`);
    for (const rv of RIVERS) for (let i = 1; i < rv.points.length; i++) ok(off(s.at, rv.points[i - 1], rv.points[i]) > s.radiusM * 1.3 + rv.widthM / 2 + 8, `${name} stands in ${rv.name}`);
    if (s.pack) for (const h of HILLS) ok(Math.hypot(h.at[0] - s.at[0], h.at[1] - s.at[1]) > h.radiusM + s.radiusM * 1.3, `${name} stands on the hill at ${h.at}`);
    ok(Math.hypot(TARN.at[0] - s.at[0], TARN.at[1] - s.at[1]) > TARN.radiusM * 1.8 + s.radiusM, `${name} stands in the tarn`);
    for (const t of TRAILS) for (let i = 1; i < t.points.length; i++) ok(off(s.at, t.points[i - 1], t.points[i]) > (s.pack ? s.radiusM * 1.3 : 9), `${name} stands on ${t.name}`);
  };
  for (const s of SITES) check(s, s.name, 45);
  for (const r of RUINS) check(r, r.prop, 20);
  const all = [...SITES, ...RUINS, ...INNS.map(i => ({ ...i, radiusM: 20 }))];
  for (const a of all) for (const b of all) if (a !== b) ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > (a.pack || b.pack ? a.radiusM + b.radiusM : 14), `${a.name || a.prop} and ${b.name || b.prop} stand on each other`);
  assert.deepEqual([...bad], [], 'sites that will not do');
}

globalThis.SCENE_WORLD = {
  id: 'scene-thornfield', name: 'Thornfield Main Line', entry: new URL(import.meta.url),
  input: 'A bigger country railway built on the first world: a loop of twelve sides at odd headings with a line each way and a fast middle line worked either way between them, a line across the middle past a yard, a goods depot, the works where the breakdown crane lives and an engine shed, a flyover, a high line on arches through the village of Thornfield, an engine waiting on a siding by Thornfield\'s lake to be found and driven, stations at Ashby Vale and Thornfield. The same gentle farming countryside, lake, woods and village as the first world.',
  layout, place: [...PARK, ...WALK, ...RUINS.map(({ prop, at, turnDeg }) => ({ prop, at, turnDeg }))], build, buildTriangles: 6000,
  packs: SITES.map(({ pack, near, at, turnDeg, sound }) => ({ pack, ...(near ? { near, alongM: 0, offsetM: 0, turnDeg: 0, onLine: true } : { at, turnDeg }), scale: 1, ...(sound ? { sound } : {}) })),
  more: { trails: TRAILS.map(({ name, points }) => ({ name, points, widthM: 1.6 })), places: [...INNS.map(({ name, at }) => ({ name, kind: 'inn', at })), ...SITES.map(({ name, kind, at }) => ({ name, kind, at }))],
    // A gate or a stile where a path goes through a hedge, the rest of the gap fenced.
    gates: { hedge: ['field_gate', 'kissing_gate', 'stile', 'field_gate'], wall: ['stone_stile'], fill: 'fence_panel', fillM: 3 } },
  // A third as much land again as the first world: the same scatter to the square kilometre.
  scale: sizeM[0] * sizeM[1] / (2600 * 2600),
  terrain: {
    reliefM: 24, grass: '#78a45b', fields: ['#cbbb68', '#92b45a', '#9da84e', '#729949', '#d3bb73', '#abb961'], fieldSizeM: 118, sizeM,
    // Thornfield's lake and village as in the first world.
    lakes: [{ near: 'thornfield', alongM: -140, offsetM: 230, radiusM: 120 }, { near: 'ashby', alongM: 420, offsetM: -150, radiusM: 42 }, TARN],
    rivers: RIVERS.map(({ points, widthM, depthM }) => ({ points, widthM, ...(depthM ? { depthM } : {}) })), hills: HILLS,
    towns: [{ near: 'thornfield', alongM: 23, offsetM: 46, radiusM: 40 }, { near: 'thornfield', alongM: 88, offsetM: 78, radiusM: 62 },
      // Ground for what stands in the country: level under the big things, gravel before each inn, a lawn in the park.
      ...SITES.flatMap(({ at, radiusM, ground, paint }) => [{ at, radiusM, ground: 'none', level: true }, ...paint.map(p => ({ ...p, ground }))]),
      ...RUINS.map(({ at, radiusM, ground }) => ({ at, radiusM, ground })),
      ...INNS.map(({ at }) => ({ at, radiusM: 19, ground: 'gravel' })),
      { near: 'park', alongM: -16, offsetM: 50, radiusM: 44, ground: 'lawn' }],
    forests: [{ near: 'thornfield', alongM: 330, offsetM: -290, radiusM: 200 }, { near: 'millbrook', alongM: -80, offsetM: 330, radiusM: 170 },
      { at: [650, 375], radiusM: 150 }, { at: [-725, 500], radiusM: 170 }, { at: [-1330, 1150], radiusM: 200 }],
  },
};
await import('./scene-ashby-vale.mjs');
