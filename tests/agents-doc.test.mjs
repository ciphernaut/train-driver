// AGENTS.md is loaded whole by every agent at every start, and Codex loads only its first
// 32,768 bytes: it keeps the rules and the map, and the detail lives in docs/agents/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const agents = readFileSync(new URL('AGENTS.md', root), 'utf8');

test('AGENTS.md is small enough to be loaded whole', () => {
  const bytes = Buffer.byteLength(agents);
  assert.ok(bytes < 30000, `AGENTS.md is ${bytes} bytes: move detail into docs/agents/`);
});

test('every file AGENTS.md says to read exists, and every file in docs/agents/ is named there', () => {
  const start = agents.indexOf('## Read before you work');
  assert.ok(start >= 0, 'the section "Read before you work" is there');
  const section = agents.slice(start, agents.indexOf('\n## ', start + 4));
  const named = [...section.matchAll(/`(docs\/agents\/[a-z-]+\.md)`/g)].map(m => m[1]);
  assert.ok(named.length >= 8, 'the table names the files');
  for (const file of named) assert.ok(statSync(new URL(file, root)).size > 200, `${file} has text in it`);
  const there = readdirSync(new URL('docs/agents/', root)).filter(f => f.endsWith('.md')).map(f => `docs/agents/${f}`);
  assert.deepEqual([...new Set(named)].sort(), there.sort());
});

test('the rules every agent needs are still in AGENTS.md itself', () => {
  for (const heading of ['## Hard rules', '## Shared memory', '## Layout', '## Running', '## Checking your work', '## Asset packs'])
    assert.ok(agents.includes(`\n${heading}\n`), heading);
  assert.match(agents, /Never push, deploy or publish/);
});
