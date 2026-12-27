// A train wrecked on the road off shed: just clear of the table, close to the points off the loop, and then its engine
// alone just clear of the table, 20 m from the nearest track the crane may take. The
// crane comes as near as it can without running over the table, each is cleared, the crane gets home, and the shed works on.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard, crane = h.game.trains.find(x => x.home), out = [];
const table = () => crane.path.some(e => e.seg === y.table.seg && crane.s > e.s0 && crane.s - crane.length < e.s0 + e.seg.len);
for (const past of [10, 60, 5]) {
  if (past === 5) { for (const v of t.vehicles.splice(1)) v.removeFromParent(); t._measure(); }
  h.stand(t, 40);
  const rest = h.atRest();
  h.set('branch');
  const front = () => { const e = t.path.find(p => p.seg === y.table.seg); return e ? t.s - t.length - e.s0 - e.seg.len : -Infinity; };
  const there = h.run(300, () => front() > past, t, 4);
  t.derail(1, true);
  h.set('auto');
  let came = false, over = 0, turnedUnder = 0, lay = 0, said = '', nearest = Infinity, was = y.table.angle;
  const cleared = h.run(1500, () => {
    if (!t.derailed) return true;
    lay = t.derailed.t; if (crane.errand?.arrived && !came) { came = true; said = t.status; }
    if (table()) { over++; if (y.table.angle !== was) turnedUnder++; } was = y.table.angle;
    nearest = Math.min(nearest, ...crane.vehicles.flatMap(a => t.vehicles.map(b => a.position.distanceTo(b.position))));
    y.hurry(); return false;
  });
  const away = h.run(600, () => h.away(t)), home = h.run(1500, () => crane.dwell > 0 && !crane.errand && crane.served?.serves.includes('breakdown'));
  const eng = y.engines.find(e => e !== y.job?.eng).train; y.call(eng);
  const works = h.run(900, () => y.out.includes(eng) && !y.job);
  out.push({ past, rest, there, came, said, cleared, layS: lay, over, turnedUnder, nearestM: nearest, lengthM: t.length, away, home, works });
}
return { ok: out.every(o => o.rest && o.there && o.cleared && !o.turnedUnder && o.away && o.home && o.works) && !h.game.clashes, out, ...h.facts() };
