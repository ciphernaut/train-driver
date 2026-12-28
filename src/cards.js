// The collection: a panel with a small card of every engine the player has or has come upon, in the
// order of their numbers, any of which opens large over the others and can be turned over there.
// Which cards there are is src/collection.js's to say, and a card is drawn by src/card.js; the
// frame is in index.html (#cards). How many there may be yet to find is told nowhere.
import { cardFace } from './card.js';

/**
 * `box` is the panel. `ids()` gives the pack ids of the player's cards in order, `engineOf(id)` the
 * engine to show for one, `frontFor(engine)` what its front says (cardFront), and `makeBig(onHide)`
 * the card that opens large (a buildCard). Returns { open, toggle(), show(id), back(), close(),
 * refresh() }: `show` opens the panel with that card large, or only the panel if the player has no
 * such card; `back` puts the large card away and says whether one was up; `refresh` draws anew what
 * is on screen, the large card staying on the side it is on.
 */
export function buildCards(box, { ids, engineOf, frontFor, makeBig }) {
  const hand = box.querySelector('.hand'), over = box.querySelector('.big');
  let up = null;           // the engine whose card is large: kept, since engineOf may make a new one at every call
  const says = [];         // what each small card in the grid was drawn from
  const big = makeBig(() => { up = null; over.hidden = true; });
  over.append(big.node);

  /** The grid, making again only the small cards that would read differently. */
  function paint() {
    const now = ids();
    now.forEach((id, i) => {
      const front = frontFor(up?.id === id ? up : engineOf(id)), said = JSON.stringify(front);
      if (said === says[i]) return;
      const face = cardFace(front, { small: true });
      face.addEventListener('click', () => enlarge(id));
      if (hand.children[i]) hand.children[i].replaceWith(face); else hand.append(face);
      says[i] = said;
    });
    while (hand.children.length > now.length) hand.lastChild.remove();
    says.length = now.length;
  }
  function enlarge(id) {
    up = engineOf(id);
    over.hidden = false;
    over.scrollTop = 0;
    big.show(up);
  }
  function back() {
    if (!up) return false;
    big.hide();
    return true;
  }
  function open() { box.hidden = false; paint(); }
  function close() { back(); box.hidden = true; }

  // A tap beside the large card puts it away; a slider or a word dragged off the card's edge does not.
  const beside = e => !e.target.closest('.tc-holder');
  let began = true;        // did the press that makes this click begin beside the card?
  over.addEventListener('pointerdown', e => { began = beside(e); });
  over.addEventListener('click', e => { if (began && beside(e)) back(); began = true; });

  return {
    get open() { return !box.hidden; },
    toggle() { if (box.hidden) open(); else close(); },
    show(id) { back(); open(); if (ids().includes(id)) enlarge(id); },
    back,
    close,
    refresh() { if (box.hidden) return; paint(); if (up) big.show(up); },
  };
}
