// The gauge test line (narrow-test-line.mjs) as a scene pack, to look at and take stills of:
// ?scene=scene-narrow-test. It is in no list of worlds. Plain grass and nothing on it.
import { box, node, save } from './pack.mjs';
import { layout } from './narrow-test-line.mjs';

const input = 'A test line for narrow gauge: a standard road, a four-rail road, a gauge changer between them, mixed points, a narrow road round a radius-36 curve to narrow points, and every kind of rail end.';
// A scene's library must hold something: a survey peg, which no rule stands anywhere.
node('peg');
box(0, 0.2, 0, 0.08, 0.6, 0.08, '#8a6a45');
await save('scene-narrow-test', 'Narrow gauge test line', input, {
  layout, terrain: { reliefM: 6, grass: '#78a45b', sizeM: [1000, 1000] }, scatter: [], along: [], place: [],
});
