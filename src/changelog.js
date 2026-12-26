// What is new: a short list for the player, shown first on the loading screen the first time
// the game is opened after something changed (src/main.js). Hand-kept: a change the player
// would notice gets a line here in the same commit, in the player's words, and the newest entry
// gets a higher `v`. The last `v` a player has seen is kept with their settings (`seen`).
// Pure: no three.js, no DOM.

/** Newest first. `v` rises by one with each entry; an item is one short line. */
export const CHANGES = [
  { v: 3, date: '2026-12-27', items: [
    'Thornfield: a market street by Sedgeby Goods and a working mill by the river',
    'Thornfield: a derelict foundry, shut-up warehouses and small ruins beside the footpaths',
    'Gates and stiles where footpaths go through hedges',
    'Ground of its own under works, inns and ruins, and a grain to all the land',
  ] },
  { v: 2, date: '2026-12-27', items: [
    'Semaphore signals in Thornfield: a level arm is stop, a raised arm clear',
    'At a junction the tallest post is straight on; the lower one stands on the branch side',
    'Ground discs off shed and out of sidings',
    'Speed boards in mph at slow curves; the desk shows km/h and mph and the limit ahead',
    'Settings: Signals chooses semaphores or colour lights',
  ] },
  { v: 1, date: '2026-12-26', items: [
    'This list of what is new, shown once',
    'Tablet, Free view: two fingers slide, a pinch flies, a twist turns, three go up and down',
    'Branch lines curve straight out of their points',
    'Four lines through west of Ashby Vale',
    'Coupled wagons stay coupled at junctions',
    'Footpaths go round the turntable; hedges leave gaps',
    'Three lines abreast share one tunnel mouth',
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
