// Scenery of the third world's own, added to the first world's library (scene-ashby-vale.mjs
// calls `build` before it saves): two country inns for the walking trails and a fingerpost, gates and
// stiles for where a footpath goes through a hedge, wall or fence, and small ruins to come upon beside one.
// The front of a building is +Z, its ridge runs across X. Every design is invented.
import { node, box, prism, rod, face, sides, beam, ball } from './pack.mjs';

const slate = 0x4a5258, thatch = 0xb49a5c, stone = 0xa89a80, lime = 0xe6dfcc, oak = 0x6b4a2e, dark = 0x3a2c1e,
  glass = 0x35454b, brick = 0x8f4a36, iron = 0x2c3033, green = 0x2f5a3c, cream = 0xd9cba4, gold = 0xc79a3a;
const roof = (w, d, y, rise, x, z, c) => prism([[y, z - d / 2], [y, z + d / 2], [y + rise, z]], x - w / 2, x + w / 2, c, 0, 'x');
// A window in a wall that faces +Z or -Z at z: stone surround, glass (the Glass finish: lit at dark), a bar.
function window(x, y, z, w = 1.1, h = 1.4) {
  const s = Math.sign(z) || 1, quad = (dz, ww, hh, c, m) => { const a = s * ww / 2; face([[x - a, y - hh / 2, z + s * dz], [x + a, y - hh / 2, z + s * dz], [x + a, y + hh / 2, z + s * dz], [x - a, y + hh / 2, z + s * dz]], c, m); };
  quad(0.02, w + 0.24, h + 0.24, cream, 0); quad(0.04, w, h, glass, 2); quad(0.06, 0.07, h, cream, 0); quad(0.06, w, 0.07, cream, 0);
  box(x, y - h / 2 - 0.14, z + s * 0.08, w + 0.4, 0.12, 0.22, stone);
}
function chimney(x, y, z, h = 2.2) {
  box(x, y + h / 2, z, 0.95, h, 0.8, brick); box(x, y + h + 0.08, z, 1.12, 0.16, 0.96, stone);
  for (const s of sides) box(x + s * 0.24, y + h + 0.42, z, 0.26, 0.55, 0.26, 0xa55e41);
}
function table(x, z) {
  box(x, 0.74, z, 1.8, 0.07, 0.8, oak);
  for (const s of sides) { box(x + s * 0.7, 0.36, z, 0.08, 0.72, 0.7, dark); box(x, 0.45, z + s * 0.75, 1.8, 0.06, 0.3, oak); for (const t of sides) box(x + t * 0.7, 0.22, z + s * 0.75, 0.07, 0.44, 0.26, dark); }
}
function inn(name, wall, top, sign) {
  node(name);
  // The house: two storeys, 13 m by 7.5 m, and a lower wing at one end with the taproom.
  box(0, 3, 0, 13, 6.2, 7.5, wall); box(0, 0.2, 0, 13.2, 0.6, 7.7, stone);
  roof(13.5, 8.3, 6.05, 3.4, 0, 0, top);
  box(-9.2, 1.9, -0.4, 5.4, 4, 6.2, wall); box(-9.2, 0.2, -0.4, 5.6, 0.6, 6.4, stone);
  roof(5.8, 7, 3.85, 2.6, -9.2, -0.4, top);
  chimney(5.4, 7.2, 0); chimney(-5.4, 7.2, 0.3); chimney(-11, 4.6, -0.4, 1.8);
  for (const x of [-4.4, -1.5, 1.5, 4.4]) { window(x, 4.6, 3.75); window(x, 4.6, -3.75); }
  for (const x of [-4.4, 4.4]) { window(x, 1.9, 3.75, 1.5, 1.5); window(x, 1.9, -3.75); }
  window(1.9, 1.9, 3.75, 1.3, 1.5); window(-9.2, 2, 2.7, 2.2, 1.3); window(-9.2, 2, -3.5);
  // The door under a little pitched porch on two posts.
  box(-1.3, 1.25, 3.78, 1.15, 2.1, 0.1, green); box(-1.3, 2.42, 3.8, 1.4, 0.18, 0.14, cream);
  for (const s of sides) box(-1.3 + s * 0.95, 1.3, 5, 0.14, 2.2, 0.14, oak);
  roof(2.5, 1.7, 2.4, 0.8, -1.3, 4.6, top);
  box(-1.3, 0.08, 4.7, 2.4, 0.3, 1.8, stone);
  // The sign: a board hung from an iron bracket on a tall post by the road.
  box(6.2, 2.4, 7.4, 0.2, 4.9, 0.2, oak); box(5.45, 4.6, 7.4, 1.7, 0.08, 0.08, iron);
  rod([6.1, 3.9, 7.4], [5.0, 4.58, 7.4], 0.03, iron, 1, 5);
  box(5.3, 3.85, 7.4, 1.25, 1.3, 0.09, sign); box(5.3, 3.85, 7.4, 1.4, 1.45, 0.05, gold, 3);
  for (const s of sides) box(5.3, 3.85, 7.4 + s * 0.055, 0.7, 0.7, 0.012, cream);
  // Benches and tables on a flagged yard in front, a low wall round it, barrels by the taproom door.
  box(1.5, 0.03, 6.4, 11, 0.16, 4.6, 0x8d877a);
  table(3.4, 6.2); table(-0.2, 7.1); table(-3.4, 6.1);
  for (const [x, z, w, d] of [[1.5, 8.9, 11.4, 0.4], [-4.1, 6.6, 0.4, 5], [7.1, 6.6, 0.4, 5]]) if (x !== 1.5) box(x, 0.45, z, w, 0.9, d, stone); else for (const s of sides) box(1.5 + s * 3.6, 0.45, z, 4.2, 0.9, d, stone);
  for (const [x, z] of [[-7.4, 3.3], [-8.3, 3.5], [-7.85, 3.38]]) rod([x, x === -7.85 ? 0.95 : 0, z], [x, x === -7.85 ? 1.85 : 0.95, z], 0.36, oak, 0, 8, 0.9);
  box(-10.6, 1.05, 2.72, 0.95, 2, 0.08, dark);
  // A stable door and a lean-to at the back.
  box(3.6, 1.4, -5.1, 5, 2.8, 2.8, wall === lime ? stone : lime);
  prism([[2.8, -6.5], [2.8, -3.75], [3.7, -3.75]], 1, 6.2, top, 0, 'x');
  box(3.6, 1.2, -6.53, 1.3, 2.1, 0.08, dark);
}
// Gates, stiles and ruins. Weathered colours; nothing here is Glass, so nothing lights at dark.
const rust = 0x834d39, rustDark = 0x6a4234, ivy = 0x2f4f2c, ivyLight = 0x3b5f34, grass = 0x78a45b, weed = 0x5f8a49,
  nettle = 0x4a7340, bramble = 0x3d5a33, stoneDark = 0x8c8069, stoneLight = 0xb8ab90, pale = 0xd2cab4, hole = 0x1d1b19,
  grey = 0x94866f, greyDark = 0x7a6c58, earth = 0x655845;
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const tint = () => [stone, stoneDark, stoneLight, 0x9c927e][Math.floor(rnd() * 4)];
// A low heap or bush on the ground, a pointed tuft, and a level bar between two points.
const mound = (x, z, r, h, c, k = 6, top = 0.35, m = 0) => rod([x, -0.2, z], [x, h, z], r, c, m, k, top);
const tuft = (x, y, z, r, h, c) => rod([x, y, z], [x, y + h * 0.8, z], r, c, 0, 5, 0.3);
const rail = (a, b, h, t, c, m = 0) => box((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, t, h, Math.hypot(b[0] - a[0], b[2] - a[2]), c, m, [0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0]);
// An arched shape flat on a wall that faces +Z or -Z (`dir`), at z(y): a dark empty opening or its surround.
function arch(x, y0, w, spring, top, z, dir, c) {
  const zf = typeof z === 'function' ? z : () => z, p = (dx, y) => [x + dx * w / 2, y, zf(y)], mid = (spring + top * 2) / 3;
  const pts = [p(-1, y0), p(1, y0), p(1, spring), p(0.62, mid), p(0, top), p(-0.62, mid), p(-1, spring)];
  face(dir > 0 ? pts : pts.reverse(), c);
}
// A wall along X at z, broken down in steps: [length, height] from x0 on; height 0 leaves a gap.
function brokenWall(x0, z, t, steps, along = 'x') {
  let x = x0;
  for (const [l, h] of steps) {
    if (h) { const y = (h - 0.4) / 2; if (along === 'x') box(x + l / 2, y, z, l, h + 0.4, t, tint()); else box(z, y, x + l / 2, t, h + 0.4, l, tint()); }
    x += l;
  }
}
// The hedge, wall or fence runs along Z and the walker goes through along X; each fills 3.6 m.
function gates() {
  // A short length of post and rail from z0 out to the end of the 3.6 m, on side s.
  const flank = (s, z0) => {
    box(0, 0.52, s * 1.72, 0.16, 1.5, 0.16, greyDark);
    for (const y of [0.47, 1.04]) box(0, y, s * (z0 + 1.64) / 2, 0.08, 0.14, 1.64 - z0, grey);
  };
  // A five-bar farm gate, shut, between two oak posts.
  node('field_gate');
  for (const s of sides) { box(0, 0.5, s * 1.31, 0.22, 1.8, 0.22, oak); box(0, 1.43, s * 1.31, 0.27, 0.06, 0.27, dark); flank(s, 1.42); }
  for (const y of [0.28, 0.5, 0.72, 0.96, 1.2]) box(0, y, 0, 0.05, 0.09, 2.36, grey);
  for (const s of sides) box(0, 0.74, s * 1.15, 0.07, 1.06, 0.09, grey);
  box(0.045, 0.74, 0, 0.03, 1, 0.08, greyDark); beam([0.045, 0.3, -1.1], [0.045, 1.18, 1.1], 0.03, 0.08, greyDark);
  // A kissing gate: hung on a tall post, its free end swinging inside a V of rails.
  node('kissing_gate');
  box(0, 0.75, -0.65, 0.2, 2.3, 0.2, oak); box(0, 1.93, -0.65, 0.25, 0.06, 0.25, dark);
  for (const s of sides) { box(s * 0.8, 0.45, 0.1, 0.14, 1.5, 0.14, greyDark); for (const y of [0.35, 0.7, 1.05]) rail([s * 0.8, y, 0.1], [0, y, 1.15], 0.1, 0.05, grey); }
  box(0, 0.45, 1.15, 0.16, 1.5, 0.16, greyDark);
  const swing = 0.35, at = (t, y) => [t * Math.sin(swing), y, -0.65 + t * Math.cos(swing)];
  for (const y of [0.35, 0.7, 1.05]) rail(at(0.12, y), at(1.2, y), 0.09, 0.04, grey);
  for (const t of [0.15, 1.17]) box(...at(t, 0.7), 0.05, 0.86, 0.07, grey, 0, [0, swing, 0]);
  beam(at(0.17, 0.38), at(1.15, 1.02), 0.05, 0.05, greyDark);
  flank(-1, 0.75); flank(1, 1.23);
  // A step stile: three rails, two plank steps through on bearers, a hand post with a waymark.
  node('stile');
  box(0, 0.75, -0.55, 0.16, 2.3, 0.16, oak); box(0, 0.4, 0.55, 0.16, 1.6, 0.16, oak);
  for (const y of [0.42, 0.75, 1.05]) box(0, y, 0, 0.07, 0.12, 0.94, grey);
  for (const [z, y] of [[-0.18, 0.27], [0.2, 0.58]]) {
    box(0, y, z, 1.15, 0.05, 0.24, grey);
    for (const s of sides) box(s * 0.42, (y - 0.275) / 2, z, 0.1, y + 0.225, 0.2, dark);
  }
  rod([0.08, 1.6, -0.55], [0.1, 1.6, -0.55], 0.09, 0xd9b53a, 0, 8);
  flank(-1, 0.63); flank(1, 0.63);
  // A squeeze stile in a dry-stone wall: two upright slabs leaning apart, a step each side.
  node('stone_stile');
  for (const s of sides) {
    box(0, 0.25, s * 1.12, 0.66, 1.3, 1.36, stoneDark); box(0, 1.02, s * 1.12, 0.58, 0.26, 1.34, stone);
    for (let i = 0; i < 4; i++) box(0, 1.28, s * (0.62 + i * 0.335), 0.5, 0.28 + (i % 2) * 0.05, 0.3, tint(), 0, [(i - 1.5) * 0.06, 0, 0]);
    box(0, 0.55, s * 0.3, 0.9, 1.9, 0.14, stoneLight, 0, [s * 0.07, 0, 0]);
    box(s * 0.62, 0.08, 0, 0.5, 0.42, 0.8, stone);
  }
  box(0, 0.1, 0, 0.76, 0.36, 0.42, stoneDark);
  box(0.7, 0.05, 1.1, 0.4, 0.3, 0.5, stoneLight, 0, [0.2, 0.5, 0]); box(-0.62, 0.02, -1.3, 0.35, 0.26, 0.4, stone, 0, [0, 0.3, 0.2]);
}
// The engine house of a mine long shut: one tall gable wall, the rest broken down, and its stack.
function engineHouse() {
  node('ruin_engine_house');
  const hx = -1.8, gx = hx - 4.15, cx = 5.2, cz = -1.6;
  // The gable wall at the -X end, built round an arched window that is really empty.
  for (const s of sides) {
    box(gx, 3.8, s * 2.1, 0.7, 8.4, 2.8, s < 0 ? stone : 0x9c927e);
    prism([[6.3, s * 0.7], [7, s * 0.7], [7, s * 0.2]], gx - 0.35, gx + 0.35, stoneLight, 0, 'x');
  }
  box(gx, 2.05, 0, 0.7, 4.9, 1.4, stoneDark); box(gx, 7.5, 0, 0.7, 1, 1.4, stone);
  box(gx, 4.44, 0, 0.9, 0.14, 1.7, stoneLight);
  prism([[8, -3.5], [8, 3.5], [11, 0]], gx - 0.35, gx + 0.35, stone, 0, 'x');
  // The long walls and the far end, in steps; a doorway in the front and a dark arch at the back.
  brokenWall(hx - 3.8, -3.15, 0.7, [[2.4, 7.2], [2.1, 5.4], [1.9, 3.6], [1.9, 2.2]]);
  brokenWall(hx - 3.8, 3.15, 0.7, [[1.8, 6.4], [1.3, 0], [1.5, 4.2], [1.9, 2.6], [1.8, 1.1]]);
  box(hx - 1.35, 3.1, 3.15, 1.5, 0.5, 0.7, stoneLight);
  brokenWall(-2.8, hx + 4.15, 0.7, [[2.2, 1.8], [1.5, 0], [1.9, 0.9]], 'z');
  arch(hx - 2.6, 2.6, 1.1, 4.3, 5, -3.51, -1, hole); arch(hx - 2.6, 2.6, 1.1, 4.3, 5, -2.79, 1, hole);
  // The stack: round, tapering, the top courses gone on one side.
  box(cx, 0.3, cz, 3, 1.4, 3, stoneDark);
  rod([cx, 1, cz], [cx, 6.5, cz], 1.3, stone, 0, 8, 0.8); rod([cx, 6.5, cz], [cx, 12.6, cz], 1.04, 0x9c927e, 0, 8, 0.78);
  rod([cx, 12.6, cz], [cx, 13.3, cz], 0.81, stoneDark, 0, 8, 0.97); rod([cx, 13.3, cz], [cx, 13.32, cz], 0.55, hole, 0, 6);
  box(cx - 0.45, 13.65, cz + 0.2, 0.45, 0.9, 0.85, stone, 0, [0, 0.5, 0]); box(cx - 0.05, 13.5, cz - 0.55, 0.85, 0.5, 0.4, stoneDark, 0, [0, -0.2, 0]);
  // Ivy on the gable, the back wall and the foot of the stack; a bush on a wall top.
  box(gx - 0.3, 2.6, 2.4, 0.9, 5.8, 2, ivy, 0, [0.06, 0, 0.03]); box(gx - 0.2, 6.3, 2.9, 0.8, 2.6, 1.3, ivyLight, 0, [-0.1, 0, 0]);
  box(gx + 0.3, 1.6, -2.6, 0.8, 3.6, 1.7, ivyLight, 0, [-0.05, 0, -0.04]);
  box(hx - 0.4, 2.2, -3.35, 2.6, 4.8, 0.9, ivy, 0, [0, 0, 0.08]); box(hx + 1.1, 1.5, -3.4, 1.6, 3.2, 0.8, ivyLight, 0, [0, 0, -0.1]);
  mound(cx + 0.5, cz + 1.3, 1.3, 3.4, ivy, 6, 0.5);
  tuft(hx + 0.5, 3.5, -3.15, 0.55, 1.3, weed); tuft(hx + 1.6, 2.5, 3.15, 0.5, 1, weed);
  // Rubble, a fallen timber and nettles inside.
  mound(hx + 2.4, 0.8, 2.1, 1, stoneDark, 7, 0.4);
  for (const [x, z, a] of [[1.6, 1.9, 0.4], [-0.9, 0.2, 1.1], [0.9, -0.6, 2], [2.2, 4.1, 0.7], [-1.6, -4.1, 1.6]]) box(x, 0.15, z, 0.7, 0.45, 0.5, tint(), 0, [0.2, a, 0.15]);
  beam([hx + 1.2, 0.1, -0.6], [hx + 0.2, 3.5, -2.9], 0.24, 0.24, dark);
  mound(hx - 1.6, 0.6, 1.5, 0.7, nettle); mound(hx - 0.2, -1.6, 1.1, 0.5, weed);
}
// A lime kiln built into a bank: a battered block with two draw arches, grown over on top.
function limeKiln() {
  node('ruin_lime_kiln');
  const kz = 2.2, zf = y => kz + 2.6 - (y + 0.4) * 0.5 / 6.4;
  const foot = [[-3.6, -0.4, kz + 2.6], [3.6, -0.4, kz + 2.6], [3.6, -0.4, kz - 2.8], [-3.6, -0.4, kz - 2.8]];
  const head = [[-3.1, 6, kz + 2.1], [3.1, 6, kz + 2.1], [3.1, 6, kz - 2.6], [-3.1, 6, kz - 2.6]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([foot[i], foot[j], head[j], head[i]], i % 2 ? stoneDark : stone); }
  face(head, grass);
  for (const x of [-1.5, 1.5]) {
    arch(x, -0.3, 2, 1.7, 2.7, y => zf(y) + 0.02, 1, stoneLight); arch(x, -0.3, 1.45, 1.5, 2.3, y => zf(y) + 0.04, 1, hole);
  }
  for (const s of sides) prism([[-0.4, kz + 2.5], [-0.4, kz + 3.6], [3.8, kz + 2.2]], s * 3.6, s * 2.95, stoneDark, 0, 'x');
  // The bank behind and to each side, the charging hole, grass and a bush on top.
  prism([[-0.4, kz - 9], [-0.4, kz - 2.6], [5.97, kz - 2.6]], -3.3, 3.3, 0x6f9a55, 0, 'x');
  for (const s of sides) mound(s * 4.1, kz - 2.6, 2.7, 4.6, s < 0 ? 0x6f9a55 : grass, 6, 0.3);
  rod([0.3, 5.9, kz - 0.4], [0.3, 6.03, kz - 0.4], 0.9, hole, 0, 7);
  rod([-1.9, 5.9, kz + 0.8], [-1.9, 6.45, kz + 0.8], 1, 0x6f9a55, 0, 6, 0.4); rod([2, 5.9, kz - 1.4], [2, 6.35, kz - 1.4], 0.9, weed, 0, 6, 0.4);
  ball(1.9, 6.7, kz + 0.9, 1, 0.9, 0.9, bramble, 0, 6); tuft(1.2, 6, kz + 1.4, 0.5, 1.2, weed);
  for (const [x, z] of [[-2.6, kz - 1.6], [-0.9, kz + 1.7], [2.9, kz + 0.2]]) box(x, 6.12, z, 0.6, 0.3, 0.45, tint(), 0, [0, x, 0]);
  // Burnt lime and waste stone spilt in front.
  mound(-0.3, kz + 3.3, 1.3, 0.75, pale, 7, 0.4); mound(1.6, kz + 3, 0.9, 0.45, 0xbdb5a0, 6, 0.4);
  for (const [x, z, a] of [[-2, kz + 3.4, 0.5], [0.9, kz + 4, 1.3], [2.6, kz + 3.5, 2.1]]) box(x, 0.1, z, 0.55, 0.4, 0.45, pale, 0, [0.2, a, 0.1]);
}
// A field barn without its roof: both gables, broken long walls, a few rafters left.
function barn() {
  node('ruin_barn');
  const bz = -0.7;
  prism([[-0.4, bz - 3], [-0.4, bz + 3], [3.6, bz + 3], [6.2, bz], [3.6, bz - 3]], 4.9, 5.5, stone, 0, 'x');
  prism([[-0.4, bz - 3], [-0.4, bz + 3], [3.6, bz + 3], [5.3, bz + 1], [4.6, bz - 1.2], [3.6, bz - 3]], -5.5, -4.9, 0x9c927e, 0, 'x');
  face([[5.51, 3.9, bz + 0.14], [5.51, 3.9, bz - 0.14], [5.51, 5.1, bz - 0.14], [5.51, 5.1, bz + 0.14]], hole);
  brokenWall(-4.9, bz - 2.7, 0.6, [[2.6, 3.4], [2.4, 2.5], [2.2, 1.4], [2.6, 3]]);
  brokenWall(-4.9, bz + 2.7, 0.6, [[2.2, 3.2], [2.2, 0], [1.6, 1], [2, 2.3], [1.8, 0.7]]);
  // Rafters: two still leaning to where the ridge was, one down.
  beam([-4.1, 3.3, bz - 2.7], [-3.9, 5.9, bz + 0.15], 0.14, 0.2, dark); beam([-3.3, 3.1, bz + 2.7], [-3.6, 5.5, bz + 0.1], 0.14, 0.2, dark);
  beam([3.5, 2.95, bz - 2.6], [2.7, 0.1, bz + 0.9], 0.16, 0.18, dark);
  // The door lying where it fell, nettles inside, stone down from the walls.
  box(-1.7, 0.14, bz + 3.9, 1.2, 0.07, 2.1, grey, 0, [0.08, 0.35, 0]); box(-1.7, 0.19, bz + 3.9, 1.1, 0.05, 0.16, greyDark, 0, [0.08, 0.35, 0]);
  mound(-2.4, bz - 0.6, 1.5, 0.7, nettle); mound(0.4, bz + 0.5, 1.8, 0.6, weed); mound(2.9, bz - 1, 1.3, 0.75, nettle); mound(1.3, bz - 1.9, 0.9, 0.5, 0x56803f);
  mound(1.4, bz + 3, 1.3, 0.7, stoneDark, 6, 0.4);
  for (const [x, z, a] of [[0.2, 3.4, 0.4], [2.6, 3.3, 1.2], [3.9, 3.1, 2.2], [0.9, -3.4, 0.9]]) box(x, 0.12, bz + z, 0.6, 0.4, 0.5, tint(), 0, [0.15, a, 0.2]);
  tuft(-0.8, 2.4, bz - 2.7, 0.45, 1, weed);
}
// A goods wagon body off its wheels, tilted and rotting, a wheelset beside it, brambles at one end.
function wagonWreck() {
  node('wagon_wreck');
  const roll = 0.14, wx = -1.05, wy = -0.1, wz = 0.5, ca = Math.cos(roll), sa = Math.sin(roll);
  const P = (x, y, z) => [wx + x * ca - y * sa, wy + x * sa + y * ca, wz + z];
  const W = (x, y, z, w, h, l, c, m = 0) => box(...P(x, y, z), w, h, l, c, m, [0, 0, roll]);
  for (const s of sides) { W(s * 0.95, 0.25, 0, 0.14, 0.3, 5, dark); W(0, 0.25, s * 2.5, 2.3, 0.32, 0.16, dark); }
  W(0, 0.45, 0, 2.3, 0.1, 5, greyDark);
  for (const y of [0.66, 0.96, 1.26]) W(1.12, y, 0, 0.06, 0.27, 4.9, y === 0.96 ? greyDark : grey);
  W(-1.12, 0.66, 0, 0.06, 0.27, 4.9, grey); W(-1.12, 1.26, 0.4, 0.06, 0.27, 4.1, greyDark); W(-1.12, 1.56, -1.2, 0.06, 0.27, 2.4, grey);
  for (const s of sides) for (const z of [-1.6, 0, 1.6]) W(s * 1.17, 1.02, z, 0.06, 1.3, 0.1, rust, 1);
  W(0, 1.1, -2.47, 2.2, 1.2, 0.07, grey); W(0, 0.8, 2.47, 2.2, 0.56, 0.07, greyDark); W(0.3, 1.38, 2.47, 1.5, 0.27, 0.07, grey);
  for (const s of sides) rod(P(s * 0.85, 0.25, 2.58), P(s * 0.85, 0.25, 2.9), 0.13, rust, 1, 6);
  box(wx - 1.6, 0.1, wz + 0.9, 0.07, 0.27, 2.6, grey, 0, [0, 0.25, 1.3]);
  // The wheelset, sunk a little and askew.
  const c = [1.9, 0.4, 0.9], u = [0.94, 0, 0.34], on = t => c.map((v, i) => v + u[i] * t);
  rod(on(-0.8), on(0.8), 0.07, rustDark, 1, 5);
  for (const s of sides) rod(on(s * 0.66), on(s * 0.78), 0.48, s < 0 ? rust : rustDark, 1, 10);
  // Brambles against the far end, grass coming up round the frame.
  mound(wx + 0.3, wz - 2.9, 1, 1.15, bramble, 7, 0.45); mound(wx - 0.7, wz - 2.7, 0.75, 0.8, 0x47683a, 6, 0.4);
  tuft(wx + 1.5, -0.1, wz + 1.4, 0.4, 0.9, weed); tuft(wx - 1.5, -0.1, wz - 1, 0.35, 0.8, grass); tuft(2.4, -0.1, -0.6, 0.35, 0.7, weed);
}
// A hand crane on a stone base: frame, drum, gear and crank, a leaning jib and what is left of its chain.
function oldWinch() {
  node('old_winch');
  const z0 = -1.3, tip = [0.5, 4.3, z0 + 3.75];
  box(0, 0.1, z0, 2.5, 1, 2.5, stoneDark); box(0, 0.7, z0, 2.3, 0.22, 2.3, stoneLight);
  for (const s of sides) box(s * 0.45, 1.4, z0 - 0.1, 0.07, 1.2, 0.9, rust, 1);
  rod([-0.42, 1.5, z0 - 0.1], [0.42, 1.5, z0 - 0.1], 0.2, rustDark, 1, 8);
  rod([0.5, 1.5, z0 - 0.1], [0.57, 1.5, z0 - 0.1], 0.55, iron, 1, 12); rod([0.48, 1.5, z0 - 0.1], [0.62, 1.5, z0 - 0.1], 0.13, rust, 1, 6);
  rod([-0.8, 1.9, z0 - 0.42], [0.66, 1.9, z0 - 0.42], 0.04, iron, 1, 5); rod([0.5, 1.9, z0 - 0.42], [0.6, 1.9, z0 - 0.42], 0.16, rust, 1, 6);
  box(-0.8, 1.72, z0 - 0.42, 0.05, 0.42, 0.07, iron, 1); box(-0.92, 1.53, z0 - 0.42, 0.26, 0.06, 0.06, rustDark, 1);
  // The post, the jib out of true and a stay between them.
  box(0, 2.1, z0 + 0.6, 0.16, 2.7, 0.16, iron, 1);
  beam([0, 0.85, z0 + 0.6], tip, 0.15, 0.15, rust, 1);
  rod([0, 3.4, z0 + 0.6], [0.4, 3.6, z0 + 3.12], 0.025, iron, 1, 4);
  rod([tip[0] - 0.06, tip[1], tip[2]], [tip[0] + 0.06, tip[1], tip[2]], 0.2, iron, 1, 8);
  for (let i = 0; i < 4; i++) box(tip[0], tip[1] - 0.32 - i * 0.24, tip[2] + 0.04, i % 2 ? 0.03 : 0.09, 0.24, i % 2 ? 0.09 : 0.03, rustDark, 1);
  rod([0.6, -0.1, 1.6], [0.6, 0.16, 1.6], 0.3, rustDark, 1, 5, 0.4);
  tuft(-1, -0.1, 0.3, 0.4, 0.9, weed); tuft(1.1, -0.1, z0 + 1.4, 0.35, 0.7, grass);
}
// Scrap: a length of boiler shell, plates, a wheel, pipes and a girder end, with weeds through it.
function scrapHeap() {
  node('scrap_heap');
  mound(0, 0, 2.5, 0.7, earth, 8, 0.5);
  rod([-1.5, 0.72, -0.5], [0.5, 0.97, -1], 0.62, rust, 1, 8);
  box(0.9, 0.7, 0.5, 1.6, 0.05, 1.1, rustDark, 1, [0.5, 0.3, 0.2]); box(-0.6, 0.55, 1.1, 1.3, 0.05, 1.5, rust, 1, [-0.45, 0.9, 0.1]);
  box(1.3, 0.45, -0.9, 1.2, 0.05, 0.9, 0x5a3f33, 1, [0.2, -0.4, -0.5]); box(-1.5, 0.4, 0.7, 1, 0.05, 1.2, iron, 1, [0.3, 0.2, 0.6]);
  const a = [1.15, 0.72, 1.25], u = [0.3, 0.45, 0.84];
  rod(a, a.map((v, i) => v + u[i] * 0.1), 0.55, rustDark, 1, 10); rod(a.map((v, i) => v - u[i] * 0.06), a.map((v, i) => v + u[i] * 0.2), 0.13, iron, 1, 6);
  rod([-2, 0.2, -1.3], [0.4, 0.9, -1.8], 0.07, rustDark, 1, 5); rod([0.2, 0.5, 1.8], [2.2, 0.15, 0.9], 0.06, rust, 1, 5); rod([-0.3, 0.9, 0], [1, 1.5, 0.3], 0.05, iron, 1, 5);
  // The girder end: an I section, sticking up out of the heap.
  const g0 = [-2.2, 0.15], g1 = [-0.4, 1.25], n = [-0.521, 0.853];
  beam([...g0, 0.2], [...g1, 0.2], 0.26, 0.03, rust, 1);
  for (const s of sides) beam([g0[0] + s * n[0] * 0.13, g0[1] + s * n[1] * 0.13, 0.2], [g1[0] + s * n[0] * 0.13, g1[1] + s * n[1] * 0.13, 0.2], 0.03, 0.2, rustDark, 1);
  box(1.9, 0.2, -0.2, 0.5, 0.3, 0.4, rust, 1, [0.3, 0.7, 0.2]); box(-0.2, 0.3, -2, 0.7, 0.12, 0.3, iron, 1, [0.1, 1.1, 0.3]);
  tuft(-0.9, 0.3, -1.6, 0.4, 1, weed); tuft(1.7, 0.1, 1.7, 0.4, 0.9, grass); tuft(-1.9, 0, 1.5, 0.45, 0.8, weed); mound(2, -1.5, 0.7, 0.5, nettle);
}
export function build() {
  inn('inn_stone', stone, slate, 0x8c2f2a);
  inn('inn_white', lime, thatch, 0x2c4a6a);
  // A fingerpost where paths meet: an oak post with three pointing arms and a cap.
  node('fingerpost');
  box(0, 1.4, 0, 0.14, 3, 0.14, oak); box(0, 2.95, 0, 0.22, 0.1, 0.22, dark);
  box(0.55, 2.6, 0.02, 1.1, 0.2, 0.05, lime); box(-0.5, 2.32, -0.02, 1, 0.2, 0.05, lime); box(0.02, 2.04, 0.5, 0.05, 0.2, 1, lime);
  box(0, 0.05, 0, 0.5, 0.3, 0.5, stone);
  seed = 7;
  gates(); engineHouse(); limeKiln(); barn(); wagonWreck(); oldWinch(); scrapHeap();
  return ['inn_stone', 'inn_white', 'fingerpost', 'field_gate', 'kissing_gate', 'stile', 'stone_stile',
    'ruin_engine_house', 'ruin_lime_kiln', 'ruin_barn', 'wagon_wreck', 'old_winch', 'scrap_heap'];
}
