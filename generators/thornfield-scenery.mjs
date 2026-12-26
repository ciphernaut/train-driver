// Scenery of the third world's own, added to the first world's library (scene-ashby-vale.mjs
// calls `build` before it saves): two country inns for the walking trails and a fingerpost.
// The front of a building is +Z, its ridge runs across X. Every design is invented.
import { node, box, prism, rod, face, sides } from './pack.mjs';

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
export function build() {
  inn('inn_stone', stone, slate, 0x8c2f2a);
  inn('inn_white', lime, thatch, 0x2c4a6a);
  // A fingerpost where paths meet: an oak post with three pointing arms and a cap.
  node('fingerpost');
  box(0, 1.4, 0, 0.14, 3, 0.14, oak); box(0, 2.95, 0, 0.22, 0.1, 0.22, dark);
  box(0.55, 2.6, 0.02, 1.1, 0.2, 0.05, lime); box(-0.5, 2.32, -0.02, 1, 0.2, 0.05, lime); box(0.02, 2.04, 0.5, 0.05, 0.2, 1, lime);
  box(0, 0.05, 0, 0.5, 0.3, 0.5, stone);
  return ['inn_stone', 'inn_white', 'fingerpost'];
}
