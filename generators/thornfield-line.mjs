// The line of the third world ("Thornfield Main Line", the user's design of 2026-12-26): a loop
// of twelve sides at odd headings with three lines abreast: a down line (innermost, laid and
// worked clockwise), an up line (outermost, laid and worked the other way round) and between
// them a middle line worked either way, which a train under the player's hand takes flat out and
// leaves at the next turn off once it is given back to the auto-driver. Pure: no files written.
// Every name is invented (Ashby Vale, Thornfield and Millbrook are the first world's own).
import { straight, gap, solve, cut, exact } from './closing.mjs';
import { compile } from '../src/layout.js';
const compileStuds = runs => compile({ runs, stops: [] }, { scale: 1, centre: false });

const U16 = 16;
// The sides in order, clockwise: [name, length in S16 pieces (the solver changes four by a few
// studs), the corner after it in 11.25 degree curves]. The corners add up to 32: once round.
const SIDES = [['ashby', 190, 3], ['mill', 110, 2], ['east', 130, 4], ['river', 126, 2], ['south', 140, 3], ['bend', 90, 1],
  ['thorn', 190, 4], ['west', 110, 3], ['yard', 150, 2], ['shed', 100, 3], ['north', 130, 2], ['fast', 120, 3]];
export const NAMES = SIDES.map(s => s[0]);
const TURN = Object.fromEntries(SIDES.map(s => [s[0], s[2]]));
export const HEADING = {};
{ let h = 0; for (const [name, , turn] of SIDES) { HEADING[name] = h; h -= turn * 11.25; } }
const len = Object.fromEntries(SIDES.map(s => [s[0], s[1] * U16]));       // studs

// A side as its straights and what stands on it: items are [place, pieces, length], places and
// lengths in S16 pieces from the side's start, going clockwise. The up line is laid the other
// way, so its sides are written the same way and then turned end for end (`back`).
function parts(studs, items) {
  let at = 0; const out = [];
  for (const [pos, tok, n] of [...items].sort((a, b) => a[0] - b[0])) {
    if (pos * U16 < at) throw new Error(`"${tok}" at ${pos} overlaps what is before it`);
    out.push({ plain: straight(pos * U16 - at) }, tok); at = (pos + n) * U16;
  }
  if (studs < at) throw new Error(`a side of ${studs} studs is too short for what is on it (${at})`);
  return [...out, { plain: straight(studs - at) }].filter(p => p.plain !== '');
}
const side = (studs, items) => parts(studs, items).map(p => p.plain ?? p).join(' ');
// (A straight's odd studs, S8 and smaller, stay at the same end of it on every line: short
// pieces beside another line's points would count as fouling them.)
const back = (studs, items) => parts(studs, items).reverse().map(p => (p.plain ? p.plain.split(' ').reverse().join(' ') : p)).join(' ');

// A sway: all three lines ease aside on sweeping curves (R1600, R1616 and R1632 about one
// centre), run `a` pieces askew, ease back to their heading for `b` pieces beside their old
// line, and return the same way. `k` curves of 2.8125 degrees to a bend. `hand` is the side they
// go to first. The up line meets the same bends from the other end, so the other hand.
function sway(hand, k, a, b) {
  const R = { R: [1600, 1616, 1632], L: [1632, 1616, 1600] }, o = hand === 'R' ? 'L' : 'R', seq = [hand, a, o, b, o, a, hand];
  const tok = (i, flip) => seq.map(s => (typeof s === 'number' ? (s ? `S16*${s}` : '') : `R${R[s][i]}${flip ? (s === 'R' ? 'L' : 'R') : s}*${k}`)).filter(Boolean).join(' ');
  return { tok: [tok(0), tok(1), tok(2, true)], n: 2 * a + b + Math.round(4 * k * 78.54 / 16) };
}

