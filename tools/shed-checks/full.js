// A picture of the engine shed with an engine on every road: duplicates stand on the empty ones
// (for the picture only; the game never does this). Saves scratch/shots/shed-look-full.png:
//   PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-thornfield&trains=1&time=11' tools/shed-checks/full.js
const { game, yard } = await import('/tools/shed-checks/helper.mjs');
const { loadPackVehicle } = await import('/src/train.js');
const KINDS = ['garratt', 'turbine', 'pacific', 'atomic', 'steampunk', 'soviet', 'saddle', 'works-tank'];
let added = 0;
for (let i = 0; i < 40 && yard.roads.some(r => !r.engine); i++) if (yard.addEngine(await loadPackVehicle(`train-loco-${KINDS[i % KINDS.length]}`))) added++;
const at = yard.at, u = [Math.cos(at.arrive.th), -Math.sin(at.arrive.th)], o = [Math.cos(at.out), -Math.sin(at.out)];
const from = at.pos.clone(), to = at.pos.clone();
from.x += -14 * u[0] - 34 * o[0]; from.z += -14 * u[1] - 34 * o[1]; from.y += 17;
to.x += 20 * o[0]; to.z += 20 * o[1]; to.y += 1;
const d = to.sub(from).normalize(), rig = game.rig;
rig.setMode('free');
Object.assign(rig.free, { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), attached: false });
const frame = () => new Promise(r => requestAnimationFrame(r));
for (let i = 0; i < 60; i++) { rig.free.pos.copy(from); await frame(); }
await frame();
const png = await new Promise(r => document.querySelector('canvas').toBlob(r));
await fetch('/scratch/shots/shed-look-full.png', { method: 'PUT', body: png });
// How near each engine's front and back are to the pit's edge and to the back wall, m.
const R = yard.table.seg.len / 2;
return { ok: yard.roads.every(r => r.engine), added, roads: yard.roads.map(r => [r.engine?.train.name, r.roofed ? 'roof' : 'open', +(r.engine.rho - r.engine.len / 2 - R).toFixed(1), +(R + r.len - r.engine.rho - r.engine.len / 2).toFixed(1)]) };
