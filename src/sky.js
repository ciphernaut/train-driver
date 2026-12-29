// Draws the time of day that src/daylight.js works out: the sky (the fair-weather photograph
// by day, fading into a painted dusk and a starry night), the sun or moon and the light from
// the sky, the haze, and lamps and fires turned up as it gets dark.
import * as THREE from 'three';
import { lampState, lampPlan, glowFade, glareSize, KINDS, SCENE_BEAMS, SINGLE_MODE_BEAMS } from './lamps.js';

const DOME_M = 3600;          // inside the camera's far plane (4000)
// How much brighter a glowing material is in full dark than by day, by the name the pack
// writer gives it (generators/pack.mjs); anything else that glows gets OTHER.
const TURN_UP = { 'Lamp glass': 7, Molten: 2.2 }, OTHER = 2.5;
const WINDOWS = 0xffc070, WINDOWS_LIT = 0.55;   // plain 'Glass' is lit from inside once it is half dark
// Fire: whatever is made of the pack writer's 'Molten' gets a soft glow round it at dark, and
// the few fires nearest the camera light what stands about them.
const FIRE = 0xff7a28, FIRES_MAX = 300, FIRE_LAMPS = 3, FIRE_SMALLEST_M = 0.15;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, 'rgba(255,255,255,1)'); fill.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  fill.addColorStop(0.6, 'rgba(255,255,255,0.1)'); fill.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Pack +Z is vehicle +X. Both the sprite and the spot start on the lens.
function lampPlace(p, [x, y, z]) {
  return p.set(z, y, -x);
}

function flicker(kind, t) {
  if (kind === 'none') return 1;
  const arc = kind === 'arc';
  if (!arc) t /= 4;
  const dip = 0.08 - 0.05 * Math.sin(t * 31) - 0.03 * Math.sin(t * 73 + 1);
  return 1 - (arc ? dip : dip / 3);
}

function lampMount(v, truck) {
  if (!truck || v.userData.far?.visible) return v;
  return v.userData.trucks.find(tr => tr.name === truck).lampFrame;
}

function fitLamps(vehicles, mode, look) {
  const cars = vehicles.map(v => ({ lamps: v.userData.lampSpec, lengthM: v.userData.length }));
  const { glows, beams, tail } = lampPlan(cars, { mode });
  const sprites = [];
  function add({ vehicle, truck, at, sizeM, colour, power, level }, rear) {
    const material = look.clone();
    material.color.set(colour);
    const sprite = new THREE.Sprite(material);
    lampPlace(sprite.position, at);
    sprite.scale.set(3 * sizeM, 3 * sizeM, 1);
    sprite.raycast = () => {};
    const v = vehicles[vehicle];
    lampMount(v, truck).add(sprite);
    const strength = rear ? 1 / 3 : power / KINDS.oil.power;
    sprites.push({ sprite, level, rear, v, truck, sizeM, strength });
  }
  for (const glow of glows) add(glow, false);
  if (tail) add({ ...tail, colour: '#ff2a1a', level: 1 }, true);
  const single = mode === 'one' ? beams[0] : lampPlan(cars, { mode: 'one' }).beams[0];
  return { vehicles: vehicles.slice(), mode, sprites, beams, single };
}

