// The map: the whole land from above, with the line, the stops, water, woods and the trains
// where they are now, and a list of places. A click on the map (or on a place) stands the free
// camera there; a click on a train follows it. Frame in index.html (#map), drawn on a canvas.
import { segFrame } from './world.js';
import { carries } from './gauge.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** Points that lie within `reach` of each other, gathered into places: [{ x, z, n }]. */
function gather(points, reach) {
  const out = [];
  for (const p of points) {
    const near = out.find(c => Math.hypot(c.x - p.x, c.z - p.z) < reach);
    if (near) { near.x += (p.x - near.x) / ++near.n; near.z += (p.z - near.z) / near.n; }
    else out.push({ x: p.x, z: p.z, n: 1 });
  }
  return out;
}

/** The tunnels the map lists and dots: [{ x, z, n }]. One through a mine is not among them, for it would say where the mine goes. */
export const tunnelPlaces = ground => gather(ground.tunnels.filter(p => !ground.mineAt(p.x, p.z)), 200);

/**
 * land: metres, a number or [wide, deep].  extra: more places, [{ name, kind, x, z }].
 * ways: footpaths, [{ points: [{ x, z }] }], drawn as dotted lines.
 * hides(seg): is this piece of track left undrawn. Asked each time the still part is painted: `repaint()` when the answer changes.
 * on: { go(x, z, place), train(i) }.  get: { trains(), train(), camera() -> { x, z, heading } }.
 */
