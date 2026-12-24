/* The orrery: the island in the middle, and the sun and moons running round it, each on a fixed hoop of its own: a true circle with the island at its centre.
   The moons' hoops are tilted to the sun's, and cross it where they eclipse it. Two pins hold each hoop to the flat ring.
   That ring is the horizon, and the twelve-day calendar is written on it. What stands above the ring is up. */
export function orrery(THREE, canvas, { rise, across, pole, events, silver = [], first = 0 }) {
  const V = a => new THREE.Vector3(...a), RISE = V(rise), ACROSS = V(across), POLE = V(pole), UP = V([0, 1, 0]), FULL = Math.PI * 2;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 120);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  // A plain painted room for the brass to reflect: warm above, a bright window, sea-dark below.
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), down = g.createLinearGradient(0, 0, 0, 128);
    [[0, '#fff0d2'], [0.32, '#a8a596'], [0.5, '#46696c'], [0.56, '#17353a'], [1, '#081a1d']].forEach(([at, color]) => down.addColorStop(at, color)); g.fillStyle = down; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff'; g.fillRect(28, 26, 34, 24); g.fillStyle = '#ffdca0'; g.fillRect(160, 34, 22, 18);
    const map = new THREE.CanvasTexture(c); map.mapping = THREE.EquirectangularReflectionMapping; map.colorSpace = THREE.SRGBColorSpace; const maker = new THREE.PMREMGenerator(renderer); scene.environment = maker.fromEquirectangular(map).texture; maker.dispose(); map.dispose(); }
  const day = new THREE.DirectionalLight('#ffe2b0', 2), lamp = new THREE.DirectionalLight('#ffe9cc', 0.9); lamp.position.set(-6, 9, -7); scene.add(day, lamp);

  const metal = (color, roughness = 0.34) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness }), rock = color => new THREE.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true });
  const brass = metal('#c39450'), old = metal('#8d6a3c', 0.46), stone = rock('#40464b'), put = (geometry, material, to = scene) => { const mesh = new THREE.Mesh(geometry, material); to.add(mesh); return mesh; };
  const frame = (x, y) => new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)), rod = (a, b, r, material) => { const mesh = put(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 12), material); mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); return mesh; };
  const half = (R, r, x, y, material) => { const mesh = put(new THREE.TorusGeometry(R, r, 10, 72, Math.PI), material); mesh.quaternion.setFromRotationMatrix(frame(x, y)); return mesh; };

  // The stand: two cradles under the horizon ring, a stem, and a foot of basalt columns.
  const RIM = 5.62; half(RIM, 0.075, V([-RISE.z, 0, RISE.x]), UP.clone().negate(), old); half(RIM, 0.075, RISE, UP.clone().negate(), old);
  rod(V([0, -RIM, 0]), V([0, -6.5, 0]), 0.16, old); put(new THREE.SphereGeometry(0.27, 20, 14), brass).position.y = -RIM;
  for (let k = 0; k < 7; k++) { const a = k * FULL / 6 + 0.2, tall = k === 6 ? 0.95 : 0.42 + (k * 0.37 % 1) * 0.36, column = put(new THREE.CylinderGeometry(0.60, 0.62, tall, 6), stone); column.position.set(k === 6 ? 0 : Math.cos(a) * 1.06, -7.2 + tall / 2, k === 6 ? 0 : Math.sin(a) * 1.06); column.rotation.y = -0.2 + Math.PI / 6; }
  rod(V([0, -RIM, 0]), V([0, -0.9, 0]), 0.07, brass); // and a slim post for the island

  // The horizon ring, engraved.
  const IN = 5.48, OUT = 6.6, S = 2048, page = document.createElement('canvas'); page.width = page.height = S; const DAWN = Math.atan2(RISE.z, RISE.x), angle = d => DAWN + (d - first + 6) / 12 * FULL, // the calendar starts where the sun sets
    engraving = new THREE.CanvasTexture(page); engraving.colorSpace = THREE.SRGBColorSpace; engraving.anisotropy = 8;
  function engrave() {
    const g = page.getContext('2d'), k = S / 2 / OUT, mid = S / 2; g.fillStyle = '#17383d'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
    const hoop = (r, wide, color, a = 0, b = FULL) => { g.beginPath(); g.arc(mid, mid, r * k, a, b); g.lineWidth = wide * k; g.strokeStyle = color; g.stroke(); };
    hoop(5.97, 0.022, '#c9a262'); events.forEach(([a, b]) => hoop(6.45, 0.17, '#ffd977', angle(a), angle(b))); hoop(6.35, 0.022, '#c9a262'); hoop(6.56, 0.03, '#c9a262');
    const write = (text, a, r, size, color) => { g.save(); g.translate(mid + Math.cos(a) * r * k, mid + Math.sin(a) * r * k); g.rotate(a - Math.PI / 2); g.font = `700 ${size * k}px 'Alegreya Sans', system-ui, sans-serif`; g.fillStyle = color; g.fillText(text, 0, 0); g.restore(); };
    for (let d = 0; d < 48; d++) { const a = angle(first + d / 4), long = d % 4 ? 6.44 : d ? 5.97 : 5.55; g.beginPath(); g.moveTo(mid + Math.cos(a) * long * k, mid + Math.sin(a) * long * k); g.lineTo(mid + Math.cos(a) * 6.56 * k, mid + Math.sin(a) * 6.56 * k); g.lineWidth = (d ? 0.02 : 0.055) * k; g.strokeStyle = d ? '#c9a262' : '#ffe08a'; g.stroke(); }
    for (let d = 0; d < 12; d++) write(String(d + 1), angle(first + d + 0.5), 6.16, 0.48, '#f1f5ee');
    write('SUNRISE', DAWN, 5.74, 0.27, '#ffe08a'); write('SUNSET', DAWN + 0.29 + FULL / 2, 5.74, 0.27, '#ffe08a'); engraving.needsUpdate = true;
  }
  engrave(); document.fonts?.load?.("700 40px 'Alegreya Sans'").then(() => { engrave(); names(); show(); }, () => {});
  const face = put(new THREE.RingGeometry(IN, OUT, 128).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: engraving, roughness: 0.55, metalness: 0.15 })); face.position.y = 0.05; { const p = face.geometry.attributes.position, uv = face.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / OUT / 2 + 0.5, 0.5 - p.getZ(i) / OUT / 2); }
  put(new THREE.RingGeometry(IN, OUT, 128).rotateX(Math.PI / 2), old).position.y = -0.05; for (const r of [IN, OUT]) put(new THREE.TorusGeometry(r, 0.065, 10, 128).rotateX(Math.PI / 2), brass);
  // Silver studs where a moon is at its fullest, the larger for the greater.
  for (const [a, b, , , big] of silver) { const at = angle((a + b) / 2), stud = put(new THREE.SphereGeometry(big ? 0.15 : 0.11, 20, 14), new THREE.MeshStandardMaterial({ color: '#e6ebf2', metalness: 0.85, roughness: 0.25, emissive: '#aab4c2', emissiveIntensity: 0.35 })); stud.position.set(Math.cos(at) * 6.45, 0.09, Math.sin(at) * 6.45); }
  const bead = put(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.35, roughness: 0.3 })); bead.position.y = 0.16;

  // The island, afloat on its piece of sea.
  put(new THREE.CylinderGeometry(1.42, 1.38, 0.10, 48), new THREE.MeshStandardMaterial({ color: '#1f6470', roughness: 0.16, metalness: 0.1 })).position.y = -0.05;
  put(new THREE.ConeGeometry(1.36, 1.0, 9).rotateX(Math.PI), stone).position.y = -0.59; put(new THREE.CylinderGeometry(0.88, 1.02, 0.07, 22), rock('#4a4742')).position.y = 0.02;
  { const hill = new THREE.SphereGeometry(0.86, 22, 9, 0, FULL, 0, Math.PI / 2), p = hill.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); p.setY(i, y * 0.44 * (1 + 0.16 * Math.sin(x * 7 + z * 4))); } put(hill, rock('#6f9a52')).position.y = 0.04; }
  const block = new THREE.CylinderGeometry(1, 1.06, 1, 6), column = (x, z, r, tall, foot, material = stone) => { const mesh = put(block, material); mesh.scale.set(r, tall, r); mesh.position.set(x, foot + tall / 2, z); return mesh; };
  [[-0.12, 0.05, 0.085, 0.34, 0.32], [0.02, 0.13, 0.085, 0.24, 0.32], [0.04, -0.04, 0.085, 0.44, 0.32], [0.18, 0.04, 0.08, 0.18, 0.32], [-0.5, -0.36, 0.07, 0.36, 0.16], [-0.60, -0.26, 0.07, 0.24, 0.12], [0.52, 0.42, 0.07, 0.30, 0.10], [0.62, 0.32, 0.07, 0.18, 0.08]].forEach(a => column(...a));
  // Its ring of six stones: each glows for its own event.
  const signs = events.map((_, k) => { const a = k * FULL / 6, mesh = column(-0.16 + Math.cos(a) * 0.2, -0.56 + Math.sin(a) * 0.2, 0.035, 0.26, 0.14, rock('#40464b')); mesh.material.emissive.set('#ffc65c'); return mesh; });

  // The three lights and what carries them.
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, '#fff3c8'], [0.22, '#ffd982b0'], [0.5, '#ffb75038'], [1, '#ffb75000']].forEach(([at, color]) => f.addColorStop(at, color)); g.fillStyle = f; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const moonFace = (lit, dark) => new THREE.ShaderMaterial({ uniforms: { uSun: { value: V([0, 1, 0]) }, uLit: { value: new THREE.Color(lit) }, uDark: { value: new THREE.Color(dark) } },
    vertexShader: 'varying vec3 vN, vP; void main() { vP = normal; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vN, vP; uniform vec3 uSun, uLit, uDark;
      void main() { float sea = 0.0; vec3 q = vP * 2.1; for (int i = 0; i < 3; i++) { sea += sin(q.x + 1.7 * sin(q.y * 1.3)) * sin(q.y * 1.1 + q.z) * (i == 0 ? 0.5 : 0.25); q = q.zxy * 2.1 + 1.3; }
      float day = smoothstep(-0.05, 0.30, dot(normalize(vN), uSun)); gl_FragColor = vec4(mix(uDark, uLit * (0.86 - 0.24 * smoothstep(0.0, 0.5, sea)), day), 1.0); \n#include <colorspace_fragment>\n }` });
  const body = (R, r, color, material, title) => { const path = new THREE.Mesh(new THREE.TorusGeometry(R, 0.028, 8, 160), new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.4, emissive: color, emissiveIntensity: 0.12 })); scene.add(path);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); label.renderOrder = 5; scene.add(label);
    return { R, r, path, label, title, ball: put(new THREE.SphereGeometry(r, 36, 24), material), collar: put(new THREE.TorusGeometry(r * 1.02, 0.03, 8, 40), brass) }; };
  const sun = body(4.75, 0.50, '#ffe08a', new THREE.MeshBasicMaterial({ color: '#ffdf86', toneMapped: false }), 'Sun'), great = body(3.62, 0.40, '#e3e9f7', moonFace('#eef1fa', '#39435c'), 'Greater'), less = body(2.5, 0.25, '#e2a392', moonFace('#efab95', '#55373d'), 'Lesser');
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(3.1); scene.add(glow);
  function names() { for (const b of [sun, great, less]) { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); g.font = "700 46px 'Alegreya Sans', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#0a1f22c0'; g.strokeText(b.title, 128, 36); g.fillStyle = '#f1f5ee'; g.fillText(b.title, 128, 36); b.label.material.map?.dispose(); b.label.material.map = new THREE.CanvasTexture(c); b.label.material.map.colorSpace = THREE.SRGBColorSpace; b.label.material.needsUpdate = true; b.label.scale.set(2.2, 0.62, 1); } }
  names();
  // A line of sight, from the island through a moon to the sun, for an eclipse.
  const sight = rod(V([0, 0, 0]), V([0, 1, 0]), 0.018, new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, depthWrite: false }));
  const N = 170, at = new Float32Array(N * 3), chance = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); }; for (let k = 0; k < N; k++) { const y = chance(k) * 2 - 1, a = chance(k + 500) * FULL, r = Math.sqrt(1 - y * y); at.set([Math.cos(a) * r * 5.3, y * 5.3, Math.sin(a) * r * 5.3], k * 3); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: '#eaf1ff', size: 2, sizeAttenuation: false, transparent: true, depthWrite: false })); scene.add(stars);

  // Turning it about.
  const HOME = [0.52, 0.42], look = { turn: HOME[0], tilt: HOME[1], near: 1 }, aim = V([0, -0.75, 0]), side = V([-RISE.z, 0, RISE.x]), way = V([0, 0, 0]), fingers = new Map(); let asked = 0, wide = 0;
  const show = () => { asked ||= requestAnimationFrame(() => { asked = 0;
    way.copy(side).multiplyScalar(-Math.cos(look.turn)).addScaledVector(RISE, Math.sin(look.turn)).multiplyScalar(Math.cos(look.tilt)).addScaledVector(UP, Math.sin(look.tilt)); camera.position.copy(aim).addScaledVector(way, 29.5 / look.near * Math.max(1, 1 / camera.aspect)); camera.lookAt(aim); renderer.render(scene, camera); }); };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const dots = Math.min(devicePixelRatio, 2); if (w * dots !== wide) renderer.setPixelRatio(dots); wide = w * dots; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); show(); };
  const clamp = (x, a, b) => Math.min(Math.max(x, a), b), turn = (x, y) => { look.turn -= x; look.tilt = clamp(look.tilt + y, -0.6, 1.5); show(); }, zoom = by => { look.near = clamp(look.near * by, 0.8, 3.2); show(); }, home = () => { [look.turn, look.tilt] = HOME; look.near = 1; show(); };
  canvas.addEventListener('pointerdown', e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { const was = fingers.get(e.pointerId); if (!was) return; const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }, before = fingers.size === 2 ? apart() : 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) zoom(apart() / before); else if (fingers.size === 1) turn((e.clientX - was[0]) * 0.008, (e.clientY - was[1]) * 0.006); });
  for (const done of ['pointerup', 'pointercancel']) canvas.addEventListener(done, e => fingers.delete(e.pointerId));
  let tapped = 0, from = [0, 0]; canvas.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', e => { if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) { tapped = 0; return; } if (e.timeStamp - tapped < 350) { tapped = 0; home(); } else tapped = e.timeStamp; });
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && document.activeElement !== canvas) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.002)); }, { passive: false }); // the page scrolls until the orrery is chosen
  canvas.addEventListener('keydown', e => { const go = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (go) turn(...go); else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else if (e.key === 'Home') home(); else return; e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', show); new ResizeObserver(size).observe(canvas);

  const S1 = V([0, 0, 0]), e = V([0, 0, 0]), ramp = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function set({ day: now, bodies, eclipse, glows }) {
    [sun, less, great].forEach((b, k) => { const { at, square } = bodies[k];
      b.ball.position.set(...at).multiplyScalar(b.R); b.collar.position.copy(b.ball.position); b.label.position.copy(b.ball.position); b.label.center.set(0.5, 0.5 + (b.r + 0.42) / 0.62); if (!k) S1.set(...at);
      if (b.hung) return; b.hung = true; e.set(...square).normalize(); b.path.quaternion.setFromUnitVectors(V([0, 0, 1]), e); b.collar.quaternion.copy(b.path.quaternion); // the hoops never move
      e.cross(UP).normalize(); for (const end of [1, -1]) { rod(e.clone().multiplyScalar(end * b.R), e.clone().multiplyScalar(end * IN), 0.03, brass); put(new THREE.SphereGeometry(0.075, 12, 10), brass).position.copy(e).multiplyScalar(end * b.R); } });
    glow.position.copy(sun.ball.position); less.ball.material.uniforms.uSun.value.copy(S1); great.ball.material.uniforms.uSun.value.copy(S1);
    day.position.copy(S1).multiplyScalar(20); const light = ramp(-0.12, 0.12, S1.y); day.intensity = 2.8 * light * (eclipse ? 0.3 : 1); lamp.intensity = 0.55 + 0.35 * light; scene.environmentIntensity = 0.62 + 0.38 * light;
    stars.material.opacity = 0.16 + 0.74 * (1 - light * (eclipse ? 0.4 : 1)); stars.quaternion.setFromAxisAngle(POLE, now * FULL);
    const a = angle(now); bead.position.x = Math.cos(a) * 6.45; bead.position.z = Math.sin(a) * 6.45; signs.forEach((s, k) => { s.material.emissiveIntensity = glows[k] * 2.2; });
    sight.material.opacity = eclipse; sight.visible = eclipse > 0; if (sight.visible) { sight.position.copy(sun.ball.position).multiplyScalar(0.5); sight.scale.y = sun.R; sight.quaternion.setFromUnitVectors(UP, S1); }
    show();
  }
  size(); return { set };
}
