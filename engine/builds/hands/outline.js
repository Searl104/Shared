  /* What Shape draws on the pieces: a gold line round what is chosen, a pale one round what a click would choose, and pale shapes for what is not kept yet. */
  const outline = (() => {
    const RAD = Math.PI / 180;
    /* A line drawn round a shape: the same shape a little larger, seen from inside. Its corners move out as one, so the line never splits. */
    const soft = new Map(), rims = [];
    const softened = g => {
      if (soft.has(g)) return soft.get(g);
      const p = g.attributes.position, n = g.attributes.normal, at = new Map(), out = new Float32Array(p.count * 3), key = k => [p.getX(k), p.getY(k), p.getZ(k)].map(v => Math.round(v * 2000)).join();
      for (let k = 0; k < p.count; k++) { const sum = at.get(key(k)) ?? at.set(key(k), [0, 0, 0]).get(key(k)); sum[0] += n.getX(k); sum[1] += n.getY(k); sum[2] += n.getZ(k); }
      for (let k = 0; k < p.count; k++) { const s = at.get(key(k)), long = Math.hypot(...s) || 1; for (let i = 0; i < 3; i++) out[k * 3 + i] = s[i] / long; }
      const made = new THREE.BufferGeometry(); made.setAttribute('position', p); if (g.index) made.setIndex(g.index); if (g.attributes.aColumn) made.setAttribute('aColumn', g.attributes.aColumn); made.setAttribute('aSoft', new THREE.BufferAttribute(out, 3));
      soft.set(g, made); return made;
    };
    const rimLook = tint => material(`attribute vec3 aSoft; uniform vec2 uSize; ${GROW}
      void main() {
        vec4 w = instanceMatrix * vec4(position.x, position.y + grow(instanceMatrix[3].xyz), position.z, 1.0), at = projectionMatrix * viewMatrix * w;
        mat3 M = mat3(instanceMatrix); vec3 n = M * (aSoft / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])));
        vec2 out_ = (projectionMatrix * viewMatrix * vec4(n, 0.0)).xy * uSize;
        at.xy += out_ / max(length(out_), 1e-5) * max(uSize.y / 260.0, 2.5) / uSize * 2.0 * at.w;
        vec4 deep = projectionMatrix * (viewMatrix * w - vec4(0.0, 0.0, 0.1, 0.0)); at.z = deep.z / deep.w * at.w; // a little behind, so it never shows through a thin wall
        gl_Position = at;
      }`, `precision highp float; void main() { gl_FragColor = vec4(${tint}, 1.0); }`, { side: THREE.BackSide });
    const GOLD = rimLook('1.0, 0.74, 0.22'), PALE = rimLook('0.86, 0.93, 1.0');
    function rim(stones, paint) {
      for (const mesh of rims.splice(0)) { scene.remove(mesh); mesh.dispose(); }
      const by = {}; for (const s of stones) (by[s.name] ??= []).push(s);
      for (const name in by) { const mesh = add(scene, new THREE.InstancedMesh(softened(by[name][0].geo), paint, by[name].length), 5); mesh.frustumCulled = false; mesh.of = by[name]; rims.push(mesh); }
    }
    const trim = () => { for (const mesh of rims) { mesh.of.forEach((s, k) => mesh.setMatrixAt(k, s.place)); mesh.instanceMatrix.needsUpdate = true; } };

    const ghosts = [], GHOST = material(`attribute vec3 aSoft; varying vec3 vN; ${GROW}
      void main() { vN = normalize(mat3(instanceMatrix) * aSoft); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position.x, position.y + grow(instanceMatrix[3].xyz), position.z, 1.0); }`,
      'precision highp float; varying vec3 vN; void main() { gl_FragColor = vec4(vec3(0.45, 0.78, 1.0) * (0.75 + 0.35 * vN.y), 0.5); }', { transparent: true, depthWrite: false });
    function ghost(recipes) { // show what recipes would make, as pale shapes, before they are kept. Nothing: take them away
      for (const mesh of ghosts.splice(0)) { scene.remove(mesh); mesh.dispose(); } const by = {}; let count = 0;
      for (const recipe of recipes ? [recipes].flat() : []) try {
        for (const raw of layOut({ id: 'ghost', ...recipe }, island.height)) { if (raw.shape === 'clearing' || recipe.only && !recipe.only.includes(raw.n) || count >= 600) continue; const by_ = recipe.shift?.[raw.n], k = by_?.size || 1, said = by_ ? { ...raw, x: raw.x + (by_.x || 0), y: raw.y + (by_.y || 0), z: raw.z + (by_.z || 0), turn: raw.turn - (by_.turn || 0) * RAD, size: raw.size * k, ...Object.fromEntries(['tall', 'deep', 'thick'].filter(q => raw[q]).map(q => [q, raw[q] * k])) } : raw; const s = builds.stand(said, 'ghost'); if (s) { (by[s.name] ??= []).push(s); count++; } }
      } catch (error) { console.warn('That could not be shown:', error); }
      for (const name in by) { const mesh = add(scene, new THREE.InstancedMesh(softened(by[name][0].geo), GHOST, by[name].length), 5); mesh.frustumCulled = false; by[name].forEach((s, k) => mesh.setMatrixAt(k, s.place)); mesh.instanceMatrix.needsUpdate = true; ghosts.push(mesh); }
      draw(); return count;
    }
    return { GOLD, PALE, rim, trim, ghost };
  })();

