import { test } from 'node:test';
import assert from './assert.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { buildTrack } from '../src/world.js';
import { locate, DEFAULT_LAYOUT } from '../src/layout.js';
import { buildBlocks, updateSignals } from '../src/signals.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { blockFor, NoRails } from '../src/gauge.js';
import { MEET } from '../src/couple.js';
import { buildWagons } from '../src/wagons.js';
import { shuntNet, buildShunt } from '../src/shunt.js';
import { WORLDS } from '../src/worlds.js';
import { runWorld } from '../tools/run-world.mjs';
import { layout as LINE } from '../generators/couple-test-line.mjs';
import { layout as THORNFIELD } from '../generators/thornfield-line.mjs';

const STD = undefined, NARROW = [0.861], BOTH = [1.435, 0.861];
/** A stand-in vehicle: its length and the gauges it can be set to, nothing to see. */
const stock = (gaugesM, lengthM = 6, more = {}) => buildPackVehicle({ id: `test-${gaugesM ? gaugesM.join('-') : 'std'}-${lengthM}`, kind: 'train', train: { lengthM, ...(gaugesM && { gaugesM }), ...more } }, new THREE.Group());
/** The test line and its blocks (sections `maxLen` metres long at most; 450 if not said), with nothing standing on it. */
function world(maxLen, extra = {}) {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'), [], maxLen);
  const met = [], found = [];
  return { track, met, found, wagons: buildWagons(track, { onMeet: m => met.push(m), onFound: c => found.push(c), ...extra }) };
}
/** A train with its front `alongM` past a label: in the test's hand, or (`auto`) its own driver's; `back`: facing against the way the line is laid. */
function train(track, name, label, alongM, gauges = [STD], { back = false, auto = false } = {}) {
  const t = new Train(track, gauges.map(g => stock(g)), []), loc = locate(track, label, alongM);
  t.auto = auto; t.name = name;
  t.place(back ? { ...loc, dir: -loc.dir } : loc);
  t.update(0);
  return t;
}
/** One step of the game for these trains, in the order src/main.js makes it. */
const step = (w, trains, dt = 0.05) => { for (const t of trains) t.update(dt); w.shunt?.meet(dt, trains); w.wagons.meet(dt, trains); w.wagons.update(dt); updateSignals(w.track, dt); };
const run = (w, trains, seconds) => { for (let i = 0; i < seconds / 0.05; i++) step(w, trains); };
/**
 * Work the regulator to go `way` (1 ahead, -1 back) at about `pace` m/s, until something brings the train to a stand,
 * it comes off, `until()` says so or `seconds` pass; then brake, and ten seconds more.
 */
function creep(w, P, way, pace, { seconds = 200, until = () => false } = {}) {
  P.dir = way; P.brake = 0;
  let moved = false;
  for (let i = 0; i < seconds / 0.05; i++) {
    P.throttle = Math.abs(P.speed) < pace ? 0.5 : 0;
    step(w, [P]);
    if (Math.abs(P.speed) > 0.3) moved = true;
    if (P.derailed || (moved && P.speed === 0) || until()) break;
  }
  P.throttle = 0; P.brake = 1;
  run(w, [P], 10);
  return P;
}
const points = (track, id) => track.switches.find(s => s.id === id);
const blocksOf = t => [...new Set(t.standsOn().map(blockFor))];
const gapBehind = (P, other) => P.s - P.length - P.spanOf(other).to, gapAhead = (P, other) => P.spanOf(other).from - P.s;
const near = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);

