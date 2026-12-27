// Voices: what a real steam engine sounds like, written down as a few numbers.
// The catalogue (voices/, CC0) holds one entry per real class or engine, each part measured
// from a recording and saying which. This file checks entries, loads them, matches each of our
// engines to the nearest voice, and plans what the synthesiser (src/sound.js) plays.
// Pure: no three.js, no DOM, so the game, tools/check-voices.mjs and the tests share it.
// The format is documented in voices/README.md; keep the two in step.

/** An entry may hold this many numbers in all, and no array longer than this: it must stay a description of a sound, never a copy of a recording. */
export const LIMITS = { numbers: 60, array: 12 };
export const PARTS = ['exhaust', 'whistle', 'hiss'];

// The drone follows the machine state (src/drive.js), which owns the idle figure.
import { MACHINE, STATES, hasDrive } from './drive.js';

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
// A figure and the range it must lie in. The ranges are wide (anything a steam engine could
// do, and well beyond) and are there so that a slip of the pen cannot reach the synthesiser:
// every plan made from an entry inside them is finite (tests/voices.test.mjs holds that).
const within = (lo, hi, whole = false) => [v => Number.isFinite(v) && v >= lo && v <= hi && (!whole || Number.isInteger(v)), `${whole ? 'a whole number, ' : ''}${lo} to ${hi}`];
const HZ = within(20, 20000), LEVEL = within(0.001, 1);
const optional = ([ok, want]) => [v => v === undefined || ok(v), `${want}, or left out`];

// What each part must hold: [field, [test, what it should be]].
const FIELDS = {
  exhaust: [['attackS', within(0.001, 1)], ['decayS', within(0.001, 3)], ['atBeatsPerS', within(0.05, 40)], ['unevenness', within(0, 2)]],
  whistle: [['openS', within(0.001, 3)], ['riseCents', within(-2400, 2400)], ['breathLevel', within(0, 1)], ['riseS', optional(within(0.001, 5))]],
  hiss: [['lowHz', HZ], ['highHz', HZ]],
};
const LISTS = {
  exhaust: ['bands', 4, [['hz', HZ], ['q', within(0.1, 30)], ['level', LEVEL]]],
  whistle: ['partials', 8, [['hz', HZ], ['level', LEVEL]]],
};
const RECORDING = ['site', 'url', 'title', 'author', 'licence', 'retrieved', 'file'];
const DOCUMENT = ['site', 'url', 'title', 'author', 'licence', 'retrieved'];
// A whistle worked out from a document (the lengths of its chambers) gives only its notes: how it
// opens, climbs and breathes is not known, and is then the plain whistle's (see whistlePlan).
const UNKNOWN_IF_CALCULATED = ['openS', 'riseCents', 'breathLevel'];
const FACTS = [['cylinders', within(1, 4, true)], ['layout', [v => v === 'inside' || v === 'outside', '"inside" or "outside"']],
  ['driverMm', within(300, 3000)], ['gaugeMm', within(300, 2200)], ['units', within(1, 4, true)]];
const DAY = 86400;

