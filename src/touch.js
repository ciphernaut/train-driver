// Fingers on the Free view: what a move of them does to the camera (src/cameras.js, `_gesture`).
// Pure: no three.js, no DOM.

/**
 * What a move of two or three fingers does to the free camera: { x, y, z, yaw } to add to its
 * place (metres) and heading (radians). `was` and `now` are { n, cx, cy, d, a }: how many
 * fingers, their middle (pixels), and the first two's distance apart and angle on the screen.
 * `yaw`, `pitch`: where the camera looks; `high`: metres above the ground. Pure.
 */
export function touchMove(was, now, yaw, pitch, high) {
  const out = { x: 0, y: 0, z: 0, yaw: 0 };
  const per = Math.max(4, high) * 0.0025;          // metres a pixel: the ground keeps up with the fingers
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);   // ahead and to the right, on the level
  const mx = now.cx - was.cx, my = now.cy - was.cy;
  if (now.n >= 3) { out.y = -my * per; return out; }
  out.x = (-mx * rx + my * fx) * per; out.z = (-mx * rz + my * fz) * per;
  if (was.d > 20 && now.d > 20) {
    const fly = Math.log(now.d / was.d) * Math.max(10, high) * 1.5, c = Math.cos(pitch);
    out.x += fx * c * fly; out.z += fz * c * fly; out.y += Math.sin(pitch) * fly;
    let turn = now.a - was.a;
    if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
    out.yaw = turn;
  }
  return out;
}
