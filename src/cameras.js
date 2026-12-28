// Camera modes. Follow modes are tied to the train, and every one of them can be panned round
// its subject while the train runs (drag, pinch/scroll, keys, gamepad, 3D mouse); choosing the
// mode again recentres it. "orbit" is a follow mode with no home position; "free" flies
// anywhere, and can be attached so it is carried along with the train.
import * as THREE from 'three';
import { touchMove } from './touch.js';
import * as input from './input.js';
import { settings } from './settings.js';
import { MINE, viewIn, boredAt } from './mine.js';

export const MODES = [
  { id: 'chase', label: 'Chase' },
  { id: 'front', label: 'Head-on' },
  { id: 'cab', label: 'Cab' },
  { id: 'tail', label: 'Rear lookout' },
  { id: 'trackside', label: 'Trackside' },
  { id: 'side', label: 'Side-on' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'heli', label: 'Helicopter' },
  { id: 'circle', label: 'Circling' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'free', label: 'Free' },
  { id: 'walk', label: 'Walking' },       // along a scene's footpaths (only where there are any: `rig.ways`)
];

const UP = THREE.Object3D.DEFAULT_UP;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class CameraRig {
  constructor(camera, train, track, dom) {
    Object.assign(this, { camera, train, track, dom });
    this.mode = 'chase';
    this.snap = true;
    this.spot = null;                              // trackside position
    this.orbit = { yaw: 2.4, pitch: 0.28, dist: 38 }; // yaw is relative to the train's heading
    this.free = { pos: v3(), yaw: 0, pitch: 0, attached: false, lastPos: null, lastHeading: 0 };
    this.pan = { yaw: 0, pitch: 0, zoom: 1 };      // the player's adjustment to a follow mode
    this.circle = 0;                               // angle of the Circling camera
    this.sprint = false;                           // the free camera is sprinting until told otherwise
    this.ways = [];                                // footpaths to walk: [{ name, points: [{ x, y, z }] }] (src/trails.js)
    this.walk = { way: 0, at: 0, dir: 1, yaw: 0, turned: false };   // which path, how far along it in points, which way, the heading now
    this.want = v3(); this.look = v3(); this.posNow = v3(); this.lookNow = v3(); this.f = {};
    this._pointers = new Map();
    this._pinch = 0;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', e => { this._pointers.set(e.pointerId, e); this._touch = null; dom.setPointerCapture(e.pointerId); });
    const up = e => { this._pointers.delete(e.pointerId); this._pinch = 0; this._touch = null; };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('pointermove', e => this._drag(e));
    dom.addEventListener('wheel', e => { this._zoom(Math.exp(e.deltaY * 0.001)); e.preventDefault(); }, { passive: false });
  }

  setMode(id) {
    if (!MODES.some(m => m.id === id)) return;
    if (id === 'walk') {
      if (!this.ways.length) return;
      if (this.mode !== 'walk') {                  // step on to the path nearest to where the camera is
        let best = Infinity;
        this.ways.forEach((w, n) => w.points.forEach((p, i) => { const d = (p.x - this.camera.position.x) ** 2 + (p.z - this.camera.position.z) ** 2; if (d < best) { best = d; Object.assign(this.walk, { way: n, at: i }); } }));
        const w = this.ways[this.walk.way].points;
        this.walk.dir = this.walk.at > w.length - 3 ? -1 : 1;
        this.walk.yaw = null;
      }
    }
    if (id === 'free' && this.mode !== 'free') {   // start flying from wherever we are looking now
      const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      Object.assign(this.free, { yaw: e.y, pitch: e.x, lastPos: null });
      this.free.pos.copy(this.camera.position);
    }
    this.mode = id; this.snap = true; this.spot = null;
    Object.assign(this.pan, { yaw: 0, pitch: 0, zoom: 1 });
  }

  cycle(step) {
    const list = MODES.filter(m => m.id !== 'walk' || this.ways.length), i = list.findIndex(m => m.id === this.mode);
    this.setMode(list[(i + step + list.length) % list.length].id);
  }

  /** Stand the free camera at `pos`, looking at `look` (both Vector3). */
  teleport(pos, look) {
    this.setMode('free');
    const d = v3().subVectors(look, pos).normalize();
    Object.assign(this.free, { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)), attached: false, lastPos: null });
    this.free.pos.copy(pos);
  }

  /**
   * Fingers on the Free view (the user, 2026-12-26: "better tablet gesture support for free
   * movement"; one finger looks round, as before). Two: dragged together they slide the camera
   * over the ground, which follows the fingers (further for each pixel the higher the camera
   * is); pinched apart or together they fly it forward or back the way it looks; twisted they
   * turn it. Three: dragged up or down they raise or lower it. Worked out from how the fingers'
   * middle, spread and angle changed since the last move; any finger down or up starts afresh.
   */
  _gesture() {
    const pts = [...this._pointers.values()], n = pts.length, fr = this.free;
    const cx = pts.reduce((s, p) => s + p.clientX, 0) / n, cy = pts.reduce((s, p) => s + p.clientY, 0) / n;
    const dx = pts[1].clientX - pts[0].clientX, dy = pts[1].clientY - pts[0].clientY;
    const now = { n, cx, cy, d: Math.hypot(dx, dy), a: Math.atan2(dy, dx) }, was = this._touch;
    this._touch = now;
    if (!was || was.n !== n) { now.d0 = now.d; now.a0 = now.a; return; }
    // Two fingers dragged never keep quite the same spread or angle: a pinch counts once they
    // have spread or closed by a tenth, a twist once they have turned 8 degrees, and from then
    // until a finger lifts. Until then the spread and the angle are taken as unchanged.
    now.d0 = was.d0; now.a0 = was.a0;
    now.pinch = was.pinch || Math.abs(Math.log(now.d / (now.d0 || now.d))) > 0.1;
    now.twist = was.twist || Math.abs(Math.atan2(Math.sin(now.a - now.a0), Math.cos(now.a - now.a0))) > 0.14;
    const move = touchMove({ ...was, d: was.pinch ? was.d : 100, a: was.twist ? was.a : 0 }, { ...now, d: was.pinch ? now.d : 100, a: was.twist ? now.a : 0 }, fr.yaw, fr.pitch, this._height());
    fr.yaw += move.yaw;
    fr.pos.x += move.x; fr.pos.y += move.y; fr.pos.z += move.z;
  }

  /** How high the free camera is above the land under it (above the rails' level where there is no land to ask). */
  _height() {
    const p = this.free.pos;
    return p.y - (this.ground ? this.ground.at(p.x, p.z, this._g || (this._g = {})).y : 0);
  }

  toggleAttached() { this.free.attached = !this.free.attached; this.free.lastPos = null; return this.free.attached; }

  _drag(e) {
    const prev = this._pointers.get(e.pointerId);
    if (!prev) return;
    this._pointers.set(e.pointerId, e);
    if (this.mode === 'free' && this._pointers.size >= 2) { this._gesture(); return; }
    if (this._pointers.size === 2) {               // pinch to zoom
      const [a, b] = [...this._pointers.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (this._pinch) this._zoom(this._pinch / d);
      this._pinch = d;
      return;
    }
    const dx = e.clientX - prev.clientX, dy = e.clientY - prev.clientY;
    if (this.mode === 'orbit') {
      this.orbit.yaw -= dx * 0.006;
      this.orbit.pitch = THREE.MathUtils.clamp(this.orbit.pitch + dy * 0.005, -0.05, 1.45);
    } else if (this.mode === 'free') {
      this.free.yaw -= dx * 0.004;
      this.free.pitch = THREE.MathUtils.clamp(this.free.pitch - dy * 0.004, -1.5, 1.5);
    } else if (this.mode === 'cab' || this.mode === 'walk') {   // look round from the footplate, or from the path
      this.pan.yaw -= dx * 0.004;
      this.pan.pitch -= dy * 0.004;
    } else if (this.mode !== 'trackside') {        // swing the camera round the train
      this.pan.yaw -= dx * 0.006;
      this.pan.pitch += dy * 0.005;
    }
  }

  /** Keys, gamepad and 3D mouse: push sideways or twist to swing round, up/tilt to rise, forward to close in. */
  _steer(dt) {
    const m = input.read(), k = (m.fast ? 2.5 : 1) * dt;
    const yaw = (m.x - m.yaw) * 1.2 * k, pitch = (m.y - m.pitch) * 0.9 * k, zoom = Math.exp(-m.z * 1.2 * k);
    if (this.mode === 'orbit') {
      this.orbit.yaw += yaw;
      this.orbit.pitch = THREE.MathUtils.clamp(this.orbit.pitch + pitch, -0.05, 1.45);
    } else if (this.mode === 'cab') {
      this.pan.yaw += (m.yaw - m.x) * 1.2 * k;
      this.pan.pitch += (m.pitch + m.y) * 0.9 * k;
    } else if (this.mode !== 'trackside') {
      this.pan.yaw += yaw;
      this.pan.pitch += pitch;
    }
    if (zoom !== 1) this._zoom(zoom);
  }

  /** Turn `v` (camera minus subject, or the reverse in the cab) by the player's pan, in place. */
  _panned(v, minPitch, maxPitch) {
    const p = this.pan, d = v.length();
    const basePitch = Math.asin(THREE.MathUtils.clamp(v.y / d, -1, 1));
    // Clamp the stored pan, not just the result, so the camera turns back as soon as the drag does.
    p.pitch = THREE.MathUtils.clamp(p.pitch, Math.min(minPitch, basePitch) - basePitch, maxPitch - basePitch);
    const yaw = Math.atan2(v.x, v.z) + p.yaw, pitch = basePitch + p.pitch;
    return v.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d * p.zoom);
  }

  _zoom(k) {
    if (this.mode === 'orbit') this.orbit.dist = THREE.MathUtils.clamp(this.orbit.dist * k, 6, 400);
    else if (this.mode !== 'free' && this.mode !== 'cab' && this.mode !== 'trackside') {
      this.pan.zoom = THREE.MathUtils.clamp(this.pan.zoom * k, 0.25, 8);
    } else if (this.mode !== 'free') {
      this.camera.fov = THREE.MathUtils.clamp(this.camera.fov * k, 12, 80);
      this.camera.updateProjectionMatrix();
    }
  }

  _free(dt, lead, heading) {
    const fr = this.free;
    if (fr.attached && fr.lastPos) {               // ride along: follow the train's motion and turning
      const dh = heading - fr.lastHeading;
      fr.pos.sub(fr.lastPos).applyAxisAngle(UP, dh).add(lead.position);
      fr.yaw += dh;
    }
    fr.lastPos = (fr.lastPos || v3()).copy(lead.position);
    fr.lastHeading = heading;
    const m = input.read();
    fr.yaw += m.yaw * 1.4 * dt;
    fr.pitch = THREE.MathUtils.clamp(fr.pitch + m.pitch * 1.2 * dt, -1.5, 1.5);
    this.camera.rotation.set(fr.pitch, fr.yaw, 0, 'YXZ');
    // Sprinting (X to stay in it, Shift for as long as it is held; both together is a walk again)
    // goes faster the higher the camera is, up to four times at 160 m: a long way is soon covered from high up.
    const high = this.ground ? THREE.MathUtils.clamp((fr.pos.y - this.ground.at(fr.pos.x, fr.pos.z, this._g || (this._g = {})).y) / 40, 1, 4) : 1;
    const speed = settings.fly * (this.sprint !== m.fast ? settings.sprint * high : 1) * dt;
    fr.pos.add(v3(m.x, 0, -m.z).multiplyScalar(speed).applyQuaternion(this.camera.quaternion));
    fr.pos.y += m.y * speed;
    this.camera.position.copy(fr.pos);
    this._aboveGround();
  }

  /**
   * Walking a footpath: a stroll at 1.4 m/s by itself, brisker with the forward key (and with
   * sprint), the other way after the back key; drag to look round. At the end of a path the walk
   * goes on along any other path that passes within 20 m, and otherwise turns round.
   */
  _walk(dt) {
    const k = this.walk, m = input.read();
    let pts = this.ways[k.way].points;
    if (m.z < -0.5) { if (!k.turned) { k.dir = -k.dir; k.turned = true; } } else k.turned = false;
    const pace = 1.4 * (1 + 2 * Math.max(0, m.z)) * (this.sprint !== m.fast ? 4 : 1);
    k.at += k.dir * pace * dt / 2;                 // (a path's points are 2 m apart)
    if (k.at <= 0 || k.at >= pts.length - 1) {
      const end = pts[k.at <= 0 ? 0 : pts.length - 1];
      let best = 400, to = null;
      this.ways.forEach((w, n) => { if (n !== k.way) w.points.forEach((p, i) => { const d = (p.x - end.x) ** 2 + (p.z - end.z) ** 2; if (d < best) { best = d; to = { way: n, at: i }; } }); });
      if (to) { Object.assign(k, to); pts = this.ways[k.way].points; k.dir = k.at > pts.length / 2 ? -1 : 1; }
      else { k.dir = -k.dir; k.at = THREE.MathUtils.clamp(k.at, 0, pts.length - 1); }
    }
    const i = THREE.MathUtils.clamp(Math.floor(k.at), 0, pts.length - 2), t = k.at - i, a = pts[i], b = pts[i + 1];
    const ahead = pts[THREE.MathUtils.clamp(i + 3 * k.dir + (k.dir > 0 ? 1 : 0), 0, pts.length - 1)];
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    const want = Math.atan2(-(ahead.x - x), -(ahead.z - z));
    if (k.yaw === null) k.yaw = want;
    else if (Math.hypot(ahead.x - x, ahead.z - z) > 0.5) k.yaw += Math.atan2(Math.sin(want - k.yaw), Math.cos(want - k.yaw)) * (1 - Math.exp(-dt * 2.5));
    this.pan.yaw += m.yaw * 1.4 * dt;
    this.pan.pitch = THREE.MathUtils.clamp(this.pan.pitch + m.pitch * 1.2 * dt, -1.2, 1.2);
    this.camera.position.set(x, y + 1.65, z);
    this.camera.rotation.set(this.pan.pitch, k.yaw + this.pan.yaw, 0, 'YXZ');
  }

  /**
   * Keep the camera out of the earth: above the ground (over a tunnel, above the hill) unless it is
   * inside the bore with the train, or in the hollow of a mine (`rig.mines`, set by src/main.js).
   */
  _aboveGround() {
    if (!this.ground) return;
    const p = this.camera.position;
    if (this.mines?.at(p)) return;
    const g = this.ground.at(p.x, p.z, this._g || (this._g = {}));
    if (g.tunnel && !this.ground.mineAt(p.x, p.z) && g.dist < 3 && p.y < g.y + 6) return;
    const floor = (g.under ? g.top : g.y) + 1.2;
    if (p.y < floor) p.y = floor;
  }

  update(dt) {
    const { train, camera, want, look, f } = this;
    const lead = train.lead, len = lead.userData.length;
    const fwd = v3(1, 0, 0).applyQuaternion(lead.quaternion);
    const side = v3(0, 0, 1).applyQuaternion(lead.quaternion);
    const heading = Math.atan2(fwd.x, fwd.z);
    if (this.mode === 'free') { this._free(dt, lead, heading); return; }
    if (this.mode === 'walk') { this._walk(dt); return; }
    this._steer(dt);

    let ease = 1 - Math.exp(-dt * 3), lookEase = 1 - Math.exp(-dt * 6);
    switch (this.mode) {
      case 'cab':
        want.copy(lead.position).addScaledVector(fwd, len / 2 + 0.5).add(v3(0, 2.9, 0));
        look.copy(want).add(this._panned(v3().copy(fwd).multiplyScalar(60).add(v3(0, -4, 0)), -1, 1));
        ease = lookEase = 1;
        break;
      case 'front':                                  // ahead of the engine, watching it come on
        want.copy(lead.position).addScaledVector(fwd, len / 2 + 24).addScaledVector(side, 6).add(v3(0, 3, 0));
        look.copy(lead.position).addScaledVector(fwd, len * 0.3).add(v3(0, 2.4, 0));
        break;
      case 'tail': {                                 // behind the last vehicle, looking up the train
        const last = train.vehicles.at(-1), back = v3(-1, 0, 0).applyQuaternion(last.quaternion);
        want.copy(last.position).addScaledVector(back, last.userData.length / 2 + 9)
          .addScaledVector(v3(0, 0, 1).applyQuaternion(last.quaternion), 4.5).add(v3(0, 4.6, 0));
        look.copy(last.position).addScaledVector(back, -train.length * 0.35).add(v3(0, 2.2, 0));
        break;
      }
      case 'circle': {                               // drifts slowly round the whole train
        this.circle += dt * 0.11;
        train.frameAt(train.s - train.length / 2, f);
        const r = Math.max(42, train.length * 0.55), a = heading + this.circle;
        look.copy(f.pos).add(v3(0, 2.5, 0));
        want.copy(look).add(v3(Math.sin(a) * r, r * 0.3, Math.cos(a) * r));
        break;
      }
      case 'side':
        train.frameAt(train.s - train.length * 0.3, f);
        want.copy(f.pos).addScaledVector(f.side, 34).add(v3(0, 5, 0));
        look.copy(f.pos).add(v3(0, 2.5, 0));
        break;
      case 'wheels':                                 // low beside the running gear
        want.copy(lead.position).addScaledVector(side, -4.6).addScaledVector(fwd, len * 0.42).add(v3(0, 1.0, 0));
        look.copy(lead.position).addScaledVector(fwd, len * 0.1).add(v3(0, 1.3, 0));
        ease = lookEase = 1;
        break;
      case 'heli':
        want.copy(lead.position).addScaledVector(fwd, -train.length * 0.5 - 70).addScaledVector(side, 40).add(v3(0, 70, 0));
        look.copy(lead.position).addScaledVector(fwd, -train.length * 0.4);
        break;
      case 'orbit': {
        const o = this.orbit, a = heading + o.yaw;
        const mid = v3().copy(lead.position).addScaledVector(fwd, -len * 0.1).add(v3(0, 2, 0));
        want.copy(mid).add(v3(Math.sin(a) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(a) * Math.cos(o.pitch)).multiplyScalar(o.dist));
        look.copy(mid);
        ease = lookEase = 1;
        break;
      }
      case 'trackside':
        // Stand beside the line ahead of the train and watch it pass; move on once it has gone.
        if (!this.spot || train.s - train.length - this.spot.s > 120 || this.spot.s - train.s > 400) {
          const s = train.s + 150;
          train.frameAt(s, f);
          const sgn = Math.sin(s * 0.013) > 0 ? 1 : -1;
          this.spot = { s, pos: f.pos.clone().addScaledVector(f.side, sgn * 13).add(v3(0, 2.2, 0)) };
          this.snap = true;
        }
        want.copy(this.spot.pos);
        look.copy(lead.position).add(v3(0, 2, 0));
        break;
      default:                                       // chase
        want.copy(lead.position).addScaledVector(fwd, -len / 2 - 14).addScaledVector(side, 15).add(v3(0, 7, 0));
        look.copy(lead.position).addScaledVector(fwd, 12).add(v3(0, 2, 0));
    }
    // In a mine every view but the cab goes into the gallery, ahead of the train or behind it (src/mine.js).
    // In a tunnel the views from close in front and beside the wheels go into the bore ahead
    // of the engine and watch it come on; the others keep following from above the hill.
    const under = this.mode !== 'cab' && this.ground ? this.ground.at(lead.position.x, lead.position.z, this._g || (this._g = {})) : null;
    const mine = this.mines?.at(lead.position), way = mine ? viewIn(this.mode) : 'own';
    const bored = way !== 'own' ? boredAt(train, way).to : !!under?.tunnel && ['front', 'wheels'].includes(this.mode);   // (which end is watched, in a mine)
    if (way !== 'own') {
      train.frameAt(boredAt(train, way).s, f);
      const roof = mine.field.roof(f.pos.x, f.pos.z) || Infinity;          // (none where it stands outside the mouth)
      want.copy(f.pos).add(v3(0, Math.min(MINE.eye, roof - 1), 0));
      const end = bored === 'tail' ? train.vehicles.at(-1) : lead;
      look.set(bored === 'tail' ? -1 : 1, 0, 0).applyQuaternion(end.quaternion).multiplyScalar(end.userData.length * 0.3).add(end.position).add(v3(0, 2.6, 0));
    } else if (bored) {
      train.frameAt(train.s + 18, f);
      want.copy(f.pos).add(v3(0, 3.1, 0));
      look.copy(lead.position).addScaledVector(fwd, len * 0.3).add(v3(0, 2.6, 0));
    } else if (under?.tunnel) { want.y = Math.max(want.y, under.top + 14); look.y = Math.max(look.y, under.top); }   // watch the hill over the engine
    if (bored !== this.bored) { this.bored = bored; this.snap = this.snap || bored; }
    if (this.snap) { this.posNow.copy(want); this.lookNow.copy(look); this.snap = false; }
    else { this.posNow.lerp(want, ease); this.lookNow.lerp(look, lookEase); }
    camera.position.copy(this.posNow);
    // The follow motion is eased; the player's pan is applied on top so it responds at once.
    if (!bored && !['cab', 'trackside', 'orbit'].includes(this.mode)) {
      camera.position.sub(this.lookNow);
      this._panned(camera.position, 0.03, 1.45).add(this.lookNow);
    }
    this._aboveGround();
    camera.lookAt(this.lookNow);
  }
}
