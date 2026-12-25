# How it fits together

`island/index.html` is the files listed in `dev-tools/manifest.txt`, joined in order.

- `python3 dev-tools/build.py` rebuilds the page.
- `python3 dev-tools/build.py --live FILE` writes the copy that runs on Claude.
- `python3 dev-tools/build.py --check` confirms the page matches its sources.

## Limits of this first split
The files are slices of one script, not modules. They share one scope, and most of those from
`engine/scene/setup.js` to `engine/core/boot.js` are inside one `start()` function, so a file
cannot be loaded or tested alone and the order in the manifest matters.

The folders show what belongs where, but `engine/` still refers to island things by name.
Turning the engine into real modules with explicit inputs is the next step.

A line beginning `kit:` in the manifest names real modules shared with the test room in `aural/`. The build wraps them in one
function, `soundKit()`, so a change made there reaches the island at the next build.

`dev-tools/in-page/` is part of the published page, so it is in the manifest too.

`assets/sources/` holds the models and textures that `assets/data/` is packed from. They are not part of the page.

`island/phase-1.5/` is an earlier milestone with its own sources and checks, left as it was.

## Outside services
None are needed. `island/three/` is three.js 0.188.0 from npm, minified with terser, and must sit beside the page wherever it is hosted.

When the page runs as a Claude artifact it also uses Claude's database for live placing, the laser dot, captures and the speed log. Elsewhere those stay switched off and the placed objects come from `assets/world/recipes.js`. `assets/data/placed-objects.json` is a copy of that database from 24 December 2026, including hidden and removed objects; the page does not read it.

See [source-map.md](source-map.md) for what each file holds.
