// Bake the aural test room's probes (method 3) into aural/probes-baked.js. Run it again whenever aural/room.js changes its shapes: node dev-tools/bake-aural.mjs
import { writeFileSync } from 'fs'; import { bakeProbes, pack } from '../aural/probes.js'; import { room, HEADS } from '../aural/room.js';
const t = performance.now(), b = pack(bakeProbes(room, HEADS)), text = `// Made by dev-tools/bake-aural.mjs. Do not edit.\nexport default ${JSON.stringify(b)};\n`; writeFileSync(new URL('../aural/probes-baked.js', import.meta.url), text);
console.log(b.good.filter(Boolean).length, 'probes in', ((performance.now() - t) / 1000).toFixed(1), 's,', (text.length / 1024).toFixed(0), 'KB; echoes last', Math.min(...b.last.filter(Boolean)).toFixed(2), 'to', Math.max(...b.last).toFixed(2), 's');
