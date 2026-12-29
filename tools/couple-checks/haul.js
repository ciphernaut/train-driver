// The two wagons in the siding of the coupling test line and a third that changes gauge are picked up
// one lot after the other, hauled over the gauge changer and set down on four rails.
//   PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/haul.js
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, t = game.train, { failed, want } = h.checks(), button = document.getElementById('uncouple');
const pieceAt = label => h.locate(game.track, label).seg;
/** Draw up to the wagons behind and couple, as the Couple button does: true if the train is then `n` vehicles. */
const pickUp = n => {
  const why = game.wagons.couple(t);
  want(why === '', `it is drawn up to the wagons behind (it says "${why}")`);
  for (let left = 60; left > 0 && t.vehicles.length !== n; left -= 0.25) game.run(0.25);
  return t.vehicles.length === n;
};
await h.frames();

// The two in the siding.
h.points('in', 'branch');
want(h.drive(t, -3, 200, () => game.wagons.near(t)), 'backed into the siding, the engine comes near the wagons');
h.halt(t);
want(pickUp(3) && t.picked === 2, 'the two wagons in the siding are coupled');

// Out on to the main line, all of the train beyond `mid`.
h.points('in', 'auto');
const mid = pieceAt('mid');
want(h.drive(t, 4, 300, () => {
  const i = t.path.findIndex(e => e.seg === mid);
  return i >= 0 && t.s - t.length - (t.path[i].s0 + t.path[i].seg.len) > 12;
}), 'drawn out on to the main line, clear of `mid`');
h.halt(t);

// A wagon that changes gauge, stood behind the train.
const changer = game.wagons.stand([h.standIn(6, [1.435, 0.861])], h.locate(game.track, 'mid'));
const offer = game.wagons.near(t);
want(offer?.cut === changer && offer.gapM > 12 && offer.gapM < 30, `the third wagon is offered, 12 to 30 m behind (${offer?.gapM.toFixed(1)} m)`);
want(pickUp(4) && t.picked === 3, 'the third wagon is coupled');
want(t.vehicles.every(v => v.userData.gauge === 'standard'), 'all four are set to standard gauge');

// Over the changer, on to the four rails beyond it.
const four = pieceAt('four');
want(h.drive(t, 2, 400, () => t.path[t._at(t.s - t.length)].seg === four), 'hauled over the changer until the tail is on four rails');
h.halt(t);
await h.frames();
const gauges = t.vehicles.map(v => v.userData.gauge);
want(!t.derailed, 'the train is on the rails');
want(gauges.join() === 'standard,standard,standard,narrow', `only the last wagon has changed gauge (${gauges.join()})`);
want(t.vehicles.every(v => v.parent === t.group), 'every vehicle is in the train\'s group');
want(!button.hidden && button.textContent === 'Set down 3 wagons', `the button offers to set down three (it says "${button.textContent}")`);

// Set down there.
const why = game.wagons.setDown(t);
want(why === '', `the wagons are set down (it says "${why}")`);
await h.frames();
const cut = game.wagons.cuts.at(-1);
want(t.vehicles.length === 1 && t.picked === 0, 'the engine is alone');
want(cut?.vehicles.length === 3, 'the three wagons stand as one cut');
want(cut?.vehicles.at(-1).userData.gauge === 'narrow', 'the last of them is still narrow');
want(cut?.standsOn().every(seg => seg.gauge === 'both'), 'all of the cut stands on four rails');
want(button.hidden, 'nothing more is offered to set down');
want(!game.meetings.some(m => m.kind === 'accident'), 'no meeting was an accident');
want(game.clashes === 0, 'no clash');       // (one train runs on this scene, so this cannot fail: it is evidence of nothing)
return { ok: !failed.length, failed, gauges, vehicles: t.vehicles.length, cut: cut?.vehicles.length, meetings: game.meetings, clashes: game.clashes };
