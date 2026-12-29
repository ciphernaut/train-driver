// What is new: a short list for the player, shown first on the loading screen the first time
// the game is opened after something changed (src/main.js). Hand-kept: a change the player
// would notice goes in here in the same commit, and the newest entry gets a higher `v`. The
// last `v` a player has seen is kept with their settings (`seen`). Pure: no three.js, no DOM.
//
// Keep it a summary (the user, 2026-12-27: "less individual details, e.g. Thornfield: added new
// sites and improved scenery"): one line for each area that changed, three lines an entry at
// most, saying what kind of thing changed and not listing each thing. A further change to an
// area already in the newest entry is folded into its line; the detail belongs in the commit.

/** Newest first. `v` rises by one with each entry; an item is one short line. */
export const CHANGES = [
  { v: 11, date: '2026-12-29', items: [
    'Wagons: set a yard\'s wagons down on the line and pick them up again',
    'Hit a train or a yard\'s wagons too hard and both come off the rails',
    'Hidden engines are found by driving up to them, not by the camera',
  ] },
  { v: 10, date: '2026-12-29', items: [
    "Night: engines light the line with their own lamps. Some are dark",
  ] },
  { v: 9, date: '2026-12-28', items: [
    'Settings: Back to defaults no longer forgets the engines you found',
    'Cards: a new button shows each engine\'s card; turn it over to tune it',
  ] },
  { v: 8, date: '2026-12-28', items: [
    'Brass Halcyon now runs on four wheels, and gives off no smoke',
  ] },
  { v: 7, date: '2026-12-27', items: [
    'Thornfield: a new roundhouse, room for eleven engines, lit at night',
    'Some stand outside; trains may cross the table, which waits for them',
    'A train passing the turntable\'s signal at danger comes off at the pit',
  ] },
  { v: 6, date: '2026-12-27', items: [
    'Derailments are small now; only a real smash is a wreck',
    'Old Samson has a rocket, comes right up, and says how long he\'ll be',
    'Rail explorers: press I to put yours back on the rails',
  ] },
  { v: 5, date: '2026-12-27', items: [
    'Rail explorers: Gadfly, and one more hidden somewhere to be found',
    'Your train\'s head lamp lights the line at night',
    'Settings: Amnesia forgets everything and starts a new game',
  ] },
  { v: 4, date: '2026-12-27', items: [
    'Thornfield: a disused line to explore, through the old foundry',
    'Held at a red: the desk says by whom; Z passes it at your risk',
  ] },
  { v: 3, date: '2026-12-27', items: [
    'Thornfield: new sites to find and improved scenery',
  ] },
  { v: 2, date: '2026-12-27', items: [
    'Semaphore signals and speed boards',
    'Driver\'s desk shows km/h and mph',
  ] },
  { v: 1, date: '2026-12-26', items: [
    'This list of what is new',
    'Tablet: better touch gestures in the Free view',
    'Thornfield: smoother junctions and assorted fixes',
  ] },
];

export const LATEST = CHANGES.reduce((m, c) => Math.max(m, c.v), 0);

/**
 * What to show a player who last saw version `seen`: { items, more }. Nothing for a first visit
 * (`first`: there is no "since last time") or when nothing is newer. At most `max` lines, the
 * newest first; `more` is how many were left off.
 */
export function news(seen, first = false, max = 8) {
  if (first) return { items: [], more: 0 };
  const all = [...CHANGES].sort((a, b) => b.v - a.v).filter(c => c.v > (Number(seen) || 0)).flatMap(c => c.items);
  return { items: all.slice(0, max), more: Math.max(0, all.length - max) };
}
