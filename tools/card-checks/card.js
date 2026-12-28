// Works the followed engine's card through the page: its front, turning it over, the sliders and
// the name on its back, that every train of the same engine takes the change, and Esc. Run with
//   tools/page-eval.sh 'scene=scene-thornfield&found=none&card=1' tools/card-checks/card.js
// and returns { ok, failed: [what] }. It presses "As built" at the end, whatever failed: the
// browser profile the tools share keeps an engine's changed figures.
const { game } = window, failed = [];
const check = (what, ok) => { if (!ok) failed.push(what); };
const card = document.getElementById('card');
const one = s => card.querySelector(s), all = s => [...card.querySelectorAll(s)];
const drawn = node => !!node && node.getClientRects().length > 0;
const set = (input, value, event) => { input.value = value; input.dispatchEvent(new Event(event, { bubbles: true })); };
const press = (code, on = document.body) => { for (const type of ['keydown', 'keyup']) on.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); };
const bars = () => all('.bars dd').map(dd => dd.textContent).join('|');
const engine = game.train.engine;
// Every train on the line, hidden ones too, and those on shed.
const same = [...new Set([...game.trains, ...(game.yard?.engines.map(e => e.train) ?? [])])].filter(t => t.engine?.id === engine.id);

try {
  check('the card is open', drawn(card));
  check('the front has the engine\'s name', one('h2.name')?.textContent === engine.name);
  check('four bars', all('.bars dd').length === 4);
  check('four facts', all('.facts dd').length === 4);
  const picture = one('.pic img');
  await picture?.decode().catch(() => {});
  check('the picture is 720 wide', picture?.naturalWidth === 720);
  const front = one('h2.name')?.closest('.tc');
  check('no count on the front', !!front && !/\bof \d|\d ?\/ ?\d/i.test(front.innerText));

  one('.turn').click();
  check('turned over: four sliders', all('input[type=range]').filter(drawn).length === 4);
  check('turned over: the front is hidden', !drawn(one('h2.name')) && one('h2.name').closest('.tc').hidden);
  one('.turn').click();
  check('turned back: the front shows', drawn(one('h2.name')));
  check('turned back: no slider can be reached', !all('input').some(drawn));

  one('.turn').click();
  const before = bars(), power = engine.powerKW > 3000 ? 2000 : 4000;
  set(one('[data-f=powerKW] input'), power, 'input');
  check('Power moved: the engine has it', game.train.engine.powerKW === power);
  check('Power moved: the card stays turned over', all('input[type=range]').every(drawn));
  check('Power moved: the front\'s bars are as built', bars() === before);
  check('Power moved: the front says so', all('.note').some(p => p.textContent === 'Its figures have been changed: see the back'));

  // The voices finishing loading shows the same engine again (src/main.js).
  one('input.name').focus();
  one('input.name').value = 'Half a na';
  game.card.show(game.train.engine);
  check('shown again: the card stays turned over', all('input[type=range]').every(drawn) && !drawn(one('h2.name')));
  check('shown again: a name half typed is kept', one('input.name').value === 'Half a na');
  one('input.name').blur();
  game.card.show(game.train.engine);
  check('shown again when nobody is typing: the engine\'s name', one('input.name').value === engine.name);

  const typed = '<b>Ada & Co</b>';
  set(one('input.name'), typed, 'change');
  check('the name is printed as typed', one('h2.name').textContent === typed && !one('h2.name').querySelector('b'));
  check('the engine runs on more than one train here', same.length > 1);
  check('every train of the engine has the name and power', same.every(t => t.engine.name === typed && t.name === typed && t.engine.powerKW === power));

  set(one('input.name'), 'W'.repeat(28), 'change');
  const fits = () => all('.tc').filter(drawn).every(face => face.scrollWidth <= face.clientWidth);
  check('a wide name fits the back', fits());
  one('.turn').click();
  check('a wide name fits the front', drawn(one('h2.name')) && fits());

  const settings = document.getElementById('settings');
  one('.turn').click();
  one('[data-f=powerKW] input').focus();
  press('Escape', one('[data-f=powerKW] input'));
  check('Esc from a slider puts the card away', !drawn(card) && settings.hidden);
  press('KeyG');
  check('G shows it again', drawn(card));
  press('Escape');
  check('Esc puts the card away, and the settings do not open', !drawn(card) && settings.hidden);
  press('Escape');
  check('Esc again opens the settings', !settings.hidden);
  press('Escape');
  check('and once more shuts them', settings.hidden);
  game.card.show(game.train.engine);

  const missing = one('.pic img');
  await new Promise(done => { missing.addEventListener('error', done, { once: true }); missing.src = './packs/none/portrait.png'; });
  check('a picture that will not load is hidden', !drawn(missing) && drawn(one('.pic')));
} catch (e) {
  failed.push(`stopped: ${e.message}`);
} finally {
  one('.reset')?.click();
}
check('As built: the note is gone', !all('.note').some(p => p.textContent.includes('have been changed')));
return { ok: !failed.length, failed };
