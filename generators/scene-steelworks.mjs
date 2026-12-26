// The steelworks district (docs/superpowers/specs/2026-12-25-steelworks-world-design.md).
// The line, its stops, the river, a hill, the kinds of ground and where the plant stands. The
// plant, stops and wagons are packs of their own; the small scenery is steelworks-scenery.mjs.
// Every name is invented.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { once } from 'node:events';
import { Worker, isMainThread } from 'node:worker_threads';
import { save } from './pack.mjs';
import { buildProps, rules } from './steelworks-scenery.mjs';
import { compile, pose, locate, STUD_M } from '../src/layout.js';
import { straight, gap, solve, cut, exact } from './closing.mjs';
import { fouling } from '../tools/scene-layout.mjs';

const id = 'scene-steelworks';
const input = 'A steam-era steelworks and the district that feeds it: an ore mine and a coal mine in the hills at the end of a branch, a high line on arches that brings both across the district and in over the stock bunkers, three blast furnaces, coke ovens, a steel shop, rolling mills, a slag bank, a power station, a river along the works with a quay and wharf crossed by the main line on iron bridges, a town and a workers\' halt, an exchange yard. Supply lines at higher elevations, fly-overs, plenty of railway.';

// --- the line -------------------------------------------------------------------
// The main line is a six-sided loop run clockwise, no two sides square to each other or to the
// compass (the user: "we need those odd angles to break up the symmetry and uniformity"), with
// the outer line 16 studs outside it. Everything else hangs off the outer line, on its outside.
// Headings are in degrees, anticlockwise from the first side's:
//   fast    0      the fast points, a clear run for a driven train
//   east   -56.25  crossed by the river
//   south  -157.5  the works: its circuit, the mills, the foot of the high line, the wharf
//   west    157.5  the crane's road
//   yard    90     the exchange yard and the power station
//   north   22.5   the town, the mines branch, and the points for the high line
// Such a loop does not close by counting pieces: closing.mjs finds whole-stud lengths that do.
// Places along a side are in S16 pieces (16 studs, 4.59 m) from its start; a side's own length
// is in studs. side(studs, [[at, pieces, length], ...], from) lays one.
const U16 = 16;
const SIDES = { fast: [0, 160], east: [-56.25, 230], south: [-157.5, 480], west: [157.5, 120], yard: [90, 215], north: [22.5, 300] };
const TURNS = { fast: 5, east: 9, south: 4, west: 6, yard: 6, north: 2 };      // the corner after each side, in 11.25 degree curves
const order = Object.keys(SIDES);
const len = Object.fromEntries(order.map(k => [k, SIDES[k][1] * U16]));       // studs; the solver changes these
function side(studs, items = [], from = 0) {
  let at = from * U16; const out = [];
  for (const [pos, tok, n] of items) { out.push(straight(pos * U16 - at), tok); at = (pos + n) * U16; }
  return [...out, straight(studs - at)].join(' ');
}
// A sway: the double line eases aside on sweeping curves (R1600, with R1616 for the track on
// the outside of each bend), runs `a` pieces askew, eases back to its heading for `b` pieces
// beside its old line, and returns the same way. `k` curves of 2.8125 degrees to a bend.
// [for the main line, for the outer line (on the main line's left), pieces of the side it takes up]
function sway(hand, k, a, b) {
  const bend = h => (h === 'R' ? [`R1600R*${k}`, `R1616R*${k}`] : [`R1616L*${k}`, `R1600L*${k}`]), o = hand === 'R' ? 'L' : 'R';
  const seq = [bend(hand), a, bend(o), b, bend(o), a, bend(hand)];
  return [0, 1].map(i => seq.map(s => (Array.isArray(s) ? s[i] : `S16*${s}`)).join(' ')).concat(2 * a + b + Math.round(4 * k * 78.54 / 16));
}
const SWAY = { fast: [28, sway('L', 2, 20, 15)], east1: [8, sway('R', 2, 18, 14)], east2: [138, sway('L', 2, 10, 8)], south: [6, sway('L', 2, 14, 8)],
  // And one each on the yard and north sides, inwards, where both lines are free of points (the west side has none: it is all loops and junctions).
  yard: [2, sway('R', 2, 1, 1)], north: [122, sway('R', 2, 3, 4)] };
const swayOn = (name, i) => [SWAY[name][0], SWAY[name][1][i], SWAY[name][1][2]];
const main = k => `R144R*${TURNS[k]}`, outer = k => `R160R*${TURNS[k]}`;
const corner = 'R144R*8', cornerL = 'R144L*8';
// A loop off a line for a stop, 62 pieces long; `hand` is the side it leaves on.
const loop = (name, hand) => (hand === 'R' ? `SW144R:${name}In S16*56 SW144L@straight:${name}Out` : `SW144L:${name}In S16*56 SW144R@straight:${name}Out`);
const stand = (name, hand) => (hand === 'R' ? `RS144L S16*24 S16:${name} S16*25 RS144R@b` : `RS144R S16*24 S16:${name} S16*25 RS144L@b`);

