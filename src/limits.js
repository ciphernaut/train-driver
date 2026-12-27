// Speed limits: how fast a curve may be taken, what a lineside board says about it, and where
// the boards stand. Pure: no three.js, no DOM.
//
// The boards follow British steam-age practice: a permanent restriction is marked where it
// begins by cut-out numerals on a post, in miles an hour, in fives. Nothing marks where it
// ends (the driver knows the road); the desk shows the limit in both units.

export const CURVE_PUSH = 2.0;   // sideways acceleration the auto-driver allows on a curve, m/s^2
export const MPH = 2.2369363;    // miles an hour in a metre a second
const SAME = 250;                // a curve this near behind, as slow or slower, has said it already

export const OLD_LIMIT = 4.5;    // m/s (10 mph): all that long-disused track (`seg.old`) is fit for, straight or curved
export const OLD_TIP = 9.5;      // m/s: and at this an engine is off it
/** The speed, m/s, at which this engine comes off disused track: `oldTrack` in its roster entry is how many times the limit it will stand (Gadfly, light and on tyres: 3). */
export const oldTip = engine => (Number.isFinite(engine?.oldTrack) && engine.oldTrack > 0 ? OLD_LIMIT * engine.oldTrack : OLD_TIP);
/** The speed a piece of track may be taken at, m/s: for its curve, for its age, and for the limit its run posts (`seg.limit`); none on plain straight track. */
export const curveLimit = seg => Math.min(seg.k ? Math.sqrt(CURVE_PUSH / Math.abs(seg.k)) : Infinity, seg.old ? OLD_LIMIT : Infinity, seg.limit ?? Infinity);
/** Whether it has any limit of its own. */
export const limited = seg => !!(seg.k || seg.old || seg.limit);

/** What a board says for a limit in m/s: miles an hour, in fives, never more than the limit (5 at least). */
export const boardMph = v => Math.max(5, Math.floor(v * MPH / 5 + 1e-6) * 5);

/** A speed in both units, for the desk: "48 km/h · 30 mph". */
export const bothUnits = v => `${(Math.abs(v) * 3.6).toFixed(0)} km/h · ${(Math.abs(v) * MPH).toFixed(0)} mph`;

/** A board at each way on to a gauge changer, for a driver whose vehicle changes there: 10 km/h, which is 5 on a board. It is advice: the changer limits no train by itself (src/gauge.js). */
export const changerBoards = net => net.segments.filter(seg => seg.changer).flatMap(seg => [{ seg, d: 0, dir: 1, mph: boardMph(10 / 3.6) }, { seg, d: seg.len, dir: -1, mph: boardMph(10 / 3.6) }]);

/**
 * Where the boards stand: one at the way on to each curve slower than `line` m/s, unless a
 * curve as slow or slower lies within 250 m behind (a run of curves has one board, at its
 * start). Wants `seg.fwd` (src/signals.js, `buildBlocks`); track worked both ways has boards
 * facing each way, and yard track has none. Gives [{ seg, d, dir, mph }].
 */
export function speedBoards(net, line = 22) {
  const out = [];
  const board = (seg, dir) => {
    const mph = boardMph(curveLimit(seg));
    for (let at = seg, way = dir, gone = 0; gone < SAME;) {
      const prev = at.ends[way > 0 ? 0 : 1];
      if (!prev.length || prev[0].seg.piece === 'yard') break;      // the end of the line, or off an engine shed's turntable: said afresh
      const c = prev.find(x => x.seg.leg !== 'branch') || prev[0];
      at = c.seg; way = c.end === 1 ? 1 : -1;
      if (at === seg) break;
      if (limited(at) && boardMph(curveLimit(at)) <= mph) return;
      gone += at.len;
    }
    out.push({ seg, d: dir > 0 || seg.piece === 'TTE' ? 0 : seg.len, dir, mph });     // (coming off a turntable: the end away from the pit)
  };
  for (const seg of net.segments) {
    if (!limited(seg) || seg.yard || curveLimit(seg) >= line) continue;
    board(seg, seg.fwd || 1);
    if (seg.both) board(seg, -(seg.fwd || 1));
  }
  return out;
}
