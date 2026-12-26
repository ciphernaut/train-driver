// The layout a check works on: a scene pack's, or the default line with no pack named (or `default`).
import fs from 'node:fs';
import { DEFAULT_LAYOUT } from '../src/layout.js';

export function sceneLayout(id) {
  if (!id || id === 'default') return DEFAULT_LAYOUT;
  const { scene } = JSON.parse(fs.readFileSync(new URL(`../packs/${id}/manifest.json`, import.meta.url), 'utf8'));
  if (!scene?.layout) throw new Error(`${id}: not a scene pack with a layout`);
  return scene.layout;
}

/**
 * Tracks that foul each other: two pieces within `clearM` of one another at the same height
 * that are not part of one junction. Track ends that join say nothing about this: a line can
 * close perfectly and still run across another on the level, where no signal protects it.
 * `net` is a compiled layout. Gives [{ a, b, x, y, gapM }], one for each pair of pieces.
 */
export function fouling(net, pose, clearM = 3.4) {
  const near = new Map();                       // each segment's neighbours within six joints: one junction's worth
  for (const seg of net.segments) {
    const seen = new Set([seg]); let rim = [seg];
    for (let hop = 0; hop < 6; hop++) rim = rim.flatMap(s => s.ends.flat().map(c => c.seg)).filter(s => !seen.has(s) && seen.add(s));
    near.set(seg, seen);
  }
  const cell = 8, grid = new Map(), o = {}, found = new Map();
  for (const seg of net.segments) for (let i = 0, n = Math.max(1, Math.ceil(seg.len / 1.5)); i <= n; i++) {
    pose(seg, seg.len * i / n, o);
    const p = { seg, x: o.x, y: o.y, h: o.h }, cx = Math.floor(o.x / cell), cy = Math.floor(o.y / cell);
    for (let ax = cx - 1; ax <= cx + 1; ax++) for (let ay = cy - 1; ay <= cy + 1; ay++) for (const q of grid.get(`${ax},${ay}`) || []) {
      if (q.seg === seg || near.get(seg).has(q.seg) || (seg.sw && seg.sw === q.seg.sw) || (seg.crossing && seg.crossing === q.seg.crossing) || Math.abs(q.h - p.h) > 3) continue;
      const gapM = Math.hypot(q.x - p.x, q.y - p.y);
      if (gapM >= clearM) continue;
      const key = [net.segments.indexOf(seg), net.segments.indexOf(q.seg)].sort().join('/');
      if (!found.has(key) || found.get(key).gapM > gapM) found.set(key, { a: q.seg.piece, b: seg.piece, x: Math.round(p.x), y: Math.round(p.y), gapM: +gapM.toFixed(2) });
    }
    const key = `${cx},${cy}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(p);
  }
  return [...found.values()];
}
