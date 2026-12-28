// Procedural stand-in world: the line (laid out from L-gauge pieces, see layout.js) through
// rolling ground. All units are metres. Generated scenery packs will replace the ground later;
// the track and the way things ride on it stay.
import * as THREE from 'three';
import { compile, pose, locate, DEFAULT_LAYOUT, lapOf } from './layout.js';
import { buildViaduct } from './viaduct.js';
import { GAUGE_M, SLIDE_M, gaugesOf, carries, narrowOnly, railEnds } from './gauge.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const GAUGE = GAUGE_M.standard;
export const RAIL_TOP = 0.35; // rail head height above the track centreline
export const TRACK_Y = 6;     // the level of the main line and of the ground under every track; raised track stands on a viaduct
const WATER_DROP = 0.35;      // a lake's surface lies this far below the level of its banks
// A scene's own hills (terrain.hills) are not levelled for the line: it goes through them in a
// cutting, and in a tunnel where the hill stands more than COVER above the rails.
export const CUT_FLOOR = 5.5; // a cutting is level this far either side of a track, m
export const CUT_SLOPE = 1.2; // and its sides then climb 1 m in this many
// A scene's rivers (terrain.rivers) run in a channel of their own making, and the line crosses on a bridge (src/bridge.js).
const RIVER_REACH = 140;      // m: a river changes no ground further from its middle than this
const RIVER_BANK = 2.4;       // its banks climb 1 m in this many
const RIVER_UNDER = 3.6;      // where a track crosses, the water is at least this far below the ground the track stands on
export const LID_LAP = 20;    // m a tunnel's roof laps on to the hillside beyond the edge of its cutting
export const COVER = 9;       // m of hill over the track before the cutting is roofed over as a tunnel

function hills(x, z) {
  return 28 * Math.sin(x * 0.0041 + 1.3) * Math.cos(z * 0.0037 - 0.4)
       + 11 * Math.sin(x * 0.011 - z * 0.009)
       + 4 * Math.sin(x * 0.031 + 2.0) * Math.sin(z * 0.027);
}

/** Compile a layout into the network of segments and points that trains run on. */
export function buildTrack(layout = DEFAULT_LAYOUT) {
  const net = compile(layout);
  for (const problem of [...net.open.map(e => `open end at ${e.seg.piece}`), ...net.misses.map(m => `${m.a.seg.piece} and ${m.b.seg.piece} miss by ${m.gapStuds.toFixed(2)} studs`)]) {
    console.warn(`layout: ${problem}`);
  }
  net.layout = layout;
  net.lapM = lapOf(net);         // once round the main line
  return net;
}

const _p = {};
/** Position and orientation at distance d along a segment; dir -1 faces the other way along it. */
export function segFrame(seg, d, dir = 1, out = {}) {
  pose(seg, d, _p);
  out.pos = (out.pos || new THREE.Vector3()).set(_p.x, TRACK_Y + _p.h, -_p.y);
  out.tan = (out.tan || new THREE.Vector3()).set(Math.cos(_p.th) * dir, _p.grade * dir, -Math.sin(_p.th) * dir).normalize();
  out.h = _p.h;                // height above the level of the main line
  out.side = (out.side || new THREE.Vector3()).crossVectors(out.tan, THREE.Object3D.DEFAULT_UP).normalize();
  return out;
}

// --- drawing the track --------------------------------------------------------
// Two looks: 'real' (ballast, timber sleepers, flat-bottom rail) and 'brick' (the L-gauge pieces
// as moulded toy track: studded sleepers, no ballast). Both follow the same network.
export const TRACK_STYLES = ['real', 'brick'];
const STUD = GAUGE / 5;
const BLADE_M = 7;            // length of the moving blades of a set of points
const BLADE_GAP = 0.14;       // how far an open blade stands off its stock rail at the tip
const STOP_HIGH = 0.14;       // how far a rail stop stands above the rail it ends: the other gauge's vehicles pass over it

/** The gauges a set of points gives a choice of way in: only their rails have blades and a crossing. One that goes a single way runs through unbroken. */
const chosenAt = sw => Object.keys(GAUGE_M).filter(g => Object.values(sw.legs).every(leg => carries(leg[0], g)));

/**
 * Sweep a cross-section along stretches of track. parts: [{ seg, d0, d1, shift }] where shift(d)
 * is an extra sideways offset; profile: [[sideways, height], ...] with sideways positive to the
 * right. Each face of the profile gets its own vertices, so edges stay crisp.
 */