// 1. The six sides: the east and yard sides take up the slack, the west and north a few studs.
{
  const fix = solve(gap(runs(0, false).slice(0, 1), 'start', ['fastIn.branch', 'fastOut.branch', 'townIn.branch', 'townOut.branch', 'crossIn.branch']), [{ deg: SIDES.east[0], lo: -3000, hi: 3000 }, { deg: SIDES.yard[0], lo: -3000, hi: 3000 }, { deg: SIDES.west[0], lo: -24, hi: 24 }, { deg: SIDES.north[0], lo: -24, hi: 24 }]);
  ['east', 'yard', 'west', 'north'].forEach((k, i) => { len[k] += fix.d[i]; });
}

// The works circuit, run anticlockwise, is a wedge and not a rectangle (the user: "remember to
// break up the straight lines and parallelism"): its near side (the slag bank) runs 11.25
// degrees off the south side, closing on the outer line as it goes, its far side (cast house,
// melting shop) parallel to the south side and the bunkers, a long slanting way between them at
// one end and a hairpin at the other. CL pieces between its two sets of points; four straights
// are the solver's. `D`, set once the circuit is closed: the bunkers are D + 2.6 pieces from the
// outer line, 10.6 beyond the circuit's far side (the furnaces stand between).
const CL = 77, A = SIDES.south[0];
const circuit = { rise: 11 * U16 + 13.09, gather: 46 * U16, slant: 26 * U16, far: 36 * U16, hairpin: 32 };
const worksRun = () => ({ from: 'worksIn.branch', pieces: `RO144L R144L*6 ${cut(circuit.rise)} R144R*7 RO144R SW144L@branch:circuitJoin S16*20 S16:slagRoad S16*${CL - 21} SW144R:circuitOut S16*8 R144L*9 ${straight(circuit.slant)} ${cornerL} S16*40 S16:castHouse S16*50 SW144L@straight:slagBack S16*31 S16:steelShop ${straight(circuit.far)} R144L*4 ${straight(circuit.hairpin)} R144L*11 ${straight(circuit.gather).split(' ').reverse().join(' ')}` });
// The way out of it, down to the outer line in two easy bends.
// (Every branch here that goes on turning the way its points sent it leaves, and joins, by a
// running-on curve RO144 and plain curves: no siding curve back to parallel first (the user,
// 2026-12-26). The points stand further along their line for it, so what the branch leads to
// stands where it did; such a run ends at no whole number of studs and is closed by two
// straights cut to measure, `exact`.)
const leave = { b: 22, c: 41, d: 39 };   // (`c` and `d` are cut to measure below)
const leaveRun = () => ({ from: 'circuitOut.branch', pieces: `RO144R ${cut(leave.b)} R144R*2 ${cut(leave.c)} R144L*3 ${cut(leave.d)} RO144L` });
let D = 57;
// The high line: up the bank beside the north side's outer line, a turn of 78.75 degrees over
// both running lines, then straight across the district (parallel to the east side) on
// arches, over the south side and the works circuit, a turn to run level over the two bunkers
// beside the works, down, and back to the outer line. Four straights are the solver's.
const high = { diag: 4600, level: 16, skew: 0, back: 0 };
const highRun = () => ({ from: 'highIn.branch', pieces: `RS144R S16*70^26 S16*2 R144R*7 S16:highDiag ${cut(high.diag)} R144R*9 S16*14 S16:coalBunker S16*52 S16:oreBunkers S16*12 ${cut(high.level)} S16*70^0 S16*2 R144R*4 ${cut(high.skew)} R144R*4 ${cut(high.back)} R144L*6 RO144L` });
// The mines branch: off the north side, north up a valley through a tunnel, past both mines on
// a line parallel to the north side, and back down at a slant.
// The valley is long (about 200 m beyond the label) so that its hill stands clear of the level
// ground kept round Corvane Town's station and the ore mine: a hill inside a stop's clearing is
// flattened away, and the tunnel was once left standing in a meadow.
const S225 = Math.sin(Math.PI / 8), C225 = Math.cos(Math.PI / 8), LEAD144 = 48 - Math.sqrt(144 ** 2 - 136 ** 2);
const COAL = { on: 96 + 104 - (LEAD144 + 144 * S225 + 104 * (1 - S225)), out: 16 + 104 - (144 * (1 - C225) + 104 * C225) };
const mines = { bend: 17 + 28.8, valley: 680, past: 362, down: 797 };   // (`past` and `down` are cut to measure below)
const minesRun = () => ({ from: 'minesIn.branch', pieces: `RO144L R144L ${cut(mines.bend)} R144L*3 S16*20 S16:valley ${cut(mines.valley)} R144R*6 ${cut(32 + COAL.on)} SW144L:minesFork ${cut(26 * U16 - COAL.on)} S16:oreMine ${cut(36 * U16 - COAL.on)} SW144R@straight:minesJoin ${cut(mines.past)} R144R*9 ${cut(mines.down)} R144L*7 RO144L` });

