# Shared

**[Visit the island](island/)**: a hand-painted 3D island in your browser, with a stone ring, two moons and columns that rise from the sea.

[engine/godot/player.gd](engine/godot/player.gd) : The player script modified from the Brakeys Godot tutorial. Refactored and expanded to include a dodge roll, variable height jump and coyote-time.

## Layout
- `engine/`: reusable systems (scene, flight, walking, input, building, UI).
- `assets/`: the island's art, data, materials and page markup.
- `dev-tools/`: the build script and in-page diagnostics.
- `documents/`: how it fits together.
- `island/`: the published page, built from the above.
