// The shed in the middle of a move: the train is held at the disc, the move is finished, the table lines up, the train crosses.
const h = await import('/tools/shed-checks/helper.mjs'), t = h.game.train, y = h.yard;
h.stand(t, 10);
y.hurry();
const began = h.run(200, () => y.job?.step === 'out'), job = y.job;
h.set('branch');
const stopped = h.run(120, () => t.waiting, t, 4);
const at = { shortM: h.short(t), disc: h.disc(), lined: y.lined, status: t.status, danger: !!t._blocker };
let second = 0;                                    // the shed asked to start again and again: it may not
const lined = h.run(400, () => { y.hurry(); if (y.job && y.job !== job) second++; return y.lined; }, t, 4), done = y.job === null;
const crossed = h.run(400, () => h.away(t), t, 4);
return { ok: began && stopped && at.disc === 'red' && !at.lined && at.shortM > 1 && lined && !second && done && crossed && h.clean(), began, kind: job?.kind, stopped, at, lined, second, done, crossed, ...h.facts() };