export function sweep(parts, profile, step = 2, closed = false) {
  const pos = [], idx = [], f = {};
  const edges = profile.length - (closed ? 0 : 1);
  for (const { seg, d0 = 0, d1 = seg.len, shift } of parts) {
    if (d1 - d0 < 1e-6) continue;
    const count = seg.k === 0 && !shift ? 1 : Math.max(2, Math.ceil((d1 - d0) / step));
    for (let e = 0; e < edges; e++) {
      const [x0, y0] = profile[e], [x1, y1] = profile[(e + 1) % profile.length];
      const base = pos.length / 3;
      for (let i = 0; i <= count; i++) {
        const d = d0 + (i / count) * (d1 - d0), o = shift ? shift(d) : 0;
        segFrame(seg, d, 1, f);
        pos.push(f.pos.x + f.side.x * (x0 + o), f.pos.y + y0, f.pos.z + f.side.z * (x0 + o),
                 f.pos.x + f.side.x * (x1 + o), f.pos.y + y1, f.pos.z + f.side.z * (x1 + o));
      }
      for (let i = 0; i < count; i++) {
        const a = base + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Rail cross-sections about the rail's own centre line, heights above the track datum.
const RAIL = {
  real: [[-0.075, 0.22], [-0.075, 0.236], [-0.011, 0.252], [-0.011, 0.312], [-0.036, 0.318], [-0.036, RAIL_TOP],
         [0.036, RAIL_TOP], [0.036, 0.318], [0.011, 0.312], [0.011, 0.252], [0.075, 0.236], [0.075, 0.22]],
  brick: [[-0.06, 0.12], [-0.06, RAIL_TOP], [0.06, RAIL_TOP], [0.06, 0.12]],
};
const at = (profile, c) => profile.map(([x, y]) => [x + c, y]);

/**
 * The stretch of a leg of a set of points from distance a to b from the toe, as sweep parts.
 * `late` keeps a KNOWN FAULT, so that points with no narrow rails on either way look as they always have: each
 * piece of an open blade is shifted as if it began a whole leg further on, so it lies some 0.1 to
 * 0.24 m outside its stock rail instead of inside it. (To right them all, drop `late`.)
 */
function legParts(segs, a, b, shift, late = false) {
  const parts = [], whole = segs.reduce((sum, seg) => sum + seg.len, 0);
  let from = 0;
  for (const seg of segs) {
    const start = from, d0 = Math.max(a - start, 0), d1 = Math.min(b - start, seg.len);
    if (d1 > d0) parts.push({ seg, d0, d1, shift: shift && (d => shift((late ? whole : start) + d)) });
    from += seg.len;
  }
  return parts;
}

const RAILS_SEEN = 1750;      // m: beyond the haze (main.js, the fog ends at 1700) nothing of the line is drawn
const SLEEPERS_SEEN = 520;    // m: a sleeper is under a pixel wide well before this

export function buildTrackMesh(net, style = 'real') {
  const brick = style === 'brick';
  const group = new THREE.Group();
  const f = {}, g = {}, p = new THREE.Vector3();
  const long = brick ? 8 * STUD : 2.5, short = brick ? 6 * STUD : 1.7;      // sleepers: standard, and on narrow-only track
  group.add(buildViaduct(net, style));

  // Narrow points are so short that the ways are still close at the end of the branch: the track
  // beyond it (here, with the points it belongs to) counts as theirs until there is room for a
  // sleeper under each. (Points of standard track are drawn as they always were.)
  const onward = new Map();
  const longOn = seg => (narrowOnly(seg) ? short : long), apart = sw => (longOn(sw.legs.straight[0]) + longOn(sw.legs.branch[0])) / 2 + 0.2;
  // What each set of points needs to know about its own shape.
  for (const sw of net.switches) {
    segFrame(sw.legs.straight[0], 0, 1, g);
    const o = g.pos.clone(), along = g.tan.clone(), right = g.side.clone();
    sw.frame = { o, along, right };
    sw.spread = [];                      // [distance along the straight route, sideways offset, distance along the branch]
    let run = 0;
    sw.branchOn = [...sw.legs.branch];   // the branch and what is drawn with it
    for (const seg of sw.branchOn) {
      const n = Math.ceil(seg.len / 0.25);
      for (let i = 0; i <= n; i++) {
        p.copy(segFrame(seg, (i / n) * seg.len, 1, f).pos).sub(o);
        sw.spread.push([p.dot(along), p.dot(right), run + (i / n) * seg.len]);
      }
      run += seg.len;
      const next = seg.ends[1], on = next.length === 1 && next[0].seg;
      if (seg !== sw.branchOn.at(-1) || !narrowOnly(sw.legs.branch[0]) || !on || on.sw || next[0].end !== 0 || onward.has(on) || Math.abs(sw.spread.at(-1)[1]) >= apart(sw)) continue;
      onward.set(on, sw); sw.branchOn.push(on);
    }
    sw.hand = Math.sign(sw.spread.at(-1)[1]);          // +1: the branch leaves to the right
    sw.offsetAt = u => {
      const s = sw.spread;
      let i = 1;
      while (i < s.length - 1 && s[i][0] < u) i++;
      const [u0, v0] = s[i - 1], [u1, v1] = s[i];
      return u1 === u0 ? v1 : v0 + (v1 - v0) * THREE.MathUtils.clamp((u - u0) / (u1 - u0), 0, 1);
    };
    sw.gauges = chosenAt(sw);
    sw.frogs = Object.fromEntries(sw.gauges.map(k => [k, sw.spread.find(s => Math.abs(s[1]) >= GAUGE_M[k]) || sw.spread.at(-1)]));   // where the inner rails cross
    const shortest = Math.min(...Object.values(sw.legs).map(leg => leg.reduce((sum, s) => sum + s.len, 0)));
    sw.bladeM = shortest < BLADE_M ? shortest * 0.6 : BLADE_M;      // (narrow points are too short for the usual blades)
  }

  // Buffer stops: two raked posts and a beam, at the far end of each BUF piece.
  const red = new THREE.MeshStandardMaterial({ color: brick ? 0xc63a2b : 0x9c2f26, roughness: 0.8 });
  const timber = new THREE.MeshStandardMaterial({ color: brick ? 0x30343a : 0x3b332c, roughness: 0.9 });
  for (const seg of net.segments) {
    if (seg.piece !== 'BUF' || seg.ends[1].length) continue;
    segFrame(seg, seg.len, 1, f);
    const stop = new THREE.Group();
    stop.position.copy(f.pos);
    stop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side));
    const across = GAUGE_M[gaugesOf(seg)[0]];                 // the widest it carries
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, across + 1.265), red);
    beam.position.set(-0.15, RAIL_TOP + 0.75, 0);
    stop.add(beam);
    for (const z of [-across / 2, across / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 0.22), timber);
      post.position.set(0.05, RAIL_TOP + 0.35, z);
      const stay = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.16), timber);
      stay.position.set(0.75, RAIL_TOP + 0.4, z); stay.rotation.z = -0.62;
      stop.add(post, stay);
    }
    stop.traverse(o => { o.castShadow = true; });
    group.add(stop);
  }

  // Rail stops: where one gauge's rails end and the other's go on, a low chock on each of the two.
  // (Seen from the side: up from the rail on the side the vehicles come from, square at the end.)
  const chockSide = new THREE.Shape([[-0.24, 0.22], [-0.24, RAIL_TOP + 0.05], [-0.12, RAIL_TOP + STOP_HIGH], [0, RAIL_TOP + STOP_HIGH], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)));
  const chock = new THREE.ExtrudeGeometry(chockSide, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1);
  for (const { seg, end, gauge } of railEnds(net)) {
    segFrame(seg, end ? seg.len : 0, end ? 1 : -1, f);
    for (const sgn of [-1, 1]) {
      const stop = new THREE.Mesh(chock, red);
      stop.position.copy(f.pos).addScaledVector(f.side, sgn * GAUGE_M[gauge] / 2);
      stop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side));
      stop.castShadow = true;
      group.add(stop);
    }
  }

  // The line is drawn in square patches (like the scenery, scene.js), so that what is out of
  // sight, or too far off to make out, is not drawn: a long line would otherwise cost the same
  // wherever the camera stood. `tiles` is what each patch holds.
  const TILE = 400, tiles = new Map();
  for (const seg of net.segments) {
    if (seg.piece === 'TT96') continue;          // a turntable the player works carries its own track (src/table.js)
    const k = `${Math.floor(seg.x / TILE)},${Math.floor(seg.y / TILE)}`;
    if (!tiles.has(k)) tiles.set(k, { segs: [], far: [], near: [] });
    tiles.get(k).segs.push(seg);
  }
  // Rails. Through points the two inner rails start as blades, drawn separately so they can move.
  const railMat = brick
    ? new THREE.MeshStandardMaterial({ color: 0x59636b, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x5d4a40, roughness: 0.75, metalness: 0.35, side: THREE.DoubleSide });
  const shine = new THREE.MeshStandardMaterial({ color: brick ? 0x8a949c : 0xc4c8cc, roughness: brick ? 0.4 : 0.25, metalness: brick ? 0.3 : 0.9 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 1, side: THREE.DoubleSide });
  const profile = RAIL[brick ? 'brick' : 'real'];
  const top = c => [[c - 0.03, RAIL_TOP + 0.002], [c + 0.03, RAIL_TOP + 0.002]];
  // Sleepers. Through points the two routes share long timbers until they are far enough apart
  // for a sleeper each. Brick track has wide moulded sleepers four studs apart, with studs.
  // Narrow-only track has shorter ones; the narrow rails of four-rail track lie on the standard kind.
  const spacing = brick ? 4 * STUD : 0.65;
  const wide = brick ? 2 * STUD : 0.26;
  const sleeperGeo = new THREE.BoxGeometry(wide, brick ? 0.115 : 0.14, long).translate(0, brick ? 0.0625 : 0.15, 0);
  const sleeperMat = new THREE.MeshStandardMaterial(brick ? { color: 0x59636b, roughness: 0.55, metalness: 0.1 } : { color: 0x4a3a2c, roughness: 1 });
  // Studs: four between the rails and one outside each, in two rows, on every brick sleeper; none where a narrow rail lies.
  const studXs = { standard: [-3.5, -1.5, -0.5, 0.5, 1.5, 3.5], narrow: [-2.5, -0.5, 0.5, 2.5], both: [-3.5, -0.5, 0.5, 3.5] };
  const studZs = [-0.5 * STUD, 0.5 * STUD];
  const studGeo = brick && new THREE.CylinderGeometry(0.3 * STUD, 0.3 * STUD, 0.06, 8, 1).translate(0, 0.15, 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), look = new THREE.Matrix4();
  const size = new THREE.Vector3(1, 1, 1), one = new THREE.Vector3(1, 1, 1), sp = new THREE.Vector3();
  // Long-disused track (a layout run marked `old`; real track only): rails rusted through with
  // no bright top, grey split sleepers askew with one in six gone, the bed sunk and turfed over,
  // and weeds, brambles and the odd sapling in the four-foot.
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x6a3d29, roughness: 0.95, metalness: 0.05, side: THREE.DoubleSide });
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x6d7d4a, roughness: 1, side: THREE.DoubleSide });
  const greyMat = new THREE.MeshStandardMaterial({ color: 0x716a60, roughness: 1 });
  const weedMats = [0x7b8a45, 0x4c6e38, 0xffffff].map((color, k) => new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, vertexColors: k === 2 }));
  // Each a unit high and a unit across, sized where it grows: a tuft of rank grass (blades splayed
  // from one root), a bramble mound, and a sapling (a thin stem under two lumps of leaf).
  const tinted = (geo, hex) => { const g = geo.toNonIndexed(), c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const blade = (lean, turn, h) => new THREE.ConeGeometry(0.11, h, 3).translate(0, h / 2, 0).rotateZ(lean).rotateY(turn);
  const weedGeos = [
    mergeGeometries([blade(0.05, 0, 1), blade(0.5, 0.4, 0.8), blade(0.55, 2.5, 0.85), blade(0.45, 4.4, 0.7), blade(0.9, 1.4, 0.55), blade(0.85, 5.5, 0.5)].map(g => tinted(g, 0xffffff))),
    tinted(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 1.25, 0.8).translate(0, 0.38, 0), 0xffffff),
    mergeGeometries([tinted(new THREE.CylinderGeometry(0.02, 0.045, 0.6, 4).translate(0, 0.3, 0), 0x5b4a3a),
      tinted(new THREE.IcosahedronGeometry(0.5, 0).scale(1, 0.56, 1).rotateY(0.6).translate(0.04, 0.72, 0), 0x55803a),
      tinted(new THREE.IcosahedronGeometry(0.34, 0).scale(1, 0.6, 1).translate(-0.16, 0.48, 0.1), 0x476f33)]),
  ];
  const wild = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  // Where old tracks lie side by side, nothing woody grows from one bed into the next one's rails.
  const oldAt = [];
  if (!brick) for (const seg of net.segments) if (seg.old) for (let d = 0; d <= seg.len; d += 1) { segFrame(seg, d, 1, f); oldAt.push(f.pos.x, f.pos.z); }
  const fouls = v => { for (let i = 0; i < oldAt.length; i += 2) if ((oldAt[i] - v.x) ** 2 + (oldAt[i + 1] - v.z) ** 2 < 2.1) return true; return false; };
  for (const tile of tiles.values()) {
   for (const aged of [false, true]) {
    const segs = tile.segs.filter(seg => (!brick && !!seg.old) === aged);
    if (!segs.length) continue;
    if (!brick) {
      // [half the width at the ground, at the top, the height]: narrow-only track has a bed 3.6 m wide, to go through its own tunnels.
      const beds = [[segs.filter(seg => !narrowOnly(seg)), aged ? [2.3, 1.5, 0.17] : [2.75, 1.75, 0.2]], [segs.filter(narrowOnly), aged ? [1.8, 1.1, 0.17] : [1.8, 1.35, 0.2]]]
        .filter(([on]) => on.length).map(([on, [foot, brow, high]]) => sweep(on.map(seg => ({ seg })), [[-foot, 0.0], [-brow, high], [brow, high], [foot, 0.0]], 2));
      const ballast = new THREE.Mesh(beds.length > 1 ? mergeGeometries(beds) : beds[0], aged ? turfMat : ballastMat);
      ballast.receiveShadow = true;
      tile.far.push(ballast);
    }
    for (const gauge of Object.keys(GAUGE_M)) for (const sgn of [-1, 1]) {
      const half = GAUGE_M[gauge] / 2;
      const parts = segs.filter(seg => carries(seg, gauge)).flatMap(seg => {
        if (!seg.sw?.gauges.includes(gauge)) return [{ seg }];
        // The blade is the straight route's rail on the branch side, and the branch's rail on the other.
        const blade = seg.leg === 'straight' ? sgn === seg.sw.hand : sgn === -seg.sw.hand;
        if (!blade) return [{ seg }];
        const legSegs = seg.sw.legs[seg.leg], before = legSegs.slice(0, legSegs.indexOf(seg)).reduce((a, s) => a + s.len, 0);
        return [{ seg, d0: Math.max(seg.sw.bladeM - before, 0) }];
      });
      if (!parts.length) continue;
      tile.far.push(new THREE.Mesh(sweep(parts, at(profile, sgn * half), 1), aged ? rustMat : railMat));
      if (!aged) tile.far.push(new THREE.Mesh(sweep(parts, top(sgn * half), 1), shine));
    }
    const counts = segs.map(seg => Math.max(1, Math.round(seg.len / spacing))), total = counts.reduce((a, b) => a + b, 0);
    const sleepers = new THREE.InstancedMesh(sleeperGeo, aged ? greyMat : sleeperMat, total);
    const weeds = aged ? weedMats.map((mat, k) => new THREE.InstancedMesh(weedGeos[k], mat, Math.ceil(total * 0.5) + 4)) : [], grown = [0, 0, 0];
    const studs = brick && new THREE.InstancedMesh(studGeo, sleeperMat, total * 12);
    let n = 0, ns = 0;
    segs.forEach((seg, k) => {
      for (let i = 0; i < counts[k]; i++) {
        segFrame(seg, ((i + 0.5) / counts[k]) * seg.len, 1, f);
        p.copy(f.pos);
        const own = longOn(seg);
        size.set(1, 1, own / long);
        const sw = seg.sw || onward.get(seg);
        if (sw) {
          const { o, along, right } = sw.frame;
          let u = g.pos.copy(f.pos).sub(o).dot(along);
          // (Askew beyond a short branch, a sleeper reaches back towards the last long timber: judged by its nearer end.)
          if (!seg.sw) u -= own / 2 * Math.abs(f.tan.dot(right)) + wide / 2;
          const off = sw.offsetAt(u);
          const thru = longOn(sw.legs.straight[0]), away = longOn(sw.legs.branch[0]);
          const shared = Math.abs(off) < apart(sw) && u < sw.spread.at(-1)[0];
          if (seg.leg !== 'straight') { if (shared) continue; }       // the straight route's timber covers it
          else if (shared) {                                          // one long timber under both routes
            const lo = Math.min(-thru / 2, off - away / 2), hi = Math.max(thru / 2, off + away / 2);
            size.z = (hi - lo) / long;
            p.addScaledVector(right, (lo + hi) / 2);
          }
        }
        look.makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side);
        q.setFromRotationMatrix(look);
        if (aged) {
          const r = wild(seg.i, i), r2 = wild(i, seg.i + 7);
          // Something growing here, at two sleepers in five: rank grass between the rails mostly; a bramble
          // mound or, now and then, a sapling, on the edge of the bed where no wheel has to go through its stem.
          if (r2 < 0.42) {
            const kind = r2 < 0.33 ? 0 : r2 < 0.39 ? 1 : 2, tall = kind === 2 ? 1.6 + 2.6 * r : kind === 1 ? 0.35 + 0.4 * r : 0.3 + 0.45 * r, wideW = kind === 2 ? 0.9 + 0.9 * r : kind === 1 ? 0.8 + 0.9 * r : 0.5 + 0.6 * r;
            const out = (wild(i + 3, seg.i) < 0.5 ? -1 : 1) * (kind === 2 ? 1.75 + 0.8 * r : 1.5 + 0.6 * r);
            sp.copy(f.pos).addScaledVector(f.side, kind ? out : (r - 0.5) * 2.6).setY(f.pos.y + (kind ? 0.05 : 0.12));
            // Nothing woody in a set of points, or in the track alongside.
            if (!(kind && (seg.sw || fouls(sp))) && grown[kind] < weeds[kind].count) weeds[kind].setMatrixAt(grown[kind]++, m.compose(sp, q, one.clone().set(wideW, tall, wideW)));
          }
          if (r < 0.16 && !seg.sw) continue;                    // rotted away
          q.multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, (r2 - 0.5) * 0.14));
          p.y -= 0.03 * r;
        }
        sleepers.setMatrixAt(n++, m.compose(p, q, size));
        if (studs) for (const x of studXs[seg.gauge || 'standard']) for (const z of studZs) {
          sp.copy(f.pos).addScaledVector(f.side, x * STUD).addScaledVector(f.tan, z);
          studs.setMatrixAt(ns++, m.compose(sp, q, one));
        }
      }
    });
    sleepers.count = n;
    sleepers.receiveShadow = true;
    tile.near.push(sleepers);
    if (studs) { studs.count = ns; tile.near.push(studs); }
    weeds.forEach((w, k) => { w.count = grown[k]; w.castShadow = true; if (w.count) tile.near.push(w); });
   }
    for (const mesh of [...tile.far, ...tile.near]) {
      if (mesh.isInstancedMesh) mesh.computeBoundingSphere(); else mesh.geometry.computeBoundingSphere();
      group.add(mesh);
    }
    const ball = tile.far[0].isInstancedMesh ? tile.far[0].boundingSphere : tile.far[0].geometry.boundingSphere;
    const all = ball.clone();
    if (tile.segs.some(narrowOnly)) for (const mesh of tile.far) all.union(mesh.geometry.boundingSphere);      // (the first mesh may be of the standard track alone)
    tile.at = all.center; tile.r = all.radius;
  }
  // Check rails opposite the crossing, inside each route's outer rail.
  for (const sw of net.switches) for (const gauge of sw.gauges) {
    const [u, , along] = sw.frogs[gauge], c = GAUGE_M[gauge] / 2 - 0.11, way = 2.6 * sw.bladeM / BLADE_M;
    group.add(new THREE.Mesh(sweep(legParts(sw.legs.straight, u - way, u + way), at(profile, -sw.hand * c), 1), railMat),
              new THREE.Mesh(sweep(legParts(sw.branchOn, along - way, along + way), at(profile, sw.hand * c), 1), railMat));
  }
  // A gauge changer: both pairs of rails run through it. A guide each side runs just inside the
  // wheels, going in with them from the standard rail to the narrow one (over the narrow rail on
  // the way); and outside the rails stands a check rail, higher.
  const changers = net.segments.filter(seg => seg.changer);
  if (changers.length) {
    const dark = new THREE.MeshStandardMaterial({ color: brick ? 0x23282d : 0x2b2e31, roughness: 0.5, metalness: brick ? 0.1 : 0.6 });
    const from = 0.635 - 0.03 - 0.03;      // the guide's middle at the standard end: half its width, and 0.03 m clear, inside the usual wheel's inner face (generators/INSTRUCTIONS.md)
    for (const seg of changers) {
      segFrame(seg, seg.len / 2, 1, f);
      const strip = new THREE.Group();
      strip.position.copy(f.pos);
      strip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.tan, THREE.Object3D.DEFAULT_UP, f.side));
      const bar = (wide, low, high, z, turn = 0) => {
        const o = new THREE.Mesh(new THREE.BoxGeometry(seg.len / Math.cos(turn), high - low, wide), dark);
        o.position.set(0, (low + high) / 2, z);
        o.rotation.y = turn;
        o.castShadow = true;
        strip.add(o);
      };
      for (const sgn of [-1, 1]) {
        bar(0.06, 0.2, RAIL_TOP + 0.05, sgn * (from - SLIDE_M / 2), sgn * Math.atan2(SLIDE_M, seg.len));      // straight, as `slideAt` moves the wheels
        bar(0.09, 0.2, RAIL_TOP + 0.12, sgn * (GAUGE_M.standard / 2 + 0.24));
      }
      group.add(strip);
    }
  }
  for (const sw of net.switches) {
    sw.blades = { style: { profile, top, railMat, shine }, meshes: [] };
    sw.shown = null;
  }
  net.trackGroup = group;
  /** Call before drawing: rails and ballast are drawn as far as the haze lets them be seen, sleepers only near by. */
  group.userData.cull = camera => {
    for (const t of tiles.values()) {
      const d = camera.position.distanceTo(t.at) - t.r;
      for (const mesh of t.far) mesh.visible = d < RAILS_SEEN;
      for (const mesh of t.near) mesh.visible = d < SLEEPERS_SEEN;
    }
  };

  // A lamp beside each set of points shows the route that is set: white for straight on,
  // amber for the diverging route.
  const post = new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8).translate(0, 0.8, 0);
  const lens = new THREE.SphereGeometry(0.24, 12, 8).translate(0, 1.7, 0);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.7 });
  for (const sw of net.switches) {
    segFrame(sw.legs.straight[0], 0, 1, f);
    sw.lamp = new THREE.Mesh(lens, new THREE.MeshStandardMaterial({ roughness: 0.3 }));
    const stand = new THREE.Group();
    stand.add(new THREE.Mesh(post, postMat), sw.lamp);
    stand.position.copy(f.pos).addScaledVector(f.side, -sw.hand * 2.9).y += 0.2;   // on the side the branch does not use
    group.add(stand);
  }
  updatePoints(net);
  return group;
}

