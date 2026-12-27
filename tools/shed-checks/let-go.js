// A train on the loop is let go of: the auto-driver takes it over the table and away down the south line.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train;
h.stand(t, 40);
const rest = h.atRest();
h.set('branch');
const on = h.run(200, () => t.path[t._at(t.s)].seg.block === h.yard.at.arrive.seg.block, t, 4);
Object.assign(t, { auto: true, throttle: 0, brake: 0, dir: 1 });
let top = 0;
const crossed = h.run(400, () => { if (h.onTable(t)) top = Math.max(top, t.speed); return h.away(t); }), s = t.s;
h.set('auto');
const ran = h.run(400, () => t.s - s > 500);
return { ok: rest && on && crossed && ran && top <= 4.6 && h.clean(), rest, on, crossed, ran, topOnTable: top, status: t.status, ...h.facts() };
