// Driving lamps in pack coordinates (metres, +Z forward). Power is intensity at full dark.
export const KINDS = {
  oil:       { colour: '#ffe2a8', reachM: 60,  power: 40,  flicker: 'waver' },
  acetylene: { colour: '#f4ffe6', reachM: 110, power: 80,  flicker: 'none' },
  electric:  { colour: '#fff0c8', reachM: 150, power: 120, flicker: 'none' },
  arc:       { colour: '#dfe9ff', reachM: 180, power: 170, flicker: 'arc' },
  sealed:    { colour: '#ffffff', reachM: 220, power: 170, flicker: 'none' },
};
export const MAX_BEAMS = 3, SCENE_BEAMS = MAX_BEAMS + 2, SINGLE_MODE_BEAMS = 2;
export const ONE_BEAM_MAX = 170, DEFAULT_SIZE_M = 0.25;

/** Derailment extinguishes the running lights. A mission blackout also kills the fire. */
export function lampState({ waiting, onShed, followed, lampsOut, derailed }) {
  if (waiting || lampsOut) return 'dark';
  if (derailed || (onShed && !followed)) return 'cab';
  return 'lit';
}

const keys = ['at', 'kind', 'sizeM', 'colour', 'reachM', 'truck'];
const oldKeys = ['at', 'colour', 'reachM', 'arc'];

function problem(lamp, legacy, trucks) {
  if (!lamp || typeof lamp !== 'object' || Array.isArray(lamp)) return 'must be an object';
  const unknown = Object.keys(lamp).find(k => !(legacy ? oldKeys : keys).includes(k));
  if (unknown !== undefined) return 'has unknown key "' + unknown + '"';
  const { at, kind = 'oil', sizeM = DEFAULT_SIZE_M, colour, reachM, arc } = lamp;
  if (!Array.isArray(at) || at.length !== 3 || ![...at].every(Number.isFinite)) return 'at must be [x, y, z]';
  if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind)) return 'has unknown kind';
  if (!Number.isFinite(sizeM) || sizeM < 0.05 || sizeM > 1) return 'sizeM must be 0.05 to 1';
  if (colour !== undefined && (typeof colour !== 'string' || !/^#[0-9a-f]{6}$/i.test(colour))) return 'colour must be #rrggbb';
  if (reachM !== undefined && (!Number.isFinite(reachM) || reachM <= 0 || reachM > 300)) return 'reachM must be above 0 and at most 300';
  if (lamp.truck !== undefined && (typeof lamp.truck !== 'string' ||
      !Array.isArray(trucks) || !trucks.some(t => t?.name === lamp.truck))) return 'has unknown truck';
  if (arc !== undefined && typeof arc !== 'boolean') return 'arc must be true or false';
}

/** Read a train block, reporting one problem per omitted lamp. */
export function takeLamps(train = {}) {
  const lamps = [], problems = [];
  const legacy = train.lamps === undefined && train.headlamp !== undefined;
  const list = legacy ? [train.headlamp] : train.lamps;
  if (list === undefined) return { lamps, problems };
  if (!Array.isArray(list)) return { lamps, problems: ['lamps must be a list'] };
  for (const [i, lamp] of list.entries()) {
    const why = problem(lamp, legacy, train.trucks);
    if (why) {
      problems.push((legacy ? 'headlamp' : 'lamps[' + i + ']') + ' ' + why);
      continue;
    }
    const { at, kind = lamp.arc ? 'arc' : 'oil', sizeM = DEFAULT_SIZE_M } = lamp;
    const { colour = KINDS[kind].colour, reachM = KINDS[kind].reachM } = lamp;
    lamps.push({ ...(lamp.truck === undefined ? {} : { truck: lamp.truck }), at, kind, sizeM, colour, reachM, power: KINDS[kind].power, flicker: KINDS[kind].flicker });
  }
  return { lamps, problems };
}

export function checkLamps(train) {
  const { lamps, problems } = takeLamps(train);
  if (problems.length) throw new Error(problems.join(', '));
  return lamps;
}

// Only positions on the same vehicle share a coordinate system. Keep the first on ties.
function mergeNearest(beams) {
  let nearest = Infinity, left, right;
  for (let i = 0; i < beams.length; i++) {
    for (let j = i + 1; j < beams.length; j++) {
      if (beams[i].vehicle !== beams[j].vehicle) continue;
      const a = beams[i].at, b = beams[j].at;
      const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (left === undefined || d < nearest) {
        nearest = d;
        left = i;
        right = j;
      }
    }
  }
  const a = beams[left], b = beams[right];
  const at = a.at.map((v, i) => v / 2 + b.at[i] / 2);
  beams[left] = { ...(a.power >= b.power ? a : b), at, power: a.power + b.power };
  beams.splice(right, 1);
}

function oneBeam(beams) {
  const vehicle = beams[0].vehicle;
  const front = beams.filter(b => b.vehicle === vehicle);
  const at = [0, 1, 2].map(i => front.reduce((sum, b) => sum + b.at[i], 0) / front.length);
  const strongest = beams.reduce((a, b) => a.power >= b.power ? a : b);
  const power = Math.min(ONE_BEAM_MAX, beams.reduce((sum, b) => sum + b.power, 0));
  const merged = { ...strongest, vehicle, at, power };
  // A temporary lamp on the leading wagon cannot ride the engine's truck.
  if (strongest.vehicle !== vehicle) delete merged.truck;
  return merged;
}

/** Vehicle numbers index the input in train order. Emit the leading lamp first when propelling. */
export function lampPlan(vehicles, { mode = 'each', out = false } = {}) {
  const glows = [], beams = [];
  if (out || !vehicles.length) return { glows, beams, tail: null };
  const last = vehicles.length - 1;
  const tail = { vehicle: last, at: [0, 1.25, -vehicles[last].lengthM / 2], sizeM: 0.18 };
  const k = vehicles.findIndex(v => v.lamps.length);
  if (k < 0) return { glows, beams, tail };

  const level = k === 0 ? 1 : 0.5;
  const lamps = vehicles[k].lamps;
  function add(vehicle, { at, sizeM, colour, reachM, power, flicker, truck }) {
    const mount = truck === undefined ? { vehicle } : { vehicle, truck };
    glows.push({ ...mount, at, sizeM, colour, power, level });
    beams.push({ ...mount, at, colour, reachM, power: power * level, flicker });
  }
  if (k > 0) add(0, { ...lamps[0], truck: undefined, at: [0, 1.3, vehicles[0].lengthM / 2] });
  for (const lamp of lamps) add(k, lamp);
  if (mode === 'one') return { glows, beams: [oneBeam(beams)], tail };
  while (beams.length > MAX_BEAMS) mergeNearest(beams);
  return { glows, beams, tail };
}

export function glowFade(cos) {
  return cos <= -0.1 ? 0 : cos >= 0.2 ? 1 : (10 * cos + 1) / 3;
}

// Full diameter subtending 0.9 degrees. Ease in for exceptionally small lenses.
const GLARE_PER_M = 2 * Math.tan(0.9 * Math.PI / 360);
export function glareSize(sizeM, distanceM) {
  const glass = 3 * sizeM;
  const far = Math.min(14, Math.max(glass, distanceM * GLARE_PER_M));
  return glass + (far - glass) * Math.min(1, Math.max(0, (distanceM - 40) / 20));
}
