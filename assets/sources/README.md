# Art sources

What `assets/data/packed-art.js` and `assets/data/seats.js` are made from.

| In the page | Models | Sculpted by | Packed by |
|---|---|---|---|
| `ROCKS` | `stones/whole/`, `stones/rocks/` | `make.py`, then `whole.py` | `pack-whole.py` |
| `PARTS` | `stones/parts/` | `parts.py` | `pack-parts.py`, then move `parts.js` to `assets/data/column-parts.js` |
| `MONO` | `stones/mono/mono*` | `mono.py` | `pack-mono.py` |
| `SEATS` | `stones/mono/seat*` | `seat.py` | `seat.py` |
| `DAIS`, `CAPS` | `stones/dais/` | `dais.py` | `pack-dais.py` |
| `WRAP` | `stones/dais/plinth.glb` | `dais.py` | `wrap.py` |
| `GRAIN` | `textures/maps/` | hypbr | `grain.py` |
| `BUMP` | `textures/maps/` | hypbr | `bump.py`, then move `bump.js` to `assets/data/` |

- `.sculta` files are the editable models; `.glb` files are the same shapes, exported.
- Run each script from its own folder. Packing needs Python with numpy and Pillow, and writes a `.js` file to copy into `assets/data/`. Then run `python3 dev-tools/build.py`.
- Sculpting also needs the `sculta` command: `npm install -g sculta-3d@0.4.7` (GPL-3.0-or-later).
- The texture maps came from [hypbr](https://github.com/wrong-nebula/hypbr) at `83a0cb8` (MIT). Only the maps the scripts read are kept.

`python3 assets/sources/check.py` packs everything again and confirms it matches the page.

## Browsing
`dev-tools/art-browser/` shows every model and texture here. After adding or changing one, run `python3 dev-tools/art-browser.py` to refresh its list; give it a folder to gather a copy that can be hosted anywhere. Names and descriptions are at the top of that script. `textures/packed/` is written by it, from the page's own packed art. `three-addons/` is from three.js 0.188.0 (MIT).

## Plants

`plants/` holds a `.sculta` model, `.glb` export and preview of each of the six plants in `assets/plants/plants.js`. `plants/make.js` writes the `.sculta` files from that code, and after exporting, `plants/atlas.js` unwraps each stalk, blade, leaf and head, overlaid by kind, and draws `*-uv.svg`. The island still grows its plants from the code; nothing in the page uses these. `plants/texture.py` then puts hypbr maps into each `.glb` (bark, thatch, moss and cork, in grey so the model's colours show); `textured.png` shows the result.

## Stones with a test grid

`stones-uv/` holds an unwrapped copy of every model in `stones/` with a labelled test grid on it, made by `stones-uv/uv_grid.py`. `stones-grid.png` shows them and `stones-uv.png` their UV layouts. The page is not packed from these.

## The collection

`collection/render.js` renders every stone together under one world-space basalt shader made from hypbr maps: `collection.png` and `close.png`. `collection/gallery.js` assembles each of the 7 column bases with each of the 10 caps under the same shader: `gallery.png` and `gallery-back.png`.

## The shelter

`shelter/shelter.glb` is the shelter the island page builds in code, unwrapped, with base colour, normal and occlusion maps baked from the page's own stone shader. In metres, origin on the platform. `shelter/bake.js` rebuilds it from `island/index.html`; `shelter.png` shows it.

## The tower

`tower/tower.glb` is a raised hilltop built from the stones in `stones/parts`, carrying `shelter/shelter.glb`, with the hill's broad top drawn in to its foot (the GLB holds that ground) and a thin stair that leaves the island's trail and winds up round the tower. Metres; `scenes[0].extras.island_origin` says where it stands. `node tower/survey.js` reads the ground, trail and small stone sites off the island page, `python3 tower/build.py` builds the model and checks the sites are in sight from its floor (terrain only), and `tower/tower.png` shows it.
