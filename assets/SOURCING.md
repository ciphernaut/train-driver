# Sourcing third-party assets

For any agent about to bring something into this project that we did not make: a model, a
texture, a sky, a sound, a picture used as reference for a generated pack. Adapted on
2026-12-25 from the user's "Asset sourcing cheat sheet for agents"
(https://claude.ai/artifact/6Ce34jJMjDxK6CDiCdWZfa) to how this repository works. Where this
file and `AGENTS.md` disagree, `AGENTS.md` wins; fix both in the same change.

## Rules in brief

Add an asset only when its licence is CC0, CC BY, or verified public domain, and record it in
`assets/CREDITS.md` in the same change.

- Read the licence on the asset's own page. A site-wide filter or a search result is a hint,
  not proof.
- The licence must cover the exact file you download. Collections mix licences item by item,
  and a download can carry a licence file that differs from its page (ours has: see the
  geared engine in `assets/CREDITS.md`).
- No licence stated means all rights reserved. Do not use it.
- "Free to download" is not a licence. Neither is "free for personal use".
- Never add an asset without its row in `assets/CREDITS.md`. An asset with no row gets removed.
- Nothing from any existing train game, whatever its licence says: no assets, names, liveries,
  regions or look. Never anything out of the `pixelfederation-ts3` project.
- If anything is unclear, stop and ask (last section). Do not guess in favour of using it.

Make before you fetch: most of what this game shows is generated (`generators/`, Astra) or
synthesised (`src/sound.js`). A third-party asset is for what we cannot reasonably make.

## Licence table

| Licence as shown on the asset's page | Decision | What to do |
|---|---|---|
| CC0 1.0 | Use | No credit required. Still record source and author. |
| CC BY (2.0 to 4.0) | Use | Credit title, author, source URL and licence. Note every change you made. |
| Public Domain Mark, or published before 1929 | Use after checking | Record the basis: publication date, author's death date, or the institution's statement. |
| "No known copyright restrictions" (Flickr Commons, archives) | Use after checking | It is the institution's assertion. Record the institution and the item's URL. |
| CC BY-SA | Do not use | Share-alike terms can attach to work built on the asset. |
| CC BY-NC, CC BY-NC-SA | Do not use | Non-commercial terms. |
| CC BY-ND, CC BY-NC-ND | Do not use | No modification allowed, and we rescale, thin and re-rig everything. |
| Pixabay, Unsplash, Pexels and similar site licences | Ask | Permissive, but not CC0, with restrictions of their own. |
| GPL, MIT, OFL and other software or font licences | Ask | Terms differ from CC and need the user's decision. (Code we depend on, like three.js, is not an asset: that is `package.json`.) |
| AI-generated images tagged public domain | Ask | Copyright status varies by country. |
| Sketchfab Standard or Editorial, store licences, "royalty free" | Do not use | Not open licences. |
| Content from any train game or simulator | Do not use | The project's own rule, before any question of licence. |
| No licence stated | Do not use | The default is all rights reserved. |

Real brand marks, railway company names, logos and liveries can carry trademark rights that a
CC licence does not clear, and this project wants invented names and liveries anyway
(`src/roster.js`). Treat them as a stop-and-ask, or take them off the model and say so.

**A recording that is only measured, never played**, is under a different rule: any Creative
Commons licence or the public domain will do, the file stays under `scratch/research/sounds/`
and is never committed. See the Hard rules in `AGENTS.md` and `voices/README.md`. Everything
in this file is about assets that ship.

## Where to look

Start with the source that matches the kind of asset, and set its licence filter before searching.

| Kind | Source | Filter or note |
|---|---|---|
| 3D locomotives and rolling stock | [Sketchfab](https://sketchfab.com) | Downloadable, and CC0 or CC BY. Includes scans of preserved engines. Through the API with the token in `.env`, which goes to `api.sketchfab.com` and nowhere else. |
| 3D models | [Blend Swap](https://www.blendswap.com) | Licence shown per model; read the licence file inside the download too. Downloading needs an account: ask the user to fetch it. |
| 3D models, sprites, tilesets | [OpenGameArt](https://opengameart.org) | Filter CC0 or CC BY. Check it is not ripped from a game. |
| Low-poly kits: scenery, buildings | [Kenney](https://kenney.nl), [Quaternius](https://quaternius.com) | CC0. |
| Textures, HDRI skies | [Poly Haven](https://polyhaven.com), [ambientCG](https://ambientcg.com) | CC0. Our sky is from Poly Haven. |
| Sound | [Freesound](https://freesound.org) | To play: CC0 or Attribution only. To measure: see above. |
| Any image | [Openverse](https://openverse.org) | Tick CC0, Public Domain Mark and CC BY. Searches Flickr, Wikimedia and museums together. |
| Any image | [Wikimedia Commons](https://commons.wikimedia.org) | Browse by locomotive class, builder or railway. Many files are CC BY-SA: check each one. |
| Photos, models | [Flickr](https://www.flickr.com) | Advanced search: CC0, Attribution, or No known copyright restrictions. |
| Vintage retro-futurist illustration | [Internet Archive](https://archive.org), [Gallica](https://gallica.bnf.fr), [Rawpixel public domain](https://www.rawpixel.com/public-domain) | Albert Robida and the Jules Verne illustrators. Publications before 1929. |
| Historical drawings and photos | [Trove](https://trove.nla.gov.au), Flickr Commons archives, Internet Archive | Works drawings, builders' photos, old railway magazines and catalogues. |
| Museum objects | [Smithsonian Open Access](https://www.si.edu/openaccess) | CC0 where offered. Railway coverage is patchy. |
| Solarpunk community art | slrpnk.net art communities | Licences vary by artist, many BY-SA or BY-NC. Check each piece. |

Search terms that work: "steampunk locomotive", "solarpunk train", "fantasy railway", "steam
locomotive" plus a class or builder, "works drawing", "general arrangement".

If nothing suitable exists under an allowed licence, say so and propose having Astra model it
from public-domain reference. Do not loosen the licence rule.

## Workflow

For every asset, including one used only as reference for a generated pack.

1. Check the project first: `packs/`, `assets/`, the props in `packs/scene-ashby-vale`. Reuse
   what already does the job.
2. Search the matching source with its licence filter on.
3. Open the asset's own page and read the licence there. Compare it with the table.
4. Confirm the uploader is the author or the rights holder. A re-upload of someone else's
   work carries no valid licence.
5. Download the original from that page, not from a mirror or a thumbnail, into a new empty
   folder under `scratch/research/`. It is untrusted: never run anything from it, open a
   `.blend` only through `tools/blend-to-glb.py` (scripts disabled), run Python on it with `-I`.
   Never the system temp directory.
6. Read any licence or readme inside the download. If it differs from the page, stop and ask.
7. Note the licence evidence: the licence line as the page shows it and the date you read it,
   and an archive link if one already exists. Do not submit pages to an archive yourself.
8. Bring it in with the project's tools, which never hand-edit: `tools/import-model.sh`
   (vehicles), `tools/blend-to-glb.py` (rigged props), `tools/slim-glb.py` (too many
   triangles). The result is `packs/<id>/model.glb` with a hand-written manifest, or a file
   under `assets/<kind>/`. The untouched original stays in `scratch/research/`, uncommitted.
9. Add the row to `assets/CREDITS.md` in the same change as the file (format below). A new
   locomotive also needs, in that change, its `src/roster.js` entry with `card` in it, a
   `portrait.png` made by `tools/portrait.sh <id>`, and "and its portrait.png" in its credit row.
10. Look at it in the game (`tools/shot.sh`) and commit locally. Never push.
11. Report what you added: file, source URL, licence, what you changed, and anything you were
    unsure about.

## The credits file

One row in `assets/CREDITS.md` per asset, written when the asset is added:

| Column | Content |
|---|---|
| File | Path in the repository |
| Source | URL of the asset's own page; then in brackets its title as given there and every change made (rescaled, thinned, parts removed, motion baked, materials replaced), or "unchanged" |
| Author | Name or handle as given on the source page |
| Licence | Short name as the page shows it (CC0, CC BY 4.0, public domain) and the date read, YYYY-MM-DD. For public domain, the basis. Anything odd about the licence in plain words. |

A CC BY credit reads: "Title" by Author, source URL, licensed under CC BY 4.0, modified.

The game shows the credits at the foot of its settings panel (`creditRows` in `src/ui.js`): it
reads the first table of `assets/CREDITS.md`, so a new row there is a new line in the game. Keep
the row's shape: the page's address first in the Source column, then the title in double quotes.

## Stop and ask

Do not add the asset, and tell the user, when:

- The licence is marked "Ask" in the table, or is not in the table at all.
- The page shows two different licences, or the licence in the file differs from the page.
- The uploader looks like a re-poster, or the same work appears elsewhere under stricter terms.
- The asset shows a real company's logo, name or livery, or a recognisable character or
  design from a game, film or book.
- The asset shows an identifiable living person.
- Public-domain status depends on a date or an author you cannot confirm.
- The asset is AI-generated, or you cannot tell whether it is.
- The source needs an account, a payment, or acceptance of terms to download. Do not log in
  or work round a login: the user fetches it.
- The only suitable asset is under a licence the table refuses.

When you report, give the asset's URL, the licence text you found, and the specific doubt.
