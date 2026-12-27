// Usage: node tools/check-signals.mjs [scene pack id] [semaphore|lights]
// Builds the signals of the default line, or of that scene's, and fails if any post, gantry leg or ground disc stands within 2.3 m of a track centre.
import * as THREE from 'three';
import { buildTrack, segFrame } from '../src/world.js';
import { locate } from '../src/layout.js';
import { buildBlocks, buildSignals } from '../src/signals.js';
import { buildYard } from '../src/yard.js';
import { sceneLayout } from './scene-layout.mjs';
import { signalStyle } from '../src/worlds.js';
const track = buildTrack(sceneLayout(process.argv[2]));
// Stops keep signals away, as in the game (which takes each stop's length from its pack; 80 m here covers the longest).
const keep = track.layout.stops.map(st => { const l = locate(track, st.at); return { pos: segFrame(l.seg, l.d, l.dir, {}).pos.clone(), radius: 80 }; });
buildBlocks(track, locate(track, 'start'), keep);
// The engine shed, as in the game: its roads are track too, and a through shed's turntable has a disc.
const yard = track.layout.yard ? buildYard(track, track.layout.yard) : null, roads = yard ? yard.roads.map(r => r.seg) : [];
yard?.signal();
if (yard?.through && !yard.at.arrive.seg.sig) { console.log('the turntable has no signal: the check is broken'); process.exitCode = 1; }
const g = buildSignals(track, null, roads, process.argv[3] || signalStyle(process.argv[2]));   // as the world has them: semaphores or lights
const pts = []; const f = {};
for (const seg of [...track.segments, ...roads]) for (let d = 0; d <= seg.len; d += 0.5) { const p = segFrame(seg, d, 1, f).pos; pts.push([p.x, p.z]); }
let uprights = 0, worst = Infinity, heads = 0, worstHead = 0;
for (const at of g.userData.uprights) {           // the foot of every post, gantry leg and ground disc
  uprights++;
  let best = Infinity; for (const [x, z] of pts) best = Math.min(best, Math.hypot(x - at.x, z - at.z));
  worst = Math.min(worst, best);
  if (best < 2.3) console.log('TOO CLOSE', best.toFixed(2), at.x.toFixed(0), at.z.toFixed(0));
}
if (!uprights) { console.log('no posts or legs found: the check is broken'); process.exitCode = 1; }
const disc = yard?.through && yard.at.arrive.seg.sig.head.position;
console.log({ signals: track.signals.length, uprights, nearestUprightToAnyTrackM: +worst.toFixed(2), ...(disc ? { turntableDiscM: +Math.min(...pts.map(([x, z]) => Math.hypot(x - disc.x, z - disc.z))).toFixed(2) } : {}) });
if (worst < 2.3) process.exitCode = 1;