/** Make each set of points show its current state: the lamp, and which blade lies against its stock rail. */
export function updatePoints(net) {
  for (const sw of net.switches) {
    if (sw.shown === sw.state || !sw.lamp) continue;
    const colour = sw.state === 'straight' ? 0xf4f4ee : 0xffa51f;
    sw.lamp.material.color.set(colour);
    sw.lamp.material.emissive.set(colour);
    sw.lamp.material.emissiveIntensity = 0.7;
    sw.shown = sw.state;

    // The blade of the route that is set lies closed; the other stands open, clear of its stock
    // rail at the tip and meeting its own rail at the heel.
    const { profile, top, railMat, shine } = sw.blades.style, long = sw.bladeM;
    for (const mesh of sw.blades.meshes) { net.trackGroup.remove(mesh); mesh.geometry.dispose(); }
    sw.blades.meshes = [];
    for (const [leg, side] of [['straight', sw.hand], ['branch', -sw.hand]]) {
      const open = sw.state !== leg;
      const shift = open ? D => -side * BLADE_GAP * (1 - D / long) : null;   // towards the middle of the track
      const parts = legParts(sw.legs[leg], 0, long, shift, !Object.values(sw.legs).flat().some(s => s.gauge));
      for (const half of sw.gauges.map(gauge => GAUGE_M[gauge] / 2)) {
        sw.blades.meshes.push(new THREE.Mesh(sweep(parts, at(profile, side * half), 0.5), railMat),
                              new THREE.Mesh(sweep(parts, top(side * half), 0.5), shine));
      }
    }
    net.trackGroup.add(...sw.blades.meshes);
  }
}

