// A line to couple on (docs/superpowers/plans/2026-12-28-radium-mission-2.md): wagons that stand on
// plain track, picked up and set down. It is no world of the game's: `scene-couple-test.mjs` makes a
// scene pack of it that is in no list. Pure: no three.js, no DOM.
//
//   ├─ start ──────────────── yd ── west ────────── in ── mid ────── east ── stdEnd ─ ch ── four ── fork ── stub ─┤
//           ╞══ y1 ─ yardStem ╱          ├─ siding ╱                              (four rails)       ╲ deep ─┤ (narrow)
//
// West is on the left, and the line is laid from west to east.
//   The main line, buffers to buffers: `start`, `west`, `mid`, `east`.
//   The small yard at `yardStem`: two sidings and no pilot, so that wagons can be taken out of a yard
//     and brought back with nothing else moving in it. A train from the east runs forward into it.
//   The `siding` at the points `in`: laid to be backed into from `mid`.
//   The changer (`ch`), four rails (`four`, `stub`) and the narrow road (`deep`): for wagons of both gauges.
//
// `standing`: a van and an open wagon on the siding, and an open wagon at `west` that is hidden until found.
export const layout = {
  runs: [
    { at: [0, 0, 27], pieces: 'BUF@b S16*3 S16:start S16*30 SW144L@straight:yd S16*39 S16:west S16*20 SW144R@straight:in S16*24 S16:mid S16*70 S16:east S16*8 S16:stdEnd' },
    { from: 'yd.branch', pieces: 'RS144R S16:yardStem S16*12 SW144L:y1 S16*14 BUF' },
    { from: 'y1.branch', pieces: 'RS144R S16*12 BUF' },
    { from: 'in.branch', pieces: 'RS144L S16*10 S16:siding S16*8 BUF' },
    { from: 'stdEnd.b', gauge: 'both', pieces: 'CH16:ch S16*8 S16:four S16*6 SW104L:fork S16*5 S16:stub S16 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*8 S16:deep S16*4 BUF' },
  ],
  legGauge: { 'fork.branch': 'narrow' },
  shunt: { root: 'yardStem', pilot: false },
  stops: [],
  trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], at: 'mid', alongM: 20, waits: true }],
  standing: [
    { at: 'siding', rake: ['train-wagon-van', 'train-wagon-open'], facing: -1 },
    { at: 'west', rake: ['train-wagon-open'], hidden: true },
  ],
};
