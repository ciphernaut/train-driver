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

say('does not couple', yard.couples === false && engine.couples === false,
  JSON.stringify({ yard: yard.couples, engine: engine.couples }));
say('not booked by the yard', yard.booked === false, JSON.stringify(yard.booked));
say('stops at a cut and takes nothing in tow',
  yard.slow.speed === 0 && yard.slow.inTow === 0 && !yard.slow.derailed, JSON.stringify(yard.slow));
say('a hard hit on a cut is an accident as for any train',
  yard.hard.derailed && yard.hard.cutDerailed, JSON.stringify(yard.hard));
say('asked for in ?consist=, left out (the wagons around it kept)',
  !wagon.hasAlone && !wagon.vehicles.includes('train-loco-prop')
    && wagon.vehicles.includes('train-wagon-van'), JSON.stringify(wagon));
say('as the engine, nothing put behind it (the wagons left out)',
  engine.hasAlone && engine.vehicles.length === 1 && engine.vehicles[0] === 'train-loco-prop',
  JSON.stringify(engine));
process.exit(fails ? 1 : 0);