export function buildMap({ track, ground, stops, land, extra = [], ways = [], hides = () => false }, on, get) {
  const box = $('map'), canvas = box.querySelector('canvas'), list = box.querySelector('.places');
  // The map shows the line and 350 m of country round it, not the empty land beyond.
  const [landW, landD] = Array.isArray(land) ? land : [land, land];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const seg of track.segments) { const p = segFrame(seg, 0, 1, {}).pos; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  x0 = Math.max(x0 - 350, -landW / 2); x1 = Math.min(x1 + 350, landW / 2); z0 = Math.max(z0 - 350, -landD / 2); z1 = Math.min(z1 + 350, landD / 2);
  const wide = x1 - x0, deep = z1 - z0;
  const ctx = canvas.getContext('2d'), still = document.createElement('canvas');
  let k = 1, drawn = 0;                    // pixels to a metre

  // Places to go: every stop, then what the line crosses and passes through.
  const places = [
    ...stops.map(st => ({ name: st.name, kind: st.type === 'station' ? 'station' : st.type === 'yard' ? 'yard' : 'depot', x: st.pos.x, z: st.pos.z })),
    ...extra,
    ...gather(ground.bridges, 90).map((c, i, all) => ({ name: all.length > 1 ? `River bridge ${i + 1}` : 'River bridge', kind: 'bridge', x: c.x, z: c.z })),
    ...tunnelPlaces(ground).map((c, i, all) => ({ name: all.length > 1 ? `Tunnel ${i + 1}` : 'Tunnel', kind: 'tunnel', x: c.x, z: c.z })),
    ...ground.countries.map(c => ({ name: c.kind === 'dry' ? 'The dry country' : c.kind, kind: 'country', x: c.cx, z: c.cz })),
  ];
  list.replaceChildren(...places.map(p => {
    const b = el('button', {}, el('b', { textContent: p.name }), el('i', { textContent: p.kind }));
    b.addEventListener('click', () => { on.go(p.x, p.z, p); close(); });
    return b;
  }));

  const X = x => (x - x0) * k, Y = z => (z - z0) * k;
  function outline(c, patch, grow = 1) {
    c.beginPath();
    for (let i = 0; i <= 48; i++) {
      const th = i / 48 * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), r = grow / patch.w(patch.cx + cs, patch.cz + sn);
      c[i ? 'lineTo' : 'moveTo'](X(patch.cx + cs * r), Y(patch.cz + sn * r));
    }
    c.closePath();
  }
  /** Everything that does not move, drawn once for the size the map has now. */
  function paint() {
    const c = still.getContext('2d'), f = {}, u = canvas.width / parseFloat(canvas.style.width);     // canvas pixels to a screen pixel
    still.width = canvas.width; still.height = canvas.height;
    c.fillStyle = '#b9cf9a'; c.fillRect(0, 0, still.width, still.height);
    for (const p of ground.countries) { outline(c, p); c.fillStyle = p.ground?.[0] || '#d6b37f'; c.fill(); }
    for (const p of ground.towns) { outline(c, p); c.fillStyle = '#a9a59b'; c.fill(); }
    for (const p of ground.forests) { outline(c, p); c.fillStyle = '#6f9a62'; c.fill(); }
    for (const p of ground.hills) { outline(c, p, 0.8); c.fillStyle = '#8a7a5a55'; c.fill(); }
    c.lineCap = c.lineJoin = 'round';
    for (const rv of ground.rivers) {
      c.beginPath();
      for (let i = 0; i < rv.count; i += 3) c[i ? 'lineTo' : 'moveTo'](X(rv.P[i * 2]), Y(rv.P[i * 2 + 1]));
      c.strokeStyle = '#4f8fbf'; c.lineWidth = Math.max(2, rv.hw * 2 * k); c.stroke();
    }
    for (const p of ground.lakes) { outline(c, p); c.fillStyle = '#4f8fbf'; c.fill(); }
    // Footpaths: dotted.
    c.save(); c.setLineDash([4 * u, 4 * u]); c.strokeStyle = '#8a5a2b'; c.lineWidth = 1.3 * u;
    for (const w of ways) { c.beginPath(); for (let i = 0; i < w.points.length; i += 4) c[i ? 'lineTo' : 'moveTo'](X(w.points[i].x), Y(w.points[i].z)); c.stroke(); }
    c.restore();
    // The line: running lines dark, yard and shed roads lighter, narrow-only track of either kind thin.
    for (const pass of [true, false]) for (const thin of [false, true]) {
      c.beginPath();
      for (const seg of track.segments) {
        if (!!seg.yard !== pass || carries(seg, 'standard') === thin || hides(seg)) continue;
        const n = seg.k === 0 ? 1 : Math.max(2, Math.ceil(seg.len / 6));
        for (let i = 0; i <= n; i++) { const p = segFrame(seg, (i / n) * seg.len, 1, f).pos; c[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.z)); }
      }
      c.strokeStyle = pass ? '#7a5d4a' : '#2a2a2a'; c.lineWidth = (thin ? 1.4 * 0.6 : pass ? 1 : 1.4) * u; c.stroke();
    }
    c.font = `600 ${12 * u}px system-ui, sans-serif`; c.textBaseline = 'middle';
    for (const p of places) {
      if (p.kind === 'country') continue;
      const x = X(p.x), y = Y(p.z);
      c.fillStyle = { station: '#b3261a', depot: '#7a4a1c', yard: '#7a4a1c', bridge: '#1f5f8f', tunnel: '#3d3d3d' }[p.kind] || '#333';
      c.beginPath(); c.arc(x, y, (p.kind === 'station' ? 4.5 : 3.5) * u, 0, 7); c.fill();
      if (p.kind === 'bridge' || p.kind === 'tunnel') continue;
      const tx = x + 8 * u + c.measureText(p.name).width > still.width ? x - 8 * u - c.measureText(p.name).width : x + 8 * u;     // to the left, by the map's right edge
      c.lineWidth = 3 * u; c.strokeStyle = '#ffffffcc'; c.strokeText(p.name, tx, y - 9 * u);
      c.fillStyle = '#1d2a22'; c.fillText(p.name, tx, y - 9 * u);
    }
  }
  function size() {
    // As big as the panel lets it be, keeping the land's shape; sharp on a dense screen.
    const room = canvas.parentElement.getBoundingClientRect(), fit = Math.min(room.width / wide, room.height / deep), dpr = Math.min(2, devicePixelRatio || 1);
    canvas.style.width = `${wide * fit}px`; canvas.style.height = `${deep * fit}px`;
    canvas.width = Math.round(wide * fit * dpr); canvas.height = Math.round(deep * fit * dpr);
    k = fit * dpr;
    paint();
  }
  function draw() {
    ctx.drawImage(still, 0, 0);
    const now = get.train(), u = canvas.width / parseFloat(canvas.style.width);      // canvas pixels to a screen pixel
    ctx.font = `600 ${12 * u}px system-ui, sans-serif`; ctx.textBaseline = 'middle';
    for (const t of get.trains()) {
      const p = t.lead.position, x = X(p.x), y = Y(p.z);
      ctx.beginPath(); ctx.arc(x, y, (t === now ? 6 : 4.5) * u, 0, 7);
      ctx.fillStyle = t === now ? '#ffd21f' : '#ffffff'; ctx.fill();
      ctx.lineWidth = 2 * u; ctx.strokeStyle = '#1d2a22'; ctx.stroke();
      ctx.lineWidth = 3 * u; ctx.strokeStyle = '#ffffffcc'; ctx.strokeText(t.name, x + 9 * u, y + 9 * u);
      ctx.fillStyle = '#1d2a22'; ctx.fillText(t.name, x + 9 * u, y + 9 * u);
    }
    // The camera: a wedge pointing the way it looks.
    const cam = get.camera(), x = X(cam.x), y = Y(cam.z), a = cam.heading;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * 13 * u, y + Math.cos(a) * 13 * u);
    ctx.lineTo(x + Math.sin(a + 2.5) * 8 * u, y + Math.cos(a + 2.5) * 8 * u);
    ctx.lineTo(x + Math.sin(a - 2.5) * 8 * u, y + Math.cos(a - 2.5) * 8 * u);
    ctx.closePath();
    ctx.fillStyle = '#e0452f'; ctx.fill(); ctx.lineWidth = 1.5 * u; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  canvas.addEventListener('click', e => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, m = wide / r.width;
    const x = px * m + x0, z = py * m + z0, reach = 14 * m;
    // A train under the finger is followed; a named place is gone to as from the list; anywhere else, just there.
    const trains = get.trains(), hit = trains.findIndex(t => Math.hypot(t.lead.position.x - x, t.lead.position.z - z) < reach);
    if (hit >= 0) on.train(hit);
    else { const p = places.find(q => q.kind !== 'country' && Math.hypot(q.x - x, q.z - z) < reach); on.go(p ? p.x : x, p ? p.z : z, p || null); }
    close();
  });
  addEventListener('resize', () => { if (!box.hidden) size(); });
  function close() { box.hidden = true; }
  return {
    toggle() { box.hidden = !box.hidden; if (!box.hidden) { size(); draw(); } },
    close,
    // (A shut map needs no mark that it is stale: opening it always paints it afresh, in size().)
    repaint() { if (!box.hidden) paint(); },
    get open() { return !box.hidden; },
    places,
    tick(now) { if (!box.hidden && now - drawn > 200) { drawn = now; draw(); } },
  };
}
