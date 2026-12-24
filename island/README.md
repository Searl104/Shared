# New island: Phase 1.5

A hand-painted 3D island for iPhone, in one HTML page. It draws with three.js 0.188.0, loaded from jsDelivr.

Phase 1 holds the sea, the worn island with its meadows, black beaches and basalt columns, the stepped shelves on the
north and east slopes, gentle rain under a low sun, dual-stick and tilt flight down to skimming height, and live shadows.

Phase 1.5 adds a large lit Christmas tree on the peak, relaid moss on the columns, a camera tilt wheel, controls that fade
from view, a frame rate label with a private speed log, and a resolution that adjusts itself to hold 60 frames a second.

## Files
- `index.html`: the finished page, built from the files below.
- `story.js`: the scene, its shaders and the controls.
- `head.html`: markup and styles.
- `rocks.js`, `grain.js`: packed stone shapes and surface texture.
- `build.py`: run `python3 build.py` to rebuild `index.html`.

- `tuner.js`: a copy of the resolution controller in `story.js`, for `tunertest.js`.

## Checks
These need Node, Playwright with Chromium, and three.js: `npm install --prefix deps three@0.188.0`.
- `node rig.js index.html sheet.png start,low,xmas4 1.5` renders chosen views.
- `node flighttest.js index.html` checks the sticks, tilt and collisions.
- `node treetest.js` flies at the Christmas tree from all sides.
- `node wheeltest.js` checks the tilt wheel.
- `node uitest.js` checks that the controls fade and return.
- `node logtest.js` checks the speed log.
- `node tunertest.js` runs the resolution controller against simulated phones.
- `node shadowtest.js` checks that the travelling shadow map does not jump.
- `node speed.js old.html new.html` compares frame times.
- `node culltest.js old.html new.html` compares two builds pixel by pixel.
- `node motiontest.js` checks the motion permission cases.
