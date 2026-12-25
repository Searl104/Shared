// tower.png: the tower from four sides, on the island's own ground (not part of the GLB) with the path marked. Run: node view.js <three.js package dir>
const { chromium } = require('playwright'), fs = require('fs'), T = process.argv[2];
const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';
const S = await (await fetch('/survey')).json(), n = S.half * 2 / S.step + 1, C = [-54.9, -10.4];
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1800, 1800); document.body.append(r.domElement); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const file = await new GLTFLoader().loadAsync('/glb'), s = new THREE.Scene(); s.background = new THREE.Color(0xc9d2dc); s.add(file.scene);
file.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
const at = (x, z) => { const i = Math.min(Math.max((x + S.half) / S.step, 0), n - 1.01), j = Math.min(Math.max((z + S.half) / S.step, 0), n - 1.01), a = i | 0, b = j | 0, u = i - a, v = j - b, h = (p, q) => S.height[q * n + p];
  return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; };
const land = new THREE.PlaneGeometry(100, 100, 250, 250).rotateX(-Math.PI / 2), P = land.attributes.position;
for (let k = 0; k < P.count; k++) P.setY(k, (at(C[0] + P.getX(k) * 5, C[1] + P.getZ(k) * 5) - 54) / 5);
land.computeVertexNormals(); const turf = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: 0x66753f, roughness: 1 })); turf.receiveShadow = true; s.add(turf);
const way = S.trail.slice(0, 40).map(([x, z]) => new THREE.Vector3((x - C[0]) / 5, (at(x, z) - 54) / 5 + 0.04, (z - C[1]) / 5));
s.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), 120, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 1 })));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(6, 22, 20); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 80 });
s.add(sun, new THREE.HemisphereLight(0xdde8ff, 0x8a7a60, 2.2));
const d = [S.trail[0][0] - C[0], S.trail[0][1] - C[1]], L = Math.hypot(...d), f = [d[0] / L, d[1] / L], side = [-f[1], f[0]], p = (ahead, over, y) => [f[0] * ahead + side[0] * over, y, f[1] * ahead + side[1] * over];
[[p(22, 14, 14), p(3, 0, 3.5), 38], [p(3, 27, 6), p(4, 0, 3.5), 38], [p(0.01, 0, 42), p(0, 0, 0), 34], [p(20, -2, 3.2), p(3, 0, 3.6), 42]].forEach(([from, to, fov], i) => {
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
