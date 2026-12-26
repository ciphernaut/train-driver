// Choosing a world: src/worlds.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, chosenWorld, plainAddress, withChoices } from '../src/worlds.js';

const url = q => new URLSearchParams(q);

test('the address wins over what was chosen before', () => {
  assert.equal(chosenWorld(url('scene=scene-ashby-vale'), 'scene-steelworks'), 'scene-ashby-vale');
  assert.equal(chosenWorld(url('scene=some-other-pack'), 'scene-steelworks'), 'some-other-pack');
});
test('?scene=none is the plain world, whatever was chosen', () => {
  assert.equal(chosenWorld(url('scene=none'), 'scene-steelworks'), 'none');
});
test('a world chosen before is remembered', () => {
  for (const { id } of WORLDS) assert.equal(chosenWorld(url(''), id), id);
  assert.equal(chosenWorld(url('scene=&cam=cab'), 'scene-steelworks'), 'scene-steelworks');
});
test('nothing chosen, or a world no longer listed, is Ashby Vale', () => {
  for (const stored of ['', null, undefined, 'scene-gone', 'none']) assert.equal(chosenWorld(url(''), stored), 'scene-thornfield');
});
test('a newly chosen world opens without what belonged to the last one', () => {
  assert.equal(plainAddress('http://h:8123/?scene=x&trains=3&world=5&at=a,1&s=60&go=river&track=brick#top'), 'http://h:8123/?trains=3&track=brick#top');
  assert.equal(plainAddress('http://h:8123/?s=60'), 'http://h:8123/');
});
test('the panel\'s choices fill what the address leaves out, in the first world only', () => {
  const stored = { loco: 'train-loco-soviet', trainCount: 5, grow: 'heath', growLong: 700 };
  assert.equal(withChoices(url('cam=cab'), stored).toString(), 'cam=cab&loco=train-loco-soviet&trains=5&world=heath&long=700');
  assert.equal(withChoices(url('loco=train-loco-saddle&trains=2&world=1'), stored).toString(), 'loco=train-loco-saddle&trains=2&world=1');
  assert.equal(withChoices(url(''), stored, 'scene-steelworks').toString(), '');
  assert.equal(withChoices(url(''), { loco: '', trainCount: 0, grow: '', growLong: 420 }).toString(), '');
});
test('starting again with the panel\'s choices drops the options they stand in for', () => {
  assert.equal(plainAddress('http://h:8123/?loco=x&trains=3&world=5&long=700&track=brick', ['loco', 'trains', 'long']), 'http://h:8123/?track=brick');
});
