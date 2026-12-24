# How it fits together

`island/index.html` is the files listed in `dev-tools/manifest.txt`, joined in order.

- `python3 dev-tools/build.py` rebuilds the page.
- `python3 dev-tools/build.py --check` confirms the page matches its sources.

## Limits of this first split
The files are slices of one script, not modules. They share one scope, and most of those from
`engine/scene/setup.js` to `engine/core/boot.js` are inside one `start()` function, so a file
cannot be loaded or tested alone and the order in the manifest matters.

The folders show what belongs where, but `engine/` still refers to island things by name.
Turning the engine into real modules with explicit inputs is the next step.

`dev-tools/in-page/` is part of the published page, so it is in the manifest too.

`assets/sources/` holds the models and textures that `assets/data/` is packed from. They are not part of the page.

`island/phase-1.5/` is an earlier milestone with its own sources and checks, left as it was.

See [source-map.md](source-map.md) for what each file holds.
