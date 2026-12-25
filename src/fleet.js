// Which trains run: the ones a layout names (`trains`), or else the engine's own list, with what
// the URL asks for. Pure: no three.js, no DOM. main.js makes the trains from the plan.

export const WAGONS = ['train-wagon-van', 'train-wagon-open', 'train-wagon-tank', 'train-wagon-flat-timber',
                       'train-wagon-open', 'train-wagon-van', 'train-wagon-tank', 'train-wagon-van'];
const WORKS = ['train-wagon-slag', 'train-wagon-slag', 'train-wagon-schnabel', 'train-wagon-slag', 'train-wagon-slag'];

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/**
 * The trains to make, the one the cameras open on first: [{ name, service, locos, rake, label, alongM }].
 * `locos` are packs to try in order; `rake` the packs behind; the train starts `alongM` beyond the
 * labelled piece. `name` says what the train is for (undefined: named after its service).
 * `params` are the URL's (a URLSearchParams), `lapM` is once round the main line.
 */
export function planFleet(layout, params, lapM) {
  const named = layout.trains?.length ? layout.trains : null;
  if (named) {
    const asked = Number(params.get('trains') || named.length);        // not a number: all of them
    const count = clamp(Number.isFinite(asked) ? asked : named.length, 1, named.length);
    const fleet = named.slice(0, count).map(({ name, service, locos, rake, at, alongM = 0, facing = 1, waits }) => ({ name, service, locos, rake, label: at, alongM, ...(facing < 0 ? { facing: -1 } : {}), ...(waits ? { waits: true } : {}) }));
    if (params.get('loco')) fleet[0].locos = [params.get('loco'), ...fleet[0].locos];       // its own if that one will not load
    if (params.get('consist')) fleet[0].rake = params.get('consist').split(',');
    if (params.get('service')) fleet[0].service = params.get('service');
    return fleet;
  }
  // The first train is the one the URL describes. Others follow round the line, spaced out,
  // alternating goods and passenger so they have different stops to call at.
  const freight = params.get('service') === 'freight';
  const COACHES = n => Array(n).fill(params.get('coach') || 'train-coach-teak');
  const others = [
    { locos: ['train-loco-saddle', 'train-loco-garratt'], rake: WORKS, service: 'freight', name: 'Works train' },
    { locos: ['train-loco-garratt', 'train-loco-pacific'], rake: WAGONS, service: 'freight' },
    { locos: ['train-loco-steampunk', 'train-loco-pacific'], rake: COACHES(3), service: 'passenger' },
    { locos: ['train-loco-pacific'], rake: COACHES(4), service: 'passenger' },
    { locos: ['train-loco-steampunk', 'train-loco-garratt'], rake: WAGONS.slice(0, 5), service: 'freight' },
    { locos: ['train-loco-garratt', 'train-loco-pacific'], rake: COACHES(5), service: 'passenger' },
    // An imported engine, last, so that fewer trains run as they always did. (No more: with nine
    // trains two started in one block of the default line and stood on each other's track.)
    { locos: ['train-loco-soviet', 'train-loco-garratt'], rake: WAGONS.slice(0, 6), service: 'freight' },
  ].filter(o => o.service !== (freight ? 'freight' : 'passenger') || o.locos[0] !== (params.get('loco') || 'train-loco-pacific'));
  const count = clamp(Number(params.get('trains') || (params.get('world') ? 4 : 2)), 1, others.length + 1);
  const first = Number(params.get('s') || 60);
  const fleet = [{
    name: undefined,
    service: params.get('service') || 'passenger',
    locos: [params.get('loco'), 'train-loco-pacific', 'train-br01'].filter(Boolean),
    rake: params.get('consist') ? params.get('consist').split(',') : freight ? WAGONS : COACHES(Number(params.get('n') || 4)),
    label: 'start', alongM: first,
  }];
  // The others start evenly round the main line itself: measured along a goods train's own route,
  // which cuts across by the high line, two could start in the same block.
  for (let i = 1; i < count; i++) {
    const { name, service, locos, rake } = others[i - 1];
    fleet.push({ name, service, locos, rake, label: 'start', alongM: first + (lapM * 0.93 * i) / count });
  }
  return fleet;
}
