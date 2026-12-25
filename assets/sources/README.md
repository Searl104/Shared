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
| `SKINS` | the textures inside `plants/*.glb` | hypbr, `texture.py` | `pack-skins.py`, then move `skins.js` to `assets/data/` |

## Plants
The island grows its plants from `plants/*.glb`: `PLANT_MODELS`, packed by `node pack-plants.js` (move `plant-models.js` to `assets/data/`). To change one:

1. Edit its `.sculta` file. Keep every blade, leaf, stalk and head a piece of its own, named as now with a number.
2. In `plants/`: run `sculta` as at the top of `make.js`, then `node atlas.js`, `python3 texture.py`, `node pack-plants.js` and `python3 pack-skins.py`.
3. Move the two `.js` files to `assets/data/` and run `python3 dev-tools/build.py`.

The packing adds what a model can't hold: how leaves fold with distance, the plain stand-ins for far off, and the sway. A new plant also needs a line in `assets/plants/plants.js` and a place to grow in `assets/world/sowing.js`. `make.js` made the first models from `first-plants.js`; running it writes over the `.sculta` files.

- `.sculta` files are the editable models; `.glb` files are the same shapes, exported.
- Run each script from its own folder. Packing needs Python with numpy and Pillow, and writes a `.js` file to copy into `assets/data/`. Then run `python3 dev-tools/build.py`.
- Sculpting also needs the `sculta` command: `npm install -g sculta-3d@0.4.7` (GPL-3.0-or-later).
- The texture maps came from [hypbr](https://github.com/wrong-nebula/hypbr) at `83a0cb8` (MIT). Only the maps the scripts read are kept.

`python3 assets/sources/check.py` packs everything again and confirms it matches the page.

## Browsing
`dev-tools/art-browser/` shows every model and texture here. After adding or changing one, run `python3 dev-tools/art-browser.py` to refresh its list; give it a folder to gather a copy that can be hosted anywhere. Names and descriptions are at the top of that script. `textures/packed/` is written by it, from the page's own packed art. `three-addons/` is from three.js 0.188.0 (MIT).
