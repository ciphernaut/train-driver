// A small double line for the route tests: a loop off the outer line with an ore and a coal
// stop, a line of its own that climbs beside the outer line and comes down again, a station on
// the main line, points that lead from the outer line back to the main line, and an ore stop
// on the level top of the raised line.
// Lengths are in S16 pieces; side() fills the gaps between what stands on a straight.
const N = 380, E = 40, corner = 'R144R*8', outer = 'R160R*8';
const s = n => (n ? `S16*${n}` : '');
function side(total, items = [], from = 0) {
  let at = from; const out = [];
  for (const [pos, tok, len] of items) { out.push(s(pos - at), tok); at = pos + len; }
  return [...out, s(total - at)].join(' ');
}
export const TWO_LINES = {
  runs: [
    { pieces: [side(N, [[0, 'S16:start', 1], [20, 'SW144L:xIn', 3], [150, 'S16:station', 1]]), corner, side(E), corner,
      side(N, [[103, 'SW144R@straight:backOut', 3]]), corner, side(E), corner].join(' ') },
    { from: 'xIn.branch', pieces: ['SW144L@branch:xJoin',
      side(N, [[40, 'SW144L:pitIn S16*96 SW144R@straight:pitOut', 102], [150, 'SW144L:upIn S16*186 SW144R@straight:upOut', 192]], 26), outer,
      side(E, [[5, 'S16:eastSide', 1]]), outer, side(N, [[100, 'SW144R:back', 3]]), outer, side(E, [[25, 'S16:westSide', 1]]), outer, side(23)].join(' ') },
    { from: 'pitIn.branch', pieces: 'RS144R S16*30 S16:pitOre S16*30 S16:pitCoal S16*28 RS144L@b' },
    { from: 'upIn.branch', pieces: 'RS144R S16*70^26 S16*20 S16:top S16*19 S16*70^0 RS144L@b' },
  ],
  rejoin: ['back'],
  outerServices: ['ore', 'coal'],
  high: [{ points: ['upIn'], service: 'ore', every: 1 }, { points: ['upIn'], service: 'coal', every: 1 }],
  stops: [
    { name: 'Station', type: 'station', serves: ['passenger'], at: 'station' },
    { name: 'Pit Ore', type: 'depot', serves: ['ore'], at: 'pitOre' },
    { name: 'Pit Coal', type: 'depot', serves: ['coal'], at: 'pitCoal' },
    { name: 'Top', type: 'depot', serves: ['ore'], at: 'top', lengthM: 80 },     // on the raised line, 7.5 m up
  ],
  trains: [
    { name: 'Passenger', service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak', 'train-coach-teak'], at: 'start', alongM: 40 },
    { name: 'Ore', service: 'ore', locos: ['train-loco-garratt'], rake: ['train-wagon-open', 'train-wagon-open', 'train-wagon-open'], at: 'eastSide', alongM: 0 },
    { name: 'Coal', service: 'coal', locos: ['train-loco-saddle'], rake: ['train-wagon-open', 'train-wagon-open'], at: 'westSide', alongM: 0 },
  ],
};
