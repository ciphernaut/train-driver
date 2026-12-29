// The coupling test line (couple-test-line.mjs) as a scene pack, to drive on and take stills of:
// ?scene=scene-couple-test. It is in no list of worlds. Plain grass, nearly level, with no hills.
import { box, node, save } from './pack.mjs';
import { layout } from './couple-test-line.mjs';

const input = 'A test line for coupling: a main line between buffers, a small yard of two sidings with no pilot, a siding to back into, a gauge changer, a four-rail road and a narrow road, with wagons standing on plain track.';
// A scene's library must hold something: a survey peg, which no rule stands anywhere.
node('peg');
box(0, 0.2, 0, 0.08, 0.6, 0.08, '#8a6a45');
await save('scene-couple-test', 'Coupling test line', input, {
  layout, terrain: { reliefM: 4, grass: '#78a45b', sizeM: [1800, 600] }, scatter: [], along: [], place: [],
});
