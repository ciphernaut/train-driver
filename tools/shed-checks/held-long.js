// As held.js, with a train longer than the loop and another following it on the south line.
const h = await import('/tools/shed-checks/helper.mjs'), [t, second] = h.game.trains, y = h.yard;
await h.lengthen(t, 12);
h.stand(t, 10);
h.stand(second, t.length + 160);
second.auto = true;
const apart = [...second.owned].every(b => b.owner === second) && [...t.owned].every(b => b.owner === t);
y.hurry();
const began = h.run(200, () => y.job?.step === 'out');
h.set('branch');
const stopped = h.run(120, () => t.waiting, t, 4), at = { shortM: h.short(t), disc: h.disc(), status: t.status };
const tailOnLine = t.occupies(h.points('shedIn')) || !h.past(t);
let behind = null;
h.run(60, () => second.waiting && (behind = second._blocker?.name + (second._blocker === t ? ' (the long one)' : '')), t, 4);
const held2 = second.waiting && second._blocker === t;
const crossed = h.run(900, () => h.away(t), t, 4);
h.set('auto'); Object.assign(t, { auto: true, throttle: 0, brake: 0 });     // (let go of: 0.35 of the regulator does not lift it up the bank beyond)
const s0 = second.s, s1 = t.s;
const second2 = h.run(900, () => second.s - s0 > 600 && t.s - s1 > 600);
return { ok: apart && began && stopped && at.disc === 'red' && tailOnLine && held2 && crossed && second2 && h.clean(), lengthM: t.length, apart, began, stopped, at, tailOnLine, behind, held2, crossed, second2, secondRan: second.s - s0, secondStatus: second.status, ...h.facts() };