/** What is wrong with a catalogue entry, in plain words; an empty list if nothing is. */
export function validateEntry(entry) {
  if (!isObj(entry)) return ['not an entry: expected an object'];
  const bad = [];
  for (const f of ['schemaVersion', 'id', 'classId']) if (!text(entry[f])) bad.push(`${f} is missing`);
  for (const f of ['measuredBy', 'tool', 'checked']) if (!text(entry[f])) bad.push(`${f} is missing: an entry says who measured it, with what, and how it was checked`);
  const recordings = isObj(entry.recordings) ? entry.recordings : {};
  for (const [key, r] of Object.entries(recordings)) {
    for (const f of RECORDING) if (!text(r?.[f])) bad.push(`recording ${key} has no ${f}`);
  }
  const documents = isObj(entry.documents) ? entry.documents : {};
  for (const [key, d] of Object.entries(documents)) {
    for (const f of DOCUMENT) if (!text(d?.[f])) bad.push(`document ${key} has no ${f}`);
  }
  const parts = PARTS.filter(p => entry[p] !== undefined);
  if (!parts.length) bad.push('no parts: an entry needs at least one of exhaust, whistle, hiss');
  for (const p of parts) {
    const part = entry[p];
    if (!isObj(part)) { bad.push(`${p} is not an object`); continue; }
    const worked = isObj(part.calculated);
    for (const [f, [ok, want]] of FIELDS[p]) {
      if (worked && part[f] === undefined && UNKNOWN_IF_CALCULATED.includes(f)) continue;
      if (!ok(part[f])) bad.push(`${p}.${f} should be ${want}`);
    }
    if (p === 'hiss' && HZ[0](part.lowHz) && HZ[0](part.highHz) && part.highHz <= part.lowHz) bad.push('hiss.highHz should be above hiss.lowHz');
    // A beat comes up in less than half the time to the next one, or it is not a beat.
    if (p === 'exhaust' && part.attackS * part.atBeatsPerS > 0.5) bad.push('exhaust.attackS should be under half the time between beats (1 / atBeatsPerS)');
    if (LISTS[p]) {
      const [name, most, fields] = LISTS[p], list = part[name];
      if (!Array.isArray(list) || list.length < 1 || list.length > most) bad.push(`${p}.${name} should be a list of 1 to ${most}`);
      if (Array.isArray(list)) {
        list.forEach((item, i) => { for (const [f, [ok, want]] of fields) if (!ok(item?.[f])) bad.push(`${p}.${name}[${i}].${f} should be ${want}`); });
        const top = Math.max(...list.map(item => item?.level).filter(Number.isFinite));
        if (list.length && top !== 1) bad.push(`${p}.${name}: the strongest level should be 1, the others relative to it`);
      }
    }
    const m = part.measured;
    if (worked) {
      // Worked out, not recorded: which document, by what rule, from which chamber lengths (inches).
      const c = part.calculated, [inches] = within(1, 40);
      if (m !== undefined) bad.push(`${p} has both measured and calculated: it is one or the other`);
      if (p !== 'whistle') { bad.push(`${p}.calculated: only a whistle can be calculated so far`); continue; }
      if (!text(c.document) || !Object.hasOwn(documents, c.document)) bad.push(`${p}.calculated names a document, ${c.document}, that is not in documents`);
      if (!text(c.rule)) bad.push(`${p}.calculated.rule should say how each note was worked out`);
      if (!Array.isArray(c.chambersIn) || !c.chambersIn.every(inches)) bad.push(`${p}.calculated.chambersIn should list the chamber lengths in inches (1 to 40)`);
      else if (Array.isArray(part.partials) && c.chambersIn.length !== part.partials.length) bad.push(`${p}.calculated.chambersIn should have one length for each of the partials`);
      continue;
    }
    if (!isObj(m) || !text(m.recording)) { bad.push(`${p}.measured is missing: every part says which recording it was measured from (or, a whistle, what it was calculated from)`); continue; }
    if (!Object.hasOwn(recordings, m.recording)) bad.push(`${p}.measured names a recording, ${m.recording}, that is not in recordings`);
    const [ok] = within(0, DAY);
    if (!ok(m.fromS)) bad.push(`${p}.measured.fromS should say at which second of the recording the stretch begins (0 to ${DAY})`);
    if (!ok(m.toS) || !(m.toS > m.fromS)) bad.push(`${p}.measured.toS should say at which second the stretch ends: after fromS, and no more than ${DAY}`);
  }
  if (entry.facts !== undefined) {
    if (!isObj(entry.facts)) bad.push('facts is not an object');
    else for (const [f, [ok, want]] of FACTS) if (!ok(entry.facts[f])) bad.push(`facts.${f} should be ${want}`);
    if (!text(entry.factsSource)) bad.push('factsSource is missing: facts say where they come from');
  }
  const numbers = countNumbers(entry);
  if (numbers > LIMITS.numbers) bad.push(`${numbers} numbers: the most allowed is ${LIMITS.numbers}`);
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
 * a whistle borrowed as the nearest is shifted up to 3% either way so engines sharing one can be
 * told apart (one chosen by name, `engine.voice`, is played as it is).
 * `from.<part>` is the matchPart result. `engine` is a roster engine (src/roster.js) or null.
 */
export function voiceFor(engine, entries, drone = {}) {
  const voice = { id: engine?.id ?? null, rhythm: rhythmFor(engine?.facts), from: {} };
  for (const part of PARTS) {
    const m = voice.from[part] = matchPart(engine, entries, part);
    if (!m.entry) { voice[part] = null; continue; }
    const { measured, calculated, ...fitted } = structuredClone(m.entry[part]);
    if (m.how !== 'own') {
      if (part === 'exhaust') for (const b of fitted.bands) b.hz *= m.scale;
      // A whistle chosen by name is that whistle; one borrowed as the nearest is made a little its own.
      if (part === 'whistle' && m.how !== 'pinned') { const shift = 1 + (hash(voice.id) - 0.5) * 0.06; for (const p of fitted.partials) p.hz *= shift; }
    }
    voice[part] = fitted;
  }
  // An engine with a drive a drone is defined for (below) has a continuous voice as well. Only
  // then is the key there: a plan is compared whole, so no engine may gain a key it never had.
  const plan = dronePlan(engine, drone.variant, drone);
  if (plan) voice.drone = plan;
  return voice;
}

/**
 * One line for the engine card: whose voice this is, and why. `off` says the measured voices
 * are switched off (?voices=off) even if some were loaded: a beat-bearing drone then says so and
 * names no measured engine. Non-beating drones keep their old line whatever the catalogue does.
 */
export function voiceLine(voice, { off = false } = {}) {
  const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0];
  if (voice?.drone) {
    const head = `Voice: ${voice.drone.label}, synthesised ("${voice.drone.variant}")`;
    if (!voice.drone.beats) return `${head}; measured from no machine`;
    const exhaust = voice.from?.exhaust;
    const bits = [`${head}.`];
    if (off) bits.push('Plain muffled beats (?voices=off).');
    else if (exhaust?.entry) bits.push(`Muffled beats from ${naming(exhaust.entry)}.`);
    else bits.push('Plain muffled beats.');
    if (!off) {
      // Any other measured part whose source is a different entry is named as its own.
      const others = new Map();
      for (const part of PARTS) if (part !== 'exhaust') {
        const m = voice.from?.[part];
        if (m?.entry && m.entry !== exhaust?.entry) {
          if (!others.has(m.entry)) others.set(m.entry, []);
          others.get(m.entry).push(part);
        }
      }
      for (const [entry, parts] of others) {
        const phrase = `${list(parts)} from ${naming(entry)}.`;
        bits.push(phrase[0].toUpperCase() + phrase.slice(1));
      }
    }
    return bits.join(' ');
  }
  const sources = new Map(), generic = [];
  for (const part of PARTS) {
    const m = voice.from[part];
    if (!m.entry) { generic.push(part); continue; }
    if (!sources.has(m.entry)) sources.set(m.entry, { parts: [], m });
    sources.get(m.entry).parts.push(part);
  }
  if (!sources.size) return 'Voice: generic, nothing measured yet';
  const how = m => m.how === 'own' ? 'own class' : m.how === 'pinned' ? 'chosen by name' : `nearest, scaled: ${m.why}`;
  const worked = (entry, parts) => parts.some(p => entry[p].calculated) ? ', worked out from its dimensions' : '';
  const bits = [...sources].map(([entry, { parts, m }]) => `${parts.length === PARTS.length ? '' : list(parts) + ' from '}${naming(entry)} (${how(m)}${worked(entry, parts)})`);
  if (generic.length) bits.push(`${list(generic)} generic`);
  return `Voice: ${bits.join('; ')}`;
}

