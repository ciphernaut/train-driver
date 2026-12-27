// An engine is asked for while a train is on the loop: it waits, says why, and leaves once the train is clear.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard;
h.stand(t, 40);
const rest = h.atRest();
h.set('branch');
const on = h.run(200, () => h.onTable(t), t, 4);
const eng = y.engines[0].train, said = y.call(eng);
h.run(2, null, t, 4);
const status = eng.status;
const waited = h.run(400, () => !y.held, t, 4) && y.engines.some(e => e.train === eng);
const crossed = h.run(400, () => h.away(t), t, 4);
h.set('auto'); t.auto = true;
const left = h.run(600, () => y.out.includes(eng) && !y.job);
return { ok: rest && on && /a train is crossing/.test(status) && waited && crossed && left && h.clean(), rest, on, said, status, waited, crossed, left, ...h.facts() };
