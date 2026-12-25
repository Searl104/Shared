// tower.png: the tower from four sides, with its ground. Run: node view.js <three.js package dir>
const { chromium } = require('playwright'), fs = require('fs'), T = process.argv[2];
const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';
const S = await (await fetch('/survey')).json(), n = S.half * 2 / S.step + 1, C = [-54.9, -10.4];
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1800, 1800); document.body.append(r.domElement); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const file = await new GLTFLoader().loadAsync('/glb'), s = new THREE.Scene(); s.background = new THREE.Color(0xc9d2dc); s.add(file.scene);
file.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(10, 30, 28); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 });
s.add(sun, new THREE.HemisphereLight(0xdde8ff, 0x8a7a60, 2.2));
const d = [S.trail[0][0] - C[0], S.trail[0][1] - C[1]], L = Math.hypot(...d), f = [d[0] / L, d[1] / L], side = [-f[1], f[0]], p = (ahead, over, y) => [f[0] * ahead + side[0] * over, y, f[1] * ahead + side[1] * over];
[[p(42, 32, 24), p(-2, 0, 0.5), 38], [p(-2, 56, 9), p(-3, 0, 0.3), 36], [p(0.01, 0, 68), p(0, 0, 0), 34], [p(-40, 24, 18), p(-2, 0, 0.3), 38]].forEach(([from, to, fov], i) => {
  const c = new THREE.PerspectiveCamera(fov, 1, .1, 300); c.position.set(...from); c.lookAt(...to); const x = (i % 2) * 900, y = (1 - Math.floor(i / 2)) * 900; r.setViewport(x, y, 900, 900); r.setScissor(x, y, 900, 900); r.render(s, c); });
document.title = 'done';
</script>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1800 } });
  p.on('pageerror', e => console.log(e.message));
  await p.route('http://v/**', route => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/') return route.fulfill({ contentType: 'text/html', body: page });
    const file = u === '/glb' ? __dirname + '/tower.glb' : u === '/survey' ? __dirname + '/survey.json' : T + u.slice(6);
    route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(file) });
  });
  await p.goto('http://v/'); await p.waitForFunction(() => document.title === 'done', null, { timeout: 300000 });
  await p.screenshot({ path: __dirname + '/tower.png' }); await b.close();
})();