/**
 * The engine card's voice line: the whole choice the card makes, in one pure place so the test
 * of the card line exercises the same call the game makes. An engine with a drive the table
 * knows (src/drive.js hasDrive) speaks with its synthesised voice, saying `?voices=off` when the
 * measured voices are off; one with no drive (or a drive the table does not know) has its
 * measured or generic line when they are on, and the old plain-off line, character for
 * character, when they are off.
 */
export function cardVoiceLine(voice, engine, voicesOn) {
  if (hasDrive(engine)) return voiceLine(voice, { off: !voicesOn });
  return voicesOn ? voiceLine(voice) : 'Voice: plain. Measured voices are switched off (?voices=off)';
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

// The beats of one turn of the wheels at speed: [how strong, how late as a share of the gap between
// beats], for four beats to a turn and for six. Invented, and chosen by the user's ear
// (2026-12-25): identical beats coming faster than about a dozen a second blur into noise, and a
// rhythm by the turn keeps them an engine. Not measured from any engine. The strengths keep the
// power of even beats.
const GALLOP = {
  4: [[1.29, 0], [0.80, 0.14], [1.10, 0.02], [0.71, 0.10]],
  6: [[1.30, 0], [0.78, 0.12], [1.05, 0.02], [0.72, 0.10], [1.17, 0], [0.84, 0.13]],
};

/**
 * How one beat stands in its turn of the wheels at `rate` beats a second: { strength, lateS },
 * what to multiply its level by and how many seconds late to play it. Even (1 and 0) up to 4
 * beats a second, where every beat is heard for itself; the whole gallop from 8.
 */
export function gallop(rhythm, beat, rate) {
  const n = rhythm.beatsPerTurn, pattern = GALLOP[n];
  const much = clamp((rate - 4) / 4, 0, 1);
  if (!pattern || much === 0) return { strength: 1, lateS: 0 };
  const [strong, share] = pattern[((beat % n) + n) % n];
  return { strength: 1 + much * (strong - 1), lateS: much * share / rate };
}

/**
 * The rumble of the wheels: { gain, hz }, the level of low noise and the frequency it is cut off
 * above. It grows with speed, and with `sliding` (m/s) when a wreck is grinding along the ground.
 * Half what it first was: on the footplate it drowned the exhaust from about 75 km/h (the user's ear).
 */
export function wheelRumble(speed, sliding = 0) {
  return { gain: Math.min(0.7, speed / 44) + sliding / 12, hz: 90 + speed * 5 + sliding * 30 };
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
  // The atomic drive's condenser: a beat-bearing plan's beats are muffled after either ordinary
  // recipe, measured or plain -- 0.8 of the frequency and 0.35 of the gain. Invented, unmeasured.
  const finish = bursts => voice.drone?.beats === true
    ? bursts.map(b => ({ ...b, freq: b.freq * 0.8, gain: b.gain * 0.35 }))
    : bursts;
  if (!ex) return finish(plain((520 - 260 * big + 120 * kind) * (1 + 0.1 * first)));      // one beat a turn a touch sharper
  // An entry gives no loudness (a recording's says more of the microphone than of the engine),
  // so a measured beat is made as loud as the plain one would be for this engine. Noise through
  // a band keeps power in proportion to the band's width, hz / q.
  const power = bursts => bursts.reduce((sum, x) => sum + x.gain ** 2 * x.freq / x.q, 0);
  const bands = ex.bands.map(b => ({ freq: b.hz, q: b.q, gain: b.level }));
  const loud = Math.sqrt(power(plain(520 - 260 * big + 120 * kind)) / power(bands)) * (first ? 1 + ex.unevenness : 1);
  // `attackS` is the rise and `decayS` the fall of 20 dB at `atBeatsPerS`; faster beats are shorter in proportion.
  const at = ex.atBeatsPerS / rate;
  const tau = clamp(ex.decayS * at, 0.03, 0.4) / Math.LN10;
  return finish(bands.map(b => ({ ...b, gain: b.gain * loud, attack: clamp(ex.attackS * at / 0.8, 0.003, 0.15), tau })));   // a straight rise takes attackS to go from 10% to 90%
}

/**
 * A whistle: { wave, level, partials: [{ hz, level }], rampS, riseS, riseCents, sagCents, breath: { hz, q, level } }.
 * It opens to `level` in a straight line over `rampS`; each tone starts `riseCents` flat, is in
 * tune after `riseS`, and sags `sagCents` as it shuts. `breath` is noise through a band.
 */
export function whistlePlan(voice, { big, kind, sampleRate = 44100 }) {
  let w = voice.whistle;
  // A whistle worked out from its dimensions has only notes. The rest is the plain whistle's, in
  // an entry's terms (it opens in 0.09 s and starts a little over a semitone flat). The user heard
  // the Milwaukee Road chime with exactly these on 2026-12-25 and liked it.
  if (w && w.openS === undefined) w = { openS: 0.072, riseCents: 113, riseS: 0.151, breathLevel: 0.2, ...w };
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

// --- engines that are not piston steam engines --------------------------------------------
// Their voice is continuous: tones and noise that follow the machine (src/drive.js) rather than
// beating with the wheels. Every figure below is invented, and nobody has heard any of these
// engines: `putter` is the default variant only until the user has chosen one by ear, and tuning
// by ear is the user's. See memory/sound-by-ear.md before changing anything here.

// What a bandpass of centre hz and quality q lets through of white noise of level 1/sqrt(3)
// across the whole band: the share of its power that stays (the reckoning whistlePlan makes of
// its breath, and droneNow of its noise layers).
const through = (hz, q, sampleRate = 44100) => Math.sqrt(1 / 3) * Math.sqrt(Math.min(1, Math.PI * hz / (q * sampleRate)));

// The harmonics of a tone: the engine's come in a soft set and a hard one (a rasp), and the
// propeller's are its own. Twelve partials each, relative to the first.
const ENGINE_SOFT = [1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.3, 0.22, 0.16, 0.12, 0.08];
const ENGINE_HARD = [1, 1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.65, 0.6, 0.5, 0.45, 0.4];
const PROPELLER = [1, 0.8, 0.65, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.12, 0.1, 0.08];

/**
 * The continuous voices, by drive (src/drive.js). A drive holds its `label`, whether the exhaust
 * still `beats` with the wheels, its `default` variant, its `variants` (each the figures of how
 * loud each layer stands next to the others — normalised by dronePlan into shares — and, where
 * the engine has rods, how dull their clank is; a drive with two tone layers puts their Hz pairs
 * here too), its `layers`, and `levels`: the one function that reckons the layers from the whole
 * machine, the chosen variant's definition and whether the safety valves are open. `m` holds
 * every state in `STATES` (src/drive.js: `revs`, `draught`, `steam`, `pile`, `rods`, `spin`), each a
 * finite number clamped to 0..1 (a state the machine does not have, or one that is not a
 * number: 0), and `thrust` reckoned from the revs as ever: what one law may read of another's
 * machine.
 */
export const DRONES = {
  prop: {
    label: 'petrol engine and propeller', beats: false, default: 'putter',
    variants: {
      putter: { figures: [0.80, 0.45, 0.40], hard: false },
      drone: { figures: [0.45, 0.80, 0.40], hard: false },
      rasp: { figures: [0.75, 0.35, 0.55], hard: true },
    },
    layers: [
      { name: 'engine', kind: 'tone', harmonics: variant => variant.hard ? ENGINE_HARD : ENGINE_SOFT },
      { name: 'propeller', kind: 'tone', harmonics: () => PROPELLER },
      { name: 'wash', kind: 'noise', type: 'bandpass', q: 0.7 },
    ],
    levels(m, level, shares) {
      const r = m.revs, thrust = m.thrust;
      return [
        { hz: Math.max(1, 80 * r), rms: level * shares[0] * Math.min(1, r / 0.25) * (0.35 + 0.65 * r) },
        { hz: Math.max(1, 30 * r), rms: level * shares[1] * r ** 2 },
        { hz: 500 + 700 * r, rms: level * shares[2] * thrust ** 1.5 },
      ];
    },
  },
  turbine: {
    label: 'steam turbine and fans', beats: false, default: 'whine',
    variants: {
      whine: { figures: [0.80, 0.40, 0.45, 0.35, 0.30], clank: 1 },
      rush: { figures: [0.40, 0.25, 0.70, 0.40, 0.55], clank: 0.5 },
      sing: { figures: [0.50, 0.80, 0.35, 0.30, 0.30], clank: 0 },
    },
    layers: [
      { name: 'whine', kind: 'tone', harmonics: [1, 0.4, 0.15, 0.06] },       // the gears
      { name: 'blades', kind: 'tone', harmonics: [1, 0.2, 0.05] },            // the turbine
      { name: 'roar', kind: 'noise', type: 'bandpass', q: 0.8 },              // the smokebox fan
      { name: 'hum', kind: 'tone', harmonics: [1, 0.5, 0.3, 0.15, 0.08] },    // the condenser fans
      { name: 'rush', kind: 'noise', type: 'bandpass', q: 0.5 },              // steam at chimney and blades
    ],
    levels(m, level, shares) {
      // All invented: the museum says nothing about sound. The gears and blades follow the road
      // (the turbine is geared to the wheels), the roar and hum the draught (the blowers), the
      // rush the steam. The hum and rush never fall to nothing: an object machine keeps its
      // floors, a machine that is missing does not (droneNow makes that one silent).
      const r = m.revs, st = m.steam, d = m.draught;
      return [
        { hz: Math.max(1, 1400 * r), rms: level * shares[0] * Math.min(1, r / 0.08) * (0.45 + 0.55 * st) },
        { hz: Math.max(1, 3100 * r), rms: level * shares[1] * r * (0.3 + 0.7 * st) },
        { hz: 350 + 450 * d, rms: level * shares[2] * d ** 1.5 },
        { hz: 55 + 35 * d, rms: level * shares[3] * (0.5 + 0.5 * d) },
        { hz: 2200 + 800 * st, rms: level * shares[4] * (0.25 + 0.75 * st) },
      ];
    },
  },
  atomic: {
    label: 'pile hum', beats: true, default: 'mid',
    variants: {
      // The user's choice by ear (2026-12-26, on a laptop): `pulse` has nothing over 300 Hz and
      // could not be perceived there; `mid` is the same throb an octave up and is the default.
      // These three by their wish (`hum` was first called `bell`; a deeper `low` was dropped).
      mid: { hz: [110, 113], figures: [1, 0.85, 1.6] },
      pulse: { hz: [55, 58], figures: [1, 0.85, 1.6] },
      hum: { hz: [68, 73], figures: [0.75, 1, 1.6] },
    },
    layers: [
      { name: 'hum', kind: 'tone', harmonics: [1, 0.5, 0.3, 0.2] },
      { name: 'throb', kind: 'tone', harmonics: [1, 0.5, 0.3, 0.2] },
      { name: 'valves', kind: 'noise', type: 'bandpass', q: 0.65 },
    ],
    levels(m, level, shares, def, open) {
      // All invented for play: two fixed steady tones (so the throb stays steady as the pile
      // swells), a floor of 20% when cold, and one valve roar at 1,200 Hz that sounds at full
      // share only while the safety valves are open, whatever the pile. No rod knock.
      const swell = 0.2 + 0.8 * m.pile;
      return [
        { hz: Math.max(1, def.hz[0]), rms: level * shares[0] * swell },
        { hz: Math.max(1, def.hz[1]), rms: level * shares[1] * swell },
        { hz: 1200, rms: open ? level * shares[2] : 0 },
      ];
    },
  },
  gyro: {
    // gain: the whole voice stands at this share of what a drone usually has (the user, 2026-12-27: all three
    // "get overwhelming quickly, let's wind them back a bit"; they stood at 1 and sang at full strength at a stand).
    label: 'gyroscope', beats: false, default: 'whirr', gain: 0.5,
    variants: {
      // Nobody has heard these: the wheel's own note at full spin (`hz`), and how the three layers stand.
      whirr: { hz: 420, figures: [0.80, 0.45, 0.40] },
      sing: { hz: 640, figures: [0.60, 0.80, 0.30] },
      deep: { hz: 230, figures: [0.90, 0.35, 0.50] },
    },
    layers: [
      { name: 'wheel', kind: 'tone', harmonics: [1, 0.45, 0.2, 0.08] },       // the flywheel
      { name: 'ring', kind: 'tone', harmonics: [1, 0.3, 0.1] },               // its case and bearings, ringing
      { name: 'wind', kind: 'noise', type: 'bandpass', q: 0.7 },              // the air it throws
    ],
    levels(m, level, shares, def) {
      // All invented: the note falls with the wheel as the regulator draws on it and climbs again
      // under the brake; the ring is not a whole multiple of it, so the two beat like a bowl
      // rubbed. A stopped wheel still turns over a little (the boiler never lets it stand).
      // It is quiet while nothing is asked of it (a wound-up wheel at a stand only murmurs, at
      // `rest` of its strength) and speaks up as the regulator draws on it (the draught follows that).
      const sp = m.spin, turn = 0.35 + 0.65 * sp, rest = 0.3, work = rest + (1 - rest) * clamp((m.draught - MACHINE.stand) / (1 - MACHINE.stand), 0, 1);
      return [
        { hz: Math.max(1, def.hz * turn), rms: level * shares[0] * (0.25 + 0.75 * sp) * work },
        { hz: Math.max(1, def.hz * 2.76 * turn), rms: level * shares[1] * sp * sp * work },
        { hz: 900 + 1400 * sp, rms: level * shares[2] * sp ** 1.5 * work },
      ];
    },
  },
};

/** The variant of `drive` that will play: `name` if the drive has it, else the drive's default. */
export function droneVariant(drive, name) {
  if (typeof drive !== 'string' || !Object.hasOwn(DRONES, drive)) return null;
  const variants = DRONES[drive].variants;
  return typeof name === 'string' && Object.hasOwn(variants, name) ? name : DRONES[drive].default;
}

/**
 * The root-mean-square level of one plain exhaust beat at full work: what a continuous voice is
 * set against. Each burst keeps `gain` times what its band lets through of it.
 */
export function plainRms(big = 0, kind = 0, sampleRate = 44100) {
  const bursts = exhaustBursts(voiceFor(null, []), { rate: 5, working: 1, beat: 1, big, kind });
  return Math.sqrt(bursts.reduce((sum, b) => sum + (b.gain * through(b.freq, b.q, sampleRate)) ** 2, 0));
}

/**
 * An engine's continuous voice, in variants the player chooses between by ear: null if its drive
 * has none. `{ drive, variant, label, beats, level (half a plain exhaust beat), sampleRate,
 * layers }`, each layer `{ name, kind: "tone", harmonics, share }` or `{ name, kind: "noise",
 * type, q, share }` with its share of the whole.
 */
export function dronePlan(engine, variant, { big = 0, kind = 0, sampleRate = 44100 } = {}) {
  if (typeof engine?.drive !== 'string' || !Object.hasOwn(DRONES, engine.drive)) return null;
  const d = DRONES[engine.drive], name = droneVariant(engine.drive, variant), def = d.variants[name];
  const root = Math.hypot(...def.figures);
  const layers = d.layers.map((layer, i) => ({
    ...layer,
    harmonics: typeof layer.harmonics === 'function' ? layer.harmonics(def) : layer.harmonics,
    share: def.figures[i] / root,
  }));
  return { drive: engine.drive, variant: name, clank: def.clank ?? 0, label: d.label, beats: d.beats,
    level: 0.5 * plainRms(big, kind, sampleRate) * (d.gain ?? 1), sampleRate, layers };
}

/**
 * Where the drone stands: one `{ hz, gain, rms }` a layer, in order. The levels read every
 * machine state in `STATES` (src/drive.js), each clamped 0..1, a state the machine does not
 * have being 0, with `thrust` as ever, reckoned from the revs. `safetyOpen` tells a drive whose
 * exhaust keeps beats whether its safety valves are open: the atomic pile hum's valve roar
 * sounds only then. A machine that is missing (a wreck, or a render's lead-in) keeps its
 * computed frequencies but every gain and RMS is 0; an all-zero object keeps the floors a
 * drive gives itself (the turbine hums and breathes at a stand). A tone's `gain` is the
 * amplitude of its first harmonic (the rest are `harmonics` times it); noise's is the gain
 * before its band.
 */
export function droneNow(plan, machine, safetyOpen = false) {
  if (!plan || typeof plan.drive !== 'string' || !Object.hasOwn(DRONES, plan.drive)) return [];
  const d = DRONES[plan.drive];
  const m = {};
  for (const state of STATES) {
    const v = machine?.[state];
    m[state] = Number.isFinite(v) ? clamp(v, 0, 1) : 0;
  }
  m.thrust = clamp((m.revs - MACHINE.idle) / (1 - MACHINE.idle), 0, 1);
  const def = d.variants[plan.variant];
  const levels = d.levels(m, plan.level, plan.layers.map(l => l.share), def, safetyOpen);
  const silent = !machine;
  return plan.layers.map((layer, i) => {
    const rms = silent ? 0 : levels[i].rms;
    return {
      hz: levels[i].hz,
      rms,
      gain: layer.kind === 'tone'
        ? rms / Math.sqrt(layer.harmonics.reduce((sum, h) => sum + h * h, 0) / 2)
        : rms / through(levels[i].hz, layer.q, plan.sampleRate),
    };
  });
}

/**
 * The dull knock of a coupling rod at low speed, or null: below 0.3 m/s nothing knocks, and from
 * 9 m/s (32 km/h) the wheels' rhythm has it. A knock, not a clap (memory/sound-by-ear.md: the
 * user dislikes sharp, bright beats), full up to 2 m/s and gone by 32 km/h.
 */
export function rodClank(speed) {
  const v = Math.abs(speed);
  if (!(v >= 0.3) || v >= 9) return null;
  return { freq: 700, q: 4, decay: 0.09, gain: 0.25 * Math.min(1, (9 - v) / 7) };
}

/** Every harmonic of every tone layer: `[{ hz, amp }]` for checking a render (tools/check-drone.mjs). */
export function droneLines(plan, machine) {
  if (!plan) return [];
  const now = droneNow(plan, machine), lines = [];
  plan.layers.forEach((layer, i) => {
    if (layer.kind !== 'tone') return;
    for (let n = 1; n <= layer.harmonics.length; n++) lines.push({ hz: now[i].hz * n, amp: now[i].gain * layer.harmonics[n - 1] });
  });
  return lines;
}

/**
 * The hum of tyres on a hard road, in place of wheelRumble for a pack that runs on them: the
 * engine draws no rails under it, and there are no joints to knock on.
 */
export function tyreHum(speed, sliding = 0) {
  return { gain: Math.min(0.3, speed / 90) + sliding / 12, hz: 160 + speed * 7 + sliding * 30 };
}

