// Three lines abreast for the tests: a down line (laid and worked clockwise), an up line (laid
// and worked the other way round, outermost) and between them a middle line that a train may
// run on either way. Crossovers: `aOut` (down to middle) and `cOut` (up to middle) are `fast`
// points, `bOut` (middle to down, for a train going clockwise) and `dOut` (middle to up, for one
// going the other way) are `rejoin` points, and the far end of each way in is `trail`.
// Places are in S16 pieces along the first long side, from the left; the up line counts from the right.
const N = 200, E = 40, s = n => (n ? `S16*${n}` : '');
function side(total, items = []) {
  let at = 0; const out = [];
  for (const [pos, tok, len] of items) { out.push(s(pos - at), tok); at = pos + len; }
  return [...out, s(total - at)].join(' ');
}
const round = (first, corner) => [first, corner, side(E), corner, side(N), corner, side(E), corner].join(' ');
export const THREE_LINES = {
  runs: [
    { pieces: round(side(N, [[0, 'S16:start', 1], [20, 'SW144L:aOut', 3], [60, 'S16:down', 1], [123, 'SW144R@straight:bJoin', 3]]), 'R144R*8') },
    { at: [0, 16, 0], pieces: round(side(N, [[0, 'S16:mid', 1], [23, 'SW144L@straight:aJoin', 3], [50, 'SW144R@straight:dOut', 3], [74, 'SW144L:cJoin', 3], [120, 'SW144R:bOut', 3]]), 'R160R*8') },
    { at: [16 * 100, 32, 180], pieces: [side(100, [[0, 'S16:up', 1], [20, 'SW144L:cOut', 3], [50, 'SW144R@straight:dJoin', 3]]), 'R176L*8', side(E), 'R176L*8', side(N, [[90, 'S16:upStation', 1]]), 'R176L*8', side(E), 'R176L*8', side(100)].join(' ') },
  ],
  fast: ['aOut', 'cOut'], rejoin: ['bOut', 'dOut'], trail: ['aJoin', 'cJoin', 'bJoin', 'dJoin'],
  stops: [
    { name: 'Down platform', type: 'station', serves: ['passenger'], at: 'down' },
    { name: 'Up platform', type: 'station', serves: ['passenger'], at: 'upStation' },
  ],
};