test('the coupling test line is sound, is a scene pack in no list of worlds, and the pack holds it as it is now', () => {
  const check = spawnSync('node', ['tools/check-layout.mjs', 'generators/couple-test-line.mjs'], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.match(check.stdout, /every end is joined/);
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-couple-test/manifest.json', import.meta.url), 'utf8'));
  assert.equal(pack.kind, 'scene');
  assert.deepEqual(pack.scene.layout, LINE);
  assert.equal(WORLDS.some(w => w.id === 'scene-couple-test'), false);
});
test('where another train lies on this one\'s route: ahead, behind, facing either way, or not on it at all', () => {
  const { track } = world(), P = train(track, 'P', 'mid', 20);
  const ahead = train(track, 'A', 'mid', 60, [STD, STD]), behind = train(track, 'B', 'mid', -10, [STD], { back: true }), off = train(track, 'S', 'siding', 0);
  near(P.spanOf(ahead).from - P.s, 40 - 12.6, 'the tail of the one ahead');          // two of 6 m and a coupling's 0.6
  near(P.spanOf(ahead).to - P.s, 40, 'its front');
  assert.equal(P.spanOf(ahead).same, true);
  near(P.s - P.length - P.spanOf(behind).to, 20 - 6 + 10 - 6, 'the one behind, which faces the other way: its tail is the nearer');
  near(P.spanOf(behind).to - P.spanOf(behind).from, 6, 'its length');
  assert.equal(P.spanOf(behind).same, false);
  assert.equal(P.spanOf(off), null);
  near(ahead.spanOf(P).to, ahead.s - 12.6 - (40 - 12.6), 'and the other way about');
});
test('wagons stand where a layout says, owning no block, marking the pieces and the block under them', () => {
  const { track, wagons } = world();
  const a = wagons.stand([stock(), stock()], locate(track, 'siding'), { facing: -1 }), b = wagons.stand([stock()], locate(track, 'mid', 60));
  assert.ok(wagons.cuts.length === 2 && wagons.cuts[0] === a && wagons.cuts[1] === b);
  assert.deepEqual([a.auto, a.accidents, a.unsignalled, a.service, a.name, a.status, a.hidden], [false, false, true, 'wagons', 'wagons', 'standing', false]);
  near(a.length, 12.6, 'two wagons');
  assert.equal(a.owned.size + b.owned.size, 0);
  assert.ok(a.standsOn().length >= 3 && a.standsOn().every(seg => seg.wagons.has(a) && !seg.wagons.has(b)));
  assert.ok(blocksOf(a).length === 1 && blocksOf(a)[0].wagons.size === 1 && blocksOf(a)[0].wagons.has(a));
  assert.notEqual(blocksOf(a)[0], blocksOf(b)[0]);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, a.standsOn().length + b.standsOn().length);
  assert.ok(a.group.parent === wagons.group && b.group.parent === wagons.group);
  // facing -1: its front is at the label and the rest lies on towards the buffers
  const at = locate(track, 'siding');
  assert.ok(a.standsOn().includes(at.seg) && a.path.find(e => e.seg === at.seg).dir === -at.dir);
  // taken away, nothing is left of it on the track
  assert.equal(wagons.release(a), a);
  assert.ok(wagons.cuts.length === 1 && wagons.cuts[0] === b);
  assert.equal(track.segments.filter(seg => seg.wagons?.has(a)).length, 0);
  assert.equal(blocksOf(a)[0].wagons.size, 0);
});
test('wagons cannot be stood on points, on the changer, in a yard that is worked, or where they have no rails', () => {
  const { track, wagons } = world();
  assert.throws(() => wagons.stand([stock(), stock()], locate(track, 'in', 8)), /wagons cannot stand there: not on points/);
  assert.throws(() => wagons.stand([stock(BOTH)], locate(track, 'ch', 3)), /wagons cannot stand there: not on the gauge changer/);
  assert.throws(() => wagons.stand([stock()], locate(track, 'deep')), NoRails);
  assert.equal(wagons.cuts.length, 0);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
  assert.ok(wagons.stand([stock()], locate(track, 'yardStem', 30)));               // no yard is worked here: its track is plain track
  const worked = world(undefined, { shunt: {} });
  assert.throws(() => worked.wagons.stand([stock()], locate(worked.track, 'yardStem', 30)), /wagons cannot stand there: .*yard/);
});
test('wagons whose front is clear but whose tail is on points are refused; clear of them, they stand', () => {
  const { track, wagons } = world(), two = () => [stock(), stock()];
  for (const [label, alongM] of [['in', 14], ['in', 18], ['in', 24], ['yd', 14], ['y1', 14]]) {
    assert.throws(() => wagons.stand(two(), locate(track, label, alongM)), /wagons cannot stand there: not on points/, `${label} +${alongM}`);
  }
  assert.equal(wagons.cuts.length, 0);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
  const cut = wagons.stand(two(), locate(track, 'in', 30));
  assert.ok(wagons.cuts.length === 1 && cut.standsOn().every(seg => !seg.sw));
});
test('wagons whose front is just outside a yard that is worked and whose tail is in it are refused', () => {
  const { track, wagons } = world(undefined, { shunt: {} }), first = locate(track, 'yardStem').seg, { seg, end } = first.ends[0][0];
  assert.ok(first.yard && !seg.yard && !seg.sw && end === 1, 'the front goes on the last piece before the yard');
  const loc = { seg, d: seg.len / 2, dir: 1 };
  assert.throws(() => wagons.stand([stock(), stock()], loc, { facing: -1 }), /wagons cannot stand there: .*yard/);
  assert.equal(wagons.cuts.length, 0);
});
test('a wagon that changes gauge stands standard on four rails unless the layout says narrow; one that cannot is left as it is', () => {
  const { track, wagons } = world();
  const plain = wagons.stand([stock(BOTH)], locate(track, 'stub')), set = wagons.stand([stock(BOTH), stock()], locate(track, 'four'), { gauge: 'narrow' });
  assert.deepEqual(plain.vehicles.map(v => v.userData.gauge), ['standard']);
  assert.deepEqual(set.vehicles.map(v => [v.userData.gauge, v.userData.slide]), [['narrow', 1], ['standard', 0]]);
  set.update(0); set.update(0);
  assert.deepEqual(set.vehicles.map(v => v.userData.gauge), ['narrow', 'standard']);
  // on standard track the layout's wish cannot be met, and the wagon stands standard
  const no = wagons.stand([stock(BOTH)], locate(track, 'mid'), { gauge: 'narrow' });
  assert.deepEqual(no.vehicles.map(v => v.userData.gauge), ['standard']);
});
test('a hidden cut is found by a train in the player\'s hand within 40 m, and by nothing else', () => {
  const w = world(), { track, wagons, found } = w;
  const cut = wagons.stand([stock()], locate(track, 'east', 30), { hidden: true });
  assert.deepEqual([cut.hidden, wagons.shown().length, cut.group.parent === wagons.group], [true, 0, true]);
  const T = train(track, 'T', 'east', 10, [STD], { auto: true });                  // 20 m off, its own driver's
  step(w, [T]);
  assert.equal(cut.hidden, true);
  const P = train(track, 'P', 'east', -60);                                        // 90 m off
  step(w, [T, P]);
  assert.equal(cut.hidden, true);
  P.place(locate(track, 'east')); P.update(0);                                     // 30 m off
  step(w, [T, P]);
  assert.equal(cut.hidden, false);
  assert.ok(found.length === 1 && found[0] === cut && wagons.shown().length === 1 && wagons.shown()[0] === cut);
});
test('a train with its own driver waits at the signal of a section wagons stand in, and runs on when they are taken away', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 60)), T = train(track, 'T', 'start', 20, [STD, STD], { auto: true });
  run(w, [T], 300);
  assert.deepEqual([T.status, T.waiting, T.speed], ['waiting at a red signal', true, 0]);
  assert.equal(T._blocker, cut);
  assert.ok(gapAhead(T, cut) > 150, 'it stands short of the points before that section');
  assert.equal(blocksOf(cut)[0].owner, null);
  assert.notEqual(blockFor(T.path[T._at(T.s)].seg), blocksOf(cut)[0]);
  wagons.release(cut).group.removeFromParent();
  run(w, [T], 300);
  assert.equal(T.status, 'end of the line');
  assert.equal(T.derailed, null);
});
test('a plain section\'s signal is red while wagons stand in it, for a train with its own driver; a train in the player\'s hand is let in', () => {
  const w = world(200), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'east')), b = blocksOf(cut)[0], signals = track.signals.filter(s => s.protects === b);
  assert.equal(b.kind, 'plain');
  assert.equal(signals.length, 1);
  updateSignals(track, 0);
  assert.equal(signals[0].clear, false);
  assert.ok(track.signals.some(s => s.protects.kind === 'plain' && s.protects !== b && s.clear), 'an empty plain section shows clear');
  const T = train(track, 'T', 'mid', 20, [STD, STD], { auto: true });
  run(w, [T], 300);
  assert.deepEqual([T.status, signals[0].clear], ['waiting at a red signal', false]);
  assert.equal(T._blocker, cut);
  assert.ok(gapAhead(T, cut) > 30 && blockFor(T.path[T._at(T.s)].seg) !== b);
  // the same place, in the player's hand: never held, the signal clears as the section is set for it
  const v = world(200), cut2 = v.wagons.stand([stock()], locate(v.track, 'east')), b2 = blocksOf(cut2)[0], sig = v.track.signals.find(s => s.protects === b2);
  const P = train(v.track, 'P', 'mid', 20);
  let cleared = false, held = false;
  creep(v, P, 1, 3, { until: () => { cleared ||= sig.clear; held ||= P.waiting; return blockFor(P.path[P._at(P.s)].seg) === b2; } });
  assert.deepEqual([cleared, held], [true, false]);
  assert.equal(b2.owner, P);
});
test('in a section of its own a train with its own driver stops ten metres short of wagons standing ahead', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'east')), T = train(track, 'T', 'mid', 20, [STD, STD], { auto: true });
  assert.equal(blockFor(T.path[T._at(T.s)].seg), blocksOf(cut)[0]);
  run(w, [T], 300);
  near(gapAhead(T, cut), MEET.standOff, 'how far short', 0.5);
  assert.deepEqual([T.status, T.speed, T.derailed], ['waiting at a red signal', 0, null]);
  assert.equal(T._blocker, cut);
  // wagons behind it hold nothing
  const v = world(), back = v.wagons.stand([stock()], locate(v.track, 'mid')), U = train(v.track, 'U', 'mid', 40, [STD], { auto: true });
  run(v, [U], 120);
  assert.ok(U.s > 250 && back.derailed === null);
});
test('run-world stands a layout\'s wagons, and the engine that waits there does not move', async () => {
  const r = await runWorld({ layout: LINE, trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'mid', alongM: 20, waits: true }], seconds: 60 });
  assert.deepEqual([r.clashes, r.derailed, r.met], [0, [], []]);
  assert.deepEqual(r.wagons.map(c => [c.vehicles, c.hidden, c.blocks.length]), [[2, false, 1], [1, true, 1]]);
  assert.equal(r.ends[0].kmh, 0);
  // an engine with its own driver, started west of the wagon that stands hidden on the main line, waits at the signal of its section
  const go = await runWorld({ layout: LINE, trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'start', alongM: 20 }], seconds: 300 });
  assert.deepEqual([go.clashes, go.derailed, go.ends[0].kmh, go.ends[0].blocker], [0, [], 0, 'wagons']);
});
test('backed on to slowly, wagons in a siding couple: they are part of the train, and nothing of them is left on the track', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'siding'), { facing: -1 }), P = train(track, 'P', 'mid', 20);
  const stood = cut.vehicles.map(v => v.position.clone());
  assert.equal(wagons.near(P), null);                                    // more than 30 m off
  points(track, 'in').mode = 'branch';
  creep(w, P, -1, 1.2);
  assert.deepEqual(P.vehicles.map(v => v.userData.length), [6, 5, 8]);
  assert.deepEqual([P.picked, wagons.cuts.length, wagons.said, P.derailed, P.speed], [2, 0, 'Coupled: 2 wagons', null, 0]);
  near(P.length, 20.2, 'the train with them');
  P.vehicles.slice(1).forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, `wagon ${i} moved`, 1e-3));
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
  assert.deepEqual(met.map(m => [m.kind, m.coupled]), [['couple', 2]]);
  assert.ok(met[0].by === P && met[0].into === cut && met[0].speed > 1 && met[0].speed <= MEET.easy);
  // drawn out through the points on to the main line, they come too and the train holds every section it stands in
  const from = P.s;
  creep(w, P, 1, 3, { until: () => P.s > from + 90 });
  assert.deepEqual([P.vehicles.length, P.derailed, P.standsOn().some(seg => seg.sw)], [3, null, false]);
  assert.ok(blocksOf(P).length >= 1 && blocksOf(P).every(b => b.owner === P));
});
test('wagons that face the other way couple all the same, each where it stood', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'mid', -40), { facing: -1 }), P = train(track, 'P', 'mid', 20);
  const stood = new Map(cut.vehicles.map(v => [v, v.position.clone()]));
  creep(w, P, -1, 1.2);
  assert.deepEqual(P.vehicles.map(v => v.userData.length), [6, 8, 5]);     // the nearer wagon is next to the engine
  for (const v of P.vehicles.slice(1)) near(v.position.distanceTo(stood.get(v)), 0, 'a wagon moved', 1e-3);
  assert.deepEqual([P.picked, wagons.cuts.length, wagons.said], [2, 0, 'Coupled: 2 wagons']);
});
test('the desk is offered wagons within 30 m behind the tail, and the train is drawn up to them', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid')), P = train(track, 'P', 'mid', 18.6);   // its tail 12.6 m past the label, where the wagons' front is
  const n = wagons.near(P);
  assert.ok(n.cut === cut && n.way === -1);
  near(n.gapM, 12.6, 'how far off');
  assert.equal(wagons.couple(P), '');
  let t = 0;
  for (; t < 60 && wagons.cuts.length; t += 0.05) step(w, [P]);
  assert.ok(t < MEET.drawUpS, `drawn up in ${t.toFixed(1)} s`);
  assert.deepEqual([P.vehicles.length, P.picked, P.speed, P.throttle, met[0].kind, met[0].coupled], [3, 2, 0, 0, 'couple', 2]);
  assert.equal(wagons.near(P), null);
  // nothing within reach, wagons ahead only, a train with its own driver, one going too fast: nothing is offered
  const Q = train(track, 'Q', 'east', 0);
  assert.equal(wagons.near(Q), null);
  assert.equal(wagons.couple(Q), 'no wagons within 30 m behind the train');
  const v = world(), ahead = v.wagons.stand([stock()], locate(v.track, 'mid', 40)), behind = v.wagons.stand([stock()], locate(v.track, 'mid', 4)), R = train(v.track, 'R', 'mid', 20);
  assert.ok(v.wagons.near(R).cut === behind && ahead.hidden === false);
  R.auto = true; assert.equal(v.wagons.near(R), null);
  R.auto = false; R.speed = -(MEET.bump + 0.5); assert.equal(v.wagons.near(R), null);
});
test('met with the front, wagons stop the train and do not couple; an engine that does not couple takes nothing', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 80)), P = train(track, 'P', 'mid', 20);
  creep(w, P, 1, 1.2);
  near(gapAhead(P, cut), MEET.gap, 'buffered up');
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, wagons.said, met.length, met[0].kind, met[0].coupled], [1, 0, 1, '', 1, 'couple', 0]);
  // pressing on against them is not told again, and moves nothing
  P.dir = 1; P.brake = 0; P.throttle = 0.6;
  run(w, [P], 10);
  assert.equal(met.length, 1);
  near(gapAhead(P, cut), MEET.gap, 'still buffered up', 0.05);
  const v = world(), cut2 = v.wagons.stand([stock()], locate(v.track, 'mid'));
  const X = new Train(v.track, [stock(STD, 6, { couples: false })], []);
  X.auto = false; X.name = 'Gadfly'; X.place(locate(v.track, 'mid', 20)); X.update(0);
  assert.equal(v.wagons.near(X), null);
  creep(v, X, -1, 1.2);
  near(gapBehind(X, cut2), MEET.gap, 'buffered up');
  assert.deepEqual([X.vehicles.length, X.picked, v.wagons.cuts.length, v.wagons.said], [1, 0, 1, 'Gadfly does not couple']);
});
test('too fast, both come off, and the wagons are back on in a minute and a half; with accidents off nothing comes off', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', -40)), P = train(track, 'P', 'mid', 20);
  creep(w, P, -1, 6);
  assert.ok(P.derailed && P.derailed.minor && P.derailed.into === 'wagons' && !P.derailed.selfRight);
  assert.ok(cut.derailed && cut.derailed.minor && cut.derailed.selfRight === MEET.righted);
  assert.deepEqual([wagons.said, P.vehicles.length, wagons.cuts.length, met.map(m => m.kind).join()], ['Too fast to couple: off the road', 1, 1, 'accident']);
  assert.ok(met[0].speed > MEET.bump && met[0].coupled === 0);
  run(w, [P], 100);
  assert.equal(cut.derailed, null);
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)), 'marked where it stands');
  assert.equal(wagons.near(P), null);                                    // the train is still off the road: it waits for the crane, as any train does
  // an engine that never has an accident (?accidents=off) jolts them and couples
  const v = world(), cut2 = v.wagons.stand([stock(), stock()], locate(v.track, 'mid', -40)), Q = train(v.track, 'Q', 'mid', 20);
  Q.accidents = false;
  creep(v, Q, -1, 6);
  assert.deepEqual([Q.derailed, cut2.derailed, Q.vehicles.length, v.met.map(m => m.kind).join()], [null, null, 3, 'jolt']);
  assert.ok(v.met[0].speed > MEET.bump);
});
test('a wagon set narrow on four rails is fetched into the narrow road by a narrow engine; a standard engine takes one over the changer', () => {
  const w = world(), { track, wagons } = w;
  wagons.stand([stock(BOTH)], locate(track, 'four'), { gauge: 'narrow' });
  const N = train(track, 'N', 'deep', 0, [NARROW]);
  creep(w, N, -1, 1.2);
  assert.deepEqual([N.vehicles.length, N.picked, N.vehicles.map(v => v.userData.gauge).join()], [2, 1, 'narrow,narrow']);
  points(track, 'fork').mode = 'branch';
  creep(w, N, 1, 3);
  assert.deepEqual([N.derailed, N.path[N._at(N.s)].seg.gauge, N.path[N._at(N.s - N.length)].seg.gauge, N.vehicles.map(v => v.userData.gauge).join()], [null, 'narrow', 'narrow', 'narrow,narrow']);
  // a standard engine and a wagon that changes: picked up on standard track, hauled over the changer
  const v = world();
  v.wagons.stand([stock(BOTH)], locate(v.track, 'east', -20));
  const E = train(v.track, 'E', 'east', 10), four = locate(v.track, 'four').seg;
  creep(v, E, -1, 1.2);
  assert.deepEqual([E.vehicles.length, E.vehicles.map(u => u.userData.gauge).join()], [2, 'standard,standard']);
  creep(v, E, 1, 1.2, { seconds: 400, until: () => E.path[E._at(E.s - E.length)].seg === four });
  assert.deepEqual([E.derailed, E.vehicles.map(u => u.userData.gauge).join(), E.path[E._at(E.s - E.length)].seg.gauge], [null, 'standard,narrow', 'both']);
  // and a standard engine cannot follow a narrow wagon on to the narrow road: it is held to track with both
  const x = world();
  x.wagons.stand([stock(BOTH)], locate(x.track, 'four', 10), { gauge: 'narrow' });
  const S = train(x.track, 'S', 'four', 30);
  creep(x, S, -1, 1.2);
  assert.equal(S.vehicles.length, 2);
  points(x.track, 'fork').mode = 'branch';
  creep(x, S, 1, 2);
  assert.ok(S.derailed === null && S.standsOn().every(seg => seg.gauge === 'both'));
});
test('the piece under the train\'s tail decides who has rails: a standard wagon met from the narrow road does not couple, a narrow one met from the changer does', () => {
  const w = world(), { track, wagons, met } = w;
  points(track, 'fork').mode = 'branch';
  // (the wagon next to the engine is the one asked: the far one of these two is narrow, and would do)
  const mixed = wagons.stand([stock(), stock(NARROW)], locate(track, 'fork', -0.3)), N = train(track, 'N', 'deep', 0, [NARROW]);
  creep(w, N, -1, 1.2);
  assert.equal(N.path[N._at(N.s - N.length)].seg.gauge, 'narrow');
  near(gapBehind(N, mixed), MEET.gap, 'buffered up');
  assert.deepEqual([N.vehicles.length, N.picked, wagons.cuts.length, wagons.said, met.length, met[0].coupled], [1, 0, 1, 'wagons has no rails there', 1, 0]);
  // a standard engine with its tail on the changer and its front on standard track
  const v = world(), ch = locate(v.track, 'ch').seg;
  v.wagons.stand([stock(NARROW)], locate(v.track, 'ch', ch.len + 6.2));
  const E = train(v.track, 'E', 'stdEnd', -20, [STD, STD], { back: true });
  creep(v, E, -1, 1.2);
  assert.deepEqual([E.vehicles.length, E.picked, v.wagons.said], [3, 1, 'Coupled: 1 wagon']);
});
test('wagons off the rails are not offered and do not couple; back on, they are and do', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid')), P = train(track, 'P', 'mid', 18);
  assert.ok(wagons.near(P));
  cut.derail(1, false, true); cut.derailed.selfRight = 60;
  assert.equal(wagons.near(P), null);
  assert.equal(wagons.couple(P), 'no wagons within 30 m behind the train');
  creep(w, P, -1, 1.2, { seconds: 30 });
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, wagons.said, P.derailed, P.speed], [1, 0, 1, '', null, 0]);
  assert.ok(cut.derailed);
  creep(w, P, 1, 1.2, { seconds: 12 });
  run(w, [P], 60);
  assert.equal(cut.derailed, null);
  assert.ok(wagons.near(P)?.cut === cut);
  creep(w, P, -1, 1.2);
  assert.deepEqual([P.vehicles.length, P.picked], [2, 1]);
});
test('a train is drawn up for forty seconds at most, and no longer than until it has coupled: then its levers are its driver\'s again', () => {
  // the wagons are taken away as it comes: it gives up after 40 s, and till then takes the brake off again
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 60)), P = train(track, 'P', 'mid', 90), held = () => { P.brake = 1; step(w, [P]); return P.brake; };
  assert.equal(wagons.couple(P), '');
  wagons.release(cut).group.removeFromParent();
  run(w, [P], MEET.drawUpS - 1);
  assert.equal(held(), 0);
  run(w, [P], 2);
  assert.equal(held(), 1);
  // coupled, it is let go at once
  const v = world(), Q = train(v.track, 'Q', 'mid', 18);
  v.wagons.stand([stock()], locate(v.track, 'mid'));
  assert.equal(v.wagons.couple(Q), '');
  for (let t = 0; t < 40 && !Q.picked; t += 0.05) step(v, [Q]);
  assert.equal(Q.picked, 1);
  Q.dir = 1; Q.brake = 1; Q.throttle = 0;
  step(v, [Q]);
  assert.deepEqual([Q.dir, Q.brake, Q.throttle], [1, 1, 0]);
});
test('struck too hard, wagons are thrown on the way the train was going, whichever way they face', () => {
  for (const facing of [1, -1]) {
    const w = world(), { track, wagons } = w;
    const cut = wagons.stand([stock(), stock()], locate(track, 'mid', -40), { facing }), P = train(track, 'P', 'mid', 20);
    const from = P.lead.position.clone(), far = () => Math.min(...cut.vehicles.map(v => v.position.distanceTo(from))), stood = far();
    creep(w, P, -1, 6);
    assert.ok(cut.derailed, 'off');
    assert.ok(far() > stood + 0.1, `facing ${facing}: ${stood.toFixed(2)} m off, then ${far().toFixed(2)}`);
  }
});
test('the breakdown crane comes to a train that came off against wagons from the wagons\' side, though they stand between', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', 100)), P = train(track, 'P', 'mid', 200);
  creep(w, P, -1, 6);
  assert.ok(P.derailed && cut.derailed && blocksOf(P)[0] === blocksOf(cut)[0]);
  const crane = train(track, 'Crane', 'start', 60, [STD, STD], { auto: true });
  Object.assign(crane, { accidents: false, service: 'breakdown', errand: { train: P, pos: P.lead.position.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 } });
  run(w, [P, crane], 200);
  assert.deepEqual([crane.errand.arrived, crane.errand.far, crane.speed, crane.derailed], [true, true, 0, null]);
  assert.equal(cut.derailed, null);                                      // (back on by themselves, and still between them)
  assert.ok(gapAhead(crane, cut) > MEET.standOff - 1 && gapAhead(crane, cut) < gapAhead(crane, P));
});
test('wagons set back on the rails stand as before: their status says so, and they are nobody\'s to drive', () => {
  const w = world(), cut = w.wagons.stand([stock()], locate(w.track, 'mid')), stood = cut.lead.position.clone();
  cut.derail(1, false, true); cut.derailed.selfRight = 5;
  run(w, [], 2);
  assert.notEqual(cut.status, 'standing');
  run(w, [], 20);
  assert.deepEqual([cut.derailed, cut.status, cut.auto, cut.speed], [null, 'standing', false, 0]);
  near(cut.lead.position.distanceTo(stood), 0, 'where it stood', 1e-3);
});
/** The breakdown crane, sent to `P` from `start` as `breakdown` in src/main.js sends it. */
function sendCrane(w, P) {
  const crane = train(w.track, 'Crane', 'start', 60, [STD, STD], { auto: true });
  return Object.assign(crane, { accidents: false, service: 'breakdown', errand: { train: P, pos: P.lead.position.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 } });
}
/** The rest of its errand: it arrives, works its time, the train is set back on the rails, and the crane is sent home. */
function craneWorks(w, P, crane) {
  for (let i = 0; i < 300 && !crane.errand.arrived; i++) run(w, [P, crane], 1);
  assert.equal(crane.errand.arrived, true, 'it has arrived');
  run(w, [P, crane], crane.errand.far ? 30 : 6);
  P.derailed.lift = true;
  for (let i = 0; i < 1200 && P.derailed; i++) step(w, [P, crane]);
  assert.equal(P.derailed, null);
  crane.errand = null; crane.reroute();
}
test('the crane\'s errand done, it holds nothing of the section the wagons stand in: the train comes back for them, takes them away, and the crane goes home', () => {
  const w = world(200), { track, wagons } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', 60)), P = train(track, 'P', 'mid', 110), section = blocksOf(cut)[0];
  creep(w, P, -1, 6);
  assert.ok(P.derailed && cut.derailed && blocksOf(P)[0] === section);
  const crane = sendCrane(w, P);
  craneWorks(w, P, crane);
  P.auto = true;                                                          // the train drives itself away, out of the section
  for (let i = 0; i < 6000 && P.standsOn().some(seg => blockFor(seg) === section); i++) step(w, [P, crane]);
  P.auto = false; P.throttle = 0; P.brake = 1;
  run(w, [P, crane], 20);
  assert.notEqual(section.owner?.name, 'Crane');
  assert.ok(!crane.standsOn().some(seg => blockFor(seg) === section), 'it stands in the wagons\' section');
  Object.assign(P, { dir: -1, brake: 0 });
  for (let i = 0; i < 6000 && !P.picked; i++) { P.throttle = Math.abs(P.speed) < 1.5 ? 0.4 : 0; step(w, [P, crane]); }
  assert.equal(P.picked, 2, `the train was let in: ${P.status}`);
  assert.equal(crane.speed, 0);
  const stoodAt = crane.s;
  P.auto = true; P.dir = 1;
  for (let i = 0; i < 6000 && crane.s < stoodAt + 100; i++) {
    step(w, [P, crane]);
    const on = new Set(P.standsOn());
    assert.ok(!crane.standsOn().some(seg => on.has(seg)), 'they stand on one piece of track');
  }
  assert.ok(crane.s >= stoodAt + 100, `the crane is on its way: ${crane.status}`);
});
test('a train that ran into wagons with its front: the crane, come up behind it, does not go into their section, nor on into the train', () => {
  const w = world(200), { track, wagons } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', 72)), P = train(track, 'P', 'mid', -10), section = blocksOf(cut)[0];
  creep(w, P, 1, 6);
  assert.ok(P.derailed && blocksOf(P)[0] === section);
  const crane = sendCrane(w, P);
  craneWorks(w, P, crane);
  for (let i = 0; i < 1200; i++) {
    step(w, [P, crane]);
    assert.ok(!crane.spanOf(P) || gapAhead(crane, P) > 5, 'it ran on into the train');
  }
  assert.ok(!crane.standsOn().some(seg => blockFor(seg) === section) && section.owner !== crane);
});
test('a train off the rails on the next track, and wagons on the crane\'s own beside it: its gang walks from the signal, and it is not left in the wagons\' section', () => {
  const w = world(200), { track, wagons } = w;
  const P = train(track, 'P', 'siding', 0);
  P.derail(1); run(w, [P], 10);
  const cut = wagons.stand([stock()], locate(track, 'west', 85)), section = blocksOf(cut)[0], crane = sendCrane(w, P);
  assert.notEqual(blocksOf(P)[0], section);
  craneWorks(w, P, crane);
  run(w, [P, crane], 60);
  assert.ok(!crane.standsOn().some(seg => blockFor(seg) === section) && section.owner !== crane, crane.status);
});
test('the breakdown crane on its errand waits at the signal of a section that holds only wagons, short of the points before it, and holds neither', () => {
  const w = world(200), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 60)), P = train(track, 'P', 'east', 60), pts = blockFor(points(track, 'in').legs.straight[0]);
  P.derail(1);
  assert.notEqual(blocksOf(P)[0], blocksOf(cut)[0]);                     // the wreck lies in a section beyond the wagons'
  const crane = sendCrane(w, P);
  for (let t = 0; t < 120; t += 0.05) {
    step(w, [P, crane]);
    for (const b of [pts, blocksOf(cut)[0]]) assert.notEqual(b.owner?.name, 'Crane', 'it has what it is not to have');
    for (const b of crane.standsOn().map(blockFor)) assert.equal(b.owner?.name, 'Crane', 'it is on a section it has not claimed');
  }
  assert.deepEqual([crane.speed, crane.waiting, crane.errand.arrived, crane.derailed], [0, true, false, null]);
  assert.equal(crane._blocker, cut);
});
test('set down where the train stands: the wagons stay a coupling\'s length behind it and mark their section; drawn clear of, they can be picked up again', () => {
  const w = world(), { track, wagons } = w;
  wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'mid', -40));
  const P = train(track, 'P', 'mid', 20);
  creep(w, P, -1, 1.2);
  assert.equal(P.picked, 2);
  const from = P.s;
  creep(w, P, 1, 3, { until: () => P.s > from + 60 });
  assert.equal(wagons.setDown(P), '');
  const cut = wagons.cuts[0];
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, cut.vehicles.map(v => v.userData.length).join(), cut.status, cut.unsignalled], [1, 0, 1, '5,8', 'standing', true]);
  near(gapBehind(P, cut), MEET.gap, 'the gap');
  near(cut.length, 13.6, 'their length');
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)) && blocksOf(cut).every(b => b.wagons.has(cut)) && cut.group.parent === wagons.group);
  assert.equal(wagons.near(P), null);                                    // still buffered up to them
  assert.equal(wagons.setDown(P), 'nothing is coupled');
  const at = P.s;
  creep(w, P, 1, 2, { until: () => P.s > at + 8 });
  assert.ok(wagons.near(P).cut === cut && gapBehind(P, cut) > 8);
  creep(w, P, -1, 1.2);
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, track.segments.filter(seg => seg.wagons?.size).length], [3, 2, 0, 0]);
});
test('not while moving, not on points, not on the changer; and only what was picked up', () => {
  const { track, wagons } = world();
  const P = train(track, 'P', 'mid', 20, [STD, STD, STD]);
  assert.equal(wagons.setDown(P), 'nothing is coupled');                 // the wagons a train came with are not set down
  P.picked = 2; P.speed = 1;
  assert.equal(wagons.setDown(P), 'stop first');
  const Q = train(track, 'Q', 'in', 14, [STD, STD, STD]);
  Q.picked = 2;
  assert.equal(wagons.setDown(Q), 'not on points');
  const C = train(track, 'C', 'ch', 12, [STD, BOTH, BOTH]);
  C.picked = 2;
  assert.equal(wagons.setDown(C), 'not on the gauge changer');
  assert.deepEqual([P.vehicles.length, Q.vehicles.length, Q.picked, C.vehicles.length, wagons.cuts.length], [3, 3, 2, 3, 0]);
  // an engine standing on the points sets down wagons that stand clear of them
  const Z = train(track, 'Z', 'in', 6, [STD, STD, STD]);
  Z.picked = 2;
  assert.ok(Z.standsOn().some(seg => seg.sw));
  assert.equal(wagons.setDown(Z), '');
  // one picked up behind a wagon the engine came with: only the last is set down
  const R = train(track, 'R', 'east', 0, [STD, STD, STD]);
  R.picked = 1;
  assert.equal(wagons.setDown(R), '');
  assert.deepEqual([R.vehicles.length, R.picked, wagons.cuts.length, wagons.cuts[1].vehicles.length], [2, 0, 2, 1]);
});
test('wagons set down across the end of a section close both sections to a train with its own driver', () => {
  let w, cut = null, P;
  for (let x = 100; x < 330 && !(cut && blocksOf(cut).length === 2); x += 3) {
    w = world(200); P = train(w.track, 'P', 'mid', x, [STD, STD, STD]); P.picked = 2;
    assert.equal(w.wagons.setDown(P), '');
    cut = w.wagons.cuts[0];
  }
  const [a, b] = blocksOf(cut);
  assert.ok(a && b && a.kind === 'plain' && b.kind === 'plain' && a.wagons.has(cut) && b.wagons.has(cut));
  creep(w, P, 1, 6, { seconds: 300, until: () => !P.owned.has(a) && !P.owned.has(b) });
  assert.ok(!P.owned.has(a) && !P.owned.has(b) && a.owner === null && b.owner === null);
  const T = train(w.track, 'T', 'start', 20, [STD], { auto: true });
  run(w, [T, P], 300);
  assert.equal(T._blocker, cut);
  assert.deepEqual([T.status, T.speed], ['waiting at a red signal', 0]);
  assert.ok(![a, b].includes(blockFor(T.path[T._at(T.s)].seg)));
  for (const sig of w.track.signals.filter(s => s.protects === a || s.protects === b)) assert.equal(sig.clear, false);
  // taken away, they hold it no longer: it comes on at least a section's length
  const stoodAt = T.s;
  w.wagons.release(cut).group.removeFromParent();
  run(w, [T, P], 120);
  assert.ok(T.s > stoodAt + 100 && T._blocker !== cut);
});
test('a wagon set narrow is still narrow when it is set down, on the narrow road and on four rails', () => {
  const { track, wagons } = world();
  const N = train(track, 'N', 'deep', 5, [NARROW, BOTH]), F = train(track, 'F', 'four', 10, [NARROW, BOTH]);
  F.vehicles[1].userData.gauge = 'narrow';
  F.update(0);
  for (const P of [N, F]) {
    P.picked = 1;
    assert.equal(P.vehicles[1].userData.gauge, 'narrow');
    assert.equal(wagons.setDown(P), '');
    const cut = wagons.cuts.at(-1);
    assert.equal(cut.vehicles[0].userData.gauge, 'narrow');
    cut.update(0); cut.update(0);
    assert.equal(cut.vehicles[0].userData.gauge, 'narrow');
  }
});
test('wagons still hidden are not offered, though a long vehicle\'s tail is within 30 m of them; found, they are', () => {
  const w = world(), { track, wagons } = w, cut = wagons.stand([stock(STD, 8)], locate(track, 'mid'), { hidden: true });
  const P = new Train(track, [stock(STD, 20)], []);
  P.auto = false; P.place(locate(track, 'mid', 49)); P.update(0);        // its tail 29 m from the wagon, its middle 43 m from the wagon's
  run(w, [P], 5);
  near(gapBehind(P, cut), 29, 'how far off');
  assert.equal(cut.hidden, true);
  assert.equal(wagons.near(P), null);
  assert.equal(wagons.couple(P), 'no wagons within 30 m behind the train');
  P.place(locate(track, 'mid', 44));                                     // 5 m nearer
  run(w, [P], 1);
  assert.ok(!cut.hidden && wagons.near(P).cut === cut);
});

