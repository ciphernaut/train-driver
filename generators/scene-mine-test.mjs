// The mine test line (mine-test-line.mjs) as a scene pack, to look at and take stills of:
// ?scene=scene-mine-test. It is in no list of worlds. Plain grass, and one hill on it with a mine inside.
import { box, node, save } from './pack.mjs';
import { layout, terrain } from './mine-test-line.mjs';

const input = 'A test line for a mine: a standard road, a charging road beside a four-rail exchange siding, a gauge changer, the way into a hill, a lit cavern, two narrow junctions, two dead ends and an ore cavern.';
// A scene's library must hold something: a survey peg, which no rule stands anywhere.
node('peg');
box(0, 0.2, 0, 0.08, 0.6, 0.08, '#8a6a45');
await save('scene-mine-test', 'Mine test line', input, { layout, terrain, scatter: [], along: [], place: [] });
