import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANGES, LATEST, news } from '../src/changelog.js';

test('the list is newest first, numbered without gaps, a summary in a few short lines', () => {
  CHANGES.forEach((c, i) => {
    assert.equal(c.v, CHANGES.length - i, `entry ${i} is version ${c.v}`);
    assert.match(c.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(c.items.length > 0 && c.items.length <= 3, `entry ${c.v} has ${c.items.length} lines: summarise`);
    for (const line of c.items) assert.ok(line.length > 8 && line.length <= 70 && !/\.$/.test(line), line);
  });
  assert.equal(LATEST, CHANGES[0].v);
});

test('a player is shown what is newer than they last saw, and a new player nothing', () => {
  assert.deepEqual(news(LATEST), { items: [], more: 0 });
  assert.deepEqual(news(0, true), { items: [], more: 0 });
  const all = news(0, false, 1000);
  assert.equal(all.items.length, CHANGES.reduce((n, c) => n + c.items.length, 0));
  assert.equal(all.items[0], CHANGES[0].items[0]);
  const few = news(0, false, 2);
  assert.equal(few.items.length, 2);
  assert.equal(few.more, all.items.length - 2);
  assert.deepEqual(news(LATEST - 1, false, 1000).items, CHANGES[0].items);
});
