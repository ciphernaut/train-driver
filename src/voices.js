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
  whistle: [['openS', pos, 'a time above 0'], ['riseCents', Number.isFinite, 'a number'], ['breathLevel', zeroUp, '0 or more'],
    ['riseS', v => v === undefined || pos(v), 'a time above 0, or left out']],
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

// --- matching an engine to a voice -----------------------------------------------------

/** A steady number in 0..1 from a name: what makes one engine's voice a little unlike another's. */
export const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

/**
 * The rhythm of an engine's exhaust, which is its own whatever voice it borrows: two cylinders
 * give four beats to a turn of the driving wheels, three give six (four cylinders work in
 * pairs: four beats). `units` is how many engine units beat separately (2 for a Garratt).
 */
export function rhythmFor(facts) {
  return { beatsPerTurn: facts?.cylinders === 3 ? 6 : 4, units: facts?.units || 1 };
}

const UNLIKE = 1.4;       // drivers more than 40% different: too unlike to borrow from
const naming = e => [e.class, e.engine].filter(Boolean).join(' ') || e.id;
const cylinders = n => `${['no', 'one', 'two', 'three', 'four'][n] || n} ${n === 1 ? 'cylinder' : 'cylinders'}`;
const hasFacts = x => x?.facts && x.facts.driverMm > 0;

/**
 * Which entry gives an engine one part of its voice ('exhaust', 'whistle' or 'hiss').
 * Returns { how, entry, scale, why }. `how`: 'pinned' (the engine names the entry), 'own' (the
 * entry is of the engine's own class), 'nearest' (the most alike by the facts) or 'generic'
 * (nothing near enough: `entry` is null and the plain voice is used). `scale` is the entry's
 * driving-wheel diameter over the engine's: what a borrowed exhaust is retuned by.
 */
export function matchPart(engine, entries, part) {
  const having = (entries || []).filter(e => e?.[part]);
  const ratio = e => hasFacts(e) && hasFacts(engine) ? e.facts.driverMm / engine.facts.driverMm : 1;
  const against = e => `${cylinders(e.facts.cylinders)}, drivers ${e.facts.driverMm} mm against ${engine.facts.driverMm} mm`;

  const pinned = engine?.voice && having.find(e => e.id === engine.voice);
  if (pinned) return { how: 'pinned', entry: pinned, scale: ratio(pinned), why: 'chosen by name' };
  const own = engine?.kinId && having.find(e => e.classId === engine.kinId);
  if (own) return { how: 'own', entry: own, scale: 1, why: 'own class' };
  if (!hasFacts(engine)) return { how: 'generic', entry: null, scale: 1, why: 'nothing is known of this engine to match it by' };

  const f = engine.facts;
  let best = null, least = Infinity;
  for (const e of having) {
    if (!hasFacts(e)) continue;
    const score = (e.facts.cylinders !== f.cylinders ? 10 : 0) + 4 * Math.abs(Math.log(e.facts.driverMm / f.driverMm))
      + (e.facts.layout !== f.layout ? 0.5 : 0) + (e.facts.gaugeMm !== f.gaugeMm ? 0.5 : 0);
    if (score < least) { least = score; best = e; }
  }
  if (!best) return { how: 'generic', entry: null, scale: 1, why: `no ${part} has been measured yet` };
  const r = ratio(best);
  if (Math.max(r, 1 / r) > UNLIKE) return { how: 'generic', entry: null, scale: 1, why: `the nearest measured, ${naming(best)}, is too unlike: ${against(best)}` };
  return { how: 'nearest', entry: best, scale: r, why: against(best) };
}

/**
 * An engine's whole voice: { id, rhythm, exhaust, whistle, hiss, from }. Each part is null
 * (use the plain voice) or the matched entry's part, already fitted to this engine:
 * a borrowed exhaust is retuned by the ratio of driving wheels (a bigger engine sounds deeper),
 * a borrowed whistle is shifted up to 3% either way so engines sharing one can be told apart.
 * `from.<part>` is the matchPart result. `engine` is a roster engine (src/roster.js) or null.
 */
export function voiceFor(engine, entries) {
  const voice = { id: engine?.id ?? null, rhythm: rhythmFor(engine?.facts), from: {} };
  for (const part of PARTS) {
    const m = voice.from[part] = matchPart(engine, entries, part);
    if (!m.entry) { voice[part] = null; continue; }
    const { measured, ...fitted } = structuredClone(m.entry[part]);
    if (m.how !== 'own') {
      if (part === 'exhaust') for (const b of fitted.bands) b.hz *= m.scale;
      if (part === 'whistle') { const shift = 1 + (hash(voice.id) - 0.5) * 0.06; for (const p of fitted.partials) p.hz *= shift; }
    }
    voice[part] = fitted;
  }
  return voice;
}

/** One line for the engine card: whose voice this is, and why. */
export function voiceLine(voice) {
  const sources = new Map(), generic = [];
  for (const part of PARTS) {
    const m = voice.from[part];
    if (!m.entry) { generic.push(part); continue; }
    if (!sources.has(m.entry)) sources.set(m.entry, { parts: [], m });
    sources.get(m.entry).parts.push(part);
  }
  if (!sources.size) return 'Voice: generic, nothing measured yet';
  const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0];
  const how = m => m.how === 'own' ? 'own class' : m.how === 'pinned' ? 'chosen by name' : `nearest, scaled: ${m.why}`;
  const bits = [...sources].map(([entry, { parts, m }]) => `${parts.length === PARTS.length ? '' : list(parts) + ' from '}${naming(entry)} (${how(m)})`);
  if (generic.length) bits.push(`${list(generic)} generic`);
  return `Voice: ${bits.join('; ')}`;
}

