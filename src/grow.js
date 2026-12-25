// A bigger world grown from a seed. A layout that names two places where more line may be laid
// (`grow`, see layout.js) is cut there and country is let in: long straights, and loops that
// wander out and back through square corners, so every piece still sits on the 16-stud grid and
// the line closes by counting. A long straight may get a goods depot on the outer line. Then
// the new country is given hills (cuttings and tunnels), rivers (the engine bridges them),
// woods, lakes, wayside halts with a hamlet each and, if a kit is given, a patch of another
// kind of country with its own scenery. The same seed always grows the same world.
// Pure: no three.js, no DOM.
import { advance } from './pieces.js';
import { compile, locate, pose, STUD_M } from './layout.js';

const PIECE = 16;                 // studs: one S16
const TURN = { L: { r: 160, turn: 1 }, R: { r: 144, turn: -1 } };   // the main line's corners; the outer line, 16 studs to the left, has the other radius
const PLAIN_ENDS = 30;            // pieces of plain straight where the new line leaves the old and comes back
const CLEAR_OLD = 80;             // m: new line keeps this far from the old layout's track
const CLEAR_SELF = 60;            // m: and this far from itself, where it comes back alongside
const MARGIN = 650;               // m of land beyond the outermost track

/** A repeatable stream of numbers in [0, 1) from a seed (a number or any text). */
export function stream(seed) {
  let a = 2166136261;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A stretch of new line is a list of steps: { s: n } n pieces of straight, or 'L' / 'R', a square
// corner. However it wanders it ends `n` pieces further on, on the line it began on.
function stretch(n, depth, r, o) {
  const steps = [];
  let left = n;
  const plain = k => { if (k > 0) { steps.push({ s: k }); left -= k; } };
  while (left > 0) {
    const gap = 5 + Math.floor(r() * 18), room = left - gap - 6;
    // A loop out and back: corner, leg, corner, top, corner, leg, corner. Its four corners take
    // 38 pieces of the way between them (160 + 144 + 144 + 160 studs), the top the rest.
    if (depth > 0 && room >= 46 && r() < o.loops) {
      const top = 8 + Math.floor(r() * Math.min(o.top, room - 45)), leg = 8 + Math.floor(r() * o.leg);
      const [a, b] = r() < o.outward ? ['L', 'R'] : ['R', 'L'];
      plain(gap);
      steps.push(a, ...stretch(leg, depth - 1, r, o), b, ...stretch(top, depth - 1, r, o), b, ...stretch(leg, depth - 1, r, o), a);
      left -= 38 + top;
    } else plain(Math.min(left, gap + 20));
  }
  // Straights that follow one another are one straight.
  return steps.reduce((out, st) => {
    if (st.s && out.at(-1)?.s) out.at(-1).s += st.s; else out.push(st.s ? { ...st } : st);
    return out;
  }, []);
}

/** The steps as layout tokens for the main line and the outer line, naming the middle of each long straight. */
function tokens(steps, tag, spots) {
  const main = [], outer = [];
  for (const st of steps) {
    if (st === 'L') { main.push('R160L*8'); outer.push('R144L*8'); continue; }
    if (st === 'R') { main.push('R144R*8'); outer.push('R160R*8'); continue; }
    if (st.depot) {
      // A goods depot on the outer line, as Millbrook is: a crossover out to it and one back, branch to branch.
      const g = `${tag}g${spots.length + 1}`, a = Math.floor((st.s - 62) / 2), b = st.s - 62 - a;
      spots.push({ label: g, pieces: st.s, used: 'depot' });
      main.push(`S16*${a} SW144L:${g}In S16*56 SW144R@straight:${g}Out S16*${b}`);
      outer.push(`S16*${a + 3} SW144L@straight:${g}Join S16*24 S16:${g} S16*25 SW144R:${g}Leave S16*${b + 3}`);
      continue;
    }
    outer.push(`S16*${st.s}`);
    if (st.s < 40) { main.push(`S16*${st.s}`); continue; }
    const label = `${tag}${spots.length + 1}`, before = Math.floor(st.s / 2);
    spots.push({ label, pieces: st.s });
    main.push(...[before && `S16*${before}`, `S16:${label}`, st.s - before - 1 && `S16*${st.s - before - 1}`].filter(Boolean));
  }
  return { main: main.join(' '), outer: outer.join(' ') };
}

/** Where the main line goes: a point for every piece, in metres, from the pose it starts at. */
function walk(steps, from) {
  let p = { x: from.x / STUD_M, y: from.y / STUD_M, th: from.th };
  const pts = [];
  const mark = () => pts.push({ x: p.x * STUD_M, y: p.y * STUD_M, i: pts.length });
  for (const st of steps) {
    if (st.s) for (let i = 0; i < st.s; i++) { p = advance(p, { len: PIECE }); mark(); }
    else for (let i = 0; i < 8; i++) { p = advance(p, { ...TURN[st], deg: 11.25 }); mark(); }
  }
  return pts;
}

/** Points in buckets, for asking what is near. */
function buckets(cell = 100) {
  const map = new Map(), key = (i, j) => i * 100003 + j;
  return {
    add(pt) { const k = key(Math.floor(pt.x / cell), Math.floor(pt.y / cell)); if (!map.has(k)) map.set(k, []); map.get(k).push(pt); },
    /** The nearest point within `reach` that `ok` accepts: its distance, or Infinity. */
    near(x, y, reach, ok) {
      let best = Infinity;
      const n = Math.ceil(reach / cell), ci = Math.floor(x / cell), cj = Math.floor(y / cell);
      for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
        for (const pt of map.get(key(i, j)) || []) {
          const d = Math.hypot(pt.x - x, pt.y - y);
          if (d < best && d <= reach && (!ok || ok(pt))) best = d;
        }
      }
      return best;
    },
  };
}

