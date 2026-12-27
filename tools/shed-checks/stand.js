// The train is stopped on the table for a minute, the shed wanting to start: nothing moves; then it goes on.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard;
h.stand(t, 40);
const rest = h.atRest();
h.set('branch');
const on = h.run(200, () => h.short(t) !== null && h.short(t) < -14, t, 4);
let jobs = 0, notHeld = 0;
for (let i = 0; i < 120; i++) { y.hurry(); h.run(0.5, null, t, 0); if (y.job) jobs++; if (y.held !== t) notHeld++; }
const stood = t.speed === 0 && h.onTable(t);
const crossed = h.run(400, () => h.away(t), t, 4);
const freed = y.held === null; y.hurry();
h.set('auto');
const works = h.run(60, () => !!y.job);
return { ok: rest && on && stood && !jobs && !notHeld && crossed && freed && works && h.clean(), rest, on, stood, jobs, notHeld, crossed, freed, works, ...h.facts() };
