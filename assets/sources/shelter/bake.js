/* shelter.glb, made from the shelter the island page builds in code, coloured by the island's own stone shader.
   Opens ../../../island in a headless browser, so the model and its look are exactly the page's. Maps are baked without
   the island's sunlight: base colour, normals and how much sky each spot sees, for any viewer to light.
   Metres (5 island units = 1 m), Y up, origin on the platform under its middle. Run: node bake.js  (needs python3, numpy, pillow) */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '../../../island'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shelter-'));
const SIZE = 2048, swap = (text, from, to) => { if (!text.includes(from)) throw Error('the page no longer has: ' + from); return text.replace(from, () => to); };
/* The page's ceiling has one flat sheet, from 8.6 out to the beams, to close the space round the honeycomb. It cuts across the
   outer cells. Here it is replaced by one that stops at the honeycomb's own outline, with the slit beside the beams closed. */
const SHEET = 'const SOFFIT = 13.40, CELL = 4.06; for (let k = 0; k < 6; k++) face([side(k, 12.1, -6.05, SOFFIT + 0.22), side(k, 12.1, 6.05, SOFFIT + 0.22), side(k, 8.6, 4.3, SOFFIT + 0.22), side(k, 8.6, -4.3, SOFFIT + 0.22)], 0, 0.4, 0.58);';
const TRIMMED = `const SOFFIT = 13.40, CELL = 4.06; {
  const Y = SOFFIT + 0.22, R = 12.1;
  const rim = a => { const k = Math.round(a / SIXTH), r = R * 0.866 / Math.cos(a - k * SIXTH); return [Math.cos(a) * r, Y, Math.sin(a) * r]; };
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    if (Math.abs(i + j) > 2) continue;
    const x = (Math.cos(SIXTH / 2) * i + Math.cos(SIXTH * 1.5) * j) * CELL, z = (Math.sin(SIXTH / 2) * i + Math.sin(SIXTH * 1.5) * j) * CELL;
    for (let n = 0; n < 6; n++) {
      const t = SIXTH * (n + 0.5); if (Math.hypot(x + Math.cos(t) * CELL, z + Math.sin(t) * CELL) <= CELL * 2.02) continue; // an edge with a neighbour
      const corner = m => [x + Math.cos(SIXTH * m) * CELL / 2 / 0.866, Y, z + Math.sin(SIXTH * m) * CELL / 2 / 0.866];
      let p = corner(n), q = corner(n + 1), a = Math.atan2(p[2], p[0]), b = Math.atan2(q[2], q[0]), d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      const ends = [p, q, rim(a + d)]; // out from each end to the beams, taking in a corner of the beams if one lies between
      for (let c = -6; c <= 6; c++) { const at = SIXTH * (c + 0.5), along = Math.atan2(Math.sin(at - a), Math.cos(at - a)); if (along * d > 0 && Math.abs(along) < Math.abs(d)) ends.push(rim(at)); }
      ends.push(rim(a));
      face(ends, 0, 0.4, 0.58);
    }
  }
  for (let k = 0; k < 6; k++) face([side(k, R, -R / 2, Y), side(k, R, R / 2, Y), side(k, 11.94, 5.97, 13.46), side(k, 11.94, -5.97, 13.46)], 0, 0.4, 0.58);
}`;