// The pits have a road each (the user: "switchable bypass lanes for coal and ore terminals to
// not have ops on one block the other"): the coal road leaves at `minesFork`, swings 78 m out to
// the north on R104 curves (a low-speed place: memory/tight-radii-in-yards.md), passes the ore
// mine, stands at the coal pit and comes back at `minesJoin`. It closes by counting: each pair
// of quarter turns is 13 straights on and, with three straights between them, 256 studs out, each siding curve 3 on.
// (It leaves and comes back by running-on curves, RO144, as the other branches do: the user,
// 2026-12-26. Its points then stand `COAL.on` studs nearer the pit along the line, and the
// straights between its quarter turns are `COAL.out` longer, so the pit's road stands where it did.)
const coalRoad = () => ({ from: 'minesFork.branch', pieces: `RO144L R104L*6 ${cut(48 + COAL.out)} R104R*8 S16*16 S16:coalMine S16*14 R104R*8 ${cut(48 + COAL.out)} R104L*6 RO144L` });

// The slag line (the user: "find somewhere further away to tip the slag ... even if a little
// bit of a rise is needed"): off the west side beyond the crane's road, out across the open
// country away from the works, up a bank to a tip 7.46 m above the fields, round, down again
// and back to the yard side. Four straights are the solver's.
// Then it does not go home round the main line (the user: "a return track from the slag heap
// back to the iron works, save having to go all the way around"): down off the tip, south over
// the river on a bridge of its own, east along the far bank (swaying, and stepping south where
// the river does), north over the river again, under the high line between its two bunkers
// and into the cast house road. Two straights are solved, two searched.
const slag = { out: 22 * U16 + 16 * Math.SQRT2, south: 70 * U16, e1: 10, west: 200 * U16, e2: 20, jog: 50 * U16, east: 731, north: 484 };   // (`east` and `north` are cut to measure below)
const slagRun = () => ({ from: 'slagIn.branch', bank: true, pieces: `RO144L R144L*2 ${cut(slag.out)} S16*16^5.94 R1600L*4^13.23 S16*12^17.69 R1600R*4^24.98 S16*3^26 S16*12 S16:slagBank S16*12 S16*3^24.98 R1600L*4^17.69 S16*12^13.23 R1600R*4^5.94 S16*16^0 S16*6 R144L*8 ${cut(slag.south)} S16:slagSouth S16*26 R144L*3 ${cut(slag.e1)} R144L*5 S16*20 R1600R*2 S16*30 R1600L*2 S16*40 R1600L*2 S16*30 R1600R*2 ${cut(slag.west)} R144R*4 ${cut(slag.e2)} R144R*4 ${cut(slag.jog)} R144L*8 S16*20 R1600R*2 S16*18 R1600L*2 S16*12 R1600L*2 S16*18 R1600R*2 ${cut(slag.east)} R144L*8 S16*14 S16:slagNorth ${cut(slag.north)} R144R*6 RO144R` });

