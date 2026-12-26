// Closing a line that is not square. A loop of track whose corners are all right angles closes
// by counting pieces; one with sides at odd headings does not, because its sides are not whole
// numbers of studs from each other. This finds whole-stud lengths for a few chosen straights
// so that the end of a run meets the port it is meant to join, to well inside the 0.02 m the
// layout compiler joins at. (The filler straights S8, S4, S2 and S1 make any whole length.)
import { compile } from '../src/layout.js';

/** Pieces for a straight of `studs` studs: as many S16 as go, then fillers. */
export function straight(studs) {
  if (!Number.isInteger(studs) || studs < 0) throw new Error(`a straight of ${studs} studs`);
  const out = [];
  if (studs >= 16) out.push(`S16*${Math.floor(studs / 16)}`);
  for (const n of [8, 4, 2, 1]) if (studs % 16 & n) out.push(`S${n}`);
  return out.join(' ');
}

const key = e => `${e.x.toFixed(2)},${e.y.toFixed(2)}`;
const opens = runs => compile({ runs, stops: [] }, { scale: 1, centre: false }).open;

/**
 * How far the end of the last run is from where it should join, in studs: [dx, dy].
 * `target` is 'label.straight' or 'label.branch' (a port of points laid by an earlier run), or
 * 'start' (the open end of the very first piece: a loop closing on itself). [0, 0] once they join.
 * `ignore` names ports the last run leaves open on purpose (points for a run still to come).
 */
export function gap(runs, target, ignore = []) {
  const before = new Set(opens(runs.slice(0, -1)).map(key)), after = opens(runs);
  const fresh = after.filter(e => !before.has(key(e)));
  const [id, leg] = target.split('.');
  const want = target === 'start' ? after.filter(e => e.seg.i === 0 && e.end === 0) : after.filter(e => e.seg.sw?.id === id && e.seg.leg === leg && e.end === 1);
  const left = e => ignore.some(t => { const [i, l] = t.split('.'); return e.seg.sw?.id === i && e.seg.leg === l && e.end === 1; });
  const end = fresh.filter(e => !want.includes(e) && !left(e));
  if (!want.length && !end.length) return [0, 0];             // already joined
  if (want.length !== 1 || end.length !== 1) throw new Error(`gap to ${target}: ${want.length} such ports open and ${end.length} new loose ends (one of each wanted)`);
  return [want[0].x - end[0].x, want[0].y - end[0].y];
}

/**
 * Whole-stud changes to straights at headings `vars[i].deg` (each within [lo, hi]) that move a
 * run's end by `g` studs, to within `tol`. The first two vars are solved for; the rest are
 * searched over their whole range, so keep those ranges small. Of the answers found, the one
 * that changes least. Throws if there is none: give it another straight at another heading.
 */
export function solve(g, vars, tol = 0.025) {
  const u = vars.map(v => [Math.cos(v.deg * Math.PI / 180), Math.sin(v.deg * Math.PI / 180)]);
  const det = u[0][0] * u[1][1] - u[0][1] * u[1][0];
  if (Math.abs(det) < 1e-6) throw new Error('the first two straights are parallel');
  let best = null;
  const rest = vars.slice(2), d = rest.map(v => v.lo);
  for (;;) {
    let rx = g[0], ry = g[1];
    for (let i = 0; i < rest.length; i++) { rx -= d[i] * u[i + 2][0]; ry -= d[i] * u[i + 2][1]; }
    const a = (rx * u[1][1] - ry * u[1][0]) / det, b = (u[0][0] * ry - u[0][1] * rx) / det;
    for (const ai of [Math.floor(a), Math.ceil(a)]) for (const bi of [Math.floor(b), Math.ceil(b)]) {
      if (ai < vars[0].lo || ai > vars[0].hi || bi < vars[1].lo || bi > vars[1].hi) continue;
      const err = Math.hypot(rx - ai * u[0][0] - bi * u[1][0], ry - ai * u[0][1] - bi * u[1][1]);
      const cost = Math.abs(ai) + Math.abs(bi) + d.reduce((s, x) => s + Math.abs(x), 0);
      if (err < tol && (!best || cost < best.cost)) best = { cost, err, d: [ai, bi, ...d] };
    }
    let i = 0;
    while (i < d.length && ++d[i] > rest[i].hi) { d[i] = rest[i].lo; i++; }
    if (i === d.length) break;
  }
  if (!best) throw new Error(`no whole-stud lengths close a gap of ${g.map(x => x.toFixed(2))} studs`);
  return best;
}

/** Pieces for a straight of any length, to a hundredth of a stud: S16s, with one piece cut to measure (SX) among them. */
export function cut(len) {
  const h = Math.round(len * 100);
  if (!(h >= 0)) throw new Error(`a straight of ${len} studs`);
  const n = Math.floor(h / 1600), r = h - n * 1600;
  if (!r) return n ? `S16*${n}` : '';
  if (n < 2) return `SX${h}`;                 // (the odd length goes in the middle, away from any points)
  const a = Math.floor((n - 1) / 2), b = n - 1 - a;
  return [a ? `S16*${a}` : '', `SX${1600 + r}`, b ? `S16*${b}` : ''].filter(Boolean).join(' ');
}

const rad = d => d * Math.PI / 180;
// Two straights at two headings, cut to measure, close a run exactly (its points' diverging
// routes and running-on curves end at no whole number of studs).
export function exact(obj, [[a, da], [b, db]], runs, target, ignore) { const w = gap(runs(), target, ignore), ua = [Math.cos(rad(da)), Math.sin(rad(da))], ub = [Math.cos(rad(db)), Math.sin(rad(db))], det = ua[0] * ub[1] - ua[1] * ub[0];
  obj[a] += (w[0] * ub[1] - w[1] * ub[0]) / det; obj[b] += (ua[0] * w[1] - ua[1] * w[0]) / det; return { ...obj, err: Math.hypot(...gap(runs(), target, ignore)) };
}
