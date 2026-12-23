# New island: Phase 1

A hand-painted 3D island for iPhone, in one HTML page. It draws with three.js 0.188.0, loaded from jsDelivr.

Phase 1 holds the sea, the worn island with its meadows, black beaches and basalt columns, the stepped shelves on the
north and east slopes, gentle rain under a low sun, dual-stick and tilt flight down to skimming height, and live shadows.

## Files
- `index.html`: the finished page, built from the files below.
- `story.js`: the scene, its shaders and the controls.
- `head.html`: markup and styles.
- `rocks.js`, `grain.js`: packed stone shapes and surface texture.
- `build.py`: run `python3 build.py` to rebuild `index.html`.

## Checks
These need Node, Playwright with Chromium, and three.js: `npm install --prefix deps three@0.188.0`.
- `node rig.js index.html sheet.png start,low,west 1.5` renders chosen views.
- `node flighttest.js` checks the sticks, tilt and collisions.
- `node shadowtest.js` checks that the travelling shadow map does not jump.
- `node speed.js old.html new.html` compares frame times.
- `node culltest.js old.html new.html` compares two builds pixel by pixel.
- `node motiontest.js` checks the motion permission cases.
