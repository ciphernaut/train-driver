// Two wagons in the siding of the coupling test line are picked up as a player would: backed towards,
// the desk's button pressed, the train drawn up by itself, then drawn out on to the main line.
//   PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/couple.js
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, t = game.train, { failed, want } = h.checks(), button = document.getElementById('couple');
await h.frames();
want(game.wagons.cuts.length === 2 && game.wagons.shown().length === 1, 'two cuts stand and one of them is shown');
want(!t.auto && t.speed === 0, 'the engine stands in the player\'s hand');
want(button.hidden, 'nothing is offered at the start');

h.points('in', 'branch');
want(h.drive(t, -3, 200, () => game.wagons.near(t)), 'backed into the siding, the engine comes near the wagons');
h.halt(t);
await h.frames();
const offered = button.textContent;
want(!button.hidden && /^Couple \(2 wagons \d+ m behind\)$/.test(offered), `the button offers the two wagons (it says "${offered}")`);

button.click();
for (let left = 60; left > 0 && t.vehicles.length !== 3; left -= 0.25) game.run(0.25);
await h.frames();
const last = game.meetings.at(-1), says = document.getElementById('drive').textContent;
want(t.vehicles.length === 3 && t.picked === 2, 'both wagons are part of the train');
want(game.wagons.cuts.length === 1, 'the cut stands on the track no more');
want(says === 'Coupled: 2 wagons', `the desk says so (it says "${says}")`);
want(button.hidden, 'nothing more is offered');
want(last?.kind === 'couple' && last.coupled === 2 && last.into === 'wagons' && last.by === t.name, 'the meeting is recorded');

h.points('in', 'auto');
const from = t.s;
want(h.drive(t, 3, 120, () => t.s >= from + 100), 'drawn out 100 m');
h.halt(t);
await h.frames();
want(!t.derailed && t.vehicles.length === 3 && t.vehicles.every(v => v.parent === t.group), 'the train is whole and on the rails');
want(game.clashes === 0, 'no clash');       // (one train runs on this scene, so this cannot fail: it is evidence of nothing)
return { ok: !failed.length, failed, offered, vehicles: t.vehicles.length, picked: t.picked, meetings: game.meetings, clashes: game.clashes };
