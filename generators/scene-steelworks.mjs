// The steelworks district (docs/superpowers/specs/2026-12-25-steelworks-world-design.md).
// This is the railway only: the line, its stops as the engine's plain stand-ins, the river, a
// hill and the kinds of ground. The plant, the stops' own packs, the wagons and the scenery
// come in a later change; the one prop here is a boundary post, so the pack has a model.
// Every name is invented.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { Worker, isMainThread } from 'node:worker_threads';
import { node, box, save } from './pack.mjs';
import { compile, pose, STUD_M } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';

const id = 'scene-steelworks';
const input = 'A steam-era steelworks and the district that feeds it: an ore mine and a coal mine in the hills at the end of a branch, a high line on arches that brings both across the district and in over the stock bunkers, three blast furnaces, coke ovens, a steel shop, rolling mills, a slag bank, a power station, a river along the works with a quay and wharf crossed by the main line on iron bridges, a town and a workers\' halt, an exchange yard. Supply lines at higher elevations, fly-overs, plenty of railway.';

// --- the line -------------------------------------------------------------------
// Lengths are in S16 pieces (16 studs, 4.59 m). The main line is a rectangle run clockwise:
// north side east, east side south, south side west, west side north, with the outer line
// 16 studs outside it. Everything else hangs off the outer line, on its outside:
//   north side  the mines branch, and the points for the high line
//   south side  the works: its circuit, the mills, the foot of the high line, the wharf
//   west side   the crane's road, the exchange yard, the power station
// side(total, [[at, pieces, length], ...]) lays a straight with those things at those places.
const N = 480, E = 240;
const corner = 'R144R*8', outer = 'R160R*8', cornerL = 'R144L*8';
const s = n => { assert(n >= 0, 'a straight of ' + n); return n ? `S16*${n}` : ''; };
function side(total, items = [], from = 0) {
  let at = from; const out = [];
  for (const [pos, tok, len] of items) { out.push(s(pos - at), tok); at = pos + len; }
  return [...out, s(total - at)].join(' ');
}
// A loop off a line for a stop, 62 pieces long; `hand` is the side it leaves on.
const loop = (name, hand) => (hand === 'R' ? `SW144R:${name}In S16*56 SW144L@straight:${name}Out` : `SW144L:${name}In S16*56 SW144R@straight:${name}Out`);
const stand = (name, hand) => (hand === 'R' ? `RS144L S16*24 S16:${name} S16*25 RS144R@b` : `RS144R S16*24 S16:${name} S16*25 RS144L@b`);
// Where the high line crosses the south side, counted from its east end: it leaves the north
// side's outer line at 179, climbs for 70 pieces beside it and turns south.
const P = N - 266;
// The works circuit: CL pieces between its two sets of points on the north side, G more out to
// its east end (under the high line), M on each short side. Its south side is 38 + M pieces
// from the outer line, and the high line's bunkers 9 beyond that.
const CL = 96, G = 50, M = 10, D = 47 + M;
const K1 = E + 20 + D - 17, K2 = D - 19;   // the high line's run south across the district, and its last leg north

