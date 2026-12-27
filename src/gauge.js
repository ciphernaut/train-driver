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
