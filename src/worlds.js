// The worlds the player can choose from on the settings panel, and which one to open. Pure: no
// three.js, no DOM. Any other scene pack still opens with ?scene=<pack id>.
export const WORLDS = [
  { id: 'scene-ashby-vale', name: 'Ashby Vale', signals: 'lights', old: true },
  { id: 'scene-steelworks', name: 'Corvane Steelworks', signals: 'lights' },
  { id: 'scene-thornfield', name: 'Thornfield Main Line', signals: 'semaphore' },
];
// (`old`: a world no longer worked on, shown greyer on the panel: the user, 2026-12-27, of
// Ashby Vale, "to hint at a deprecating feature". `signals`: what its signals are unless the
// player says otherwise.)

export const SIGNAL_STYLES = ['semaphore', 'lights'];
/**
 * How a world's signals are drawn: what the address says (`?signals=`), else the player's
 * setting (`signals`; 'auto' leaves it to the world), else the world's own: colour lights in
 * the steelworks and Ashby Vale, semaphores in Thornfield and anywhere not listed.
 */
export function signalStyle(worldId, setting = 'auto', asked = null) {
  if (SIGNAL_STYLES.includes(asked)) return asked;
  if (SIGNAL_STYLES.includes(setting)) return setting;
  return WORLDS.find(w => w.id === worldId)?.signals || (worldId ? 'semaphore' : 'lights');
}

/** The world a player who has chosen none opens in (the user, 2026-12-26: the newest one). */
export const FIRST_OPENED = 'scene-thornfield';

/**
 * The scene pack to open: what the address says (`none` for the plain built-in world), else the
 * world chosen before (`stored`, the `world` setting) if it is still listed, else Thornfield
 * Main Line. (One that will not load falls back to Ashby Vale: src/main.js.)
 */
export function chosenWorld(params, stored) {
  return params.get('scene') || (WORLDS.some(w => w.id === stored) ? stored : FIRST_OPENED);
}

/**
 * What the player chose on the panel for the first world, put into the address's options where
 * the address itself says nothing: the engine (`loco`), how many trains (`trains`), and a bigger
 * world's seed and length (`world`, `long`). Only in the first world: the others name their own
 * trains and do not grow. Changes `params` and gives it back.
 */
export function withChoices(params, stored = {}, worldId = WORLDS[0].id) {
  if (worldId !== WORLDS[0].id) return params;
  const fill = (name, value) => { if (!params.has(name) && value) params.set(name, String(value)); };
  fill('loco', stored.loco);
  fill('trains', stored.trainCount);
  if (!params.has('world') && stored.grow) { params.set('world', stored.grow); fill('long', stored.growLong); }
  return params;
}

/** The same address without what names a world or a place in one, for opening a newly chosen world
 *  (and without `more`: the options the panel's own choices stand in for, when starting again with those). */
export function plainAddress(href, more = []) {
  const url = new URL(href);
  for (const name of ['scene', 'world', 'at', 's', 'go', ...more]) url.searchParams.delete(name);
  // Commas and colons as they were typed: the other options are lists of names.
  url.search = url.searchParams.toString().replaceAll('%2C', ',').replaceAll('%3A', ':');
  return url.href;
}