const layout = {
  runs: [
    { pieces: [
      side(N, [[0, 'S16:start', 1], [30, loop('town', 'R'), 62], [112, 'SW144L:crossIn', 3], [190, 'SW600L:fastIn', 7], [347, 'SW600R@straight:fastOut', 7]]), corner,
      side(E, [[120, 'S16:eastBridge', 1]]), corner,
      side(N, [[100, 'S16:southBridge', 1], [P + 40, loop('halt', 'R'), 62]]), corner,
      side(E), corner,
    ].join(' ') },
    { from: 'townIn.branch', pieces: stand('town', 'R') },
    { from: 'haltIn.branch', pieces: stand('halt', 'R') },
    // The outer line, from the crossover on the north side right round.
    { from: 'crossIn.branch', pieces: [
      'SW144L@branch:crossJoin', side(N, [[172, 'SW144R@straight:minesOut', 3], [179, 'SW144L:highIn', 3], [197, 'SW600L@straight:fastJoin', 7], [340, 'SW600R:fastLeave', 7]], 118), outer,
      side(E), outer,
      side(N, [[P + 12, 'SW144L:worksIn', 3], [P + 40, loop('mills', 'L'), 62], [P + 69 + CL, 'SW144R@straight:worksOut', 3], [P + 182, 'SW144R@straight:highOut', 3], [P + 190, loop('wharf', 'L'), 62]]), outer,
      side(E, [[20, loop('crane', 'L'), 62], [95, 'SW144L:yardIn S16*67 SW144R@straight:yardOut', 73], [175, loop('power', 'L'), 62]]), outer,
      side(115, [[20, 'SW144L:minesIn', 3]]),
    ].join(' ') },
    { from: 'millsIn.branch', pieces: stand('mills', 'L') },
    { from: 'wharfIn.branch', pieces: stand('wharf', 'L') },
    { from: 'craneIn.branch', pieces: stand('craneRoad', 'L') },
    { from: 'powerIn.branch', pieces: stand('powerStage', 'L') },
    // The mines branch: north up the valley through a tunnel, east past both mines, south again.
    { from: 'minesIn.branch', pieces: `RS144R ${cornerL} S16*20 S16:valley S16*19 ${corner} S16*30 S16:oreMine S16*45 S16:coalMine S16*30 ${corner} S16*40 ${cornerL} RS144L@b` },
    // The high line: up the bank beside the outer line, over both running lines, south across
    // the district on arches, over the south side and the works circuit, level over the two
    // bunkers, down, and north again to the outer line.
    { from: 'highIn.branch', pieces: `RS144R S16*70^26 S16*2 ${corner} S16*${K1} ${corner} S16*14 S16:coalBunker S16*52 S16:oreBunkers S16*12 S16*70^0 S16*2 ${corner} S16*${K2} ${cornerL} RS144L@b` },
    // Into the works and round its circuit, anticlockwise: north side west, south side east.
    { from: 'worksIn.branch', pieces: `RS144R ${cornerL} ${corner} RS144R@b SW144L@branch:circuitJoin S16*20 S16:slagBank S16*${CL - 21} SW144R:circuitOut S16*8 ${cornerL} ${s(M)} ${cornerL} S16*58 S16:castHouse S16*${G + CL - 76} S16:steelShop S16*30 ${cornerL} ${s(M)} ${cornerL} ${s(G)}` },
    { from: 'circuitOut.branch', pieces: `RS144L ${corner} ${cornerL} RS144L@b` },
    // The exchange yard, set out as Ashby yard is: a reception road and a ladder of five sidings.
    { from: 'yardIn.branch', pieces: 'RS144R:yardStem S16*12 SW144L:yardFan S16*20 S16:exchange S16*25 RS144L@b' },
    { from: 'yardFan.branch', pieces: 'RS144R S16*12 SW144L:shunt1 S16*31 BUF' },
    { from: 'shunt1.branch', pieces: 'SW144R:shunt2 SW144R:shunt3 SW144R:shunt4 RS144R S16*19 BUF' },
    { from: 'shunt2.branch', pieces: 'S16*28 BUF' },
    { from: 'shunt3.branch', pieces: 'S16*25 BUF' },
    { from: 'shunt4.branch', pieces: 'S16*22 BUF' },
  ],
  shunt: { root: 'yardStem', service: 'steel' },
  fast: ['fastIn'], rejoin: ['fastLeave'],
  outerServices: ['ore', 'coal', 'steel'],
  high: [{ points: ['highIn'], service: 'ore', every: 1 }, { points: ['highIn'], service: 'coal', every: 1 }],
  stops: [
    { id: 'stop-country-station', name: 'Corvane Town', type: 'station', serves: ['passenger'], at: 'town', clearM: 150 },
    { name: 'Works Gate Halt', type: 'station', serves: ['passenger'], at: 'halt' },
    { name: 'Drummock Ore Mine', type: 'depot', serves: ['ore'], at: 'oreMine' },
    { name: 'Tallow Pit', type: 'depot', serves: ['coal'], at: 'coalMine' },
    { name: 'Ore Bunkers', type: 'depot', serves: ['ore'], at: 'oreBunkers', lengthM: 80 },
    { name: 'Coke Oven Bunker', type: 'depot', serves: ['coal'], at: 'coalBunker', lengthM: 80 },
    { name: 'Corvane Power Station', type: 'depot', serves: ['coal'], at: 'powerStage' },
    { name: 'Cast House', type: 'depot', serves: ['hot', 'slag'], at: 'castHouse', clearM: 120 },
    { name: 'Melting Shop', type: 'depot', serves: ['hot'], at: 'steelShop', clearM: 120 },
    { name: 'Slag Bank', type: 'depot', serves: ['slag'], at: 'slagBank', clearM: 120 },
    { name: 'Rolling Mills', type: 'depot', serves: ['steel'], at: 'mills' },
    { name: 'Corvane Wharf', type: 'depot', serves: ['steel'], at: 'wharf' },
    // No building: the place on the reception road where a steel train stands to exchange wagons.
    { name: 'Exchange Sidings', type: 'yard', serves: ['trip'], at: 'exchange', clearM: 40 },
    { name: 'Crane Road', type: 'depot', serves: ['breakdown'], at: 'craneRoad' },
  ],
  // Eight trains (and the engine adds the breakdown crane). Wagons are what there is today;
  // hoppers, torpedo ladles and steel wagons are to come.
  trains: [
    { name: 'Ore train', service: 'ore', locos: ['train-loco-garratt'], rake: Array(8).fill('train-wagon-open'), at: 'oreMine' },
    { name: 'Coal train', service: 'coal', locos: ['train-loco-garratt'], rake: Array(7).fill('train-wagon-open'), at: 'powerStage' },
    { name: 'Hot metal', service: 'hot', locos: ['train-loco-saddle'], rake: Array(3).fill('train-wagon-slag'), at: 'castHouse' },
    { name: 'Steel train', service: 'steel', locos: ['train-loco-pacific'], rake: ['train-wagon-flat-timber', 'train-wagon-flat-timber', 'train-wagon-open', 'train-wagon-van', 'train-wagon-flat-timber'], at: 'mills' },
    { name: 'Workmen\'s train', service: 'passenger', locos: ['train-loco-pacific'], rake: Array(4).fill('train-coach-teak'), at: 'town' },
    { name: 'Slag train', service: 'slag', locos: ['train-loco-saddle'], rake: Array(4).fill('train-wagon-slag'), at: 'slagBank' },
    { name: 'Ore train', service: 'ore', locos: ['train-loco-garratt'], rake: Array(8).fill('train-wagon-open'), at: 'oreBunkers' },
    { name: 'Coal train', service: 'coal', locos: ['train-loco-steampunk'], rake: Array(6).fill('train-wagon-open'), at: 'coalMine' },
  ],
};

