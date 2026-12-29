// Coupling and meetings, the rules: what a meeting at each speed is, who couples, where wagons may
// be set down and what finds a hidden thing. The yard (src/shunt.js) and the buffers (src/train.js)
// read their figures from here, so one rule serves the yard and the line. Pure: no three.js, no DOM.
import { setFor } from './gauge.js';

/** The figures of a meeting. */
export const MEET = {
  gap: 0.6,        // m, buffers to buffers when coupled: the yard's
  drawUp: 1.6,     // m/s, the pace a train is drawn up at: the yard's draw-up
  easy: 2,         // m/s, the most a quiet coupling is made at: the draw-up reaches a hair over `drawUp`, and this leaves it room
  bump: 4,         // m/s, a meeting faster than this is an accident: the yard's, and the buffers'
  near: 30,        // m, how far off wagons may be for the desk to offer them: the yard's
  drawUpS: 40,     // s, how long a draw-up may last: the yard's
  standOff: 10,    // m, how far short of standing wagons the auto-driver stops: new here, for wagons on plain track
  righted: 90,     // s, how long wagons lie off the road: the yard's
  tell: 0.3,       // m/s, below this a meeting that couples nothing is not told: new here, for wagons on plain track
};

/** How near, in a straight line, a train comes upon a hidden thing, m: new here, for wagons on plain track. */
export const FIND_M = 40;

/**
 * What a meeting at `closing` m/s is, whichever way it is made: 'couple', 'jolt' or 'accident'.
 * With accidents off none is worse than a jolt.
 */
export function meeting(closing, accidents = true) {
  const v = Math.abs(closing);
  if (v <= MEET.easy) return 'couple';
  return v <= MEET.bump || !accidents ? 'jolt' : 'accident';
}

/**
 * Whether two vehicles may couple on the piece of track `seg`: '' or why not. `a` and `b` are
 * { name, couples, can }: `couples` false where the pack says so, `can` the gauges the vehicle at
 * the meeting end can be set to.
 */
export function canCouple(a, b, seg) {
  const loose = [a, b].find(v => v.couples === false);
  if (loose) return `${loose.name} does not couple`;
  const off = [a, b].find(v => setFor(v.can, seg) === null);
  return off ? `${off.name} has no rails there` : '';
}

/**
 * Whether wagons may be set down on these pieces of track: '' or why not, for the first that will
 * not do. It knows nothing of shunting yards: whoever asks, asks the yard first.
 */
export function setDownFault(segs) {
  for (const seg of segs) {
    if (seg.sw) return 'not on points';
    if (seg.changer) return 'not on the gauge changer';
    if (seg.crossing) return 'not on a crossing';
    if (seg.piece === 'TT96' || seg.piece === 'yard') return 'not on a turntable';      // ('yard': an engine shed's table)
  }
  return '';
}

/**
 * Whether a train comes upon one of `places` ([{ x, y, z }]): only a train under the player's hand,
 * not hidden itself, with some vehicle nearer than `reachM` in a straight line. Where the camera
 * is has no part in it.
 */
export function comesUpon(train, places, reachM = FIND_M) {
  if (!train || train.auto || train.hidden) return false;
  return train.vehicles.some(({ position: p }) => places.some(q => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < reachM));
}
