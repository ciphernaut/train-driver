// The through road over an engine shed's turntable (src/yard.js, `tableSection` in src/signals.js),
// at Thornfield, with nothing drawn: the table as a section of the line, and cut out of it.
// (The whole working, trains and all, is run in the browser: tools/shed-checks/.)
import test from 'node:test';
import assert from './assert.mjs';
import { buildTrack } from '../src/world.js';
import { locate, DEFAULT_LAYOUT } from '../src/layout.js';
import { buildBlocks, updateSignals } from '../src/signals.js';
import { speedBoards } from '../src/limits.js';
import { Train, placeholderLoco, placeholderCoach } from '../src/train.js';
import { buildYard } from '../src/yard.js';
import { layout } from '../generators/thornfield-line.mjs';

const world = (l, hooks = {}) => {
  const track = buildTrack(l), trains = [];
  const yard = buildYard(track, l.yard, 'real', { trains: () => trains, leave: t => trains.push(t), arrive: t => trains.splice(trains.indexOf(t), 1), ...hooks });
  buildBlocks(track, locate(track, 'start'), []);
  const signals = track.signals.length;
  yard.signal();
  return { track, trains, yard, signals };
};
const run = ({ trains, yard }, seconds, done = () => false) => { for (let t = 0; t < seconds; t += 0.1) { if (done()) return true; for (const x of trains) x.update(0.1); yard.update(0.1); } return done(); };
const visitor = (w, short) => {
  const t = new Train(w.track, [placeholderLoco(), placeholderCoach(0x7a2230), placeholderCoach(0x7a2230)], []);
  t.name = 'Visitor'; t.service = 'light';
  w.track.switches.find(s => s.id === 'shedIn').mode = 'branch';
  t.auto = false;                                  // (the auto-driver would not be sent this way)
  t.place(locate(w.track, 'shedIn')); t._extend(); t.s = -short; t._extend(); t.reroute();
  t.auto = true;
  w.trains.push(t);
  return t;
};

test('a through shed\'s table is a section with a signal; one whose roads cross has neither', () => {
  const plain = world(DEFAULT_LAYOUT), w = world(layout);
  assert.deepEqual([plain.yard.through, plain.yard.lined, plain.track.signals.length - plain.signals], [false, false, 0]);
  assert.equal(plain.yard.at.arrive.seg.shut, undefined);
  assert.deepEqual([w.yard.through, w.yard.lined, w.track.signals.length - w.signals], [true, true, 1]);
  // The points still lead nowhere for a train left to itself, and to the shed for an engine going home.
  const sw = w.track.switches.find(s => s.id === 'shedIn');
  assert.deepEqual([sw.dead, sw.toShed], ['branch', 'branch']);
  // A board on the road on shed and another on the road off it, though the track is one.
  const roads = [w.yard.at.arrive.seg, w.yard.at.depart.seg].map(s => s.block);
  assert.deepEqual(roads.map(b => speedBoards(w.track).filter(x => x.mph === 10 && x.seg.block === b).length), [1, 1]);
});

test('a train is let over the table when it is lined up, and the table is held for it until it is clear', () => {
  const w = world(layout), { yard } = w, t = visitor(w, 20), angle = yard.table.angle;
  assert.ok(run(w, 60, () => yard.held === t), 'held for the train');
  assert.ok(run(w, 120, () => yard.held === null), 'and let go');
  assert.equal(yard.table.angle, angle);
  const e = t.path.find(p => p.seg === yard.table.seg);
  assert.ok(t.s - t.length >= e.s0 + e.seg.len + 3, 'not before the tail is 3 m clear');
  assert.equal(yard.job, null);
});

test('a train standing well short with its points set for the shed does not stop the shed\'s work', () => {
  const w = world(layout), { yard } = w, spare = yard.addEngine(placeholderLoco()), t = visitor(w, 400);
  Object.assign(t, { auto: false, throttle: 0, brake: 1 });
  run(w, 5);
  assert.ok(t.path.some(e => e.seg === yard.at.arrive.seg), 'the shed is on its route');
  yard.call(spare);
  assert.ok(run(w, 200, () => yard.out.includes(spare) && !yard.job), 'the engine is turned out');
});

