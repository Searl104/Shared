# Art sources

What `assets/data/packed-art.js` and `assets/data/seats.js` are made from.

| In the page | Models | Sculpted by | Packed by |
|---|---|---|---|
| `ROCKS` | `stones/whole/`, `stones/rocks/` | `make.py`, then `whole.py` | `pack-whole.py` |
| `MONO` | `stones/mono/mono*` | `mono.py` | `pack-mono.py` |
| `SEATS` | `stones/mono/seat*` | `seat.py` | `seat.py` |
| `DAIS`, `CAPS` | `stones/dais/` | `dais.py` | `pack-dais.py` |
| `WRAP` | `stones/dais/plinth.glb` | `dais.py` | `wrap.py` |
| `GRAIN` | `textures/maps/` | hypbr | `grain.py` |

- `.sculta` files are the editable models; `.glb` files are the same shapes, exported.
- Run each script from its own folder. Packing needs Python with numpy and Pillow, and writes a `.js` file to copy into `assets/data/`. Then run `python3 dev-tools/build.py`.
- Sculpting also needs the `sculta` command: `npm install -g sculta-3d@0.4.7` (GPL-3.0-or-later).
- The texture maps came from [hypbr](https://github.com/wrong-nebula/hypbr) at `83a0cb8` (MIT). Only the maps the scripts read are kept.

`python3 assets/sources/check.py` packs everything again and confirms it matches the page.
