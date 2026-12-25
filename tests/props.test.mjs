// Prop packs of their own (a generated plant): where a chimney top ends up once the pack is stood and turned.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { placedSpot } from '../src/scene.js';

test('a spot on a prop follows the prop when it is moved and turned', () => {
  const copy = new THREE.Object3D();
  copy.position.set(100, 5, -40);
  copy.rotation.y = Math.PI / 2;                    // a quarter turn to the left, seen from above
  copy.updateMatrixWorld(true);
  const p = placedSpot([2, 14, -3], copy.matrixWorld);
  // A quarter turn about Y takes (x, z) to (z, -x): (2, -3) becomes (-3, -2).
  assert.ok(Math.abs(p.x - 97) < 1e-9 && Math.abs(p.y - 19) < 1e-9 && Math.abs(p.z + 42) < 1e-9, `${p.x}, ${p.y}, ${p.z}`);
});

test('scaled too', () => {
  const copy = new THREE.Object3D();
  copy.scale.setScalar(2);
  copy.updateMatrixWorld(true);
  assert.deepEqual(placedSpot([1, 2, 3], copy.matrixWorld).toArray(), [2, 4, 6]);
});
