# Engine cards

2026-12-27. Status: awaiting the user's approval. Second of three designs that together make the
first mission (the others: `2026-12-27-narrow-gauge-design.md`,
`2026-12-27-radium-mission-design.md`). It may be built before or after the narrow gauge; the mission needs both.

## Why

The game is getting missions in which nothing tells the player what to do: they learn from what
is in the world and from each engine's card (`memory/missions-and-upgrades.md`). The user asked
that "all engine cards could carry stats about fuel type, propulsion methods, exhausts", that
they "look like collectable trading cards, full with stats and types, with an upgrade capable
hint on them", and that they be "vintage retrofuture collectable cards". The first mission's
puzzles are read off these cards: which engine is safe in a mine, which is a steam engine, what
Radium Queen lacks.

## Goals

1. Every engine has a card that looks like a collectable, in the look the user chose from three
   mockups: **the World's Fair look** (navy ground, orange and teal, sunburst rays behind the
   engine, wide-spaced capitals, figures as bars).
2. The card states what the engine burns, how it is driven, what it gives off and what gauge it
   runs on, beside the figures it has now.
3. The same facts the card prints are the facts the game's rules read, so a card can never
   mislead.
4. A collection shows the cards the player has. How many are still hidden cannot be told from it.
5. A card can carry a mark that the engine can be improved, without saying how.
6. The sliders that change an engine's figures are kept, on the back of the card.

## Not goals

- Trading, duplicates, rarity, packs, points or any count of cards to reach.
- Cards for wagons and coaches.
- A card back for hidden engines, blanks, or a total ("of 24"): the user, 2026-12-27: "leave the
  of 24 out as we may keep adding more, and hidden number should remain elusive".
- New figures for any engine, or any change to how an engine drives.

## Anti-goals

- An upgrade ladder: levels, costs, many small improvements. An improvement is one change a quest
  earns (`memory/missions-and-upgrades.md`).
- A card that tells the player what to do next.

## Approaches

For the engine's picture on the card:

1. **A portrait kept with each pack**, made by a tool from the pack's own model (a still against
   a plain light ground, so the card's rays show through it) and remade whenever the model
   changes. Costs a file a pack and a tool; the collection opens at once.
2. **Drawn live from the model when the card opens.** No files, never out of date; but the
   collection must load every found engine's model (one is 19 MB) to show its cards.
3. **A drawn emblem a type and no picture.** Cheapest; loses the collectable.

Chosen: **1** (my pick; the user left the how to me). The collection is a thing to browse, so it
must open at once, and a pack's portrait is reproducible like the pack.

For the look, three mockups were shown (a 1905 tobacco card, a 1939 World's Fair card, a brass
works plate); the user chose the World's Fair card.

## Design

### What a card shows

Front, top to bottom:

- A type badge (Steam, Turbine, Propeller, Gyroscope, Atomic, Air) and the card's number.
- The engine's portrait, over a sunburst.
- Its name, then its wheels and the line it belongs to.
- Four bars: power, pulling force, top speed, weight. Speed in km/h and mph together
  (`memory/semaphores-and-units.md`). Each bar is the figure's place in the range the sliders
  already allow.
