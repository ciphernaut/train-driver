// The yard case of tools/check-alone.sh. Run inside the loaded game (through tools/page-eval.sh)
// with the vehicle that does not couple as the followed train (query: loco=train-loco-prop,
// trains=1, crane=off). It stands that train behind a cut of wagons on the cut's own road,
// rolling towards it, twice: slowly (it must stop at the cut and take nothing in tow) and hard
// (it and the cut must both come off). It also asks whether the yard would book the train for
// an exchange. The train is left derailed in the yard: the page is thrown away after the run.
// Returns { couples, booked, slow: { speed, inTow, derailed }, hard: { derailed, cutDerailed } }.
const t = game.train, y = game.shunt, wait = s => new Promise(r => setTimeout(r, s * 1000));
const behind = (cut, speed) => {            // stand the train 6 m behind a cut on the cut's own road, rolling towards it
  t.path = cut.path.map(e => ({ ...e })); t.s = cut.s - cut.length - 6;
  Object.assign(t, { auto: false, dir: 1, throttle: 0, brake: 0, speed, derailed: null }); t.update(0);
};
const out = { couples: t.couples, booked: y.book(t) };
const [a, b] = y.cuts.filter(c => c.road !== null);
behind(a, 2); await wait(8);
out.slow = { speed: t.speed, inTow: y.towed(t).length, derailed: !!t.derailed };
if (y.towed(t).length) y.setDown(t);
behind(b, 8); await wait(4);
out.hard = { derailed: !!t.derailed, cutDerailed: !!b.derailed };
return out;
