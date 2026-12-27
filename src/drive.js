// Driving laws, machine state and machine parts.
// How hard an engine pulls at a speed (the piston law as it was, and the propeller law), the few
// 0..1 numbers every law, moving part and voice reads, how a moving part of a pack is posed from
// them, and the check on a pack's `moving` list.
// Pure: no three.js, no DOM, so the game (src/train.js), tools/route-curves.mjs and the tests share it.

// Overdrive: the player's cheeky extra, far beyond what the engine was built for.
export const OVERDRIVE = { power: 2.5, effort: 1.4, top: 1.7 };
export const TOP_SPEED = 75;     // m/s, the most any driven engine may reach, whatever its figures say
// Sideways acceleration that throws a train off the rails, m/s^2. Far beyond what a real train
// would stand: the user asked (2026-12-24) for derailing speeds about three times the first
// setting of 6.5, and speed counts squared. It gives 177 km/h on an R144 corner.
export const DERAIL_PUSH = 58.5;

// Machine state: how fast the prime mover turns (`revs`), how hard the blowers draw (`draught`),
// how much steam is at the blades (`steam`, a turbine row only), how much heat the reactor has
// raised (`pile`, the atomic row only) and where its control rods stand (`rods`, ditto), each
// 0..1. The time constants and resting levels live here, the one place for them.
export const MACHINE = { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2, steamS: 3, gearS: 0.3,
  pileS: 12, pileFallS: 20, rodsS: 1 };
// The propeller law's shape: stalled at a stand (stall), best at peakAt of top speed, unloaded to
// eased of its thrust from easeFrom to easeTo, nothing over the last fade of top speed, and a
// reverse creep no faster than creepKmh at creep of full thrust.
export const PROP = { stall: 0.35, peakAt: 0.4, easeFrom: 0.72, easeTo: 0.8, eased: 0.5, fade: 0.04, creep: 0.15, creepKmh: 8 };
// The steam turbine's law: how much of its full force it gives from a standing start (`weak`,
// rising to all of it at `fullAt` of top speed) and over how much of the top it fades (`fade`).
// The small reverse turbine has `back` of the effort and the power and a ceiling of its own
// (`backKmh`). Real values are not known: rigged for play, as the propeller's are.
export const TURBINE = { weak: 0.4, fullAt: 0.5, fade: 0.01, back: 0.3, backKmh: 30 };

// The gyroscope car's law: a flywheel (`spin`) kept turning by a small boiler. The regulator
// draws on the wheel: with it full open the spin runs down to `1 - drain` in about `drawS`
// seconds, and the pull with it, to `floor` of the piston law's with the wheel stopped. Shut,
// the boiler winds it up again over `windS`; braking at more than `regenAbove` m/s gives the
// train's way back to the wheel, over `regenS`. All invented for play: nothing like it ran.
export const GYRO = { floor: 0.3, drain: 0.85, windS: 25, drawS: 16, regenS: 5, regenAbove: 1 };

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const rad = deg => deg * Math.PI / 180;
const TWO_PI = Math.PI * 2;
const wrap = p => ((p % TWO_PI) + TWO_PI) % TWO_PI;

/** The engine's highest speed in service, m/s (further in overdrive); never above TOP_SPEED. */
export function topSpeed(engine, overdrive) {
  const top = engine ? engine.topKmh / 3.6 : 36;
  return Math.min(TOP_SPEED, overdrive ? top * OVERDRIVE.top : top);
}

/**
 * The acceleration the piston law gives at speed v, m/s^2: tractive effort at low speed, then
 * whatever its power allows (force = power / speed), fading out at its top speed. Shared by the
 * weight of the whole train. This is `_pull` in src/train.js before the laws were split out,
 * the same arithmetic in the same order.
 */
export function pistonPull(engine, v, trailT, overdrive) {
  if (!engine) return 0.45;
  const force = Math.min(engine.effortKN * (overdrive ? OVERDRIVE.effort : 1), engine.powerKW * (overdrive ? OVERDRIVE.power : 1) / Math.max(v, 1));   // kN
  const top = topSpeed(engine, overdrive);
  return force / (engine.weightT + trailT) * clamp((top * 1.04 - v) / (top * 0.04), 0, 1);
}

/** Rolling and air resistance at a speed, m/s^2, plus the brake's share. */
export function resistance(speed, brake) {
  return 0.012 + brake * 1.1 + 0.00004 * speed * speed;
}