// What stands on each side, for each line: DOWN, MID, UP [name] = items. `swayOnly` keeps the
// sways alone (they are not a whole number of studs long, so the solver must see them).
const FOUNDRY = { in: 26, out: 6 };       // where the old foundry line leaves the east side and comes back on the river side, in pieces
const DOWN = {}, MID = {}, UP = {};
for (const n of NAMES) { DOWN[n] = []; MID[n] = []; UP[n] = []; }
const fast = [], rejoin = [], trail = [], escape = [], sways = new Set();
function swayAt(name, pos, hand, k, a, b) {
  const s = sway(hand, k, a, b);
  [DOWN, MID, UP].forEach((L, i) => { const item = [pos, s.tok[i], s.n]; sways.add(item); L[name].push(item); });
}
// The four ways on to and off the middle line. `p` is where the first set of points begins.
const X = {
  downOn: (name, p, id) => { DOWN[name].push([p, `SW144L:${id}Out`, 3]); MID[name].push([p + 3, `SW144L@straight:${id}Join`, 3]); fast.push(`${id}Out`); trail.push(`${id}Join`); },
  downOff: (name, p, id) => { MID[name].push([p, `SW144R:${id}Out`, 3]); DOWN[name].push([p + 3, `SW144R@straight:${id}Join`, 3]); rejoin.push(`${id}Out`); trail.push(`${id}Join`); escape.push(`${id}Join`); },
  upOn: (name, p, id) => { MID[name].push([p, `SW144L:${id}Join`, 3]); UP[name].push([p + 3, `SW144L:${id}Out`, 3]); fast.push(`${id}Out`); trail.push(`${id}Join`); },
  upOff: (name, p, id) => { UP[name].push([p, `SW144R@straight:${id}Join`, 3]); MID[name].push([p + 3, `SW144R@straight:${id}Out`, 3]); rejoin.push(`${id}Out`); trail.push(`${id}Join`); escape.push(`${id}Join`); },
};
// (A branch that goes on turning the way its points sent it leaves by a running-on curve, RO144,
// and plain curves: no siding curve back to parallel first. The points then stand about 96 studs
// further along their line than a siding curve would have them, for the branch to lie where it did.)
// A loop off a line for a platform, 62 pieces long, on the right of the way the line runs
// (inside the down line, outside the up line), and the road through it.
const loop = name => `SW144R:${name}In S16*56 SW144L@straight:${name}Out`;
const stand = name => ({ from: `${name}In.branch`, pieces: `RS144L S16*24 S16:${name} S16*25 RS144R@b` });

// --- what is where ---------------------------------------------------------------
// The top side: Ashby Vale on a loop each way; the way in to the line across the middle from the
// down line (`chordIn`), and from the up line the foot of the flyover that brings its trains
// over all three lines to the same place (`flyIn`).
// The north line of the two across the middle comes in from inside just west of the station
// (`northJoin`: its trains go on east), beside the foot of the flyover.
const NORTH_JOIN = Number(process.env.NORTH_JOIN || 66);
DOWN.ashby.push([0, 'S16:start', 1], [22, 'SW144R:chordIn', 3], [72, loop('ashby'), 62]);
UP.ashby.push([72, loop('ashbyUp'), 62], [156, 'SW144R:flyIn', 3]);
// Four lines through (the user, 2026-12-26: "the 4 to 3 to 4 near ashby could also be made into
// a 4 through with double crossover"): the north line does not end in the down line short of
// the station and the platform road begin again 30 m on; it runs on as the platform road. Two
// crossovers, one after the other, join the two: north line to down line (`northCross` on the
// north line, `northJoin` on the down line: what does not call at Ashby Vale goes that way,
// `high`), then down line to platform road (`ashbyIn`, `ashbyMeet`).
DOWN.ashby.push([NORTH_JOIN + 3, 'SW144L@straight:northJoin', 3]); trail.push('northJoin', 'ashbyMeet');
X.downOn('ashby', 8, 'a'); X.upOff('ashby', 22, 'm');
X.upOn('ashby', 138, 'n'); X.downOff('ashby', 146, 'b');
swayAt('mill', 22, 'L', 2, 12, 9);
// Millbrook Goods stands on a road of its own 83 m outside the up line (its dock is on the left of
// its track, where the other lines would be).
UP.east.push([36, 'SW144R:millIn S16*71 SW144L@straight:millOut', 77]);
X.downOn('east', 10, 'c'); X.upOff('east', 16, 'o'); X.downOff('east', 110, 'd');
swayAt('river', 16, 'R', 2, 8, 6);
// The old foundry line (the user, 2026-12-27: "add some abandoned rail to the dead site of Garrow
// foundry... a fun place to explore by rail", and "make that approach track longer, even if it
// means relocating the old foundry"): it leaves the down line on the east side, goes west north
// of the wooded hill, south down its far side through the foundry, east again under the hill and
// back to the down line on the river side. So an engine goes in and comes out forwards, with the
// traffic. Nothing running by itself turns in (no stop there serves anything).
DOWN.east.push([FOUNDRY.in, 'SW144R:foundryIn', 3]); DOWN.river.push([FOUNDRY.out, 'SW144L@straight:foundryOut', 3]); trail.push('foundryOut');
X.upOn('south', 14, 'p'); X.downOn('south', 70, 'e'); X.upOff('south', 120, 'q');
swayAt('bend', 12, 'L', 2, 6, 4);
DOWN.bend.push([78, 'SW144R:southIn', 3]); UP.bend.push([82, 'SW144R:southFly', 3]);
// Thornfield: its train shed spans the down and middle lines (8.6 m to the left of the down
// line), so the up line steps a track spacing further out past it, to a platform of its own.
// The high line comes down beside the up line and joins it east of the station (`highJoin`);
// the level way out of the line across the middle joins the down line west of the village (`lowJoin`).
// The park: a siding off the down line into the village's park, where an engine waits to be
// found (`waits`). It faces out, so driven off it runs against the down line's traffic for
// 20 m, to the turn on to the middle line (`fJoin`, an `escape`); sent home it comes in head first.
DOWN.thorn.push([24 + 71 / 16, 'SW144R:parkIn', 3], [85, 'S16:thornfield', 1], [158, 'SW144L@straight:lowJoin', 3]);
UP.thorn.push([10, 'SX1667 SW144L@straight:highJoin SX1533', 5], [51, 'EASE600R S16*20 S16:thornfieldUp S16*19 EASE600L', 68]);
X.downOff('thorn', 14, 'f'); X.upOn('thorn', 172, 'r'); X.downOn('thorn', 180, 'g');
X.upOff('west', 40, 's'); X.downOff('west', 80, 'h');
X.upOn('yard', 20, 't'); X.downOn('yard', 100, 'i');
swayAt('shed', 14, 'R', 2, 9, 7);
X.upOff('north', 30, 'u'); X.downOff('north', 90, 'j');
swayAt('fast', 30, 'L', 2, 14, 10);
UP.fast.push([17, 'SW144L@straight:westJoin', 3]); trail.push('westJoin');
X.upOn('fast', 6, 'v');

