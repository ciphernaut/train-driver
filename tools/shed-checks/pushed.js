// Wagons pushed ahead of an engine to the disc at danger: what they do at the pit's edge (docs/agents/known-gaps.md),
// and that once they stand on a table that is lined up no job starts under them.
const h = await import('/tools/shed-checks/helper.mjs'), y = h.yard, S = h.game.shunt;
const eng = y.engines.find(e => e.train.couples && e.len > 9 && e.len < 24).train;
const left = h.callOut(eng);
const cut = S.cuts.filter(c => c.road !== null).sort((a, b) => S.front(b) - S.front(a))[0];
for (const b of [...eng.owned, ...eng.claims]) if (b.owner === eng) b.owner = null;
eng.owned.clear(); eng.claims.clear();
Object.assign(eng, { auto: false, speed: 0, throttle: 0, brake: 1 });
S.net.setRoad(cut.road);
eng.place(S.net.spot(cut.road, S.front(cut) - cut.length - 6)); eng.update(0);
const why = S.couple(eng), coupled = h.run(60, () => S.towed(eng).length > 0);
eng.dir = 1;
if (!coupled) return { ok: false, engine: eng.name, left, why };
const w = S.towed(eng)[0], between = () => eng.lead.position.distanceTo(w.vehicles.at(-1).position);
const gap0 = between(), edge = () => y.at.arrive.seg;
const front = () => { const e = w.path.find(p => p.seg === edge()); return e ? e.s0 + e.seg.len - w.s : null; };
h.set('branch');
const close = h.run(900, () => front() !== null && front() < 215, eng, 4);       // (nearer, and the engine has been given the road: no job would start)
h.run(200, () => !y.job && y.lined, eng, 0);
y.call(y.engines.find(e => e.len > 20).train);    // a long job
const began = h.run(200, () => y.job?.step === 'out', eng, 0);
let nearest = Infinity;                            // how near the pit's edge the wagons came with the table turned away
const stopped = h.run(120, () => { if (!y.lined && front() !== null) nearest = Math.min(nearest, front()); return eng.waiting; }, eng, 6);
const at = { nearestM: nearest, lined: y.lined, wagonsShortM: front(), engineShortM: h.short(eng), gapWas: gap0, gapNow: between(), status: eng.status };
// Lined up again, the engine kept standing: draw it on until the wagons alone are on the table.
h.run(400, () => y.lined, eng, 0);
const alone = h.run(60, () => h.onTable(w) && !h.onTable(eng), eng, 2);
let jobs = 0;
for (let i = 0; i < 60; i++) { y.hurry(); h.run(0.5, null, eng, 0); if (y.job) jobs++; }
return { ok: left && close && began && stopped && nearest > 0.4 && nearest < 1 && at.gapNow < gap0 - 5 && alone && !jobs && !h.game.clashes, engine: eng.name, wagons: w.vehicles.length, lengthM: w.length, way: w.way, close, began, stopped, at, alone, jobs, held: y.held?.name, gapEnd: between(), ...h.facts() };
