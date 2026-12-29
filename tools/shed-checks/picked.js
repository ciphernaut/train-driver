// One of the shed's own engines, off shed with two wagons coupled behind it as the line couples them
// (src/wagons.js), in its own driver's hand: it is not driven home while it has them, and is again without.
const h = await import('/tools/shed-checks/helper.mjs');
const eng = h.yard.engines.find(e => e.train.couples && e.len > 9 && e.len < 24).train;
const left = h.callOut(eng);
await h.lengthen(eng, 2); eng.picked = 2;
h.game.run(0.25);                                  // for the shed to see the wagons
let home = 0;                                      // steps at which it was making for the shed
h.run(30, () => { if (eng.toShed) home++; return false; });
eng.picked = 0;
h.run(5);
const again = eng.toShed;
return { ok: left && home === 0 && again && h.yard.out.includes(eng) && !h.game.clashes && !h.watch.wrecks.size, engine: eng.name, left, home, again, vehicles: eng.vehicles.length, ...h.facts() };