const only = (L, bare) => name => (bare ? L[name].filter(i => sways.has(i)) : L[name]);
const downRun = bare => ({ pieces: SIDES.map(([n, , t]) => `${side(len[n], only(DOWN, bare)(n))} R144R*${t}`).join(' ') });
const midRun = () => ({ at: [0, 16, 0], pieces: SIDES.map(([n, , t]) => `${side(len[n], MID[n])} R160R*${t}`).join(' ') });
// The up line starts where the down line does, 32 studs outside it, and goes the other way:
// round the last corner first, then each side end for end.
const upRun = () => ({ at: [0, 32, 180], pieces: [...SIDES].reverse().map(([n, , t]) => `R176L*${t} ${back(len[n], UP[n])}`).join(' ') });

// Twelve sides at odd headings do not close by counting: four of them take up the slack.
export const closing = solve(gap([downRun(true)], 'start'), [{ deg: HEADING.thorn, lo: -400, hi: 400 }, { deg: HEADING.river, lo: -400, hi: 400 }, { deg: HEADING.west, lo: -32, hi: 32 }, { deg: HEADING.north, lo: -32, hi: 32 }]);
['thorn', 'river', 'west', 'north'].forEach((k, i) => { len[k] += closing.d[i]; });

// --- the line across the middle ---------------------------------------------------
// One line, laid and worked from the top side south to Thornfield. In at the top from the down
// line on the level (`chordIn`) and from the up line by a flyover (`flyIn`: up a bank outside
// the up line, over all three lines 7.5 m up, down inside, joining at `flyJoin`). Past Sedgeby
// goods depot and the works, where the breakdown crane lives (a loop on the left). At
// `lowOut` it divides: on the level round the west of Thornfield to the down line (`lowJoin`),
// or straight on up the high line: 320 m of bank, through Thornfield's village on arches as in
// the first world (the same track the other way round: the leg stands 400 studs past the
// `thornfield` label, where the village leaves room for it, so nothing from the fork on is the solver's), left over all three lines, down a bank
// 96 m outside them and into the up line. So a train from either line can reach the works and
// leave for either, which is how the crane gets to a wreck anywhere and home again.
// On its left going south: the yard (its reception road a loop off the line, set out as Ashby
// yard is in the first world), Sedgeby's dock, the works on the dogleg and the engine shed's roads.
// The north line (the user, 2026-12-26: "a north line parallel to the south line through the
// centre"): beyond the shed's roads a single line leaves on the left (`northOut`), turns back
// round the east of the shed and runs north beside this one, the yard between the two, to the down
// line just west of Ashby Vale (`northJoin`). So the crane and an engine off shed can leave north
// as well as south. (This line is "the south line" from here on.)
const SHED_STRAIGHT = 22;   // S16s between the shed loop's two points: `trunkRun` lays them, SHED counts on them
const T = { a: 99 * U16, jog: 167, b: 75, j3: 23, j2: 8 };
const trunkRun = () => ({ from: 'chordIn.branch', pieces: `RO144R R144R*5 ${cut(T.a)} SX3200 SW600R@straight:flyJoin S16*4 S16:crossSouth S16*9 SW144L:yardIn S16*67 SW144R@straight:yardOut S16*16 SW144R@straight:yardRejoin S16*17 S16:sedgeby S16*14 R144R ${cut(T.j3)} R144R ${cut(T.j2)} R144R*2 S16*4 SW144L:worksIn S16*56 SW144R@straight:worksOut ${cut(T.jog)} R144L*4 SW104L:shedIn S16*${SHED_STRAIGHT} SW104R@straight:shedOut SW144L:northOut ${cut(T.b)} SW600R:lowOut SX3200 S16*70^26 S16*53 R144L*8 S16*2 S16*70^0 R144L*8 R144R*6 RO144R` });
const F = { level: 8 * U16, south: 16 * U16, tail: 19, d: 11 };
const flyRun = () => ({ from: 'flyIn.branch', pieces: `RO144R R144R*6 R144L*4 ${cut(F.d)} R144L*4 S16*70^26 ${cut(F.level)} R144L*8 S16*24 S16*70^0 ${cut(F.south)} SX3200 RO600L` });
// The old foundry line's straights, in studs: west (`w1`, then a touch south of west, `w2`),
// south to the foundry (`s1`) and on from it (`s2`), east (`e`), north-east (`ne`) and the
// last few lengths before the down line (`t`). `e` and `ne` are cut to close it. Two sidings at
// the foundry: one off to the right going in (`fdyA`), one on the left that can only be backed
// into from beyond it (`fdyB`, its points trailing).
const G = { w1: 1000, w2: 860, s1: 420, s2: 300, e0: 640, e: 1400, ne: 900, t: 32 };   // (`e0`: the first of the way east, a touch south of east)
const foundryRun = () => ({ from: 'foundryIn.branch', old: true, pieces: ['RO144R R144R*9', cut(G.w1), 'R144L', cut(G.w2), 'R144L*7', cut(G.s1), 'SW144R:fdyA S16*13 S16:foundry S16*13 SW144R@straight:fdyB', cut(G.s2), 'R144L*7', cut(G.e0), 'R144L', cut(G.e), 'R144L*4', cut(G.ne), 'R144R*11', cut(G.t), 'RO144R'].join(' ') });
const foundrySidings = () => [{ from: 'fdyA.branch', old: true, pieces: 'RS144L S16*17 BUF' }, { from: 'fdyB.branch', old: true, pieces: 'RS144L S16*7 S16:halcyon S16*4 BUF' }];
const L = { s: 22, a: 70 * U16, b: 30 * U16, c: 14 };
const lowRun = () => ({ from: 'lowOut.branch', pieces: `RO600R SX3200 ${cut(L.a)} R144R*3 ${cut(L.b)} R144R*2 ${cut(L.c)} RO144R` });
// The north line: its straights are cut to measure (SX pieces), so it stands where it is wanted
// beside the south line and closes exactly. `e` is the foot of the loop round the shed, `f` its
// east side, `k` the stretch beside the works, `a1` and `a2` the long straight either side of the
// way in to the yard's south end (`northIn`), `n` the run beside the foot of the flyover and `c`
// the last of it beside the down line.
const N = { e: 64, f: 500, k: 800, a1: 320, a2: 1800, n: 600, c: 32, w: 640, s: 336, y: 400 };   // (`y`: how far short of the way west the crossover into the yard's north-east corner stands)   // (`w`: how far short of the end of `a2` the way west leaves)
const NORTH = () => [['', 'RO144L R144L*6'], ['e', cut(N.e)], ['', 'R144L*8'], ['', cut(N.f - N.s)], ['', 'SW144L@straight:southJoin'], ['', cut(N.s - 48)], ['f', 'R144R*4'], ['', cut(N.k)], ['k', 'R144L*4'], ['', cut(N.a1)], ['', 'SW144L:northIn'], ['y0', cut(N.a2 - N.w - N.y)], ['', 'SW144R@straight:yardNorth'], ['a2', cut(N.y - 48)], ['', 'SW144L:westOut'], ['', cut(N.w - 48)], ['turn', 'R144R'], ['', cut(N.n)], ['', 'R144R*8'], ['', cut(N.c)], ['x', 'SW144L:northCross'], ['', 'S16*6 SW144R@straight:ashbyMeet S16*24 S16:ashby S16*25 RS144R@b']];
// (`upto`: as far as the part of that name, for fitting.)
const northRun = upto => { const P = NORTH(); return { from: 'northOut.branch', pieces: P.slice(0, upto ? P.findIndex(p => p[0] === upto) + 1 : P.length).map(p => p[1]).filter(Boolean).join(' ') }; };
// Ways on to the north line at its south end (the user, 2026-12-26: "an ingress to the north line
// from east and west at the southern end too"). From the down line (`southIn`, on the `bend` side
// east of Thornfield): north-west on the level, round the north-east of Thornfield's lake, to join
// the north line east of the shed (`southJoin`). From the up line (`southFly`, a little west of
// that): a bank outside the up line, over all three lines 7.5 m up at the corner beyond, down a
// bank inside and into the level way (`southMerge`).
const S = { a: 900, b1: 16, b: 1100, c: 64 };   // (`a` takes it 50 m and more clear of the lake; `b1` is where the way over joins)
const southRun = () => ({ from: 'southIn.branch', pieces: ['RO144R R144R*5', cut(S.a), 'R144L*2', cut(S.b1), 'SX3200 SW600L@straight:southMerge', cut(S.b), 'R144R*2', cut(S.c), 'RO144R'].filter(Boolean).join(' ') });
const SF = { d: 64 + 45.6, lv: 0, g: 600, t: 64 };
const southFlyRun = () => ({ from: 'southFly.branch', pieces: ['RO144R R144R*6 R144L*4', cut(SF.d), 'R144L*4 S16*70^26', SF.lv ? `S16*${SF.lv}` : '', 'R144L*13 S16*24 S16*70^0', cut(SF.g), 'R144R', cut(SF.t), 'SX3200 RO600R'].filter(Boolean).join(' ') });
// The way west off the north line (the user, 2026-12-26: "east and west exit options at the north
// end, use extra fly overs if needed", "have the north bound cross over occur north of the shunt
// yard", flat crossings where trains are slow): it leaves on the left north of the yard
// (`westOut`), crosses the south line on the level at 45 degrees between the yard and the foot of
// the flyover (`crossings`), runs up the west side of the chord `WEST.chord` studs from it, climbs
// a bank, goes over all three lines west of the chord, turns left 7.5 m up to run down a bank
// outside the up line along the `fast` side, clear of its sway, and jogs in to join the up line
// beyond the sway (`westJoin`). So the north line's trains can go east (`northJoin`) or west.
const WEST = { ahead: 176.67, chord: 260 };   // (`ahead`: the points stand this far short of the crossing, along the line)
const W = { x: 0, p: 16, lv: 32, g: 64, j: 64, t: 16 };   // (`g`: on the level at the foot of the bank, before the jog in; `t` is short, so the jog is done before the sway)
const westRun = (upto = 99) => ({ from: 'westOut.branch', pieces: ['RO144L R144L*2', 'SX5463 S16:crossWest', cut(W.x), 'R144R*4', cut(W.p), 'S16*70^26 S16*24 R144L*10', cut(W.lv), 'S16*70^0', cut(W.g), 'R144L*4', cut(W.j), 'R144R*2', cut(W.t), 'RO144R'].slice(0, upto).filter(Boolean).join(' ') });
// The yard's south end: out of the headshunt into the south line (`yardSouth`, `yardRejoin`), and
// on round to the north line, whose trains can turn in there (`northIn`).
const Y = { hs: 48, sx: 110 };
const yardLink = () => ({ from: 'yardSouth.straight', pieces: [cut(Y.hs), 'R144L*2', cut(Y.sx), 'RO144R'].filter(Boolean).join(' ') });
const yardRuns = () => [
  { from: 'yardIn.branch', pieces: 'RS144R:yardStem S16*12 SW144L:yardFan S16*20 S16:yardRoad S16*25 RS144L@b' },
  { from: 'yardFan.branch', pieces: 'RS144R S16*12 SW144L:shunt1 S16*37 SW144R@straight:far1 S16 SW144R:yardSouth' },
  { from: 'yardSouth.branch', pieces: 'RS144L RS144L@b' }];
