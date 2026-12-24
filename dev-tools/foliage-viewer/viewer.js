const $ = id => document.getElementById(id);
const LIT = /* glsl */`
  precision highp sampler2DShadow;
  uniform sampler2DShadow uDepth;
  uniform mat4 uSunView;
  float sunAt(vec3 p) {
    vec3 s = (uSunView * vec4(p, 1.0)).xyz;
    if (abs(s.x - 0.5) > 0.49 || abs(s.y - 0.5) > 0.49) return 1.0;
    vec2 r = vec2(0.0009, 0.0024);
    return (textureLod(uDepth, s + vec3(r, 0.0), 0.0) + textureLod(uDepth, s - vec3(r, 0.0), 0.0) + textureLod(uDepth, s + vec3(r.x, -r.y, 0.0), 0.0) + textureLod(uDepth, s - vec3(r.x, -r.y, 0.0), 0.0)) * 0.25;
  }`;
/*PLANTS*/
PLANTS.forEach((p, k) => { p.no = k + 1; });
const LEVEL = [0, 0.5, 0, 3.1]; // how deep the water stands on each ground
const kinds = [...new Set(PLANTS.map(p => p.kind))], picks = new Set();
$('groups').innerHTML = kinds.map(kind => `<section><h2>${kind}</h2><div class="row">${PLANTS.filter(p => p.kind === kind).map(p => `<button id="t-${p.id}" data-id="${p.id}"><canvas width="260" height="300"></canvas><em>${p.no}</em><b>${p.name}</b><i>Picked</i></button>`).join('')}</div></section>`).join('');

