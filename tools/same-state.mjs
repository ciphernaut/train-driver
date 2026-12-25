#!/usr/bin/env node
// Compares the state saved by two shots (the .done files tools/shot.sh writes): the trains (with
// their unrounded positions and speeds), the points, the signals, the clash count and who first
// clashed, where the followed train stands and how fast it goes, its status and its gear (every
// wheel, rod, crosshead, link and truck node of its lead vehicle) and the lead vehicle's place
// in the camera's view. Other keys are ignored, so a later task may add some. Missing expected
// keys fail, and so does a train in either state without its exact figures (sExact, speedExact):
// one missing from both states once compared as the same. Prints SAME, or the first difference;
// exits 1 on one.
//
//   node tools/same-state.mjs <a.done> <b.done>
import { readFileSync } from 'node:fs';

const [a, b] = process.argv.slice(2);
if (!a || !b) { console.error('usage: node tools/same-state.mjs <a.done> <b.done>'); process.exit(2); }
const A = JSON.parse(readFileSync(a, 'utf8')), B = JSON.parse(readFileSync(b, 'utf8'));
for (const key of ['trains', 'points', 'signals', 'clashes', 'clashed', 's', 'speed', 'status', 'gear', 'view']) {
  if (!Object.hasOwn(A, key) || !Object.hasOwn(B, key)) {
    const where = !Object.hasOwn(A, key) && !Object.hasOwn(B, key) ? 'both states' : !Object.hasOwn(A, key) ? a : b;
    console.log(`MISSING ${key} in ${where}`);
    process.exit(1);
  }
  const x = JSON.stringify(A[key]), y = JSON.stringify(B[key]);
  if (key === 'trains') {          // a train must carry its exact figures, in either state: one
    for (const [S, file] of [[A, a], [B, b]])   // missing from both once compared as the same
      for (let i = 0; i < S.trains.length; i++)
        for (const k of ['sExact', 'speedExact'])
          if (!Object.hasOwn(S.trains[i], k)) { console.log(`MISSING trains[${i}].${k} in ${file}`); process.exit(1); }
  }
  if (x === y) continue;
  console.log(`DIFFERENT ${key}`);
  if (Array.isArray(A[key]) && Array.isArray(B[key])) {       // name the first entry that differs
    for (let i = 0; i < Math.max(A[key].length, B[key].length); i++) {
      const p = JSON.stringify(A[key][i]), q = JSON.stringify(B[key][i]);
      if (p !== q) { console.log(`  [${i}] in ${a}: ${p}`); console.log(`  [${i}] in ${b}: ${q}`); break; }
    }
  } else {
    console.log(`  in ${a}: ${x}`); console.log(`  in ${b}: ${y}`);
  }
  process.exit(1);
}
console.log('SAME');