/** The sideways push, m/s², that throws this engine off the rails: the roster's `tipsAt` times
 *  DERAIL_PUSH, or the usual limit. Only a finite number above zero counts: a string or
 *  Infinity once slipped through a `> 0` test and quietly lowered the limit. */
export function derailPush(engine) {
  const t = engine?.tipsAt;
  return DERAIL_PUSH * (typeof t === 'number' && Number.isFinite(t) && t > 0 ? t : 1);
}

/** The speed, m/s, at which sideways push on a curve of this radius reaches the limit. */
export function tipSpeed(engine, radiusM) {
  return Math.sqrt(derailPush(engine) * radiusM);
}

function propPull(engine, s) {
  const top = topSpeed(engine, s.overdrive);
  const E = engine.effortKN * (s.overdrive ? OVERDRIVE.effort : 1);
  const P = engine.powerKW * (s.overdrive ? OVERDRIVE.power : 1);
  const W = engine.weightT + s.trailT, v = s.v;
  const revs = s.machine ? s.machine.revs : MACHINE.idle;
  const thrust = clamp((revs - MACHINE.idle) / (1 - MACHINE.idle), 0, 1);
  if (s.dir < 0) return thrust * PROP.creep * clamp((PROP.creepKmh / 3.6 - v) / 0.5, 0, 1);
  const x = v / top;
  const rise = PROP.stall + (1 - PROP.stall) * Math.min(1, x / PROP.peakAt);
  const ease = 1 - PROP.eased * clamp((x - PROP.easeFrom) / (PROP.easeTo - PROP.easeFrom), 0, 1);
  return thrust * Math.min(E * rise, P / Math.max(v, 1)) / W * ease * clamp((1 - x) / PROP.fade, 0, 1);
}

function turbinePull(engine, s) {
  const top = topSpeed(engine, s.overdrive);
  const E = engine.effortKN * (s.overdrive ? OVERDRIVE.effort : 1);
  const P = engine.powerKW * (s.overdrive ? OVERDRIVE.power : 1);
  const W = engine.weightT + s.trailT, v = s.v;
  const raw = s.machine?.steam, steam = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  if (v === 0 && s.throttle === 0) return 0;                             // shut off at a stand, both directions
  if (s.dir < 0) {                                                       // the small reverse turbine
    const limit = Math.min(top, TURBINE.backKmh / 3.6);
    return steam * Math.min(TURBINE.back * TURBINE.weak * E, TURBINE.back * P / Math.max(v, 1))
      / W * clamp((limit - v) / 0.5, 0, 1);
  }
  const x = v / top;
  const rise = TURBINE.weak + (1 - TURBINE.weak) * Math.min(1, x / TURBINE.fullAt);
  return steam * rise * Math.min(E, P / Math.max(v, 1)) / W * clamp((1 - x) / TURBINE.fade, 0, 1);
}

// The atomic drive's law: the piston law times however much heat the pile has raised. The pile
// is what pulls (it rises a full 12 s behind the regulator and falls 20 s behind, so the engine
// keeps its pull for a while after the regulator is shut at speed); the rods are not: they follow
// the regulator a second behind, from wherever they were left.
function atomicPull(engine, s) {
  if (s.v === 0 && s.throttle === 0) return 0;                            // a shut regulator cannot start it
  const raw = s.machine?.pile, pile = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  return pile * pistonPull(engine, s.v, s.trailT, s.overdrive);
}

function gyroPull(engine, s) {
  if (s.v === 0 && s.throttle === 0) return 0;                            // a shut regulator cannot start it
  const raw = s.machine?.spin, spin = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  return clamp(s.throttle || 0, 0, 1) * (GYRO.floor + (1 - GYRO.floor) * spin) * pistonPull(engine, s.v, s.trailT, s.overdrive);
}
const regen = s => (s.brake || 0) > 0 && Math.abs(s.speed || 0) > GYRO.regenAbove;

