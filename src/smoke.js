// Exhaust: soft round puffs drawn as points that rise, spread and fade. One pool serves every
// vehicle; when it is full the oldest puff is reused.
import * as THREE from 'three';

const UP_DRAG = 0.6;          // how quickly a puff loses its own speed, per second
const WIND = new THREE.Vector3(1.6, 0, 0.9);

export class Smoke {
  constructor(max = 700) {
    this.max = max;
    this.next = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.look = new Float32Array(max * 3);     // size (m), opacity, shade
    this.age = new Float32Array(max).fill(1e9);
    this.life = new Float32Array(max).fill(1);
    this.size0 = new Float32Array(max);
    this.size1 = new Float32Array(max);
    this.alpha0 = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('look', new THREE.BufferAttribute(this.look, 3));
    this.uniforms = { halfHeight: { value: 360 }, light: { value: 1 } };   // light: how bright the day is (src/main.js)
    this.object = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec3 look;
        uniform float halfHeight;
        varying vec2 vLook;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = look.x * projectionMatrix[1][1] * halfHeight / max(-mv.z, 0.1);
          vLook = look.yz;
        }`,
      fragmentShader: `
        varying vec2 vLook;
        uniform float light;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.15, d) * vLook.x;
          if (a < 0.004) discard;
          // a little darker underneath, so a plume reads as lit from above
          gl_FragColor = vec4(vec3(vLook.y) * light * (0.86 + 0.14 * (1.0 - gl_PointCoord.y)), a);
        }`,
    }));
    this.object.frustumCulled = false;
    this.object.renderOrder = 10;
  }

  /** One puff: where it starts, its velocity (m/s), start and end size (m), life (s), opacity, shade 0..1. */
  emit(p, v, size0, size1, life, alpha, shade) {
    const i = this.next; this.next = (i + 1) % this.max;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.age[i] = 0; this.life[i] = life;
    this.size0[i] = size0; this.size1[i] = size1; this.alpha0[i] = alpha;
    this.look[i * 3 + 2] = shade;
  }

  update(dt, renderer) {
    const { pos, vel, look, age, life } = this;
    const keep = Math.exp(-UP_DRAG * dt);
    for (let i = 0; i < this.max; i++) {
      if (age[i] >= life[i]) { look[i * 3 + 1] = 0; continue; }
      age[i] += dt;
      const t = Math.min(age[i] / life[i], 1), j = i * 3;
      vel[j] = (vel[j] - WIND.x) * keep + WIND.x;
      vel[j + 1] = vel[j + 1] * keep + 0.5 * dt;              // still drifting up when its push is spent
      vel[j + 2] = (vel[j + 2] - WIND.z) * keep + WIND.z;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      look[j] = this.size0[i] + (this.size1[i] - this.size0[i]) * Math.sqrt(t);
      look[j + 1] = this.alpha0[i] * (1 - t) * Math.min(1, age[i] * 12);
    }
    this.object.geometry.attributes.position.needsUpdate = true;
    this.object.geometry.attributes.look.needsUpdate = true;
    this.uniforms.halfHeight.value = renderer.domElement.height / 2;
  }
}
