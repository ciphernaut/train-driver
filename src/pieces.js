// L-gauge track pieces. Everything here is in studs (1 stud = 8 mm) and has no engine or
// three.js dependency, so the same table can later drive an export for 3D printing.
//
// A piece is drawn in its own flat frame: it starts at port `a` at (0, 0) heading along +x,
// with +y to the LEFT of that heading. Each path runs from port `a` to another port and is a
// list of primitives: { len } is a straight, { r, deg, turn } an arc of radius r (to the track
// centreline) through deg degrees, turning left (+1) or right (-1).
//
// Standard pieces follow https://l-gauge.org/wiki/index.php?title=Track_Geometry and the makers'
// published dimensions. Pieces we invented are marked `invented: true`; they must still join
// standard pieces (same gauge, ends that meet them).

export const STUD_MM = 8;
export const GAUGE_STUDS = 5;      // nominal, rail centre to rail centre
export const GRID_STUDS = 16;      // most pieces align to this grid; parallel tracks sit one apart

const rad = deg => deg * Math.PI / 180;

/** Pose after running a primitive from pose p = { x, y, th }. */
export function advance(p, prim) {
  if (prim.len !== undefined) {
    return { x: p.x + prim.len * Math.cos(p.th), y: p.y + prim.len * Math.sin(p.th), th: p.th };
  }
  const k = prim.turn / prim.r, th = p.th + prim.turn * rad(prim.deg);
  return { x: p.x + (Math.sin(th) - Math.sin(p.th)) / k, y: p.y - (Math.cos(th) - Math.cos(p.th)) / k, th };
}

export const primLength = prim => (prim.len !== undefined ? prim.len : prim.r * rad(prim.deg));

function piece(id, def) {
  const ports = { a: { x: 0, y: 0, th: 0 } };
  for (const path of def.paths) ports[path.to] = path.prims.reduce(advance, ports.a);
  return { id, ...def, ports };
}

const table = {};
const add = (id, def) => { table[id] = piece(id, def); };

// Straights. S16 is the standard one; the shorter ones are sold by third parties as fillers.
for (const len of [16, 8, 4, 2, 1]) add(`S${len}`, { kind: 'straight', paths: [{ to: 'b', prims: [{ len }] }] });

// Curves, named R<radius><L|R>. R40 is the standard curve; the wider ones are third-party.
const CURVES = { 40: 22.5, 56: 22.5, 72: 22.5, 88: 11.25, 104: 11.25, 120: 11.25 };
for (const [r, deg] of Object.entries(CURVES)) {
  for (const [hand, turn] of [['L', 1], ['R', -1]]) {
    add(`R${r}${hand}`, { kind: 'curve', paths: [{ to: 'b', prims: [{ r: Number(r), deg, turn }] }] });
  }
}

// Invented: an R144 curve, wider than any corner the makers sell at this sector angle, because
// full-size coaches look toy-like on R120. Same 11.25 degree sector, so 32 make a circle.
// Invented with it: R160 and R176, the same sector one and two track spacings (16 studs) further
// out, so a second and a third track can run round the outside of an R144 corner.
for (const r of [144, 160, 176]) for (const [hand, turn] of [['L', 1], ['R', -1]]) {
  add(`R${r}${hand}`, { kind: 'curve', invented: true, paths: [{ to: 'b', prims: [{ r, deg: 11.25, turn }] }] });
}

// Invented: sweeping curves for a running line that wanders (the user: "just some subtle curves
// and meanderings"). R1600 is 459 m at game scale, a sector of 2.8125 degrees (a quarter of the
// corners' 11.25, so headings stay on that grid), an arc 78.54 studs long; R1616 is the same
// sector one track spacing further out, for the other track of a double line, and R1632 two
// spacings out, for the third of three lines abreast.
for (const r of [1600, 1616, 1632]) for (const [hand, turn] of [['L', 1], ['R', -1]]) {
  add(`R${r}${hand}`, { kind: 'curve', invented: true, paths: [{ to: 'b', prims: [{ r, deg: 2.8125, turn }] }] });
}

