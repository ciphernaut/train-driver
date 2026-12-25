// Earth banks under raised track. A layout run marked `bank: true` is carried on an embankment
// where it is above the level, not on the brick viaduct (src/viaduct.js): a flat top under the
// ballast and sides falling at 1 in 1.6 to the ground as it lies there. The viaduct's rules
// for stops hold here too: a stop on the bank leaves a gap for its own model. A bank cannot
// pass over another track or a river: lay a viaduct there.
import * as THREE from 'three';
import { segFrame } from './world.js';
import { locate } from './layout.js';
import { chains, RAISED_STOP_M } from './viaduct.js';

const TOP = 3.2;         // half the width of the top
const SLOPE = 1.6;       // metres out for each metre down
const STEP = 3;          // a cross-section about this often
const BURY = 0.7;        // the foot goes this far into the ground, so no gap shows on rough land

export function buildBanks(net, ground) {
  const group = new THREE.Group();
  const pos = [], col = [], f = {}, o = {};
  const top = new THREE.Color('#5a554e'), gr = ground.grass || { h: 0.27, s: 0.42, l: 0.33 }, grass = new THREE.Color().setHSL(gr.h, gr.s, gr.l * 0.92), c = new THREE.Color();
  const push = (p, k) => { pos.push(p.x, p.y, p.z); col.push(k.r, k.g, k.b); };
  const quad = (a, ka, b, kb, c2, kc, d, kd) => { push(a, ka); push(b, kb); push(c2, kc); push(a, ka); push(c2, kc); push(d, kd); };

  for (const chain of chains(net, seg => seg.bank && Math.max(seg.h0, seg.h1) > 0.2)) {
    const entry = s => { let i = 0; while (i < chain.length - 1 && chain[i + 1].s0 <= s) i++; return chain[i]; };
    const frame = s => { const e = entry(s), d = Math.min(Math.max(s - e.s0, 0), e.seg.len); return segFrame(e.seg, e.dir > 0 ? d : e.seg.len - d, e.dir, f); };
    const gaps = [];
    for (const def of net.layout?.stops || []) {
      if (!net.labels?.[def.at]) continue;
      const loc = locate(net, def.at, def.offsetM || 0), e = chain.find(x => x.seg === loc.seg);
      if (!e) continue;
      const s = e.s0 + (e.dir > 0 ? loc.d : loc.seg.len - loc.d), half = (def.lengthM || RAISED_STOP_M) / 2;
      gaps.push([Math.max(0, s - half), Math.min(chain.total, s + half)]);
    }
    gaps.sort((a, b) => a[0] - b[0]);
    // One cross-section, as a ring of eight points from one toe over the top to the other:
    // toe, foot, half way up, shoulder, and the same back down. The slope eases out at the toe and
    // its colour goes from the land's own at the foot to trodden cinders at the shoulder, with a
    // slow mottle along the bank, so it reads as tipped earth grown over, not a painted wedge.
    const section = s => {
      const { pos: p, side } = frame(s), y = p.y + 0.02, pts = [], cols = [];
      for (const sign of [-1, 1]) {
        let w = TOP, g = y;
        for (let i = 0; i < 3; i++) { g = ground.at(p.x + side.x * sign * w, p.z + side.z * sign * w, o).y; w = TOP + SLOPE * Math.max(0.05, y - g); }
        const land = o.land && o.dry < 1 && o.land.ground ? c.set(o.land.ground[0]).clone() : grass.clone();
        const mottle = 0.93 + 0.09 * Math.sin(s * 0.11 + sign) * Math.cos(s * 0.037 - sign * 2);
        const at = (out, h) => new THREE.Vector3(p.x + side.x * sign * out, h, p.z + side.z * sign * out);
        const toeOut = w + 0.9 * SLOPE + 2.2, toeY = ground.at(p.x + side.x * sign * toeOut, p.z + side.z * sign * toeOut, o).y - BURY;
        const run = [
          [at(toeOut, toeY), land],
          [at(w - 0.5, g + 0.9), land.clone().multiplyScalar(mottle)],
          [at(TOP + (w - TOP) * 0.4, y - (y - g) * 0.4), land.clone().lerp(top, 0.25).multiplyScalar(mottle * 0.94)],
          [at(TOP, y), land.clone().lerp(top, 0.7)],
        ];
        for (const [q, k] of sign < 0 ? run : run.reverse()) { pts.push(q); cols.push(k); }
      }
      return { pts, cols };
    };
    const cap = a => { for (let i = 0; i < 3; i++) quad(a.pts[i], a.cols[i], a.pts[i + 1], a.cols[i + 1], a.pts[6 - i], a.cols[6 - i], a.pts[7 - i], a.cols[7 - i]); };
    let from = 0;
    for (const [g0, g1] of [...gaps, [chain.total, chain.total]]) {
      if (g0 - from > 1) {
        const n = Math.max(1, Math.ceil((g0 - from) / STEP));
        let a = section(from);
        cap(a);
        for (let i = 1; i <= n; i++) {
          const b = section(from + (g0 - from) * i / n);
          for (let k = 0; k < 7; k++) {
            if (k === 3) quad(a.pts[3], top, b.pts[3], top, b.pts[4], top, a.pts[4], top);
            else quad(a.pts[k], a.cols[k], b.pts[k], b.cols[k], b.pts[k + 1], b.cols[k + 1], a.pts[k + 1], a.cols[k + 1]);
          }
          a = b;
        }
        cap(a);
      }
      from = Math.max(from, g1);
    }
  }
  if (!pos.length) return group;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
