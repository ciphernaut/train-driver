// Thornfield's station on the main line of three: the steampunk station of the first world
// (stop-steampunk-station.mjs, which makes this one from the numbers below) with its train shed
// widened to span all three lines and lengthened from 72 m to 112 m (the user, 2026-12-26: "stretch
// or grow the existing station platform roof to cover 3 tracks ... a bit longer too"). The down
// line is at x = 0 and the middle line at 4.59 m; the up line steps a spacing further out past the
// station (13.77 m), which leaves room for an island platform 5.6 m wide between the middle and up
// lines, reached by an iron footbridge. Every name is invented.
globalThis.STATION = {
  id: 'stop-thornfield-station', name: 'Thornfield station',
  input: 'The same station on a main line of three: its arched iron and glass train shed widened to span all three lines and lengthened, an island platform between the middle and far lines with gas lamps and benches, and an iron lattice footbridge with a copper canopy from the main platform to the island. ',
  centre: 4.55, radius: 11.55, rise: 6.3, half: 56,
  island: { x: 9.18, w: 5.62 },
  maxX: 17, triangles: 30000,
};
await import('./stop-steampunk-station.mjs');
