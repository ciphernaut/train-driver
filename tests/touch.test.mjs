import { test } from 'node:test';
import assert from 'node:assert/strict';
import { touchMove } from '../src/touch.js';

const at = (cx, cy, d = 200, a = 0, n = 2) => ({ n, cx, cy, d, a });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('two fingers dragged slide the free camera so that the ground follows them', () => {
  // Looking north (yaw 0: ahead is -z, right is +x) from 40 m up: 0.1 m a pixel.
  const right = touchMove(at(100, 100), at(150, 100), 0, -0.5, 40);
  near(right.x, -5); near(right.z, 0); near(right.y, 0); near(right.yaw, 0);
  const down = touchMove(at(100, 100), at(100, 130), 0, -0.5, 40);
  near(down.x, 0); near(down.z, -3);                       // fingers towards the player: the camera goes ahead
  // Turned a quarter left (ahead is -x): the same drag down goes that way.
  const turned = touchMove(at(100, 100), at(100, 130), Math.PI / 2, -0.5, 40);
  near(turned.x, -3); near(turned.z, 0);
  // Near the ground a pixel is never less than a centimetre.
  near(touchMove(at(100, 100), at(200, 100), 0, 0, 1).x, -1);
});

test('a pinch flies it the way it looks, a twist turns it, three fingers raise and lower it', () => {
  const out = touchMove(at(100, 100, 200), at(100, 100, 400), 0, 0, 40);
  near(out.z, -Math.log(2) * 60); near(out.y, 0); near(out.x, 0);
  const dive = touchMove(at(100, 100, 200), at(100, 100, 400), 0, -Math.PI / 2, 40);
  near(dive.y, -Math.log(2) * 60); near(dive.z, 0);
  near(touchMove(at(100, 100, 200, 0.1), at(100, 100, 200, 0.3), 0, 0, 40).yaw, 0.2);
  near(touchMove(at(100, 100, 200, 3.1), at(100, 100, 200, -3.1), 0, 0, 40).yaw, 2 * Math.PI - 6.2);   // across the join of the angle
  // Fingers almost together say nothing of spread or angle.
  const close = touchMove(at(100, 100, 10, 0), at(100, 100, 19, 1), 0, 0, 40);
  near(close.yaw, 0); near(close.z, 0);
  const up = touchMove(at(100, 100, 200, 0, 3), at(140, 60, 300, 1, 3), 0, 0, 40);
  near(up.y, 4); near(up.x, 0); near(up.z, 0); near(up.yaw, 0);
});
