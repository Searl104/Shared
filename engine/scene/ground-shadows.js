  // The ground in square plots, so those out of view are skipped, leaving out whatever can never be seen.
  function layGround(to, whole, look, unseen, plot, order) {
    const p = whole.attributes.position, index = whole.index.array, parts = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const three = [index[i], index[i + 1], index[i + 2]];
      if (three.every(v => unseen(p.getY(v)))) continue;
      const key = Math.floor(p.getX(three[0]) / plot) + ',' + Math.floor(p.getZ(three[0]) / plot);
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(...three);
    }
    for (const list of parts.values()) {
      const part = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
      part.setAttribute('position', p);
      part.setIndex(list);
      for (const k of list) box.expandByPoint(v.fromBufferAttribute(p, k));
      part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      add(to, new THREE.Mesh(part, look), order).frustumCulled = true;
    }
  }
  layGround(scene, island.ground, material(groundVertex, groundFragment), () => false, 140, 1);
  { // the heaps: a finer cloth over the coarse land, tucked under it at the rim
    const at = [], heap = [], index = [], R = 20, A = 48;
    for (const [i, j] of HEAPS) {
      const first = at.length / 3;
      for (let r = 0; r <= R; r++) for (let a = 0; a < A; a++) { const far = HEAP.wide * r / R, x = i + Math.cos(a / A * Math.PI * 2) * far, z = j + Math.sin(a / A * Math.PI * 2) * far, h = heapAt(x, z), lump = Math.sin(x * 1.9 + z * 0.7) * Math.sin(z * 1.6 - x * 0.5) * 0.10 * h; at.push(x, island.height(x, z) + lump + Math.min(h * 4, 1) * 0.30 - 0.22, z); heap.push(h); }
      for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const p = first + r * A + a, q = first + r * A + (a + 1) % A; index.push(p, q, p + A, q, q + A, p + A); }
    }
    const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); cloth.setAttribute('aHeap', new THREE.Float32BufferAttribute(heap, 1)); cloth.setIndex(index); cloth.computeVertexNormals();
    if (cloth.attributes.normal.getY(A * 3) < 0) { const n = cloth.attributes.normal.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; }
    cloth.computeBoundingSphere(); add(scene, new THREE.Mesh(cloth, material(groundVertex, groundFragment, { defines: { HEAPED: 1 } })), 1).frustumCulled = true;
  }
  layGround(reflected, island.far, material(groundVertex, groundFragment, { defines: { MIRROR: 1 } }), y => y < -0.05, 280, 0);

  // The island as the sun sees it.
  const casters = new THREE.Scene(), caster = new THREE.ShaderMaterial({ vertexShader: casterVertex, fragmentShader: casterFragment, side: THREE.DoubleSide });
  const cullCasters = standStones(casters, caster), sunEye = new THREE.OrthographicCamera(-430, 430, 100, -45, 10, 1200), focus = new THREE.Vector3();
  layGround(casters, island.ground, caster, y => y < -8, 140, 0);
  sunEye.position.set(...SUNWARD).normalize().multiplyScalar(600);
  sunEye.lookAt(0, 0, 0);
  sunEye.updateMatrixWorld();
  let nearAt = '', cullPlants, cullEelgrass, cullPlantReflections;
  function castShadows(map, matrix, left, right, top, bottom) {
    Object.assign(sunEye, { left, right, top, bottom });
    sunEye.updateProjectionMatrix();
    matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sunEye.projectionMatrix).multiply(sunEye.matrixWorldInverse);
    cullCasters(sunEye);
    // The broad map's steps are wide, so sloping land would shade itself in stripes: set it back by its slope.
    Object.assign(caster, { polygonOffset: map === farMap, polygonOffsetFactor: 3.5, polygonOffsetUnits: 4 });
    renderer.setClearColor(0xffffff, 1); // nothing there: as far as can be
    renderer.setRenderTarget(map); renderer.render(casters, sunEye); renderer.setRenderTarget(null);
  }
  function castFar() { const tall = 430 * Math.max(sunEye.position.y, 0) / 600; castShadows(farMap, uniforms.uFarSun, -430, 430, 100 + (tall > 60 ? tall : 0), -45 - (tall > 60 ? tall : 0)); }
