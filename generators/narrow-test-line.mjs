// A line to see and test the gauges on (docs/superpowers/specs/2026-12-27-narrow-gauge-design.md):
// every kind of track and of rail end, on a few hundred metres. It is no world of the game's:
// `scene-narrow-test.mjs` makes a scene pack of it that is in no list. Pure: no three.js, no DOM.
//
//   buffers, a scrap of four-rail track (`scrap`: its narrow rails end at both ends of it), the
//   standard road (`std`), the changer (`ch`), the four-rail road (`four`), points (`fork`):
//     straight on   four rails to buffers (`stub`)
//     the branch    narrow only, a quarter turn of radius 36 (`bend`) and narrow points (`split`):
//       straight on   `deep`, whose last few metres have standard rails too, to buffers
//       the branch    `spur`, to buffers
//
// The narrow road runs well away before the curve, so that the walls of the tunnel the scene puts
// there stand clear of the other roads.
// It lies 27 degrees off the compass, and its branches leave at angles that are square to nothing.
export const layout = {
  runs: [
    { at: [0, 0, 27], pieces: 'S16:start S16:edge' },
    { from: 'start.a', pieces: 'BUF' },
    { from: 'edge.b', gauge: 'both', pieces: 'S16:scrap S16:scrapEnd' },
    { from: 'scrapEnd.b', pieces: 'S16*2 S16:std S16*13 S16:stdEnd' },
    { from: 'stdEnd.b', gauge: 'both', pieces: 'CH16:ch S16*2 S16:four S16*13 SW104L:fork S16*4 S16:stub S16 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*10 NR36L:bend NR36L*4 S16*3 NSW36R:split S16*3 S16:deep S16*2 S16:deepEnd' },
    { from: 'deepEnd.b', gauge: 'both', pieces: 'S16*2 BUF' },
    { from: 'split.branch', gauge: 'narrow', pieces: 'S16*3 S16:spur S16*2 BUF' },
  ],
  legGauge: { 'fork.branch': 'narrow' },
  stops: [],
  trains: [{ name: 'Brass Halcyon', service: 'light', locos: ['train-loco-gyro'], rake: [], at: 'std' }],
};
