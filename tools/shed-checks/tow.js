// One of the shed's own engines, out in the player's hand, couples to wagons in Sedgeby yard and brings
// them to the shed: a train like any other, held for until the wagons are clear, and not taken on shed.
const h = await import('/tools/shed-checks/helper.mjs'), y = h.yard, S = h.game.shunt;
const eng = y.engines.find(e => e.train.couples && e.len > 9 && e.len < 24).train;
y.call(eng);
const left = h.run(300, () => y.out.includes(eng) && !y.job);
// Stand it beyond a cut in its siding, facing the far way out, and draw it back on to the wagons.
const cut = S.cuts.filter(c => c.road !== null).sort((a, b) => S.front(a) - S.front(b))[0];
for (const b of [...eng.owned, ...eng.claims]) if (b.owner === eng) b.owner = null;
eng.owned.clear(); eng.claims.clear();
Object.assign(eng, { auto: false, speed: 0, throttle: 0, brake: 1 });
S.net.setRoad(cut.road);
eng.place(S.net.spot(cut.road, S.front(cut) + eng.length + 6)); eng.update(0);
const why = S.couple(eng), coupled = h.run(60, () => S.towed(eng).length > 0);
eng.dir = 1;
if (!coupled) return { ok: false, engine: eng.name, left, why, near: !!S.near(eng) };
const wagons = S.towed(eng)[0];
h.set('branch');
const on = h.run(900, () => h.onTable(eng), eng, 4);
let gapMost = 0, early = 0;                        // the table let go of while wagons were on it
const wagonsOn = () => h.onTable(wagons);
const crossed = h.run(400, () => { y.hurry(); const near = eng.lead.position.distanceTo(wagons.lead.position); gapMost = Math.max(gapMost, near); if (wagonsOn() && y.held !== eng) early++; return !y.held; }, eng, 4);
const clearM = Math.min(...wagons.vehicles.map(v => v.position.distanceTo(y.at.pos) - v.userData.length / 2));
const kept = y.out.includes(eng) && S.towed(eng).length === 1;
return { ok: left && on && crossed && kept && !early && clearM > 13.8 && h.clean(), engine: eng.name, wagons: wagons.vehicles.length, left, on, crossed, kept, early, clearM, gapMost, toShed: eng.toShed, status: eng.status, ...h.facts() };
