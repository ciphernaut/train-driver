// One of the shed's engines in the player's hand is stopped wholly on the table, its front past the middle; a
// train behind it has the road on shed and waits at the disc. Given back, the engine is backed to the middle
// and settled on a road, and the train that waited crosses.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard, eng = y.engines.find(e => e.len < 12).train;
const left = h.callOut(eng), rest = h.atRest();
h.stand(eng, 30);
h.set('branch');
const past = h.run(200, () => h.short(eng) !== null && h.short(eng) < -22, eng, 3);
h.run(20, () => eng.speed === 0, eng, 0);
const frontM = -h.short(eng), wholly = frontM < 27.6 && frontM - eng.length > 0;
h.stand(t, 10);
const waits = h.run(200, () => t.waiting && y.at.arrive.seg.block.owner === t, t, 4), at = { shortM: h.short(t), blocker: t._blocker?.name };
Object.assign(eng, { auto: true, throttle: 0, brake: 0, dir: 1 });
const home = h.run(300, () => y.engines.some(e => e.train === eng && e.road), t, 4), status = eng.status;
const crossed = h.run(400, () => h.away(t), t, 4);
return { ok: left && rest && past && wholly && frontM > eng.length / 2 + 13.8 && waits && home && crossed && !h.game.clashes && !h.watch.wrecks.size, engine: eng.name, lengthM: eng.length, left, rest, past, frontM, wholly, waits, at, home, status, crossed, ...h.facts() };