// The drives: one row of this table for each `drive` a roster entry may name. A row is the drive's
// word (what the card shows, and the row's place in DRIVES), its law (how hard the engine pulls)
// and the states of its machine — every state of the drive, with the seconds it lags and the
// target it follows (`seconds` may be a function of what the target is given: the gyroscope's
// wheel is wound up faster by the brake than by its boiler). A row may name `fallSeconds` beside `seconds`: the slower time constant a
// state falls with, used only when the target is below where the state stands. A drive that is
// not an own key of the table (or not a string, or no drive at all) is the row `''`, which every
// engine without a drive of its own runs: the piston law.
const DRAUGHT = { state: 'draught', seconds: MACHINE.draughtS, target: s => Math.max(MACHINE.stand, s.throttle) };
const TABLE = {
  '':    { machine: [{ state: 'revs', seconds: MACHINE.revsS, target: () => 0 }, DRAUGHT] },
  prop:    { word: 'propeller', law: propPull,
             machine: [{ state: 'revs', seconds: MACHINE.revsS, target: s => Math.max(MACHINE.idle, s.throttle) }, DRAUGHT] },
  turbine: { word: 'steam turbine', law: turbinePull,
             machine: [{ state: 'revs', seconds: MACHINE.gearS,
                         // geared to the wheels: the road's speed over the engine's own top, not overdrive's
                         target: (s, engine) => { const top = topSpeed(engine, false); return top > 0 ? clamp(Math.abs(s.speed || 0) / top, 0, 1) : 0; } },
                       { state: 'steam', seconds: MACHINE.steamS, stored: true, target: s => s.throttle },
                       DRAUGHT] },
  atomic:  { word: 'atomic steam', law: atomicPull,
             machine: [{ state: 'pile', seconds: MACHINE.pileS, fallSeconds: MACHINE.pileFallS,
                         stored: true, target: s => s.throttle },
                       { state: 'rods', seconds: MACHINE.rodsS, target: s => s.throttle },
                       DRAUGHT] },
  gyro:    { word: 'gyroscope', law: gyroPull,
             machine: [{ state: 'spin', seconds: s => (regen(s) ? GYRO.regenS : GYRO.windS), fallSeconds: GYRO.drawS,
                         target: s => (regen(s) ? 1 : 1 - GYRO.drain * s.throttle) },
                       DRAUGHT] },
};
export const STATES = [...new Set(Object.values(TABLE).flatMap(row => row.machine.map(m => m.state)))];
export const DRIVES = Object.fromEntries(Object.entries(TABLE).filter(([, row]) => row.word).map(([drive, row]) => [drive, row.word]));

/** Has this engine a drive of its own — one the table has a law for — not the piston law? */
export function hasDrive(engine) {
  return typeof engine?.drive === 'string' && Object.hasOwn(TABLE, engine.drive) && typeof TABLE[engine.drive].law === 'function';
}

/**
 * The acceleration under the player's hand, m/s^2, already times the regulator.
 * s = { v, throttle, brake, dir, trailT, overdrive, machine }; v is |speed|.
 */
export function handPull(engine, s) {
  if (!hasDrive(engine)) return s.throttle * pistonPull(engine, s.v, s.trailT, s.overdrive);
  if (s.v === 0 && s.brake >= 1) return 0;
  return TABLE[engine.drive].law(engine, s);
}

/**
 * An engine with a drive of its own is held at a stand by its brake full on: no gradient can
 * start it moving. An engine without one rolls down a bank, brake or no brake, as it always
 * did. s = { v, brake }; v is the speed's magnitude.
 */
export function brakeHolds(engine, s) {
  return s.v === 0 && s.brake >= 1 && hasDrive(engine);
}

/**
 * Follow the machine state towards what the regulator (or a derailment) asks, by one frame of
 * dt seconds. machine null starts a new one: every state at its target, except a state marked
 * `stored`, which starts at 0 (no stored pull at the start). s = { throttle, derailed, speed, brake }.
 */
export function stepMachine(machine, engine, s, dt, pileThrottle) {
  const row = TABLE[hasDrive(engine) ? engine.drive : ''];
  const t = { ...s, throttle: clamp(s.throttle || 0, 0, 1) };
  if (!machine) return Object.fromEntries(row.machine.map(m => [m.state, m.stored || s.derailed ? 0 : m.target(t, engine)]));
  for (const m of row.machine) {
    // An atomic pile may be given its own target (the alternate pile modes) without changing the
    // rods' or draught's feed (machineThrottle's throttle).
    const target = s.derailed ? 0 : (m.state === 'pile' && pileThrottle !== undefined
      ? clamp(Number.isFinite(pileThrottle) ? pileThrottle : 0, 0, 1)
      : m.target(t, engine));
    // (A machine first made before the engine's drive was known lacks the drive's own states:
    // an engine standing spare on shed. A missing state starts as a new machine's would.)
    if (!Number.isFinite(machine[m.state])) machine[m.state] = m.stored || s.derailed ? 0 : target;
    // A state may fall more slowly than it rises: `fallSeconds` is used only when the target is
    // below where the state stands, so a rise keeps its own, quicker time constant.
    const seconds = m.fallSeconds !== undefined && target < machine[m.state] ? m.fallSeconds : typeof m.seconds === 'function' ? m.seconds(t, engine) : m.seconds;
    const k = 1 - Math.exp(-dt / seconds);
    machine[m.state] += (target - machine[m.state]) * k;
  }
  return machine;
}