- Four facts: **Burns**, **Driven by**, **Gives off**, **Gauge**.
- Where it applies: "Rail explorer" (today's line about disused track), and the improvement
  mark.

No footer count. The front shows the name the player has given the engine, and its figures as built,
with a small note if the player has altered them.

Back (the card turns over): the name to edit, the four sliders, "As built", where its figures
come from, and whose voice it has. That is, everything today's panel does.

### The facts

Each engine in `src/roster.js` gains four facts. The words below are proposals for the user to
correct; the class in the last column is what rules read.

| Engine | Burns | Driven by | Gives off | Class |
|---|---|---|---|---|
| Ashby Belle, Harrow Vale, Millbrook Mammoth, Copper Kestrel, Cinder, Brindle, Red Marten, Old Samson | coal | steam in cylinders | smoke and steam | smoke |
| Spindle | coal | a steam turbine | smoke and steam | smoke |
| Gadfly | naphtha | an air propeller | fumes | fumes |
| Brass Halcyon | nothing | a spun flywheel | nothing | none |
| Radium Queen | refined radium | an atomic pile, steam to pistons | vented steam | steam |
| (the mission's air engine) | nothing | stored air in cylinders | cold air | none |

- "Gives off" has a class beside its words: smoke, fumes, steam or none. Rules read the class
  (the mine's canary dies of smoke and fumes). A second fact, whether the engine has a boiler a
  hose could be put to, is true of the first two rows only; the card shows it through "Driven
  by", and the air engine's charging reads it.
- Gadfly's naphtha is the user's suggestion ("naphtha/diesel").
- **Gauge** reads standard, narrow, or "standard and narrow" for one that changes. It is held in
  the roster with the other three (not the real class's gauge in `facts`, which is for the
  voice), and a test fails if it disagrees with the engine's pack. (My call.)
- Radium Queen's class is steam, which harms nothing: fuelled, she may stand in the mine's first
  cavern. She has no boiler a hose could be put to.
- A fact may depend on the engine's state: Radium Queen's reads "refined radium: none aboard"
  until she is fuelled.

### The collection

- A "Cards" button opens the collection: the player's cards in a grid; one opens large and can
  be turned over. The card of the engine being followed opens the same way the panel does now.
- An engine has a card once the player **has it or has seen it**. An engine available from the
  start is had from the start. A hidden engine has no card, no blank and no place kept for it
  until the player's train comes on it.
- "Seen" is new, beside "found": an engine the player has come on but cannot yet drive (the
  mission's Radium Queen and air engine) has a card that says why through its facts alone.
- The collection is one, across all worlds: every engine in the roster that need not be found
  is had from the start, wherever it runs. (My call.)
- Numbers are given in the order the player gets the cards: engines had from the start first,
  in the roster's order, then each as it is found or seen. So a number never shows a gap. Numbers are worked out afresh each time, so when the mission takes
  Radium Queen away from a player who had her, the cards after hers move up one.
- Amnesia on the settings panel forgets the collection with everything else. `?found=` still
  says what is found for one visit, for checks.

### The improvement mark

- An engine with an improvement not yet earned carries a round orange seal: "Can be improved".
  It says nothing of what or how.
- Once earned, the seal goes and a line on the card names what it now has ("Charged with air",
  "Fuelled").
- Which engines have one is the mission design's business. This design provides the mark, the
  line, a fact that depends on state, and "seen": it keeps them (beside `found`) and gives an
  address option that says them for one visit, which the mission later sets. Until the mission
  is built no engine carries a seal, and Radium Queen's card reads as any other's; the seal and
  a state fact are shown in stills through the address option. (My call.)

### Look

The chosen mockup is kept at `.superpowers/brainstorm/482002-1798355543/content/card-styles.html`
(git-ignored; the middle card). To be kept from it: the colours, the sunburst behind the picture
with the picture's corner cut round, the badge, bars that run teal to orange, the facts under an
orange rule, the round seal. To be dropped from it: the footer count and the "?" card.

The card must be readable on a tablet and worked by touch. No web fonts are fetched: the game is
played over plain http on a local network and from a static host.

### Checking it

- Tests (Node): every engine in the roster has all four facts and a class; numbering by order
  with no gaps; a hidden engine has no card; a seen one has; altered figures do not change the
  front's printed figures.
- `tools/check-voices.mjs` after touching `src/roster.js`.
- Stills, looked at: the collection, a card front and back, a card with the seal, Radium Queen's
  card unfuelled; at 1280 by 720 and at a tablet's size.
- Every pack with an engine has a portrait, and a test fails if one is missing.
- `PORT=8124 tools/baseline.sh check` passes; the changelog gets an entry.

## Left to the builder

- Where the "Cards" button goes and how the grid scrolls.
- How a portrait is made and what size it is; how the flip is animated, if at all.
- How "seen" is stored beside "found".
- The exact wording of each engine's facts, within the table above once the user has corrected
  it.

## Open risks

- Imported engines (Red Marten, Harrow Vale) may photograph poorly against a plain ground; their
  portraits need a look each.