// --- what the synthesiser plays ------------------------------------------------------------
// Each plan is the plain voice (what src/sound.js played before there were voices: tone from
// the engine's size `big` and its name's hash `kind`, both 0..1) unless the voice has that part.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/**
 * Where in a frame a beat fell, 0..1: the wheel turned from angle `before` to `now`, and a beat
 * comes at every multiple of `step`. Sound.update only looks once a frame, so without this
 * every beat would be up to a frame late or early and the rhythm would stumble.
 */
export function crossedAt(before, now, step) {
  if (now === before) return 0;
  const edge = Math.max(Math.floor(before / step), Math.floor(now / step)) * step;
  return clamp((edge - before) / (now - before), 0, 1);
}

/**
 * The bursts of noise that make one exhaust beat: [{ freq, q, gain, attack, decay | tau }], the
 * arguments of Sound._burst. `rate` is beats a second, `working` how hard the engine is working,
 * `beat` the count of beats so far (one in each turn of the wheels is the strongest).
 */
export function exhaustBursts(voice, { rate, working, beat, big, kind }) {
  const first = Math.abs(beat) % voice.rhythm.beatsPerTurn === 0, ex = voice.exhaust;
  const plain = tone => [
    { freq: tone, q: 0.9, gain: 2.2 * working, attack: 0.006, decay: clamp(0.45 / rate, 0.045, 0.26) },
    { freq: tone * 4.5, q: 0.5, gain: 0.55 * working, decay: clamp(0.3 / rate, 0.03, 0.16) },
  ];
  if (!ex) return plain((520 - 260 * big + 120 * kind) * (1 + 0.1 * first));      // one beat a turn a touch sharper
  // An entry gives no loudness (a recording's says more of the microphone than of the engine),
  // so a measured beat is made as loud as the plain one would be for this engine. Noise through
  // a band keeps power in proportion to the band's width, hz / q.
  const power = bursts => bursts.reduce((sum, x) => sum + x.gain ** 2 * x.freq / x.q, 0);
  const bands = ex.bands.map(b => ({ freq: b.hz, q: b.q, gain: b.level }));
  const loud = Math.sqrt(power(plain(520 - 260 * big + 120 * kind)) / power(bands)) * (first ? 1 + ex.unevenness : 1);
  // `decayS` is the fall of 20 dB at `atBeatsPerS`; faster beats are shorter in proportion.
  const tau = clamp(ex.decayS * ex.atBeatsPerS / rate, 0.03, 0.4) / Math.LN10;
  return bands.map(b => ({ ...b, gain: b.gain * loud, attack: ex.attackS, tau }));
}

/**
 * A whistle: { wave, level, partials: [{ hz, level }], rampS, riseS, riseCents, sagCents, breath: { hz, q, level } }.
 * It opens to `level` in a straight line over `rampS`; each tone starts `riseCents` flat, is in
 * tune after `riseS`, and sags `sagCents` as it shuts. `breath` is noise through a band.
 */
export function whistlePlan(voice, { big, kind, sampleRate = 44100 }) {
  const w = voice.whistle;
  if (!w) {
    const root = 330 - 120 * big + 80 * kind, off = 1 + (kind - 0.5) * 0.01;
    return {
      wave: 'triangle', level: 0.5, rampS: 0.09, riseS: 0.16, riseCents: -1200 * Math.log2(0.93), sagCents: -1200 * Math.log2(0.95),
      partials: [[1, 0.5], [1.26, 0.38], [1.5, 0.32], [2.52, 0.08]].map(([ratio, level]) => ({ hz: root * ratio * off, level })),
      breath: { hz: root * 3, q: 0.8, level: 0.22 },
    };
  }
  // `breathLevel` is the noise's share of the whole (root mean square). The tones' level is
  // known; white noise of level 1/sqrt(3) through a band of width hz/q keeps (pi/2)(hz/q) of
  // its sampleRate/2 of bandwidth: from those, the gain that gives the breath its share.
  const TONES = 0.25;                                                       // the tones together, as loud as the plain whistle's
  const level = TONES / Math.sqrt(w.partials.reduce((sum, p) => sum + p.level ** 2, 0) / 2);
  const hz = 3 * Math.min(...w.partials.map(p => p.hz)), q = 0.8, share = clamp(w.breathLevel, 0, 0.95);
  const through = Math.sqrt(1 / 3) * Math.sqrt(Math.min(1, Math.PI * hz / (q * sampleRate)));
  const ramp = w.openS / 0.8;                                               // a straight rise takes openS to go from 10% to 90%
  // The climb in pitch was measured from when the whistle was a tenth open: it began that much
  // sooner and that much flatter. With no `riseS`, the pitch arrives as the level does.
  const climb = w.riseS ?? 0.9 * ramp, riseS = climb + 0.1 * ramp;
  return {
    wave: 'sine', level, rampS: ramp, riseS, riseCents: w.riseCents * riseS / climb, sagCents: -1200 * Math.log2(0.95),
    partials: w.partials.map(p => ({ hz: p.hz, level: p.level })),
    breath: { hz, q, level: TONES * share / Math.sqrt(1 - share ** 2) / through / level },
  };
}

/** The filter that makes standing steam out of noise: { type, freq, q }. */
export function hissPlan(voice) {
  const h = voice.hiss;
  if (!h) return { type: 'highpass', freq: 5200, q: 0.6 };
  // The band's edges are where it is 6 dB down; for this filter that makes q sqrt(3) times centre over width.
  const freq = Math.sqrt(h.lowHz * h.highHz);
  return { type: 'bandpass', freq, q: Math.sqrt(3) * freq / (h.highHz - h.lowHz) };
}
