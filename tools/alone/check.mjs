#!/usr/bin/env node
// What the three page runs of tools/check-alone.sh returned, checked: one PASS or FAIL line per
// case, exit 1 on any FAIL. The JSON files are written by tools/check-alone.sh under
// scratch/alone/ (git-ignored): the yard case (yard-couples.js) and the two consist cases
// (yard-consist.js, run with the trolley asked for in ?consist= and as the engine).
// Usage: node tools/alone/check.mjs <yard.json> <consist-wagon.json> <consist-engine.json>
import { readFileSync } from 'node:fs';

const [yardP, wagonP, engineP] = process.argv.slice(2);
if (!yardP || !wagonP || !engineP) {
  console.error('usage: node tools/alone/check.mjs <yard.json> <consist-wagon.json> <consist-engine.json>');
  process.exit(2);
}
const load = p => JSON.parse(readFileSync(p, 'utf8'));
const yard = load(yardP), wagon = load(wagonP), engine = load(engineP);

let fails = 0;
const say = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` (${detail})`}`);
  if (!ok) fails++;
};
// The whole consist, not just one wagon of it: wagons on either side of the vehicle
// that runs alone must both be kept.
const same = (a, want) => Array.isArray(a) && a.length === want.length && a.every((v, i) => v === want[i]);

say('does not couple', yard.couples === false && engine.couples === false,
  JSON.stringify({ yard: yard.couples, engine: engine.couples }));
say('not booked by the yard', yard.booked === false, JSON.stringify(yard.booked));
say('the yard was taking bookings (a cut booked as a control)',
  yard.controlBooked === true, JSON.stringify(yard.controlBooked));
say('stops at a cut and takes nothing in tow',
  yard.slow?.speed === 0 && yard.slow?.inTow === 0 && !yard.slow?.derailed, JSON.stringify(yard.slow));
say('a hard hit on a cut is an accident as for any train',
  yard.hard?.derailed && yard.hard?.cutDerailed, JSON.stringify(yard.hard));
say('asked for in ?consist=, left out (the whole rest of the consist kept, wagons on either side)',
  !wagon.hasAlone && same(wagon.vehicles, ['train-loco-pacific', 'train-wagon-van', 'train-wagon-flat-timber']), JSON.stringify(wagon));
say('as the engine, nothing put behind it (the wagons left out)',
  engine.hasAlone && same(engine.vehicles, ['train-loco-prop']), JSON.stringify(engine));
process.exit(fails ? 1 : 0);
