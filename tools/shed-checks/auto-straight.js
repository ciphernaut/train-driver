// The points of the road on shed are thrown for it and a train with wagons comes under its own driver: it keeps to the south line.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard, out = h.points('shedOut');
await h.lengthen(t, 3);
h.stand(t, 150);
const rest = h.atRest();
Object.assign(t, { auto: true, brake: 0 });
h.set('branch');
let onRoad = 0;
const road = y.at.arrive.seg.block;
const past = h.run(300, () => { if (t.path.some(e => e.seg.block === road) || y.held === t) onRoad++; return t.path.some(e => e.seg.sw === out && e.seg.leg === 'straight' && t.s - t.length > e.s0 + e.seg.len); });
return { ok: rest && past && !onRoad && h.points('shedIn').mode === 'branch' && !h.game.clashes && !h.watch.wrecks.size, rest, past, onRoad, mode: h.points('shedIn').mode, vehicles: t.vehicles.length, ...h.facts() };