// The wide points diverge through atan(5/12) = 22.62 degrees, not 22.5, so two matching curves
// go with them (both third-party pieces, sold with the points):
//   R104B "siding" curve, 11.37 degrees: with one R104 it turns the diverging route back parallel
//   R104A "turnout" curve, 11.13 degrees: with the points it makes up 33.75 degrees, three R104s
const VEE = Math.atan(5 / 12) * 180 / Math.PI;
for (const [suffix, deg] of [['A', 33.75 - VEE], ['B', VEE - 11.25]]) {
  for (const [hand, turn] of [['L', 1], ['R', -1]]) {
    add(`R104${suffix}${hand}`, { kind: 'curve', paths: [{ to: 'b', prims: [{ r: 104, deg, turn }] }] });
  }
}

// Points (switches), named SW<radius><L|R> by the side the diverging route leaves on.
// Ports: `a` is the toe, `straight` and `branch` the two heels.
//
// SW104: wide-radius points, the shape shared by the Fx Bricks P40 (maker-published: 40 studs
//   long, diverging end 8 studs to the side at 22.62 degrees, equivalent radius 104) and, as far
//   as retailer and community figures show, the BrickTracks R104 switch. Modelled as a plain
//   R104 arc from the toe: a 5-12-13 triangle puts its end at exactly (40, 8). Add R104B + R104
//   turned the other way and the loop runs parallel exactly 16 studs away, 80 studs on.
// SW40: the standard points, 32 studs long with a 22.5 degree diverging route. The page above
//   does not give the diverging radius; R40 is assumed, and the piece is unused so far.
export const SWITCHES = {
  104: { straight: 40, r: 104, deg: VEE },
  40: { straight: 32, r: 40, deg: 22.5 },
};
for (const [name, sw] of Object.entries(SWITCHES)) {
  for (const [hand, turn] of [['L', 1], ['R', -1]]) {
    add(`SW${name}${hand}`, {
      kind: 'switch',
      paths: [
        { to: 'straight', prims: [{ len: sw.straight }] },
        { to: 'branch', prims: [{ r: sw.r, deg: sw.deg, turn }] },
      ],
    });
  }
}

// Invented: wider points, SW120 and SW144, and the siding curve that goes with each, RS120 and
// RS144. No maker publishes dimensions for points this wide, so these are ours, designed to
// drop into the same grid as SW104:
//   - both routes are 48 studs long (three grid squares);
//   - the diverging route is a short straight lead, then an arc of the named radius that ends
//     exactly 8 studs to the side (the arc alone is 43.08 studs long for R120, 47.33 for R144);
//   - the siding curve RS<radius><L|R> is the same shape run the other way: the arc, turning
//     the way its name says, then the short straight. Points + siding curve = a parallel track
//     exactly 16 studs away, 96 studs on.
// Run a siding curve backwards (`RS144R@b`) to lead back into the points at the far end.
//   - the running-on curve RO<radius><L|R> is for a branch that goes on turning the way the
//     points sent it (the user, 2026-12-26: a branch that "kicks out, then goes parallel again
//     for a bit, then curves back out again" should be "just curve out"): a short arc of the
//     same radius that brings the diverging route's heading up to the next 11.25 degrees, so
//     points + running-on curve turn like two R curves of that radius (one, for R600) and plain
//     curves follow. 3.31 degrees for R144. It is the same either way round.
//
// Invented: SW600 and RS600, high-speed points for a fast line, built the same way but 112 studs
// long (seven grid squares; the R600 arc alone is 97.65). Points + siding curve = a parallel
// track 16 studs away, 224 studs on. At game scale the radius is 172 m against 41 m for SW144.
for (const [r, long] of [[120, 48], [144, 48], [600, 112]]) {
  const deg = Math.acos(1 - 8 / r) * 180 / Math.PI;
  const lead = long - Math.sqrt(r * r - (r - 8) ** 2);
  for (const [hand, turn] of [['L', 1], ['R', -1]]) {
    add(`SW${r}${hand}`, {
      kind: 'switch', invented: true,
      paths: [
        { to: 'straight', prims: [{ len: long }] },
        { to: 'branch', prims: [{ len: lead }, { r, deg, turn }] },
      ],
    });
    add(`RS${r}${hand}`, { kind: 'curve', invented: true, paths: [{ to: 'b', prims: [{ r, deg, turn }, { len: lead }] }] });
    add(`RO${r}${hand}`, { kind: 'curve', invented: true, paths: [{ to: 'b', prims: [{ r, deg: Math.ceil(deg / 11.25) * 11.25 - deg, turn }] }] });
  }
}

