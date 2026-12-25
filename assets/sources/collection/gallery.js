/* A gallery of every assembled column: each base (7 long and short bodies) under each cap (10), under the world-space basalt
   shader of render.js. node gallery.js /tmp/basalt/volcanic_basalt_rock /path/to/node_modules/three */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [maps, T] = process.argv.slice(2).map(p => path.resolve(p)), stones = path.join(__dirname, '../stones');
const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';
const PPU = 280, CW = 240, LEFT = 90, TOP = 44, bases = ['long1','long2','long3','long4','short1','short2','short3'], tall = bases.map(b => b.startsWith('long') ? 470 : 320);
const W = LEFT + CW * 10, H = TOP + tall.reduce((a, b) => a + b), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;

const tex = async (n, srgb) => { const t = await new THREE.TextureLoader().loadAsync('/maps/' + n + '.png'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const uniforms = { bAlbedo: { value: await tex('albedo_delit', true) }, bNormal: { value: await tex('normal') }, bOrm: { value: await tex('orm') }, bScale: { value: 1.1 } };
function basalt(base, colour) {
  const m = new THREE.MeshStandardMaterial({ color: colour, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 wPos; varying vec3 wNor;\\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\\n wPos = (modelMatrix * vec4(transformed, 1.0)).xyz; wNor = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = \`varying vec3 wPos; varying vec3 wNor; uniform sampler2D bAlbedo, bNormal, bOrm; uniform float bScale;
      vec3 weights() { vec3 w = pow(abs(normalize(wNor)), vec3(6.0)); return w / (w.x + w.y + w.z); }
      vec3 tri(sampler2D t, float s) { vec3 p = wPos * s, w = weights(); return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
    \` + s.fragmentShader
      // two scales of the same map, so the repeat does not show
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= tri(bAlbedo, bScale) * (0.55 + 4.0 * dot(tri(bAlbedo, bScale * 0.23), vec3(0.333)));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tri(bOrm, bScale).g, 0.35, 1.0);')
      .replace('#include <normal_fragment_maps>', \`{
        vec3 n = normalize(wNor), w = weights(), p = wPos * bScale;
        vec3 x = texture2D(bNormal, p.zy).xyz * 2.0 - 1.0, y = texture2D(bNormal, p.xz).xyz * 2.0 - 1.0, z = texture2D(bNormal, p.xy).xyz * 2.0 - 1.0;
        x = vec3(x.xy + n.zy, abs(x.z) * n.x); y = vec3(y.xy + n.xz, abs(y.z) * n.y); z = vec3(z.xy + n.xy, abs(z.z) * n.z);
        normal = normalize((viewMatrix * vec4(x.zyx * w.x + y.xzy * w.y + z.xyz * w.z, 0.0)).xyz);
      }\`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= tri(bOrm, bScale).r;');
  };
  return m;
}
const stone = basalt(null, 0xffffff);

const load = async id => (await new GLTFLoader().loadAsync('/s/parts/' + id + '.glb')).scene;
const label = (text, x, y) => { const l = document.createElement('div'); l.textContent = text; l.style = 'position:absolute;font:600 18px sans-serif;color:#3a3327;left:' + x + 'px;top:' + y + 'px'; document.body.append(l); };
r.setScissorTest(true); r.setClearColor(0xd2c8b6); r.setScissor(0, 0, W, H); r.setViewport(0, 0, W, H); r.clear();
const tilt = 20 * Math.PI / 180, TURN = location.search === "?back" ? Math.PI : 0; let top = TOP, count = 0;
for (let c = 0; c < 10; c++) label('cap' + String(c + 1).padStart(2, '0'), LEFT + c * CW + CW / 2 - 24, 14);
for (let i = 0; i < bases.length; i++) {
  const high = tall[i], L = bases[i].startsWith('long') ? 0.95 : 0.42;
  label(bases[i], 16, top + high / 2);
  for (let c = 0; c < 10; c++) {
    const scene = new THREE.Scene(), column = new THREE.Group(), base = await load(bases[i]), cap = await load('cap' + String(c + 1).padStart(2, '0'));
    base.position.y = cap.position.y = L; column.add(base, cap); column.position.set(c * 1.37, 0, i * 1.91); column.rotation.y = TURN; // its own place in the world, so its own grain
    column.traverse(o => { if (o.isMesh) { o.material = stone; o.castShadow = o.receiveShadow = true; } });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.28 })); ground.rotation.x = -Math.PI / 2; ground.position.copy(column.position); ground.receiveShadow = true;
    const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.copy(column.position).add(new THREE.Vector3(-2, 4, 2.5)); sun.target = column; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.01;
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, far: 12 });
    scene.add(column, ground, sun, new THREE.HemisphereLight(0xcfe0ff, 0x80705a, 1.8));
    const half = high / PPU / 2, cam = new THREE.OrthographicCamera(-CW / PPU / 2, CW / PPU / 2, half, -half, 0.1, 40);
    const at = column.position.clone(); at.y = (half - 0.16) / Math.cos(tilt);
    cam.position.copy(at).add(new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)).multiplyScalar(10)); cam.lookAt(at);
    const x = LEFT + c * CW, y = H - top - high; r.setViewport(x, y, CW, high); r.setScissor(x, y, CW, high); r.render(scene, cam); count++;
  }
  top += high;
}
document.title = 'done ' + count;
</script>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2490, height: 2884 } });
  p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600)));
  await p.route('http://stones/**', route => {
    const u = path.posix.normalize(new URL(route.request().url()).pathname);
    if (u === '/') return route.fulfill({ contentType: 'text/html', body: page });
    const [, top, ...rest] = u.split('/'), root = { three: T, s: stones, maps }[top], file = root && path.join(root, ...rest);
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.png') ? 'image/png' : 'model/gltf-binary', body: fs.readFileSync(file) });
  });
  for (const [name, query] of [['gallery', ''], ['gallery-back', '?back']]) {
    await p.goto('http://stones/' + query); await p.waitForFunction(() => document.title.startsWith('done'), null, { timeout: 300000 });
    console.log(name, await p.title());
    await p.screenshot({ path: path.join(__dirname, name + '.png') });
  }
  await b.close();
})();
