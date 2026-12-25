// The worlds the player can choose from on the settings panel, and which one to open. Pure: no
// three.js, no DOM. Any other scene pack still opens with ?scene=<pack id>.
export const WORLDS = [
  { id: 'scene-ashby-vale', name: 'Ashby Vale' },
  { id: 'scene-steelworks', name: 'Corvane Steelworks' },
];

/**
 * The scene pack to open: what the address says (`none` for the plain built-in world), else the
 * world chosen before (`stored`, the `world` setting) if it is still listed, else Ashby Vale.
 */
export function chosenWorld(params, stored) {
  return params.get('scene') || (WORLDS.some(w => w.id === stored) ? stored : WORLDS[0].id);
}

/** The same address without what names a world or a place in one, for opening a newly chosen world. */
export function plainAddress(href) {
  const url = new URL(href);
  for (const name of ['scene', 'world', 'at', 's', 'go']) url.searchParams.delete(name);
  // Commas and colons as they were typed: the other options are lists of names.
  url.search = url.searchParams.toString().replaceAll('%2C', ',').replaceAll('%3A', ':');
  return url.href;
}