/**
 * The lie of the land: level beside the line and at stops, rolling into hills further off,
 * optionally parcelled into fields. `at(x, z)` answers for any point, so the terrain mesh and
 * the scenery standing on it always agree.
 *   clearings: [{ pos: Vector3, radius, pit }] level, open ground for stations and depots; `pit`: the
 *     land's mesh has a round hole this far across from the middle (whoever asks draws what is in it;
 *     `at` still answers with the ground's level there)
 *   terrain: { reliefM, grass, fields: [colours], fieldSizeM, lakes, forests, towns, hills } from a scene pack (all optional)
 * `mineAt(x, z)` gives the first of `hills` that has a `mine` and whose outline holds the point, or null.
 * A point's answer also says  hill (m of a scene's hill standing here), top (the surface of that
 * hill, were no cutting dug), tunnel (the nearest track is in a tunnel) and under (this spot of
 * the cutting is roofed over: stand things on `top`, not `y`).
 */
export function makeGround(track, clearings = [], terrain = {}, others = []) {
  const samples = [], f = {};
  const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); };
  // Hills of the scene's own: patches like lakes, each a rounded rise of heightM at its middle.
  const mounds = (terrain.hills || []).flatMap((def, n) => { try { return [patch(def, n + 120)]; } catch (e) { console.warn(`terrain: cannot place a hill: ${e.message}`); return []; } });
  const bump = (x, z) => {
    let b = 0;
    for (const h of mounds) {
      const dx = x - h.cx, dz = z - h.cz;
      if (dx * dx + dz * dz > h.r * h.r * 1.7) continue;          // its outline never reaches 1.3 radii
      const w = h.w(x, z);
      if (w < 1) b += h.heightM * (1 - w * w) ** 2;
    }
    return b;
  };
  // `others`: segments of track that is not part of the running lines (yards), levelled the same.
  // The track is sampled more closely through a hill, so the mouths of a tunnel are where they should be.
  const nearHill = [];
  for (const seg of [...track.segments, ...others]) {
    const mid = segFrame(seg, seg.len / 2, 1, f).pos, hilly = mounds.some(h => Math.hypot(h.cx - mid.x, h.cz - mid.z) < h.r * 1.4 + seg.len);
    const n = Math.max(1, Math.round(seg.len / (hilly ? 2 : others.includes(seg) ? 4.5 : 9)));   // yards closer: fences are kept off them by this
    for (let i = 0; i < n; i++) {
      const fr = segFrame(seg, (i / n) * seg.len, 1, f);
      if (hilly) nearHill.push({ i: samples.length / 2, x: fr.pos.x, z: fr.pos.z, tx: fr.tan.x, tz: fr.tan.z });
      samples.push(fr.pos.x, fr.pos.z);
    }
  }
  // Which samples are in a tunnel: the hill stands high enough over the track there.
  const covered = new Uint8Array(samples.length / 2);
  // Tracks abreast (two, or three: a neighbour within 6 m, and one as near beyond it) are judged
  // at the point half way between the outermost, so they go in side by side. (Each judged with
  // its one neighbour, three lines under a hillside at a slant went in 10 m and more apart, and
  // the wall over one mouth stood across the other lines.)
  for (const a of nearHill) {
    const band = [null, null, null, null], best = [1.5, 1.5, 1.5, 1.5];       // the nearest abreast in each place: two to the left, two to the right
    for (const b of nearHill) {
      const dx = b.x - a.x, dz = b.z - a.z, along = Math.abs(dx * a.tx + dz * a.tz), across = dx * a.tz - dz * a.tx, far = Math.abs(across);
      if (far <= 2.5 || far >= 12 || along >= 1.5) continue;
      const k = (across < 0 ? 0 : 2) + (far < 6 ? 0 : 1);
      if (along < best[k]) { best[k] = along; band[k] = across; }
    }
    const lo = band[0] === null ? 0 : band[1] ?? band[0], hi = band[2] === null ? 0 : band[3] ?? band[2], mid = (lo + hi) / 2;
    const x = a.x + a.tz * mid, z = a.z - a.tx * mid;
    // (As the land has it: a hill is pressed flat in the level ground round a stop, and a
    // tunnel judged by the hill as asked for stood with its mouth in a meadow.)
    let open = 1;
    for (const c of clearings) open = Math.min(open, THREE.MathUtils.smoothstep(Math.hypot(c.pos.x - x, c.pos.z - z), c.radius, c.radius + 60));
    covered[a.i] = bump(x, z) * open > COVER ? 1 : 0;
  }
  // The samples in buckets, so the nearest is found by looking round about and not through them all.
  const CELL = 64, cells = new Map(), cellOf = (i, j) => i * 65537 + j;
  for (let i = 0; i < samples.length; i += 2) {
    const k = cellOf(Math.floor(samples[i] / CELL), Math.floor(samples[i + 1] / CELL));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  const relief = (terrain.reliefM ?? 28) / 28;
  const fields = (terrain.fields || []).map(c => new THREE.Color(c));
  const size = terrain.fieldSizeM || 140;
  const grass = terrain.grass ? new THREE.Color(terrain.grass).getHSL({}) : null;

  // Fields are the cells of a grid that is turned and gently bent, so the parcels do not line
  // up with the track. (u, v) are a point's coordinates in that grid, in metres.
  const SU = size, SV = size * 0.8;
  const toGrid = (x, z) => [x * 0.92 + z * 0.39 + 38 * Math.sin(z * 0.006), z * 0.92 - x * 0.39 + 38 * Math.sin(x * 0.005)];
  function fromGrid(u, v) {
    let x = 0, z = 0;
    for (let i = 0; i < 8; i++) {
      const a = u - 38 * Math.sin(z * 0.006), b = v - 38 * Math.sin(x * 0.005);
      x = (0.92 * a - 0.39 * b) / 0.9985; z = (0.39 * a + 0.92 * b) / 0.9985;
    }
    return [x, z];
  }
  const cell = (i, j) => { const h = hash(i, j); return h < 0.3 ? -1 : Math.floor(((h - 0.3) / 0.7) * fields.length); };

  /** Which field a point is in: an index into the field colours, or -1 for plain grass. */
  function fieldAt(x, z) {
    if (!fields.length) return -1;
    const [u, v] = toGrid(x, z);
    return cell(Math.floor(u / SU), Math.floor(v / SV));
  }

  /**
   * Walk the boundaries between fields in steps of `every` metres, calling
   * visit(x, z, yaw, n) for each step that separates two different parcels (n numbers the steps).
   * `share` (0..1) is how many of the boundaries get visited at all.
   */
  function edges(every, share, reach, maxFromTrack, visit) {
    if (!fields.length) return;
    const [reachX, reachZ] = Array.isArray(reach) ? reach : [reach, reach], R = Math.max(reachX, reachZ) * 1.4, g = {};
    let n = 0;
    for (const alongV of [true, false]) {                       // boundaries of constant u, then of constant v
      const [S, T] = alongV ? [SU, SV] : [SV, SU];
      for (let i = Math.ceil(-R / S); i <= R / S; i++) {
        for (let t = -R; t < R; t += every) {
          const j = Math.floor((t + every / 2) / T);
          const [a, b] = alongV ? [cell(i - 1, j), cell(i, j)] : [cell(j, i - 1), cell(j, i)];
          if (a === b || hash(i * 7 + (alongV ? 3 : 11), j) > share) continue;
          const [x0, z0] = alongV ? fromGrid(i * S, t) : fromGrid(t, i * S);
          const [x1, z1] = alongV ? fromGrid(i * S, t + every) : fromGrid(t + every, i * S);
          const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
          if (Math.abs(x) > reachX || Math.abs(z) > reachZ) continue;
          at(x, z, g);
          if (g.dist < 14 || g.dist > maxFromTrack || g.open < 0.6 || g.wet || g.wood || g.town < 1.1 || g.dry < 1.06) continue;   // clear of the line, stops, water, forest, town and other country
          visit(x, z, Math.atan2(x1 - x0, z1 - z0), n++);
        }
      }
    }
  }

  // Lakes and forests are patches with a wavering outline, set out from a place on the line.
  // patch.w(x, z) is 0 at its middle and 1 on its edge.
  function patch(def, n) {
    // Set out from a place on the line, or (a grown world's own, src/grow.js) at a point of the layout's plan.
    let cx, cz;
    if (Array.isArray(def.at)) [cx, cz] = [def.at[0], -def.at[1]];
    else {
      const loc = locate(track, def.near, def.alongM || 0), fr = segFrame(loc.seg, loc.d, loc.dir, {});
      cx = fr.pos.x + fr.side.x * (def.offsetM || 0); cz = fr.pos.z + fr.side.z * (def.offsetM || 0);
    }
    const r = def.radiusM;
    const a = hash(n, 5) * 6.28, b = hash(n, 9) * 6.28;
    const w = (x, z) => {
      const dx = x - cx, dz = z - cz, far = Math.sqrt(dx * dx + dz * dz);
      if (far > r * 2.6) return far / r;            // well outside (over 2 whatever its outline does): no need for the outline
      const th = Math.atan2(dz, dx);
      return far / (r * (1 + 0.17 * Math.sin(3 * th + a) + 0.09 * Math.sin(5 * th + b) + 0.04 * Math.sin(9 * th + a - b)));
    };
    return { ...def, cx, cz, r, w };
  }
  const safe = (list, kind) => (list || []).flatMap((def, n) => {
    try { return [patch(def, n + (kind === 'lake' ? 0 : 40))]; }
    catch (e) { console.warn(`terrain: cannot place a ${kind}: ${e.message}`); return []; }
  });
  const lakes = safe(terrain.lakes, 'lake'), forests = safe(terrain.forests, 'forest');
  // Another kind of country (a grown world's, from a kit): a patch where the scene's grass, fields and trees give way to its own ground.
  const countries = (terrain.countries || []).flatMap((def, n) => { try { return [patch(def, n + 160)]; } catch (e) { console.warn(`terrain: cannot place ${def.kind} country: ${e.message}`); return []; } });
  const towns = (terrain.towns || []).flatMap((def, n) => { try { return [patch(def, n + 80)]; } catch (e) { console.warn(`terrain: cannot place a town: ${e.message}`); return []; } });
  // A lake lies in a hollow: its level is just under the lowest ground round about, and the
  // land within reach is drawn down to meet it.
  for (const lake of lakes) {
    let low = Infinity;
    for (let i = 0; i < 48; i++) {
      const th = i / 48 * 6.283;
      low = Math.min(low, base(lake.cx + Math.cos(th) * lake.r * 1.6, lake.cz + Math.sin(th) * lake.r * 1.6, f).y);
    }
    lake.level = low - 0.6;
    lake.depth = lake.depthM ?? 3;
  }
  // Rivers. Each is a line of points (smoothed, one about every 5 m) with a level at each.
  // Where one starts or ends in a lake the lake takes the river's level.
  const rcells = new Map();
  const rivers = (terrain.rivers || []).flatMap((def, n) => {
    try {
      const raw = (def.points || []).map(([x, y]) => [x, -y]);
      if (raw.length < 2) throw new Error('it needs two points or more');
      const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      let P = [];
      for (let i = 0; i < raw.length - 1; i++) {
        const p0 = raw[Math.max(0, i - 1)], p1 = raw[i], p2 = raw[i + 1], p3 = raw[Math.min(raw.length - 1, i + 2)];
        const steps = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5));
        for (let k = 0; k < steps; k++) P.push(cr(p0[0], p1[0], p2[0], p3[0], k / steps), cr(p0[1], p1[1], p2[1], p3[1], k / steps));
      }
      P.push(...raw.at(-1));
      const count = P.length / 2, hw = (def.widthM ?? 24) / 2, depth = def.depthM ?? 2.2;
      const nat = new Float32Array(count), low = new Float32Array(count).fill(Infinity);
      for (let i = 0; i < count; i++) {
        const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 1), x = P[i * 2], z = P[i * 2 + 1];
        const tx = P[b * 2] - P[a * 2], tz = P[b * 2 + 1] - P[a * 2 + 1], tl = Math.hypot(tx, tz) || 1;
        let lo = Infinity, near = Infinity;
        for (const side of [-1, 0, 1]) { base(x - tz / tl * hw * side, z + tx / tl * hw * side, f); lo = Math.min(lo, f.y); near = Math.min(near, f.dist); }
        lo -= 0.8;
        if (near < 40) low[i] = TRACK_Y - RIVER_UNDER;
        for (const l of lakes) if (l.w(x, z) < 1) lo = l.level;
        nat[i] = lo;
      }
      // The water keeps to the general level of the land it runs through (the mean over 300 m
      // either way), cutting through what stands higher and banked up over what lies lower; it
      // is low enough to be bridged wherever a track is near; and it nowhere slopes more than 1 in 66.
      const L = new Float32Array(count), ds = i => Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]);
      let sum = 0, have = 0;
      for (let i = -60; i < count; i++) {
        if (i + 60 < count) { sum += nat[i + 60]; have++; }
        if (i - 61 >= 0) { sum -= nat[i - 61]; have--; }
        if (i >= 0) L[i] = Math.min(sum / have, low[i]);
      }
      for (let i = 1; i < count; i++) L[i] = Math.min(L[i], L[i - 1] + 0.015 * ds(i));
      for (let i = count - 2; i >= 0; i--) L[i] = Math.min(L[i], L[i + 1] + 0.015 * ds(i + 1));
      for (const l of lakes) for (const i of [0, count - 1]) if (l.w(P[i * 2], P[i * 2 + 1]) < 1) l.level = L[i];
      // Which points are within reach of each bucket of ground.
      const span = Math.ceil(RIVER_REACH / CELL);
      for (let i = 0; i < count; i++) {
        const ci = Math.floor(P[i * 2] / CELL), cj = Math.floor(P[i * 2 + 1] / CELL);
        for (let a = ci - span; a <= ci + span; a++) for (let b = cj - span; b <= cj + span; b++) {
          const k = cellOf(a, b);
          if (!rcells.has(k)) rcells.set(k, []);
          rcells.get(k).push(n, i);
        }
      }
      return [{ P, L, count, hw, depth, n }];
    } catch (e) { console.warn(`terrain: cannot place a river: ${e.message}`); return []; }
  });
  const byN = new Map(rivers.map(rv => [rv.n, rv]));
  /** The nearest river within reach: out.stream is how far its middle is, in half-widths (Infinity if none), and out.flow describes it. */
  function riverAt(x, z, out) {
    out.stream = Infinity;
    const list = rcells.get(cellOf(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return out;
    let best = RIVER_REACH * RIVER_REACH, at = -1, of = null;
    for (let k = 0; k < list.length; k += 2) {
      const rv = byN.get(list[k]), i = list[k + 1], d = (rv.P[i * 2] - x) ** 2 + (rv.P[i * 2 + 1] - z) ** 2;
      if (d < best) { best = d; at = i; of = rv; }
    }
    if (!of) return out;
    // Nearer than the nearest point: somewhere on the two stretches that meet at it.
    let r2 = best, level = of.L[at];
    for (const j of [at - 1, at]) {
      if (j < 0 || j >= of.count - 1) continue;
      const ax = of.P[j * 2], az = of.P[j * 2 + 1], bx = of.P[j * 2 + 2] - ax, bz = of.P[j * 2 + 3] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
      const d = (ax + bx * t - x) ** 2 + (az + bz * t - z) ** 2;
      if (d <= r2) { r2 = d; level = of.L[j] + (of.L[j + 1] - of.L[j]) * t; }
    }
    const flow = out.flow || (out.flow = {});
    flow.r = Math.sqrt(r2); flow.level = level; flow.hw = of.hw; flow.depth = of.depth;
    out.stream = flow.r / of.hw;
    return out;
  }
  /** What covers the ground here, apart from fields: nearness to water and to forest (under 1 is inside). */
  function cover(x, z, out = {}) {
    out.lake = Infinity; out.forest = Infinity; out.town = Infinity; out.at = null; out.dry = Infinity; out.land = null;
    for (const c of countries) { const w = c.w(x, z); if (w < out.dry) { out.dry = w; out.land = c; } }
    out.burgh = null; out.paved = Infinity;      // (paved: the nearest town that paints its ground; one whose `ground` is 'none' only keeps the fields off, and may lie level)
    for (const tn of towns) { const w = tn.w(x, z); if (w < out.town) out.town = w; if (w < out.paved && tn.ground !== 'none') { out.paved = w; out.burgh = tn; } }
    for (const l of lakes) { const w = l.w(x, z); if (w < out.lake) { out.lake = w; out.at = l; } }
    for (const fo of forests) out.forest = Math.min(out.forest, fo.w(x, z));
    return out;
  }

  function at(x, z, out = {}) {
    base(x, z, out);
    cover(x, z, out);
    out.water = null;
    if (out.lake < 1.8) {
      // Never under the track: a lake that reaches the line leaves it on a causeway.
      const l = out.at, keep = THREE.MathUtils.smoothstep(out.dist, 9, 26);
      const k = (1 - THREE.MathUtils.smoothstep(out.lake, 1.05, 1.8)) * keep;
      out.y = THREE.MathUtils.lerp(out.y, l.level, k) - l.depth * (1 - THREE.MathUtils.smoothstep(out.lake, 0.5, 1.05)) * keep;
      if (out.lake < 1) out.water = l.level - WATER_DROP;
    }
    // A river digs its channel wherever it runs, under the track too: the line crosses on a bridge.
    out.gully = false;
    if (rivers.length && riverAt(x, z, out).stream < Infinity) {
      const { r, level, hw, depth } = out.flow;
      const chan = level - depth * (1 - THREE.MathUtils.smoothstep(r, hw * 0.45, hw)) + Math.max(0, r - hw) / RIVER_BANK;
      if (out.y > chan) { out.gully = out.y - chan > 0.5; out.y = chan; }
      else out.y = Math.max(out.y, Math.min(chan, level + 0.5 - Math.max(0, r - hw - 5) / 3));   // carried on a bank over lower ground
      if (r < hw + 1 && out.water == null) out.water = level - WATER_DROP;
    } else out.stream = Infinity;
    out.shore = (out.lake > 0.96 && out.lake < 1.16) || (out.stream > 1 && out.stream < 1.3);
    out.wet = out.lake < 1.16 || out.stream < 1.3;
    out.wood = out.forest < 1;
    out.built = out.town < 1;                  // streets and yards: no fields, hedges or stray trees
    out.arid = out.dry < 1;                    // another country: none of the scene's own scatter, only its kit's
    if (out.wet || out.wood || out.town < 1.1 || out.hill > 0.5 || out.dry < 1.06) out.field = -1;
    return out;
  }

  function base(x, z, out = {}) {
    let best = Infinity, nearest = 0;
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    // Ring by ring outwards; a ring further off than the best so far cannot hold anything nearer.
    for (let ring = 0; ring < 90 && (ring - 1) * CELL < Math.sqrt(best); ring++) {
      for (let i = ci - ring; i <= ci + ring; i++) for (let j = cj - ring; j <= cj + ring; j += (Math.abs(i - ci) === ring ? 1 : 2 * ring || 1)) {
        const list = cells.get(cellOf(i, j));
        if (list) for (const n of list) {
          const d = (samples[n] - x) ** 2 + (samples[n + 1] - z) ** 2;
          if (d < best) { best = d; nearest = n; }
        }
      }
    }
    const d = Math.sqrt(best);
    let flat = 6, open = 1;
    for (const c of clearings) {
      const k = 1 - THREE.MathUtils.smoothstep(Math.hypot(c.pos.x - x, c.pos.z - z), c.radius, c.radius + 60);
      flat = Math.max(flat, 6 + 34 * k);
      open = Math.min(open, 1 - k);
    }
    // 0 on the line and all round a stop (level out to its clearing), 1 in open country
    const t = Math.min(THREE.MathUtils.smoothstep(d, flat, flat + 64), open);
    out.y = THREE.MathUtils.lerp(TRACK_Y, hills(x, z) * relief + 6, t);   // rail-top is RAIL_TOP above this
    // A town marked `level` (a works, a street: something big stood in open country) lies flat
    // at the height the land has at its middle, and the land comes to meet it over 45 m.
    for (const tn of towns) if (tn.level) {
      const k = 1 - THREE.MathUtils.smoothstep(tn.w(x, z), 1, 1 + 45 / tn.r);
      if (k <= 0) continue;
      if (tn.y === undefined) { tn.y = null; tn.y = base(tn.cx, tn.cz, {}).y; }     // (null while it is asked: its own middle is not levelled to itself)
      if (tn.y !== null) out.y = THREE.MathUtils.lerp(out.y, tn.y, k);
    }
    out.dist = d;            // metres to the nearest track
    out.open = open;         // 0 at a stop, 1 away from every stop
    out.field = d > 14 && open > 0.5 ? fieldAt(x, z) : -1;
    // A hill of the scene's own stands on top of that, cut through for the line.
    out.hill = 0; out.top = out.y; out.under = false; out.lid = false; out.skin = false;
    out.tunnel = covered[nearest >> 1] === 1;
    const b = mounds.length ? bump(x, z) * open : 0;
    if (b > 0.01) {
      const side = Math.max(0, d - CUT_FLOOR) / CUT_SLOPE;      // how high a cutting's side has climbed this far out
      out.hill = b;
      out.top = out.y + b;
      out.under = out.tunnel && side < b;                        // in the cutting of a tunnel: roofed over
      // (The roof laps on to the hillside by LID_LAP: the land is drawn on a 10 m mesh, which
      // cannot follow the edge of a cutting that runs at a slant to it, and left a row of
      // saw-tooth holes into the bore along a tunnel at an odd heading.)
      out.skin = d - CUT_FLOOR < CUT_SLOPE * b + LID_LAP;      // where the fine skin is laid over the coarse land: roof and cutting
      out.lid = out.tunnel && out.skin;
      out.y += Math.min(b, side);
    }
    return out;
  }
  // Where tunnels are, for keeping signals out of them: a point every few samples.
  const tunnels = [];
  for (let i = 0; i < covered.length; i += 4) if (covered[i]) tunnels.push({ x: samples[i * 2], z: samples[i * 2 + 1] });
  // And where the line is on a bridge over a river, for the same.
  const bridges = [];
  if (rivers.length) for (let i = 0; i < samples.length; i += 2) if (riverAt(samples[i], samples[i + 1], f).stream < 1.8) bridges.push({ x: samples[i], z: samples[i + 1] });
  // Which mine a place is under: a hill that says `mine`, by its outline.
  const mineAt = (x, z) => mounds.find(h => h.mine && h.w(x, z) < 1) || null;
  return { at, fieldAt, mineAt, toGrid, edges, fields, grass, cover, lakes, forests, towns, bump, tunnels, bridges, rivers, countries, hills: mounds, pits: clearings.filter(c => c.pit > 0).map(c => ({ x: c.pos.x, z: c.pos.z, r: c.pit })) };
}

const _sand = new THREE.Color();
/** The colour of another country's bare ground at a place: its two colours in broad drifts, speckled (speck 0..1). */
export function bareGround(land, x, z, speck, out) {
  const drift = 0.5 + 0.5 * Math.sin(x * 0.013 + 2 * Math.sin(z * 0.007)) * Math.cos(z * 0.011 + 1.5 * Math.sin(x * 0.009));
  return out.set(land.ground[0]).lerp(_sand.set(land.ground[1] || land.ground[0]), 0.7 * drift + 0.3 * speck);
}

/** A small tileable picture of ripples, as a normal map. */
function rippleMap(N = 128) {
  const px = new Uint8Array(N * N * 4), k = 2 * Math.PI / N;
  const waves = [[3, 1, 0.5, 0], [-2, 4, 0.35, 1.3], [5, -3, 0.22, 2.1], [1, 7, 0.14, 4], [-6, -5, 0.1, 0.7]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const [a, b, amp, ph] of waves) { const c = Math.cos((a * i + b * j) * k + ph) * amp; dx += c * a; dy += c * b; }
    const n = new THREE.Vector3(-dx * 0.09, -dy * 0.09, 1).normalize();
    px.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, (n.z * 0.5 + 0.5) * 255, 255], (j * N + i) * 4);
  }
  const map = new THREE.DataTexture(px, N, N);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// A river's banks: the ground redrawn finely in a band along each side of the channel, from