test('with the table turned away a train is refused, and passing the disc ends in the pit', () => {
  const w = world(layout), { yard } = w;
  assert.ok(yard.addEngine(placeholderLoco()));
  yard.hurry();
  assert.ok(run(w, 60, () => yard.job?.step === 'out'));
  assert.equal(yard.lined, false);
  const t = visitor(w, 5), arrive = yard.at.arrive.seg;
  assert.ok(run(w, 60, () => t.waiting), 'held');
  updateSignals(w.track);
  const end = t.path.at(-1), short = end.s0 + end.seg.len - t.s;
  assert.ok(end.seg === arrive && short > 5 && short < 25, `${short} m short of the pit`);
  assert.deepEqual([arrive.sig.aspect, t._blocker.name], ['red', 'the turntable']);
  Object.assign(t, { auto: false, throttle: 0.5, brake: 0 });
  assert.ok(t.passDanger());
  assert.ok(run(w, 30, () => t.derailed));
  assert.equal(t.derailed.into, 'the turntable pit');
  assert.ok(!t.derailed.minor, 'a wreck, not a train merely off the rails');
  const at = yard.table.angle, job = yard.job;
  run(w, 60);
  assert.deepEqual([yard.table.angle, yard.job], [at, job], 'the shed stands still while the wreck lies there');
});

test('points changed while an engine leaving shed is still wholly on the table do not strand it', () => {
  for (const l of [layout, DEFAULT_LAYOUT]) {
    const w = world(l), { yard } = w, spare = yard.addEngine(placeholderLoco());
    yard.call(spare);
    assert.ok(run(w, 300, () => yard.job?.step === 'go'), 'coming off shed');
    spare.reroute();                             // what a thrown lever does to every train
    assert.ok(run(w, 120, () => !yard.job), `the shed is done with it (${spare.status})`);
  }
});

test('an engine given back past the middle of the table is settled, though a train at the disc has the road behind it', () => {
  const w = world(layout), { yard } = w, spare = yard.addEngine(placeholderLoco());
  yard.call(spare);
  assert.ok(run(w, 300, () => yard.out.includes(spare) && !yard.job), 'off shed');
  assert.ok(run(w, 300, () => yard.lined), 'the table is lined up again');
  // In the player's hand it is run over the table until its front is well past the middle, and stopped.
  w.track.switches.find(s => s.id === 'shedIn').mode = 'branch';
  for (const b of spare.owned) b.owner = null;
  spare.owned.clear(); spare.claims.clear();
  Object.assign(spare, { auto: false, speed: 0, throttle: 0, brake: 0 });
  spare.place(locate(w.track, 'shedIn')); spare._extend(); spare.s = -20; spare._extend(); spare.reroute();
  const on = () => { const e = spare.path.find(p => p.seg === yard.table.seg); return e ? spare.s - e.s0 : -Infinity; };
  const drive = (seconds, v, done) => { for (let t = 0; t < seconds && !done(); t += 0.1) { spare.throttle = spare.speed < v ? 0.35 : 0; spare.brake = v ? 0 : 1; run(w, 0.1); } return done(); };
  assert.ok(drive(200, 3, () => on() > 22) && drive(20, 0, () => spare.speed === 0));
  assert.ok(on() > 24 && on() < 27.6 && on() - spare.length > 1, `wholly on, its front ${on()} m on`);
  const t = visitor(w, 20), road = yard.at.arrive.seg.block;
  assert.ok(run(w, 120, () => t.waiting && road.owner === t), 'a train waits at the disc and has the road');
  spare.auto = true;
  assert.ok(run(w, 300, () => yard.engines.some(e => e.train === spare && e.road)), `on a shed road (${spare.status}, ${yard.job?.kind}/${yard.job?.step})`);
  assert.ok(run(w, 300, () => !yard.held && t.path.some(e => e.seg === yard.table.seg && t.s - t.length > e.s0 + e.seg.len)), 'and the train that waited crosses');
});

