# The headset view (branch `xr`)

Shows the island in a VR headset through the browser's WebXR. Made with the Valve Index in mind: its outward-turned lenses, its refresh rates (80 to 144 Hz) and its controllers.

**It is an untracked viewport for now.** Each eye gets its own picture, so there is depth and true size (5 units to the metre), but the view is steered as on a screen. Turning your head does not turn the view, and the controllers' positions are not read. A view that moves without your head can make you queasy: start on foot or standing still, and keep turns short.

## Try it on a PC
1. Start SteamVR with the Index connected, and make SteamVR the OpenXR runtime (SteamVR, Settings, OpenXR).
2. Get the branch and serve the folder. WebXR only works from `localhost` or an https address, not from a file opened directly:
   ```
   git clone -b xr https://github.com/Searl104/Shared.git
   cd Shared
   python -m http.server 8000
   ```
3. In Chrome or Edge, open `http://localhost:8000/island/`, then Controls, then **Headset**. The button only shows when the browser finds a headset. Press it again to leave.

The Claude artifact does not offer the button if the app around it keeps WebXR from the page.

## Steering
An ordinary game controller works as usual, but for zoom. Without one, the Index controllers do the same job: left stick moves, right stick turns and climbs, triggers tilt (on foot: right runs, left hurries time in the ring), right A locks the view or jumps, right B pauses, right stick press walks or flies, left stick press resets the view.

## How it is built
`engine/xr/headset.js` runs the session and hangs two eyes from the island's one camera. The session asks for the `viewer` space, which moves with the head: that is what makes it untracked. For tracking, ask for `local-floor` instead and move the camera by the head's pose.
Shadows and culling are done once for both eyes; the sea's reflection and the picture once for each. Sharpness follows the headset's own refresh rate, down to half, where the browser can scale the picture.

Check it without a headset: `node dev-tools/checks/headset.js picture.png`. It has not yet been tried on a real one.
