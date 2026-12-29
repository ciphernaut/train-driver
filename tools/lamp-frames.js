// Run each setting on the same still view of Ashby Belle. Keep rendering at full speed.
// for mode in beams=each beams=one lampsout=1; do
//   PORT=8124 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh "scene=scene-thornfield&time=23&follow=1&cam=cab&step=0&$mode" tools/lamp-frames.js
// done
const params = new URLSearchParams(location.search);
const out = params.get('lampsout') === '1';
const expected = out ? 0 : params.get('beams') === 'one' ? 1 : 3;
const { train, renderer, scene } = game;
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

// Let shaders compile and the first frames settle. Count all active beams, including passing trains.
for (let i = 0; i < 30; i++) await frame();
const spots = scene.children.filter(o => o.isSpotLight && o.visible);
const beams = spots.filter(o => o.intensity > 0).length;
if (train.lead.userData.lampSpec.length !== 3 || beams < expected || !!train.lampsOut !== out)
  throw new Error(`Expected a three-lamp engine and at least ${expected} beams, got ${train.name} and ${beams}`);

const intervals = [];
let previous = await frame();
while (intervals.length < 300) {
  const now = await frame();
  intervals.push(now - previous);
  previous = now;
}
intervals.sort((a, b) => a - b);
const gl = renderer.getContext();
const debug = gl.getExtension('WEBGL_debug_renderer_info');
return {
  engine: train.name, visible: spots.length, beams, frames: intervals.length,
  meanMs: +(intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2),
  medianMs: +((intervals[149] + intervals[150]) / 2).toFixed(2),
  renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
};
