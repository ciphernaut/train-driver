// The yard case of tools/check-alone.sh. Run inside the loaded game (through tools/page-eval.sh)
// with the vehicle that does not couple as the followed train (query: loco=train-loco-prop,
// trains=1, crane=off). It asks whether the yard would book the train for an exchange, then
// books a cut of wagons standing in the yard as a control: a booking the yard would make, so a
// refusal of the followed train can only be about the train itself. The booked cut standing in
// the yard also keeps the pilot from taking another job while the test runs. The train is stood
// behind a cut of wagons on the cut's own road, rolling towards it, twice: slowly (it must stop
// at the cut and take nothing in tow) and hard (it and the cut must both come off). The two
// cuts are the last two parked, away from the first (on seeing a driven train in the yard the
// pilot runs to that one and stands behind it, clear of the lead). The train is left derailed
// in the yard: the page is thrown away after the run.
// Returns { couples, booked, controlBooked, settled, slow: { speed, inTow, derailed },
//           hard: { derailed, cutDerailed } }.
const t = game.train, y = game.shunt, wait = s => new Promise(r => setTimeout(r, s * 1000));
const behind = (cut, speed) => {            // stand the train 6 m behind a cut on the cut's own road, rolling towards it
  t.path = cut.path.map(e => ({ ...e })); t.s = cut.s - cut.length - 6;
  Object.assign(t, { auto: false, dir: 1, throttle: 0, brake: 0, speed, derailed: null }); t.update(0);
};
const out = { couples: t.couples, booked: y.book(t) };
// The control, booked right after the refusal so that the difference between the two answers
// can only be the train itself (a yard that would take nobody proves nothing about this one).
const control = y.cuts.find(c => c.road !== null && !c.derailed);
out.controlBooked = !!control && y.book(control);
// Let the pilot finish whatever job it was given when the page loaded, then hold it there.
for (let i = 0; y.job && i < 120; i++) await wait(0.5);
out.settled = !y.job;
if (out.settled) {
  // The last two cuts parked in the yard, away from the first (the pilot's stand).
  const parked = y.cuts.filter(c => c.road !== null && !c.derailed);
  const a = parked.at(-2), b = parked.at(-1);
  if (a && b && a !== control && b !== control) {
    behind(a, 2); await wait(8);
    out.slow = { speed: t.speed, inTow: y.towed(t).length, derailed: !!t.derailed };
    if (y.towed(t).length) y.setDown(t);
    behind(b, 8); await wait(4);
    out.hard = { derailed: !!t.derailed, cutDerailed: !!b.derailed };
  }
}
return out;