/** The test line with its yard (no pilot in it, and no wagons until a test puts a cut there): `w.shunt`, and the wagons told of it. */
function yardWorld() {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'));
  const shunt = buildShunt(shuntNet(track, LINE.shunt)), met = [];
  return { track, shunt, met, wagons: buildWagons(track, { shunt, onMeet: m => met.push(m) }) };
}
/** An engine in the test's hand in a yard siding, 12 m short of the cut that stands there: facing it, or (`back`) with its tail to it. */
function inSiding(w, cut, name, back = false) {
  const P = new Train(w.track, [stock()], []), { shunt } = w;
  P.auto = false; P.name = name;
  shunt.net.setRoad(cut.road);
  const loc = shunt.net.spot(cut.road, shunt.rear(cut) - 12 - (back ? P.length : 0));
  P.place(back ? { ...loc, dir: -loc.dir } : loc);
  P.update(0);
  return P;
}
/** Is any of it on the yard's track; is all of it on plain track of the line (no points, none of the yard's)? */
const onYard = t => t.standsOn().some(seg => seg.yard), onLine = t => !t.standsOn().some(seg => seg.yard || seg.sw);

test('the yard\'s wagons towed out and set down on the line are the line\'s; picked up there and taken back into an empty siding, the yard\'s again', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock(STD, 5), stock(STD, 8)]));
  const cut = shunt.cuts[0], road = cut.road, P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);                                                   // the yard couples them at the engine's front
  assert.deepEqual([shunt.towed(P).length, P.vehicles.length, P.picked, shunt.cuts.length], [1, 1, 0, 0]);
  assert.equal(shunt.towed(P)[0], cut);
  // astride the points of the main line, out of the yard: the line's rule refuses, and they stay coupled
  creep(w, P, -1, 2, { seconds: 300, until: () => !onYard(cut) && cut.standsOn().some(seg => seg.sw) });
  assert.equal(wagons.setDown(P), 'not on points');
  assert.equal(shunt.towed(P)[0], cut);
  creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
  assert.ok(onLine(P) && onLine(cut) && !P.derailed);
  assert.equal(wagons.setDown(P), '');
  assert.deepEqual([shunt.towed(P).length, P.tows.length, shunt.cuts.length, shunt.stock.has(cut), wagons.cuts.length, cut.status], [0, 0, 0, false, 1, 'standing']);
  assert.equal(cut.towedBy, null);
  assert.equal(wagons.cuts[0], cut);
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)) && blocksOf(cut).every(b => b.wagons.has(cut)) && cut.group.parent === wagons.group);
  near(gapAhead(P, cut), MEET.gap, 'the gap');
  // the engine that brought them goes away east, out of their section
  const section = blocksOf(cut)[0];
  creep(w, P, -1, 4, { seconds: 300, until: () => !P.owned.has(section) });
  assert.ok(!P.owned.has(section));
  // another engine, from the west and facing west, backs on to them
  const Q = train(track, 'Q', 'start', 60, [STD], { back: true });
  creep(w, Q, -1, 1.2, { seconds: 400 });
  assert.deepEqual([Q.vehicles.map(v => v.userData.length).join(), Q.picked, wagons.cuts.length], ['6,5,8', 2, 0]);
  // it pushes them clear of the points, the points are set for the yard and the siding they came from, and it runs in
  const yd = points(track, 'yd'), clearOf = () => { const e = Q.path.find(x => x.seg.sw === yd); return !Q.occupies(yd) && e && Q.s < e.s0 - 8; };
  creep(w, Q, -1, 2, { seconds: 60, until: clearOf });
  yd.mode = 'branch'; shunt.net.setRoad(road); Q.reroute();
  creep(w, Q, 1, 3, { seconds: 400, until: () => Q.standsOn().every(seg => seg.yard) && shunt.front(Q) > shunt.net.roads[road].end - 8 });
  assert.ok(Q.standsOn().every(seg => seg.yard) && !Q.derailed);
  assert.equal(wagons.setDown(Q), '');
  assert.deepEqual([Q.vehicles.length, Q.picked, shunt.cuts.length, shunt.cuts[0].road, shunt.stock.has(shunt.cuts[0]), shunt.cuts[0].vehicles.length, wagons.cuts.length], [1, 0, 1, road, true, 2, 0]);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
});
test('in the yard the yard\'s rule holds: refused on its lead in its own words, the train whole again; and wagons stood by a layout are not for a yard', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  const Z = train(track, 'Z', 'yardStem', 20, [STD, STD, STD]);
  Z.picked = 2;
  assert.equal(wagons.setDown(Z), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([Z.vehicles.length, Z.picked, Z.vehicles.every(v => v.parent === Z.group), shunt.cuts.length, wagons.cuts.length], [3, 2, true, 0, 0]);
  near(Z.length, 19.2, 'its length');
  assert.throws(() => wagons.stand([stock()], locate(track, 'yardStem', 20)), /wagons cannot stand there/);
  // the yard's wagons in tow, still on the yard's lead: its words too, and they stay coupled; back in their siding, it takes them
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], road = cut.road, P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);
  const far = shunt.front(P);
  creep(w, P, -1, 2, { seconds: 200, until: () => cut.standsOn().some(seg => seg.sw) });
  assert.ok(onYard(cut) && cut.standsOn().some(seg => seg.sw));
  assert.equal(wagons.setDown(P), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([shunt.towed(P).length, wagons.cuts.length], [1, 0]);
  creep(w, P, 1, 2, { seconds: 200, until: () => shunt.front(P) > far - 3 });
  assert.equal(wagons.setDown(P), '');
  assert.deepEqual([shunt.towed(P).length, shunt.cuts.length, shunt.cuts[0].road, wagons.cuts.length], [0, 1, road, 0]);
});
test('wagons pushed into a siding ahead of the engine are taken where they stand, as a cut that faces the way the yard\'s own do', () => {
  const w = yardWorld(), { track, wagons, shunt } = w, road = 0;
  const R = train(track, 'R', 'west', -120, [STD, STD, STD]);
  R.picked = 2;
  points(track, 'yd').mode = 'branch'; shunt.net.setRoad(road); R.reroute();
  // (its front, the end nearer the way in, has to be past the siding's own points)
  const clearAt = Math.max(...Object.values(points(track, 'y1').legs).flat().map(seg => Math.max(...seg.u))) + 1;
  const inside = () => R.standsOn().every(seg => seg.yard && !seg.sw) && shunt.front(R) > clearAt;
  creep(w, R, -1, 2, { seconds: 400, until: inside });
  assert.ok(inside() && !R.derailed);
  const stood = R.vehicles.slice(1).map(v => v.position.clone()), [first, last] = R.vehicles.slice(1);
  assert.equal(wagons.setDown(R), '');
  const cut = shunt.cuts[0];
  assert.deepEqual([R.vehicles.length, R.picked, shunt.cuts.length, cut.road, shunt.stock.has(cut), wagons.cuts.length], [1, 0, 1, road, true, 0]);
  assert.ok(cut.vehicles[0] === last && cut.vehicles[1] === first);       // its front is the end farther in
  [first, last].forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, 'a wagon moved', 1e-3));
  near(shunt.rear(cut) - shunt.front(R) - R.length, MEET.gap, 'the engine to the wagons', 1e-3);
  // and the yard couples them again as it does its own: drawn off and backed on, they are in tow
  creep(w, R, 1, 2, { seconds: 60, until: () => shunt.rear(cut) - shunt.front(R) - R.length > 8 });
  creep(w, R, -1, 1.2);
  assert.deepEqual([shunt.towed(R).length, shunt.cuts.length, R.picked, R.vehicles.length], [1, 0, 0, 1]);
});
test('with the yard\'s wagons at its front an engine still picks up at its own tail; set down, the yard\'s go first and then its own', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock(STD, 5)]));
  const cut = shunt.cuts[0], P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);
  creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
  assert.equal(shunt.towed(P)[0], cut);
  const plain = wagons.stand([stock(STD, 8)], locate(track, 'west', -100));
  creep(w, P, -1, 1.5, { seconds: 200 });
  assert.deepEqual([P.vehicles.map(v => v.userData.length).join(), P.picked, shunt.towed(P).length, wagons.cuts.length], ['6,8', 1, 1, 0]);
  assert.equal(wagons.setDown(P), '');                                   // the yard's wagons, at its front
  assert.deepEqual([shunt.towed(P).length, P.picked, P.vehicles.length, wagons.cuts.length], [0, 1, 2, 1]);
  assert.equal(wagons.cuts[0], cut);
  assert.equal(wagons.setDown(P), '');                                   // then what it picked up
  assert.deepEqual([P.picked, P.vehicles.length, wagons.cuts.length, wagons.cuts[1].vehicles[0].userData.length], [0, 1, 2, 8]);
  assert.equal(wagons.setDown(P), 'nothing is coupled');
});
test('the yard books no train for an exchange that has wagons picked up on the line', () => {
  for (const picked of [0, 2]) {
    const track = buildTrack(DEFAULT_LAYOUT);
    buildBlocks(track, locate(track, 'start'));
    const shunt = buildShunt(shuntNet(track, DEFAULT_LAYOUT.shunt));
    shunt.addEngine(stock(STD, 9));
    assert.ok(shunt.engine && shunt.addCut([stock()]));
    const T = new Train(track, [stock(), stock(), stock()], []);
    T.picked = picked;
    assert.equal(shunt.book(T), !picked);
  }
});
test('a siding that wagons stand in already takes no more: refused in the yard\'s words, and the train is whole again', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], { road } = cut, P = new Train(track, [stock(), stock(), stock()], []);
  P.auto = false; P.name = 'P'; P.picked = 2;
  shunt.net.setRoad(road);
  P.place(shunt.net.spot(road, shunt.rear(cut) - 12)); P.update(0);
  assert.ok(P.standsOn().every(seg => seg.yard && !seg.sw), 'clear of the points');
  assert.equal(wagons.setDown(P), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([P.vehicles.length, P.picked, shunt.cuts.length, wagons.cuts.length], [3, 2, 1, 0]);
  assert.equal(shunt.net.roads[road].cut, cut);
});
test('a cut too long for the pilot is taken by the yard and left alone by the pilot: a booked exchange goes by with a shorter one', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  buildBlocks(track, locate(track, 'start'));
  const shunt = buildShunt(shuntNet(track, DEFAULT_LAYOUT.shunt)), { net } = shunt, random = Math.random;
  assert.ok(shunt.addEngine(stock(STD, 9)));
  // an engine nose out in a siding, with eight wagons it picked up on the line at its tail
  const P = new Train(track, [stock(STD, 9), ...Array.from({ length: 8 }, () => stock(STD, 9.7))], []), road = net.sidings[1];
  P.auto = false; P.picked = 8;
  net.setRoad(road);
  const loc = net.spot(road, net.roads[road].end - 4 - P.length);
  P.place({ ...loc, dir: -loc.dir }); P.update(0);
  assert.equal(shunt.setDown(P), '');
  const long = shunt.cuts[0];
  assert.ok(shunt.cuts.length === 1 && long.length > 80);
  // a goods train standing on the reception road
  const T = new Train(track, Array.from({ length: 5 }, () => stock(STD, 8)), []);
  T.auto = false; T.unsignalled = true; T.name = 'Goods';
  net.setRoad(net.reception);
  T.place(net.spot(net.reception, net.roads[net.reception].end - 10)); T.update(0);
  assert.equal(shunt.book(T), false);                                    // nothing here the pilot could give it
  assert.ok(shunt.addCut([stock(STD, 7), stock(STD, 7)]));
  assert.equal(shunt.book(T), true);
  shunt.receive(T);
  let strayed = 0, moved = 0;
  const go = seconds => { for (let i = 0; i < seconds / 0.05; i++) { shunt.update(0.05); if (!shunt.engine.standsOn().every(seg => seg.yard)) strayed++; if (long.road !== road) moved++; } };
  try {
    Math.random = () => 0;                                               // (it would choose the first cut, which is the long one)
    go(500);
    assert.deepEqual([T.held, T.vehicles.map(v => v.userData.length).join()], [null, '8,8,7,7']);
    T.place(locate(track, 'start')); T.update(0);                        // it goes on its way, and the pilot sorts again
    let sorted = 0;
    for (let i = 0; i < 60; i++) { go(10); if (shunt.job) sorted++; }
    assert.ok(sorted > 10);
  } finally { Math.random = random; }
  assert.deepEqual([strayed, moved], [0, 0]);
  assert.ok(shunt.cuts.includes(long) && !long.derailed);
});
test('a train off the rails sets nothing down, neither what it picked up nor the yard\'s wagons in tow; back on, it does', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  const P = train(track, 'P', 'mid', 60, [STD, STD, STD]);
  P.picked = 2;
  P.derail(1);
  assert.ok(P.derailed && P.speed === 0);
  assert.equal(wagons.setDown(P), 'the train is off the rails');
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length], [3, 2, 0]);
  P.derailed.selfRight = 1;
  run(w, [P], 60);
  assert.ok(!P.derailed);
  assert.equal(wagons.setDown(P), '');
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length], [1, 0, 1]);
  // and with wagons of the yard's in tow, out on the line
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], Q = inSiding(w, cut, 'Q');
  creep(w, Q, 1, 1.2);
  creep(w, Q, -1, 3, { seconds: 300, until: () => onLine(Q) && onLine(cut) });
  Q.derail(1);
  assert.equal(wagons.setDown(Q), 'the train is off the rails');
  assert.deepEqual([shunt.towed(Q).length, wagons.cuts.length], [1, 1]);
});
test('set down while still drifting towards them, wagons are not coupled again: on the line, and in the yard', () => {
  for (const speed of [-0.29, -0.1]) {
    const w = world(), { track, wagons } = w, P = train(track, 'P', 'mid', 60, [STD, STD, STD]);
    P.picked = 2; P.dir = -1; P.brake = 1; P.speed = speed;
    assert.equal(wagons.setDown(P), '');
    run(w, [P], 3);
    assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, P.speed], [1, 0, 1, 0]);
  }
  const w = yardWorld(), { wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  const Q = inSiding(w, shunt.cuts[0], 'Q');
  creep(w, Q, 1, 1.2);
  assert.equal(shunt.towed(Q).length, 1);
  Q.dir = 1; Q.brake = 0; Q.speed = 0.29;
  assert.equal(wagons.setDown(Q), '');
  run(w, [Q], 3);
  assert.deepEqual([shunt.towed(Q).length, shunt.cuts.length], [0, 1]);
});
test('setting down calls off a draw-up that has just begun: the train stays where it is, and its regulator is shut', () => {
  const w = world(), { track, wagons } = w, P = train(track, 'P', 'mid', 60, [STD, STD, STD]);
  P.picked = 2;
  wagons.stand([stock()], locate(track, 'mid', 20));                     // 21 m or so behind the tail
  assert.equal(wagons.couple(P), '');
  for (let i = 0; i < 40 && Math.abs(P.speed) < 0.1; i++) step(w, [P]);
  assert.ok(P.speed < 0 && P.speed > -0.3);
  assert.equal(wagons.setDown(P), '');
  const { s } = P;
  run(w, [P], 10);
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, P.throttle], [1, 0, 2, 0]);
  near(P.s, s, 'where it stands', 0.05);
});
test('a cut in tow behind the engine is pushed back on to standing wagons: it stops a coupling\'s length off and nothing couples, nor is it offered', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], A = inSiding(w, cut, 'A', true);
  creep(w, A, -1, 1.2);                                                  // the yard couples them at the engine's tail
  assert.deepEqual([shunt.towed(A).length, A.vehicles.length], [1, 1]);
  creep(w, A, 1, 3, { seconds: 400, until: () => onLine(A) && onLine(cut) && A.s - A.length > A.path.find(e => e.seg.sw?.id === 'yd').s0 + 60 });
  assert.ok(onLine(A) && onLine(cut) && !A.derailed);
  const plain = wagons.stand([stock()], locate(track, 'west', -150));
  const sp = A.spanOf(plain), ct = A.spanOf(cut);
  assert.ok(sp && ct && sp.to < ct.from && gapBehind(A, plain) < MEET.near);  // beyond the tow, and near enough to be offered were the tow not there
  assert.equal(wagons.near(A), null);
  assert.equal(wagons.couple(A), 'no wagons within 30 m behind the train');
  creep(w, A, -1, 1.5, { seconds: 200 });
  near(A.spanOf(cut).from - A.spanOf(plain).to, MEET.gap, 'the tow to the wagons', 1e-3);
  assert.deepEqual([A.speed, A.vehicles.length, A.picked, shunt.towed(A).length, wagons.cuts.length], [0, 1, 0, 1, 1]);
  assert.ok(w.met.length >= 1 && w.met.every(m => m.coupled === 0 && m.into === plain && m.by === A));
  // pushed on to them too hard: the engine and the standing wagons are off the road, as if it had met them itself
  const from = A.s;
  creep(w, A, 1, 3, { until: () => A.s > from + 40 });
  creep(w, A, -1, 5.5, { seconds: 60 });
  assert.equal(w.met.at(-1).kind, 'accident');
  assert.ok(A.derailed && plain.derailed && A.derailed.into === 'wagons' && plain.derailed.selfRight === MEET.righted);
});
test('a cut pushed ahead of the engine stops at standing wagons and couples nothing; pushed on to them too hard, the engine and they come off', () => {
  for (const [pace, kind] of [[1.5, 'couple'], [5.5, 'accident']]) {
    const w = yardWorld(), { track, wagons, shunt } = w;
    assert.ok(shunt.addCut([stock()]));
    const cut = shunt.cuts[0], P = inSiding(w, cut, 'P');
    creep(w, P, 1, 1.2);                                                 // the yard couples them at the engine's front
    creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
    const from = P.s;
    creep(w, P, -1, 3, { until: () => P.s < from - 110 });                // well back, with the points behind it ahead again
    assert.ok(shunt.towed(P)[0] === cut && P.spanOf(cut).from > P.s);
    // (its front 76 m beyond the cut's, on the engine's own route: 70 m of clear road between them)
    const s = P.spanOf(cut).to + 76, e = P.path[P._at(s)];
    const plain = wagons.stand([stock()], { seg: e.seg, d: e.dir > 0 ? s - e.s0 : e.seg.len - (s - e.s0), dir: e.dir });
    const apart = () => P.spanOf(plain).from - P.spanOf(cut).to;
    assert.ok(Math.abs(apart() - 70) < 0.1, `${apart()} m apart`);
    creep(w, P, 1, pace, { seconds: 100 });
    assert.deepEqual([w.met[0].kind, w.met[0].coupled, P.vehicles.length, P.picked, shunt.towed(P).length, wagons.cuts.length], [kind, 0, 1, 0, 1, 1]);
    assert.ok(w.met[0].by === P && w.met[0].into === plain);
    if (kind === 'couple') near(apart(), MEET.gap, 'the cut ahead to the wagons', 1e-3);
    assert.deepEqual([!!P.derailed, !!plain.derailed, !!cut.derailed], [kind === 'accident', kind === 'accident', false]);
  }
});

