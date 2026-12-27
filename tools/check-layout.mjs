// Usage: node tools/check-layout.mjs [scene pack id | path/to/module.mjs]
// Compiles the default layout, or that scene's, or the `layout` a module exports, and reports what a layout author needs to know: the piece count,
// any ends left open, any ends that nearly meet but do not (a loop that fails to close), any
// two tracks that foul each other without being one junction (a line laid across another), and
// any gauge fault (`net.faults`).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compile, pose, STUD_M } from '../src/layout.js';
import { sceneLayout, fouling } from './scene-layout.mjs';

async function moduleLayout(file) {
  const { layout } = await import(pathToFileURL(path.resolve(file)));
  if (!layout) throw new Error(`${file}: exports no layout`);
  return layout;
}

const what = process.argv[2];
const net = compile(what?.endsWith('.mjs') ? await moduleLayout(what) : sceneLayout(what));
console.log(`pieces: ${Object.entries(net.pieces).map(([id, n]) => `${id} x${n}`).join(', ')}`);
console.log(`track: ${net.length.toFixed(0)} m (${(net.length / STUD_M).toFixed(0)} studs), ${net.segments.length} segments, ${net.switches.length} points`);
for (const sw of net.switches) {
  const facing = net.segments.filter(s => s.ends.some(e => e.length > 1 && e[0].seg.sw === sw)).length;
  console.log(`  points ${sw.id} (${sw.piece}): ${facing ? 'joined at the toe' : 'TOE NOT JOINED'}`);
}
for (const e of net.open) console.log(`OPEN END: ${e.seg.piece} at ${(e.x / STUD_M).toFixed(2)}, ${(e.y / STUD_M).toFixed(2)} studs`);
for (const m of net.misses) console.log(`NEAR MISS: ${m.a.seg.piece} and ${m.b.seg.piece} are ${m.gapStuds.toFixed(3)} studs apart, ${m.angleDeg.toFixed(2)} degrees out of line`);
const foul = fouling(net, pose);
for (const f of foul) console.log(`FOUL: ${f.a} and ${f.b} are ${f.gapM} m apart at ${f.x}, ${f.y} m and are not one junction`);
for (const f of net.faults) console.log(`FAULT: ${f}`);
if (net.open.length || net.misses.length || foul.length || net.faults.length) process.exitCode = 1;
else console.log('every end is joined and no track fouls another');
