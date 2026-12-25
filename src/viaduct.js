// What holds raised track up. Any stretch of line above the level of the main line (a layout
// gives heights with ^, see layout.js) is carried on a brick viaduct: a deck with parapets, a
// solid wall while the line is low, arches once it is high enough to walk under, and an iron
// girder span wherever a pier would stand on another track. Nothing here is in a layout: it is
// all worked out from the heights and from what the line crosses. Where a stop stands on raised
// track the viaduct leaves a gap as long as the stop (its layout entry's `lengthM`, or 80 m):
// the stop's own model carries the rails there (see RAISED_STOP_M and stops.js).
import * as THREE from 'three';
import { segFrame, sweep, TRACK_Y } from './world.js';
import { locate } from './layout.js';

export const RAISED_STOP_M = 80;   // the gap left for a raised stop whose layout entry gives no lengthM

const RAISED = 0.2;      // track higher than this is on the viaduct
const HALF = 2.9;        // half the width of the deck, outside the parapets
const DECK = 0.9;        // from the foot of the ballast down to the underside of the deck
const BAY = 9.2;         // pier to pier, about
const PIER = 0.9;        // half a pier's length along the line
const ARCH_FROM = 3.4;   // the line is this high before the wall opens into arches
const KEEP = 3.6;        // no pier centre nearer than this to a track passing underneath
const LOOKS = {
  real: { brick: 0x8a4b3c, stone: 0xb9b2a3, iron: 0x2c3338 },
  brick: { brick: 0xa3a8ad, stone: 0xe6e6e6, iron: 0xc63a2b },
};

const isRaised = seg => Math.max(seg.h0, seg.h1) > RAISED && !seg.bank;      // a run marked `bank` stands on earth: src/bank.js

/** Every unbroken stretch of raised track (or of whatever `raised` picks out), as [{ seg, dir, s0 }] in order with a running distance. */
export function chains(net, raised = isRaised) {
  const seen = new Set(), out = [];
  for (const first of net.segments) {
    if (!raised(first) || seen.has(first)) continue;
    // Back to where the raised stretch begins...
    let seg = first, leave = 0;
    for (let n = 0; n < 1e5; n++) {
      const c = seg.ends[leave][0];
      if (!c || !raised(c.seg) || c.seg === first) break;
      seg = c.seg; leave = 1 - c.end;
    }
    // ...then along it to the other end.
    const chain = [];
    let s = 0, enter = leave;
    for (;;) {
      seen.add(seg);
      chain.push({ seg, dir: enter === 0 ? 1 : -1, s0: s });
      s += seg.len;
      const c = seg.ends[1 - enter][0];
      if (!c || !raised(c.seg) || seen.has(c.seg)) break;
      seg = c.seg; enter = c.end;
    }
    out.push(Object.assign(chain, { total: s }));
  }
  return out;
}

