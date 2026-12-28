// The time of day: where the sun (or the moon) stands and what colour everything is lit, from
// the hour alone. Pure: no three.js, no DOM. src/sky.js draws it. All of it is invented and
// chosen by eye from stills: a long summer day (sun up 05:30 to 20:30), a slow dusk, and a
// night that is moonlit, never black, so the line can still be watched.

export const SUNRISE = 5.5, SUNSET = 20.5;
const NOON_DEG = 58, MIDNIGHT_DEG = 30;
const NIGHT_PACE = 3;            // the dark hours go by this many times faster
const DARK_FROM = 21.5, DARK_TO = 4.5;

/** The sun's height in degrees: over the horizon by day, under it by night. */
export function sunHeight(hour) {
  const h = ((hour % 24) + 24) % 24, day = SUNSET - SUNRISE;
  if (h >= SUNRISE && h <= SUNSET) return NOON_DEG * Math.sin(Math.PI * (h - SUNRISE) / day);
  const into = h > SUNSET ? h - SUNSET : h + 24 - SUNSET;
  return -MIDNIGHT_DEG * Math.sin(Math.PI * into / (24 - day));
}

// What the light is like at each height of the sun (degrees), fair weather. Colours are sRGB hex.
//          sun      sunPower hemiSky  hemiGround hemiPower sky   skyTint  horizon  zenith   fog      env   dark stars
const KEYS = [
  [-18, 0xff5a2a, 0,    0x4a5c96, 0x2a3348, 0.8,  0,    0x8a6a9a, 0x141c34, 0x050a18, 0x10182a, 0.08, 1,    1],
  [-8,  0xff5a2a, 0,    0x55608f, 0x3a3a44, 0.55, 0.04, 0x8a6a9a, 0x6a4a5a, 0x141c3c, 0x4a4458, 0.15, 0.85, 0.4],
  [-2,  0xff5a2a, 0.15, 0xb08a9a, 0x6a5648, 0.65, 0.3,  0xff9a7a, 0xff8a50, 0x3a4a80, 0xc08870, 0.3,  0.45, 0],
  [4,   0xff8a4a, 1.0,  0xe0b8a0, 0x80785a, 0.7,  0.6,  0xffc0a0, 0xffb080, 0x5a78b0, 0xd8b8a0, 0.45, 0.15, 0],
  [12,  0xffc890, 1.9,  0xdcd6e0, 0x7d8a5c, 0.85, 0.9,  0xffe8d8, 0xc3d3e0, 0x6a9ad8, 0xc3d3e0, 0.58, 0,    0],
  [30,  0xfff1d6, 2.6,  0xdcebff, 0x7d8a5c, 0.9,  1,    0xffffff, 0xc3d3e0, 0x6a9ad8, 0xc3d3e0, 0.6,  0,    0],
];
const NAMES = ['sun', 'sunPower', 'hemiSky', 'hemiGround', 'hemiPower', 'sky', 'skyTint', 'horizon', 'zenith', 'fog', 'env', 'dark', 'stars'];
const COLOURS = new Set(['sun', 'hemiSky', 'hemiGround', 'skyTint', 'horizon', 'zenith', 'fog']);
const MOON = 0x8fa8d8, MOON_POWER = 1.1;
// Where the afternoon sun stood before there was a clock (16:30 by this one), on the plan.
const BASE = Math.atan2(0.35, 0.55), BASE_HOUR = 16.5;

const mix = (a, b, t) => a + (b - a) * t;
function mixHex(a, b, t) {
  let out = 0;
  for (const shift of [16, 8, 0]) out |= Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t)) << shift;
  return out;
}

/**
 * Everything the drawing needs for one hour of the day (0 to 24, any number wraps).
 * `light` is the lamp that casts the shadows: the sun, or the moon once the sun is well down
 * (`lightDir` points at it, never lower than 9 degrees so shadows keep a sensible length).
 * `sunDir` is where the sun really is, for the glow in the sky. `dark` runs 0 by day to 1 at
 * night: lamps and fires are turned up by it.
 */
export function daylight(hour) {
  const deg = sunHeight(hour), out = { hour: ((hour % 24) + 24) % 24, sunDeg: deg };
  let i = 0;
  while (i < KEYS.length - 2 && deg > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (deg - a[0]) / (b[0] - a[0])));
  NAMES.forEach((name, k) => { out[name] = COLOURS.has(name) ? mixHex(a[k + 1], b[k + 1], t) : mix(a[k + 1], b[k + 1], t); });
  const turn = BASE - (out.hour - BASE_HOUR) * Math.PI / 12;       // the sun goes round once a day
  const dir = (az, up) => { const e = up * Math.PI / 180; return [Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az)]; };
  out.sunDir = dir(turn, deg);
  const moon = Math.min(1, Math.max(0, (-8 - deg) / 8));           // comes up as the last of the sun goes
  if (moon > 0 && out.sunPower === 0) {
    out.light = MOON; out.lightPower = MOON_POWER * moon; out.lightDir = dir(turn + Math.PI * 0.8, 42);
  } else {
    out.light = out.sun; out.lightPower = out.sunPower; out.lightDir = dir(turn, Math.max(deg, 9));
  }
  return out;
}

/** The haze in the open: it begins at `near` and hides all from `far` on, m. */
export const HAZE = { near: 300, far: 1700 };
/**
 * A mine's own light and haze: how far a lamp reaches in a dark one (`near`, `far`) and in one that is
 * lit (`litNear`, `litFar`), m; and the low warm light of a lit one. Chosen by eye from stills.
 */
export const UNDER = { near: 6, far: 70, litNear: 12, litFar: 180, hemi: 1.2, hemiSky: 0xffc890, hemiGround: 0x8a6a48 };

/**
 * The light where the camera is, if that is so deep in a mine: `depth` from 0 (in the open: `look`
 * itself, the same object) to 1 (nothing of the day's is left). `look` is what daylight() gives;
 * `lit` says the mine's lamps burn. The haze's two distances, `fogNear` and `fogFar`, come with it.
 */
export function underground(look, depth, lit = false) {
  if (!(depth > 0)) return look;
  const t = Math.min(1, depth), to = (a, b) => a * (1 - t) + b * t;        // (exactly `b` at the end, which mix() need not be)
  const out = { ...look };
  for (const k of ['sunPower', 'lightPower', 'env', 'sky', 'stars']) out[k] = to(look[k], 0);
  for (const k of ['fog', 'skyTint', 'horizon', 'zenith']) out[k] = mixHex(look[k], 0, t);
  out.hemiPower = to(look.hemiPower, lit ? UNDER.hemi : 0);
  if (lit) for (const k of ['hemiSky', 'hemiGround']) out[k] = mixHex(look[k], UNDER[k], t);
  out.dark = to(look.dark, 1);
  out.fogNear = to(HAZE.near, lit ? UNDER.litNear : UNDER.near);
  out.fogFar = to(HAZE.far, lit ? UNDER.litFar : UNDER.far);
  return out;
}

/** The hour after `dt` seconds of play, when a whole day takes `dayMin` minutes of daylight pace (0: the clock stands). */
export function advance(hour, dt, dayMin) {
  if (!(dayMin > 0) || !(dt > 0)) return hour;
  const h = ((hour % 24) + 24) % 24, night = h >= DARK_FROM || h < DARK_TO;
  return (h + dt / (dayMin * 60) * 24 * (night ? NIGHT_PACE : 1)) % 24;
}

/** "18:45" */
export function clock(hour) {
  const m = Math.round((((hour % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
