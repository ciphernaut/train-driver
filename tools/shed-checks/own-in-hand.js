// One of the shed's engines in the player's hand crosses the table like any train and is not taken;
// given back, it comes home and is settled on a road. Then again, given back while it is on the table.
const h = await import('/tools/shed-checks/helper.mjs'), y = h.yard, eng = y.engines.find(e => e.len < 12).train;
const left = h.callOut(eng);
h.stand(eng, 40);
h.set('branch');
const on = h.run(200, () => h.onTable(eng), eng, 4), held = y.held === eng;
const crossed = h.run(300, () => h.away(eng), eng, 4), kept = y.out.includes(eng) && !y.engines.some(e => e.train === eng);
h.set('auto');
const back = () => { Object.assign(eng, { auto: true, throttle: 0, brake: 0, dir: 1 }); };
const settled = s => h.run(s, () => y.engines.some(e => e.train === eng && e.road) && !y.job);
back();
const home = settled(2500);
const still = h.watch.angles.size === 1;        // (the table may rest the other way round by the second time)
h.watch.angles.clear();
const left2 = h.callOut(eng);
h.stand(eng, 40);
h.set('branch');
const on2 = h.run(200, () => h.onTable(eng) && h.short(eng) < -6, eng, 4), held2 = y.held === eng;
back(); h.set('auto');
const home2 = settled(200);
return { ok: left && on && held && crossed && kept && home && still && left2 && on2 && held2 && home2 && h.clean(), engine: eng.name, left, on, held, crossed, kept, home, left2, on2, held2, home2, status: eng.status, ...h.facts() };
