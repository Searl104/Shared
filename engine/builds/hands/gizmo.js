  /* The gizmo: its handles, where they are on the screen, and which one a pointer is on. What a pull on one does is for hands.js. */
  const gizmo = (() => {
    const look = new THREE.Vector3(), RAD = Math.PI / 180;
    /* The handles: an arrow for each direction, a square to slide it level, a ring to turn it, and a cube to size it. They keep one size on the screen and show through everything. */
    const PARTS = [null, 'x', 'y', 'z', 'flat', 'turn', 'size'], ARROWS = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, heart = new THREE.Vector3(), hitAt = new THREE.Vector3(), beam = new THREE.Vector3();
    let mode = 'all', space = 'world'; const SHOWN = { all: [1, 2, 3, 4, 5, 6], move: [1, 2, 3, 4], turn: [5], size: [6] }, shows = part => SHOWN[mode].includes(part);
    const mesh = (() => {
      const at = [], normal = [], tint = [], put = (g, part, color, place) => { g = g.toNonIndexed(); if (place) g.applyMatrix4(place); at.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) tint.push(...color, part); g.dispose(); }, m = () => new THREE.Matrix4();
      const RED = [0.98, 0.30, 0.26], GREEN = [0.45, 0.85, 0.25], BLUE = [0.28, 0.55, 1.0];
      put(new THREE.TorusGeometry(0.66, 0.013, 8, 72), 5, [1.0, 0.80, 0.28], m().makeRotationX(Math.PI / 2));
      for (const side of [1, -1]) put(new THREE.PlaneGeometry(0.17, 0.17), 4, [0.85, 0.55, 0.95], m().makeTranslation(0.30, 0, 0.30).multiply(m().makeRotationX(side * Math.PI / 2)));
      for (const [part, color, turn] of [[1, RED, m().makeRotationZ(-Math.PI / 2)], [3, BLUE, m().makeRotationX(Math.PI / 2)], [2, GREEN, m()]]) { put(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 10), part, color, turn.clone().multiply(m().makeTranslation(0, 0.50, 0))); put(new THREE.ConeGeometry(0.052, 0.17, 16), part, color, turn.clone().multiply(m().makeTranslation(0, 0.93, 0))); }
      put(new THREE.BoxGeometry(0.12, 0.12, 0.12), 6, [0.95, 0.96, 1.0]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 4));
      const mesh = add(scene, new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uHot: { value: 0 }, uShow: { value: [0, 1, 1, 1, 1, 1, 1] } },
        vertexShader: 'attribute vec4 aTint; uniform float uHot; uniform float uShow[7]; varying vec4 vTint; void main() { bool hot = abs(aTint.w - uHot) < 0.5; vec3 n = normalize(mat3(modelMatrix) * normal); vTint = vec4(hot ? mix(aTint.rgb, vec3(1.0), 0.6) : aTint.rgb * (0.80 + 0.20 * n.y), aTint.w > 3.5 && aTint.w < 4.5 ? 0.75 : uHot > 0.5 && !hot ? 0.6 : 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position + (hot ? normal * 0.012 : vec3(0.0)), 1.0); if (uShow[int(aTint.w + 0.5)] < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
        fragmentShader: 'precision highp float; varying vec4 vTint; void main() { gl_FragColor = vTint; }' })), 6);
      mesh.visible = false; return mesh;
    })();
    function stand(yaw, lit) { // at `heart`, one size on the screen whatever the distance
      mesh.rotation.y = yaw; mesh.material.uniforms.uShow.value = [0, 1, 2, 3, 4, 5, 6].map(k => +shows(k)); mesh.material.uniforms.uHot.value = lit;
      mesh.position.copy(heart); mesh.scale.setScalar(Math.max(camera.position.distanceTo(heart), 1) * Math.tan(camera.fov * RAD / 2) / camera.zoom * 0.34); mesh.updateMatrixWorld();
    }
    const spotOn = (x, y, z) => { hitAt.set(x, y, z).applyAxisAngle(ARROWS.y, mesh.rotation.y).multiplyScalar(mesh.scale.x).add(heart); const deep = beam.copy(hitAt).sub(camera.position).dot(camera.getWorldDirection(look)); hitAt.project(camera); return deep > 0.1 ? [hitAt.x * canvas.clientWidth / 2, hitAt.y * canvas.clientHeight / 2] : null; };
    function handleAt(at, reach) { // which handle lies within `reach` pixels
      if (!mesh.visible) return 0; camera.updateMatrixWorld();
      const p = [at[0] * canvas.clientWidth / 2, at[1] * canvas.clientHeight / 2], off = q => q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 1e9, along = (a, b) => { if (!a || !b) return 1e9; const dx = b[0] - a[0], dy = b[1] - a[1], long = dx * dx + dy * dy; if (long < 400) return 1e9; const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long, 0, 1); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
      if (shows(6) && off(spotOn(0, 0, 0)) < reach * (mode === 'size' ? 1.6 : 0.8)) return 6; let best = 0, least = reach;
      const see = (part, d) => { if (shows(part) && d < least) { least = d; best = part; } };
      see(1, along(spotOn(0.2, 0, 0), spotOn(1.02, 0, 0))); see(2, along(spotOn(0, 0.2, 0), spotOn(0, 1.02, 0))); see(3, along(spotOn(0, 0, 0.2), spotOn(0, 0, 1.02))); see(4, off(spotOn(0.30, 0, 0.30)) * 0.8);
      for (let k = 0, last = spotOn(0.66, 0, 0); k < 36; k++) { const a = (k + 1) / 18 * Math.PI, next = spotOn(Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66); if (last && next) { const dx = next[0] - last[0], dy = next[1] - last[1], t = clamp(((p[0] - last[0]) * dx + (p[1] - last[1]) * dy) / Math.max(dx * dx + dy * dy, 1e-3), 0, 1); see(5, Math.hypot(last[0] + dx * t - p[0], last[1] + dy * t - p[1]) * 1.1); } last = next; }
      return best;
    }
    const aimed = at => { camera.updateMatrixWorld(); return beam.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position).normalize(); };
    function along(axis, at, from) { // how far along an arrow the pointer has come
      const d = aimed(at), w = hitAt.copy(camera.position).sub(from), b = d.dot(axis), den = 1 - b * b; return den < 0.002 ? null : (axis.dot(w) - b * d.dot(w)) / den;
    }
    const level = (at, y) => { const d = aimed(at), t = (y - camera.position.y) / d.y; return t > 0 && t < 2000 ? [camera.position.x + d.x * t, camera.position.z + d.z * t] : null; };
    return { PARTS, ARROWS, heart, mesh, stand, handleAt, along, level, get mode() { return mode; }, set mode(v) { if (SHOWN[v]) mode = v; }, get space() { return space; }, set space(v) { space = v === 'own' ? 'own' : 'world'; } };
  })();

