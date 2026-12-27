// One of the shed's engines in the player's hand passes the disc at danger with the table turned away: into the pit like any train.
// The points are left as the player set them, towards the shed: the crane finds its way to it all the same.
const h = await import('/tools/shed-checks/helper.mjs'), y = h.yard, eng = y.engines.find(e => e.len < 12).train;
const left = h.callOut(eng);
h.stand(eng, 10);
y.hurry();
const began = h.run(200, () => y.job?.step === 'out');
h.set('branch');
const stopped = h.run(120, () => eng.waiting, eng, 4), passed = eng.passDanger(), turnedAway = !y.lined;
const off = h.run(60, () => !!eng.derailed, eng, 4), into = eng.derailed?.into || null, status = eng.status;
const cleared = off && h.run(400, () => !eng.derailed);
const home = cleared && h.run(600, () => y.engines.some(e => e.train === eng && e.road) && !y.job);
return { ok: left && began && stopped && passed && turnedAway && into === 'the turntable pit' && cleared && home && !h.game.clashes, engine: eng.name, left, began, stopped, passed, turnedAway, into, status, cleared, home, ...h.facts() };