async function start() {
  const THREE = await import('three');
  const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders write finished colour, as on the island
  renderer.debug.onShaderError = (gl, program, v, f) => { say('This device could not draw the plants.'); console.error(gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)); };
  const depth = new THREE.WebGLRenderTarget(2048, 768, { format: THREE.RedFormat });
  depth.depthTexture = new THREE.DepthTexture(2048, 768, THREE.UnsignedIntType);
  depth.depthTexture.compareFunction = THREE.LessEqualCompare; depth.depthTexture.minFilter = depth.depthTexture.magFilter = THREE.LinearFilter;
  const uniforms = { uTime: { value: 0 }, uDetail: { value: buildDetail(THREE) }, uDepth: { value: depth.depthTexture }, uSunView: { value: new THREE.Matrix4() }, uGround: { value: 0 }, uLevel: { value: 0 }, uFlip: { value: 0 } };
  const mat = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
  const plain = 'varying vec3 vWorld, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';
  const AIR = `
    uniform float uTime; uniform float uGround, uLevel; uniform sampler2D uDetail; varying vec3 vWorld, vN;
    vec3 air(vec3 d) { float gold = pow(sunward(d), 5.0); vec3 c = mix(mix(vec3(0.55, 0.60, 0.68), vec3(1.0, 0.76, 0.46), gold), mix(vec3(0.30, 0.32, 0.42), vec3(0.62, 0.50, 0.50), gold), smoothstep(0.0, 0.45, d.y)); return mix(c, vec3(1.0, 0.95, 0.80), pow(max(dot(d, SUN), 0.0), 300.0)); }`;
  const head = 'precision highp float;' + LIGHT + LIT + AIR;
  const scene = new THREE.Scene(), casters = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), mat(plain, head + 'void main() { gl_FragColor = vec4(air(normalize(vWorld - cameraPosition)), 1.0); }', { depthWrite: false }));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(280, 48).rotateX(-Math.PI / 2), mat(plain, head + `
    void main() {
      vec2 p = vWorld.xz; vec3 look = vWorld - cameraPosition; float far = length(look), fine = texture2D(uDetail, p / 6.0).r, mid = texture2D(uDetail, p / 17.0).g, wide = texture2D(uDetail, p / 61.0).b;
      vec3 c, N = vec3(0.0, 1.0, 0.0);
      if (uGround < 0.5) { c = mix(vec3(0.060, 0.125, 0.030), vec3(0.200, 0.260, 0.070), smoothstep(0.25, 0.75, wide * 0.6 + mid * 0.4)); c *= 0.55 + 0.95 * fine; N = normalize(vec3((fine - 0.5) * 0.7, 1.0, (mid - 0.5) * 0.7)); }
      else if (uGround < 1.5) c = vec3(0.085, 0.080, 0.062) * (0.6 + 0.8 * mid);
      else { float wave = sin(p.y * 1.9 + p.x * 0.35 + (wide - 0.5) * 9.0 + (mid - 0.5) * 2.0); c = mix(vec3(0.085, 0.082, 0.095), vec3(0.205, 0.188, 0.182), wave * 0.32 + 0.42 + (mid - 0.5) * 0.5) * (0.85 + 0.3 * texture2D(uDetail, p / 2.0).g); N = normalize(vec3(0.0, 1.0, cos(p.y * 1.9 + p.x * 0.35) * 0.22)); }
      float sun = sunAt(vWorld + vec3(0.0, 0.05, 0.0));
      vec3 lit = c * (SUNLIGHT * (max(dot(N, SUN), 0.0) * 2.0 + 0.10) * sun + skylight(N) * 0.95);
      vec3 col = develop(lit);
      if (uGround > 2.5) col = mix(col, vec3(0.10, 0.30, 0.33), 0.35);
      gl_FragColor = vec4(mix(col, air(normalize(vec3(look.x, 0.01, look.z))), smoothstep(45.0, 210.0, far)), 1.0);
    }`));
  const water = new THREE.Mesh(new THREE.CircleGeometry(280, 48).rotateX(-Math.PI / 2), mat(plain, head + `
    void main() {
      vec3 look = normalize(vWorld - cameraPosition); float far = length(vWorld - cameraPosition), t = uTime * 0.05;
      vec2 r = vec2(texture2D(uDetail, vWorld.xz / 23.0 + t).b + texture2D(uDetail, vWorld.zx / 31.0 - t * 0.7).b - 1.0, texture2D(uDetail, vWorld.zx / 19.0 + t * 0.8).b - 0.5) * 0.10;
      vec3 N = normalize(vec3(r.x, 1.0, r.y)), back = reflect(look, N); back.y = abs(back.y);
      float edge = 0.06 + 0.94 * pow(1.0 - max(dot(-look, N), 0.0), 4.0);
      vec3 deep = uGround < 2.0 ? vec3(0.090, 0.150, 0.165) : vec3(0.070, 0.235, 0.270);
      float hold = uGround < 2.0 ? 0.50 : 0.24;
      vec3 col = mix(deep, air(back), edge);
      gl_FragColor = vec4(mix(col, air(normalize(vec3(look.x, 0.01, look.z))), smoothstep(45.0, 210.0, far)), max(mix(hold, 0.94, edge * (uGround < 2.0 ? 0.45 : 1.0)), smoothstep(40.0, 120.0, far)));
    }`, { transparent: true, depthWrite: false }));
  sky.renderOrder = -1; water.renderOrder = 5;
  // One of the island's own columns, for scale.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 3.95, 9, 6).toNonIndexed(), mat(plain, head + `
    void main() { vec3 N = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (dot(N, vWorld - cameraPosition) > 0.0) N = -N;
      vec2 on = N.y > 0.9 ? vWorld.xz : vec2(dot(vWorld.xz, vec2(-N.z, N.x)), vWorld.y); float g = texture2D(uDetail, on / 9.0).g;
      vec3 c = mix(vec3(0.105, 0.110, 0.140), vec3(0.260, 0.255, 0.275), 0.35 + g * 0.3) * (0.7 + 0.6 * g); if (N.y > 0.9) c = mix(c, vec3(0.13, 0.20, 0.06), smoothstep(0.35, 0.6, g));
      float sun = sunAt(vWorld + N * 0.2); gl_FragColor = vec4(develop(c * 0.9 * (SUNLIGHT * max(dot(N, SUN), 0.0) * sun * 0.85 + skylight(N) * mix(0.5, 1.0, smoothstep(0.0, 4.0, vWorld.y)))), 1.0); }`));
  scene.add(sky, ground, water, column);
  const sunEye = new THREE.OrthographicCamera(-34, 34, 17, -8, 1, 160), SUNWARDS = new THREE.Vector3(...SUNWARD).normalize();
  sunEye.position.copy(SUNWARDS).multiplyScalar(80); sunEye.lookAt(0, 0, 0); sunEye.updateMatrixWorld();
  uniforms.uSunView.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sunEye.projectionMatrix).multiply(sunEye.matrixWorldInverse);
  const cast = mat('void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\ngl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0); }', 'void main() { gl_FragColor = vec4(1.0); }');
  const leafMat = mat(leafVertex, leafFragment);
  const shapes = {}, shapeOf = p => shapes[p.id] ??= makePlant(THREE, p.build);

  const across = new THREE.Vector3(-SUNWARDS.z, 0, SUNWARDS.x).normalize(), base = Math.atan2(across.z, across.x) + Math.PI * 0.30, right = new THREE.Vector3(Math.sin(base), 0, -Math.cos(base)), away = new THREE.Vector3(-Math.cos(base), 0, -Math.sin(base));
  let here = [], plant = PLANTS[0], patch = false, tall = 5;
  function stage(p, many, scale = true) {
    for (const m of here) { m.parent.remove(m); m.dispose?.(); }
    here = [];
    const shape = shapeOf(p), deep = LEVEL[p.ground], n = many ? 34 : 1, pose = new THREE.Object3D(); let seed = 5;
    const dice = () => (seed = seed * 48271 % 2147483647) / 2147483647, spots = [];
    for (let k = 0; k < n; k++) { const a = k * 2.4 + dice(), r = many ? Math.sqrt(k + 0.3) * 2.5 : 0; spots.push([Math.cos(a) * r, Math.sin(a) * r * 0.8, many ? dice() * 0.9 - 0.45 : 0, many ? 0.65 + dice() * 0.55 : 1]); }
    const lay = (to, look, flip) => {
      const m = new THREE.InstancedMesh(shape, look, n); m.frustumCulled = false;
      spots.forEach(([x, z, turn, size], k) => { pose.position.set(x, 0, z); pose.rotation.set(0, turn, 0); pose.scale.setScalar(size); pose.updateMatrix(); m.setMatrixAt(k, pose.matrix); });
      if (flip) { m.scale.y = -1; m.position.y = deep * 2; }
      to.add(m); here.push(m);
    };
    lay(scene, leafMat); lay(casters, cast);
    if (p.ground === 1) lay(scene, leafMat, true);
    column.visible = scale; column.position.copy(right).multiplyScalar(many ? -13 : -8).addScaledVector(away, many ? 14 : 5).setY(many ? 4.5 : 4.2);
    if (scale) { const c = new THREE.Mesh(column.geometry, cast); c.position.copy(column.position); casters.add(c); here.push(c); }
    uniforms.uGround.value = p.ground; uniforms.uLevel.value = deep;
    ground.position.y = 0; water.visible = deep > 0; water.position.y = deep; ground.visible = p.ground !== 1;
    sky.position.set(0, 0, 0);
    tall = shape.boundingBox.max.y;
    renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(depth); renderer.clear(); renderer.render(casters, sunEye); renderer.setRenderTarget(null);
  }
  const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 700), orbit = { turn: 0, lift: 0.20, zoom: 1 };
  function aim(w, h, close) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const box = shapeOf(plant).boundingBox, wide = close ? Math.max(box.max.x - box.min.x, box.max.z - box.min.z) : patch ? 34 : 14, high = patch && !close ? 11 : tall;
    const far = Math.max(high * 1.22, wide * (close ? 1.02 : 0.92) / Math.max(camera.aspect, 0.4)) / (2 * Math.tan(17 * Math.PI / 180)) * orbit.zoom + (close ? 1.5 : 2), a = base + orbit.turn, mid = plant.ground === 3 ? 1.9 : high * 0.46;
    const aside = close || patch ? 0 : -2.2;
    camera.position.set(right.x * aside + Math.cos(a) * Math.cos(orbit.lift) * far, Math.max(mid + Math.sin(orbit.lift) * far, LEVEL[plant.ground] + 0.6), right.z * aside + Math.sin(a) * Math.cos(orbit.lift) * far);
    camera.lookAt(right.x * aside, mid, right.z * aside);
  }

  // Small pictures of all twelve, taken with the same light.
  renderer.setPixelRatio(1); renderer.setSize(260, 300, false);
  for (const p of PLANTS) {
    plant = p; stage(p, false, false); orbit.lift = p.ground === 3 ? 0.62 : 0.16; aim(260, 300, true); renderer.render(scene, camera);
    $('t-' + p.id).querySelector('canvas').getContext('2d').drawImage(canvas, 0, 0);
    await new Promise(r => setTimeout(r));
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let touched = false, last = 0, frame = 0;
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); wake(); }
  function draw(now) {
    frame = 0; const dt = Math.min(now - last, 100) / 1000; last = now;
    if (!still.matches) { uniforms.uTime.value += dt; if (!touched) orbit.turn = Math.sin(uniforms.uTime.value * 0.22) * 0.55; }
    aim(canvas.clientWidth, canvas.clientHeight); renderer.render(scene, camera);
    if (!still.matches) wake();
  }
  const wake = () => { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); };
  document.addEventListener('visibilitychange', wake);
  function show(p, many = patch) {
    plant = p; patch = many; stage(p, many); orbit.lift = p.ground === 3 ? 0.55 : 0.17; orbit.zoom = 1;
    $('name').textContent = `${p.no}. ${p.name}`; $('note').textContent = p.note;
    $('cost').textContent = `${Math.round(shapeOf(p).index.count / 3).toLocaleString()} triangles`;
    for (const q of PLANTS) $('t-' + q.id).setAttribute('aria-current', q === p);
    $('one').setAttribute('aria-pressed', !many); $('many').setAttribute('aria-pressed', many);
    mark(); wake();
  }
  const mark = () => {
    for (const p of PLANTS) $('t-' + p.id).classList.toggle('on', picks.has(p.id));
    $('use').setAttribute('aria-pressed', picks.has(plant.id)); $('use').textContent = picks.has(plant.id) ? 'Picked' : 'Pick this';
    const names = PLANTS.filter(p => picks.has(p.id)).map(p => `${p.no} ${p.name}`);
    $('list').textContent = names.length ? names.join(', ') : 'Nothing picked yet';
  };
  const say = text => { $('state').textContent = text; };

  // Picks are kept in this page's own database, where Claude can read them.
  let db = null, saving = false, again = false, changed = false;
  async function save() {
    changed = true;
    if (!db) return say('Not saved yet');
    if (saving) { again = true; return; }
    saving = true; say('Saving…');
    try { await db.doc('picks/foliage').set({ ids: [...picks], names: PLANTS.filter(p => picks.has(p.id)).map(p => p.name), saved: new Date().toISOString() }); say('Saved'); }
    catch { say('Could not save. Tell Claude your picks by number.'); }
    saving = false; if (again) { again = false; save(); }
  }
  window.claude?.use?.('db').then(async it => {
    if (!it) return say('Tell Claude your picks by number');
    try { const old = await it.doc('picks/foliage').get(); if (old.exists && !changed) { for (const id of old.data().ids ?? []) if (PLANTS.some(p => p.id === id)) picks.add(id); mark(); say('Saved'); } } catch { /* first visit */ }
    db = it; if (changed) save();
  }, () => {});
  $('use').onclick = () => { picks.has(plant.id) ? picks.delete(plant.id) : picks.add(plant.id); mark(); save(); };
  $('one').onclick = () => show(plant, false); $('many').onclick = () => show(plant, true);
  $('groups').onclick = e => { const b = e.target.closest('button'); if (b) show(PLANTS.find(p => p.id === b.dataset.id)); };

  const fingers = new Map();
  canvas.addEventListener('pointerdown', e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); touched = true; });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId); if (!was) return;
    const now = [e.clientX, e.clientY], other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], span = (a, b) => Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), 20);
    if (other) orbit.zoom = Math.min(Math.max(orbit.zoom * span(was, other) / span(now, other), 0.35), 2);
    else { orbit.turn += (now[0] - was[0]) * 0.008; orbit.lift = Math.min(Math.max(orbit.lift + (now[1] - was[1]) * 0.005, 0.03), 1.35); }
    fingers.set(e.pointerId, now); wake();
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); orbit.zoom = Math.min(Math.max(orbit.zoom * Math.exp(e.deltaY * 0.002), 0.35), 2); wake(); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  new ResizeObserver(size).observe(canvas);
  show(PLANTS[0], false); size();
  $('wait').hidden = true;
  /* rig */
}
start().catch(e => { console.error(e); $('wait').textContent = 'The plants did not load. Check your connection and reopen.'; });
