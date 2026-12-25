/* Renders every stone in ../stones together under one world-space (triplanar) basalt shader.
   Needs hypbr's volcanic_basalt_rock maps and three 0.188.0:
   hypbr synth volcanic_basalt_rock --size 1024 --out /tmp/basalt
   node render.js /tmp/basalt/volcanic_basalt_rock /path/to/node_modules/three */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [maps, T] = process.argv.slice(2).map(p => path.resolve(p)), stones = path.join(__dirname, '../stones');
const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">
import * as THREE from 'three'; import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';
const W = 2400, H = 1600, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.append(r.domElement);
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

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9aa6b2);
const rows = [
  ['dais/shelter', 'dais/plinth', 'dais/cap1', 'dais/cap2', 'dais/cap3', 'mono/mono1', 'mono/mono2', 'mono/mono3'],
  ['whole/tower', 'whole/shed', 'whole/twins', 'whole/snapped', 'whole/worn', 'mono/seat1', 'mono/seat2'],
  ['rocks/tower', 'rocks/shed', 'rocks/twins', 'rocks/snapped', 'rocks/worn', 'rocks/step', 'rocks/chipped', 'rocks/length', 'rocks/shard'],
  ['parts/long1', 'parts/long2', 'parts/long3', 'parts/long4', 'parts/short1', 'parts/short2', 'parts/short3'],
  Array.from({ length: 10 }, (_, i) => 'parts/cap' + String(i + 1).padStart(2, '0')),
];
const depth = [0, 4.2, 8, 10.6, 12.4]; let count = 0;
for (let i = 0; i < rows.length; i++) {
  const items = [];
  for (const id of rows[i]) {
    const g = (await new GLTFLoader().loadAsync('/s/' + id + '.glb')).scene;
    g.traverse(o => {
      if (!o.isMesh) return;
      if (id.startsWith('whole/')) { const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) - 6 * Math.round(p.getX(k) / 6)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); }
      o.material = stone; o.castShadow = o.receiveShadow = true;
    });
    const box = new THREE.Box3().setFromObject(g); items.push({ g, box, w: box.max.x - box.min.x }); count++;
  }
  const gap = 0.35; let x = -(items.reduce((n, it) => n + it.w, 0) + gap * (items.length - 1)) / 2;
  for (const { g, box, w } of items) { g.position.set(x - box.min.x, -box.min.y, depth[i] - (box.min.z + box.max.z) / 2); x += w + gap; scene.add(g); }
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xb5a58a, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x80705a, 1.6));
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2); sun.position.set(-9, 11, 10); sun.target.position.set(0, 0, 4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 50 }); scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 200);
window.shoot = (from, at) => { cam.position.set(...from); cam.lookAt(...at); r.render(scene, cam); };
document.title = 'done ' + count;
</script>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2400, height: 1600 } });
  p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600)));
  await p.route('http://stones/**', route => {
    const u = path.posix.normalize(new URL(route.request().url()).pathname);
    if (u === '/') return route.fulfill({ contentType: 'text/html', body: page });
    const [, top, ...rest] = u.split('/'), root = { three: T, s: stones, maps }[top], file = root && path.join(root, ...rest);
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.png') ? 'image/png' : 'model/gltf-binary', body: fs.readFileSync(file) });
  });
  await p.goto('http://stones/'); await p.waitForFunction(() => document.title.startsWith('done'), null, { timeout: 300000 });
  console.log(await p.title());
  for (const [name, from, at] of [['collection', [0, 18, 26], [0, 0, 6]], ['close', [-5, 4.5, 16.5], [-1, 0.8, 8]]]) {
    await p.evaluate(([f, a]) => window.shoot(f, a), [from, at]);
    await p.screenshot({ path: path.join(__dirname, name + '.png') });
  }
  await b.close();
})();