/** Ashby Vale's yard with its pilot and these cuts, each a list of wagon lengths: { track, shunt, net, wagons, go }; `go(seconds, P, until)` runs the yard's own clock, with the train `P` there. */
function pilotYard(cuts) {
  const track = buildTrack(DEFAULT_LAYOUT);
  buildBlocks(track, locate(track, 'start'));
  const shunt = buildShunt(shuntNet(track, DEFAULT_LAYOUT.shunt)), { net } = shunt;
  assert.ok(shunt.addEngine(stock(STD, 9)));
  for (const lengths of cuts) assert.ok(shunt.addCut(lengths.map(l => stock(STD, l))));
  const go = (seconds, P, until = () => false) => {
    for (let i = 0; i < seconds / 0.05; i++) { if (until()) return true; shunt.meet(0.05, P ? [P] : []); shunt.update(0.05); }
    return until();
  };
  return { track, shunt, net, wagons: buildWagons(track, { shunt }), go };
}
/** An engine nose out in a siding of it with two wagons, 6 m short of the buffers: picked up on the line, or (`towed`) a cut of the yard's in tow. */
function bringIn({ track, shunt, net }, road, towed) {
  const P = new Train(track, [stock(STD, 9), ...(towed ? [] : [stock(STD, 8), stock(STD, 8)])], []), end = net.roads[road].end - 6;
  P.auto = false; P.name = 'P';
  if (towed) {
    const cut = shunt.cuts.find(c => c !== shunt.job.cut);
    net.setRoad(cut.road);
    P.place(net.spot(cut.road, shunt.rear(cut) - 0.8)); P.update(0);
    P.speed = 0.5; shunt.meet(0.05, [P]);                                // it couples at the engine's front
    assert.equal(shunt.towed(P)[0], cut);
    net.setRoad(road);
    cut.place(net.spot(road, end)); cut.update(0);
    P.place(net.spot(road, end - cut.length - MEET.gap)); P.update(0);
  } else {
    P.picked = 2;
    net.setRoad(road);
    const loc = net.spot(road, end - P.length);
    P.place({ ...loc, dir: -loc.dir }); P.update(0);
  }
  return P;
}
/** The player's train goes away and the yard works on for ten minutes: at how many steps a siding's record did not hold every cut that stands in it. */
function workOn({ track, shunt, net, go }, P) {
  let wrong = 0;
  P.place(locate(track, 'start')); P.update(0);
  go(600, P, () => { if (shunt.cuts.some(c => c.road !== null && net.roads[c.road].cut !== c)) wrong++; return false; });
  return wrong;
}
const FOUR = [[7, 7, 7], [7, 7], [7, 7, 7], [7, 7]];
test('wagons set down in the siding a sort has chosen, its cut not yet moved, are taken and the sort is called off', () => {
  for (const towed of [false, true]) {
    const y = pilotYard(FOUR), { shunt, net } = y;
    shunt.hurry();
    assert.ok(y.go(5, null, () => !!shunt.job));
    const onPoints = () => y.track.switches.filter(s => shunt.engine.occupies(s)).length;
    assert.ok(y.go(60, null, () => onPoints() > 0));                     // the pilot is on its way to them, over the points
    const { to, cut, from } = shunt.job, P = bringIn(y, to, towed);
    assert.equal(y.wagons.setDown(P), '');
    assert.ok(!shunt.job?.cut);
    assert.ok(net.roads[to].cut && net.roads[to].cut !== cut && cut.road === from && net.roads[from].cut === cut);
    const mine = net.roads[to].cut;
    assert.equal(workOn(y, P), 0);
    assert.ok(shunt.cuts.includes(mine) && shunt.cuts.length === (towed ? 4 : 5));
    // (every siding full, there is nothing to sort: the pilot waits on the lead, off the points)
    if (!towed) assert.deepEqual([shunt.job, onPoints()], [null, 0]);
  }
});
test('wagons are refused in the siding the pilot is bringing others to, in a sort or an exchange, and it brings them', () => {
  const REFUSED = 'the pilot is bringing wagons into that siding';
  for (const towed of [false, true]) for (const when of ['drawing back', 'propelling', 'exchange']) {
    const y = pilotYard(FOUR), { shunt, net, track } = y;
    if (when === 'exchange') {
      const T = new Train(track, Array.from({ length: 5 }, () => stock(STD, 8)), []);
      T.auto = false; T.unsignalled = true; T.name = 'Goods';
      net.setRoad(net.reception);
      T.place(net.spot(net.reception, net.roads[net.reception].end - 10)); T.update(0);
      assert.ok(shunt.book(T));
      shunt.receive(T);
      assert.ok(y.go(5, null, () => !!shunt.job?.train));
    } else {
      shunt.hurry();
      assert.ok(y.go(5, null, () => !!shunt.job));
      const { cut } = shunt.job, at = shunt.front(cut);
      assert.ok(y.go(300, null, () => shunt.engine.status.startsWith(when) && Math.abs(shunt.front(cut) - at) > 1), when);
    }
    const { job } = shunt, P = bringIn(y, job.to, towed), n = P.vehicles.length;
    assert.equal(y.wagons.setDown(P), REFUSED, `${when}, ${towed ? 'in tow' : 'picked up'}`);
    assert.ok(shunt.job === job && !net.roads[job.to].cut);
    assert.deepEqual([P.vehicles.length, P.picked, shunt.towed(P).length], [n, towed ? 0 : 2, towed ? 1 : 0]);
    if (!towed) assert.equal(workOn(y, P), 0);
  }
});
test('setting down calls off the yard\'s draw-up too: the train does not go on to the wagons ahead', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  // a train so long that its front is in the yard, near a cut there, and the wagons it picked up are still on the line
  const cut = shunt.cuts[0], P = new Train(track, [stock(), ...Array.from({ length: 6 }, () => stock(STD, 20)), stock(), stock()], []);
  P.auto = false; P.name = 'P'; P.picked = 2;
  points(track, 'yd').mode = 'branch'; shunt.net.setRoad(cut.road);
  P.place(shunt.net.spot(cut.road, shunt.rear(cut) - 29)); P.update(0);
  assert.equal(shunt.couple(P), '');
  for (let i = 0; i < 40 && Math.abs(P.speed) < 0.1; i++) step(w, [P]);
  assert.ok(P.speed > 0 && P.speed < 0.3);
  assert.equal(wagons.setDown(P), '');
  const { s } = P;
  run(w, [P], 40);
  assert.deepEqual([shunt.towed(P).length, wagons.cuts.length, P.throttle], [0, 1, 0]);
  near(P.s, s, 'where it stands', 0.05);
});
test('with a train in the yard the pilot stands clear behind wagons that leave it room off the points, not behind a cut set down close to them', () => {
  const y = pilotYard([]), { track, shunt, net } = y, road = net.sidings[1], [sw, leg] = net.roads[road].set.at(-1);
  const P = new Train(track, [stock(STD, 9), ...Array.from({ length: 6 }, () => stock(STD, 9.7))], []);
  P.auto = false; P.name = 'P'; P.picked = 6;
  net.setRoad(road);
  P.place(net.spot(road, Math.max(...sw.legs[leg].at(-1).u) + 5 + P.length)); P.update(0);
  assert.equal(y.wagons.setDown(P), '');
  assert.ok(shunt.addCut([stock(STD, 7), stock(STD, 7)]));
  assert.notEqual(shunt.cuts[1].road, road);
  y.go(200, P);
  assert.match(shunt.engine.status, /^standing clear/);
  assert.deepEqual(track.switches.filter(s => shunt.engine.occupies(s)).map(s => s.id), []);
});
test('a train taken past a signal at danger meets the train ahead: gently, buffers meet and nobody is off; too hard, both are off; with accidents off, neither', () => {
  for (const [pace, accidents, kind] of [[3, true, 'jolt'], [6.5, true, 'accident'], [6.5, false, 'jolt']]) {
    const w = world(200), O = train(w.track, 'O', 'east', 0, [STD, STD]), P = train(w.track, 'P', 'mid', 20);
    O.brake = 1; P.accidents = accidents;
    creep(w, P, 1, 3, { seconds: 300, until: () => P.waiting });
    assert.ok(P.waiting && P._blocker === O && gapAhead(P, O) > 20, 'held at the signal behind it');
    assert.equal(P.passDanger(), true);
    P.dir = 1; P.brake = 0;
    for (let i = 0; i < 4000 && !w.met.length && !P.derailed; i++) { P.throttle = P.speed < pace ? 0.6 : 0; step(w, [O, P]); }
    assert.equal(w.met.length, 1);
    const m = w.met[0];
    assert.ok(m.by === P && m.into === O && m.kind === kind && m.coupled === 0 && (m.speed > MEET.bump) === (pace > MEET.bump), `${m.kind} at ${m.speed}`);
    if (kind === 'accident') {
      assert.ok(P.derailed?.minor && O.derailed?.minor && P.derailed.into === 'O' && O.derailed.into === 'P');
      assert.equal(P.danger, false);
    } else {
      assert.deepEqual([P.derailed, O.derailed, P.speed, P.vehicles.length, O.vehicles.length], [null, null, 0, 1, 2]);
      near(gapAhead(P, O), MEET.gap, 'buffers to buffers', 1e-3);
      // pressing on moves nobody, and is not told again
      for (let i = 0; i < 200; i++) { P.throttle = 0.6; step(w, [O, P]); }
      near(gapAhead(P, O), MEET.gap, 'still', 0.05);
      assert.ok(w.met.length === 1 && !P.derailed && !O.derailed);
    }
  }
});
test('a train standing past a signal at danger is run into, from behind and head on: a jolt at 3 m/s, both off at 6', () => {
  for (const v of [3, 6]) for (const from of ['behind', 'ahead']) {
    const w = world(), P = train(w.track, 'P', 'mid', 60);
    P.brake = 1; P.danger = true; P.dangerIn.add(blockFor(P.path[P._at(P.s)].seg));
    // (the other is moved by the test, and asks for no section: nothing else lets a second train in here)
    const O = from === 'behind' ? train(w.track, 'O', 'mid', 30, [STD, STD]) : train(w.track, 'O', 'mid', 90, [STD, STD], { back: true });
    O.unsignalled = true;
    for (let i = 0; i < 400 && !w.met.length; i++) { O.speed = v; step(w, [O, P]); }
    assert.equal(w.met.length, 1);
    const m = w.met[0];
    assert.ok(m.by === O && m.into === P && m.kind === (v > MEET.bump ? 'accident' : 'jolt') && Math.abs(m.speed - v) < 0.2, `${from} at ${v}: ${m.kind} at ${m.speed}`);
    if (v > MEET.bump) assert.ok(P.derailed && O.derailed && P.derailed.into === 'O' && O.derailed.into === 'P');
    else {
      assert.ok(!P.derailed && !O.derailed && O.speed === 0);
      near(from === 'behind' ? gapBehind(P, O) : gapAhead(P, O), MEET.gap, `${from}: buffers to buffers`, 1e-3);
    }
  }
});
test('the crane, which never comes off, is run into too hard: the train that passed the signal is off and the crane is not', () => {
  const w = world(), P = train(w.track, 'P', 'mid', 60), O = train(w.track, 'Crane', 'mid', 90, [STD, STD]);
  O.accidents = false; O.unsignalled = true; O.brake = 1;
  P.danger = true; P.dangerIn.add(blockFor(P.path[P._at(P.s)].seg));
  for (let i = 0; i < 400 && !w.met.length; i++) { P.speed = 6; step(w, [O, P]); }
  assert.ok(w.met.length === 1 && w.met[0].kind === 'accident' && P.derailed?.into === 'Crane' && O.derailed === null);
});
test('across a crossing on the level, as before: the train that passed the signal is off, the one it struck is not moved', () => {
  const track = buildTrack(THORNFIELD);
  buildBlocks(track, locate(track, 'start'));
  const met = [], w = { track, met, wagons: buildWagons(track, { onMeet: m => met.push(m) }) };
  const O = train(track, 'O', 'crossWest', 8, [STD, STD]), stood = O.vehicles.map(v => v.position.clone());
  O.unsignalled = true; O.brake = 1;
  const P = train(track, 'P', 'crossSouth', -30);
  P.danger = true; P.dangerIn.add(blockFor(locate(track, 'crossSouth').seg));
  assert.equal(P.spanOf(O), null);
  for (let i = 0; i < 600 && !met.length && !P.derailed; i++) { P.speed = 3; step(w, [O, P]); }
  assert.equal(met.length, 1);
  assert.ok(met[0].kind === 'accident' && met[0].by === P && met[0].into === O && P.derailed?.into === 'O' && O.derailed === null && P.danger === false);
  O.vehicles.forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, 'the train struck', 1e-6));
});
test('two trains that converge side by side at points, one of them past a signal at danger, meet as an accident', () => {
  // O leaves the siding through `in` with the points its way; P is held at O's signal on the main line, passes it and drives on beside it.
  const w = world(200), { track } = w;
  const O = train(track, 'O', 'siding', 0, [STD, STD], { back: true }), P = train(track, 'P', 'west', 60, [STD, STD, STD]);
  O.s += 51; O._extend(); O.brake = 1;
  points(track, 'in').state = 'branch';
  O.update(0);
  const regulate = t => { t.brake = 0; t.throttle = t.speed < 6 ? 0.6 : 0; };
  P.dir = 1;
  for (let i = 0; i < 4000 && !(P.waiting && P.speed < 0.05); i++) { regulate(P); step(w, [O, P]); }
  assert.ok(P.waiting && P._blocker === O, 'held at its signal');
  assert.equal(P.passDanger(), true);
  for (let i = 0; i < 1600 && !w.met.length && !P.derailed; i++) { regulate(P); regulate(O); step(w, [O, P]); }
  assert.equal(w.met.length, 1);
  assert.ok(w.met[0].kind === 'accident' && w.met[0].by === P && w.met[0].into === O && P.derailed?.into === 'O');
});
test('a hard hit in a yard puts its wagons off the rails too, and they are back on after a minute and a half, though nobody works there', () => {
  const w = yardWorld(), { shunt } = w;
  assert.ok(shunt.addCut([stock(), stock()]));
  const cut = shunt.cuts[0], P = inSiding(w, cut, 'P'), go = seconds => { for (let i = 0; i < seconds / 0.05; i++) { step(w, [P]); shunt.update(0.05); } };
  assert.equal(shunt.engine, null);
  for (let i = 0; i < 200 && !P.derailed; i++) { P.speed = 6; go(0.05); }
  assert.ok(P.derailed && cut.derailed, 'both off');
  assert.deepEqual([shunt.said, cut.derailed.selfRight, shunt.cuts.length, shunt.towed(P).length], ['Too fast to couple: off the road', MEET.righted, 1, 0]);
  go(80);
  assert.ok(cut.derailed);
  go(20);
  assert.equal(cut.derailed, null);
  // what is not the yard's own and has no accidents (the breakdown crane) stays on, as it always has
  const v = yardWorld(), O = new Train(v.track, [stock()], []), Q = new Train(v.track, [stock()], []), road = v.shunt.net.sidings[0], { net } = v.shunt;
  O.auto = false; O.accidents = false; O.brake = 1; Q.auto = false;
  net.setRoad(road);
  O.place(net.spot(road, net.roads[road].end - 6)); O.update(0);
  Q.place(net.spot(road, net.roads[road].end - 24)); Q.update(0);
  for (let i = 0; i < 200 && !Q.derailed; i++) { Q.speed = 6; step(v, [O, Q]); }
  assert.ok(Q.derailed && !O.derailed);
});