/**
 * Stored pull is dropped to the regulator, never raised: every state of the engine's row marked
 * `stored` (steam held at the turbine's blades after the regulator is shut, say) becomes the
 * lesser of itself and the throttle given. A missing or non-finite throttle drops it to 0; a
 * null machine, or a row with nothing stored, is a no-op. Each strictly positive loss is handed
 * to `onDrop(state, amount)` if it is given, before the machine is returned.
 */
export function dropStored(machine, engine, throttle, onDrop) {
  if (!machine) return machine;
  const row = TABLE[hasDrive(engine) ? engine.drive : ''];
  const t = Number.isFinite(throttle) ? clamp(throttle, 0, 1) : 0;
  for (const m of row.machine) if (m.stored) {
    // (A stored state the machine lacks, or one that is not a number, counts as 0: nothing to drop.)
    const was = Number.isFinite(machine[m.state]) ? machine[m.state] : 0;
    machine[m.state] = Math.min(was, t);
    if (onDrop && was > t) onDrop(m.state, was - t);
  }
  return machine;
}

/**
 * The regulator the machine's state follows (fed to stepMachine): the one shown, except for an
 * engine with a drive of its own under the auto-driver. The driver shows its hand as
 * dv / (push * dt), which is 0 at a steady speed, so the machine would sit at idle while
 * cruising: while it is neither braking nor derailed it follows the larger of that and the
 * share of the engine's top speed the train is making — the regulator that would hold it there.
 * Braking, or off the road, the shown throttle alone, so the machine falls to idle running in
 * to a stop. s = { auto, throttle, speed, brake, derailed }; the speed's magnitude is read.
 */
export function machineThrottle(engine, s = {}) {
  const throttle = clamp(s.throttle || 0, 0, 1);
  if (!s.auto || !hasDrive(engine) || s.brake > 0 || s.derailed) return throttle;
  const top = topSpeed(engine, false);
  if (!(top > 0)) return throttle;   // an engine with no top speed (0, missing or NaN) has no share to hold
  return Math.max(throttle, clamp(Math.abs(s.speed || 0) / top, 0, 1));
}

// How the reactor's safety valves and pile target behave on auto, as one word the release
// policy and the tests can name: 'b' is what the game runs (ordinary machineThrottle target,
// brake guard, one-second minimum). 'a' keeps the same ordinary target but opens on the hand's
// plain excess rule (no brake guard, no minimum); 'c' has the pile follow speed over top speed
// alone throughout, including braking, and also opens on the plain excess rule.
export const AUTO_PILE_MODE = 'b';

/**
 * The target an atomic engine's pile follows, under the named pile mode (the constant by
 * default; Train passes no mode, so the constant decides). By hand, for an engine without the
 * atomic drive, or under 'a' or 'b' on auto, this is machineThrottle (unchanged). Under the
 * auto-driver 'c' follows speed over top speed alone, including while braking. Pure.
 */
export function atomicPileTarget(engine, s = {}, mode = AUTO_PILE_MODE) {
  if (!s.auto || !hasDrive(engine) || engine.drive !== 'atomic') return machineThrottle(engine, s);
  if (mode === 'c') {
    const top = topSpeed(engine, false);
    return top > 0 ? clamp(Math.abs(s.speed || 0) / top, 0, 1) : 0;
  }
  return machineThrottle(engine, s);
}

// The tolerance the valves' boundary carries against binary rounding: they lift when
// pile > target + 0.3 + LIFT_EPS. Named so the rule is stated out loud rather than hidden in
// the comparison; tests pin equality and 1e-12 above as shut, 1e-6 above as open.
export const LIFT_EPS = 1e-9;

