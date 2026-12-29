// Works the collection of engine cards through the page: the button, the grid, a card opened large,
// turned over and changed, Esc, and an engine found while the panel is up. Run with
//   tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/card-checks/collection.js
// and returns { ok, failed: [what] }. With &yard=off too, most engines are on no train, so the card
// kept open while the hidden engine is found is one the collection made for itself. The engine is
// found by a train stood near it on its own road (the camera does not find it). It presses
// "As built" on Ashby Belle at the end, whatever failed: the browser profile the tools share keeps
// an engine's changed figures.
const { game } = window, failed = [];
const check = (what, ok) => { if (!ok) failed.push(what); };
const box = document.getElementById('cards');
const one = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)];
const drawn = node => !!node && node.getClientRects().length > 0;
const wait = ms => new Promise(done => setTimeout(done, ms));
const until = async (test, ms) => { for (const end = performance.now() + ms; !test() && performance.now() < end;) await wait(50); return test(); };
const press = (code, on = document.body) => { for (const type of ['keydown', 'keyup']) on.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); };
const set = (input, value, event) => { input.value = value; input.dispatchEvent(new Event(event, { bubbles: true })); };
const BELLE = 'train-loco-pacific', HIDDEN = 'train-loco-gyro';
const small = id => all('.hand .tc').find(face => face.querySelector(`img[src*="${id}/"]`));
const numbers = () => all('.hand .tc .number').map(n => n.textContent).join('|');
const upTo = n => Array.from({ length: n }, (_, i) => `No. ${i + 1}`).join('|');
const button = document.querySelector('#top [data-act=cards]');
const belles = game.trains.filter(t => t.engine?.id === BELLE);
const slider = field => one(`.big [data-f=${field}] input`);

try {
  await until(() => !document.getElementById('loading'), 60000);      // (nothing is found until the game runs)
  check('there is a Cards button in the top bar', drawn(button));
  check('the collection starts shut', !drawn(box));
  button.click();
  check('the button opens the panel', drawn(box));
  check('eleven small cards', all('.hand .tc').length === 11);
  check('numbered 1 to 11 in order', numbers() === upTo(11));
  check('no trace of the hidden engine', !/brass halcyon|train-loco-gyro/i.test(box.innerHTML));
  const count = /\bof \d+|\d+ ?\/ ?\d+/i;
  check('no count in the text', !count.test(box.textContent) && !count.test(button.textContent));
  check('no count in the markup', !count.test(box.innerHTML));
  const frame = [button, box, one('h3'), one('h3 .x'), one('.hand'), one('.big')];
  check('no figure on the panel itself', !frame.some(node => [...node.attributes].some(a => /\d/.test(a.value))) && !/\d/.test(one('h3').textContent));
  check('no large card yet', !drawn(one('.big')));

  small(BELLE).click();
  check('a click opens the card large', drawn(one('.big h2.name')) && one('.big h2.name').textContent === belles[0].engine.name);
  check('the large card is not the followed engine\'s', document.querySelectorAll('#card').length === 1 && !box.querySelector('#card'));
  one('.big .turn').click();
  check('turned over: the sliders show', drawn(slider('powerKW')));
  const built = belles[0].engine.powerKW, power = built > 3000 ? 2000 : 4000;
  set(slider('powerKW'), power, 'input');
  check('two Ashby Belles run here', belles.length === 2);
  check('Power moved: both have it', belles.every(t => t.engine.powerKW === power));
  check('Power moved: the card stays turned over', drawn(slider('powerKW')));
  one('.big .reset').click();
  check('As built: both are put back', belles.every(t => t.engine.powerKW === built));

  const name = belles[0].engine.name;
  set(one('.big input.name'), '<b>Ada</b>', 'change');
  check('renamed: the card stays turned over', drawn(slider('powerKW')));
  press('Escape');
  check('Esc puts the large card away', !drawn(one('.big')) && drawn(box));
  check('the small card has the new name, as typed', small(BELLE).querySelector('.name').textContent === '<b>Ada</b>');
  small(BELLE).click();
  check('opened again on its front', drawn(one('.big h2.name')));
  one('.big .turn').click();
  set(one('.big input.name'), name, 'change');
  one('.big .reset').click();
  check('the small card has the old name again', small(BELLE).querySelector('.name').textContent === name);

  one('.big input.name').focus();
  press('Escape', one('.big input.name'));
  check('Esc while the name is typed does nothing', drawn(slider('powerKW')));
  slider('powerKW').focus();
  press('ArrowUp', slider('powerKW'));
  check('an arrow key on a slider drives nothing', game.train.auto === true);
  press('Escape', slider('powerKW'));
  check('Esc from a slider puts the large card away', !drawn(one('.big')) && drawn(box));
  press('Escape');
  check('Esc again shuts the collection', !drawn(box));
  check('and does not open the settings', document.getElementById('settings').hidden);

  button.click();
  small(BELLE).click();
  one('.big .turn').click();
  slider('powerKW').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  one('.big').click();
  check('a slider dragged off the card leaves it up', drawn(slider('powerKW')));
  one('.big').click();
  check('a tap beside the large card puts it away', !drawn(one('.big')) && drawn(box));
  small(BELLE).click();
  one('.big .turn').click();
  slider('powerKW').focus();
  press('KeyG', slider('powerKW'));
  check('G from a slider: the followed engine\'s card, and the collection shut', !drawn(box) && drawn(document.getElementById('card')));
  button.click();
  check('Cards puts the followed engine\'s card away', drawn(box) && !drawn(document.getElementById('card')));
  check('and opens with no large card', !drawn(one('.big')));
  for (const act of ['map', 'camMenu', 'settings', 'keys', 'credits', 'card', 'scenery']) {
    if (!drawn(box)) button.click();
    document.querySelector(`[data-act=${act}]:not(#cards *)`).click();
    check(`${act} shuts the collection`, box.hidden);
    if (act === 'scenery') document.querySelector('#back').click();
  }

  // Found while the panel is up, with a card open on its back: one on no train here, if there is one.
  button.click();
  const about = new Set([...game.trains, ...(game.yard?.engines.map(e => e.train) ?? [])].map(t => t.engine?.id));
  const open = all('.hand .tc').find(face => ![...about].some(id => face.querySelector(`img[src*="${id}/"]`))) ?? small(BELLE);
  open.click();
  one('.big .turn').click();
  const there = game.trains.find(t => t.hidden);
  check('an engine is hidden here', !!there);
  // A train stood in the player's hand on the engine's own road, near enough to find it.
  const { locate } = await import('/src/layout.js');
  const t = game.train;
  for (const b of [...t.owned, ...t.claims]) if (b.owner === t) b.owner = null;
  t.owned.clear(); t.claims.clear();
  Object.assign(t, { auto: false, speed: 0, throttle: 0, brake: 1, dir: 1 });
  t.place(locate(game.track, 'halcyon', -15));
  t.update(0);
  await wait(1000);
  check('found: a twelfth card, without opening the panel again', all('.hand .tc').length === 12 && numbers() === upTo(12));
  check('found: it is Brass Halcyon\'s', small(HIDDEN) === all('.hand .tc')[11] && small(HIDDEN)?.querySelector('.name').textContent === 'Brass Halcyon');
  check('found: the open card stays turned over', drawn(slider('powerKW')));
} catch (e) {
  failed.push(`stopped: ${e.message}`);
} finally {
  if (box) {
    if (box.hidden) button.click();
    if (drawn(one('.big'))) one('.big .close').click();
    small(BELLE)?.click();
    one('.big .reset')?.click();
  }
}
return { ok: !failed.length, failed };
