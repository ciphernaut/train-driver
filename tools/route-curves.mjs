#!/usr/bin/env node
// The curves and points a train meets from the label `start` on a compiled layout: either the
// straight way at every set of points (the main line) or the route a train driven flat out takes
// (fast points to the branch, rejoin points straight; `held` names fast points that stay straight).
// Pure: imports only src/layout.js and src/grow.js (and node:url to run directly).
//
//   node tools/route-curves.mjs [--express] [--world <seed>] [--long <pieces>]
import { pathToFileURL } from 'node:url';
import { compile, DEFAULT_LAYOUT } from '../src/layout.js';
import { grow } from '../src/grow.js';

const legFor = (sw, express, held) => {
  if (sw.fast && express && !held.includes(sw.id)) return 'branch';
  if (sw.rejoin && !express) return 'branch';
  return 'straight';
};

export function routeCurves(net, { express = false, held = [], maxM = 9000 } = {}) {
  const start = net.labels.start?.at;
  if (!start) throw new Error('route-curves: the layout has no label "start"');
  const curves = [], points = [];
  let seg = start.seg, dir = start.dir, pos = start.d, dist = 0;
  let lastSw = null;
  for (let n = 0; seg && dist < maxM && n < 200000; n++) {
    const room = dir > 0 ? seg.len - pos : pos;
    const step = Math.min(room, maxM - dist);
    if (seg.sw && seg.sw !== lastSw) points.push({ id: seg.sw.id, atM: dist, leg: seg.leg });
    lastSw = seg.sw || null;
    if (seg.k) {
      const fromM = dist, toM = dist + step;
      const radiusM = 1 / Math.abs(seg.k), radiusStuds = radiusM / net.scale;
      const last = curves.at(-1);
      if (last && Math.abs(last.toM - fromM) < 1e-9 && Math.abs(last.radiusM - radiusM) < 1e-9) last.toM = toM;
      else curves.push({ fromM, toM, radiusStuds, radiusM });
    }
    if (step < room) { dist += step; break; }
    dist += room;
    const links = seg.ends[dir > 0 ? 1 : 0];
    if (!links.length) break;
    let link = links[0];
    if (links.length > 1) {
      const swLinks = links.filter(l => l.seg.sw);
      if (swLinks.length > 1) {
        const sw = swLinks[0].seg.sw, leg = legFor(sw, express, held);
        link = swLinks.find(l => l.seg.sw === sw && l.seg.leg === leg);
        if (!link) throw new Error(`route-curves: no ${leg} leg at points ${sw.id}`);
      } else {
        throw new Error(`route-curves: ambiguous track after ${seg.piece} at ${dist.toFixed(1)} m`);
      }
    }
    seg = link.seg;
    dir = link.end === 0 ? 1 : -1;
    pos = dir > 0 ? 0 : seg.len;
  }
  return { curves, points };
}

function main(argv) {
  let express = false, world = null, long = 420;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--express') express = true;
    else if (a === '--world') { world = argv[++i]; if (world === undefined) throw new Error('--world needs a seed'); }
    else if (a === '--long') { long = Number(argv[++i]); if (!Number.isFinite(long)) throw new Error('--long needs a number of pieces'); }
    else throw new Error(`unknown argument: ${a}`);
  }
  const layout = world === null ? DEFAULT_LAYOUT : grow({ layout: DEFAULT_LAYOUT }, { seed: world, pieces: long, kits: [] }).layout;
  const net = compile(layout);
  const { curves, points } = routeCurves(net, { express });
  console.log('curves:');
  if (!curves.length) console.log('  none');
  for (const c of curves) console.log(`  ${c.fromM.toFixed(1)} to ${c.toM.toFixed(1)} m: R${c.radiusStuds.toFixed(1)} (${c.radiusM.toFixed(3)} m)`);
  console.log('points:');
  if (!points.length) console.log('  none');
  for (const p of points) console.log(`  ${p.id} at ${p.atM.toFixed(1)} m: ${p.leg}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { main(process.argv.slice(2)); }
  catch (e) { console.error(e.message); process.exit(2); }
}
