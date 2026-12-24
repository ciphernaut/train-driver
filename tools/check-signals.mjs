// Usage: node tools/check-signals.mjs
// Builds the default line's signals and fails if any post or gantry leg stands within 2.3 m of a track centre.
import * as THREE from 'three';
import { buildTrack, segFrame } from '../src/world.js';
import { locate } from '../src/layout.js';
import { buildBlocks, buildSignals } from '../src/signals.js';
const track = buildTrack();
// Stops keep signals away, as in the game (which takes each stop's length from its pack; 80 m here covers the longest).
const keep = track.layout.stops.map(st => { const l = locate(track, st.at); return { pos: segFrame(l.seg, l.d, l.dir, {}).pos.clone(), radius: 80 }; });
buildBlocks(track, locate(track, 'start'), keep);
const g = buildSignals(track, null);
const pts = []; const f = {};
for (const seg of track.segments) for (let d = 0; d <= seg.len; d += 0.5) { const p = segFrame(seg, d, 1, f).pos; pts.push([p.x, p.z]); }
let uprights = 0, worst = Infinity, heads = 0, worstHead = 0;
g.traverse(o => {
  if (!o.isMesh) return;
  const h = o.geometry.parameters?.height, up = new THREE.Vector3(0, 1, 0).applyQuaternion(o.quaternion);
  if (h > 5 && Math.abs(up.y) > 0.99) {
    uprights++;
    let best = Infinity; for (const [x, z] of pts) best = Math.min(best, Math.hypot(x - o.position.x, z - o.position.z));
    worst = Math.min(worst, best);
    if (best < 2.3) console.log('TOO CLOSE', best.toFixed(2), o.position.x.toFixed(0), o.position.z.toFixed(0));
  }
});
console.log({ signals: track.signals.length, uprights, nearestUprightToAnyTrackM: +worst.toFixed(2) });
if (worst < 2.3) process.exitCode = 1;