/* The column heads are left open: the top has a hole under the beam, and nothing closes the head where the shaft runs into it. */
const HEADS = 'turned([[1.10, 11.0], [1.30, 11.02], [1.34, 11.10], [1.34, 11.22], [1.95, 11.78], [2.02, 11.86], [2.02, 12.22], [1.2, 12.24]], 0, p => lerp(0.75, 0.6, sm((p[1] - 11.2) / 0.8)));';
const CAPPED = HEADS + `
        for (const [r, y, seed] of [[1.2, 12.24, 2], [1.10, 11.0, 4]]) face(Array.from({ length: 6 }, (_, n) => spoke(n, r * (1 + 0.016 * noise(n % 6 * 3.1 + k, seed)), y)), 0, tone, 0.6);`;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('page:', e.message));
  await p.route('http://island/**', route => {
    const u = path.posix.normalize(new URL(route.request().url()).pathname), file = path.join(root, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404 });
    let body = fs.readFileSync(file);
    if (file.endsWith('index.html')) body = swap(swap(swap(body.toString(), HEADS, CAPPED), SHEET, TRIMMED), 'const lists = {}; api.stones = []; let bares = 0;', 'window.__island = { THREE, renderer, camera, made, stoneVertex, stoneFragment }; const lists = {}; api.stones = []; let bares = 0;');
    route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream', body });
  });
  await p.goto('http://island/');
  await p.waitForFunction(() => window.__island?.made.shelter?.[0].count > 0, null, { timeout: 500000, polling: 2000 });
  await p.waitForTimeout(8000); // let the textures settle
  const mesh = await p.evaluate(() => {
    const m = window.__island.made.shelter[0], g = m.geometry;
    return { position: Array.from(g.attributes.position.array), aStone: Array.from(g.attributes.aStone.array), matrix: Array.from(m.instanceMatrix.array.slice(0, 16)) };
  });
  // Unfold in world proportions (island units), so nothing is stretched.
  const M = mesh.matrix, size = [Math.hypot(M[0], M[1], M[2]), Math.hypot(M[4], M[5], M[6]), Math.hypot(M[8], M[9], M[10])];
  const local = mesh.position.map((v, k) => v * size[k % 3]);
  fs.writeFileSync(tmp + '/mesh.json', JSON.stringify({ position: local }));
  console.log(execFileSync('python3', [path.join(__dirname, 'prepare.py'), tmp + '/mesh.json', tmp + '/layout.json']).toString().trim());
  const layout = JSON.parse(fs.readFileSync(tmp + '/layout.json'));
  const maps = await p.evaluate(({ layout, size, SIZE, edits }) => {
    const { THREE, renderer, camera, made, stoneVertex, stoneFragment } = window.__island, src = made.shelter[0];
    const swap = (text, from, to) => { if (!text.includes(from)) throw Error('the shader no longer has: ' + from); return text.replace(from, () => to); };
    const take = (a, n) => layout.order.flatMap(k => Array.from(a.slice(k * n, k * n + n)));
    const g = new THREE.BufferGeometry(), count = layout.order.length, P = src.geometry.attributes.position.array, set = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    const stretch = layout.normal.map((v, k) => v * size[k % 3]); // the shader divides by the stretch again
    set('position', take(P, 3), 3); set('normal', stretch, 3); set('aStone', take(src.geometry.attributes.aStone.array, 2), 2); set('aWrap', new Array(count * 2).fill(0), 2); set('aBake', layout.uv, 2); set('aTan', layout.tangent, 4);
    let vertex = swap(stoneVertex, 'void main() {', 'attribute vec2 aBake; attribute vec4 aTan; varying vec4 vTan;\n  void main() {');
    vertex = swap(vertex, 'gl_Position = projectionMatrix * viewMatrix * w;', 'vTan = vec4(normalize(M * (aTan.xyz * size_ / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])) * 1.0)), aTan.w); gl_Position = vec4(aBake * 2.0 - 1.0, 0.0, 1.0);');
    // A direction in world proportions is carried by the instance's turn alone.
    vertex = vertex.replace(/vTan = vec4\(normalize\(M \* \(.*?\)\), aTan\.w\);/, 'vTan = vec4(normalize(mat3(normalize(M[0]), normalize(M[1]), normalize(M[2])) * aTan.xyz), aTan.w);');
    let frag = swap(stoneFragment, 'if (dot(seen, eye - vWorld) * dot(seen, N) < 0.0) N = -N;', '');
    frag = swap(frag, 'void main() {\n    #ifdef MIRROR', 'uniform int uOut; varying vec4 vTan;\n  void main() {\n    #ifdef MIRROR');
    frag = swap(frag, 'float facing = max(dot(N, SUN), 0.0)', `if (uOut == 0) { gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0); return; }
    if (uOut == 1) { vec3 n0 = normalize(vN), t = normalize(vTan.xyz - n0 * dot(vTan.xyz, n0)), bt = cross(n0, t) * vTan.w; gl_FragColor = vec4(vec3(dot(N, t), dot(N, bt), dot(N, n0)) * 0.5 + 0.5, 1.0); return; }
    if (uOut == 2) { gl_FragColor = vec4(vec3(sky_), 1.0); return; }
    float facing = max(dot(N, SUN), 0.0)`);
    frag = frag.replace(/float away = [^;]+;/, 'float away = 14.0;'); // as seen from close by
    const out = { value: 0 }, look = new THREE.ShaderMaterial({ uniforms: { ...src.material.uniforms, uOut: out }, defines: { ...src.material.defines }, vertexShader: vertex, fragmentShader: frag, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    const bake = new THREE.InstancedMesh(g, look, 1), m = new THREE.Matrix4(); src.getMatrixAt(0, m); bake.setMatrixAt(0, m); bake.instanceMatrix.array.set(src.instanceMatrix.array.subarray(0, 16)); bake.frustumCulled = false;
    const scene = new THREE.Scene(); scene.add(bake);
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE), pixels = new Uint8Array(SIZE * SIZE * 4), maps = [];
    const before = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    for (out.value = 0; out.value < 3; out.value++) {
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
      let s = ''; for (let k = 0; k < pixels.length; k += 0x8000) s += String.fromCharCode.apply(null, pixels.subarray(k, k + 0x8000)); maps.push(btoa(s));
    }
    renderer.setRenderTarget(null); renderer.setClearColor(before, alpha);
    return maps;
  }, { layout, size, SIZE });
  maps.forEach((m, i) => fs.writeFileSync(`${tmp}/map${i}.raw`, Buffer.from(m, 'base64')));
  const take = (a, n) => layout.order.flatMap(k => a.slice(k * n, k * n + n));
  fs.writeFileSync(tmp + '/final.json', JSON.stringify({ position: take(local, 3).map(v => v / 5), normal: layout.normal, tangent: layout.tangent, uv: layout.uv, size: SIZE }));
  console.log(execFileSync('python3', [path.join(__dirname, 'write.py'), tmp, path.join(__dirname, 'shelter.glb')]).toString().trim());
  await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e.message); process.exit(1); });
