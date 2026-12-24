// Six-degrees-of-freedom input for the cameras: keyboard, gamepad and a 3D mouse.
// `read()` returns motion in the camera's own frame, each axis roughly -1..1:
//   x right, y up, z forward, yaw (left positive), pitch (up positive).
// The free camera flies with it; the follow cameras use it to swing round the train.

const keys = new Set();
addEventListener('keydown', e => keys.add(e.code));
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
export const held = code => keys.has(code);

// --- 3D mouse (3Dconnexion SpaceMouse) over WebHID ------------------------
// Chrome only, and the browser insists the device is picked from a click.
// UNTESTED on hardware: the report layout below is the published one
// (report 1 = translation, report 2 = rotation, or both in report 1 on newer models).
const puck = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, at: 0 };
const FULL = 350; // counts at full deflection

export const spaceMouseSupported = () => 'hid' in navigator;

const FILTERS = [{ vendorId: 0x256f }, { vendorId: 0x046d, usagePage: 1, usage: 8 }];
const isPuck = d => d.vendorId === 0x256f || (d.vendorId === 0x046d && d.collections.some(c => c.usagePage === 1 && c.usage === 8));

// What has been seen so far, shown by ?puck=debug so a device that stays silent can be diagnosed.
const seen = { devices: [], reports: 0, last: '' };

/** One line describing the 3D mouse connection and its latest raw axes. */
export function spaceMouseDebug() {
  if (!spaceMouseSupported()) {
    return `3D mouse: this browser cannot use one here (needs Chrome or Edge${isSecureContext ? '' : ', and the page opened as https or localhost'})`;
  }
  if (!seen.devices.length) return '3D mouse: none connected. Press "Connect 3D mouse" and pick it from the list';
  const head = `3D mouse: ${seen.devices.join(' + ')}`;
  if (!seen.reports) return `${head}: opened, but it has sent nothing yet. Move the cap`;
  const axes = ['tx', 'ty', 'tz', 'rx', 'ry', 'rz'].map(k => `${k} ${puck[k].toFixed(2)}`).join('  ');
  return `${head}  ${axes}  · ${seen.reports} reports, last ${seen.last}`;
}

/** Ask the player to pick a 3D mouse. Must be called from a click. */
export async function connectSpaceMouse() {
  return listenAll(await navigator.hid.requestDevice({ filters: FILTERS }));
}

/** Reopen a 3D mouse the player allowed on an earlier visit; needs no click. */
export async function reconnectSpaceMouse() {
  if (!spaceMouseSupported()) return null;
  return listenAll((await navigator.hid.getDevices()).filter(isPuck));
}

// A receiver or a newer model shows up as several HID devices, only one of which carries the
// motion reports, so listen to every one the player allowed.
const listening = new WeakSet();
async function listenAll(devs) {
  let name = null, error = null;
  for (const dev of devs) {
    try { name = await listen(dev) || name; }
    catch (e) { error = e; console.warn(`3D mouse: could not open ${dev.productName}`, e); }
  }
  if (!name && error) throw error;
  return name;
}

async function listen(dev) {
  if (!dev.opened) await dev.open();
  if (listening.has(dev)) return dev.productName;
  listening.add(dev);
  seen.devices.push(dev.productName || `${dev.vendorId.toString(16)}:${dev.productId.toString(16)}`);
  dev.addEventListener('inputreport', ({ reportId, data }) => {
    seen.reports++; seen.last = `id ${reportId}, ${data.byteLength} bytes`;
    const v = i => data.getInt16(i, true) / FULL;
    if (reportId === 1 && data.byteLength >= 6) {
      puck.tx = v(0); puck.ty = v(2); puck.tz = v(4);
      if (data.byteLength >= 12) { puck.rx = v(6); puck.ry = v(8); puck.rz = v(10); }
    } else if (reportId === 2 && data.byteLength >= 6) {
      puck.rx = v(0); puck.ry = v(2); puck.rz = v(4);
    } else return;
    puck.at = performance.now();
  });
  return dev.productName;
}

const dead = (v, d = 0.08) => (Math.abs(v) < d ? 0 : v);

export function read() {
  const k = (pos, neg) => (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
  const out = { x: k('KeyD', 'KeyA'), y: k('KeyE', 'KeyQ'), z: k('KeyW', 'KeyS'), yaw: 0, pitch: 0,
                fast: keys.has('ShiftLeft') || keys.has('ShiftRight') };

  // Device axes: X right, Y towards the user, Z down; tilt about X, twist about Z.
  if (performance.now() - puck.at < 250) {
    out.x += dead(puck.tx); out.z -= dead(puck.ty); out.y -= dead(puck.tz);
    out.pitch -= dead(puck.rx); out.yaw -= dead(puck.rz);
  }

  // Any gamepad: left stick moves, right stick looks, triggers go down/up.
  for (const pad of navigator.getGamepads?.() || []) {
    if (!pad || pad.axes.length < 4) continue;
    out.x += dead(pad.axes[0], 0.15); out.z -= dead(pad.axes[1], 0.15);
    out.yaw -= dead(pad.axes[2], 0.15); out.pitch -= dead(pad.axes[3], 0.15);
    out.y += (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
  }
  return out;
}