// `P`: where the high line crosses the south side, in pieces from that side's start. The works
// are set out from it. `works` false leaves the south side bare (to find P).
function runs(P, works = true) {
  const south = works ? [[P + 24, 'SW144L:worksIn', 3], [P + 40, loop('mills', 'L'), 62], [P + 142, 'SW144R@straight:worksOut', 3], [P + 184, 'SW144R@straight:highOut', 3], [P + 198, loop('wharf', 'L'), 62]] : [];
  return [
    { pieces: [
      side(len.fast, [[0, 'S16:start', 1], [10, 'SW600L:fastIn', 7], swayOn('fast', 0), [137, 'SW600R@straight:fastOut', 7]]), main('fast'),
      side(len.east, [swayOn('east1', 0), [115, 'S16:eastBridge', 1], swayOn('east2', 0)]), main('east'),
      side(len.south, [swayOn('south', 0), [100, 'S16:southBridge', 1], ...(works ? [[P + 40, loop('halt', 'R'), 62]] : [])]), main('south'),
      side(len.west), main('west'),
      side(len.yard, [swayOn('yard', 0)]), main('yard'),
      side(len.north, [[30, loop('town', 'R'), 62], [112, 'SW144L:crossIn', 3], swayOn('north', 0)]), main('north'),
    ].join(' ') },
    { from: 'townIn.branch', pieces: stand('town', 'R') },
    ...(works ? [{ from: 'haltIn.branch', pieces: stand('halt', 'R') }] : []),
    // The outer line, from the crossover on the north side right round.
    { from: 'crossIn.branch', pieces: [
      'SW144L@branch:crossJoin', side(len.north, [swayOn('north', 1), [172, 'SW144R@straight:minesOut', 3], [179, 'SW144L:highIn', 3]], 118), outer('north'),
      side(len.fast, [[17, 'SW600L@straight:fastJoin', 7], swayOn('fast', 1), [130, 'SW600R:fastLeave', 7]]), outer('fast'),
      side(len.east, [swayOn('east1', 1), swayOn('east2', 1)]), outer('east'),
      side(len.south, [swayOn('south', 1), ...south]), outer('south'),
      side(len.west, [[20, loop('crane', 'L'), 62], [86 + 79 / 16, 'SW144L:slagIn', 3]]), outer('west'),
      side(len.yard, [swayOn('yard', 1), [45, 'SW144L:yardIn S16*67 SW144R@straight:yardOut', 73], [135, loop('power', 'L'), 62]]), outer('yard'),
      // (The mines' points stand 71.38 studs further on than a siding curve would have them, so the
      // branch lies where it did; the odd lengths are cut in the middle of each straight.)
      `${cut(20 * U16 + 71.38)} SW144L:minesIn ${cut(92 * U16 - 71.38)}`,
    ].join(' ') },
  ];
}

// 2. Where the high line comes down on the south side.
let P;
{
  const net = compile({ runs: [...runs(0, false), highRun()], stops: [] }, { scale: 1, centre: false });
  const S = net.labels.southBridge.at.seg, H = net.labels.highDiag.at.seg;
  const u = [Math.cos(S.th), Math.sin(S.th)], n = [-u[1], u[0]], v = [Math.cos(H.th), Math.sin(H.th)];
  const o = [S.x + n[0] * 16 - H.x, S.y + n[1] * 16 - H.y], det = v[0] * u[1] - v[1] * u[0];      // H + s v = S + 16 n + t u
  const s = (o[0] * u[1] - o[1] * u[0]) / det, t = (o[0] * v[1] - o[1] * v[0]) / det;
  P = Math.round(100 + t / U16);
  // 3. Close the works circuit and its way out; then the bunkers' line is known.
  const fix = solve(gap([...runs(P), worksRun()], 'circuitJoin.straight', ['circuitOut.branch', 'slagBack.branch']), [{ deg: A - 11.25, lo: -400, hi: 800 }, { deg: A + 90, lo: -200, hi: 800 }, { deg: A + 180, lo: -48, hi: 48 }, { deg: A - 135, lo: -32, hi: 32 }]);
  circuit.gather += fix.d[0]; circuit.slant += fix.d[1]; circuit.far += fix.d[2]; circuit.hairpin += fix.d[3];
  exact(leave, [['c', A - 56.25], ['d', A - 22.5]], () => [...runs(P), worksRun(), leaveRun()], 'worksOut.branch');
  const C = compile({ runs: [...runs(P), worksRun()], stops: [] }, { scale: 1, centre: false }).labels.castHouse.at.seg;
  D = Math.round(((C.x - S.x) * n[0] + (C.y - S.y) * n[1]) / U16 + 8.5);
  high.diag = Math.round(s) + (D - 9) * U16; high.back = (D - 19) * U16;
}
// 4. Close the high line, the mines branch and (below, once the circuit's points for it are laid) the slag line.
{
  // (What the whole-stud solver once chose for the slant and the skew, kept; the level stretch and the way back are cut to measure.)
  high.diag -= 2; high.skew = 16; high.level += 295; high.back += 27;
  exact(high, [['level', -157.5], ['back', 112.5]], () => [...runs(P), highRun()], 'highOut.branch');
  const W = SIDES.west[0];
  exact(mines, [['past', 22.5], ['down', -78.75]], () => [...runs(P), minesRun()], 'minesOut.branch', ['minesFork.branch', 'minesJoin.branch']);
}

