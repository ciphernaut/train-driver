// The mine test line: a standard road, a charging road beside a four-rail exchange siding, a gauge
// changer, the way into a mine, a lit first cavern, two junctions, two dead ends and an ore cavern.
// Pure: the tests import it. generators/scene-mine-test.mjs makes it a scene pack.
export const layout = {
  runs: [
    { at: [0, 0, 27], pieces: 'BUF@b S16*3 S16:start S16*6 SW144L:steam S16*2 S16:stdEnd' },
    { from: 'steam.branch', pieces: 'RS144R S16*13 S16:steamRoad S16*4 BUF' },
    { from: 'stdEnd.b', gauge: 'both', pieces: 'CH16:ch S16*4 SW144R:mine S16*5 S16:exchange S16*4 BUF' },
    { from: 'mine.branch', gauge: 'both', pieces: 'RO144R S16*16 S16:mouth S16*4 S16:canary S16*2 S16:railEnd' },
    { from: 'railEnd.b', gauge: 'narrow', pieces: 'S16*2 NSW36L:j1 S16*3 NR36R*2 S16*5 NSW36R:j2 S16*6 S16:ore S16*5 BUF' },
    { from: 'j1.branch', gauge: 'narrow', pieces: 'S16*2 NR36L*2 S16*5 S16:lost BUF' },
    { from: 'j2.branch', gauge: 'narrow', pieces: 'S16*2 NR36R*3 S16*4 S16:worked BUF' },
  ],
  stops: [],
  trains: [{ name: 'Brass Halcyon', service: 'light', locos: ['train-loco-gyro'], rake: [], at: 'start' }],
};
// The hill over the mine. `mine` says it is one, and where its caverns are (generators/INSTRUCTIONS.md).
export const terrain = {
  reliefM: 6, grass: '#78a45b', sizeM: [1000, 1000],
  hills: [{ near: 'j2', alongM: -14, offsetM: 0, radiusM: 150, heightM: 44, mine: { name: 'Test level', caverns: [
    { name: 'first', near: 'canary', alongM: -14, lengthM: 26, halfM: 7, crownM: 9, lamp: true },
    { name: 'ore', near: 'ore', alongM: -14, lengthM: 34, halfM: 9, crownM: 11, glow: '#ffb060' }] } }],
};
