// The picture on each engine's card (packs/<id>/portrait.png), made from the pack's model by
// tools/portrait.sh, which notes in tools/portraits.json which model it was made from.
import test from 'node:test';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from './assert.mjs';
import { ROSTER } from '../src/roster.js';
import { PORTRAIT, portraitUrl } from '../src/collection.js';

const json = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const manifest = id => json(`../packs/${id}/manifest.json`);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const made = json('../tools/portraits.json');

const engines = Object.keys(ROSTER).filter(id => manifest(id).provenance.sourceType === 'generated');   // the imported engines have none yet

test('every engine has a portrait of the right size, with a clear ground', () => {
  for (const id of engines) {
    const file = new URL(`../packs/${id}/portrait.png`, import.meta.url);
    assert.ok(fs.existsSync(file), `${id}: no portrait: PORT=<port> tools/portrait.sh ${id}`);
    const png = fs.readFileSync(file);
    assert.equal(png.toString('latin1', 1, 4), 'PNG', id);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [PORTRAIT.widthPx, PORTRAIT.heightPx, 6], `${id}: width, height, colour with alpha`);
    assert.ok(png.length < 500_000, `${id}: ${png.length} bytes`);
  }
});

test('every portrait was made from the model the pack has now', () => {
  for (const id of engines) {
    const model = new URL(`../packs/${id}/model.glb`, import.meta.url);
    if (!fs.existsSync(model)) continue;            // train-br01's model is not in the repository
    assert.equal(sha256(fs.readFileSync(model)), made[id], `${id}: the model has changed: PORT=<port> tools/portrait.sh ${id}`);
  }
});

test('the portrait of an engine not in the roster is none', () => {
  assert.equal(portraitUrl('train-loco-gyro'), './packs/train-loco-gyro/portrait.png');
  assert.equal(portraitUrl('train-cc0-transit-01'), null);
});