// The engine shed's loop: the only place it may use is the straight between the dogleg's last
// curve and the points of the north line, 432 studs from the toe of `shedIn` to the toe of
// `shedOut`. Each half turns 45 degrees off the line, runs a cut straight, turns back parallel
// and ends at the edge of a 96-stud turntable midway: the two face each other across it, one
// line, 77.8 studs (22.3 m) from the south line. Ten miles an hour over all of it.
const SHED = { toes: SHED_STRAIGHT * U16 + 2 * 40, r: 104, table: 96, end: 4 };
const shedRuns = () => {
  const sin = Math.SQRT1_2, room = (SHED.toes - SHED.table) / 2 - SHED.end - 2 * SHED.r * sin, mid = cut(room / sin);   // (points and turnout curve together are an R104 arc of 33.75 degrees)
  return [{ from: 'shedIn.branch', limit: 4.5, pieces: `R104AL R104L ${mid} R104R*4 TTE:shedArr` }, { from: 'shedOut.branch', limit: 4.5, pieces: `R104AR R104R ${mid} R104L*4 TTE:shedDep` }];
};
const loops = () => [downRun(false), midRun(), upRun()];
const vars = (obj, list) => list.map(([k, deg, small]) => ({ deg, lo: small ? 0 : -obj[k], hi: small ? 40 : 4000 }));
const settle = (obj, list, g) => { const fix = solve(g, vars(obj, list)); list.forEach(([k], i) => { obj[k] += fix.d[i]; }); return fix; };
const H = HEADING.thorn;
// Where the end of the last run is, and how far east of the south line (or of any piece of it
// that is named by the points on it) a place is.
const key = e => `${e.x.toFixed(2)},${e.y.toFixed(2)}`;
function tip(runs) {
  const before = new Set(compileStuds(runs.slice(0, -1)).open.map(key));
  const fresh = compileStuds(runs).open.filter(e => !before.has(key(e)) && !e.seg.sw);
  if (fresh.length !== 1) throw new Error(`${fresh.length} loose ends where one was wanted`);
  return fresh[0];
}
const east = (p, seg) => -((p.x - seg.x) * Math.sin(seg.th) - (p.y - seg.y) * Math.cos(seg.th));
const rad = d => d * Math.PI / 180;
function fitNorth() {
  const base = () => [...loops(), trunkRun(), flyRun()];
  const net = compileStuds(base()), at = id => net.segments.find(g => g.sw?.id === id && g.leg === 'straight');
  const leg = net.segments.filter(g => g.k === 0 && Math.abs(Math.sin(g.th) + 1) < 1e-6 && g.h0 < 2 && g.h1 < 2 && net.segments.indexOf(g) > net.segments.indexOf(at('flyIn'))).at(-1);
  // One straight at a time: how far east of a piece of the south line the end stands, moved to `want`.
  const set = (name, deg, upto, seg, want) => { const p = tip([...base(), northRun(upto)]); N[name] += (want - east(p, seg)) / -(Math.cos(rad(deg)) * Math.sin(seg.th) - Math.sin(rad(deg)) * Math.cos(seg.th)); };
  set('f', H + 270, 'f', at('worksIn'), EAST.works);
  // Beside the yard the north line is one track spacing outside the last siding, and a crossover
  // joins them at the yard's north-east corner (`yardNorth`, `yardNE`).
  const corner = () => compileStuds([...base(), ...yardRuns(), ...sidings()]).segments.find(g => g.sw?.id === 'yardNE' && g.leg === 'straight');
  EAST.yard = east(corner(), at('yardIn')) + 16;
  set('k', H + 225, 'k', at('yardIn'), EAST.yard);
  set('a2', H + 270, 'turn', leg, EAST.fly);
  // The way west leaves abreast of the middle of the plain line between the flyover's foot and the yard.
  { const p = tip([...base(), northRun('a2')]), c = net.segments.find(s => s === net.labels.crossSouth.at.seg), along = (p.x - c.x) * Math.cos(c.th) + (p.y - c.y) * Math.sin(c.th); N.w = Math.round(N.w - (along - WEST.ahead)); }
  const LEFT = ['northIn.branch', 'westOut.branch', 'southJoin.branch', 'yardNorth.branch', 'northCross.straight', 'ashbyMeet.branch'];
  { const c = corner(), p = tip([...base(), northRun('y0')]), south = (p.x - c.x) * Math.cos(c.th) + (p.y - c.y) * Math.sin(c.th);
    N.y += south - 48; }                            // (the points' segment runs toe to heel, northwards: the two sets stand branch to branch)                           // (its points begin where the yard's end: the two are branch to branch)
  const g = gap([...base(), northRun('x')], 'northJoin.branch', LEFT);
  N.n += g[1]; N.c += g[0];
  const again = gap([...base(), northRun('x')], 'northJoin.branch', LEFT);
  // The yard's link: its two straights are 22.5 degrees apart.
  // The way west: so far west of the chord, and its level span astride the middle line.
  { const c = net.labels.crossSouth.at.seg, some = n => [...base(), northRun(), westRun(n)], a = rad(H + 315);
    W.x += (-WEST.chord - east(tip(some(4)), c)) / -(Math.cos(a) * Math.sin(c.th) - Math.sin(a) * Math.cos(c.th));
    W.p += (16 - (70 + 12) * 16 * Math.sin(rad(H + 270)) - tip(some(5)).y) / Math.sin(rad(H + 270)); }
  // It closes on the up line with the two straights of its last jog, 45 degrees apart.
  { const w = gap([...base(), northRun(), westRun()], 'westJoin.branch'), ua = [Math.cos(rad(HEADING.fast + 225)), Math.sin(rad(HEADING.fast + 225))], ub = [Math.cos(rad(HEADING.fast + 180)), Math.sin(rad(HEADING.fast + 180))], det = ua[0] * ub[1] - ua[1] * ub[0];
    W.j += (w[0] * ub[1] - w[1] * ub[0]) / det; W.g += (ua[0] * w[1] - ua[1] * w[0]) / det; }
  // The ways in at the south end close with two straights each.
  const two = (vars, a, b, da, db, runs, target, ignore) => { const w = gap(runs(), target, ignore), ua = [Math.cos(rad(da)), Math.sin(rad(da))], ub = [Math.cos(rad(db)), Math.sin(rad(db))], det = ua[0] * ub[1] - ua[1] * ub[0];
    vars[a] += (w[0] * ub[1] - w[1] * ub[0]) / det; vars[b] += (ua[0] * w[1] - ua[1] * w[0]) / det; if (process.env.LINE_DRAFT) console.log(target, vars); return Math.hypot(...gap(runs(), target, ignore)); };
  const south = two(S, 'b', 'c', H + 315, H + 292.5, () => [...base(), northRun(), southRun()], 'southJoin.branch', ['southMerge.branch']);
  const southFly = two(SF, 'g', 't', HEADING.bend + 326.25, HEADING.bend + 315, () => [...base(), northRun(), southRun(), southFlyRun()], 'southMerge.branch');
  const all = () => [...base(), northRun(), ...yardRuns(), ...sidings(), yardLink()];
  const y = gap(all(), 'northIn.branch'), ua = [Math.cos(rad(H + 90)), Math.sin(rad(H + 90))], ub = [Math.cos(rad(H + 112.5)), Math.sin(rad(H + 112.5))], det = ua[0] * ub[1] - ua[1] * ub[0];
  Y.hs += (y[0] * ub[1] - y[1] * ub[0]) / det; Y.sx += (ua[0] * y[1] - ua[1] * y[0]) / det;
  if (process.env.LINE_DRAFT) console.log('yard link', y, Y, N);
  return { N: { ...N }, Y: { ...Y }, W: { ...W }, S: { ...S }, SF: { ...SF }, south, southFly, err: Math.hypot(...again), link: Math.hypot(...gap(all(), 'northIn.branch')), west: Math.hypot(...gap([...base(), northRun(), westRun()], 'westJoin.branch')) };
}
// (The works' building reaches 35 m from its own road, 40 m from the south line: 139 studs. At
// 130 the north line ran through it; the user rode through the wall.)
// How far east of the south line the north line runs, in studs: beside the works, beside the
// depot and the yard (whose last siding is 95 out), and beside the foot of the flyover.
const EAST = { works: 168, yard: 116, fly: 32 };   // (`yard` is worked out: 16 outside the last siding)
const sidings = () => [
  { from: 'shunt1.branch', pieces: 'SW144R:shunt2 SW144R:shunt3 SW144R:shunt4 RS144R SW144R@straight:yardNE S16*11 RS144L@b SW144L@straight:far4 SW144L@straight:far3 SW144L@straight:far2' },
  { from: 'shunt2.branch', pieces: 'S16*15 SX7 S16*16' },
  { from: 'shunt3.branch', pieces: 'S16*12 SX541 S16*13' },
  { from: 'shunt4.branch', pieces: 'S16*9 SX1074 S16*10' }];
