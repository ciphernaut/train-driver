// Three wagons are fetched from the yard of the coupling test line, set down out on the main line,
// picked up again there and pushed back into the siding they came from, by the desk's buttons.
//   PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-couple-test&stand=west,-60' tools/couple-checks/yard.js
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, t = game.train, S = game.shunt, $ = id => document.getElementById(id), { failed, want } = h.checks();
/** Lay every train's way again after points were set. */
const reroute = () => { for (const x of game.trains) x.reroute(); };
const wait = (max, done) => { for (let left = max; left > 0 && !done(); left -= 0.25) game.run(0.25); return done(); };
await h.frames();

// The yard: nobody works it, and it has the first of the cuts src/main.js gives every yard.
want(S && !S.engine && S.cuts.length === 1, 'the yard has no pilot and one cut');
const cut = S.cuts[0], road = cut.road, n = cut.vehicles.length;
want(n === 3, `three wagons in it (${n})`);

// Backed in to them.
h.points('yd', 'branch');
S.net.setRoad(road);
reroute();
want(h.drive(t, -3, 400, () => S.near(t)), 'backed into the yard, the engine comes near the wagons');
h.halt(t);
await h.frames();
const offer = /^Couple \(3 wagons \d+ m behind\)$/;
want(!$('couple').hidden && offer.test($('couple').textContent), `the button offers the three wagons (it says "${$('couple').textContent}")`);

$('couple').click();
want(wait(60, () => S.towed(t).length === 1), 'they are coupled');
await h.frames();
want(S.towed(t).length === 1 && t.vehicles.length === 1, 'they are in tow, no part of the train');
want($('drive').textContent === 'Coupled: 3 wagons', `the desk says so (it says "${$('drive').textContent}")`);
want(!$('uncouple').hidden && $('uncouple').textContent === 'Set down 3 wagons', `the button offers to set them down (it says "${$('uncouple').textContent}")`);

// Out on to the main line.
const onLine = x => !x.standsOn().some(seg => seg.yard || seg.sw);
want(h.drive(t, 3, 400, () => onLine(t) && onLine(cut)), 'drawn out on to the main line, wagons and all');
h.halt(t);
await h.frames();

// Refused with the engine off the rails (only said to be, for the length of the click), and in the line's words.
t.derailed = {}; $('uncouple').click(); t.derailed = null;
await h.frames();
want(S.towed(t).length === 1 && $('drive').textContent === 'the train is off the rails', `off the rails, nothing is set down (it says "${$('drive').textContent}")`);

// Set down there, while it still drifts a little: it is brought to a stand.
t.speed = 0.2; $('uncouple').click();
want(t.speed === 0, 'setting down brings the train to a stand');
await h.frames();
want(S.towed(t).length === 0 && S.cuts.length === 0, 'the yard has them no more');
want(game.wagons.cuts.includes(cut) && cut.group.parent === game.wagons.group, 'they are the line\'s');
want($('uncouple').hidden, 'nothing more is offered to set down');

// Drawn clear, and picked up again at the tail.
const from = t.s;
want(h.drive(t, 2, 60, () => t.s >= from + 15), 'drawn 15 m clear');
h.halt(t);
await h.frames();
want(game.wagons.near(t)?.cut === cut && !$('couple').hidden && offer.test($('couple').textContent), `the line offers them (the button says "${$('couple').textContent}")`);
$('couple').click();
want(wait(60, () => t.vehicles.length === 1 + n), 'they are coupled again');
want(t.picked === n && !game.wagons.cuts.includes(cut), 'they are part of the train');

// Pushed back into their siding, all of the train clear of the yard's points.
reroute();
const y1 = game.track.switches.find(s => s.id === 'y1'), clearAt = Math.max(...Object.values(y1.legs).flat().map(seg => Math.max(...seg.u))) + 1;
want(h.drive(t, -2, 600, () => t.standsOn().every(seg => seg.yard && !seg.sw) && S.front(t) > clearAt), 'pushed back into the siding');
h.halt(t);
await h.frames();
want($('uncouple').textContent === 'Set down 3 wagons', `the button offers to set them down (it says "${$('uncouple').textContent}")`);
const mine = t.vehicles.slice(1);
// (Seen from 500 m off as the yard takes them, so drawn from their far-off stand-ins; close to again, below, they must be themselves.)
const lookFrom = async m => { const p = mine[0].position, from = p.clone(); from.y += m; from.x += 1; game.rig.teleport(from, p); await h.frames(); };
await lookFrom(500);
want(mine.every(v => v.userData.far?.visible), 'far off, the wagons are drawn from their stand-ins');
$('uncouple').click();
await h.frames();
want(S.cuts.length === 1 && S.cuts[0].road === road && S.cuts[0].vehicles.length === n, 'they are the yard\'s again, in the same siding');
want(t.vehicles.length === 1 && t.picked === 0, 'the engine is alone');
await lookFrom(20);
want(mine.every(v => !v.userData.far?.visible && v.userData.model.visible), 'close to, the wagons the yard took are drawn in full');
want(!game.wagons.cuts.some(c => c.vehicles.some(v => mine.includes(v))), 'the line has none of them');
want($('uncouple').hidden, 'nothing more is offered to set down');

want(!t.derailed, 'the engine is on the rails');
want(!game.meetings.some(m => m.kind === 'accident'), 'no meeting was an accident');
want(game.clashes === 0, 'no clash');       // (one train runs on this scene, so this cannot fail: it is evidence of nothing)
return { ok: !failed.length, failed, wagons: n, road, yardCuts: S.cuts.length, lineCuts: game.wagons.cuts.length, meetings: game.meetings, clashes: game.clashes };
