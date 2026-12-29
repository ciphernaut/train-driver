// The hidden engine on Thornfield (Brass Halcyon) is found by a train in the player's hand that comes within
// 40 m of it, and not by the camera.
//   PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/couple-checks/halcyon.js
// (With found=none, nothing found on the visit is kept.)
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, { failed, want } = h.checks();
await h.frames();

const hid = game.trains.find(t => t.hidden);
if (!hid) return { ok: false, failed: ['there is no hidden engine'] };
want(hid.hidden === 'train-loco-gyro', `the hidden engine is Brass Halcyon (${hid.hidden})`);
want(!game.listed().includes(hid), 'it is in no list');

// The camera goes to it.
const p = hid.lead.position, from = p.clone();
from.x += 8; from.y += 5; from.z += 8;
game.rig.teleport(from, p);
await h.frames();
game.run(2);
await h.frames();
const cameraM = game.camera.position.distanceTo(p), byCamera = !hid.hidden;
want(cameraM < 40, `the camera is near it (${cameraM} m)`);
want(!byCamera && !game.listed().includes(hid), 'the camera finds nothing');

// A train in the player's hand on the through road beside its siding. (On the siding itself it would never
// move: the hidden engine holds that section.)
const t = game.train;
for (const b of [...t.owned, ...t.claims]) if (b.owner === t) b.owner = null;
t.owned.clear(); t.claims.clear();
Object.assign(t, { auto: false, speed: 0, throttle: 0, brake: 1, dir: 1 });
t.place(h.locate(game.track, 'foundry', -90));
t.update(0);
const nearest = () => Math.min(...t.vehicles.map(v => v.position.distanceTo(p)));
const startM = nearest();
game.run(1);
await h.frames();
want(byCamera || hid.hidden, `standing ${startM} m off, it has found nothing`);

// It drives past.
let foundAtM = null;
want(h.drive(t, 3, 120, () => { foundAtM = nearest(); return !hid.hidden; }), 'driving past, it finds the engine');
h.halt(t);
await h.frames();
const note = document.getElementById('drive').textContent;
want(game.listed().includes(hid), 'the engine is in the list');
want(foundAtM >= 36 && foundAtM <= 40, `found between 36 and 40 m (${foundAtM} m)`);
want(note.startsWith('You have found'), `a note says so (${note})`);
want(!t.derailed, 'the train is on the rails');
return { ok: !failed.length, failed, engine: hid.name, byCamera, cameraM, startM, foundAtM, note };
