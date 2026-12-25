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
    // One cross-section: [foot, shoulder, shoulder, foot] and the colour of each slope.
    const section = s => {
      const { pos: p, side } = frame(s), y = p.y + 0.02, out = { pts: [], cols: [] };
      for (const sign of [-1, 1]) {
        let w = TOP, g = y;
        for (let i = 0; i < 3; i++) { g = ground.at(p.x + side.x * sign * w, p.z + side.z * sign * w, o).y; w = TOP + SLOPE * Math.max(0.05, y - g); }
        const land = o.land && o.dry < 1 && o.land.ground ? c.set(o.land.ground[0]).clone() : grass;
        const foot = new THREE.Vector3(p.x + side.x * sign * (w + SLOPE * BURY), g - BURY, p.z + side.z * sign * (w + SLOPE * BURY));
        const shoulder = new THREE.Vector3(p.x + side.x * sign * TOP, y, p.z + side.z * sign * TOP);
        if (sign < 0) { out.pts.push(foot, shoulder); out.cols.push(land); } else { out.pts.push(shoulder, foot); out.cols.push(land); }
      }
      return out;
    };
    const cap = a => quad(a.pts[0], a.cols[0], a.pts[1], a.cols[0], a.pts[2], a.cols[1], a.pts[3], a.cols[1]);
    let from = 0;
    for (const [g0, g1] of [...gaps, [chain.total, chain.total]]) {
      if (g0 - from > 1) {
        const n = Math.max(1, Math.ceil((g0 - from) / STEP));
        let a = section(from);
        cap(a);
        for (let i = 1; i <= n; i++) {
          const b = section(from + (g0 - from) * i / n);
          quad(a.pts[0], a.cols[0], b.pts[0], b.cols[0], b.pts[1], b.cols[0], a.pts[1], a.cols[0]);
          quad(a.pts[1], top, b.pts[1], top, b.pts[2], top, a.pts[2], top);
          quad(a.pts[2], a.cols[1], b.pts[2], b.cols[1], b.pts[3], b.cols[1], a.pts[3], a.cols[1]);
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
