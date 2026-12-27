// What the engine shed's scenario scripts share (tools/shed-checks/*.js). Each is run inside the
// loaded game, on Thornfield's through shed:
//   PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-thornfield&trains=2' tools/shed-checks/cross.js
// and returns { ok, ... what it saw }. They work the trains as the player's levers do.
import { locate } from '/src/layout.js';
import { Train, loadPackVehicle } from '/src/train.js';

export const game = window.game, yard = game.yard, track = game.track;
export const points = id => track.switches.find(s => s.id === id);
const shedIn = points('shedIn'), shedOut = points('shedOut');
export const watch = { angles: new Set(), engineWhileHeld: 0, jobWhileHeld: 0, wrecks: new Set(), t: 0 };

/** Stand a train on the south line, its front `short` metres before the points of the road on shed. */
export function stand(t, short) {
  for (const b of [...t.owned, ...t.claims]) if (b.owner === t) b.owner = null;
  t.owned.clear(); t.claims.clear();
  Object.assign(t, { speed: 0, dwell: 0, served: null, throttle: 0, brake: 1, dir: 1, auto: false });
  const loc = locate(track, 'shedIn');
  t.place(loc); t.s = 0; t._extend();
  t.s = -short; t._extend(); t.reroute();
  t.update(0);
}
/** Throw the points of the road on shed (`branch`, or `auto`: back to the trains) as the button does. */
export function set(mode) { shedIn.mode = mode; for (const t of game.trains) t.reroute(); }
/** More wagons behind a train. */
export async function lengthen(t, n) {
  const vs = [];
  for (let i = 0; i < n; i++) vs.push(await loadPackVehicle(['train-wagon-van', 'train-wagon-open'][i % 2]));
  t.join(new Train(track, vs, []));
}
/**
 * Run the game until `done()` or for `max` seconds: true if it came about. `v`: hand the train
 * `t` the regulator and brake that keep it at that speed (0: brake to a stand; left out: nobody touches it).
 */
export function run(max, done, t = null, v = 0) {
  for (let left = max; left > 0; left -= 0.25) {
    if (done?.()) return true;
    if (t && !t.auto) { t.throttle = v && t.speed < v ? 0.35 : 0; t.brake = !v ? 1 : t.speed > v + 0.3 ? 0.4 : 0; }
    game.run(0.25); watch.t += 0.25;
    if (yard.held) {
      watch.angles.add(+yard.table.angle.toFixed(5));
      if (yard.table.engine) watch.engineWhileHeld++;
      if (yard.job) watch.jobWhileHeld++;
    }
    for (const w of game.trains) if (w.derailed) watch.wrecks.add(w.name);
  }
  return !!done?.();
}
const on = (t, seg) => { for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) if (t.path[i].seg === seg) return true; return false; };
export const onTable = t => on(t, yard.table.seg);
/** The whole train is over the points of the road off shed and on the south line. */
export const away = t => t.path.some(e => e.seg.sw === shedOut && e.seg.leg === 'branch' && t.s - t.length > e.s0 + e.seg.len);
export const past = t => !t.occupies(shedIn) && t.path.some(e => e.seg.sw === shedIn && e.s0 + e.seg.len < t.s - t.length);
/** The disc at the end of the road on shed. */
export const disc = () => { const s = yard.at.arrive.seg.sig; return s ? (s.clear ? 'clear' : 'red') : 'none'; };
/** An engine called off shed, once it is out on the line and the shed's work with it is done; `left` says whether it came. */
export function callOut(eng) { yard.call(eng); return run(400, () => yard.out.includes(eng) && !yard.job); }
/** The shed at rest: nothing in hand, and the table lined up. */
export const atRest = () => run(300, () => !yard.job && yard.lined);
/** How far the front of a train is short of the pit's edge, m (null: the road on shed is not on its route). */
export const short = t => { const e = t.path.find(p => p.seg === yard.at.arrive.seg); return e ? e.s0 + e.seg.len - t.s : null; };
export const facts = () => ({ clashes: game.clashes, wrecks: [...watch.wrecks], anglesWhileHeld: watch.angles.size, jobWhileHeld: watch.jobWhileHeld, engineWhileHeld: watch.engineWhileHeld, seconds: watch.t });
export const clean = () => !game.clashes && !watch.wrecks.size && watch.angles.size === 1 && !watch.jobWhileHeld && !watch.engineWhileHeld;