const OPEN = ['northOut.branch', 'yardRejoin.branch', 'flyJoin.branch', 'worksIn.branch', 'worksOut.branch', 'lowOut.branch', 'yardIn.branch', 'yardOut.branch', 'shedIn.branch', 'shedOut.branch'];
export const closed = {
  trunk: exact(T, [['b', H + 90], ['jog', H + 45]], () => [...loops(), trunkRun()], 'highJoin.branch', OPEN),
  fly: exact(F, [['south', -90], ['level', 180]], () => [...loops(), trunkRun(), flyRun()], 'flyJoin.branch'),
  north: process.env.LINE_DRAFT === 'north' ? null : fitNorth(),
  where: process.env.LINE_DRAFT ? (() => { const n = compileStuds([...loops(), trunkRun()]); const p = k => { const g = n.segments.find(x => x.sw?.id === k); return [Math.round(g.x), Math.round(g.y), Math.round(g.th * 180 / Math.PI * 100) / 100]; }; return { lowOut: p('lowOut'), lowJoin: p('lowJoin'), flyJoin: p('flyJoin'), worksIn: p('worksIn'), T, F }; })() : null,
  foundry: exact(G, [['e', HEADING.east + 56.25], ['ne', HEADING.east + 101.25]], () => [...loops(), foundryRun()], 'foundryOut.branch', ['fdyA.branch', 'fdyB.branch']),
  low: process.env.LINE_DRAFT === 'low' ? null : exact(L, [['a', H + 78.75], ['b', H + 45]], () => [...loops(), trunkRun(), lowRun()], 'lowJoin.branch'),
};

