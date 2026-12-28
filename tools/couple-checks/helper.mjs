// What the scripts that work wagons on plain track share (tools/couple-checks/*.js). Each is run
// inside the loaded game, on the coupling test line:
//   PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/couple.js
// and returns { ok, failed, ... what it saw }. They work the train as the player's levers do.
import * as THREE from 'three';
import { locate } from '/src/layout.js';
import { buildPackVehicle } from '/src/train.js';

export { locate };
export const game = window.game;
/** A vehicle with nothing to see: its length, and the gauges it can be set to (none said: standard only). */
export const standIn = (lengthM, gaugesM) => buildPackVehicle({ id: 'check-stand-in', kind: 'train', train: { lengthM, ...(gaugesM && { gaugesM }) } }, new THREE.Group());
/** Wait for frames to be drawn: before anything is read after the page loads, and after every game.run. (The desk is redrawn every sixth.) */
export const frames = (n = 8) => new Promise(done => { const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done()); tick(); });
/** Set points by hand, as the lever does. */
export function points(id, mode) { game.track.switches.find(s => s.id === id).mode = mode; for (const t of game.trains) t.reroute(); }
/** Drive train `t` by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds: true if it came about. */
export function drive(t, v, max, done) {
  Object.assign(t, { auto: false, dir: v < 0 ? -1 : 1, brake: 0 });
  for (let left = max; left > 0; left -= 0.25) {
    if (done()) return true;
    t.throttle = Math.abs(t.speed) < Math.abs(v) ? 0.4 : 0;
    game.run(0.25);
  }
  return !!done();
}
/** Brake to a stand. */
export function halt(t) { t.throttle = 0; t.brake = 1; game.run(10); }
/** Collect what went wrong: want(ok, what) notes `what` when `ok` is false. */
export function checks() { const failed = []; return { failed, want: (ok, what) => { if (!ok) failed.push(what); } }; }
