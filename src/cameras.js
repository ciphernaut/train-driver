// Camera modes. Follow modes are tied to the train; "orbit" is steered by drag/pinch around it;
// "free" flies anywhere, and can be attached so it is carried along with the train.
import * as THREE from 'three';
import { frameAt } from './world.js';
import * as input from './input.js';

export const MODES = [
  { id: 'chase', label: 'Chase' },
  { id: 'cab', label: 'Cab' },
  { id: 'trackside', label: 'Trackside' },
  { id: 'side', label: 'Side-on' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'heli', label: 'Helicopter' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'free', label: 'Free' },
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
    this.want = v3(); this.look = v3(); this.lookNow = v3(); this.f = {};
    this._pointers = new Map();
    this._pinch = 0;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', e => { this._pointers.set(e.pointerId, e); dom.setPointerCapture(e.pointerId); });
    const up = e => { this._pointers.delete(e.pointerId); this._pinch = 0; };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('pointermove', e => this._drag(e));
    dom.addEventListener('wheel', e => { this._zoom(Math.exp(e.deltaY * 0.001)); e.preventDefault(); }, { passive: false });
  }

  setMode(id) {
    if (!MODES.some(m => m.id === id)) return;
    if (id === 'free' && this.mode !== 'free') {   // start flying from wherever we are looking now
      const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      Object.assign(this.free, { yaw: e.y, pitch: e.x, lastPos: null });
      this.free.pos.copy(this.camera.position);
    }
    this.mode = id; this.snap = true; this.spot = null;
  }

  cycle(step) {
    const i = MODES.findIndex(m => m.id === this.mode);
    this.setMode(MODES[(i + step + MODES.length) % MODES.length].id);
  }

  toggleAttached() { this.free.attached = !this.free.attached; this.free.lastPos = null; return this.free.attached; }

  _drag(e) {
    const prev = this._pointers.get(e.pointerId);
    if (!prev) return;
    this._pointers.set(e.pointerId, e);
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
    }
  }

  _zoom(k) {
    if (this.mode === 'orbit') this.orbit.dist = THREE.MathUtils.clamp(this.orbit.dist * k, 6, 400);
    else if (this.mode !== 'free') {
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
    const speed = (m.fast ? 120 : 25) * dt;
    fr.pos.add(v3(m.x, 0, -m.z).multiplyScalar(speed).applyQuaternion(this.camera.quaternion));
    fr.pos.y += m.y * speed;
    this.camera.position.copy(fr.pos);
  }

  update(dt) {
    const { train, camera, want, look, f } = this;
    const lead = train.lead, len = lead.userData.length;
    const fwd = v3(1, 0, 0).applyQuaternion(lead.quaternion);
    const side = v3(0, 0, 1).applyQuaternion(lead.quaternion);
    const heading = Math.atan2(fwd.x, fwd.z);
    if (this.mode === 'free') { this._free(dt, lead, heading); return; }

    let ease = 1 - Math.exp(-dt * 3), lookEase = 1 - Math.exp(-dt * 6);
    switch (this.mode) {
      case 'cab':
        want.copy(lead.position).addScaledVector(fwd, len / 2 + 0.5).add(v3(0, 2.9, 0));
        look.copy(want).addScaledVector(fwd, 60).add(v3(0, -4, 0));
        ease = lookEase = 1;
        break;
      case 'side':
        frameAt(this.track, train.s - train.length * 0.3, f);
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
          frameAt(this.track, s, f);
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
    if (this.snap) { camera.position.copy(want); this.lookNow.copy(look); this.snap = false; }
    else { camera.position.lerp(want, ease); this.lookNow.lerp(look, lookEase); }
    camera.lookAt(this.lookNow);
  }
}