test('an engine off shed taken past the disc is a wreck at the pit, and can come off nowhere else', () => {
  for (const on of [true, false]) {
    const w = world(layout, { accidents: on }), { yard } = w, [spare] = [yard.addEngine(placeholderLoco()), yard.addEngine(placeholderLoco())];
    yard.call(spare);
    assert.ok(run(w, 300, () => yard.out.includes(spare) && !yard.job), 'off shed');
    spare.derail(1, true);
    assert.equal(spare.derailed, null, 'not out on the line');
    yard.hurry();
    assert.ok(run(w, 60, () => yard.job?.step === 'out'));
    w.track.switches.find(s => s.id === 'shedIn').mode = 'branch';
    for (const b of spare.owned) b.owner = null;
    spare.owned.clear(); spare.claims.clear();
    Object.assign(spare, { auto: false, speed: 0, throttle: 0, brake: 1 });
    spare.place(locate(w.track, 'shedIn')); spare._extend(); spare.s = -5; spare._extend(); spare.reroute();
    Object.assign(spare, { throttle: 0.4, brake: 0 });
    assert.ok(run(w, 60, () => spare.waiting), 'held at the disc');
    assert.ok(spare.passDanger());
    assert.equal(run(w, 20, () => !!spare.derailed), on, on ? 'into the pit' : 'nothing comes off with accidents off');
    if (on) assert.ok(spare.derailed.into === 'the turntable pit' && !spare.derailed.minor);
    assert.equal(spare.accidents, false);
  }
});

test('the crane, let into the section of a train that is back on the rails at the pit, keeps clear of its tail and does not take the table over its head', () => {
  const w = world(layout), { yard } = w, arrive = yard.at.arrive.seg;
  assert.ok(yard.addEngine(placeholderLoco()));
  yard.hurry();
  assert.ok(run(w, 60, () => yard.job?.step === 'out'));
  const t = visitor(w, 5);
  t.vehicles.splice(1); t._measure();                              // the engine alone, wholly on the road on shed
  assert.ok(run(w, 60, () => t.waiting), 'held at the disc');
  const crane = new Train(w.track, [placeholderLoco()], []);
  Object.assign(crane, { name: 'Crane', home: true, accidents: false, service: 'light', auto: false });
  crane.path = t.path.map(e => ({ ...e })); crane.s = t.s - t.length - 20;
  assert.equal(crane.path[crane._at(crane.s)].seg.block, arrive.block, 'in the same section');
  crane.auto = true;
  w.trains.push(crane);                                            // after the others, as in the game
  let nearest = Infinity;
  const over = x => x.path.some(e => e.seg === yard.table.seg && x.s - x.length > e.s0 + e.seg.len);
  const gone = run(w, 600, () => { if (!over(t)) nearest = Math.min(nearest, t.s - t.length - crane.s); return over(t); });
  assert.ok(gone, `the train crosses (${t.status}, held for ${yard.held?.name}, ${yard.job?.step})`);
  assert.ok(nearest > 3, `came to ${nearest} m of its tail`);
  assert.ok(run(w, 600, () => over(crane)), 'and then the crane');
});
test('an engine off shed with wagons coupled behind it on the line is not driven home; without them it is again', () => {
  const w = world(layout), { yard } = w, [spare] = [yard.addEngine(placeholderLoco()), yard.addEngine(placeholderLoco())];
  yard.call(spare);
  assert.ok(run(w, 300, () => yard.out.includes(spare) && !yard.job), 'off shed');
  run(w, 1);
  assert.equal(spare.toShed, true);
  spare.picked = 2;
  run(w, 1);
  assert.equal(spare.toShed, false);
  spare.picked = 0;
  run(w, 1);
  assert.equal(spare.toShed, true);
});
test('nor at a shed whose roads cross: with wagons it runs on past and the shed goes on with its work; without them it goes on shed', () => {
  for (const how of ['picked up', 'in tow']) {
    let towed = [];
    const w = world(DEFAULT_LAYOUT, { tow: () => towed }), { yard } = w, [spare] = [yard.addEngine(placeholderLoco()), yard.addEngine(placeholderLoco())];
    yard.call(spare);
    assert.ok(run(w, 400, () => yard.out.includes(spare) && !yard.job && spare.s > 200), 'off shed');
    if (how === 'picked up') { spare.join(new Train(w.track, [placeholderCoach(0x7a2230), placeholderCoach(0x7a2230)], [])); spare.picked = 2; }
    else towed = [new Train(w.track, [placeholderCoach(0x7a2230)], [])];
    const from = spare.s;
    assert.equal(run(w, 3000, () => !yard.out.includes(spare)), false, `${how}: not taken on shed`);
    assert.ok(spare.s - from > w.track.lapM && w.trains.includes(spare), `${how}: past the shed and still running`);
    assert.ok(run(w, 300, () => !yard.job), `${how}: the shed finishes what it does`);
    if (how === 'picked up') { spare.split(2); spare.picked = 0; } else towed = [];
    assert.ok(run(w, 4000, () => yard.engines.some(e => e.train === spare && e.road) && !yard.job), `${how}: without them it is on shed (${spare.status})`);
  }
});
