// The line of the third world ("Thornfield Main Line", the user's design of 2026-12-26): a loop
// of twelve sides at odd headings with three lines abreast: a down line (innermost, laid and
// worked clockwise), an up line (outermost, laid and worked the other way round) and between
// them a middle line worked either way, which a train under the player's hand takes flat out and
// leaves at the next turn off once it is given back to the auto-driver. Pure: no files written.
// Every name is invented (Ashby Vale, Thornfield and Millbrook are the first world's own).
import { straight, gap, solve } from './closing.mjs';

const U16 = 16;
// The sides in order, clockwise: [name, length in S16 pieces (the solver changes four by a few
// studs), the corner after it in 11.25 degree curves]. The corners add up to 32: once round.
const SIDES = [['ashby', 150, 3], ['mill', 110, 2], ['east', 130, 4], ['river', 126, 2], ['south', 140, 3], ['bend', 90, 1],
  ['thorn', 154, 4], ['west', 110, 3], ['yard', 150, 2], ['shed', 100, 3], ['north', 130, 2], ['fast', 120, 3]];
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
const DOWN = {}, MID = {}, UP = {};
for (const n of NAMES) { DOWN[n] = []; MID[n] = []; UP[n] = []; }
const fast = [], rejoin = [], trail = [], sways = new Set();
function swayAt(name, pos, hand, k, a, b) {
  const s = sway(hand, k, a, b);
  [DOWN, MID, UP].forEach((L, i) => { const item = [pos, s.tok[i], s.n]; sways.add(item); L[name].push(item); });
}
// The four ways on to and off the middle line. `p` is where the first set of points begins.
const X = {
  downOn: (name, p, id) => { DOWN[name].push([p, `SW144L:${id}Out`, 3]); MID[name].push([p + 3, `SW144L@straight:${id}Join`, 3]); fast.push(`${id}Out`); trail.push(`${id}Join`); },
  downOff: (name, p, id) => { MID[name].push([p, `SW144R:${id}Out`, 3]); DOWN[name].push([p + 3, `SW144R@straight:${id}Join`, 3]); rejoin.push(`${id}Out`); trail.push(`${id}Join`); },
  upOn: (name, p, id) => { MID[name].push([p, `SW144L:${id}Join`, 3]); UP[name].push([p + 3, `SW144L:${id}Out`, 3]); fast.push(`${id}Out`); trail.push(`${id}Join`); },
  upOff: (name, p, id) => { UP[name].push([p, `SW144R@straight:${id}Join`, 3]); MID[name].push([p + 3, `SW144R@straight:${id}Out`, 3]); rejoin.push(`${id}Out`); trail.push(`${id}Join`); },
};
// A loop off a line for a platform, 62 pieces long, on the right of the way the line runs
// (inside the down line, outside the up line), and the road through it.
const loop = name => `SW144R:${name}In S16*56 SW144L@straight:${name}Out`;
const stand = name => ({ from: `${name}In.branch`, pieces: `RS144L S16*24 S16:${name} S16*25 RS144R@b` });

// --- what is where ---------------------------------------------------------------
DOWN.ashby.push([0, 'S16:start', 1], [44, loop('ashby'), 62]);
UP.ashby.push([44, loop('ashbyUp'), 62]);
X.downOn('ashby', 8, 'a'); X.upOff('ashby', 20, 'm');
X.upOn('ashby', 112, 'n'); X.downOff('ashby', 126, 'b');
swayAt('mill', 22, 'L', 2, 12, 9);
X.downOn('east', 10, 'c'); X.upOff('east', 60, 'o'); X.downOff('east', 110, 'd');
swayAt('river', 16, 'R', 2, 8, 6);
X.upOn('south', 14, 'p'); X.downOn('south', 70, 'e'); X.upOff('south', 120, 'q');
swayAt('bend', 12, 'L', 2, 6, 4);
// Thornfield: its train shed spans the down and middle lines (8.6 m to the left of the down
// line), so the up line steps a track spacing further out past it, to a platform of its own.
DOWN.thorn.push([75, 'S16:thornfield', 1]);
UP.thorn.push([41, 'EASE600R S16*20 S16:thornfieldUp S16*19 EASE600L', 68]);
X.downOff('thorn', 14, 'f'); X.upOn('thorn', 124, 'r'); X.downOn('thorn', 134, 'g');
X.upOff('west', 40, 's'); X.downOff('west', 80, 'h');
X.upOn('yard', 20, 't'); X.downOn('yard', 100, 'i');
swayAt('shed', 14, 'R', 2, 9, 7);
X.upOff('north', 30, 'u'); X.downOff('north', 90, 'j');
swayAt('fast', 30, 'L', 2, 14, 10);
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

const coaches = n => Array(n).fill('train-coach-teak');
export const layout = {
  runs: [downRun(false), midRun(), upRun(), stand('ashby'), stand('ashbyUp')],
  fast, rejoin, trail,
  stops: [
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashby' },
    { id: 'stop-country-station', name: 'Ashby Vale', type: 'station', serves: ['passenger'], at: 'ashbyUp' },
    { id: 'stop-steampunk-station', name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfield', clearM: 190 },
    { name: 'Thornfield', type: 'station', serves: ['passenger'], at: 'thornfieldUp', lengthM: 80 },
  ],
  trains: [
    { name: 'Down passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: coaches(4), at: 'start', alongM: 60 },
    { name: 'Up passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: coaches(4), at: 'ashbyUp' },
    { name: 'Down passenger', service: 'passenger', locos: ['train-loco-saddle'], rake: coaches(3), at: 'thornfield' },
    { name: 'Up passenger', service: 'passenger', locos: ['train-loco-garratt'], rake: coaches(5), at: 'thornfieldUp' },
  ],
};
