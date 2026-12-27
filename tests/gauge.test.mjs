import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAUGE_M, SLIDE_M, runGauge, gaugesOf, carries } from '../src/gauge.js';
import { compile } from '../src/layout.js';
import { getPiece } from '../src/pieces.js';
import { sceneLayout } from '../tools/scene-layout.mjs';

test('the two gauges, and how far a wheel slides between them', () => {
  assert.deepEqual(GAUGE_M, { standard: 1.435, narrow: 0.861 });
  assert.equal(SLIDE_M, 0.287);
  assert.ok(Math.abs(GAUGE_M.standard - 2 * SLIDE_M - GAUGE_M.narrow) < 1e-9);
});
test('runGauge and what a segment carries', () => {
  assert.equal(runGauge(undefined), undefined);
  assert.equal(runGauge('standard'), undefined);
  assert.equal(runGauge('narrow'), 'narrow');
  assert.equal(runGauge('both'), 'both');
  assert.deepEqual(gaugesOf({}), ['standard']);
  assert.deepEqual(gaugesOf({ gauge: 'narrow' }), ['narrow']);
  assert.deepEqual(gaugesOf({ gauge: 'both' }), ['standard', 'narrow']);
  assert.equal(carries({}, 'narrow'), false);
  assert.equal(carries({ gauge: 'both' }, 'narrow'), true);
});
test('a run says its gauge; none means standard and marks nothing', () => {
  const net = compile({ runs: [{ pieces: 'BUF@b S16*3 S16:a' }, { from: 'a.b', gauge: 'both', pieces: 'CH16:ch S16*3 S16:four' },
    { from: 'four.b', gauge: 'narrow', pieces: 'NR36L*2 S16*2 BUF' }], stops: [] });
  const of = g => net.segments.filter(s => s.gauge === g).length;
  assert.ok(of('both') >= 5 && of('narrow') >= 5);
  assert.deepEqual(gaugesOf(net.segments[1]), ['standard']);
  assert.equal('gauge' in net.segments[1], false);
  assert.equal(net.segments.filter(s => s.changer).length, 1);
  assert.deepEqual(net.faults, []);
});
test('a changer carries both whatever its run says, end 0 its standard side however it is entered', () => {
  const net = compile({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*3 S16:a' }, { from: 'a.b', pieces: 'CH16@b:ch' },
    { from: 'ch.a', pieces: 'S16*2 BUF' }], stops: [] });
  const ch = net.segments.find(s => s.changer);
  assert.equal(ch.gauge, 'both');
  assert.equal(ch.ends[1][0].seg.gauge, 'narrow');
  assert.equal('gauge' in ch.ends[0][0].seg, false);
  assert.deepEqual(net.faults, []);
});
test('runGauge refuses nonsense', () => {
  assert.throws(() => runGauge('wide'), /gauge/);
  assert.throws(() => compile({ runs: [{ gauge: 'wide', pieces: 'BUF@b BUF' }], stops: [] }), /gauge/);
});
test('the narrow pieces are radius 36 and narrow only', () => {
  for (const id of ['NR36L', 'NR36R', 'NSW36L', 'NSW36R']) {
    const p = getPiece(id), turning = p.paths.at(-1).prims[0];
    assert.equal(p.narrowOnly, true, id);
    assert.equal(p.invented, true, id);
    assert.equal(turning.r, 36, id);
    assert.equal(turning.deg, 22.5, id);
    assert.equal(turning.turn, id.endsWith('L') ? 1 : -1, id);
  }
  assert.equal(getPiece('NSW36L').kind, 'switch');
  assert.equal(getPiece('NSW36L').paths[0].prims[0].len, 32);
  assert.equal(getPiece('CH16').kind, 'changer');
  assert.equal(getPiece('CH16').ports.b.x, 16);
});
test('a narrow-only piece in a run that carries standard is a fault', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 NR36L BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /NR36L at 68, 0 studs/);      // as laid, before the layout is centred
});
test('narrow points are one fault however many of their legs carry standard', () => {
  const net = compile({ runs: [{ pieces: 'BUF@b NSW36L:p BUF' }, { from: 'p.branch', pieces: 'BUF' }], stops: [] });
  assert.equal(net.faults.length, 1);
  assert.match(net.faults[0], /NSW36L/);
});
test('a changer must have standard on its a side and narrow on its b side', () => {
  const net = compile({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*4 CH16 S16*4 BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /changer has no standard track on its a side/);
  assert.doesNotMatch(net.faults.join('\n'), /b side/);
  const other = compile({ runs: [{ pieces: 'BUF@b S16*4 CH16 S16*4 BUF' }], stops: [] });
  assert.match(other.faults.join('\n'), /changer has no narrow track on its b side/);
  assert.doesNotMatch(other.faults.join('\n'), /a side/);
});
test('legGauge sets one leg of points apart', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 SW104L:fork S16*4 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*4 BUF' }], legGauge: { 'fork.branch': 'narrow' }, stops: [] });
  const leg = net.segments.find(s => s.sw && s.leg === 'branch');
  assert.equal(leg.gauge, 'narrow');
  assert.equal(net.segments.find(s => s.sw && s.leg === 'straight').gauge, 'both');
});
test('legGauge can make a leg standard, and refuses points or ways that are not there', () => {
  const runs = [{ gauge: 'both', pieces: 'BUF@b SW104L:fork BUF' }, { from: 'fork.branch', pieces: 'BUF' }];
  const net = compile({ runs, legGauge: { 'fork.branch': 'standard' }, stops: [] });
  assert.equal('gauge' in net.segments.find(s => s.leg === 'branch'), false);
  assert.throws(() => compile({ runs, legGauge: { 'knife.branch': 'narrow' }, stops: [] }), /legGauge/);
  assert.throws(() => compile({ runs, legGauge: { 'fork.left': 'narrow' }, stops: [] }), /legGauge/);
  assert.throws(() => compile({ runs, legGauge: { 'fork.branch': 'wide' }, stops: [] }), /gauge/);
});
test('no existing layout gains a gauge', () => {
  for (const id of ['default', 'scene-ashby-vale', 'scene-steelworks', 'scene-thornfield']) {
    const net = compile(sceneLayout(id));
    assert.equal(net.segments.some(s => 'gauge' in s || 'changer' in s), false, id);
    assert.deepEqual(net.faults, [], id);
  }
});

// The tool on a layout in a module of its own: run as a child, as a layout author runs it.
function checkLayout(layout) {
  const scratch = fileURLToPath(new URL('../scratch/', import.meta.url));
  fs.mkdirSync(scratch, { recursive: true });
  const dir = fs.mkdtempSync(path.join(scratch, 'gauge-test-'));
  try {
    const file = path.join(dir, 'line.mjs');
    fs.writeFileSync(file, `export const layout = ${JSON.stringify(layout)};\n`);
    const tool = fileURLToPath(new URL('../tools/check-layout.mjs', import.meta.url));
    return spawnSync(process.execPath, [tool, path.relative(process.cwd(), file)], { encoding: 'utf8' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
test('check-layout passes a layout in a module of its own', () => {
  const run = checkLayout({ runs: [{ pieces: 'BUF@b S16*4 BUF' }], stops: [] });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /every end is joined/);
});
test('check-layout fails on a gauge fault and prints it', () => {
  const run = checkLayout({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 NR36L BUF' }], stops: [] });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAULT: NR36L at 68, 0 studs: a narrow-only piece/m);
  assert.doesNotMatch(run.stdout, /every end is joined|OPEN END|NEAR MISS|FOUL/);
});
