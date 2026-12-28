// The engine roster: each locomotive pack's name, its figures and how it drives. Figures are
// taken from a real class of the same kind. They drive how it pulls (src/drive.js, by `drive`;
// none is the piston law) and the player can change them in the game (src/card.js); changes are
// kept in the browser, per pack.
//
// Names are this project's own. Figures marked "published" are from the English Wikipedia
// article on the class named in `kin` (read 2026-12-24); the rest are estimates and say so.
//   powerKW   power at the cylinders        effortKN  starting tractive effort
//   topKmh    highest speed in service      weightT   engine and tender in working order
//
// `drive` names the driving law in src/drive.js (no `drive` is the piston law). `tipsAt` is the
// share of the usual sideways limit at which the engine comes off (default 1).
//
// `kinId` and `facts` are what gives the engine its voice (src/voices.js, voices/README.md):
// `kinId` names the real class when there is one, and `facts` say which measured voice is
// nearest. `cylinders` is per engine unit, `units` is 2 for a Garratt, `layout` is where the
// cylinders are, `driverMm` the driving-wheel diameter. Facts are from the infobox of the same
// Wikipedia article (read 2026-12-25) unless marked otherwise. An invented engine may still
// have `facts` of its own with no `kinId` (the Radium Queen's 6-8-6 arrangement and 1,800 mm
// drivers) so it borrows a measured voice by likeness; one with neither keeps the plain voice
// (or a synthesised drone if it has a `drive`). `voice: '<entry id>'` would pin one voice
// whatever the facts say.
//
// `card` is what the engine's collectable card says of it, in this project's own words: its `type`,
// the `line` it belongs to, what it `burns`, how it is `drivenBy`, what it `givesOff`, and three
// things the rules may ask: `gives` (what comes off it, one of GIVES), `boiler` (there is one a hose
// could be put to) and `gauge` (the gauges it runs on). Rules read those three through
// `engineFacts`, never through the words. `card.gauge` is what the pack runs on (tests hold the two
// together); `facts.gaugeMm` is the real class's and is for the voice. An `improvement` says which
// facts read otherwise `until` it is made, and what the card says once it is `earned`.
export const TYPES = ['Steam', 'Turbine', 'Propeller', 'Gyroscope', 'Atomic', 'Air'];
export const GIVES = ['smoke', 'fumes', 'steam', 'none'];

