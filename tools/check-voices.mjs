// Usage: node tools/check-voices.mjs
// Checks the catalogue of voices (voices/): every entry is well formed, small enough to be a
// description and not a copy, and says where each part was measured; the index and the folder agree.
// Then prints whose voice each engine on the roster has, part by part, and why.
import { readFileSync, readdirSync } from 'node:fs';
import { PARTS, validateEntry, voiceFor } from '../src/voices.js';
import { ROSTER } from '../src/roster.js';

const dir = new URL('../voices/', import.meta.url);
const problems = [];
const read = name => { try { return JSON.parse(readFileSync(new URL(name, dir), 'utf8')); } catch (e) { problems.push(`${name}: ${e.message}`); return null; } };

const listed = read('index.json')?.entries;
if (!Array.isArray(listed)) problems.push('index.json: no list of entries');
const files = readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5)).sort();
for (const id of listed || []) if (!files.includes(id)) problems.push(`index.json lists ${id}, but there is no ${id}.json`);
for (const id of files) if (!(listed || []).includes(id)) problems.push(`${id}.json is not listed in index.json`);

const entries = [];
for (const id of files) {
  const entry = read(`${id}.json`);
  if (!entry) continue;
  const bad = validateEntry(entry);
  if (entry.id !== id) bad.push(`its id is ${entry.id}, so the file should be ${entry.id}.json`);
  for (const b of bad) problems.push(`${id}.json: ${b}`);
  if (!bad.length) entries.push(entry);
}

for (const [id, engine] of Object.entries(ROSTER)) {
  const voice = voiceFor({ ...engine, id }, entries);
  if (voice.drone) {
    // A beat-bearing drone borrows the catalogue for its muffled beats: no blanket disclaimer.
    const label = voice.drone.beats
      ? `${voice.drone.label}, synthesised`
      : `${voice.drone.label}, synthesised; measured from no machine`;
    console.log(`${engine.name.padEnd(18)} ${'drone'.padEnd(8)} ${'synth'.padEnd(8)} ${`${voice.drone.drive}/${voice.drone.variant}`.padEnd(22)} ${label}`);
  }
  for (const part of PARTS) {
    const m = voice.from[part];
    console.log(`${engine.name.padEnd(18)} ${part.padEnd(8)} ${m.how.padEnd(8)} ${(m.entry?.id || '-').padEnd(22)} ${m.why}`);
  }
}
for (const p of problems) console.log('PROBLEM', p);
console.log(`${files.length} ${files.length === 1 ? 'entry' : 'entries'}, ${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}`);
if (problems.length) process.exitCode = 1;