// Keep each incumbent until a particular challenger has stayed closer for a second.
// A vacancy (including a train going dark) is filled immediately.
function spareBeams(previous, candidates, count, now) {
  if (!count || !candidates.length) return [];
  const nearest = (a, b) => a.distance - b.distance;
  candidates.sort(nearest);
  const held = previous.filter(h => candidates.includes(h.fit))
    .sort((a, b) => nearest(a.fit, b.fit)).slice(0, count);
  for (const h of held) {
    for (const fit of h.since.keys()) {
      if (!candidates.includes(fit) || fit.distance >= h.fit.distance) h.since.delete(fit);
    }
  }
  for (const fit of candidates) {
    if (held.some(h => h.fit === fit)) continue;
    if (held.length < count) {
      held.push({ fit, since: new Map() });
      continue;
    }
    let replace;
    for (const h of held) {
      if (fit.distance >= h.fit.distance) continue;
      if (!h.since.has(fit)) h.since.set(fit, now);
      if (now - h.since.get(fit) >= 1 && (!replace || h.fit.distance > replace.fit.distance)) replace = h;
    }
    if (replace) {
      replace.fit = fit;
      replace.since.clear();
    }
  }
  return held;
}

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.hemi = new THREE.HemisphereLight(0xdcebff, 0x7d8a5c, 0.9);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
    this.sun.shadow.bias = -0.0004;
    scene.add(this.hemi, this.sun, this.sun.target);
    this.dir = new THREE.Vector3(0.55, 0.62, 0.35).normalize();
    this.glowing = [];
    this.dark = 0;
    this.fires = [];
    this.fireLook = new THREE.SpriteMaterial({ map: glowTexture(), color: FIRE, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, opacity: 0 });
    // Only a change of setting changes the light count. Dusk changes intensity alone.
    this.beamMode = 'each';
    this.beams = Array.from({ length: SCENE_BEAMS }, () => {
      const spot = new THREE.SpotLight(0xffffff, 0, 140, 0.38, 0.7, 0.75);
      scene.add(spot, spot.target);
      return spot;
    });
    this.finishes = new WeakMap();
    this.dimmed = new Map();
    this.fitted = new Map();
    this.spares = [];
    this.lamps = [];
    for (let i = 0; i < FIRE_LAMPS; i++) { const l = new THREE.PointLight(FIRE, 0, 90, 1.6); this.lamps.push(l); scene.add(l); }
    this.t = 0; this.pickT = 0;
    this.uniforms = {
      map: { value: null }, sky: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) },
      horizon: { value: new THREE.Color(0xc3d3e0) }, zenith: { value: new THREE.Color(0x6a9ad8) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunGlow: { value: new THREE.Color(0, 0, 0) }, stars: { value: 0 },
      moonDir: { value: new THREE.Vector3(0, 1, 0) }, moon: { value: 0 }, drift: { value: 0 },
    };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_M, 48, 24), new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D map;
        uniform float sky, stars;
        uniform vec3 tint, horizon, zenith, sunDir, sunGlow, moonDir;
        uniform float moon, drift;
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          vec2 uv = vec2(fract(atan(d.z, d.x) * 0.15915494 + 0.5 + drift), asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
          vec3 photo = texture2D(map, uv).rgb * tint;
          float up = max(d.y, 0.0);
          vec3 paint = mix(horizon, zenith, pow(up, 0.45));
          // the glow over where the sun went down: wide along the horizon, low in the sky
          vec2 along = normalize(d.xz + 1e-5), sunFlat = normalize(sunDir.xz + 1e-5);
          float toward = max(dot(along, sunFlat), 0.0);
          paint += sunGlow * pow(toward, 3.0) * exp(-up * 5.0);
          // stars: one in a few hundred cells of the sky, none near the horizon
          vec3 cell = d * 170.0, id = floor(cell);
          float h = hash(id), star = step(0.994, h) * smoothstep(0.35, 0.0, length(fract(cell) - 0.5));
          paint += vec3(0.9, 0.95, 1.0) * star * stars * (0.4 + 2.2 * fract(h * 91.7)) * smoothstep(0.02, 0.25, d.y);
          // the moon: a pale disc, a little darker towards one limb, with a soft halo
          float md = distance(d, moonDir);
          paint += moon * (vec3(1.0, 0.97, 0.88) * smoothstep(0.027, 0.024, md) * (2.2 - 22.0 * distance(d, normalize(moonDir + vec3(0.012, 0.006, 0.0))))
            + vec3(0.35, 0.42, 0.6) * 0.25 * exp(-md * 14.0));
          gl_FragColor = vec4(photo * sky + paint * (1.0 - sky), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.renderOrder = -1000;
    this.dome.frustumCulled = false;
    this.dome.visible = false;
  }

  /** The photograph of the day sky (an equirectangular HDR texture), once it has loaded. */
  setPhoto(tex) {
    this.uniforms.map.value = tex;
    this.scene.background = null;
    this.scene.environment = tex;
    this.scene.add(this.dome);
    this.dome.visible = true;
  }

  /**
   * Find the materials that glow, under `root`, so they can be turned up at dark. Call again
   * when models have been added. Signal and point lamps set their own brightness and have no
   * name, which is how they are left alone.
   */
  collect(root) {
    const seen = new Set(this.glowing.map(g => g.material));
    root.traverse(o => {
      for (const m of [].concat(o.material || [])) {
        // (What says itself how bright it is lit at dark, `userData.lit`: the engine shed's windows and pools of light.)
        if (!seen.has(m) && m.userData.lit > 0) {
          seen.add(m); this.fresh = true;
          this.glowing.push({ material: m, base: 0, by: 1, lit: m.userData.lit });
          continue;
        }
        if (seen.has(m) || !m.name || !m.emissive) continue;
        if (m.name === 'Glass' && m.emissive.getHex() === 0) {
          seen.add(m); this.fresh = true;
          m.emissive.setHex(WINDOWS); m.emissiveIntensity = 0;
          this.glowing.push({ material: m, base: 0, by: 1, lit: WINDOWS_LIT });
          continue;
        }
        if (m.emissive.getHex() === 0) continue;
        seen.add(m); this.fresh = true;
        this.glowing.push({ material: m, base: m.emissiveIntensity, by: TURN_UP[m.name] || OTHER, lit: 0 });
      }
      if (o.isMesh && !o.userData.fire && [].concat(o.material).some(m => m.name === 'Molten')) this._fire(o);
    });
  }

  // A glow round one mesh of molten stuff (or each copy of it), riding with it wherever it goes.
  _fire(mesh) {
    mesh.userData.fire = true;
    const geo = mesh.geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const { center, radius } = geo.boundingSphere, copies = mesh.isInstancedMesh ? Math.min(mesh.count, 64) : 1, m = new THREE.Matrix4();
    for (let i = 0; i < copies && this.fires.length < FIRES_MAX; i++) {
      const at = center.clone();
      let r = radius;
      if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, m); at.applyMatrix4(m); r *= m.getMaxScaleOnAxis(); }
      if (r < FIRE_SMALLEST_M) return;
      const glow = new THREE.Sprite(this.fireLook), size = Math.min(14, Math.max(2.5, r * 3.2));
      glow.position.copy(at); glow.scale.set(size, size, 1);
      glow.userData.sizeM = Math.min(4, Math.max(0.5, r));
      glow.raycast = () => {};
      mesh.add(glow);
      this.fires.push(glow);
    }
  }

  _shine(fit, beams, start, shine) {
    let previousMount;
    beams.forEach(({ vehicle, truck, at, reachM, colour, power, flicker: kind }, i) => {
      const spot = this.beams[start + i], v = lampMount(fit.vehicles[vehicle], truck);
      if (v !== previousMount) {
        v.updateWorldMatrix(true, false);
        previousMount = v;
      }
      const from = lampPlace(spot.position, at);
      spot.target.position.set(from.x + reachM * 0.45, 0, from.z);
      from.applyMatrix4(v.matrixWorld);
      spot.target.position.applyMatrix4(v.matrixWorld);
      spot.target.updateMatrixWorld();
      spot.distance = reachM;
      spot.color.set(colour);
      spot.intensity = power * shine * flicker(kind, this.t);
    });
  }

  setBeams(mode) {
    if (this.beamMode === mode) return;
    this.beamMode = mode;
    this.beams.forEach((spot, i) => { spot.visible = mode !== 'one' || i < SINGLE_MODE_BEAMS; spot.intensity = 0; });
  }

  // Keep the pack's shared originals on the clock. Private, unnamed copies stay
  // out of collect(), including on the simplified model. Cache them across visits.
  _lighting(v, state) {
    const previous = this.dimmed.get(v) ?? 'lit';
    // Train.update writes these private faces each step. Mask the result without
    // changing the machine, and restore it even if no step has elapsed.
    if (v.userData.glows && (state === 'dark' || previous === 'dark')) {
      for (const g of v.userData.glows) for (const mesh of g.meshes) {
        for (const m of [].concat(mesh.material)) m.emissiveIntensity = state === 'dark' ? 0 : g.level;
      }
    }
    if (previous === state) return;
    let parts = this.finishes.get(v);
    if (!parts) {
      parts = [];
      const copies = new Map();
      const unlit = m => {
        if (!m.name || !m.emissive || (m.name !== 'Glass' && !m.emissive.getHex())) return m;
        if (!copies.has(m)) {
          const copy = m.clone();
          copy.name = '';
          copy.emissiveIntensity = 0;
          copies.set(m, copy);
        }
        return copies.get(m);
      };
      v.traverse(mesh => {
        if (!mesh.isMesh) return;
        const lit = mesh.material, list = [].concat(lit);
        const dark = list.map(unlit);
        if (dark.every((m, i) => m === list[i])) return;
        const cab = list.map((m, i) => m.name === 'Lamp glass' ? dark[i] : m);
        parts.push({ mesh, lit, dark: Array.isArray(lit) ? dark : dark[0], cab: Array.isArray(lit) ? cab : cab[0] });
      });
      this.finishes.set(v, parts);
    }
    for (const part of parts) {
      part.mesh.material = part[state];
      if (part.mesh.userData.fire) for (const s of part.mesh.children) {
        if (s.material === this.fireLook) s.visible = state !== 'dark';
      }
    }
    if (state === 'lit') this.dimmed.delete(v);
    else this.dimmed.set(v, state);
    this.pickT = 0;
    this.lit?.forEach(({ fire }, i) => { if (!fire.visible) this.lamps[i].intensity = 0; });
  }

  /** Apply the lighting state to each consist, then share out the spots. */
  trainLamps(trains, mine, camera, shed = []) {
    for (const spot of this.beams) spot.intensity = 0;
    // The train the player is with may not be in the list yet (an engine still on shed): it is lit all the same.
    const lit = mine && !trains.includes(mine) ? [...trains, mine] : trains;
    // A shed engine leaves this list when the yard hands it to the line.
    const pending = new Set(this.dimmed.keys());
    const apply = (t, onShed) => {
      const state = lampState({
        waiting: t.waits && !t.hasDriven, followed: t === mine, onShed,
        derailed: t.derailed, lampsOut: t.lampsOut,
      });
      for (const v of t.vehicles) {
        pending.delete(v);
        this._lighting(v, state);
      }
      return state;
    };
    for (const { train } of shed) if (train !== mine) apply(train, true);
    // Consists can change in place. Release the old materials even when a train
    // goes on shed and we never visit its vehicles again.
    for (const [t, fit] of this.fitted) {
      if (lit.includes(t) && fit.mode === this.beamMode && fit.vehicles.length === t.vehicles.length
          && fit.vehicles.every((v, i) => v === t.vehicles[i])) continue;
      for (const { sprite } of fit.sprites) {
        sprite.removeFromParent();
        sprite.material.dispose();
      }
      this.fitted.delete(t);
    }

    const shine = this.dark < 0.08 ? 0 : Math.min(1, this.dark * 1.6);
    const candidates = [];
    let used = 0;
    const eye = this._eye ??= new THREE.Vector3();
    for (const t of lit) {
      const light = apply(t, false) === 'lit' ? shine : 0;
      let fit = this.fitted.get(t);
      if (!fit) {
        if (!light) continue;
        fit = fitLamps(t.vehicles, this.beamMode, this.fireLook);
        this.fitted.set(t, fit);
      }
      for (const { sprite, level, rear, v, truck, sizeM, strength } of fit.sprites) {
        if (truck) {
          const mount = lampMount(v, truck);
          if (sprite.parent !== mount) mount.add(sprite);
        }
        let opacity = light * level;
        if (opacity && camera) {
          sprite.parent.worldToLocal(eye.copy(camera.position)).sub(sprite.position);
          const distance = eye.length(), size = glareSize(sizeM, distance);
          sprite.scale.set(size, size, 1);
          const far = THREE.MathUtils.smoothstep(distance, 40, 150);
          opacity *= 1 + far * (strength - 1);
          if (!rear) opacity *= glowFade(eye.normalize().x);
        }
        sprite.material.opacity = opacity;
        sprite.visible = opacity > 0;
      }
      if (!light || !fit.single) continue;
      if (t === mine) {
        this._shine(fit, fit.beams, 0, shine);
        used = fit.beams.length;
      } else if (camera) {
        fit.distance = t.vehicles[0].getWorldPosition(eye).distanceTo(camera.position);
        if (fit.distance <= 400) candidates.push(fit);
      }
    }
    // A coach set down by a dark train rejoins the ordinary lighting clock.
    for (const v of pending) this._lighting(v, 'lit');
    // In single mode the first spot stays reserved even when the player is dark.
    const single = this.beamMode === 'one';
    if (single) used = 1;
    this.spares = spareBeams(this.spares, candidates, (single ? SINGLE_MODE_BEAMS : SCENE_BEAMS) - used, this.t);
    for (const { fit } of this.spares) this._shine(fit, [fit.single], used++, shine);

    let seenHalos = null;
    const touch = s => { (seenHalos ??= new Set()).add(s); };
    for (const t of lit) t.vehicles.forEach(v => {
      // A pack's machine-lit glow may carry a halo: one private soft sprite on each of the
      // glow's meshes, turned down by the clock and hidden with the full model. Visited even by day so noon still quiets them.
      if (v.userData.glows) for (const g of v.userData.glows) {
        const dark = this.dimmed.get(v) === 'dark';
        if (!(g.halo > 0)) continue;
        if (!g.sprites) {
          const look = this.fireLook.clone();
          look.map = this.fireLook.map;
          look.color.setHex(parseInt(g.colour.slice(1), 16));
          look.blending = THREE.AdditiveBlending;
          look.depthWrite = false;
          look.depthTest = true;
          look.opacity = 0;
          g.haloLook = look;
          g.sprites = g.meshes.map(mesh => {
            const geo = mesh.geometry;
            if (!geo.boundingSphere) geo.computeBoundingSphere();
            const at = geo.boundingSphere?.center || new THREE.Vector3();
            const sprite = new THREE.Sprite(look);
            sprite.position.copy(at);
            sprite.scale.set(2 * g.halo, 2 * g.halo, 1);
            sprite.raycast = () => {};
            mesh.add(sprite);
            return sprite;
          });
        }
        const opacity = dark ? 0 : g.level * this.dark;
        for (const s of g.sprites) {
          s.material.opacity = opacity;
          let shown = opacity > 0;
          if (shown) for (let o = s.parent; o; o = o.parent) if (!o.visible) { shown = false; break; }
          s.visible = shown;
          touch(s);
        }
      }
    });
    // A vehicle that has left the active list (an engine gone on shed) is not visited above: its
    // last halo is quietly switched off so it cannot stay lit while out of the list.
    if (this.halosSeen) for (const s of this.halosSeen) if (!seenHalos?.has(s)) {
      s.material.opacity = 0;
      s.visible = false;
    }
    if (seenHalos) this.halosSeen = seenHalos;
    else delete this.halosSeen;
  }

  // The fire lamps go to the fires that count for most from where the camera is: big and near.
  _lamps(dt, camera) {
    this.t += dt;
    const dark = this.dark, flicker = 0.86 + 0.09 * Math.sin(this.t * 7.3) + 0.05 * Math.sin(this.t * 17.9 + 1.3);
    this.fireLook.opacity = Math.min(1, dark * 1.15) * 0.55 * flicker;
    if (dark < 0.03) { for (const l of this.lamps) l.intensity = 0; return; }
    if ((this.pickT -= dt) <= 0) {
      this.pickT = 0.5;
      const p = new THREE.Vector3(), scored = [];
      for (const fire of this.fires) {
        let shown = true;
        for (let o = fire; o; o = o.parent) if (!o.visible) { shown = false; break; }
        if (!shown) continue;
        fire.getWorldPosition(p);
        const d = p.distanceTo(camera.position);
        if (d < 700) scored.push({ score: fire.userData.sizeM / (d + 20), fire });
      }
      scored.sort((a, b) => b.score - a.score);
      // not two lamps on one fire's neighbours: each must be 12 m from those already chosen
      this.lit = [];
      for (const s of scored) {
        s.fire.getWorldPosition(p);
        if (this.lit.every(q => q.at.distanceTo(p) > 12)) this.lit.push({ at: p.clone(), sizeM: s.fire.userData.sizeM, fire: s.fire });
        if (this.lit.length === FIRE_LAMPS) break;
      }
    }
    this.lamps.forEach((l, i) => {
      const on = this.lit?.[i];
      if (!on) { l.intensity = 0; return; }
      on.fire.getWorldPosition(l.position); l.position.y += 3;
      l.intensity = 45 * on.sizeM * dark * flicker;
    });
  }

  /** Light the world as `look` (from daylight()) says, the shadows centred on `focus`, the dome round the camera. */
  update(look, focus, camera, dt = 0) {
    const u = this.uniforms;
    u.sky.value = look.sky; u.stars.value = look.stars;
    u.tint.value.setHex(look.skyTint); u.horizon.value.setHex(look.horizon); u.zenith.value.setHex(look.zenith);
    u.sunDir.value.fromArray(look.sunDir);
    // The moon is in the sky where its light comes from, once the sun is down; the day's
    // clouds drift round (the whole photograph turns, once in about three hours).
    const night = look.light !== look.sun;
    if (night) u.moonDir.value.fromArray(look.lightDir);
    u.moon.value = night ? Math.min(1, look.lightPower / 0.6) : 0;
    u.drift.value = (u.drift.value + dt / 10800) % 1;
    // strongest with the sun just under the horizon, gone by day and by night
    const glow = Math.max(0, 1 - Math.abs(look.sunDeg + 1) / 9);
    u.sunGlow.value.setHex(0xff6a2a).multiplyScalar(glow * 0.9);
    this.dome.position.copy(camera.position);
    this.hemi.color.setHex(look.hemiSky); this.hemi.groundColor.setHex(look.hemiGround); this.hemi.intensity = look.hemiPower;
    this.sun.color.setHex(look.light); this.sun.intensity = look.lightPower;
    this.dir.fromArray(look.lightDir);
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.dir, 200);
    this.scene.fog?.color.setHex(look.fog);
    this.scene.environmentIntensity = look.env;
    if (Math.abs(look.dark - this.dark) > 0.004 || this.fresh) {
      this.dark = look.dark; this.fresh = false;
      const inside = Math.min(1, Math.max(0, (look.dark - 0.35) / 0.3));
      for (const g of this.glowing) g.material.emissiveIntensity = g.base * (1 + (g.by - 1) * look.dark) + g.lit * inside;
    }
    this._lamps(dt, camera);
  }
}