/**
 * Whether the reactor's pile is lifting the safety valves, one frame at a time. `previous` is
 * the last answer (`{open, remainingS}`, both kept on the Train, outside the machine); `sample`
 * holds the stepped pile, the target the pile row follows (made before _drive), whose hand is on
 * the regulator (`auto`), the brake either side of _drive (`brakeIn`, `brakeOut`) and whether
 * the engine is off the road. The valves lift while `pile > target + 0.3 + LIFT_EPS`. On auto
 * mode 'b' a new lift is admitted only clear of both brake readings (the flicker was the
 * transition into braking) and then completes at least a second of simulation time, once, never
 * restarted while open. By hand, and under auto in modes 'a' and 'c', the plain excess rule
 * applies at every step: no brake guard and no minimum. A wreck closes the valves and clears
 * the timer; a frame of no time ages nothing and admits nothing.
 */
export function atomicSafety(previous, sample, dt, mode = AUTO_PILE_MODE) {
  const prev = previous && Number.isFinite(previous.remainingS) ? previous : { open: false, remainingS: 0 };
  const s = sample || {};
  // Pile above the nominal full counts as still hotter (so 1 + 1e-6 is above 0.7 + 0.3); the
  // boundary is pile > target + 0.3 + LIFT_EPS, the named tolerance against binary rounding
  // (for example 0.9 > 0.6 + 0.3 is true by one bit even though the difference is exactly 0.3).
  const pile = Number.isFinite(s.pile) ? Math.max(0, s.pile) : 0;
  const target = Number.isFinite(s.target) ? clamp(s.target, 0, 1) : 0;
  const excess = pile > target + 0.3 + LIFT_EPS;
  if (s.derailed) return { open: false, remainingS: 0 };
  // By hand, and under auto in modes 'a' and 'c', it is the plain excess alone, at every step:
  // no brake guard and no minimum.
  if (!s.auto || mode === 'a' || mode === 'c') return { open: excess, remainingS: 0 };
  // Mode 'b': under auto a new lift needs both brake readings zero, then completes a second.
  const admit = excess && !((s.brakeIn || 0) > 0 || (s.brakeOut || 0) > 0);
  let { open, remainingS } = prev;
  if (admit && !open) remainingS = 1;                 // a fresh lift wins its second, once
  open = admit || remainingS > 1e-9;                  // the minimum outlives a lost eligibility
  remainingS = Math.max(0, remainingS - dt);
  return { open, remainingS };
}

/**
 * The machine state an engine has at rest — the starting state a new train is given on its
 * first frame. An engine put back on the rails after a wreck is given it back, rather than
 * the decayed state it lay derailed with.
 */
export function restMachine(engine) {
  return stepMachine(null, engine, { throttle: 0, derailed: false });
}

/**
 * Where a moving part stands after dt seconds: { phase, turn } in radians for a spin or rock,
 * { phase, shift } in metres for a slide. `value` is the state named by `by`, 0..1. The part
 * starts its cycle where its configured `phase` (degrees) says, on top of how far round its
 * running `phase` (radians) it has got; the two are kept apart, so dt = 0 moves nothing.
 */
export function partPose(spec, phase, value, dt) {
  const p0 = rad(spec.phase || 0);
  if (spec.kind === 'slide' && spec.travelM !== undefined) return { phase, shift: spec.travelM * value };
  const next = wrap(phase + TWO_PI * spec.perMin / 60 * value * dt);
  if (spec.kind === 'spin') return { phase: next, turn: next + p0 };
  if (spec.kind === 'rock') return { phase: next, turn: rad(spec.swing) * Math.sin(next + p0) };
  if (spec.kind === 'slide') return { phase: next, shift: spec.swing * Math.sin(next + p0) };
  throw new Error(`unknown moving part kind "${spec.kind}"`);
}

/**
 * What is wrong with a pack's `moving` list, in words: one message each, naming the item's node.
 * `taken` names nodes already spoken for by wheelsets or rods. Returns [] when nothing is wrong.
 */
export function checkMoving(list, taken = []) {
  return takeMoving(list, taken).problems;
}

/**
 * A pack's `moving` list checked as a whole, once: the entries the engine keeps (`parts`) and
 * what is wrong with the list (`problems`, each naming the item's node). An entry is kept
 * unless something is wrong with it, its node is named by an earlier entry or by `taken`; the
 * first entry for a node wins. A list that is not a list has no parts at all.
 */
