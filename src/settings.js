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
  beams: 'each',    // driving lamps: one beam per lamp, or 'one' for all of them
  dayMin: 48,       // minutes a whole day takes, the dark hours three times as fast (0: the clock stands still)
  sndHiss: 0.4,     // an engine's steady hiss of steam while it runs (its sigh on stopping is not turned down)
  voiceProp: 'putter',   // the variant of the continuous voice for the propeller drive (src/voices.js, DRONES)
  voiceTurbine: 'whine', // the variant of the continuous voice for the steam turbine drive (src/voices.js, DRONES)
  signals: 'auto',  // how signals are drawn: 'semaphore', 'lights', or 'auto' for the world's own (src/worlds.js, signalStyle)
  found: '',        // the packs of the engines the player has come upon (a layout's `find`), with commas between: they live on shed from then on
  met: '',          // the packs of the engines the player has had a card for since cards began, in the order got: found or only seen
  improve: '',      // engines that can be improved or have been: <pack>:can or <pack>:done, with commas between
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

const validBeams = mode => mode === 'each' || mode === 'one';
if (!validBeams(settings.beams)) settings.beams = DEFAULTS.beams;
const requestedBeams = new URLSearchParams(globalThis.location?.search || '').get('beams');
export const beamOverride = validBeams(requestedBeams) ? requestedBeams : null;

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

// What the player has found (and may drive), seen and earned: three lists with commas between,
// kept with the settings. ?found=<pack>,..., ?seen=<pack>,... and ?improve=<pack>:can|done,...
// (or =none) say them for this visit: any one of the three speaks for all, one not given counts
// as none, whatever is kept, and nothing marked on such a visit is kept: for checks and stills
// that must come out the same.
const list = text => (text ?? '').split(',').filter(Boolean);
let visit = null;      // the three lists as the address says them, or null: the settings' own
try {
  const asked = new URLSearchParams(globalThis.location?.search || '');
  const [found, seen, improve] = ['found', 'seen', 'improve'].map(name => asked.get(name));
  if (found !== null || seen !== null || improve !== null) {
    const ids = text => (text === 'none' ? [] : list(text));
    visit = { found: ids(found).join(','), met: [...new Set([...ids(found), ...ids(seen)])].join(','), improve: ids(improve).join(',') };
  }
} catch { /* nonsense in the URL */ }
const book = () => visit ?? settings;
const keep = (name, ids) => { if (visit) visit[name] = ids.join(','); else setSetting(name, ids.join(',')); };

/** Has the player found this engine (a pack id)? */
export const hasFound = id => list(book().found).includes(id);
/** Has the player come on this engine at all: found it, or only seen it? */
export const hasMet = id => hasFound(id) || list(book().met).includes(id);
/** The player has seen it but cannot drive it: it has a card, and is not found. */
export function markSeen(id) {
  if (!hasMet(id)) keep('met', [...list(book().met), id]);      // (one already met keeps its place)
}
/** The player has come upon it and may drive it: found, and so met. */
export function markFound(id) {
  if (hasFound(id)) return;
  markSeen(id);
  keep('found', [...list(book().found), id]);
}
/** The engines the player has come upon (pack ids), in the order got, none twice. */
export function gotCards() {
  const met = list(book().met);
  const before = list(book().found).filter(id => !met.includes(id));      // (found before `met` was kept)
  return [...new Set([...before, ...met])];
}

const improvements = () => new Map(list(book().improve).map(entry => /^([^:]+):(can|done)$/.exec(entry)).filter(Boolean).map(m => [m[1], m[2]]));
/** An engine's improvement: 'can' (to be earned), 'done' (earned), or null (none). */
export const improvementOf = id => improvements().get(id) ?? null;
/** Mark an engine's improvement 'can' or 'done'; null takes the mark away, and anything else changes nothing. */
export function setImprovement(id, state) {
  if (!['can', 'done', null].includes(state)) return;
  const marks = improvements();
  if (state === null) marks.delete(id); else marks.set(id, state);
  keep('improve', [...marks].map(([engine, how]) => `${engine}:${how}`));
}

let forgotten = false;
/**
 * Forget everything this game keeps in the browser: the settings, each engine's changed figures
 * and what has been found, seen and earned. Nothing is stored again on this page afterwards: the
 * game is to be started afresh.
 */
export function forgetAll() {
  forgotten = true;
  try {
    const store = globalThis.localStorage, mine = [];
    for (let i = 0; i < (store?.length || 0); i++) { const k = store.key(i); if (k?.startsWith('train-driver:')) mine.push(k); }
    for (const k of mine) store.removeItem(k);
  } catch { /* no storage: nothing was kept */ }
}

export function setSetting(name, value) {
  if (!(name in DEFAULTS) || forgotten) return;
  delete TRY[name];        // choosing in the panel clears the ?try= override for that setting
  settings[name] = value;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(settings)); } catch { /* private window: kept for this visit only */ }
}

/** The settings "Back to defaults" leaves alone: the choice of world and its trains, what the
 *  player has collected, and which changes they have been shown. */
export const NOT_RESET = ['world', 'loco', 'trainCount', 'grow', 'growLong', 'found', 'met', 'improve', 'seen'];
export function resetSettings() {
  for (const [name, value] of Object.entries(DEFAULTS)) if (!NOT_RESET.includes(name)) setSetting(name, value);
}
