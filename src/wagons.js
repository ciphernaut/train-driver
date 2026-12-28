// Wagons standing on plain track, anywhere but in a worked yard (src/shunt.js has its own).
//
// A cut is a `Train` with no engine, as `Train.split` leaves one. It is `unsignalled`: it asks for
// no block and holds none, which is what lets a train stand in the same section and couple to it.
// It is never one of the game's `trains`, so a train buffered up to it is no clash.
//
// In place of a block it has marks: `seg.wagons` on each piece under it and `block.wagons` on each
// piece's block, Sets of the cuts there (absent or empty where none stand), written only here. They
// are for trains with their own driver, to which a section with wagons in it is to be as good as
// one another train holds; a train under the player's hand is let in as if it were empty.
// The rules of coupling are in src/couple.js.
import * as THREE from 'three';
import { Train } from './train.js';
import { blockFor, carries } from './gauge.js';
import { setDownFault, comesUpon } from './couple.js';

/**
 * The cuts of wagons on a track. `shunt`: the world's yard, if one is worked; `onMeet`: told of a
 * meeting with wagons (nothing calls it yet); `onFound(cut)`: told when a hidden cut is found.
 */
export function buildWagons(track, { shunt = null, onMeet = null, onFound = null } = {}) {
  const group = new THREE.Group(), cuts = [];

  function mark(cut) {
    cut.marks = cut.standsOn();
    for (const seg of cut.marks) { (seg.wagons ??= new Set()).add(cut); const b = blockFor(seg); if (b) (b.wagons ??= new Set()).add(cut); }
  }
  function unmark(cut) {
    for (const seg of cut.marks || []) { seg.wagons?.delete(cut); blockFor(seg)?.wagons?.delete(cut); }
    cut.marks = null;
  }

  /** Take a train that stands on plain track (as `Train.split` leaves one) for a cut of ours; `extra`: what to set on it besides. */
  function adopt(cut, extra = {}) {
    Object.assign(cut, { auto: false, accidents: false, unsignalled: true, service: 'wagons', name: 'wagons', status: 'standing', hidden: false, speed: 0, towedBy: null, ...extra });
    group.add(cut.group);
    cut.update(0);
    cut.status = 'standing';         // (the update writes one of its own)
    mark(cut);
    cuts.push(cut);
    return cut;
  }

  /** Let a cut go: its marks come off and it is ours no more. Its group is left where it is, for the caller. */
  function release(cut) {
    const i = cuts.indexOf(cut);
    if (i >= 0) { unmark(cut); cuts.splice(i, 1); }
    return cut;
  }

  /**
   * Stand vehicles as a cut with its front at `loc` (see layout.js `locate`); `facing` -1: against
   * the way the line is laid there. `gauge`: what each vehicle that can be is set to, where every
   * piece under the cut has rails for it. Throws if wagons may not stand there.
   */
  function stand(vehicles, loc, { facing = 1, hidden = false, gauge = null, name = 'wagons' } = {}) {
    const cut = new Train(track, vehicles, []);
    cut.place(facing < 0 ? { ...loc, dir: -loc.dir } : loc);
    cut._extend();                   // (`place` may leave the route no longer than the piece under the front: the fault is looked for under all of the cut)
    const segs = cut.standsOn(), fault = shunt && segs.some(seg => seg.yard) ? 'the yard has its own' : setDownFault(segs);
    if (fault) throw new Error(`wagons cannot stand there: ${fault}`);
    if (gauge && segs.every(seg => carries(seg, gauge))) {
      for (const { userData: u } of cut.vehicles) if (u.can.includes(gauge)) { u.gauge = gauge; u.strips = null; }
    }
    return adopt(cut, { hidden, name });
  }

  /** What comes upon the cuts, a step of the game at a time: a hidden one is found by a train in the player's hand. */
  function meet(dt, trains) {
    for (const cut of cuts) {
      if (!cut.hidden) continue;
      const places = cut.vehicles.map(v => v.position);
      if (trains.some(t => comesUpon(t, places))) { cut.hidden = false; onFound?.(cut); }
    }
  }

  /** Only a cut off the rails is stepped (it falls, lies and is put back); a standing one has nothing to do. */
  function update(dt) {
    for (const cut of cuts) if (cut.derailed) cut.update(dt);
  }

  return { group, cuts, stand, adopt, release, shown: () => cuts.filter(c => !c.hidden), update, meet };
}