export function takeMoving(list, taken = []) {
  if (list === undefined) return { parts: [], problems: [] };    // no `moving` at all: nothing wrong
  if (!Array.isArray(list)) return { parts: [], problems: ['moving is not a list'] };
  const parts = [], problems = [], seen = new Set(), used = new Set(taken || []);
  list.forEach((item, i) => {
    const spec = item && typeof item === 'object' ? item : {};
    const named = typeof spec.node === 'string' && spec.node !== '' ? spec.node : `#${i}`;
    const say = msg => problems.push(`${named}: ${msg}`);
    let good = true;
    if (typeof spec.node !== 'string' || spec.node === '') { say('node must be a non-empty string'); good = false; }
    else {
      if (seen.has(spec.node)) { say(`node "${spec.node}" is listed twice`); good = false; }
      if (used.has(spec.node)) { say(`node "${spec.node}" is already taken`); good = false; }
      seen.add(spec.node);
    }
    if (!['spin', 'rock', 'slide'].includes(spec.kind)) { say(`kind "${spec.kind}" is not spin, rock or slide`); good = false; }
    if (!['x', 'y', 'z'].includes(spec.axis)) { say(`axis "${spec.axis}" is not x, y or z`); good = false; }
    if (![...STATES, 'throttle'].includes(spec.by)) { say(`by "${spec.by}" is not one of ${[...STATES, 'throttle'].join(', ')}`); good = false; }
    const off = field => spec[field] !== undefined && !Number.isFinite(spec[field]);
    if (off('perMin')) { say('perMin must be a finite number'); good = false; }
    if (off('travelM')) { say('travelM must be a finite number'); good = false; }
    if (off('swing')) { say('swing must be a finite number'); good = false; }
    if (off('phase')) { say('phase must be a finite number'); good = false; }
    if (spec.kind === 'spin' && !off('perMin') && !(Number.isFinite(spec.perMin) && spec.perMin !== 0))
      { say('a spin needs a finite perMin other than 0'); good = false; }
    if (spec.kind === 'rock' && !off('perMin') && !off('swing')
        && !(Number.isFinite(spec.perMin) && Number.isFinite(spec.swing)))
      { say('a rock needs finite perMin and swing'); good = false; }
    if (spec.kind === 'slide' && !off('perMin') && !off('swing') && !off('travelM')
        && !Number.isFinite(spec.travelM) && !(Number.isFinite(spec.perMin) && Number.isFinite(spec.swing)))
      { say('a slide needs a finite travelM, or finite perMin and swing'); good = false; }
    if (good) parts.push(spec);
  });
  return { parts, problems };
}

/**
 * A pack's `glows` list checked as a whole: the entries the engine keeps (`glows`) and what is
 * wrong with the list (`problems`, each naming the item's node or `#index`). An entry names a
 * direct child of the scene root, a machine state (or `throttle`) that drives it, an sRGB
 * `#rrggbb` colour, an optional `above` threshold in [0, 1) and an optional finite positive
 * `halo` radius in metres. Each entry is kept unless something is wrong with it; a repeated
 * node name is refused. A list that is not a list has no glows at all. Pure: the model check is
 * glowTarget in src/glows.js.
 */
export function takeGlows(list) {
  if (list === undefined) return { glows: [], problems: [] };
  if (!Array.isArray(list)) return { glows: [], problems: ['glows is not a list'] };
  const glows = [], problems = [], seen = new Set(), states = [...STATES, 'throttle'];
  list.forEach((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      problems.push(`#${i}: glow must be an object`);
      return;
    }
    const named = typeof item.node === 'string' && item.node !== '' ? item.node : `#${i}`;
    const say = msg => problems.push(`${named}: ${msg}`);
    let good = true;
    if (typeof item.node !== 'string' || item.node === '') { say('node must be a non-empty string'); good = false; }
    else {
      if (seen.has(item.node)) { say(`node "${item.node}" is listed twice`); good = false; }
      seen.add(item.node);
    }
    if (!states.includes(item.by)) { say(`by "${String(item.by)}" is not one of ${states.join(', ')}`); good = false; }
    if (typeof item.colour !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(item.colour)) {
      say(`colour "${String(item.colour)}" is not #rrggbb`); good = false;
    }
    if (item.above !== undefined && !(typeof item.above === 'number' && Number.isFinite(item.above) && item.above >= 0 && item.above < 1)) {
      say('above must be a finite number in [0, 1)'); good = false;
    }
    if (item.halo !== undefined && !(typeof item.halo === 'number' && Number.isFinite(item.halo) && item.halo > 0)) {
      say('halo must be a finite positive number'); good = false;
    }
    if (good) glows.push(item);
  });
  return { glows, problems };
}
