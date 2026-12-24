// Voices: what a real steam engine sounds like, written down as a few numbers.
// The catalogue (voices/, CC0) holds one entry per real class or engine, each part measured
// from a recording and saying which. This file checks entries, loads them, matches each of our
// engines to the nearest voice, and plans what the synthesiser (src/sound.js) plays.
// Pure: no three.js, no DOM, so the game, tools/check-voices.mjs and the tests share it.
// The format is documented in voices/README.md; keep the two in step.

/** An entry may hold this many numbers in its parts, and no array longer than this: it must stay a description of a sound, never a copy of a recording. */
export const LIMITS = { numbers: 60, array: 12 };
export const PARTS = ['exhaust', 'whistle', 'hiss'];

/** How many numbers a value holds, at any depth. */
export function countNumbers(value) {
  if (typeof value === 'number') return 1;
  if (!value || typeof value !== 'object') return 0;
  let n = 0;
  for (const v of Object.values(value)) n += countNumbers(v);
  return n;
}

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const text = v => typeof v === 'string' && v.trim() !== '';
const pos = v => Number.isFinite(v) && v > 0;
const zeroUp = v => Number.isFinite(v) && v >= 0;

// What each part must hold: [field, test, what it should be].
const FIELDS = {
  exhaust: [['attackS', pos, 'a time above 0'], ['decayS', pos, 'a time above 0'], ['atBeatsPerS', pos, 'a rate above 0'], ['unevenness', zeroUp, '0 or more']],
  whistle: [['openS', pos, 'a time above 0'], ['riseCents', Number.isFinite, 'a number'], ['breathLevel', zeroUp, '0 or more']],
  hiss: [['lowHz', pos, 'a frequency above 0'], ['highHz', pos, 'a frequency above 0']],
};
const LISTS = {
  exhaust: ['bands', 4, [['hz', pos], ['q', pos], ['level', pos]]],
  whistle: ['partials', 8, [['hz', pos], ['level', pos]]],
};
const RECORDING = ['site', 'url', 'title', 'author', 'licence', 'retrieved', 'file'];
const FACTS = [['cylinders', pos], ['layout', text], ['driverMm', pos], ['gaugeMm', pos], ['units', pos]];

/** What is wrong with a catalogue entry, in plain words; an empty list if nothing is. */
export function validateEntry(entry) {
  if (!isObj(entry)) return ['not an entry: expected an object'];
  const bad = [];
  for (const f of ['schemaVersion', 'id', 'classId']) if (!text(entry[f])) bad.push(`${f} is missing`);
  const recordings = isObj(entry.recordings) ? entry.recordings : {};
  for (const [key, r] of Object.entries(recordings)) {
    for (const f of RECORDING) if (!text(r?.[f])) bad.push(`recording ${key} has no ${f}`);
  }
  const parts = PARTS.filter(p => entry[p] !== undefined);
  if (!parts.length) bad.push('no parts: an entry needs at least one of exhaust, whistle, hiss');
  for (const p of parts) {
    const part = entry[p];
    if (!isObj(part)) { bad.push(`${p} is not an object`); continue; }
    for (const [f, ok, want] of FIELDS[p]) if (!ok(part[f])) bad.push(`${p}.${f} should be ${want}`);
    if (p === 'hiss' && pos(part.lowHz) && pos(part.highHz) && part.highHz <= part.lowHz) bad.push('hiss.highHz should be above hiss.lowHz');
    if (LISTS[p]) {
      const [name, most, fields] = LISTS[p], list = part[name];
      if (!Array.isArray(list) || list.length < 1 || list.length > most) bad.push(`${p}.${name} should be a list of 1 to ${most}`);
      if (Array.isArray(list)) {
        list.forEach((item, i) => { for (const [f, ok] of fields) if (!ok(item?.[f])) bad.push(`${p}.${name}[${i}].${f} should be above 0`); });
        const top = Math.max(...list.map(item => item?.level).filter(Number.isFinite));
        if (list.length && top !== 1) bad.push(`${p}.${name}: the strongest level should be 1, the others relative to it`);
      }
    }
    const m = part.measured;
    if (!isObj(m) || !text(m.recording)) bad.push(`${p}.measured is missing: every part says which recording it was measured from`);
    else if (!recordings[m.recording]) bad.push(`${p}.measured names a recording, ${m.recording}, that is not in recordings`);
  }
  if (entry.facts !== undefined) {
    if (!isObj(entry.facts)) bad.push('facts is not an object');
    else for (const [f, ok] of FACTS) if (!ok(entry.facts[f])) bad.push(`facts.${f} is missing or wrong`);
  }
  const numbers = parts.reduce((n, p) => n + countNumbers(entry[p]), 0);
  if (numbers > LIMITS.numbers) bad.push(`${numbers} numbers in its parts: the most allowed is ${LIMITS.numbers}`);
  const longest = v => !v || typeof v !== 'object' ? 0 : Math.max(Array.isArray(v) ? v.length : 0, ...Object.values(v).map(longest));
  if (longest(entry) > LIMITS.array) bad.push(`a list of ${longest(entry)}: the most allowed is ${LIMITS.array}`);
  return bad;
}

/**
 * Load the catalogue: `<base>index.json` names the entries, each in `<base><id>.json`.
 * Never rejects. Anything missing, malformed or invalid is left out with a warning, so the
 * worst a bad catalogue can do is leave engines with their plain voice.
 */
export async function loadVoices(base = 'voices/', fetchFn = fetch) {
  const get = async url => {
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json();
  };
  let ids;
  try {
    ids = (await get(`${base}index.json`)).entries;
    if (!Array.isArray(ids)) throw new Error('index.json has no list of entries');
  } catch (e) {
    console.warn(`voices: no catalogue at ${base} (${e.message})`);
    return [];
  }
  const loaded = await Promise.all(ids.map(async id => {
    try {
      const entry = await get(`${base}${id}.json`), bad = validateEntry(entry);
      if (bad.length) throw new Error(bad.join('; '));
      return entry;
    } catch (e) {
      console.warn(`voices: ${id} left out (${e.message})`);
      return null;
    }
  }));
  return loaded.filter(Boolean);
}
