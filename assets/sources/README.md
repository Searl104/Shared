# Art sources

What `assets/data/packed-art.js` and `assets/data/seats.js` are made from.

| In the page | Models | Sculpted by | Packed by |
|---|---|---|---|
| `ROCKS` | `stones/whole/`, `stones/rocks/` | `make.py`, then `whole.py` | `pack-whole.py` |
| `PARTS` | `stones/parts/` | `parts.py` | `pack-parts.py`, then move `parts.js` to `assets/data/column-parts.js` |
| `MONO` | `stones/mono/mono*` | `mono.py` | `pack-mono.py` |
| `SEATS` | `stones/mono/seat*` | `seat.py` | `seat.py` |
| `DAIS`, `CAPS` | `stones/dais/` | `dais.py` | `pack-dais.py` |
| `SHELTER` | `shelter/shelter.glb` | edit the `.glb` itself | `pack.py`, then move `shelter.js` to `assets/data/` |
| `WRAP` | `stones/dais/plinth.glb` | `dais.py` | `wrap.py` |
| `GRAIN` | `textures/maps/` | hypbr | `grain.py` |
| `BUMP` | `textures/maps/` | hypbr | `bump.py`, then move `bump.js` to `assets/data/` |
| `SKINS` | the textures inside `plants/*.glb` | hypbr, `texture.py` | `pack-skins.py`, then move `skins.js` to `assets/data/` |

## Plants
The island grows its plants from `plants/*.glb`: `PLANT_MODELS`, packed by `node pack-plants.js` (move `plant-models.js` to `assets/data/`). To change one:

1. Edit its `.sculta` file. Keep every blade, leaf, stalk and head a piece of its own, named as now with a number.
2. In `plants/`: run `sculta` as at the top of `make.js`, then `node atlas.js`, `python3 texture.py`, `node pack-plants.js` and `python3 pack-skins.py`.
3. Move the two `.js` files to `assets/data/` and run `python3 dev-tools/build.py`.

The packing adds what a model can't hold: how leaves fold with distance, the plain stand-ins for far off, and the sway. A new plant also needs a line in `assets/plants/plants.js` and a place to grow in `assets/world/sowing.js`. `make.js` made the first models from `first-plants.js`; running it writes over the `.sculta` files.

## The cover over the book
`shelter/shelter.glb` is what the island builds: its shape, its colour map and its shade map, in metres, y up, with the platform at 0. Open it in Blender or any model editor, change it, and save it over the old one with its pictures inside, as one material.

- The colours are drawn as painted: stone, honed panels, moss and damp. The page adds the live light, rain, and a finer grain close by. Green parts count as moss and stay dull; the rest of the roof shines wet.
- The normal map is not used. It is all but flat, and the page has the stone's own bumps, finer.
- Where you walk, what stops the drone and where the roof drips are set in the engine, so moving the columns or the eaves needs those changed too.
- `bake.js`, `prepare.py` and `write.py` made it from the shelter the page used to build in code (commit `7250e12` and before), so they no longer run against the present page. `stones/shelter/` holds the untextured model it replaced, in named pieces.

- `.sculta` files are the editable models; `.glb` files are the same shapes, exported.
- Run each script from its own folder. Packing needs Python with numpy and Pillow, and writes a `.js` file to copy into `assets/data/`. Then run `python3 dev-tools/build.py`.
- Sculpting also needs the `sculta` command: `npm install -g sculta-3d@0.4.7` (GPL-3.0-or-later).
- The texture maps came from [hypbr](https://github.com/wrong-nebula/hypbr) at `83a0cb8` (MIT). Only the maps the scripts read are kept.

`python3 assets/sources/check.py` packs everything again and confirms it matches the page.

## Browsing
`dev-tools/art-browser/` shows every model and texture here. After adding or changing one, run `python3 dev-tools/art-browser.py` to refresh its list; give it a folder to gather a copy that can be hosted anywhere. Names and descriptions are at the top of that script. `textures/packed/` is written by it, from the page's own packed art. `three-addons/` is from three.js 0.188.0 (MIT).

## Plants

`plants/` holds a `.sculta` model, `.glb` export and preview of each of the six plants in `assets/plants/plants.js`. `plants/make.js` writes the `.sculta` files from that code, and after exporting, `plants/atlas.js` unwraps each stalk, blade, leaf and head, overlaid by kind, and draws `*-uv.svg`. `plants/texture.py` then puts hypbr maps into each `.glb` (bark, thatch, moss and cork, in grey so the model's colours show); `textured.png` shows the result.

## Stones with a test grid

`stones-uv/` holds an unwrapped copy of every model in `stones/` with a labelled test grid on it, made by `stones-uv/uv_grid.py`. `stones-grid.png` shows them and `stones-uv.png` their UV layouts. The page is not packed from these.

## The collection

`collection/render.js` renders every stone together under one world-space basalt shader made from hypbr maps: `collection.png` and `close.png`. `collection/gallery.js` assembles each of the 7 column bases with each of the 10 caps under the same shader: `gallery.png` and `gallery-back.png`.

## The casing round the book

`casing/casing.glb`: two halves of a basalt bed that lie shut over the book by night, and the works that open them at sunrise. A hanging stone sinks 167.5 mm; the toothed bar it hangs from turns two bronze wheels, they turn the hinges, and the halves swing up and out through 120 degrees. The file holds nine pieces, each standing on its own pivot, and the whole opening as an animation, "Wake" (8 seconds). It is in metres, Y up, with its origin where the book lies.

It was designed as real parts in 3D Builds, with every joint and tooth true and no collisions through its travel. `design/` has those part files, and `design.py FOLDER` writes them. To change the shape: edit `design.py`, run it, run `light.py design FOLDER` (plain-cut teeth, fewer sides to a round), export each part from there as STL, then `make.py FOLDER` and `pack.py`, and move `casing.js` to `assets/data/`.

In the page, `encase` in `engine/builds/builds.js` moves it, from the same few sizes.