// under the water out to BANK_OUT beyond its edge, with the land's own picture on it. The
// terrain mesh has a corner every 10 m and is held BANK_UNDER lower near the channel, so the
// water meets these banks in a smooth line and not the mesh in a saw's edge. At their outer
// edge the banks lie on the mesh.
// A lake's shore is done the same way, in rings round its outline.
const BANK_UNDER = 1.3, BANK_OUT = 20;
const SHORE_W = 1.05;            // where a lake's bed meets the land, in the measure its outline is drawn by (see at())
/** How far (m) a spot lies outside a lake's shore, along the line from the lake's middle; negative inside. */
function beyondShore(lake, x, z, w) {
  const d = Math.hypot(x - lake.cx, z - lake.cz);
  return d > 0 ? d - d / w * SHORE_W : -1e3;      // (at a lake's very middle w is 0 too: a corner of the land's mesh there had no height at all)
}
function riverBanks(ground, pos, wide, deep, segX, segZ, material) {
  const row = segX + 1, g = {};
  const meshY = (x, z) => {                      // the terrain mesh's own height: two flat triangles a cell
    const u = THREE.MathUtils.clamp((x / wide + 0.5) * segX, 0, segX - 1e-6), v = THREE.MathUtils.clamp((z / deep + 0.5) * segZ, 0, segZ - 1e-6);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * row + i;
    const a = pos.getY(k), d = pos.getY(k + 1), b = pos.getY(k + row), c = pos.getY(k + row + 1);
    return fu + fv <= 1 ? a + fu * (d - a) + fv * (b - a) : c + (1 - fu) * (b - c) + (1 - fv) * (d - c);
  };
  const P = [], UV = [], C = [], index = [];
  const vertex = (x, z) => {
    const y = Math.max(ground.at(x, z, g).y, meshY(x, z)) + 0.06;
    P.push(x, y, z); UV.push(x / wide + 0.5, 0.5 - z / deep);
    const shade = 0.86 + 1.6 * (0.07 * Math.sin(y * 0.11) + 0.05 * Math.sin(x * 0.05) * Math.cos(z * 0.06));
    C.push(shade, shade, shade);
  };
  for (const lake of ground.lakes) {
    const RING = 144, outs = [-6, -3, -1.5, 0, 1.5, 4, 8, 13, BANK_OUT], n = outs.length + 1, first = P.length / 3;
    for (let i = 0; i < RING; i++) {
      const th = i / RING * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), shore = SHORE_W / lake.w(lake.cx + c, lake.cz + sn);
      for (const r of [shore * 0.7, ...outs.map(o => shore + o)]) vertex(lake.cx + c * r, lake.cz + sn * r);
      const p = first + i * n, q = first + ((i + 1) % RING) * n;
      for (let k = 0; k < n - 1; k++) index.push(p + k, p + k + 1, q + k, p + k + 1, q + k + 1, q + k);
    }
  }
  for (const rv of ground.rivers) {
    const radii = [0.5, 0.75, 0.9, 1].map(k => k * rv.hw).concat([1.5, 4, 8, 13, BANK_OUT].map(m => rv.hw + m)), n = radii.length;
    for (const side of [-1, 1]) {
      let last = -1;
      for (let i = 0; i < rv.count; i++) {
        const x0 = rv.P[i * 2], z0 = rv.P[i * 2 + 1];
        if (Math.abs(x0) > wide / 2 || Math.abs(z0) > deep / 2 || ground.lakes.some(l => l.w(x0, z0) < 0.9)) { last = -1; continue; }
        const a = Math.max(0, i - 1), b = Math.min(rv.count - 1, i + 1);
        const tx = rv.P[b * 2] - rv.P[a * 2], tz = rv.P[b * 2 + 1] - rv.P[a * 2 + 1], tl = Math.hypot(tx, tz) || 1;
        const at = P.length / 3;
        for (const r of radii) {
          vertex(x0 - tz / tl * r * side, z0 + tx / tl * r * side);
        }
        if (last >= 0) for (let k = 0; k < n - 1; k++) {
          const p = last + k, q = at + k;
          if (side > 0) index.push(p, q, p + 1, p + 1, q, q + 1); else index.push(p, p + 1, q, p + 1, q + 1, q);
        }
        last = at;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const banks = new THREE.Mesh(geo, material);
  banks.receiveShadow = true;
  return banks;
}

/** The surface of every lake: a flat sheet to its outline that mirrors the sky, with ripples drifting over it. */
function buildWater(ground, owner) {
  const pos = [], uv = [], index = [];
  for (const lake of ground.lakes) {
    const y = lake.level - WATER_DROP, first = pos.length / 3, ring = 96;
    pos.push(lake.cx, y, lake.cz); uv.push(lake.cx / 22, lake.cz / 22);
    for (let i = 0; i < ring; i++) {
      // Step out along each bearing to where the patch ends (its outline wavers with the bearing).
      const th = i / ring * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const r = 1.01 / lake.w(lake.cx + c, lake.cz + s);
      pos.push(lake.cx + c * r, y, lake.cz + s * r); uv.push((lake.cx + c * r) / 22, (lake.cz + s * r) / 22);
      index.push(first, first + 1 + (i + 1) % ring, first + 1 + i);
    }
  }
  // A river is a ribbon a little wider than its channel, falling with it. Where it runs into a
  // lake it stops just inside the shore, a finger's width under the lake's own surface.
  for (const rv of ground.rivers) {
    const half = rv.hw + 4;
    let last = -1;
    for (let i = 0; i < rv.count; i++) {
      const x = rv.P[i * 2], z = rv.P[i * 2 + 1];
      if (ground.lakes.some(l => l.w(x, z) < 0.9)) { last = -1; continue; }
      const a = Math.max(0, i - 1), b = Math.min(rv.count - 1, i + 1);
      const tx = rv.P[b * 2] - rv.P[a * 2], tz = rv.P[b * 2 + 1] - rv.P[a * 2 + 1], tl = Math.hypot(tx, tz) || 1, y = rv.L[i] - WATER_DROP - 0.03;
      const at = pos.length / 3;
      pos.push(x - tz / tl * half, y, z + tx / tl * half, x + tz / tl * half, y, z - tx / tl * half);
      uv.push((x - tz / tl * half) / 22, (z + tx / tl * half) / 22, (x + tz / tl * half) / 22, (z - tx / tl * half) / 22);
      if (last >= 0) index.push(last, at, last + 1, last + 1, at, at + 1);
      last = at;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normalMap = rippleMap();
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x2f5f6e, roughness: 0.08, metalness: 0.55, normalMap, normalScale: new THREE.Vector2(0.35, 0.35),
    transparent: true, opacity: 0.88, envMapIntensity: 1.6,
  }));
  water.receiveShadow = true;
  owner.userData.tick = dt => { normalMap.offset.x += dt * 0.012; normalMap.offset.y += dt * 0.007; };
  return water;
}

export function buildTerrain(ground, { size = 2600, trees = true } = {}) {
  // size: metres square, or [east-west, north-south] for a world that is not (a grown one). A corner every 10 m.
  const [wide, deep] = Array.isArray(size) ? size : [size, size], segX = Math.round(wide / 10), segZ = Math.round(deep / 10);
  const geo = new THREE.PlaneGeometry(wide, deep, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color(), g = {};
  const dist = new Float32Array(pos.count), clear = new Float32Array(pos.count), patchy = new Float32Array(pos.count), stream = new Float32Array(pos.count);   // patchy: how near the nearest water, wood or town is (under 1 is inside it)
  const base = ground.grass || { h: 0.27, s: 0.42, l: 0.33 };
  // Fields, shores and forest floor are painted in a texture; the vertices only shade it.
  const painted = ground.fields.length > 0 || ground.lakes.length > 0 || ground.rivers.length > 0 || ground.countries.length > 0 || ground.forests.length > 0 || ground.towns.length > 0 || ground.hills.length > 0;
  const setts = new THREE.Color(0x8a8378);
  // What built-up ground is made of (a town's `ground`): one colour, or several in drifts and specks.
  // 'setts' (the default) is a town's streets; the rest are for works, yards and what is left of them.
  const GROUNDS = {
    cinders: [0x4b4844, 0x5e564d, 0x3f3d3b], gravel: [0xb3a78b, 0xa39a82, 0xc0b596], yard: [0x8b7a5c, 0x7d7058, 0x988a6c],
    rubble: [0x55504a, 0x7a5a45, 0x5f7f4a, 0x9a9384, 0x46523a], lawn: [0x6f9c50, 0x79a658, 0x67934a],
  };
  for (const k of Object.keys(GROUNDS)) GROUNDS[k] = GROUNDS[k].map(c => new THREE.Color(c));
  const made = new THREE.Color();
  const builtGround = (kind, x, z, speck) => {
    const list = GROUNDS[kind];
    if (!list) return setts;
    // Broad drifts choose the colour, specks stir it with the next one: no patch is one flat tone.
    // (A grain to each pixel breaks the drifts' outlines, which would otherwise ring each other like contours.)
    const drift = 0.5 + 0.5 * Math.sin(x * 0.19 + 2.1 * Math.sin(z * 0.11)) * Math.sin(z * 0.17 + 1.7 * Math.sin(x * 0.083));
    const grain = Math.sin(x * 127.1 + z * 311.7) * 43758.5453, dither = grain - Math.floor(grain);
    const pick = Math.min(list.length - 1, Math.floor(THREE.MathUtils.clamp(drift * 0.55 + speck * 0.25 + dither * 0.3 - 0.05, 0, 0.999) * list.length));
    return made.copy(list[pick]).lerp(list[(pick + 1) % list.length], 0.35 * speck + 0.2 * dither);
  };
  const sand = new THREE.Color();
  const cv = {}, floor = new THREE.Color(0x3d5230), mud = new THREE.Color(0x8d8a5e), bed = new THREE.Color(0x4b5640), earth = new THREE.Color(0x7d705c);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const { y } = ground.at(x, z, g);
    dist[i] = g.dist; clear[i] = g.open; patchy[i] = Math.min(g.lake, g.forest, g.town, g.dry, 9); stream[i] = Math.min(g.stream, 9);
    // Beside a river this coarse mesh is kept under the true ground, which the banks laid over
    // it below show instead (see riverBanks): a corner every 10 m cannot draw a water's edge.
    let under = g.stream < Infinity ? 1 - THREE.MathUtils.smoothstep(g.flow.r, g.flow.hw + 8, g.flow.hw + BANK_OUT) : 0;
    if (g.lake < 1.8) under = Math.max(under, 1 - THREE.MathUtils.smoothstep(beyondShore(g.at, x, z, g.lake), 8, BANK_OUT));
    // In a cutting through a hill, and under a tunnel's roof, the coarse mesh lies flat just
    // below the floor: a corner every 10 m cannot draw the sides of a cutting three tracks wide,
    // and stood up through the outer lines. The true ground is laid over it finely by
    // src/tunnel.js (the skin: a tunnel's roof and a cutting's sides). Only within 4 m of the
    // cutting's edge: the skin laps LID_LAP, so every triangle that climbs from a flattened
    // corner to the hillside is under it.
    const cut = g.hill > 0.01 && g.dist - CUT_FLOOR < CUT_SLOPE * g.hill + 4;
    pos.setY(i, cut ? Math.min(y, TRACK_Y) - 0.3 * THREE.MathUtils.smoothstep(g.hill, 0.01, 1) : y - BANK_UNDER * under);
    const shade = 0.07 * Math.sin(y * 0.11) + 0.05 * Math.sin(x * 0.05) * Math.cos(z * 0.06);
    if (painted) col.setScalar(0.86 + shade * 1.6);
    else col.setHSL(base.h + 0.04 * Math.sin(x * 0.02 + z * 0.013), base.s, base.l + shade);
    colors.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  // A grain over all of it, so that ground seen from a few metres is not one flat tone (the
  // painted picture has a pixel every 1.3 m): a small tile of noise laid at two sizes, the
  // coarser hiding the finer one's repeat, lightening and darkening by a tenth or so.
  {
    const N = 128, data = new Uint8Array(N * N * 4);
    let seed = 90210;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const soft = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) soft[i] = rnd();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {      // each pixel with a little of its neighbours: grit, not static
      const at = (a, b) => soft[((b + N) % N) * N + (a + N) % N];
      const v = 0.5 * at(i, j) + 0.125 * (at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1));
      data.set([v * 255, v * 255, v * 255, 255], (j * N + i) * 4);
    }
    const grain = new THREE.DataTexture(data, N, N);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true;
    grain.needsUpdate = true;
    material.onBeforeCompile = shader => {
      shader.uniforms.grain = { value: grain };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position.xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain;\nvarying vec2 vGrain;')
        .replace('#include <map_fragment>', `${holes}\n` + '#include <map_fragment>\ndiffuseColor.rgb *= 0.76 + 0.3 * texture2D(grain, vGrain * 0.11).r + 0.18 * texture2D(grain, vGrain * 0.017).r;');
    };
    // A pit (the engine shed's turntable) is cut out of the picture of the land, not of its mesh, whose corners are 10 m apart.
    const holes = ground.pits.map(p => `if (distance(vGrain, vec2(${p.x.toFixed(3)}, ${p.z.toFixed(3)})) < ${p.r.toFixed(3)}) discard;`).join('\n');
    material.customProgramCacheKey = () => `ground-grain${holes}`;
  }
  if (painted) {
    // A picture of the fields, fine enough for crisp boundaries (about 1.3 m a pixel).
    // (No finer for a bigger world than a texture 4096 across, or 6.5 million pixels, allows.)
    const fine = Math.min(2048 / 2600, 4096 / Math.max(wide, deep), Math.sqrt(6.5e6 / (wide * deep))), NX = Math.round(wide * fine), NZ = Math.round(deep * fine);
    const px = new Uint8Array(NX * NZ * 4), row = segX + 1;
    const grid = (arr, x, z) => {                 // what the vertex pass worked out, blended between vertices
      const u = THREE.MathUtils.clamp((x / wide + 0.5) * segX, 0, segX - 1e-6), v = THREE.MathUtils.clamp((z / deep + 0.5) * segZ, 0, segZ - 1e-6);
      const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * row + i;
      return (arr[k] * (1 - fu) + arr[k + 1] * fu) * (1 - fv) + (arr[k + row] * (1 - fu) + arr[k + row + 1] * fu) * fv;
    };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = ((i + 0.5) / NX - 0.5) * wide, z = (0.5 - (j + 0.5) / NZ) * deep;
      const rise = ground.hills.length ? ground.bump(x, z) * grid(clear, x, z) : 0;
      const field = rise < 0.5 && grid(dist, x, z) > 14 && grid(clear, x, z) > 0.5 && ground.cover(x, z, cv).town > 1.1 && cv.dry > 1.06 ? ground.fieldAt(x, z) : -1;
      if (field >= 0) {
        // Each parcel is worked in rows, in its own direction.
        const [u, v] = ground.toGrid(x, z);
        col.copy(ground.fields[field]).offsetHSL(0, 0, 0.018 * Math.sin((field % 2 ? u : v) * 1.4));
      } else col.setHSL(base.h + 0.03 * Math.sin(x * 0.02 + z * 0.013), base.s, base.l + 0.04);
      if (grid(patchy, x, z) < 2.2) ground.cover(x, z, cv); else cv.lake = cv.forest = cv.town = cv.paved = cv.dry = Infinity;     // only where one is near
      const speck = 0.5 + 0.5 * Math.sin(x * 1.7 + 3 * Math.sin(z * 0.9)) * Math.sin(z * 1.9 + 2 * Math.sin(x * 0.7));
      // Another country's bare ground: its two colours in broad drifts, speckled, fading into the grass at its edge.
      if (cv.dry < 1.14 && cv.land.ground) {
        col.lerp(bareGround(cv.land, x, z, speck, sand), 1 - THREE.MathUtils.smoothstep(cv.dry + 0.05 * (speck - 0.5), 0.94, 1.14));
      }
      // Leaf litter under the trees, fading out a little way past the last of them.
      if (cv.forest < 1.12) col.lerp(floor, (1 - THREE.MathUtils.smoothstep(cv.forest, 0.9, 1.12)) * (0.75 + 0.25 * speck));
      // A town stands on setts and trodden earth, not grass.
      // (A town's `ground` may say otherwise: cinders, gravel, a trodden yard, rubble and weeds, a lawn. Those have a ragged edge.)
      if (cv.paved < 1.1) {
        const kind = cv.burgh?.ground;
        col.lerp(builtGround(kind, x, z, speck), (1 - THREE.MathUtils.smoothstep(cv.paved + (GROUNDS[kind] ? 0.1 * (speck - 0.5) : 0), 0.92, 1.1)) * (0.8 + 0.2 * speck));
      }
      // The sides of a cutting are bare earth and rock.
      if (rise > 0.6) {
        const side = (grid(dist, x, z) - CUT_FLOOR) / CUT_SLOPE;
        if (side < rise + 1) col.lerp(earth, (0.55 + 0.35 * speck) * THREE.MathUtils.smoothstep(rise, 0.6, 2.5) * (1 - THREE.MathUtils.smoothstep(side, rise - 1.5, rise + 1)));
      }
      // Under a tunnel's roof nothing grows: cinders and soot.
      if (rise > 6 && grid(dist, x, z) < CUT_FLOOR + CUT_SLOPE * rise + 4 && ground.at(x, z, cv.at || (cv.at = {})).under) col.setRGB(0.1, 0.095, 0.09);
      // A muddy strand round the water, and the bed showing through the shallows.
      if (cv.lake < 1.2) col.lerp(cv.lake < 1 ? bed : mud, cv.lake < 1 ? 1 : (1 - THREE.MathUtils.smoothstep(cv.lake, 1.04, 1.2)) * 0.85);
      // The same along a river.
      if (ground.rivers.length) { const rv = grid(stream, x, z); if (rv < 1.4) col.lerp(rv < 1 ? bed : mud, rv < 1 ? 1 : (1 - THREE.MathUtils.smoothstep(rv, 1.08, 1.4)) * 0.85); }
      col.convertLinearToSRGB();
      px.set([col.r * 255, col.g * 255, col.b * 255, 255], (j * NX + i) * 4);
    }
    const map = new THREE.DataTexture(px, NX, NZ);
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.anisotropy = 8;
    map.needsUpdate = true;
    material.map = map;
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  if (ground.rivers.length || ground.lakes.length) group.add(riverBanks(ground, pos, wide, deep, segX, segZ, material));
  if (ground.lakes.length || ground.rivers.length) group.add(buildWater(ground, group));
  if (!trees) return group;

  // Stand-in trees for when no scene pack supplies scenery: cheap instanced cones, clear of the line.
  const want = Math.round(2600 * wide * deep / (2600 * 2600));
  const cones = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.6, 9, 7).translate(0, 5.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f5d34, roughness: 1, flatShading: true }), want);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let seed = 12345, placed = 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let tries = 0; placed < want && tries < want * 8; tries++) {
    const i = Math.floor(rnd() * pos.count);
    if (dist[i] < 16 || clear[i] < 0.6 || stream[i] < 1.6) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    if (Math.sin(x * 0.008 + 1) * Math.cos(z * 0.009) + rnd() * 0.9 < 0.55) continue;   // clump
    const k = 0.7 + rnd() * 0.9;
    p.set(x + (rnd() - 0.5) * 8, pos.getY(i) - 0.5, z + (rnd() - 0.5) * 8);
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() * 6.28);
    cones.setMatrixAt(placed++, m.compose(p, q, s.set(k, k * (0.8 + rnd() * 0.5), k)));
  }
  cones.count = placed;
  cones.castShadow = true;
  group.add(cones);
  return group;
}
