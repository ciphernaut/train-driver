// The engine shed's geometry (src/yard.js draws it and works it): what a layout's `yard` asks
// for, where the turntable stands, the shed roads round it and where an engine stands on one.
// Lengths in metres unless said, angles in radians, layout coordinates. Pure: no three.js, no DOM.
//
// The turntable takes two labelled TTE pieces: the ends of the roads on and off shed. Where their
// lines cross, the table stands there and the shed roads fan away from the two roads. Where the
// two face each other on one line, 96 studs apart, it is a through shed: the table is midway and
// the fan is on the side away from the line the roads come off.
import { STUD_M, pose } from './layout.js';

export const TABLE_R = 48 * STUD_M;          // half the turntable
export const FAN = 15 * Math.PI / 180;       // between one shed road and the next
const PIT_CLEAR = 3;                         // how near the pit's edge an engine standing on a road may come

/** A layout's `yard` with what it leaves out filled in: today's shed. */
export function shedDef(def) {
  const { arrive, depart, spares, stalls = 6, open = 0, road = 112, roofFrom = 16, look = 'plain', side } = def;
  if (2 * open >= stalls) throw new Error(`yard: ${open} open roads at each end leave none of the ${stalls} under the roof`);
  if (look !== 'plain' && look !== 'works') throw new Error(`yard: no look "${look}"`);
  if (side !== undefined && side !== 'left' && side !== 'right') throw new Error(`yard: side is 'left' or 'right', not "${side}"`);
  return { arrive, depart, spares, stalls, open, road, roofFrom, look, side };
}

// Which side of the road on shed (from its table end, looking at the table) the line it comes off
// is: the first way back along the track that is off that line. 1 left, -1 right, 0 neither.
function lineSide(a) {
  const ux = Math.cos(a.th), uy = Math.sin(a.th), o = {};
  let seg = a.seg, end = 0;                                    // leaving by the end away from the table
  for (let n = 0; n < 200; n++) {
    const on = seg.ends[end][0];
    if (!on) break;
    seg = on.seg; end = 1 - on.end;
    pose(seg, end ? seg.len : 0, o);
    const off = ux * (o.y - a.y) - uy * (o.x - a.x);
    if (Math.abs(off) > 0.5) return Math.sign(off);
  }
  return 0;
}

/**
 * Where a layout's shed stands: { x, y (the middle of the turntable), out (the angle the shed
 * roads fan about), arrive, depart: { seg, x, y, th (heading at the table end, towards the
 * table) }, through }.
 */
export function shedPlace(track, def) {
  const end = label => {
    const item = track.labels[label];
    if (!item || item.id !== 'TTE') throw new Error(`yard: "${label}" is not a TTE piece`);
    const s = item.paths.b[0], p = pose(s, s.len);
    return { seg: s, x: p.x, y: p.y, th: p.th };
  };
  const a = end(def.arrive), b = end(def.depart);
  const ux = Math.cos(a.th), uy = Math.sin(a.th), vx = Math.cos(b.th), vy = Math.sin(b.th), det = vx * uy - ux * vy;
  if (Math.abs(det) < 0.05) {
    const dx = b.x - a.x, dy = b.y - a.y, along = dx * ux + dy * uy, across = ux * dy - uy * dx;
    if (!(Math.cos(a.th - b.th) < -0.999 && Math.abs(along - 2 * TABLE_R) <= 0.3 && Math.abs(across) <= 0.3)) {
      throw new Error('yard: the two roads neither cross nor face each other');
    }
    const line = def.side ? (def.side === 'left' ? -1 : 1) : lineSide(a);     // `side` names the fan's side: the line is on the other
    if (!line) throw new Error('yard: cannot tell which side of the through road the line is on; say side: \'left\' or \'right\'');
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, out: a.th - line * Math.PI / 2, arrive: a, depart: b, through: true };
  }
  const t = (vx * (b.y - a.y) - vy * (b.x - a.x)) / det, x = a.x + ux * t, y = a.y + uy * t;
  for (const e of [a, b]) if (Math.abs(Math.hypot(x - e.x, y - e.y) - TABLE_R) > 0.3) throw new Error('yard: the roads do not end at the edge of a 96-stud turntable');
  return { x, y, out: Math.atan2(y - (a.y + b.y) / 2, x - (a.x + b.x) / 2), arrive: a, depart: b, through: false };
}

/** The shed roads, fanned about `out`: [{ angle, len, roofed }]; `open` at each end have no roof. */
export function shedRoads(def, out) {
  const { stalls, open, road } = def;
  return Array.from({ length: stalls }, (_, i) => ({ angle: out + (i - (stalls - 1) / 2) * FAN, len: road * STUD_M, roofed: i >= open && i < stalls - open }));
}

/** The order engines take the roads in (road indices). */
export function fillOrder(stalls, open) {
  // Six roads or fewer, all under the roof, keep the order the first shed has always had.
  if (!open && stalls <= 6) return [1, 4, 2, 3, 0, 5].filter(i => i < stalls);
  // Else from the middle outwards, two under the roof then one in the open, by turns.
  const mid = (stalls - 1) / 2;
  const all = [...Array(stalls).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const roofed = all.filter(i => i >= open && i < stalls - open), outside = all.filter(i => !roofed.includes(i));
  const order = [];
  while (roofed.length || outside.length) order.push(...roofed.splice(0, 2), ...outside.splice(0, 1));
  return order;
}

/** How far from the table's middle the middle of an engine stands on a shed road. */
export function parkRho(engineLen, road, def) {
  const half = engineLen / 2;
  if (def.look === 'plain') return TABLE_R + Math.min(def.roofFrom + 2, road.len - 2 - half);   // half in at the door
  if (!road.roofed) return TABLE_R + Math.max(road.len / 2, half + PIT_CLEAR);   // mid-road, unless that is too near the pit
  // Nose 2 m out of the doorway and the rest inside; a long engine comes further out to stop 2 m
  // short of the end of the road, but never nearer the pit than PIT_CLEAR, which wins.
  return TABLE_R + half + Math.max(PIT_CLEAR, Math.min(def.roofFrom - 2, road.len - 2 - engineLen));
}

/** The ground is levelled this far round the turntable. */
export const shedClear = def => TABLE_R + shedDef(def).road * STUD_M + 10;
