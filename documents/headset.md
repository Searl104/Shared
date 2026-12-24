# The headset view (branch `xr`)

Shows the island in a VR headset through the browser's WebXR. Made with the Valve Index in mind: its outward-turned lenses, its refresh rates (80 to 144 Hz) and its controllers.

Your head is tracked: turn, lean and crouch, and the view follows. Flying and walking go toward wherever you look. Stepping or leaning takes your body along, so the stick always turns you about your own head. If you lean through something solid, the view goes with you and your body waits outside. The view always stays level, whatever the drone does. The controllers' positions are not used yet, only their buttons and sticks. A view that moves without you can make you queasy: start on foot, and keep stick turns short.

**Your size.** At 100% the island is at its true scale, five units to the metre, and you are 1.62 m tall to the eyes. That felt too big, so it starts at 70%: eyes closer together and nearer the ground, so everything stands about 1.4 times larger round you. Change it with the bumpers, with A and B on the left Index controller, or with "Your size in the headset" under Controls. It is remembered.

## Try it on a PC
1. Start SteamVR with the Index connected, and make SteamVR the OpenXR runtime (SteamVR, Settings, OpenXR).
2. Get the branch and serve the folder. WebXR only works from `localhost` or an https address, not from a file opened directly:
   ```
   git clone -b xr https://github.com/Searl104/Shared.git
   cd Shared
   python -m http.server 8000
   ```
3. In Chrome or Edge, open `http://localhost:8000/island/`, then Controls, then **Headset**. The button only shows when the browser finds a headset. Press it again to leave.

In the Claude artifact the button shows too, and tries. Claude has no permission for headsets that a page could ask for, so if it is refused the island opens from https://searl104.github.io/Shared/island/ in a tab of its own, where it is allowed.

## The orrery beside it
Open `http://localhost:8000/sky/` in another window of the same browser. It follows the island's sky live, in the headset too. Both must come from the same address: `localhost` and `127.0.0.1` count as different ones.

## Steering
An ordinary game controller works as usual, but the triggers no longer tilt the view, and the bumpers change your size instead of zooming. Without one, the Index controllers do the same job: left stick moves, right stick turns and climbs, on foot the right trigger runs and the left hurries time in the ring, right A locks the view or jumps, right B pauses, left A and B make you smaller and bigger, right stick press walks or flies, left stick press makes the way you are looking, and the height of your head, the new middle.

## How it is built
`engine/xr/headset.js` runs the session and hangs two eyes from the island's one camera. The drone or walker is the body. Just before a frame is aimed and drawn, `headset.through` moves the camera to where the head is within that body, and puts it back after, so flying and walking never see the difference.
Shadows and culling are done once for both eyes; the sea's reflection and the picture once for each. Sharpness follows the headset's own refresh rate, down to half, where the browser can scale the picture.

Check it without a headset: `node dev-tools/checks/headset.js picture.png`.
