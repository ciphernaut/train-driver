// An engine comes home behind a train that is crossing (and stands on the table a minute): held behind it, then settled on a road.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard;
y.hurry();
const left = h.run(400, () => y.out.length && !y.job), eng = y.out[0];
if (!left) return { ok: false, left };
const seen = h.run(1500, () => y.out.includes(eng) && eng.path.some(e => e.seg === y.at.arrive.seg && e.s0 > eng.s));
h.stand(t, 5);
h.set('branch');
const on = h.run(200, () => h.onTable(t), t, 4);
let behind = false;
h.run(75, () => { if (eng.waiting && eng._blocker === t) behind = true; return false; }, t, 0);
const stillHeld = y.held === t, notTaken = y.out.includes(eng);
const crossed = h.run(400, () => h.away(t), t, 4);
h.set('auto'); t.auto = true;
const home = h.run(600, () => y.engines.some(e => e.train === eng && e.road) && !y.job);
return { ok: left && seen && on && behind && stillHeld && notTaken && crossed && home && h.clean(), engine: eng.name, left, seen, on, behind, stillHeld, notTaken, crossed, home, status: eng.status, ...h.facts() };
