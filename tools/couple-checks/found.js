// A hidden standing wagon on the coupling test line is found by a train in the player's hand that comes within
// 40 m of it, and not by the camera.
//   PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/found.js
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, { failed, want } = h.checks();
await h.frames();

const W = game.wagons, cut = W.cuts.find(c => c.hidden);
if (!cut) return { ok: false, failed: ['there is no hidden cut'] };
want(W.shown().length === 1, `one cut is shown before (${W.shown().length})`);

// The camera goes to it.
const p = cut.lead.position, from = p.clone();
from.x += 8; from.y += 5; from.z += 8;
game.rig.teleport(from, p);
await h.frames();
game.run(2);
await h.frames();
const cameraM = game.camera.position.distanceTo(p), byCamera = !cut.hidden;
want(cameraM < 40, `the camera is near it (${cameraM} m)`);
want(!byCamera, 'the camera finds nothing');

// The train backs towards it.
h.points('in', 'straight');
const t = game.train;
let foundAtM = null;
const nearest = () => Math.min(...t.vehicles.flatMap(v => cut.vehicles.map(w => v.position.distanceTo(w.position))));
want(h.drive(t, -4, 300, () => { foundAtM = nearest(); return !cut.hidden; }), 'backing up, the train finds the wagon');
h.halt(t);
await h.frames();
want(W.shown().length === 2, `two cuts are shown after (${W.shown().length})`);
want(foundAtM >= 36 && foundAtM <= 40, `found between 36 and 40 m (${foundAtM} m)`);
return { ok: !failed.length, failed, byCamera, foundAtM, shown: W.shown().length };
