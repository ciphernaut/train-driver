// The player's settings: kept in the browser's local storage, changed on the settings panel
// (src/ui.js). Pure data: the cameras and the input read it every frame.
const KEY = 'train-driver:settings';
export const DEFAULTS = {
  world: '',        // the scene pack chosen on the panel ('' for the usual one): see src/worlds.js
  fly: 25,          // m/s: the free camera's ordinary speed
  sprint: 6,        // times faster when sprinting (and more again high above the ground)
  puckMove: 1,      // 3D mouse: how hard it pushes
  puckTurn: 1,      // 3D mouse: how hard it turns
  invert: false,    // 3D mouse and gamepad: push forward to look up, not down
  // Sound levels, each a share of what src/sound.js would make (1 is all of it, 0 none).
  sndBirds: 1,      // birdsong, heard in and near woods only
  sndWater: 1,      // water lapping and ducks, by a lake
  sndWind: 0.4,     // the wind
  hour: 16.5,       // the time of day the world opens at (and moving it on the panel moves the clock)
  dayMin: 48,       // minutes a whole day takes, the dark hours three times as fast (0: the clock stands still)
  sndHiss: 0.4,     // an engine's steady hiss of steam while it runs (its sigh on stopping is not turned down)
};
let saved = {};
try { saved = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}') || {}; } catch { /* no storage, or nonsense in it */ }
export const settings = { ...DEFAULTS };
for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k] && (typeof saved[k] !== 'number' || Number.isFinite(saved[k]))) settings[k] = saved[k];

export function setSetting(name, value) {
  if (!(name in DEFAULTS)) return;
  settings[name] = value;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: kept for this visit only */ }
}
