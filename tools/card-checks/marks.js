// Checks what the collection draws of an engine that can be improved, one that has been, and one only
// seen. Run it once for each of these, after 'scene=scene-thornfield&cards=train-loco-atomic':
//   &found=none   &improve=train-loco-atomic:can   &improve=train-loco-atomic:done   &seen=train-loco-gyro
// as tools/page-eval.sh '<query>' tools/card-checks/marks.js; it returns { ok, failed: [what] }, reads
// from the address which case it was opened with, and fails on any other. It changes nothing.
const { game } = window, failed = [];
const check = (what, ok) => { if (!ok) failed.push(what); };
const box = document.getElementById('cards');
const one = s => box.querySelector(s), all = s => [...box.querySelectorAll(s)];
const drawn = node => !!node && node.getClientRects().length > 0;
const words = node => node?.textContent.replace(/\s+/g, ' ').trim();
const wait = ms => new Promise(done => setTimeout(done, ms));
const QUEEN = 'train-loco-atomic', HIDDEN = 'train-loco-gyro';
const small = id => all('.hand .tc').find(face => face.querySelector(`img[src*="${id}/"]`));
const burns = () => words(all('.big .facts div').find(row => words(row.querySelector('dt')) === 'Burns')?.querySelector('dd'));
const noSeal = () => check('no seal anywhere in the collection', !one('.seal'));
const noEarned = () => check('no line for anything earned', !one('.earned'));

const CASES = {
  'found=none'() {
    noSeal();
    noEarned();
    check('Burns: refined radium', burns() === 'refined radium');
  },
  [`improve=${QUEEN}:can`]() {
    const seals = all('.seal'), large = one('.big .seal'), little = small(QUEEN)?.querySelector('.seal');
    check('a seal on the large card', drawn(large));
    check('a seal on its small card', !!little);
    check('and no other', seals.length === 2);
    check('the seal says Can be improved, on two lines', seals.length > 0 && seals.every(seal => words(seal) === 'Can be improved' && seal.querySelectorAll('br').length === 1));
    check('nothing else is said round it', seals.length > 0 && seals.every(seal => words(seal.closest('.frame')) === words(seal)));
    // Whole: every point round its rim is the seal's own, so nothing clips it and nothing lies over it.
    const at = large?.getBoundingClientRect();
    check('the large seal is round and whole', !!at && at.width === at.height && Array.from({ length: 12 }, (_, i) => i * Math.PI / 6).every(a =>
      document.elementFromPoint(at.x + at.width / 2 * (1 + 0.94 * Math.cos(a)), at.y + at.height / 2 * (1 + 0.94 * Math.sin(a))) === large));
    check('Burns: none aboard', burns() === 'refined radium: none aboard');
    noEarned();
  },
  [`improve=${QUEEN}:done`]() {
    noSeal();
    check('Burns: refined radium', burns() === 'refined radium');
    check('earned: Fuelled, on the large card only', all('.earned').length === 1 && drawn(one('.big .earned')) && words(one('.big .earned')) === 'Fuelled');
  },
  [`seen=${HIDDEN}`]() {
    const face = small(HIDDEN);
    check('Brass Halcyon\'s card is there', words(face?.querySelector('.name')) === 'Brass Halcyon');
    check('it is No. 12', words(face?.querySelector('.number')) === 'No. 12');
    check('it is on no list of trains', !game.listed().some(t => t.engine?.id === HIDDEN));
    noSeal();
    noEarned();
  },
};

const asked = new URLSearchParams(location.search);
const said = ['found', 'seen', 'improve'].filter(name => asked.has(name)).map(name => `${name}=${asked.get(name)}`).join('&');
if (asked.get('scene') !== 'scene-thornfield' || asked.get('cards') !== QUEEN || !Object.hasOwn(CASES, said)) failed.push(`not an address this checks: ${location.search}`);
else {
  for (const end = performance.now() + 60000; document.getElementById('loading') && performance.now() < end;) await wait(50);      // (it lies over the cards)
  await wait(500);      // (the card turns in)
  check('Radium Queen\'s card is open large', drawn(one('.big h2.name')) && words(one('.big h2.name')) === words(small(QUEEN)?.querySelector('.name')));
  CASES[said]();
}
return { ok: !failed.length, failed };