const insertAfter = (pieces, label, extra) => {
  const toks = pieces.trim().split(/\s+/), i = toks.findIndex(t => t.endsWith(`:${label}`));
  if (i < 0) return null;
  toks.splice(i + 1, 0, extra);
  return toks.join(' ');
};

// Invented names for wayside halts: a beginning and an ending, never one the line already has.
const FIRST = ['Alder', 'Bram', 'Cold', 'Dun', 'Elm', 'Fen', 'Gorse', 'Hare', 'Ivy', 'Kestrel', 'Lark', 'Marsh', 'Nether', 'Oat', 'Pen', 'Quarry', 'Rush', 'Stone', 'Tarn', 'Up', 'Wether', 'Yarrow'];
const LAST = ['bourne', 'combe', 'dale', 'field', 'ford', 'ham', 'hurst', 'leigh', 'mere', 'stead', 'thwaite', 'wick', 'worth', 'well'];

/**
 * Grow a scene (or just `{ layout }`): returns a new one with a longer line, more terrain and
 * more stops, plus  sizeM: [east-west, north-south] of the land it needs  and  grown: what was
 * added. `pieces` is how many 16-stud pieces further apart the two cut ends are moved (each of
 * the two new stretches is that long before it wanders). Returns the scene untouched, with a
 * warning, if its layout has no `grow`.
 */
