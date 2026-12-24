# New island

A hand-painted 3D island that tells its own story, in one HTML page. It draws with three.js 0.188.0 (MIT), kept beside it in `three/`.

- `index.html`: the published page. Do not edit it: change the sources in `engine/`, `assets/` and `dev-tools/`, then run `python3 dev-tools/build.py`.
- `phase-1.5/`: the earlier milestone, with its source files and checks. Its `build.py` rebuilds only that version.

## What is on it
- A carved basalt shelter on the hill, over a lectern with a leather book that opens as you come near.
- A path from the shelter, through a ring of six columns, to a pebbled spot with baskets and sitting stones by the beach.
- A moving sun, two moons with phases and eclipses, and a pattern that repeats every 12 days.
- A sign on each column of the ring that brightens as its event comes. The ring's gaps line up with sunrise and sunset.
- Six columns under the shoreline. Each rises for its own event and stands at full height for a quarter of a day.

The sun moves 20 degrees a minute. Stand still in the middle of the ring and a day passes in ten seconds.

## Getting about
Fly with the on-screen sticks, by tilting the phone, or with a game controller. Press the right stick to drop to the ground on foot.

## Placed objects
In the original, placed objects are kept in a database, so they can be moved while the page is open. This copy carries them in
`RECIPES`, near the top of the script. Without that database it can't save changes, the laser position or the speed log.
