# Shared

**[Visit the island](island/)**: a hand-painted 3D island in your browser, with a stone ring, two moons and columns that rise from the sea.

[engine/godot/player.gd](engine/godot/player.gd) : The player script modified from the Brakeys Godot tutorial. Refactored and expanded to include a dodge roll, variable height jump and coyote-time.

## Layout
- `engine/`: reusable systems (scene, flight, walking, input, building, UI).
- `assets/`: the island's art, data, materials and page markup.
- `assets/sources/`: the original stone models and textures, and the scripts that pack them.
- `dev-tools/`: the build script, in-page diagnostics, browser checks, the foliage viewer and the art browser.
- `documents/`: how it fits together, and how the laser pointer is read.
- `island/`: the published page, built from the above, with its copy of three.js.
- `sky/`: a small 3D orrery (`orrery.js`) that shows where the sun and moons are.
- `aural/`: Project Aural's test room. `listening.js` is the hearing itself, with no drawing in it, and `bending.js` its way round corners; `baked.js` the second method, baked volumes in four layers; `probes.js` the third, baked probes (run `node dev-tools/bake-aural.mjs` after changing the room); `room.js` the yard; `ambience.js` the fourth and chosen one, rain and surf as one breathing bed flavoured by the probes, with the other sources probe sampled; `sounds.js` what each thing sounds like, with the physics and the plan in `SOUNDS.md`; `bench.html` a page to hear each one alone, new beside old; `voices.js` plays them; `drops.js` single raindrops close by; `panorama.js` the picture of what each ear hears.
- `pictures/`: the album and flip show, and the front page pictures. Album pictures carry the time they were made (`dev-tools/tag-times.py`).
- `fonts/`: Alegreya (SIL Open Font License).

Nothing here loads from another site.