// Invented: EASE144 and EASE600, a plain line stepping one track spacing (16 studs) to the side
// named and running on parallel: the diverging route of the points of that radius and their
// siding curve as one piece with no points in it, 96 and 224 studs long. For a line that must
// stand further from its neighbour for a while (round a building that spans the others).
for (const [r, long] of [[144, 48], [600, 112]]) {
  const deg = Math.acos(1 - 8 / r) * 180 / Math.PI, lead = long - Math.sqrt(r * r - (r - 8) ** 2);
  for (const [hand, turn] of [['L', 1], ['R', -1]]) {
    add(`EASE${r}${hand}`, { kind: 'curve', invented: true, paths: [{ to: 'b', prims: [{ len: lead }, { r, deg, turn }, { r, deg, turn: -turn }, { len: lead }] }] });
  }
}

// Narrow gauge (3 studs; src/gauge.js). Straights and the wider curves serve at any gauge; these
// are tight ones for track that carries no standard gauge (`narrowOnly`). Invented until a
// maker's dimensions are found: Trixbrix lists narrow points marked R36, but its category page
// (read 2026-12-27) gives names only. NR36<L|R> is a curve of radius 36, NSW36<L|R> points with
// a 32-stud straight route and a diverging route of that radius, both through 22.5 degrees.
for (const [hand, turn] of [['L', 1], ['R', -1]]) {
  const bend = { r: 36, deg: 22.5, turn };
  add(`NR36${hand}`, { kind: 'curve', invented: true, narrowOnly: true, paths: [{ to: 'b', prims: [bend] }] });
  add(`NSW36${hand}`, {
    kind: 'switch', invented: true, narrowOnly: true,
    paths: [{ to: 'straight', prims: [{ len: 32 }] }, { to: 'branch', prims: [bend] }],
  });
}

// Invented: a gauge changer, 16 studs of straight where a road's gauge changes. Port `a` is its
// standard side and `b` its narrow side (enter it `@b` to go from narrow to standard).
add('CH16', { kind: 'changer', invented: true, paths: [{ to: 'b', prims: [{ len: 16 }] }] });

// Buffer stops: the end of a siding. Invented: 4 studs of track with the stops on the far end,
// which is the one end in a layout that need not join anything. (`BUF@b` begins a run with one.)
add('BUF', { kind: 'buffer', invented: true, paths: [{ to: 'b', prims: [{ len: 4 }] }] });

// Invented: a turntable the player works, 96 studs of track that turns end for end with the
// engine standing on it (src/table.js draws it, `Train.turnTable` turns it). Its ends join as
// any straight's do, so far only in line: a siding runs on to it, and buffers or more siding beyond.
add('TT96', { kind: 'table', invented: true, paths: [{ to: 'b', prims: [{ len: 96 }] }] });

// Where a road meets a turntable: 4 studs of track whose far end stands at the edge of the pit
// and joins nothing in the layout (the table itself moves: see src/yard.js). Invented, like the
// turntable: 96 studs long, with shed roads of 112 studs set 15 degrees apart.
add('TTE', { kind: 'tableEnd', invented: true, paths: [{ to: 'b', prims: [{ len: 4 }] }] });

/** Add a piece that is not in the table yet (for layouts that invent their own). */
export function definePiece(id, def) {
  if (table[id]) throw new Error(`piece ${id} already exists`);
  add(id, def);
  return table[id];
}

// Invented: SX<n>, a straight cut to measure, n hundredths of a stud long (SX1067 is 10.67
// studs). For sidings between two ladders of points, whose lengths come out at no whole number
// of studs (a ladder's points step 45.33 studs along the sidings); made when first asked for.
export function getPiece(id) {
  const cut = /^SX(\d+)$/.exec(id);
  if (cut && !table[id]) add(id, { kind: 'straight', invented: true, paths: [{ to: 'b', prims: [{ len: Number(cut[1]) / 100 }] }] });
  const p = table[id];
  if (!p) throw new Error(`unknown track piece "${id}"`);
  return p;
}

export const pieceIds = () => Object.keys(table);
