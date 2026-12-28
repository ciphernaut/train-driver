// An engine's collectable card, in the World's Fair look: the front is a picture and what
// src/collection.js says of the engine; the back has its name to edit, sliders to change its
// figures, where they come from and whose voice it has. Plain DOM, styled in index.html (`.tc`).
import { FIELDS, RANGE, asBuilt, keep } from './roster.js';
import { DRIVES } from './drive.js';
import { PORTRAIT, cardFront, portraitUrl } from './collection.js';

const LABEL = { powerKW: ['Power', 'kW'], effortKN: ['Pulling force', 'kN'], topKmh: ['Top speed', 'km/h'], weightT: ['Weight', 't'] };
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
/** An element of a class with these in it; a string goes in as text, never as HTML (the player types names). */
const make = (tag, className, ...inside) => { const node = document.createElement(tag); node.className = className; node.append(...inside); return node; };

/** The engine's picture over the rays; the rays alone if there is none, or it will not load. */
function picture(id) {
  const url = portraitUrl(id), box = make('div', 'pic');
  if (!url) return box;
  const img = Object.assign(new Image(PORTRAIT.widthPx, PORTRAIT.heightPx), { alt: '' });      // (the name is printed under it)
  img.addEventListener('error', () => { img.hidden = true; });
  img.src = url;
  box.append(img);
  return box;
}

/**
 * The front of a card, from what cardFront (src/collection.js) says of the engine: a `div.tc`, or,
 * `small`, a `button.tc.small` with only the badge, number, picture (and seal), name and the line under it.
 */
export function cardFace(front, { small = false } = {}) {
  const face = make(small ? 'button' : 'div', small ? 'tc small' : 'tc');
  const top = make('div', 'top');
  if (front.type) top.append(make('span', 'badge', front.type));
  if (front.number) top.append(make('span', 'number', `No. ${front.number}`));
  const frame = make('div', 'frame', picture(front.id));      // (the seal hangs here: the picture clips at its cut corner)
  if (front.seal) frame.append(make('span', 'seal', 'Can be ', make('br', ''), 'improved'));
  face.append(top, frame, make('h2', 'name', front.name));
  if (front.sub) face.append(make('div', 'sub', front.sub));
  if (small) return face;
  face.append(make('dl', 'bars', ...front.bars.map(({ label, figure, share }) => {
    const bar = make('b', '');
    bar.style.width = `${share * 100}%`;
    return make('div', '', make('dt', '', label), make('i', '', bar), make('dd', '', figure));
  })));
  if (front.facts.length) face.append(make('dl', 'facts', ...front.facts.map(({ label, words }) => make('div', '', make('dt', '', label), make('dd', '', words)))));
  if (front.earned) face.append(make('p', 'earned', front.earned));
  if (front.explorer) face.append(make('p', 'note', front.explorer));
  if (front.altered) face.append(make('p', 'note', 'Its figures have been changed: see the back'));
  return face;
}

/**
 * Build a card that turns over. `onChange(engine)` fires as the player alters anything on its back;
 * `voiceLineFor(engine)` gives the line saying whose voice the engine has, `frontFor(engine)` what
 * the front says (as cardFront does), and `onHide()` fires when the card is put away. Returns
 * { node, open, show(engine, { back }), hide() }: another engine's card opens on its front, and the
 * one already open is painted again on the side it is on, unless `back` asks for the back.
 */
export function buildCard(onChange, { voiceLineFor = () => '', frontFor = cardFront, onHide = () => {} } = {}) {
  const node = el(`<div class="tc-holder" hidden>
    <div class="row"><button class="turn">Turn over</button><button class="close">Close</button></div>
  </div>`);
  const back = el(`<div class="tc" hidden>
    <input class="name" maxlength="28" aria-label="Engine name">
    ${FIELDS.map(f => `<label data-f="${f}"><span>${LABEL[f][0]}</span><input type="range" min="${RANGE[f][0]}" max="${RANGE[f][1]}" step="${RANGE[f][2]}"><b></b><i></i></label>`).join('')}
    <div class="row"><button class="reset">As built</button></div>
    <p class="note kin"></p>
    <p class="note voice"></p>
  </div>`);
  let engine = null, front = null, says = '';
  node.prepend(back);
  const q = s => back.querySelector(s);
  /** Show one side. The other is `hidden`, so nothing on it can be reached with Tab. */
  const turn = toBack => { back.hidden = !toBack; front.hidden = toBack; };
  /** Draw both sides. `typing`: the name is being typed, and what stands in its box is left alone. */
  const paint = ({ typing = false } = {}) => {
    const built = asBuilt(engine.id), told = frontFor(engine), now = JSON.stringify(told);
    if (now !== says) {                          // the same again keeps its face: a new one would turn in afresh
      const face = cardFace(told);
      face.hidden = !back.hidden;
      front?.remove();
      node.prepend(face);
      front = face;
      says = now;
    }
    if (!typing) q('.name').value = engine.name;
    q('.kin').textContent = `Figures from: ${engine.kin}${engine.drive && Object.hasOwn(DRIVES, engine.drive) ? ` · Drive: ${DRIVES[engine.drive]}` : ''}`;
    q('.voice').textContent = voiceLineFor(engine);
    for (const f of FIELDS) {
      const row = q(`[data-f=${f}]`);
      row.querySelector('input').value = engine[f];
      row.querySelector('b').textContent = `${engine[f]} ${LABEL[f][1]}`;
      row.querySelector('i').textContent = engine[f] === built[f] ? '' : `built ${built[f]}`;
    }
  };
  const changed = () => { keep(engine.id, engine); paint(); onChange(engine); };
  for (const f of FIELDS) q(`[data-f=${f}] input`).addEventListener('input', e => { engine[f] = Number(e.target.value); changed(); });
  q('.name').addEventListener('change', e => { engine.name = e.target.value.trim().slice(0, 28) || asBuilt(engine.id).name; changed(); });
  q('.name').addEventListener('keydown', e => e.stopPropagation());      // typing a name must not drive the train
  q('.reset').addEventListener('click', () => { Object.assign(engine, asBuilt(engine.id)); keep(engine.id, null); paint(); onChange(engine); });
  const api = {
    node, open: false,
    show(e, { back: toBack = false } = {}) {
      const again = api.open && e === engine;
      engine = e;
      paint({ typing: again && document.activeElement === q('.name') });
      if (!again || toBack) turn(toBack);
      node.hidden = false; api.open = true;
    },
    hide() { node.hidden = true; api.open = false; onHide(); },
  };
  node.querySelector('.turn').addEventListener('click', () => turn(back.hidden));
  node.querySelector('.close').addEventListener('click', () => api.hide());
  return api;
}
