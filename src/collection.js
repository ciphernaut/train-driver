// The engine cards: which ones the player has, their numbers and everything a card's front prints.
// What the player has found or seen is handed in (`got`, pack ids in the order got: gotCards in
// src/settings.js). Pure: no three.js, no DOM.
import { ROSTER, RANGE, FIELDS, asBuilt, engineFacts } from './roster.js';
import { oldTip, MPH, bothUnits } from './limits.js';

/**
 * The cards the player has, in the order of their numbers: every engine that need not be found, in
 * the roster's order, then those got that have to be (`toFind`), in the order got, each once. An id
 * the roster does not have is left out.
 */
export function cardIds(got = [], roster = ROSTER) {
  const had = Object.keys(roster).filter(id => !roster[id].toFind);
  const met = got.filter(id => Object.hasOwn(roster, id) && roster[id].toFind);
  return [...had, ...new Set(met)];
}

/** The number on an engine's card, from 1; null if the player has no card of it. */
export const cardNumber = (id, got = [], roster = ROSTER) => cardIds(got, roster).indexOf(id) + 1 || null;

/** How big the picture on an engine's card is (made by tools/portrait.sh, which reads it here). */
export const PORTRAIT = { widthPx: 720, heightPx: 360 };

/** Where the picture on an engine's card is; null for an engine the roster does not have. */
export const portraitUrl = (id, roster = ROSTER) => (Object.hasOwn(roster, id) ? `./packs/${id}/portrait.png` : null);

const thousands = n => n.toLocaleString('en-GB');
const BARS = {
  powerKW: ['Power', v => `${thousands(v)} kW`],
  effortKN: ['Pull', v => `${thousands(v)} kN`],
  topKmh: ['Speed', v => bothUnits(v / 3.6)],
  weightT: ['Weight', v => `${thousands(v)} t`],
};

/**
 * What the front of an engine's card says. `engine` is the engine as it runs (engineFor): the name is
 * the player's, but the bars are always the figures as built, and `altered` says the player's differ.
 * `number` is its card's (cardNumber), `state` where its improvement stands (engineFacts).
 */
export function cardFront(engine, { number = null, state = null } = {}) {
  const { id, name } = engine, built = asBuilt(id), facts = engineFacts(id, state);
  return {
    id, name, number,
    type: facts?.type ?? '',
    sub: [built.wheels, facts?.line].filter(Boolean).join(' · '),
    bars: FIELDS.map(field => {
      const [label, print] = BARS[field], [least, most] = RANGE[field];
      return { field, label, figure: print(built[field]), share: (built[field] - least) / (most - least) };
    }),
    facts: facts ? [
      { label: 'Burns', words: facts.burns },
      { label: 'Driven by', words: facts.drivenBy },
      { label: 'Gives off', words: facts.givesOff },
      { label: 'Gauge', words: facts.gauge.join(' and ') },
    ] : [],
    explorer: built.oldTrack ? `Rail explorer: stands ${Math.floor(oldTip(built) * MPH / 5) * 5} mph on disused track` : null,
    altered: FIELDS.some(f => engine[f] !== built[f]),
    seal: !!facts?.seal,
    earned: facts?.earned ?? null,
  };
}
