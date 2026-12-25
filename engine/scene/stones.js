  /* Stones, stamped from nine shapes and the seventeen parts of the column kit. Each frame only the sections in view are handed over. */
  const PLOT = 55, pose = new THREE.Object3D(), frustum = new THREE.Frustum(), onScreen = new THREE.Matrix4();
  const shapes = unpackRocks(THREE).concat(unpackRocks(THREE, PARTS, PART_DATA, 9)), plots = new Map();
  for (const m of island.monoliths) {
    const key = Math.floor(m.x / PLOT) + ',' + Math.floor(m.z / PLOT);
    if (!plots.has(key)) plots.set(key, { stones: [], box: new THREE.Box3(), ball: new THREE.Sphere(), spans: [] });
    plots.get(key).stones.push(m);
  }
  const girth = shapes.map(shape => { const p = shape.attributes.position; let far = 0; for (let k = 0; k < p.count; k++) far = Math.max(far, Math.hypot(p.getX(k), p.getZ(k))); return far; });
  const placed = shapes.map(() => []);
  for (const plot of plots.values()) {
    shapes.forEach((shape, kind) => {
      shape.computeBoundingBox();
      const from = placed[kind].length;
      for (const m of plot.stones) if (m.kind === kind) {
        pose.position.set(m.x, m.y, m.z);
        pose.rotation.set(0, m.turn, m.pitch, 'YXZ');
        pose.scale.set(m.size * (m.girth ?? 1), m.size * (m.tall ?? 1), m.size * (m.girth ?? 1));
        pose.updateMatrix();
        const placing = pose.matrix.clone();
        placed[kind].push(placing);
        const box = shape.boundingBox.clone().applyMatrix4(pose.matrix);
        if (kind < 5) box.max.y = m.y + m.size * Math.max(...shape.userData.columns.map(c => c.top + grown(c.at, m)));
        m.top = box.max.y;
        plot.box.union(box);
      }
      plot.spans.push([from, placed[kind].length]);
    });
    plot.box.getBoundingSphere(plot.ball);
  }
  const allStones = placed.map(list => {
    const all = new Float32Array(list.length * 16);
    list.forEach((m, i) => m.toArray(all, i * 16));
    return all;
  });
  function standStones(to, look) {
    const meshes = shapes.map((shape, kind) => {
      if (!placed[kind].length) return null;
      const mesh = add(to, new THREE.InstancedMesh(shape, look, placed[kind].length));
      mesh.instanceMatrix.array.set(allStones[kind]);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return mesh;
    });
    let shown = '';
    // Hand over the sections in view, and only when that set changes.
    return (view, wanted) => {
      frustum.setFromProjectionMatrix(onScreen.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
      const seen = [...plots.values()].filter(p => frustum.intersectsSphere(p.ball) && frustum.intersectsBox(p.box) && (!wanted || wanted(p)));
      const now = seen.map(p => p.spans[16].join() + p.spans[7].join() + p.spans[8].join() + p.box.min.x).join();
      if (now === shown) return;
      shown = now;
      meshes.forEach((mesh, kind) => {
        if (!mesh) return;
        let n = 0;
        for (const { spans: { [kind]: [from, to] } } of seen) { mesh.instanceMatrix.array.set(allStones[kind].subarray(from * 16, to * 16), n * 16); n += to - from; }
        mesh.count = n;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
      });
    };
  }
  const stoneLook = (...defines) => Object.assign(material(stoneVertex, stoneFragment, { defines: Object.fromEntries(defines.map(d => [d, 1])) }), { isStone: true });
  const plainStone = stoneLook('PLAIN'), cappedStone = stoneLook('CAPPED'), signedStone = stoneLook('SIGNED'), bakedStone = stoneLook('BAKED'), turningStone = stoneLook('PLAIN', 'TURNS'), stoneMaterial = stoneLook();
  const cullStones = standStones(scene, plainStone), cullReflected = standStones(reflected, material(stoneVertex, stoneFragment, { defines: { MIRROR: 1, PLAIN: 1 } }));
  // A stone's reflection lies on the water between it and us. If that spot is dry land, nobody can see it.
  const reflects = plot => plot.stones.some(({ x, z, top }) => {
    if (top <= 0) return false;
    const { x: cx, y: cy, z: cz } = camera.position;
    for (let k = 0; k <= 4; k++) { // from its foot to its top
      const back = top * k / 4 / (cy + top * k / 4);
      if (island.offshore(x + (cx - x) * back, z + (cz - z) * back) > -90) return true;
    }
    return false;
  });