export function buildViaduct(net, style = 'real') {
  const look = LOOKS[style] || LOOKS.real, group = new THREE.Group();
  const f = {}, g = {};
  const brick = [], iron = [];           // triangles, and stretches for the girders
  const deckParts = [];
  const quad = (a, b, c, d) => brick.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);

  for (const chain of chains(net)) {
    const own = new Set(chain.map(e => e.seg));
    const entry = s => { let i = 0; while (i < chain.length - 1 && chain[i + 1].s0 <= s) i++; return chain[i]; };
    const frame = (s, out) => { const e = entry(s), d = Math.min(Math.max(s - e.s0, 0), e.seg.len); return segFrame(e.seg, e.dir > 0 ? d : e.seg.len - d, e.dir, out); };
    // The stretch from sa to sb, as parts for sweep().
    const parts = (sa, sb) => chain.flatMap(e => {
      const a = Math.max(sa, e.s0) - e.s0, b = Math.min(sb, e.s0 + e.seg.len) - e.s0;
      return b - a < 1e-3 ? [] : [e.dir > 0 ? { seg: e.seg, d0: a, d1: b } : { seg: e.seg, d0: e.seg.len - b, d1: e.seg.len - a }];
    });

    // Tracks that pass underneath: no pier may stand on them.
    const below = [];
    for (const seg of net.segments) {
      if (own.has(seg)) continue;
      for (let i = 0, n = Math.ceil(seg.len); i <= n; i++) { const p = segFrame(seg, (i / n) * seg.len, 1, g).pos; below.push(p.x, p.y, p.z); }
    }
    const fouls = s => {
      const p = frame(s, f).pos;
      for (let i = 0; i < below.length; i += 3) if (p.y - below[i + 1] > 3 && (below[i] - p.x) ** 2 + (below[i + 2] - p.z) ** 2 < KEEP * KEEP) return true;
      return false;
    };
    // Stops on this stretch: [from, to] along it, left open for the stop's own structure.
    const gaps = [];
    for (const def of net.layout?.stops || []) {
      if (!net.labels?.[def.at]) continue;
      const loc = locate(net, def.at, def.offsetM || 0), e = chain.find(x => x.seg === loc.seg);
      if (!e) continue;
      const s = e.s0 + (e.dir > 0 ? loc.d : loc.seg.len - loc.d), half = (def.lengthM || RAISED_STOP_M) / 2;
      gaps.push([Math.max(0, s - half), Math.min(chain.total, s + half)]);
    }
    gaps.sort((a, b) => a[0] - b[0]);
    const inGap = (a, b) => gaps.some(g => a >= g[0] - 1e-6 && b <= g[1] + 1e-6);
    let from = 0;
    for (const g of [...gaps, [chain.total, chain.total]]) { if (g[0] - from > 1e-3) deckParts.push(...parts(from, g[0])); from = Math.max(from, g[1]); }

    const n = Math.max(1, Math.round(chain.total / BAY)), bay = chain.total / n;
    let piers = [];
    for (let i = 0; i <= n; i++) if (!fouls(i * bay)) piers.push(i * bay);
    if (piers[0] !== 0) piers.unshift(0);
    if (piers.at(-1) !== chain.total) piers.push(chain.total);
    if (gaps.length) piers = [...piers.filter(p => !gaps.some(g => p > g[0] - 2 && p < g[1] + 2)), ...gaps.flat()].sort((a, b) => a - b).filter((p, i, all) => i === 0 || p - all[i - 1] > 1e-6);

    // Stations along the line: [distance, underside of the brickwork there]. Two stations at
    // one distance are a step in the underside (the face of a pier).
    const ground = TRACK_Y - 0.5, under = s => frame(s, f).pos.y - DECK;
    const stations = [[0, ground]];
    const solid = (a, b) => { for (let s = a, m = Math.max(1, Math.ceil((b - a) / 2.3)), i = 1; i <= m; i++) stations.push([a + (b - a) * i / m, ground]); };
    for (let i = 0; i < piers.length - 1; i++) {
      const a = piers[i], b = piers[i + 1], lo = Math.min(under(a), under(b)) + DECK - TRACK_Y;
      const from = a + (i === 0 ? 0 : PIER), to = b - (i === piers.length - 2 ? 0 : PIER);
      if (inGap(a, b)) { stations.push([b, ground]); continue; }
      if (lo < ARCH_FROM || to - from < 3) { solid(a, b); continue; }
      solid(a, from);
      if (b - a > bay * 1.5) {
        // Too wide for an arch (a pier was left out for the track below): open under iron girders.
        stations.push([from, under(from)], [to, under(to)], [to, ground]);
        iron.push(...parts(from - 0.5, to + 0.5));
      } else {
        const half = (to - from) / 2, mid = (from + to) / 2;
        for (let j = 0; j <= 12; j++) {
          const u = -1 + j / 6, s = mid + u * half, crown = under(s) - 0.55;
          const rise = Math.min(half, crown - TRACK_Y - 1.4);
          stations.push([s, crown - rise + rise * Math.sqrt(Math.max(0, 1 - u * u))]);
        }
        stations.push([to, ground]);
      }
      solid(to, b);
    }
    // Faces: both sides from the underside up to the deck, the underside itself, and the steps.
    const at = (s, y, side) => frame(s, f).pos.clone().addScaledVector(f.side, side * HALF).setY(y);
    for (let i = 0; i < stations.length - 1; i++) {
      const [s0, y0] = stations[i], [s1, y1] = stations[i + 1];
      if (s1 - s0 > 1e-6 && inGap(s0, s1)) {            // nothing across a stop: close the wall's two ends
        for (const s of [s0, s1]) quad(at(s, ground, -1), at(s, ground, 1), at(s, under(s) + 0.02, 1), at(s, under(s) + 0.02, -1));
        continue;
      }
      if (s1 - s0 < 1e-6) { if (Math.abs(y1 - y0) > 0.01) quad(at(s0, y0, -1), at(s0, y0, 1), at(s0, y1, 1), at(s0, y1, -1)); continue; }
      const t0 = under(s0) + 0.02, t1 = under(s1) + 0.02;
      for (const side of [-1, 1]) if (t0 - y0 > 0.02 || t1 - y1 > 0.02) quad(at(s0, y0, side), at(s1, y1, side), at(s1, t1, side), at(s0, t0, side));
      if (y0 > ground + 0.01 || y1 > ground + 0.01) quad(at(s0, y0, -1), at(s1, y1, -1), at(s1, y1, 1), at(s0, y0, 1));
    }
  }
  if (!deckParts.length) return group;

  const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
  const add = (geo, color, metal = 0) => {
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat(color));
    m.material.metalness = metal;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(brick, 3));
  add(walls, look.brick);
  // The deck with a parapet each side (the track is laid on top), and a stone coping along each parapet.
  add(sweep(deckParts, [[-HALF, -DECK], [-HALF, 1.15], [-HALF + 0.35, 1.15], [-HALF + 0.35, 0.02], [HALF - 0.35, 0.02], [HALF - 0.35, 1.15], [HALF, 1.15], [HALF, -DECK]], 2, true), look.brick);
  for (const x of [-1, 1]) add(sweep(deckParts, [[x * (HALF + 0.06), 1.15], [x * (HALF + 0.06), 1.29], [x * (HALF - 0.41), 1.29], [x * (HALF - 0.41), 1.15]], 2, true), look.stone);
  if (iron.length) for (const x of [-1, 1]) add(sweep(iron, [[x * HALF, -DECK - 0.75], [x * HALF, 1.5], [x * (HALF + 0.3), 1.5], [x * (HALF + 0.3), -DECK - 0.75]], 2, true), look.iron, 0.4);
  return group;
}
