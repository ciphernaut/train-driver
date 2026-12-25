// Usage: node tools/check-layout.mjs [scene pack id]
// Compiles the default layout, or that scene's, and reports what a layout author needs to know: the piece count,
// any ends left open, and any ends that nearly meet but do not (a loop that fails to close).
import { compile, STUD_M } from '../src/layout.js';
import { sceneLayout } from './scene-layout.mjs';

const net = compile(sceneLayout(process.argv[2]));
console.log(`pieces: ${Object.entries(net.pieces).map(([id, n]) => `${id} x${n}`).join(', ')}`);
console.log(`track: ${net.length.toFixed(0)} m (${(net.length / STUD_M).toFixed(0)} studs), ${net.segments.length} segments, ${net.switches.length} points`);
for (const sw of net.switches) {
  const facing = net.segments.filter(s => s.ends.some(e => e.length > 1 && e[0].seg.sw === sw)).length;
  console.log(`  points ${sw.id} (${sw.piece}): ${facing ? 'joined at the toe' : 'TOE NOT JOINED'}`);
}
for (const e of net.open) console.log(`OPEN END: ${e.seg.piece} at ${(e.x / STUD_M).toFixed(2)}, ${(e.y / STUD_M).toFixed(2)} studs`);
for (const m of net.misses) console.log(`NEAR MISS: ${m.a.seg.piece} and ${m.b.seg.piece} are ${m.gapStuds.toFixed(3)} studs apart, ${m.angleDeg.toFixed(2)} degrees out of line`);
if (net.open.length || net.misses.length) process.exitCode = 1;
else console.log('every end is joined');
