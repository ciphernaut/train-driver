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
//
// Trains meeting trains are judged here too (`trainsMeet`), and only for one that has passed a signal
// at danger: the signals keep every other train out of another's way.
import * as THREE from 'three';
import { Train } from './train.js';
import { blockFor, carries } from './gauge.js';
import { MEET, meeting, canCouple, setDownFault, comesUpon } from './couple.js';

/** The pieces under a train, and any crossing one of them is part of. */
export const under = t => { const set = new Set(); for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) { set.add(t.path[i].seg); if (t.path[i].seg.crossing) set.add(t.path[i].seg.crossing); } return set; };

/**
 * The cuts of wagons on a track. `shunt`: the world's yard, if one is worked; `onMeet`: told of a
 * meeting with wagons or between trains, { kind, by, into, speed, coupled }, `into` a cut or a train (docs/agents/track.md); `onFound(cut)`: told when a hidden cut is found.
 */
export function buildWagons(track, { shunt = null, onMeet = null, onFound = null } = {}) {
  const group = new THREE.Group(), cuts = [];
  let said = '', drawUp = null;    // a line for the player, read once; the train being drawn up to wagons: { train, left }, seconds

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

  /** The nearest cut beyond one end of a train on its own route, within `reach` metres: { cut, gapM, same }, or null. `way` 1: ahead of its front; -1: behind its tail. */
  function beyond(P, way, reach) {
    const end = way > 0 ? P.s : P.s - P.length;
    let best = null;
    for (let i = P._at(end); i >= 0 && i < P.path.length; i += way) {
      const e = P.path[i];
      if ((way > 0 ? e.s0 - end : end - e.s0 - e.seg.len) > reach) break;
      for (const cut of e.seg.wagons || []) {
        const span = P.spanOf(cut);
        if (!span) continue;
        const gapM = way > 0 ? span.from - end : end - span.to;
        if (gapM > -1 && gapM <= reach && (!best || gapM < best.gapM)) best = { cut, gapM, same: span.same };
      }
    }
    return best;
  }

  /**
   * The wagons a train in the player's hand could be drawn up to: the nearest cut behind its tail,
   * as the points lie, { cut, gapM, way: -1 }, or null. (Nearer than a coupling's length and a
   * little it is buffered up already. Wagons still hidden are not told of.)
   */
  function near(P) {
    if (P.auto || P.derailed || !P.couples || Math.abs(P.speed) > MEET.bump) return null;
    // (The yard's wagons in tow behind the tail: what stands beyond them is not at this train's own coupling.)
    if ((shunt?.towed(P) || []).some(c => { const span = P.spanOf(c); return span && span.to <= P.s - P.length + 1; })) return null;
    const n = beyond(P, -1, MEET.near);
    return n && n.gapM > MEET.gap + 0.35 && !n.cut.derailed && !n.cut.hidden ? { cut: n.cut, gapM: n.gapM, way: -1 } : null;
  }

  /** Draw a train up to the wagons behind it and couple: it creeps there by itself (`meet`). Gives '' or why not. */
  function couple(P) {
    if (!near(P)) return `no wagons within ${MEET.near} m behind the train`;
    drawUp = { train: P, left: MEET.drawUpS };
    return '';
  }

  /** Set down what a train has coupled, where it stands: '' when done, or why not. The yard's wagons in tow first, then what it picked up. */
  function setDown(P) {
    const tows = shunt?.towed(P) || [];
    if (!tows.length && !P.picked) return 'nothing is coupled';
    if (P.derailed) return 'the train is off the rails';
    if (Math.abs(P.speed) > 0.3) return 'stop first';
    // (Set down, it stands: still drifting towards them, or being drawn up to others, it would couple them again at once.)
    const done = () => { P.speed = 0; if (drawUp?.train === P) { drawUp = null; P.throttle = 0; } shunt?.callOff(P); return ''; };
    if (tows.length) {
      const segs = tows.flatMap(c => c.standsOn());
      if (segs.some(seg => seg.yard)) return shunt.setDown(P) || done();   // any of them still in the yard: the yard's rule, and its words
      const fault = setDownFault(segs);
      if (fault) return fault;
      for (const c of shunt.letGo(P)) adopt(c);
      return done();
    }
    const n = P.picked, first = P.vehicles.at(-n).userData, from = P.s - P.length, to = P.s - first.offset + first.length / 2;
    const segs = P.path.filter(e => e.s0 < to && e.s0 + e.seg.len > from).map(e => e.seg);
    if (shunt && segs.some(seg => seg.yard)) return shunt.setDown(P) || done();     // brought into a yard: the yard takes them, or says why not
    const fault = setDownFault(segs);
    if (fault) return fault;
    adopt(P.split(n));
    P.update(0);
    return done();
  }

  /** Trains meeting trains: one that has passed a signal at danger, and whatever it comes up against or is come upon by. */
  function trainsMeet(dt, trains) {
    for (const P of trains) {
      if (!P.danger || P.derailed) continue;
      for (const O of trains) {
        if (O === P || P.derailed) continue;
        const span = P.spanOf(O), out = Math.sin(P.s) > 0 ? 1 : -1;
        const ahead = span && span.from >= P.s - 1, gapM = span && (ahead ? span.from - P.s : P.s - P.length - span.to);
        if (!span || gapM < -1) {
          // Not end to end: across it on a crossing, or side by side at converging points, where the other comes on
          // to this one's road already overlapping it. As it has been: off the rails, and the train struck is not moved.
          const mine = under(P);
          if (Math.abs(P.speed) > 0.5 && [...under(O)].some(seg => mine.has(seg)) && O.vehicles.some(b => P.vehicles.some(a => a.position.distanceTo(b.position) < 7))) {
            const speed = Math.abs(P.speed);
            P.derail(out); if (P.derailed) P.derailed.into = O.name; P.danger = false; P.dangerIn.clear();
            onMeet?.({ kind: 'accident', by: P, into: O, speed, coupled: 0 });
          }
          continue;
        }
        const vO = O.derailed ? 0 : O.speed * (span.same ? 1 : -1), closing = ahead ? P.speed - vO : vO - P.speed;
        if (closing < 0.02 || gapM > MEET.gap + 0.3 + closing * dt) continue;
        const kind = meeting(closing, P.accidents), mine = Math.abs(P.speed) >= Math.abs(vO), by = mine ? P : O, into = mine ? O : P;
        if (kind === 'accident') {
          for (const [t, o, side] of [[P, O, out], [O, P, -out]]) { if (!t.derailed) { t.speed *= 0.4; t.derail(side); } if (t.derailed && !t.derailed.into) t.derailed.into = o.name; }
          P.danger = false; P.dangerIn.clear();
        } else {
          // Buffers meet: whichever was moving closes up to a coupling's length, and both stand.
          const close = THREE.MathUtils.clamp(gapM - MEET.gap, -0.5, 0.5);
          if (mine) P.s += close * (ahead ? 1 : -1); else O.s += close * (ahead ? -1 : 1) * (span.same ? 1 : -1);
          P.speed = 0; P.throttle = 0; if (!O.derailed) O.speed = 0;
          by.update(0);
        }
        if (closing >= MEET.tell) onMeet?.({ kind, by, into, speed: closing, coupled: 0 });
      }
    }
  }

  /** Trains that meet trains (`trainsMeet`), and what comes upon the cuts, a step of the game at a time: a hidden one is found by a train in the player's hand, and one such a train runs into is coupled, stops it, or is thrown off the road with it. */
  function meet(dt, trains) {
    for (const cut of cuts) {
      if (!cut.hidden) continue;
      const places = cut.vehicles.map(v => v.position);
      if (trains.some(t => comesUpon(t, places))) { cut.hidden = false; onFound?.(cut); }
    }
    trainsMeet(dt, trains);
    for (const P of trains) {
      if (drawUp?.train === P) {                   // being drawn up to wagons: the regulator is worked for the player
        drawUp.left -= dt;
        if (P.auto || P.derailed || drawUp.left <= 0) drawUp = null;
        else { P.dir = -1; P.brake = 0; P.throttle = Math.abs(P.speed) < MEET.drawUp ? 0.3 : 0; }
      }
      if (P.auto || P.derailed || P.unsignalled || Math.abs(P.speed) < 0.02) continue;
      // What a train has in tow from a yard goes where it goes: the ends of those cuts meet standing wagons as its own do.
      const way = Math.sign(P.speed), reach = MEET.gap + 0.3 + Math.abs(P.speed) * dt;
      let hit = null, own = false;
      for (const m of [P, ...(shunt?.towed(P) || [])]) {
        const facing = m === P ? 1 : m.way, h = beyond(m, way * facing, reach);
        if (h && (!hit || h.gapM < hit.gapM)) { hit = { ...h, same: h.same === (facing > 0) }; own = m === P; }      // (`same`: as the train itself faces)
      }
      if (!hit) continue;
      const { cut } = hit, v = P.speed, kind = meeting(v, P.accidents);
      let coupled = 0;
      if (kind === 'accident') {
        said = 'Too fast to couple: off the road';
        const out = Math.random() < 0.5 ? 1 : -1;
        P.speed = v * 0.4; P.derail(out);
        if (!cut.derailed) { cut.speed = v * 0.5 * (hit.same ? 1 : -1); cut.derail(-out, false, true); }
        if (cut.derailed) cut.derailed.selfRight = MEET.righted;      // (nobody is sent for wagons; the train waits for the crane like any other)
        if (P.derailed) P.derailed.into = cut.name;
      } else {
        // Buffers meet: the train closes up to a coupling's length and stands.
        P.s += THREE.MathUtils.clamp(hit.gapM - MEET.gap, -0.5, 0.5) * way; P.speed = 0; P.throttle = 0;
        if (drawUp?.train === P) drawUp = null;
        const last = P.vehicles.at(-1).userData, first = (hit.same ? cut.vehicles[0] : cut.vehicles.at(-1)).userData;
        const why = way > 0 || !own || cut.derailed ? null : canCouple({ name: P.name, couples: P.couples, can: last.can }, { name: cut.name, couples: cut.couples, can: first.can }, P.path[P._at(P.s - P.length)].seg);
        if (why) said = why;
        if (why === '') {
          coupled = cut.vehicles.length;
          release(cut);
          if (!hit.same) { cut.vehicles.reverse(); for (const w of cut.vehicles) w.userData.strips = null; }
          P.join(cut); P.picked += coupled;
          said = `Coupled: ${coupled} wagon${coupled === 1 ? '' : 's'}`;
        }
        P.update(0);
      }
      if (coupled || Math.abs(v) >= MEET.tell) onMeet?.({ kind, by: P, into: cut, speed: Math.abs(v), coupled });
    }
  }

  /** Only a cut off the rails is stepped (it falls, lies and is put back, and then stands as before); a standing one has nothing to do. */
  function update(dt) {
    for (const cut of cuts) {
      if (!cut.derailed) continue;
      cut.update(dt);
      if (!cut.derailed) cut.status = 'standing';
    }
  }

  return {
    group, cuts, stand, adopt, release, near, couple, setDown, shown: () => cuts.filter(c => !c.hidden), update, meet,
    /** What to tell the player, once. */
    get said() { const s = said; said = ''; return s; },
  };
}
