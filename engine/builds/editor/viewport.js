  // viewport
  /* View tools: camera flights and bookmarks, the map, measuring, the overlays, and Play from here. */
  const viewport_ = (() => {
    const ui = editor.ui, el = ui.el, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ground = (x, z) => Math.max(island.height(x, z), 0);
    const layer = el('div', 'vp-layer'); document.body.append(layer);
    editor.style('.vp-layer{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:1}.vp-tag{position:absolute;left:0;top:0;white-space:nowrap;font:12px system-ui;color:#fff;background:#0009;border-radius:4px;padding:1px 5px}.vp-map{display:block;width:100%;aspect-ratio:1;touch-action:none;cursor:crosshair;border-radius:6px}');
    const world = new THREE.Group(); world.visible = false; scene.add(world);

    /* What we are looking at. */
    function ahead() { const d = camera.getWorldDirection(V()), p = camera.position, t = d.y < -0.05 ? Math.min(p.y / -d.y, 200) : 40, x = p.x + d.x * t, z = p.z + d.z * t; return [x, ground(x, z), z]; }
    const aimed = () => hands.aim()?.point ?? ahead();
    const picked = () => { const c = hands.chosen; return c && !c.mark ? builds.stones.filter(s => s.box && c.keys.has(s.id + '/' + s.item)) : []; };
    function subject() { // the choice as a point and a half width; without one, the aim
      const list = picked(), mark = hands.chosen?.mark;
      if (list.length) { const box = list[0].box.clone(); for (const s of list) box.union(s.box); const c = box.getCenter(V()); return { x: c.x, y: c.y, z: c.z, wide: box.getSize(V()).length() / 2 }; }
      if (mark) { const r = builds.recipes.get(mark), at = (r.points ?? [r.at ?? [0, 0]]).map(readPoint), mean = k => at.reduce((s, p) => s + p[k], 0) / at.length, x = mean(0), z = mean(at[0].length > 2 ? 2 : 1); return { x, y: ground(x, z), z, wide: r.radius ?? 8 }; }
      const [x, y, z] = aimed(); return { x, y, z, wide: 6 };
    }

    /* Flights. */
    let trip = null;
    function fly(pos, yaw, pitch) {
      onFoot(false); freed(); takeOff(); speed.set(0, 0, 0); gimbal.spin = 0; gimbal.toZoom = 1;
      const turn = Math.atan2(Math.sin(yaw - facing.y), Math.cos(yaw - facing.y));
      trip = { from: camera.position.clone(), to: pos, yaw: facing.y, turn, pitch: gimbal.pitch, down: pitch, t: 0, takes: calm.matches ? 0.01 : 0.7 }; draw();
    }
    function travel(dt) {
      if (!trip) return; if (keys.size || walking) { trip = null; return; }
      const q = trip; q.t = Math.min(q.t + dt / q.takes, 1); const k = q.t * q.t * (3 - 2 * q.t);
      camera.position.lerpVectors(q.from, q.to, k); speed.set(0, 0, 0); facing.set(0, q.yaw + q.turn * k, 0);
      gimbal.toPitch = gimbal.pitch = q.pitch + (q.down - q.pitch) * k; gimbal.busy = true; if (q.t >= 1) trip = null; draw();
    }
    function view(s, yaw, pitch, far = clamp(s.wide * 2.4 + 9, 14, 300)) { // look at `s` from `far` off
      const out = Math.cos(pitch) * far, x = s.x + Math.sin(yaw) * out, z = s.z + Math.cos(yaw) * out;
      fly(V(x, Math.max(s.y - Math.sin(pitch) * far, island.surface(x, z) + 4, 3), z), yaw, pitch);
    }
    const whole = () => view({ x: 0, y: 0, z: 0, wide: HALF }, 0, -1.5, HALF / Math.tan(camera.fov * Math.PI / 360) / Math.min(camera.aspect, 1));
    function orbitIt() {
      const s = subject(); trip = null; onFoot(false); freed(); takeOff(); headset.face(); gimbal.spin = 0;
      orbit = { at: V(s.x, s.y, s.z), t: 0 }; $('lock').setAttribute('aria-pressed', 'true'); draw();
    }

    /* Bookmarks. */
    const marksKept = editor.kept('view.marks', []);
    let listed = null;
    function save(i) { marksKept[i] = { name: marksKept[i]?.name ?? 'View ' + (i + 1), at: camera.position.toArray().map(v => +v.toFixed(2)), yaw: facing.y, pitch: gimbal.pitch }; editor.keep('view.marks', marksKept); hands.say(marksKept[i].name + ' saved.'); list(); }
    function go(i) { const m = marksKept[i]; if (m) fly(V(...m.at), m.yaw, m.pitch); else hands.say('Nothing is saved there yet.'); }
    function list() {
      if (!listed) return; listed.replaceChildren(...Array.from({ length: 10 }, (_, i) => {
        const m = marksKept[i], key = (i + 1) % 10;
        if (!m) return ui.row(el('span', 'ed-note', key + ' · empty'), ui.button('Save', () => save(i)));
        const name = ui.text(String(key), m.name, v => { m.name = v || 'View ' + (i + 1); editor.keep('view.marks', marksKept); });
        return ui.row(name, ui.button('Go', () => go(i)), ui.button('Save', () => save(i)));
      }));
    }

    /* Measuring. */
    const points = [], lineGeo = new THREE.BufferGeometry(), seen = (color, more) => ({ color, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, ...more });
    const ruler = new THREE.Line(lineGeo, new THREE.LineBasicMaterial(seen(0xffd040))), dots = new THREE.Points(lineGeo, new THREE.PointsMaterial(seen(0xffffff, { size: 7, sizeAttenuation: false })));
    for (const o of [ruler, dots]) { o.renderOrder = 999; o.frustumCulled = false; o.visible = false; world.add(o); }
    const reading = el('div', 'vp-tag'); reading.hidden = true; layer.append(reading);
    function measured() {
      lineGeo.dispose(); lineGeo.setFromPoints(points); ruler.visible = dots.visible = points.length > 0; reading.hidden = points.length < 2; stale = true;
      if (points.length < 2) return hands.say(points.length ? 'Press the next point.' : 'Press two or more points.');
      let long = 0, flat = 0; for (let k = 1; k < points.length; k++) { const a = points[k - 1], b = points[k]; long += a.distanceTo(b); flat += Math.hypot(b.x - a.x, b.z - a.z); }
      const rise = points.at(-1).y - points[0].y, words = `${(long / METER).toFixed(2)} m · height ${(rise / METER).toFixed(2)} m · slope ${(Math.atan2(rise, flat) * 180 / Math.PI).toFixed(1)}°`;
      reading.textContent = words; hands.say(words);
    }
    editor.addTool({ id: 'measure', title: 'Measure', icon: '⟺', hint: 'Press two or more points. Escape clears.',
      down(met) { if (met.point) { points.push(V(...met.point)); measured(); draw(); } }, leave() { points.length = 0; lineGeo.dispose(); ruler.visible = dots.visible = false; reading.hidden = true; } });

    /* Overlays. */
    const show = { grid: false, boxes: false, names: false, figure: false, ...editor.kept('view.show', {}) };
    const grid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
    grid.frustumCulled = false; world.add(grid);
    const boxes = new THREE.Group(); world.add(boxes);
    const figure = new THREE.Group(), skin = new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.75, toneMapped: false });
    for (const [geo, y] of [[new THREE.CylinderGeometry(0.17, 0.13, 1.5, 10), 0.75], [new THREE.SphereGeometry(0.15, 12, 8), 1.65]]) { const m = new THREE.Mesh(geo, skin); m.position.y = y * METER; m.scale.setScalar(METER); figure.add(m); }
    world.add(figure);
    let gridKey = '', looked = 0;
    function lay(x, z) {
      const step = Math.max(hands.snap.move || 1, 0.1), N = 20, cx = Math.round(x / step), cz = Math.round(z / step), key = cx + ',' + cz + ',' + step;
      if (key === gridKey) return; gridKey = key;
      const at = [], put = (i, k) => { const X = (cx + i) * step, Z = (cz + k) * step; at.push(X, ground(X, Z) + 0.18, Z); };
      for (let i = -N; i <= N; i++) for (let k = -N; k < N; k++) { put(i, k); put(i, k + 1); put(k, i); put(k + 1, i); }
      grid.geometry.dispose(); grid.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    }
    function boxed() {
      const list = show.boxes ? picked() : [];
      while (boxes.children.length < list.length) boxes.add(new THREE.Box3Helper(new THREE.Box3(), 0xffc238));
      boxes.children.forEach((b, i) => { b.visible = i < list.length; if (b.visible) b.box.copy(list[i].box); });
    }

    /* Names of sets, and where labels go on the screen. */
    let sets = null, stale = true, stood = '';
    const tags = [];
    function setList() {
      if (sets) return sets; const by = new Map();
      for (const s of builds.stones) if (s.box) (by.get(s.id) ?? by.set(s.id, s.box.clone()).get(s.id)).union(s.box);
      return sets = [...by].map(([id, box]) => { const at = box.getCenter(V()); at.y = box.max.y + 1.5; return { id, at, name: builds.recipes.get(id)?.name || hands.titled(id) }; });
    }
    function place(tag, at, rect) {
      const p = at.clone().project(camera), off = p.z > 1 || p.z < -1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05; tag.hidden = off;
      if (!off) tag.style.transform = `translate(${(rect.left + (p.x + 1) / 2 * rect.width).toFixed(0)}px,${(rect.top + (1 - p.y) / 2 * rect.height).toFixed(0)}px) translate(-50%,-100%)`;
    }
    function labels() {
      const now = camera.position.toArray().map(v => v.toFixed(2)) + '|' + camera.quaternion.toArray().map(v => v.toFixed(4)) + '|' + camera.fov.toFixed(1) + camera.zoom.toFixed(2);
      if (!stale && now === stood) return; stale = false; stood = now; camera.updateMatrixWorld(); const rect = canvas.getBoundingClientRect(), p = camera.position;
      const near = show.names && !headset.on ? setList().map(s => [s, s.at.distanceTo(p)]).filter(q => q[1] < 150).sort((a, b) => a[1] - b[1]).slice(0, 40) : [];
      while (tags.length < near.length) { const t = el('div', 'vp-tag'); layer.append(t); tags.push(t); }
      tags.forEach((t, i) => { if (!near[i]) { t.hidden = true; return; } t.textContent = near[i][0].name; place(t, near[i][0].at, rect); });
      if (points.length > 1) place(reading, points.at(-1), rect);
    }

    /* The speed of flight while editing: what the drone moved, stretched or shortened. */
    let pace = editor.kept('view.pace', 1);
    editor.on('frame', dt => {
      travel(dt);
      if (pace !== 1 && flying && !walking && !trip) { camera.position.addScaledVector(speed, (pace - 1) * dt); goRound(camera.position); }
      const now = performance.now();
      grid.visible = show.grid; figure.visible = show.figure;
      if ((show.grid || show.figure) && now - looked > 100) { looked = now; const p = aimed(); figure.position.set(p[0], p[1], p[2]); if (show.grid) lay(p[0], p[2]); }
      boxed(); labels();
    });
    editor.on('change', () => { sets = null; stale = true; gridKey = ''; });
    let bumped = false;
    editor.on('shape', on => {
      world.visible = on; layer.style.display = on ? '' : 'none'; stale = true;
      if (!on) { trip = null; if (bumped) { bumped = false; bumps.show('', true); } }
    });

    function play() {
      const [x, y, z] = aimed(); trip = null; hands.close(); freed(); onFoot(false); speed.set(0, 0, 0);
      camera.position.set(x, Math.max(y, 0) + eyes() + 0.4, z); onFoot(true); draw();
    }

    /* The map. */
    const SIZE = 220, land = document.createElement('canvas'); land.width = land.height = SIZE;
    let map = null, zoom = 1, mx = 0, mz = 0, timer = 0, painted = false;
    function paintLand() {
      if (painted) return; painted = true; const g = land.getContext('2d'), img = g.createImageData(SIZE, SIZE), step = 2 * HALF / SIZE; let j = 0, above = null;
      const row = k => Array.from({ length: SIZE + 1 }, (_, i) => island.height(-HALF + i * step, -HALF + k * step));
      (function slice() {
        const until = performance.now() + 8; above ??= row(0);
        while (j < SIZE && performance.now() < until) {
          const next = row(j + 1);
          for (let i = 0; i < SIZE; i++) {
            const h = above[i], dx = above[i + 1] - h, dz = next[i] - h, steep = Math.hypot(dx, dz) / step;
            const c = h < 0 ? [28, 80 + clamp(h * 5 + 55, 0, 55), 130 + clamp(h * 4 + 60, 0, 60)] : steep > 0.8 || h > 45 ? [135, 128, 118] : h < 2.5 ? [214, 194, 146] : [96 + h, 138 + h * 0.6, 72 + h * 0.5];
            const light = h < 0 ? 1 : clamp(1 + (dx + dz) / step * 0.45, 0.6, 1.35), o = (j * SIZE + i) * 4;
            img.data.set([c[0] * light, c[1] * light, c[2] * light, 255], o);
          }
          above = next; j++;
        }
        g.putImageData(img, 0, 0); if (j < SIZE) setTimeout(slice, 16); else chart();
      })();
    }
    const hue = id => { let h = 0; for (const c of builds.recipes.get(id)?.folder ?? id) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 70% 78%)`; };
    const scale = () => map.width / (2 * HALF) * zoom, onMap = (x, z) => [(x - mx) * scale() + map.width / 2, (z - mz) * scale() + map.height / 2];
    function chart() {
      if (!map) return; const g = map.getContext('2d'), s = scale(), [x0, y0] = onMap(-HALF, -HALF), dot = (x, z, r, color) => { const [u, v] = onMap(x, z); g.fillStyle = color; g.beginPath(); g.arc(u, v, r, 0, Math.PI * 2); g.fill(); };
      g.fillStyle = '#1c5082'; g.fillRect(0, 0, map.width, map.height); g.drawImage(land, x0, y0, 2 * HALF * s, 2 * HALF * s);
      for (const q of setList()) dot(q.at.x, q.at.z, 3, hue(q.id));
      for (const q of picked()) dot(q.m.x, q.m.z, 4, '#ffbd38');
      const p = camera.position, d = camera.getWorldDirection(V()), a = d.x || d.z ? Math.atan2(d.z, d.x) : 0, half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), [u, v] = onMap(p.x, p.z);
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(u, v); g.arc(u, v, 46, a - half, a + half); g.closePath(); g.fill(); dot(p.x, p.z, 5, '#ff4a3c');
    }
    const at = e => { const r = map.getBoundingClientRect(); return [(e.clientX - r.left) * map.width / r.width, (e.clientY - r.top) * map.height / r.height]; };
    function zoomBy(times, u, v) { const x = mx + (u - map.width / 2) / scale(), z = mz + (v - map.height / 2) / scale(); zoom = clamp(zoom * times, 0.8, 12); mx = x - (u - map.width / 2) / scale(); mz = z - (v - map.height / 2) / scale(); chart(); }
    function buildMap(box) {
      map = el('canvas', 'vp-map'); map.width = map.height = 440; box.append(map, ui.row(ui.button('Whole island', () => { zoom = 1; mx = mz = 0; chart(); })), ui.note('Press to fly there. Wheel or pinch to zoom, drag to move.'));
      const held = new Map(); let moved = 0;
      map.addEventListener('pointerdown', e => { e.preventDefault(); if (!held.size) moved = 0; held.set(e.pointerId, at(e)); map.setPointerCapture?.(e.pointerId); });
      map.addEventListener('pointermove', e => {
        const was = held.get(e.pointerId); if (!was) return; const now = at(e), other = [...held].find(q => q[0] !== e.pointerId)?.[1]; held.set(e.pointerId, now);
        const dx = now[0] - was[0], dy = now[1] - was[1]; moved += Math.hypot(dx, dy);
        if (other) { moved += 99; zoomBy(Math.hypot(now[0] - other[0], now[1] - other[1]) / (Math.hypot(was[0] - other[0], was[1] - other[1]) || 1), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2); }
        else if (moved > 6) { mx -= dx / scale(); mz -= dy / scale(); chart(); }
      });
      const up = e => {
        if (!held.delete(e.pointerId) || e.type === 'pointercancel' || moved > 6 || held.size) return;
        const [u, v] = at(e), x = mx + (u - map.width / 2) / scale(), z = mz + (v - map.height / 2) / scale(); view({ x, y: ground(x, z), z, wide: 8 }, facing.y, -0.7, 55);
      };
      map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up);
      map.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); zoomBy(Math.exp(-e.deltaY * 0.0015), ...at(e)); }, { passive: false });
    }
    editor.panel({ id: 'map', title: 'Map', icon: '▦', side: 'right', order: 30, build: buildMap, refresh: () => chart(),
      opened() { paintLand(); clearInterval(timer); timer = setInterval(() => { if (hands.on) chart(); }, 200); }, closed() { clearInterval(timer); } });

    /* Commands and the panel. */
    const toggles = {};
    const flip = (k, v) => { show[k] = v; editor.keep('view.show', show); toggles[k]?.put(v); gridKey = ''; looked = 0; stale = true; draw(); };
    const collisions = v => { bumped = v; bumps.show(v ? walking ? 'walk' : 'fly' : ''); };
    const command = (id, title, keys, run) => editor.command({ id: 'view.' + id, title, group: 'View', keys, run });
    const cameraMoves = [
      command('frame', 'Frame the choice', [], () => view(subject(), facing.y, -0.45)),
      command('top', 'Look straight down on it', 'Home', () => { const s = subject(); view(s, 0, -1.5, clamp(s.wide * 3 + 25, 30, 400)); }),
      ...[['north', Math.PI], ['east', Math.PI / 2], ['south', 0], ['west', -Math.PI / 2]].map(([from, yaw], i) => command(from, 'View from the ' + from, 'Alt+Digit' + (i + 1), () => view(subject(), yaw, -0.25))),
      command('island', 'Whole island from above', 'Shift+Home', whole),
      command('orbit', 'Orbit the choice', [], orbitIt),
      command('play', 'Play from here', 'Ctrl+Enter', play),
    ];
    for (let i = 0; i < 10; i++) { const n = (i + 1) % 10; command('save' + n, 'Save view ' + n, 'Shift+Digit' + n, () => save(i)); command('go' + n, 'Go to view ' + n, 'Alt+Shift+Digit' + n, () => go(i)); }
    const NAMES = { grid: 'Ground grid', boxes: 'Boxes on the choice', names: 'Set names', figure: 'Person for scale' };
    for (const k in NAMES) command(k, NAMES[k] + ' on or off', [], () => flip(k, !show[k]));
    command('collisions', 'Collision view on or off', [], () => collisions(!bumps.kind));
    editor.panel({ id: 'view', title: 'View', icon: '◉', side: 'left', order: 60,
      build(box) {
        listed = el('div');
        box.append(ui.group('Camera', ...cameraMoves.map(c => ui.button(c.title, () => editor.run(c.id), c.keys[0])),
          ui.slider('Flying speed', pace, v => { pace = v; editor.keep('view.pace', v); }, { min: 0.2, max: 4, step: 0.1, show: v => v.toFixed(1) + '×' })),
          ui.group('Show', ...Object.keys(NAMES).map(k => toggles[k] = ui.toggle(NAMES[k], show[k], v => flip(k, v))), toggles.bumps = ui.toggle('Collision view', Boolean(bumps.kind), collisions)),
          ui.group('Tools', ui.button('Measure', () => editor.use(editor.tool?.id === 'measure' ? null : 'measure'), 'Shift+M')),
          ui.group('Bookmarks', ui.note('Shift+1…0 saves, Alt+Shift+1…0 goes.'), listed));
        list();
      },
      refresh() { toggles.bumps?.put(Boolean(bumps.kind)); } });
    editor.command({ id: 'view.measure', title: 'Measure', group: 'View', keys: 'Shift+KeyM', run: () => editor.use(editor.tool?.id === 'measure' ? null : 'measure') });
    return { fly, view, subject };
  })();
