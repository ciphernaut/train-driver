// The player's settings: kept in the browser's local storage, changed on the settings panel
// (src/ui.js). Pure data: the cameras and the input read it every frame.
import { DRONES } from './voices.js';

const KEY = 'train-driver:settings';
export const DEFAULTS = {
  world: '',        // the scene pack chosen on the panel ('' for the usual one): see src/worlds.js
  // The first world's trains and size, chosen on the panel (src/worlds.js, `withChoices`): the address still wins.
  loco: '',         // the pack of the engine on the train the cameras open on ('' for the usual one)
  trainCount: 0,    // how many trains run (0 for the usual number)
  grow: '',         // the seed of a bigger world grown from the line ('' for the line as built)
  growLong: 420,    // how many pieces longer that world is
  fly: 25,          // m/s: the free camera's ordinary speed
  sprint: 6,        // times faster when sprinting (and more again high above the ground)
  puckMove: 1,      // 3D mouse: how hard it pushes
  puckTurn: 1,      // 3D mouse: how hard it turns
  invert: false,    // 3D mouse and gamepad: push forward to look up, not down
  // Sound levels, each a share of what src/sound.js would make (1 is all of it, 0 none).
  sndEngine: 1,     // everything a train sounds: exhaust, whistle, wheels, drone
  sndBirds: 1,      // birdsong, heard in and near woods only
  sndWater: 1,      // water lapping and ducks, by a lake
  sndWind: 0.4,     // the wind
  sndWorks: 0.5,    // a works' plant: furnaces roaring, mills clattering, a power station's hum
  hour: 16.5,       // the time of day the world opens at (and moving it on the panel moves the clock)
  dayMin: 48,       // minutes a whole day takes, the dark hours three times as fast (0: the clock stands still)
  sndHiss: 0.4,     // an engine's steady hiss of steam while it runs (its sigh on stopping is not turned down)
  voiceProp: 'putter',   // the variant of the continuous voice for the propeller drive (src/voices.js, DRONES)
  voiceTurbine: 'whine', // the variant of the continuous voice for the steam turbine drive (src/voices.js, DRONES)
  signals: 'auto',  // how signals are drawn: 'semaphore', 'lights', or 'auto' for the world's own (src/worlds.js, signalStyle)
  seen: 0,          // the newest entry of the list of changes this player has been shown (src/changelog.js)
  voiceGyro: 'whirr',  // the variant of the continuous voice for the gyroscope drive (src/voices.js, DRONES)
  voiceAtomic: 'mid',  // the variant of the continuous voice for the atomic drive (src/voices.js, DRONES)
};
let saved = {}, stored = null;
try { stored = globalThis.localStorage?.getItem(KEY) ?? null; saved = JSON.parse(stored || '{}') || {}; } catch { /* no storage, or nonsense in it */ }
/** Nothing was stored: a player who has not been here before (or whose browser keeps nothing). */
export const firstVisit = stored === null;
export const settings = { ...DEFAULTS };
for (const k of Object.keys(DEFAULTS)) if (typeof saved[k] === typeof DEFAULTS[k] && (typeof saved[k] !== 'number' || Number.isFinite(saved[k]))) settings[k] = saved[k];

// A variant to try for this visit only: ?try=<drive>:<variant>[,<drive>:<variant>], read once,
// keyed by setting name and never saved (the player's panel choice rules over it from then on).
const TRY = {};
try {
  const asked = new URLSearchParams(globalThis.location?.search || '').get('try');
  if (asked) for (const one of asked.split(',')) {
    const at = one.indexOf(':');
    if (at <= 0 || at === one.length - 1) continue;      // no drive given, or no variant
    const drive = one.slice(0, at);
    if (!Object.hasOwn(DRONES, drive)) continue;      // only a drive there is, spelled as it is: `Prop` and `PROP` name nothing
    TRY['voice' + drive[0].toUpperCase() + drive.slice(1)] = one.slice(at + 1);
  }
} catch { /* nonsense in the URL */ }

/** The variant of a continuous voice `drive`'s engines will play: what ?try= asks to hear for
 *  this visit, else the player's setting — as written (it may name nothing; droneVariant, in
 *  src/voices.js, resolves it). A drive with no drone has no choice: null. */
export function voiceChoice(drive) {
  if (typeof drive !== 'string' || !Object.hasOwn(DRONES, drive)) return null;
  const key = 'voice' + drive[0].toUpperCase() + drive.slice(1);
  return TRY[key] ?? settings[key];
}

export function setSetting(name, value) {
  if (!(name in DEFAULTS)) return;
  delete TRY[name];        // choosing in the panel clears the ?try= override for that setting
  settings[name] = value;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: kept for this visit only */ }
}
