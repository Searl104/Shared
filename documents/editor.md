# The level editor (Shape)

Shape is a level editor inside the island. `engine/builds/hands.js` chooses and moves things, with its parts in `engine/builds/hands/` (outline, gizmo, changes to recipes, keys, export). `tree.js` is the scene outliner, `inspector.js` the details. Everything else lives in `engine/builds/editor/`, one file for each job, and signs up with `core.js`.

All files are slices of ONE script, joined in the order of `dev-tools/manifest.txt`: no import/export. `THREE, scene, camera, canvas, island, builds, marks, laser, facing, gimbal, clamp, draw, add, material, headset, walking, METER, HALF, $` (`$('id')`) are already in scope. Wrap each file in `const NAME = (() => { … })();`. Names inside a file are free; the outer name must be unique. Call `draw()` after changing anything visible. 5 units are 1 metre (`METER`). Turns are degrees clockwise in the editor.

## What a file can use

- `editor.command({ id, title, group, keys, run, enabled })`: keys such as `'Ctrl+Shift+KeyA'` (order Ctrl, Alt, Shift). It shows up in the command search and the list of shortcuts by itself.
- `editor.addTool({ id, title, icon, hint, enter, leave, down(met, e), drag(met, e), up(met, e), frame(now, dt) })`, `editor.use(id | null)`, `editor.tool`. While in use it gets the presses on the view; `down` returning `false` lets the press choose as usual. `met`: `{ point: [x, y, z], normal, away, on, id, item }`; `point` is missing for sky. Escape leaves the tool. With a mouse the view turns as it moves and `met` is what lies in the middle, so painting is done by holding the button and looking around; on a touch screen `met` is under the finger.
- `editor.panel({ id, title, icon, side: 'left' | 'right' | 'bottom', order, build(el), refresh(), opened(), closed() })` returns `{ el, open, set(want), toggle() }`.
- `editor.ui`: `el, button, row, group, note, number, slider, toggle, select, text, line, quiet`. Use these, so that panels match and typing never steers.
- `editor.style(css)`, `editor.on('change' | 'tool' | 'panel' | 'shape' | 'frame' | 'commands' | 'ran', f)`, `editor.kept(key, or)`, `editor.keep(key, value)` (this browser only).
- `hands`: `on`, `chosen` (`null`, `{ mark }` or `{ leads, refs, keys, whole }`), `pieces()` and `all()` (`[{ id, n, shape, x, y, z, turn, size, box, locked }]`), `pick({ leads: [{ id, n }], whole }, more)`, `choose(null)`, `transform([{ id, n, x, y, z, turn, size }], title)` for exact places as one undo step, `edit([[id, recipe or null]], title)` to write recipes as one undo step (copy them with `structuredClone` first), `ghost(recipes | null)` to show pale shapes before they are kept, `aim()` (what the laser or the free pointer is on), `values()`, `set()`, `duplicate()`, `remove()`, `drop()`, `focus()`, `flag()`, `undo()`, `redo()`, `unused(base)` for a new id, `kinds`, `titled(id)`, `say(text)`, `look(want)` (mouse look on or off), `looking`, `snap`.
- `marks.past`, `marks.future`: the undo steps, each with `title` and `time`.
- `builds.recipes` (Map id → recipe), `builds.stones`, `builds.hidden`; `layOut(recipe, island.height)` in `layout.js` says what a recipe makes. `island.height(x, z)` is the ground.

Rules: every lasting change goes through `hands.edit` or `hands.transform`, so it can be undone and is saved. Never touch `risers`. Leave what is locked alone. Nothing heavy in `frame`. Nothing is loaded from outside.

## Keys already taken

W A S D, arrows, Space, Shift (flying); Q E − + PageUp PageDown (turn, size, height); Tab, Escape, Delete, Enter; G C L X (outside Shape); M, F, H, N, B, End, Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z, Ctrl+D.

The editor's own keys are listed in the page itself: press `?` while Shape is open, or `Ctrl+K` to search every command. A key may be shared if only one of its commands is `enabled` at a time.
