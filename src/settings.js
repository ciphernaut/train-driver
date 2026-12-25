// The player's settings: kept in the browser's local storage, changed on the settings panel
// (src/ui.js). Pure data: the cameras and the input read it every frame.
const KEY = 'train-driver:settings';
export const DEFAULTS = {
  fly: 25,          // m/s: the free camera's ordinary speed
  sprint: 6,        // times faster when sprinting (and more again high above the ground)
  puckMove: 1,      // 3D mouse: how hard it pushes
  puckTurn: 1,      // 3D mouse: how hard it turns
  invert: false,    // 3D mouse and gamepad: push forward to look up, not down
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
