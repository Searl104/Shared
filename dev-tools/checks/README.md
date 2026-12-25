# Browser checks

They open `island/index.html` in headless Chromium. They need Node and Playwright.

| Command | What it checks |
|---|---|
| `node whole-site.js island/ 20` | One page of the site (any path) works with every outside address blocked |
| `node loads-alone.js` | The page loads by itself, and the ring and rising columns are there |
| `node aural-room.js PART` | What is heard at each spot in the aural test room, and that its page runs |
| `node island-sound.js` | The island's sound starts, names the ground in earshot and costs little |
| `node aural-bench.js` | The listening bench: every sound plays, and the sliders change it |
| `node orrery-follows.js` | The orrery keeps the island's time when both are served from one address |
| `node walking.js` | Walks set routes: arrivals, how even the ground feels, what a step costs. The high shelves are meant to stop it |
| `node shaping.js mouse basket` | Shaping by hand: choose, drag, turn, size, raise, delete, undo (`mouse` or `touch`; `basket`, `mark`, `lectern`, `many`, `arrows`, `slides`, `rings`, `export`, `tree`, `look`, `caught`, `editor`, `flags`, `new`, `new2`, `names`, `folders` or `outline`) |
| `node headset.js picture.png` | The headset view, with a make-believe Valve Index (branch `xr`) |
| `node outside-requests.js` | Every address the page asks for |
| `node rising-columns.js drip 0.9 1.3` | Columns rise between those two days, in the live loop |
| `node two-cycles.js drip` | Rising columns keep their hours over two 12-day cycles |
| `node sight-lines.js drip` | How much of each rising column can be seen from the ring and the plinth |
| `node basalt-cost.js opening` | Triangles and overdraw in the stone (`opening`, `ring` or `plinth`) |

Most print what they find for you to read, rather than pass or fail.
