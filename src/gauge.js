// Track gauges: which a stretch of track carries. Narrow rails lie inside standard ones on the
// same centre line, so a piece's shape does not depend on gauge. Pure: no three.js, no DOM.
//
// A segment says `gauge: 'narrow' | 'both'`; one that says nothing is standard. A gauge changer's
// segment also says `changer: true`: it carries both, its end 0 is its standard side and its
// end 1 its narrow side.

export const GAUGE_M = { standard: 1.435, narrow: 0.861 };   // rail centre to rail centre, m
export const SLIDE_M = 0.287;                                // how far each wheel moves in

/** What a layout says of a gauge, as a segment holds it: nothing for standard. */
export function runGauge(value) {
  if (value === undefined || value === 'standard') return undefined;
  if (value === 'narrow' || value === 'both') return value;
  throw new Error(`gauge: 'standard', 'narrow' or 'both', not ${JSON.stringify(value)}`);
}

/** The gauges a segment has rails for. */
export const gaugesOf = seg => (seg.gauge === 'both' ? ['standard', 'narrow'] : [seg.gauge || 'standard']);

export const carries = (seg, g) => gaugesOf(seg).includes(g);

/** Track with narrow rails and no standard ones: unsignalled, on a narrower bed and shorter sleepers. */
export const narrowOnly = seg => seg.gauge === 'narrow';

/**
 * The block a train must have to run on to a piece of track: its own, or, for a narrow way through
 * points (or over a crossing) that standard gauge uses too, which has none, that of the points (or
 * the crossing): a train on it is in the way of one on the other. None on unsignalled track.
 */
export const blockFor = seg => seg.block || seg.sw?.block || seg.crossing?.block;

/** The gauges a vehicle can be set to, by its manifest (`train.gaugesM`, rail to rail in metres); one that says nothing is standard only. */
export function canSet(meta) {
  const said = meta?.train?.gaugesM;
  return said ? Object.keys(GAUGE_M).filter(g => said.includes(GAUGE_M[g])) : ['standard'];
}

/** The gauge a vehicle that can be set to `can` takes when it is stood on a segment: standard if it may, or null if there are no rails for it. */
export const setFor = (can, seg) => ['standard', 'narrow'].find(g => can.includes(g) && carries(seg, g)) ?? null;

/** The gauge of a vehicle set to `set` once it has crossed a segment (`dir` +1: end 0 to end 1). Only a changer changes it, and only if it can be both. */
export function across(set, can, seg, dir) {
  if (!seg.changer || can.length < 2) return set;
  return dir > 0 ? 'narrow' : 'standard';
}

export const CHANGER_MAX = 15 / 3.6;    // m/s: a vehicle changing gauge any faster comes off on the changer
export const CHANGER_AUTO = 8 / 3.6;    // m/s: what the auto-driver takes one over at

/**
 * How far a wheel has slid, 0 (standard) to 1 (narrow): that of a vehicle going to be set to `set`,
 * on an axle this far along the strip (0 to 1, from the side it came in by).
 */
export function slideAt(set, along) {
  const k = Math.min(1, Math.max(0, along));
  return set === 'narrow' ? k : 1 - k;
}

/**
 * Where the rails of one gauge end and the track goes on without them: [{ seg, end, gauge }], once
 * for each pair of rails. Not where a changer joins (there the rails are its own to end), nor at an
 * end that joins nothing (buffers).
 */
export function railEnds(net) {
  const out = [];
  for (const seg of net.segments) for (const end of [0, 1]) {
    const on = seg.ends[end];
    if (!on.length || seg.changer || on.some(c => c.seg.changer)) continue;
    for (const gauge of gaugesOf(seg)) {
      if (on.some(c => carries(c.seg, gauge))) continue;
      // The two ways out of a set of points share the rails at the toe: only the first of them says so.
      const abreast = on[0].seg.ends[on[0].end];
      if (abreast.find(c => carries(c.seg, gauge)).seg === seg) out.push({ seg, end, gauge });
    }
  }
  return out;
}

/** Can the breakdown crane, which is standard gauge, come to a train lying on this segment? */
export const craneReaches = seg => carries(seg, 'standard');

/** A vehicle would have been stood where it has no rails: thrown by `Train.place`, and told apart so that the game can leave it out. */
export class NoRails extends Error {
  constructor(id, where) { super(`${id}: no rails of its gauge at ${where}, so it is not stood there`); this.name = 'NoRails'; }
}