export const ROSTER = {
  'train-loco-pacific': {
    name: 'Ashby Belle', wheels: '4-6-2',
    kin: 'DRG Class 01, German express Pacific of 1926',
    // Published: 2,240 PS indicated (1,648 kW), 130 km/h, 111 t engine in service, 16 bar,
    // 600 x 660 mm cylinders, 2,000 mm drivers. Effort derived from those at 85% pressure
    // (162 kN). Tender estimated at 75 t.
    // Facts published: "Two, outside" cylinders; drivers 2,000 mm; gauge 1,435 mm.
    powerKW: 1648, effortKN: 162, topKmh: 130, weightT: 186,
    kinId: 'drg-01', facts: { arrangement: '4-6-2', cylinders: 2, layout: 'outside', driverMm: 2000, gaugeMm: 1435, units: 1 },
    card: {
      type: 'Steam', line: 'Ashby Vale', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-garratt': {
    name: 'Millbrook Mammoth', wheels: '2-6-0+0-6-2',
    kin: 'LMS Garratt, British coal-train Garratt of 1927',
    // Published: 45,620 lbf (202.9 kN), 152.5 long tons (155 t). Power and top speed estimated.
    // Facts published: "Four, outside" cylinders in all; drivers 5 ft 3 in (1.600 m). The article
    // does not say how the four are split; two on each engine unit is what makes it a Garratt.
    powerKW: 1400, effortKN: 203, topKmh: 80, weightT: 155,
    kinId: 'lms-garratt', facts: { arrangement: '2-6-0+0-6-2', cylinders: 2, layout: 'outside', driverMm: 1600, gaugeMm: 1435, units: 2 },
    card: {
      type: 'Steam', line: 'Corvane Steelworks', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-steampunk': {
    name: 'Copper Kestrel', wheels: '4-4-2',
    kin: 'no real engine; figures of the Milwaukee Road class A, American express Atlantic of 1935',
    // Published: 30,685 lbf (136.5 kN), 112.5 mph (181 km/h), 537,000 lb with tender (244 t).
    // Power estimated at 3,000 hp.
    // Facts published: "Two" cylinders; drivers 84 in (2,134 mm). Where the cylinders are is
    // not in the article: outside, as on our model, is this project's own.
    powerKW: 2240, effortKN: 137, topKmh: 181, weightT: 244,
    kinId: 'milwaukee-a', facts: { arrangement: '4-4-2', cylinders: 2, layout: 'outside', driverMm: 2134, gaugeMm: 1435, units: 1 },
    // Its whistle is the Milwaukee Road's 6-chime, worked out from the lengths of its chambers
    // (voices/milwaukee-road-6-chime.json). That the class A carried this whistle is not
    // established: it is the road's, chosen by the user's ear (2026-12-25). The entry has no
    // exhaust, so that still comes from the nearest measured engine.
    voice: 'milwaukee-road-6-chime',
    card: {
      type: 'Steam', line: 'Thornfield Main Line', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-saddle': {
    name: 'Cinder', wheels: '0-6-0ST',
    kin: 'Hunslet Austerity, British shunting saddle tank of 1943',
    // Published: 23,870 lbf (106.2 kN), 48 long tons 5 cwt (49 t). Power and top speed estimated.
    // Facts published: "Two, inside" cylinders; drivers 4 ft 3 in (1.295 m).
    powerKW: 520, effortKN: 106, topKmh: 65, weightT: 49,
    kinId: 'hunslet-austerity', facts: { arrangement: '0-6-0ST', cylinders: 2, layout: 'inside', driverMm: 1295, gaugeMm: 1435, units: 1 },
    card: {
      type: 'Steam', line: 'Ashby Vale', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-works-tank': {
    name: 'Brindle', wheels: '0-4-0ST',
    kin: 'W. G. Bagnall 15-inch four-coupled saddle tank of 1940, a works shunter',
    // Published (one source, a preservation listing of works No 2623): tractive effort 17,820 lbf
    // (79.3 kN), 33 tons 10 cwt (34 t), outside cylinders 15 in by 22 in, drivers 3 ft 6 1/2 in
    // (1.080 m; the model's are drawn larger). Power and top speed estimated.
    powerKW: 300, effortKN: 79, topKmh: 45, weightT: 34,
    kinId: 'bagnall-15in', facts: { arrangement: '0-4-0ST', cylinders: 2, layout: 'outside', driverMm: 1080, gaugeMm: 1435, units: 1 },
    card: {
      type: 'Steam', line: 'Corvane Steelworks', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-crane-steam': {
    name: 'Old Samson', wheels: '4-4 crane',
    kin: 'no one class; a 45-ton steam breakdown crane, all figures estimated',
    // No kinId or facts: it is after no real class, so it keeps the plain voice.
    powerKW: 260, effortKN: 60, topKmh: 60, weightT: 90,
    card: {
      type: 'Steam', line: 'Thornfield Main Line', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-br01': {
    name: 'Harrow Vale', wheels: '4-6-2',
    kin: 'DRG Class 01, German express Pacific of 1926',
    powerKW: 1648, effortKN: 162, topKmh: 130, weightT: 186,
    kinId: 'drg-01', facts: { arrangement: '4-6-2', cylinders: 2, layout: 'outside', driverMm: 2000, gaugeMm: 1435, units: 1 },
    card: {
      type: 'Steam', line: 'Ashby Vale', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-soviet': {
    name: 'Red Marten', wheels: '2-8-8',
    kin: 'no real engine; figures of the Soviet class IS, passenger 2-8-4 of 1932',
    // Published (English Wikipedia, "Soviet locomotive class IS", read 2026-12-25): 233.5 kN,
    // 115 km/h, 133 t engine (the model has no tender). Power is not in the article: estimated.
    // Facts published: "Two, outside" cylinders; drivers 1,850 mm; gauge 1,524 mm. The wheel
    // arrangement is the model's own (one leading axle, four coupled, four trailing).
    powerKW: 2000, effortKN: 234, topKmh: 115, weightT: 133,
    kinId: 'soviet-is', facts: { arrangement: '2-8-4', cylinders: 2, layout: 'outside', driverMm: 1850, gaugeMm: 1524, units: 1 },
    card: {
      type: 'Steam', line: 'Thornfield Main Line', burns: 'coal', drivenBy: 'steam in cylinders',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-prop': {
    name: 'Gadfly', wheels: 'four tyres, eight guide wheels',
    kin: 'Prop-Draisine of 1931, a propeller trolley for a mining company in Congo; every figure estimated',
    // Source: Douglas Self, "Propellor-Driven Locomotives" (http://www.douglas-self.com/MUSEUM/LOCOLOCO/proprail/proprail.htm,
    // read 2026-12-25): one picture and a caption. Nothing is published of its power, thrust, speed or weight:
    // all four are estimates. The top speed is what the page gives the 1917 Aerowagon.
    // No kinId or facts: it is no steam engine, and its voice is synthesised (src/voices.js, DRONES).
    // drive: which law drives it (src/drive.js). tipsAt: the share of the usual sideways limit at which it comes off.
    powerKW: 30, effortKN: 2, topKmh: 140, weightT: 1.5,
    // oldTrack: how many times the limit of disused track it stands before it comes off (src/limits.js; 2.1 for anything else):
    // a ton and a half on tyres rides what an engine cannot (the user, 2026-12-27: a bonus for exploring by rail).
    drive: 'prop', tipsAt: 0.6, oldTrack: 3,
    card: {
      type: 'Propeller', line: 'Thornfield Main Line', burns: 'naphtha', drivenBy: 'an air propeller',
      givesOff: 'fumes', gives: 'fumes', gauge: ['standard'],
    },
  },
  'train-loco-gyro': {
    name: 'Brass Halcyon', wheels: 'four wheels, four sprung guide wheels',
    kin: 'no real machine: a gyroscope inspection saloon of our own; every figure invented',
    // Nothing published: there was never such a car. (A gyroscope did once keep a rail car upright, Louis
    // Brennan's monorail car shown in 1909: recalled, not looked up, and none of these figures is its.)
    // drive: the flywheel law (src/drive.js, GYRO). tipsAt: the gyroscope holds it on a curve well past the usual push.
    // oldTrack: a rail explorer, as Gadfly is (src/limits.js). steady: it barely rocks on disused track (src/train.js).
    powerKW: 90, effortKN: 14, topKmh: 70, weightT: 9,
    // toFind: it is on no shed until the player has found it where a layout left it (`find`; src/main.js).
    drive: 'gyro', tipsAt: 1.6, oldTrack: 3, steady: true, toFind: true,
    card: {
      type: 'Gyroscope', line: 'Thornfield Main Line', burns: 'nothing', drivenBy: 'a spun flywheel',
      givesOff: 'nothing', gives: 'none', gauge: ['standard', 'narrow'],
    },
  },
  'train-loco-turbine': {
    name: 'Spindle', wheels: '4-6-2',
    kin: 'no one real engine; figures of the LMS Turbomotive, British turbine Pacific of 1935',
    // Published (Douglas Self, "The LMS Turbomotive 6202", the museum page kept under
    // scratch/research/douglas-self-text/; the same in the English Wikipedia article "LMS
    // Turbomotive", read 2026-12-26): 2,400 hp (1,790 kW) at 7,060 rpm, "corresponding to
    // running at 62 mph". Published (Wikipedia infobox): engine 110.55 long tons (112.3 t),
    // drivers 6 ft 6 in (1.981 m). Estimated: tender 56 t, so 168 t in working order; effort
    // 180 kN (not in either article for the turbine engine; the rebuilt piston engine's
    // 41,536 lbf, 184.76 kN, is published there); top speed 145 km/h. Rigged for play: the law's
    // shape in src/drive.js (a real turbine was poor at low speed and part load; ours is let off
    // lightly). No kinId or facts: it is after no one real engine, so it keeps the plain voice.
    powerKW: 1790, effortKN: 180, topKmh: 145, weightT: 168,
    drive: 'turbine',
    card: {
      type: 'Turbine', line: 'Thornfield Main Line', burns: 'coal', drivenBy: 'a steam turbine',
      givesOff: 'smoke and steam', gives: 'smoke', boiler: true, gauge: ['standard'],
    },
  },
  'train-loco-atomic': {
    name: 'Radium Queen', wheels: '6-8-6',
    kin: 'Invented. Power and weight from the University of Utah X-12 study of 1954, effort and speed chosen for play.',
    // Published secondary accounts (Atomic Skies, "To Peoria by Atom", and Ron Miller, Gizmodo,
    // "The Days of Atomic Locomotives in America", both read 2026-12-26; the original 1954
    // feasibility report could not be verified): the University of Utah X-12 proposal gives
    // 7,000 hp normal output (5,219.9 kW -> 5,220) and 720,000 lb combined (326.5865 t -> 326.5,
    // the nearest card step). Estimated: starting effort 400 kN. Rigged for play: top speed
    // 150 km/h, and 23 m over buffers all in one vehicle so she fits the 27.6 m table (the real
    // proposal's 160 ft would overhang it). Model figures: 6-8-6, one unit, two outside
    // cylinders, 1,800 mm drivers. No kinId or voice pin: the figures are the study's, the
    // engine and her voice are invented; the facts match GWR 2251 No. 3205's exhaust by likeness.
    powerKW: 5220, effortKN: 400, topKmh: 150, weightT: 326.5,
    drive: 'atomic',
    facts: { arrangement: '6-8-6', cylinders: 2, layout: 'outside', driverMm: 1800, gaugeMm: 1435, units: 1 },
    card: {
      type: 'Atomic', line: 'Thornfield Main Line', burns: 'refined radium', drivenBy: 'an atomic pile, steam to pistons',
      givesOff: 'vented steam', gives: 'steam', gauge: ['standard'],
      improvement: { until: { burns: 'refined radium: none aboard' }, earned: 'Fuelled' },
    },
  },
};
const PLAIN = { name: 'Engine', wheels: '', kin: 'no real engine; middling figures, estimated', powerKW: 1000, effortKN: 120, topKmh: 100, weightT: 100 };

/** What each field may be set to in the game: [least, most, step]. */
export const RANGE = { powerKW: [20, 6000, 2], effortKN: [1, 500, 1], topKmh: [20, 250, 5], weightT: [1, 400, 0.5] };
export const FIELDS = Object.keys(RANGE);

/** Rough weight of a vehicle behind the engine, tonnes, from its pack id. */
export function trailingT(id = '', lengthM = 12) {
  if (/schnabel/.test(id)) return 110;
  if (/slag/.test(id)) return 55;
  if (/torpedo/.test(id)) return 150;                    // loaded with iron; these five are estimates
  if (/hopper/.test(id)) return 60;
  if (/coil/.test(id)) return 55;
  if (/bolster/.test(id)) return 50;
  if (/coach/.test(id)) return 40;
  if (/wagon/.test(id)) return 22;
  return lengthM * 2;
}

const key = id => `train-driver:engine:${id}`;
const stored = id => { try { return JSON.parse(localStorage.getItem(key(id)) || 'null') || {}; } catch { return {}; } };

/** An engine's own figures as built (no player changes). */
export const asBuilt = id => ({ ...(ROSTER[id] || PLAIN) });

/**
 * What an engine's card says and the rules read; null for an engine with no card. `state` is where
 * its improvement stands: null (as built), 'can' (it can be improved: the seal, and the facts as
 * they are until then) or 'done' (earned). An engine with no improvement reads as built.
 */
export function engineFacts(id, state = null, roster = ROSTER) {
  const card = roster[id]?.card;
  if (!card) return null;
  const { improvement } = card, can = state === 'can' && !!improvement;
  const { type, line, burns, drivenBy, givesOff, gives, boiler, gauge } = can ? { ...card, ...improvement.until } : card;
  return {
    type, line, burns, drivenBy, givesOff, gives, boiler: !!boiler, gauge: [...gauge],
    seal: can, earned: (state === 'done' && improvement?.earned) || null,
  };
}

/** The figures to run with: as built, with whatever the player has changed. */
export function engineFor(id) {
  const out = { ...asBuilt(id), id }, mine = stored(id);
  if (typeof mine.name === 'string' && mine.name.trim()) out.name = mine.name.trim().slice(0, 28);
  for (const f of FIELDS) if (Number.isFinite(mine[f])) out[f] = Math.min(RANGE[f][1], Math.max(RANGE[f][0], mine[f]));
  return out;
}

/** Remember the player's changes to an engine (pass null to forget them). */
export function keep(id, engine) {
  try {
    if (!engine) return localStorage.removeItem(key(id));
    const built = asBuilt(id), mine = {};
    if (engine.name !== built.name) mine.name = engine.name;
    for (const f of FIELDS) if (engine[f] !== built[f]) mine[f] = engine[f];
    localStorage.setItem(key(id), JSON.stringify(mine));
  } catch { /* private browsing: changes last for this visit only */ }
}

/** Give an engine's name and figures to every one of `engines` of the same pack (the same engine may be on several trains); a null among them is passed over. */
export function giveTo(engines, engine) {
  for (const other of engines) if (other?.id === engine.id) for (const f of ['name', ...FIELDS]) other[f] = engine[f];
}