// Nothing running by itself turns in to the yard's sidings from the reception road or from the
// north line (both ways lead through the yard and out again, so neither is `dead` any more), and
// anything left to the auto-driver in the yard's south end goes out into the south line.
trail.push('yardFan', 'northIn', 'southJoin', 'southMerge'); rejoin.push('yardSouth');
const coaches = n => Array(n).fill('train-coach-teak');
export const layout = {
  runs: [...loops(), stand('ashbyUp'), trunkRun(), flyRun(), lowRun(), northRun(), westRun(), southRun(), southFlyRun(), foundryRun(), ...foundrySidings(),
    { from: 'worksIn.branch', pieces: 'RS144R S16*24 S16:works S16*25 RS144L@b' },
    { from: 'millIn.branch', pieces: 'RO144R R144R*6 R144L*8 SX1533 S16*19 S16:millbrook S16*19 SX1533 R144L*8 R144R*6 RO144R' },
    // (It stands on a turntable the player works: an engine that came home head first can be turned.)
    // (Shortened by 37 m, 2026-12-26: the user wanted it "not that close to the water". The table now stands about 65 m from the shore.)
    { from: 'parkIn.branch', pieces: 'RO144R R144R SX2880 S16*8 TT96:park S16*2 BUF' },
    // Sedgeby yard, set out as Ashby yard is in the first world but open at both ends: a second
    // ladder (the first one's mirror image) gathers the sidings into a headshunt that runs on into
    // the south line and round to the north line. The sidings between the ladders are cut to
    // measure (SX pieces). Then the engine shed's loop.
    ...yardRuns(), ...sidings(), yardLink(),
    ...shedRuns()],
  fast, rejoin, trail, escape, lines: 'each-way',
  crossings: [['crossSouth', 'crossWest']],
  // Left alone, the yard's south end leads out into the south line, with its traffic (the other
  // way is the way in from the north line, against it).
  lie: { yardSouth: 'branch' },
  ways: { yardSouth: { straight: 'to the north line, against its traffic', branch: 'out to the south line' },
    northIn: { branch: 'into the yard\'s south end' }, yardNorth: { branch: 'into the yard\'s north-east corner' },
    westOut: { straight: 'north, then east', branch: 'west, over the south line' },
    northOut: { straight: 'south', branch: 'the north line' } },
  yard: { arrive: 'shedArr', depart: 'shedDep', stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works', spares: 'all' },
  shunt: { root: 'yardStem', far: ['far1', 'far2', 'far3', 'far4'], join: ['yardNE'], levers: true },
  // Goods trains go round by the south line, the high line and the up line, and back over the
  // flyover; one round in three (`every: 5` of its calls, which come out so) one goes up the north line instead, right
  // round the down line and in again by the chord. The crane comes home by whichever way in it
  // meets first. An engine off shed leaves north and south by turns (`northOut` every other
  // trip) and comes back by the chord or over the flyover, and so does the engine from the
  // park, which then takes the level way out and goes round to its siding.
  high: [{ points: ['flyIn', 'chordIn'], service: 'freight', every: 1 }, { points: ['northOut'], service: 'freight', every: 5 }, { points: ['flyIn', 'chordIn'], service: 'breakdown', every: 1 },
    { points: ['flyIn', 'chordIn'], service: 'trip', every: 1 }, { points: ['flyIn', 'chordIn'], service: 'light', every: 1 }, { points: ['northOut'], service: 'light', every: 2 }, { points: ['flyIn', 'lowOut'], service: 'park', every: 1 },
    ...['freight', 'light', 'breakdown', 'trip', 'park'].map(service => ({ points: ['northCross'], service, every: 1 })),
    // Off the north line to the west by turns: every other engine and goods train that came up it.
    { points: ['westOut'], service: 'light', every: 4 }, { points: ['westOut'], service: 'freight', every: 10 }],
  stops: [
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashby' },
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashbyUp' },
    // (Its train shed spans all three lines, and its island platform is the up line's: nothing more is built there, `bare`.)
    { id: 'stop-thornfield-station', name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfield', clearM: 190 },
    { name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfieldUp', lengthM: 80, bare: true },
    { id: 'stop-goods-depot', name: 'Millbrook Goods', type: 'depot', serves: ['freight'], at: 'millbrook' },
    { id: 'stop-goods-depot', name: 'Sedgeby Goods', type: 'depot', serves: ['freight'], at: 'sedgeby' },
    { id: 'stop-engine-works', name: 'Sedgeby Works', type: 'depot', serves: ['breakdown'], at: 'works' },
    { name: 'Sedgeby Yard', type: 'yard', serves: ['trip'], at: 'yardRoad', clearM: 40 },
    { name: 'Thornfield Park', type: 'park', serves: ['park'], at: 'park', offsetM: 13.8, lengthM: 30, clearM: 40 },
  ],
  // To be found: the explorers' car, left on the foundry's trailing siding facing the points (driven off, it runs out
  // south through the works). In no list and on no map until the player comes upon it; after that it lives on shed.
  find: [{ loco: 'train-loco-gyro', name: 'At the old foundry', at: 'halcyon', alongM: 0, facing: -1 }],
  trains: [
    { name: 'Down passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: coaches(4), at: 'start', alongM: 60 },
    { name: 'Up passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: coaches(4), at: 'ashbyUp' },
    { name: 'Down passenger', service: 'passenger', locos: ['train-loco-saddle'], rake: coaches(3), at: 'thornfield' },
    { name: 'Up passenger', service: 'passenger', locos: ['train-loco-garratt'], rake: coaches(5), at: 'thornfieldUp' },
    { name: 'In the park', service: 'park', locos: ['train-loco-steampunk'], rake: [], at: 'park', alongM: 3, facing: -1, waits: true },
    { name: 'Goods', service: 'freight', locos: ['train-loco-saddle'], rake: ['train-wagon-van', 'train-wagon-open', 'train-wagon-tank', 'train-wagon-flat-timber', 'train-wagon-van'], at: 'sedgeby' },
    { name: 'Goods', service: 'freight', locos: ['train-loco-soviet', 'train-loco-garratt'], rake: ['train-wagon-open', 'train-wagon-van', 'train-wagon-tank', 'train-wagon-open', 'train-wagon-van', 'train-wagon-tank'], at: 'millbrook' },
  ],
};
