# Source map

In build order (`dev-tools/manifest.txt`).

| File | What it holds |
|---|---|
| `assets/page/head.html` | Markup head: metadata, styles, three.js import map |
| `assets/page/body.html` | Canvas, controls, dialogs and the opening script tag |
| `engine/ui/view.js` | Controls that show on touch and fade away |
| `engine/core/config.js` | World sizes and loop timing |
| `assets/data/packed-art.js` | Packed textures and sculpted stone shapes |
| `engine/shaders/common.js` | Light, noise, sky and ground shader pieces |
| `assets/materials/paintings.js` | Clouds, moons, waves and island, painted once at load |
| `engine/shaders/shadows.js` | Live shadows, column growth, shadow casters |
| `engine/builds/commands.js` | One-line commands that mark, preview or build |
| `assets/world/recipes.js` | Placed objects and column kinds |
| `engine/builds/layout.js` | Turns a recipe into stones |
| `assets/data/seats.js` | Sculpted seats |
| `assets/world/land.js` | Calendar times, wells, heaps, trail and trodden yard |
| `assets/materials/ground-stone.js` | Ground and stone shaders |
| `engine/foliage/plant-maker.js` | Grows and shades a plant from its packed model |
| `assets/plants/plants.js` | What the six plant models can't say: fading, sway, far-off stand-ins. The models are in `assets/sources/plants/` |
| `engine/foliage/shaders.js` | Plant shaders |
| `assets/world/sowing.js` | Where each plant grows |
| `assets/materials/water-sky.js` | Water and sky dome shaders |
| `assets/world/island.js` | The island's shape, columns and coast |
| `engine/core/loaders.js` | Unpacks rocks and textures |
| `engine/core/tuner.js` | Resolution controller |
| `engine/scene/setup.js` | start(): renderer, camera, render targets |
| `engine/scene/stones.js` | Instanced stones and culling |
| `engine/scene/plants.js` | Plant beds, shade and draw distance |
| `engine/scene/ground-shadows.js` | Ground plots and sun shadow maps |
| `engine/scene/heavens.js` | Sun and moons over time |
| `engine/builds/builds.js` | Instanced builds |
| `engine/builds/hands.js` | Shape: choose, move, turn, resize and remove placed things by hand |
| `engine/builds/hands/outline.js` | The lines round what is chosen, and pale previews |
| `engine/builds/hands/gizmo.js` | The gizmo’s handles, and which one the pointer is on |
| `engine/builds/hands/changes.js` | Names, folders, hiding, locking, copies, new things |
| `engine/builds/hands/keys.js` | Shape’s toolbar and keys |
| `engine/builds/hands/export.js` | The Export button |
| `engine/builds/tree.js` | The tree of everything on the island, shown while Shape is open |
| `engine/builds/inspector.js` | The details panel (exact position, turn, size, snapping) and the palette of new objects |
| `engine/builds/editor/core.js` | What every editor tool, panel and command signs up with |
| `engine/builds/editor/chrome.js` | The editor’s look: bars, docks, command search, shortcuts |
| `engine/builds/editor/select.js` | Box select, filters, saved selections, isolate |
| `engine/builds/editor/transform.js` | Align, distribute, mirror, randomise, nudge |
| `engine/builds/editor/assets.js` | The assets browser, placing with a preview, prefabs |
| `engine/builds/editor/generate.js` | Rings, lines, grids and more, with live settings |
| `engine/builds/editor/paint.js` | Brushes: scatter, erase, push, resize, clear plants |
| `engine/builds/editor/environment.js` | Previewing time of day, weather and light |
| `engine/builds/editor/history.js` | Undo steps, saved versions, clipboard, layout files |
| `engine/builds/editor/viewport.js` | Camera views, map, measuring, grid and labels |
| `engine/builds/marks.js` | Glowing orbs, lines, rings and previews |
| `assets/world/sky-rain.js` | Sky dome, sea and rain |
| `engine/scene/paint-draw.js` | One-time painting and reflection |
| `engine/flight/collision.js` | Flight floor and solid stones |
| `engine/input/gamepad.js` | Game controller |
| `engine/flight/gimbal.js` | Camera gimbal and view lock |
| `engine/input/pointer-wheel.js` | Pinch, scroll and tilt wheel |
| `engine/walk/ground.js` | The simple ground for feet: stones as round posts, steps as ramps |
| `engine/walk/walk.js` | On foot: walk, run, jump |
| `engine/flight/fly.js` | Drone movement |
| `engine/input/motion.js` | Phone tilt |
| `engine/input/sticks-keys.js` | Thumb sticks and keyboard |
| `dev-tools/in-page/collision-view.js` | Paints what stops you |
| `engine/sound/physics.js` | Every sound of the island, made live from physics on the audio thread: see `sound.md` |
| `engine/sound/balance.js` | The sound balancer |
| `engine/sound/sound.js` | The Sound button, and what it tells the physics about the ground, shore, plants and stones around us |
| `engine/core/render.js` | The frame loop |
| `assets/world/calendar-ring.js` | The ring's six signs |
| `engine/laser/laser.js` | Pointing dot |
| `dev-tools/in-page/layer-tracker.js` | Per-layer frame cost |
| `dev-tools/in-page/speed-log.js` | Frame rate label and log |
| `engine/scene/sky-clock.js` | Notes the time of day for the sky page |
| `engine/ui/controls.js` | Draw, resize, pause, settings |
| `engine/ui/marking-bar.js` | Command bar |
| `engine/ui/capture.js` | Screenshot, observer and capture |
| `engine/core/boot.js` | Start-up and saved state |