{
  const all = [...runs(P), worksRun()];
  if (process.env.STEEL_DRAFT) console.warn('slag gap', gap([...all, slagRun()], 'slagBack.branch', ['circuitOut.branch']));
  exact(slag, [['east', A + 180], ['north', A - 90]], () => [...all, slagRun()], 'slagBack.branch', ['circuitOut.branch']);
}
if (process.env.STEEL_DRAFT) console.warn(JSON.stringify({ P, D, circuit, leave, high, mines, slag }));
const layout = {
  runs: [
    ...runs(P),
    { from: 'millsIn.branch', pieces: stand('mills', 'L') },
    { from: 'wharfIn.branch', pieces: stand('wharf', 'L') },
    { from: 'craneIn.branch', pieces: stand('craneRoad', 'L') },
    { from: 'powerIn.branch', pieces: stand('powerStage', 'L') },
    minesRun(),
    coalRoad(),
    highRun(),
    worksRun(),
    leaveRun(),
    slagRun(),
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
  // Slag: out of the circuit after the call at the cast house (every other call), and up the
  // slag line every time; it comes home by the slag line's own way back.
  high: [{ points: ['highIn'], service: 'ore', every: 1 }, { points: ['highIn'], service: 'coal', every: 1 },
    { points: ['slagIn'], service: 'slag', every: 1 }, { points: ['circuitOut'], service: 'slag', every: 2 }],
  stops: [
    { id: 'stop-country-station', name: 'Corvane Town', type: 'station', serves: ['passenger'], at: 'town', clearM: 150 },
    { id: 'stop-works-halt', name: 'Works Gate Halt', type: 'station', serves: ['passenger'], at: 'halt' },
    { id: 'stop-ore-mine', name: 'Drummock Ore Mine', type: 'depot', serves: ['ore'], at: 'oreMine' },
    { id: 'stop-coal-pit', name: 'Tallow Pit', type: 'depot', serves: ['coal'], at: 'coalMine' },
    { id: 'stop-ore-bunkers', name: 'Ore Bunkers', type: 'depot', serves: ['ore'], at: 'oreBunkers', lengthM: 80, clearM: 170 },
    { id: 'stop-coke-bunker', name: 'Coke Oven Bunker', type: 'depot', serves: ['coal'], at: 'coalBunker', lengthM: 80, clearM: 170 },
    { id: 'stop-power-stage', name: 'Corvane Power Station', type: 'depot', serves: ['coal'], at: 'powerStage', clearM: 190 },
    { id: 'stop-cast-house', name: 'Cast House', type: 'depot', serves: ['hot', 'slag'], at: 'castHouse', clearM: 200 },
    { id: 'stop-melting-shop', name: 'Melting Shop', type: 'depot', serves: ['hot'], at: 'steelShop', clearM: 200 },
    { id: 'stop-slag-tip', name: 'Slag Tip', type: 'depot', serves: ['slag'], at: 'slagBank', lengthM: 80, clearM: 120, tips: 'left' },
    { id: 'stop-rolling-mills', name: 'Rolling Mills', type: 'depot', serves: ['steel'], at: 'mills', clearM: 150 },
    { id: 'stop-wharf', name: 'Corvane Wharf', type: 'depot', serves: ['steel'], at: 'wharf' },
    // No building: the place on the reception road where a steel train stands to exchange wagons.
    { name: 'Exchange Sidings', type: 'yard', serves: ['trip'], at: 'exchange', clearM: 40 },
    { name: 'Crane Road', type: 'depot', serves: ['breakdown'], at: 'craneRoad' },
  ],
  // Eight trains (and the engine adds the breakdown crane). Wagons are what there is today;
  // hoppers, torpedo ladles and steel wagons are to come.
  trains: [
    { name: 'Ore train', service: 'ore', locos: ['train-loco-garratt'], rake: Array(8).fill('train-wagon-ore-hopper'), at: 'oreMine' },
    { name: 'Coal train', service: 'coal', locos: ['train-loco-garratt'], rake: Array(7).fill('train-wagon-coal-hopper'), at: 'powerStage' },
    { name: 'Hot metal', service: 'hot', locos: ['train-loco-works-tank'], rake: Array(3).fill('train-wagon-torpedo'), at: 'castHouse' },
    { name: 'Steel train', service: 'steel', locos: ['train-loco-pacific'], rake: ['train-wagon-coil', 'train-wagon-coil', 'train-wagon-bolster', 'train-wagon-bolster', 'train-wagon-van'], at: 'mills' },
    { name: 'Workmen\'s train', service: 'passenger', locos: ['train-loco-pacific'], rake: Array(4).fill('train-coach-teak'), at: 'town' },
    { name: 'Slag train', service: 'slag', locos: ['train-loco-saddle'], rake: Array(4).fill('train-wagon-slag'), at: 'slagBank' },
    { name: 'Ore train', service: 'ore', locos: ['train-loco-garratt'], rake: Array(8).fill('train-wagon-ore-hopper'), at: 'oreBunkers' },
    { name: 'Coal train', service: 'coal', locos: ['train-loco-steampunk'], rake: Array(6).fill('train-wagon-coal-hopper'), at: 'coalMine' },
  ],
};

// --- the land -------------------------------------------------------------------
const net = compile(layout);
assert.deepEqual([net.open.length, net.misses.length], [0, 0], 'the line does not close');
assert.deepEqual(fouling(net, pose), [], 'one track is laid across another');
const U = 16 * STUD_M;                                         // one S16 piece, m
const seg = label => net.labels[label].at.seg;
const at = label => [seg(label).x, seg(label).y];

// A river as a run of straight reaches with rounded corners, a point every 30 m or so.
function course(way, radius = 110, step = 30) {
  const pts = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], norm = v => Math.hypot(v[0], v[1]);
  const walk = (a, b) => { const n = Math.max(1, Math.round(norm(sub(b, a)) / step)); for (let i = pts.length ? 1 : 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  let from = way[0];
  for (let i = 1; i < way.length - 1; i++) {
    const a = sub(way[i - 1], way[i]), b = sub(way[i + 1], way[i]), la = norm(a), lb = norm(b);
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
// The river comes in from the east, crosses the east side square on, turns through the loop to
// cross the south side square on, turns to run below the works (75 m and more beyond the high
// line's bunkers), then up towards the wharf and away to the west beside the south side.
const unit = th => [Math.cos(th), Math.sin(th)], add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
const E = at('eastBridge'), eOut = unit(seg('eastBridge').th + Math.PI / 2);
const S = at('southBridge'), sOut = unit(seg('southBridge').th + Math.PI / 2), sOn = unit(seg('southBridge').th);
const meet = (() => { const o = [S[0] - E[0], S[1] - E[1]], det = eOut[0] * sOut[1] - eOut[1] * sOut[0]; return add(E, eOut, (o[0] * sOut[1] - o[1] * sOut[0]) / det); })();
const turn = (P + 200 - 100) * U;                              // 200 pieces on from where the high line crosses: clear of its last leg
// It wanders: each point is moved aside by two slow waves, by up to 55 m out in the country,
// 20 m beside the works, and not at all at the four bridges (it crosses square on) or along the
// quay (the wall is straight).
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function wander(pts) {
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), W = at('wharf'), K = at('castHouse');
  let s = 0;
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(a, b) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    if (i) s += dist(p, pts[i - 1]);
    const amp = (20 + 35 * smooth(dist(p, K), 450, 900)) * smooth(Math.min(...[E, S, at('slagSouth'), at('slagNorth')].map(q => dist(p, q))), 110, 330) * smooth(dist(p, W), 330, 520);
    const off = amp * (0.7 * Math.sin(s / 95) + 0.3 * Math.sin(s / 41 + 1.3));
    return [Math.round((p[0] + n[0] * off) * 10) / 10, Math.round((p[1] + n[1] * off) * 10) / 10];
  });
}
const river = wander(course([add(E, eOut, 1100), meet, add(S, sOut, (D + 30) * U), add(add(S, sOut, (D + 30) * U), sOn, turn), add(add(S, sOut, 20.5 * U), sOn, turn), add(add(S, sOut, 20.5 * U), sOn, turn + 2700)]));
const far = (i, lim) => Math.max(...net.segments.map(g => Math.abs(i ? g.y : g.x)), ...river.slice(20, -30).map(p => Math.abs(p[i]))) + lim;
const sizeM = [0, 1].map(i => Math.ceil(far(i, 260) / 50) * 100);
const inside = p => Math.abs(p[0]) < sizeM[0] / 2 + 60 && Math.abs(p[1]) < sizeM[1] / 2 + 60;
const course2 = river.filter(inside);
// Nothing but the two bridges comes within 75 m of it.
{
  let crossings = 0;
  for (const g of net.segments) {
    const near = course2.some(p => Math.hypot(p[0] - g.x, p[1] - g.y) < 75);
    if (near) { crossings++; assert(/^(S16|SX\d+)$/.test(g.piece) && !g.h0 && !g.sw, `the river is too close to ${g.piece} at ${g.x | 0}, ${g.y | 0}`); }
  }
  assert(crossings > 20 && crossings < 400, 'the river should cross the line twice: ' + crossings);
}
const [cx, cy] = at('slagRoad');
const terrain = {
  reliefM: 34, grass: '#7b8f5c', fields: ['#8f9a62', '#7f8c58', '#9c9468'], fieldSizeM: 170, sizeM,
  rivers: [{ points: course2, widthM: 30, depthM: 2.4 }],
  towns: [{ near: 'town', alongM: 0, offsetM: 95, radiusM: 95 }],
  // The works' own ground: cinders and ash, from the outer line down to the river.
  // (four patches run together along the circuit and the bunkers, and one at the power station)
  countries: [[-34, 12, 300], [6, 16, 330], [44, 14, 300], [78, 20, 240]].map(([on, out, radiusM]) => ({ kind: 'works', at: add(add([cx, cy], sOn, on * U), sOut, out * U).map(Math.round), radiusM, ground: ['#4a4744', '#5c564f'], fence: 'works_wall' }))
    .concat([{ kind: 'slag', at: add(at('slagBank'), unit(seg('slagBank').th + Math.PI / 2), 20).map(Math.round), radiusM: 110, ground: ['#4d4640', '#5e554b'] }])
    .concat([{ kind: 'works', at: add(at('powerStage'), unit(seg('powerStage').th + Math.PI / 2), 90).map(Math.round), radiusM: 170, ground: ['#4a4744', '#5c564f'], fence: 'works_wall' }])
    // The wharf's own yard, from its road down to the quay wall: cinders, not meadow.
    .concat([{ kind: 'works', at: add(add(at('wharf'), unit(seg('wharf').th + Math.PI / 2), 24), unit(seg('wharf').th), 48).map(Math.round), radiusM: 74, ground: ['#4a4744', '#5c564f'] }]),
  // The tunnel's hill: a ridge of three humps across the valley, the highest on the line.
  hills: [{ near: 'valley', alongM: 118, offsetM: -12, radiusM: 112, heightM: 34 }, { near: 'valley', alongM: 150, offsetM: 95, radiusM: 90, heightM: 24 }, { near: 'valley', alongM: 96, offsetM: -120, radiusM: 84, heightM: 21 }],
};

// --- the plant ------------------------------------------------------------------
// Each is a pack of its own (generators/plant-*.mjs), stood from a label: `along` metres on,
// `off` to the side (positive to the right of the way the track runs), its +Z along the track
// or `turn` degrees off it (what no track serves stands askew: the place is checked turned
// both ways, so the engine's sense of the turn does not matter).
// `size` is the most it may be, across and along (the brief it was made to); once the pack is
// there its own size is used. Nothing may stand within 12 m of a track on the ground, or 4 m
// of a raised one.
// The furnaces stand midway between the cast house road and the bunkers' line above it.
const between = (() => { const c = seg('castHouse'), b = seg('oreBunkers'); return Math.abs((b.x - c.x) * -Math.sin(c.th) + (b.y - c.y) * Math.cos(c.th)); })();
assert(between > 46 && between < 53, 'the bunkers are ' + between.toFixed(1) + ' m from the cast house road');
const PLANT = [
  { pack: 'plant-blast-furnaces', near: 'castHouse', along: 60, off: Math.round(between * 5) / 10, size: [22, 170], sound: 'roar' },
  { pack: 'plant-coke-ovens', near: 'coalBunker', along: 0, off: -45, size: [50, 160] },
  { pack: 'plant-melting-shop', near: 'steelShop', along: -50, off: -53, size: [80, 180], sound: 'roar' },
  { pack: 'plant-rolling-mills', near: 'mills', along: 0, off: -42, size: [60, 220], sound: 'clatter' },
  { pack: 'plant-power-station', near: 'powerStage', along: 0, off: -98, turn: 13, size: [130, 200], sound: 'hum' },
  { pack: 'plant-substation', near: 'powerStage', along: 165, off: -52, turn: -21, size: [40, 60] },
  { pack: 'plant-gas-holder', near: 'castHouse', along: -70, off: -62, size: [44, 44] },
  // Third-party models (assets/CREDITS.md), which lie with their length across the track
  // (`sideways`: the prop contract's other sort).
  { pack: 'prop-quay-crane', near: 'wharf', along: 40, off: -62, size: [24, 8], sideways: true, quay: true },   // quay: it stands at the water's edge
  { pack: 'prop-gantry-crane', near: 'wharf', along: -60, off: -36, size: [26, 16], sideways: true },
  { pack: 'prop-coal-barge', near: 'wharf', along: 128, off: -80, turn: 90, size: [39, 7], sideways: true, quay: true },
  { pack: 'prop-sailing-barge', near: 'wharf', along: -45, off: -93, turn: 78, size: [25, 6], sideways: true, quay: true },
  // A second power line, out of the substation and away over the hills to the west.
  ...[0, 1, 2, 3, 4].map(i => ({ pack: 'prop-pylon', near: 'powerStage', along: 215 + 60 * i, off: -95 - 125 * i, turn: 26, size: [18, 9], sideways: true })),
];
// STEEL_DRAFT=1 writes the pack with plant out of place (to draw it while setting the works out).
const check = (ok, why) => { if (process.env.STEEL_DRAFT) { if (!ok) console.warn(why); } else assert(ok, why); };
const packs = PLANT.map(({ pack, near, along, off, size, turn = 0, sideways, quay, sound }) => {
  let [across, length] = size;
  if (existsSync(new URL(`../packs/${pack}/manifest.json`, import.meta.url))) {
    const { prop } = JSON.parse(readFileSync(new URL(`../packs/${pack}/manifest.json`, import.meta.url), 'utf8'));
    const [w, l] = sideways ? [prop.lengthM, prop.widthM] : [prop.widthM, prop.lengthM];
    assert(w <= across + 0.01 && l <= length + 0.01, `${pack} is ${w} by ${l} m: bigger than its place`);
    [across, length] = [w, l];
  }
  // Its four corners and sides, sampled, against every piece of track.
  const loc = locate(net, near, along), p = pose(loc.seg, loc.d, {}), th = p.th + (loc.dir < 0 ? Math.PI : 0);
  const mid = add([p.x, p.y], unit(th - Math.PI / 2), off);
  for (const way of turn ? [1, -1] : [1]) for (let i = -4; i <= 4; i++) for (let j = -10; j <= 10; j++) {
    if (Math.abs(i) < 4 && Math.abs(j) < 10) continue;                    // the rim is enough
    const on = unit(th + way * turn * Math.PI / 180), right = unit(th + way * turn * Math.PI / 180 - Math.PI / 2);
    const q = add(add(mid, right, across / 2 * i / 4), on, length / 2 * j / 10);
    for (const g of net.segments) {
      if (Math.hypot(g.x - q[0], g.y - q[1]) > g.len + 14) continue;
      for (let d = 0; d <= g.len; d += 1.5) { const t = pose(g, d, {}); check(Math.hypot(t.x - q[0], t.y - q[1]) >= (t.h > 1 ? 4 : 12), `${pack} stands within ${t.h > 1 ? 4 : 12} m of ${g.piece} at ${t.x | 0}, ${t.y | 0}`); }
    }
    check(quay || !course2.some(r => Math.hypot(r[0] - q[0], r[1] - q[1]) < 34), `${pack} stands in the river`);
  }
  return { pack, near, alongM: along, offsetM: off, turnDeg: turn, ...(sound ? { sound } : {}) };
});

// --- the small scenery ----------------------------------------------------------
// The town, the quay, the works' clutter and the country: steelworks-scenery.mjs.
buildProps(net);
// The second power line's conductors: on the third-party pylon's three arms (measured from its
// model: insulators 7.6 m out, at about 20.5, 25 and 29.5 m).
const scenery = rules(net);
scenery.wires.push({ towers: packs.filter(p => p.pack === 'prop-pylon').map(({ near, alongM, offsetM, turnDeg }) => ({ near, alongM, offsetM, turnDeg })), fixings: [20.5, 25, 29.5].flatMap(y => [[-7.6, y], [7.6, y]]), sagAt100M: 2.6 });
await save(id, 'Corvane Steelworks', input, { layout, terrain, ...scenery, packs });
// Coal fires in the town: six chimneys smoke (the most a scene's own props may: generators/INSTRUCTIONS.md),
// counting every copy: the pub, the institute, the two terraces of seven and the two farms.
{
  const file = new URL('../packs/' + id + '/manifest.json', import.meta.url), manifest = JSON.parse(readFileSync(file, 'utf8'));
  const fires = { corner_pub: [5.55, 12.95, 0], institute: [-10.05, 14.95, 0], terrace_7: [-12.9, 10.4, 1.65], farmstead: [-10, 10.85, 0] };
  for (const prop of manifest.scene.props) if (fires[prop.node]) prop.smoke = [{ at: fires[prop.node], perSecond: 0.45, sizeM: 0.8, shade: 0.5 }];
  assert.equal(manifest.scene.props.filter(p => p.smoke).length, 4);
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
}
// Rebuild with independent module state, to prove the pack is made the same way every time.
if (isMainThread) {
  const files = ['model.glb', 'manifest.json'].map(f => new URL('../packs/' + id + '/' + f, import.meta.url));
  const first = files.map(f => readFileSync(f));
  const worker = new Worker(new URL(import.meta.url), { stdout: true });
  worker.stdout.resume();
  const [code] = await once(worker, 'exit');
  assert.equal(code, 0);
  files.forEach((f, i) => assert(first[i].equals(readFileSync(f)), f.href));
  console.log(`track ${net.length | 0} m, ${net.switches.length} sets of points, river ${course2.length} points, land ${sizeM.join(" by ")} m, high line crosses the south side at ${P}; both files byte-identical on rebuild`);
}
