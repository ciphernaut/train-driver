// Choosing a world: src/worlds.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, chosenWorld, plainAddress } from '../src/worlds.js';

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
  for (const stored of ['', null, undefined, 'scene-gone', 'none']) assert.equal(chosenWorld(url(''), stored), 'scene-ashby-vale');
});
test('a newly chosen world opens without what belonged to the last one', () => {
  assert.equal(plainAddress('http://h:8123/?scene=x&trains=3&world=5&at=a,1&s=60&go=river&track=brick#top'), 'http://h:8123/?trains=3&track=brick#top');
  assert.equal(plainAddress('http://h:8123/?s=60'), 'http://h:8123/');
});
