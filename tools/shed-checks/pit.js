// The disc passed at danger with the table turned away: into the pit. The shed does nothing until the crane has been, then works as before.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard;
h.stand(t, 10);
y.hurry();
const began = h.run(200, () => y.job?.step === 'out');
h.set('branch');
const stopped = h.run(120, () => t.waiting, t, 4), passed = t.passDanger(), turnedAway = !y.lined;
const off = h.run(60, () => !!t.derailed, t, 4), into = t.derailed?.into || null;
if (!off) return { ok: false, began, stopped, passed, turnedAway, status: t.status, shortM: h.short(t), ...h.facts() };
const job = y.job, angle = y.table.angle, crane = h.game.trains.find(x => x.home);
let moved = 0, started = 0, craneCame = false, lay = 0;
h.set('auto');
const cleared = h.run(1500, () => { if (!t.derailed) return true; y.hurry(); lay = t.derailed.t; if (y.table.angle !== angle) moved++; if (y.job && y.job !== job) started++; if (crane?.errand?.train === t && crane.errand.arrived) craneCame = true; return false; });
const over = h.run(600, () => h.away(t));             // the auto-driver has it now
const eng = y.engines.find(e => e !== y.job?.eng).train, said = y.call(eng);
const out = h.run(900, () => y.out.includes(eng) && !y.job);
return { ok: began && stopped && passed && turnedAway && into === 'the turntable pit' && !moved && !started && cleared && craneCame && over && out && !h.game.clashes, began, stopped, passed, turnedAway, into, moved, started, cleared, craneCame, layS: lay, over, out, said, ...h.facts() };