// --- the land -------------------------------------------------------------------
const net = compile(layout);
assert.deepEqual([net.open.length, net.misses.length], [0, 0], 'the line does not close');
assert.deepEqual(fouling(net, pose), [], 'one track is laid across another');
const U = 16 * STUD_M;                                         // one S16 piece, m
const at = label => { const g = net.labels[label].at.seg; return [g.x, g.y]; };
const sizeM = [3000, 2600];

// A river as a run of straight reaches with rounded corners, a point every 30 m or so.
function course(way, radius = 110, step = 30) {
  const pts = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = v => Math.hypot(v[0], v[1]);
  const walk = (a, b) => { const n = Math.max(1, Math.round(len(sub(b, a)) / step)); for (let i = pts.length ? 1 : 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  let from = way[0];
  for (let i = 1; i < way.length - 1; i++) {
    const a = sub(way[i - 1], way[i]), b = sub(way[i + 1], way[i]), la = len(a), lb = len(b);
    const half = Math.acos((a[0] * b[0] + a[1] * b[1]) / (la * lb)) / 2, cut = radius / Math.tan(half);
    assert(cut < la / 2 + 1 && cut < lb / 2 + 1, 'a reach too short for its bends');
    const p0 = [way[i][0] + a[0] / la * cut, way[i][1] + a[1] / la * cut], p1 = [way[i][0] + b[0] / lb * cut, way[i][1] + b[1] / lb * cut];
    walk(from, p0);
    for (let j = 1, n = Math.ceil(radius * (Math.PI - 2 * half) / step); j < n; j++) {     // round the bend (a curve through the corner's own point)
      const t = j / n, u = 1 - t;
      pts.push([u * u * p0[0] + 2 * u * t * way[i][0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * way[i][1] + t * t * p1[1]]);
    }
    pts.push(p1); from = p1;
  }
  walk(from, way.at(-1));
  return pts.map(p => p.map(v => Math.round(v * 10) / 10));
}
// The river comes in from the east, crosses the east side square on, turns south through the
// loop, crosses the south side, turns west below the works (75 m beyond the high line's
// bunkers), then north and west again to run past the wharf and out to the west.
const [, yEast] = at('eastBridge'), [xSouth, ySouth] = at('southBridge');
const xTurn = xSouth - (N - 100 - (N - P - 200)) * U;         // 200 pieces west of where the high line crosses: clear of its last leg
const river = course([
  [sizeM[0] / 2 + 60, yEast], [xSouth, yEast], [xSouth, ySouth - (D + 19) * U], [xTurn, ySouth - (D + 19) * U],
  [xTurn, ySouth - 19.5 * U], [-sizeM[0] / 2 - 60, ySouth - 19.5 * U]]);
// Nothing but the two bridges comes within 75 m of it.
{
  let crossings = 0;
  for (const g of net.segments) {
    const near = river.some(p => Math.hypot(p[0] - g.x, p[1] - g.y) < 75);
    if (near) { crossings++; assert(g.piece === 'S16' && !g.h0 && !g.sw, `the river is too close to ${g.piece} at ${g.x | 0}, ${g.y | 0}`); }
  }
  assert(crossings > 20 && crossings < 400, 'the river should cross the line twice: ' + crossings);
}
const [cx, cy] = at('slagBank');
const terrain = {
  reliefM: 34, grass: '#7b8f5c', fields: ['#8f9a62', '#7f8c58', '#9c9468'], fieldSizeM: 170, sizeM,
  rivers: [{ points: river, widthM: 30, depthM: 2.4 }],
  towns: [{ near: 'town', alongM: 0, offsetM: 95, radiusM: 95 }],
  // The works' own ground: cinders and ash, from the outer line down to the river.
  countries: [{ kind: 'works', at: [Math.round(cx - 10 * U), Math.round(cy - 14 * U)], radiusM: 430, ground: ['#4a4744', '#5c564f'] }],
  hills: [{ near: 'valley', alongM: 0, offsetM: 0, radiusM: 95, heightM: 24 }],
};

// --- the one prop ---------------------------------------------------------------
node('boundary_post');
box(0, 0.4, 0, 0.16, 1.3, 0.16, '#d8d4c8');
box(0, 1.0, 0, 0.18, 0.12, 0.18, '#2c2a28');

await save(id, 'Corvane Steelworks', input, { layout, terrain, scatter: [], along: [{ prop: 'boundary_post', everyM: 60, offsetM: 6, side: 'left' }], place: [], packs: [] });
// Rebuild with independent module state, to prove the pack is made the same way every time.
if (isMainThread) {
  const files = ['model.glb', 'manifest.json'].map(f => new URL('../packs/' + id + '/' + f, import.meta.url));
  const first = files.map(f => readFileSync(f));
  const worker = new Worker(new URL(import.meta.url), { stdout: true });
  worker.stdout.resume();
  const [code] = await once(worker, 'exit');
  assert.equal(code, 0);
  files.forEach((f, i) => assert(first[i].equals(readFileSync(f)), f.href));
  console.log(`track ${net.length | 0} m, ${net.switches.length} sets of points, river ${river.length} points; both files byte-identical on rebuild`);
}