export function grow(scene, { seed = 1, pieces = 420, kits = [] } = {}) {
  const layout = scene.layout, places = layout.grow;
  if (!places) { console.warn('grow: this layout names no places to grow from'); return scene; }
  pieces = Math.max(2 * PLAIN_ENDS + 60, Math.round(pieces));
  const home = compile(layout);
  const [[aMain, aOuter], [cMain, cOuter]] = places;
  const A0 = home.labels[aMain].ports.b, C0 = home.labels[cMain].ports.b;
  if (Math.cos(A0.th - C0.th) > -0.9999) throw new Error('grow: the two places must face opposite ways');
  const u = { x: Math.cos(A0.th), y: Math.sin(A0.th) }, L = pieces * PIECE * STUD_M;
  // Everything beyond the cut moves away by L; what is behind it stays.
  const moved = (x, y) => ((x - A0.x) * u.x + (y - A0.y) * u.y > -1e-6 ? { x: x + u.x * L, y: y + u.y * L } : { x, y });

  // What the new line must keep clear of: the old track, and the scene's water, woods, towns, hills and stops.
  const old = buckets();
  for (const seg of home.segments) old.add(moved(seg.x, seg.y));
  const rings = [];
  const ring = (def, radius) => {
    try {
      const f = follow(home, def.near || def.at, def.alongM || 0);
      const off = def.offsetM || 0;                       // positive is to the right of the way the line runs
      rings.push({ ...moved(f.x + Math.sin(f.th) * off, f.y - Math.cos(f.th) * off), r: radius });
    } catch { /* a place the layout does not have: the engine warns about it later */ }
  };
  const t0 = scene.terrain || {};
  for (const d of t0.lakes || []) ring(d, d.radiusM * 1.25 + 40);
  for (const d of t0.forests || []) ring(d, d.radiusM * 1.2 + 50);
  for (const d of t0.towns || []) ring(d, d.radiusM + 60);
  for (const d of t0.hills || []) ring(d, d.radiusM + 40);
  for (const d of layout.stops || []) ring(d, (d.clearM || 70) + 40);

  const startA = A0, startC = { x: C0.x + u.x * L, y: C0.y + u.y * L, th: C0.th };
  const inner = pieces - 2 * PLAIN_ENDS;
  let made = null;
  for (let attempt = 0; attempt < 80 && !made; attempt++) {
    const r = stream(`${seed}/line/${attempt}`);
    // Fewer and shallower loops the more attempts have failed; in the end plain straights, which always fit.
    const ease = 1 - attempt / 80, o = { loops: 0.92 * ease, outward: 0.6, top: 46, leg: Math.round(20 + 100 * ease) };
    const stepsOf = () => [{ s: PLAIN_ENDS }, ...stretch(inner, 2, r, o), { s: PLAIN_ENDS }].reduce((out, st) => {
      if (st.s && out.at(-1)?.s) out.at(-1).s += st.s; else out.push(st.s ? { ...st } : st);
      return out;
    }, []);
    const sides = [{ steps: stepsOf(), from: startA }, { steps: stepsOf(), from: startC }];
    const mine = buckets();
    let ok = true;
    sides.forEach((side, n) => { side.pts = walk(side.steps, side.from); for (const pt of side.pts) { pt.side = n; mine.add(pt); } });
    for (const side of sides) for (const pt of side.pts) {
      const ends = pt.i < PLAIN_ENDS - 6 || pt.i >= side.pts.length - PLAIN_ENDS + 6;
      if (!ends && old.near(pt.x, pt.y, CLEAR_OLD) < Infinity) ok = false;
      else if (rings.some(c => Math.hypot(c.x - pt.x, c.y - pt.y) < c.r)) ok = false;
      else if (mine.near(pt.x, pt.y, CLEAR_SELF, q => q.side !== pt.side || Math.abs(q.i - pt.i) > 40) < Infinity) ok = false;
      if (!ok) break;
    }
    if (!ok) continue;
    // Goods depots on the outer line: on long straights with nothing else near.
    const dr = stream(`${seed}/depots/${attempt}`);
    let depots = 0;
    for (const side of dr() < 0.5 ? sides : [...sides].reverse()) {
      let i = 0;
      for (const st of side.steps) {
        const first = i;
        i += st.s || 8;
        if (!st.s || st.s < 84 || depots >= Math.max(1, Math.round(pieces / 500)) || dr() < 0.35) continue;
        if (first < PLAIN_ENDS || i > side.pts.length - PLAIN_ENDS) continue;
        const at = side.pts[first + Math.floor(st.s / 2)];
        if (old.near(at.x, at.y, 230) < Infinity || rings.some(c => Math.hypot(c.x - at.x, c.y - at.y) < c.r + 170)) continue;
        if (mine.near(at.x, at.y, 150, q => q.side !== at.side || Math.abs(q.i - at.i) > 60) < Infinity) continue;
        st.depot = true; depots++;
      }
    }
    made = sides;
  }
  if (!made) throw new Error('grow: no room for more line');

  // Lay it: the new pieces go in after the four named places, main and outer line alike.
  const spots = [];
  const [ta, tc] = [tokens(made[0].steps, 'wayA', spots), tokens(made[1].steps, 'wayC', spots)];
  const runs = layout.runs.map(run => {
    let p = run.pieces;
    for (const [label, extra] of [[aMain, ta.main], [aOuter, ta.outer], [cMain, tc.main], [cOuter, tc.outer]]) p = insertAfter(p, label, extra) ?? p;
    return { ...run, pieces: p };
  });
  const bigger = { ...layout, runs, stops: [...(layout.stops || [])], rejoin: [...(layout.rejoin || []), ...spots.filter(sp => sp.used === 'depot').map(sp => `${sp.label}Leave`)] };
  delete bigger.grow;
  let net = compile(bigger);
  if (net.open.length || net.misses.length) throw new Error('grow: the longer line does not close');

  // --- the new country ----------------------------------------------------------
  const r = stream(`${seed}/land`);
  const pick = list => list[Math.floor(r() * list.length)];
  const pose0 = label => { const p = net.labels[label].ports.a; return { x: p.x, y: p.y, th: p.th + Math.PI }; };   // facing the way the line runs
  for (const sp of spots) Object.assign(sp, pose0(sp.label));
  const order = spots.map(sp => [r(), sp]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const newM = made.reduce((n, side) => n + side.pts.length, 0) * PIECE * STUD_M;

  const re = { x: net.labels[aMain].ports.b.x - A0.x, y: net.labels[aMain].ports.b.y - A0.y };      // the whole layout is centred anew
  const shift = c => ({ ...c, x: c.x + re.x, y: c.y + re.y });
  const oldTrack = buckets();
  for (const seg of home.segments) oldTrack.add(shift(moved(seg.x, seg.y)));

  // Another kind of country, if a kit for one was given (generators/INSTRUCTIONS.md, kind "kit"):
  // a broad patch of dry land astride the new line, well away from the old country.
  const countries = [], kitProps = [], kitScatter = [];
  const dryKit = scene.props && kits.find(k => k?.country === 'dry');
  if (dryKit) {
    const dr = stream(`${seed}/dry`), was = rings.map(shift);
    for (let tries = 0; tries < 80 && !countries.length; tries++) {
      const side = made[Math.floor(dr() * 2)], by = shift(side.pts[Math.floor(dr() * side.pts.length)]), radiusM = Math.round(640 - tries * 3 - dr() * 140);
      if (oldTrack.near(by.x, by.y, radiusM + 150) < Infinity || was.some(c => Math.hypot(c.x - by.x, c.y - by.y) < c.r + radiusM + 60)) continue;
      countries.push({ kind: 'dry', at: [Math.round(by.x), Math.round(by.y)], radiusM, ground: dryKit.ground });
      kitProps.push(...dryKit.props);
      const km2 = Math.PI * radiusM * radiusM / 1e6;
      for (const { perKm2, ...rule } of dryKit.scatter || []) kitScatter.push({ ...rule, on: 'dry', count: Math.round(perKm2 * km2) });
    }
  }
  const inDry = sp => countries.some(c => Math.hypot(c.at[0] - sp.x, c.at[1] - sp.y) < c.radiusM * 0.85);

  // Wayside halts, well apart, each on the middle of a long straight.
  const names = new Set((layout.stops || []).map(s => s.name));
  const halts = [], place = [];
  const station = (layout.stops || []).find(s => s.type === 'station' && s.id)?.id;
  for (const sp of order) {
    if (sp.used || !station || halts.length >= Math.max(1, Math.round(newM / 2600)) || sp.pieces < 46) continue;
    if (halts.some(h => Math.hypot(h.x - sp.x, h.y - sp.y) < 700)) continue;
    let name;
    do name = pick(FIRST) + pick(LAST); while (names.has(name));
    names.add(name);
    sp.used = 'halt'; sp.name = name;
    halts.push(sp);
    bigger.stops.push({ id: station, name, type: 'station', serves: ['passenger'], at: sp.label });
    const row = 3 + Math.floor(r() * 4);
    if (inDry(sp)) {
      // In dry country the kit's hamlet: a row of houses facing the line, a landmark at one end, big things behind, small ones between.
      const h = dryKit.hamlet;
      sp.dry = true;
      for (let i = 0; i < row; i++) place.push({ prop: pick(h.houses), near: sp.label, alongM: Math.round((i - row / 2) * 16 + 34 + r() * 3), offsetM: Math.round(36 + r() * 5), turnDeg: Math.round(90 + (r() - 0.5) * 14) });
      if (r() < 0.5) place.push({ prop: pick(h.landmark), near: sp.label, alongM: Math.round(-row * 8 + 12 - r() * 8), offsetM: 40, turnDeg: 90 });
      const big = [...h.yard].sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * 2));
      big.forEach((prop, i) => place.push({ prop, near: sp.label, alongM: Math.round(-6 + i * 30 + r() * 8), offsetM: Math.round(60 + r() * 10), turnDeg: Math.round(r() * 360) }));
      for (let i = 0; i < 2 + Math.floor(r() * 3); i++) place.push({ prop: pick(h.small), near: sp.label, alongM: Math.round((r() - 0.3) * 60), offsetM: Math.round(49 + r() * 8), turnDeg: Math.round(r() * 360) });
      continue;
    }
    // A hamlet on the station side: a row of cottages along a lane, perhaps a church, and a farm beyond.
    for (let i = 0; i < row; i++) {
      place.push({ prop: pick(['cottage_rose', 'cottage_flint', 'cottage_sage', 'cottage_russet']), near: sp.label,
        alongM: Math.round((i - row / 2) * 15 + 34 + r() * 3), offsetM: Math.round(36 + r() * 5), turnDeg: Math.round(90 + (r() - 0.5) * 22) });
    }
    for (let i = 0; i < row + 1; i++) place.push({ prop: pick(['wall', 'wall_old']), near: sp.label, alongM: Math.round((i - row / 2) * 8 + 30), offsetM: 25, turnDeg: 0 });
    if (r() < 0.5) place.push({ prop: 'church', near: sp.label, alongM: Math.round(-38 - r() * 10), offsetM: 40, turnDeg: 94 });
    place.push({ prop: 'farmhouse', near: sp.label, alongM: Math.round(-8 + r() * 10), offsetM: 62, turnDeg: Math.round(80 + r() * 20) },
               { prop: 'barn', near: sp.label, alongM: Math.round(14 + r() * 6), offsetM: 66, turnDeg: Math.round(r() * 30) },
               { prop: pick(['haystack', 'hayrick']), near: sp.label, alongM: Math.round(30 + r() * 4), offsetM: 68, turnDeg: 0 });
  }
  // A goods depot where the line was laid with a loop for one.
  const depot = (layout.stops || []).find(s => s.type === 'depot' && s.serves?.includes('freight') && s.id)?.id;
  const depots = spots.filter(sp => sp.used === 'depot');
  for (const sp of depots) {
    if (!depot) continue;
    let name;
    do name = `${pick(FIRST)}${pick(LAST)} ${pick(['Goods', 'Sidings', 'Wharf'])}`; while (names.has(name));
    names.add(name);
    sp.name = name;
    bigger.stops.push({ id: depot, name, type: 'depot', serves: ['freight'], at: sp.label });
  }
  if (halts.length || depots.length) net = compile(bigger);                    // the stops are in it now

  // Track, old and new, for keeping clear of.
  const rails = buckets();
  for (const seg of net.segments) rails.add({ x: seg.x, y: seg.y });
  const taken = rings.map(shift);
  const noWoods = countries.map(c => ({ x: c.at[0], y: c.at[1], r: c.radiusM }));     // nor ponds: dry is dry (a river may run through)
  for (const h of [...halts, ...depots]) taken.push({ x: h.x, y: h.y, r: 150 });
  const free = (x, y, radius) => taken.every(c => Math.hypot(c.x - x, c.y - y) > c.r + radius);

  // Hills over the line: a tunnel where one stands high enough, otherwise a cutting.
  const hills = [];
  for (const sp of order) {
    if (sp.used || sp.pieces < 50 || hills.length >= Math.max(1, Math.round(newM / 1800))) continue;
    const radiusM = Math.round(100 + r() * 70), heightM = Math.round(r() < 0.6 ? 17 + r() * 13 : 6 + r() * 6), offsetM = Math.round((r() - 0.5) * 60);
    const x = sp.x + Math.sin(sp.th) * offsetM, y = sp.y - Math.cos(sp.th) * offsetM;
    if (!free(x, y, radiusM) || oldTrack.near(x, y, radiusM + 30) < Infinity) continue;
    sp.used = 'hill';
    hills.push({ near: sp.label, alongM: 0, offsetM, radiusM, heightM });
    taken.push({ x, y, r: radiusM });
  }

  // Woods and water in the new country, wherever there is room clear of the line.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const seg of net.segments) { x0 = Math.min(x0, seg.x); x1 = Math.max(x1, seg.x); y0 = Math.min(y0, seg.y); y1 = Math.max(y1, seg.y); }
  const sizeM = [Math.ceil((x1 - x0 + 2 * MARGIN) / 20) * 20, Math.ceil((y1 - y0 + 2 * MARGIN) / 20) * 20];
  const gain = sizeM[0] * sizeM[1] / (2600 * 2600);
  const forests = [], lakes = [];

  // Rivers: each crosses the middle of a long plain straight square on (the engine bridges it
  // there) and wanders off both ways, keeping clear of all other track, of the stops, hills,
  // woods and towns and of other rivers, to the edge of the land, or to a lake where it is hemmed in.
  const wet = buckets(), rivers = [];
  const STEP = 30;
  const arm = (sp, way, other) => {
    let h = sp.th + way * Math.PI / 2, x = sp.x, y = sp.y, bend = 0;
    const pts = [];
    const clear = (px, py) => rails.near(px, py, 75) === Infinity && free(px, py, 35) && wet.near(px, py, 90) === Infinity && other.every(q => Math.hypot(q[0] - px, q[1] - py) > 90);
    for (let i = 0; i < 3; i++) { x += Math.cos(h) * STEP; y += Math.sin(h) * STEP; pts.push([x, y]); }
    if (!clear(x, y)) return null;
    for (let n = 0; n < 260; n++) {
      if (Math.abs(x) > sizeM[0] / 2 + 60 || Math.abs(y) > sizeM[1] / 2 + 60) return { pts };
      bend = bend * 0.75 + (r() - 0.5) * 0.3;
      let go = null;
      for (const k of [0, 1, -1, 2, -2, 3, -3]) {
        const t = h + bend + k * 0.22;
        if ([1, 2, 3.5].every(m => clear(x + Math.cos(t) * STEP * m, y + Math.sin(t) * STEP * m))) { go = t; break; }
      }
      if (go == null) {
        const radiusM = Math.round(45 + r() * 30), lx = x + Math.cos(h) * radiusM * 0.5, ly = y + Math.sin(h) * radiusM * 0.5;
        if (pts.length < 6 || rails.near(lx, ly, radiusM * 1.3 + 35) < Infinity || !free(lx, ly, radiusM + 40) || wet.near(lx, ly, radiusM + 60) < Infinity) return null;
        return { pts: [...pts, [lx, ly]], lake: { at: [Math.round(lx), Math.round(ly)], radiusM } };
      }
      h = go; x += Math.cos(h) * STEP; y += Math.sin(h) * STEP;
      pts.push([x, y]);
    }
    return null;
  };
  // Where one might cross: the middle of any plain straight of 20 pieces or more, away from halts, depots and hills.
  const fords = [];
  for (const side of made) {
    let i = 0;
    for (const st of side.steps) {
      const first = i;
      i += st.s || 8;
      if (!st.s || st.s < 20 || st.depot) continue;
      const k = first + Math.floor(st.s / 2), a = shift(side.pts[k - 1]), b = shift(side.pts[k]);
      fords.push([r(), { x: b.x, y: b.y, th: Math.atan2(b.y - a.y, b.x - a.x), label: `${Math.round(b.x)},${Math.round(b.y)}` }]);
    }
  }
  for (const sp of fords.sort((a, b) => a[0] - b[0]).map(x => x[1])) {
    if (rivers.length >= Math.min(3, Math.max(1, Math.round(newM / 3000)))) break;
    if (!free(sp.x, sp.y, 70)) continue;
    let one, two;
    for (let tries = 0; tries < 4 && !two; tries++) { one = arm(sp, 1, []); two = one && arm(sp, -1, one.pts.slice(4)); }
    if (!two) continue;
    taken.push({ x: sp.x, y: sp.y, r: 60 });
    const points = [...one.pts.reverse(), [sp.x, sp.y], ...two.pts];
    for (const [x, y] of points) wet.add({ x, y });
    for (const end of [one, two]) if (end.lake) { lakes.push(end.lake); taken.push({ x: end.lake.at[0], y: end.lake.at[1], r: end.lake.radiusM * 1.2 }); }
    rivers.push({ points: points.map(([x, y]) => [Math.round(x), Math.round(y)]), widthM: Math.round(20 + r() * 12), crosses: sp.label });
  }
  const scatterIn = (list, want, radius, keep) => {
    for (let tries = 0; list.length < want && tries < want * 300; tries++) {
      // Beside the new line, as near as its size lets it stand: the old country has its own.
      const by = pick(pick(made).pts), radiusM = Math.round(radius()), far = keep(radiusM) + 5 + r() * 160, th = r() * Math.PI * 2;
      const x = by.x + re.x + Math.cos(th) * far, y = by.y + re.y + Math.sin(th) * far;
      if (Math.abs(x) > sizeM[0] / 2 - radiusM - 60 || Math.abs(y) > sizeM[1] / 2 - radiusM - 60) continue;
      if (rails.near(x, y, keep(radiusM)) < Infinity || !free(x, y, radiusM + 40) || noWoods.some(c => Math.hypot(c.x - x, c.y - y) < c.r + radiusM + 40) || wet.near(x, y, radiusM * 1.25 + 40) < Infinity) continue;
      list.push({ at: [Math.round(x), Math.round(y)], radiusM });
      taken.push({ x, y, r: radiusM * 1.2 });
    }
  };
  scatterIn(forests, Math.min(14, Math.round((gain - 1) * 6)), () => 60 + r() * 120, rad => rad * 1.2 + 45);
  scatterIn(lakes, lakes.length + Math.min(7, Math.round((gain - 1) * 3)), () => 35 + r() * 75, rad => rad * 1.3 + 35);

  // More land wants more of everything that is scattered over it.
  const area = list => (list || []).reduce((n, a) => n + a.radiusM ** 2, 0);
  const more = { forest: (area(t0.forests) + area(forests)) / (area(t0.forests) || Infinity), lake: (area(t0.lakes) + area(lakes)) / (area(t0.lakes) || Infinity) };
  const scatter = (scene.scatter || []).map(rule => {
    const k = rule.on === 'forest' ? more.forest : rule.on === 'shore' || rule.on === 'water' ? more.lake : gain;
    return { ...rule, count: Math.round(rule.count * (Number.isFinite(k) ? k : 1)) };
  });

  return {
    ...scene, layout: bigger, scatter: [...scatter, ...kitScatter], sizeM,
    ...(scene.props ? { props: [...scene.props, ...kitProps] } : {}),
    place: [...(scene.place || []), ...(scene.props ? place.filter(p => [...scene.props, ...kitProps].some(x => x.node === p.prop)) : [])],
    terrain: { ...t0, hills: [...(t0.hills || []), ...hills], forests: [...(t0.forests || []), ...forests], lakes: [...(t0.lakes || []), ...lakes], rivers: [...(t0.rivers || []), ...rivers], countries: [...(t0.countries || []), ...countries] },
    grown: { seed: String(seed), pieces, lineM: Math.round(net.length), newM: Math.round(newM), halts: halts.map(h => `${h.name} (${h.label})`), tunnels: hills.map(h => `${h.near} ${h.heightM} m`), hills: hills.length, forests: forests.length, lakes: lakes.length, rivers: rivers.map(v => v.crosses), countries: countries.map(c => `${c.kind} ${c.at} r ${c.radiusM}`), dryHalts: halts.filter(h => h.dry).map(h => h.name), depots: depots.filter(d => d.name).map(d => `${d.name} (${d.label})`) },
  };
}

/** Where the engine puts something set out from a labelled place: { x, y, th }, th the way the line runs there. */
function follow(net, label, m) {
  const loc = locate(net, label, m), p = pose(loc.seg, loc.d);
  return { x: p.x, y: p.y, th: loc.dir > 0 ? p.th : p.th + Math.PI };
}
