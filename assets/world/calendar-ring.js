  /* The calendar of the ring: six signs for the six things that come round every twelve days, in order round the stones.
     Each wakes at sunrise on its own day (or once the one before is over), brightens until its hour comes, burns while it lasts and dies away. In days: wakes, begins, ends. */
  const calendar = (() => {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), inward = new THREE.Vector3(); let of = null;
    const clamp01 = x => Math.min(Math.max(x, 0), 1);
    function carve() { // find, on each column, the widest flat face at reading height that looks into the ring
      of = builds.stones; const ring = of.filter(s => s.id === 'spot-demo').slice(0, 6), mid = k => ring.reduce((sum, s) => sum + s.m[k], 0) / Math.max(ring.length, 1), x = mid('x'), z = mid('z'); let far = 0;
      for (let k = 0; k < 6; k++) {
        const s = ring[k]; uniforms.uFaces.value[k].w = 0; if (!s) continue;
        const p = s.geo.attributes.position, faces = [], foot = Math.max(island.landAt(s.m.x, s.m.z), 0); inward.set(x - s.m.x, 0, z - s.m.z); far = Math.max(far, inward.length() + 12); inward.normalize();
        for (let i = 0; i < p.count; i += 3) {
          a.fromBufferAttribute(p, i).applyMatrix4(s.place); b.fromBufferAttribute(p, i + 1).applyMatrix4(s.place); c.fromBufferAttribute(p, i + 2).applyMatrix4(s.place);
          n.copy(b).sub(a).cross(inward.clone().copy(c).sub(a)); const area = n.length() / 2; if (area < 0.02) continue; n.divideScalar(area * 2);
          const turned = n.x * (x - s.m.x) + n.z * (z - s.m.z); if (turned < 0) n.negate();
          const facing = Math.abs(turned) / Math.hypot(x - s.m.x, z - s.m.z), high = (a.y + b.y + c.y) / 3 - foot; if (facing < 0.80 || high < 4.5 || high > 13 || ((a.x + b.x + c.x) / 3 - s.m.x) * inward.x + ((a.z + b.z + c.z) / 3 - s.m.z) * inward.z < s.m.size * 0.2) continue; // the side toward us, not the far one
          faces.push({ n: n.clone(), area, facing, lo: Math.min(a.y, b.y, c.y), hi: Math.max(a.y, b.y, c.y), sum: a.clone().add(b).add(c).multiplyScalar(area / 3), keys: [a, b, c].map(q => q.toArray().map(v => Math.round(v * 20)).join()) });
        }
        for (let again = true; again;) { again = false; // facets that share an edge and lie the same way are one face
          for (let i = 0; i < faces.length; i++) for (let j = faces.length - 1; j > i; j--) { const f = faces[i], g = faces[j]; if (f.n.dot(g.n) < 0.95 || f.keys.filter(q => g.keys.includes(q)).length < 2) continue;
            f.n.multiplyScalar(f.area).addScaledVector(g.n, g.area).normalize(); f.area += g.area; f.sum.add(g.sum); f.lo = Math.min(f.lo, g.lo); f.hi = Math.max(f.hi, g.hi); f.keys.push(...g.keys); faces.splice(j, 1); again = true; } }
        faces.sort((f, g) => g.area * g.facing ** 6 - f.area * f.facing ** 6); const f = faces[0]; if (!f) continue;
        f.sum.divideScalar(f.area); const tall = f.hi - f.lo; let size = Math.min(tall * 0.43, f.area / tall * 0.43, 2.1);
        if (size < 1.4) { size = 1.65; n.set(f.n.z, 0, -f.n.x).normalize(); f.sum.addScaledVector(n, (s.m.x - f.sum.x) * n.x + (s.m.z - f.sum.z) * n.z); } // a sliver of a wider, crooked face: take the middle of the column
        uniforms.uSigns.value[k].set(f.sum.x, f.sum.y, f.sum.z, uniforms.uSigns.value[k].w); uniforms.uFaces.value[k].set(f.n.x, f.n.y, f.n.z, size); (calendar.faces ??= [])[k] = [size, tall, f.area / tall, f.sum.y - foot, f.facing, faces.length];
      }
      uniforms.uRing.value.set(x, z, ring.length ? far : 0);
    }
    return { light() {
      if (of !== builds.stones) carve();
      const day = heaven.today; if (builds.rise(day, camera.position)) nearAt = '';
      COMING.forEach(([wakes, begins, ends], k) => { const come = clamp01((day - wakes) / (begins - wakes)); uniforms.uSigns.value[k].w = day < wakes ? 0 : clamp01((day - wakes) / 0.03) * (0.16 + 0.84 * come ** 1.7) * (1 - clamp01((day - ends) / AWAY)); });
    } };
  })();
  /* Before anything is coloured, the rock and the land lay down only their distance, so hidden stone is never painted. Phones, tablets and Macs find the
     nearest surface by themselves, so there this would only be extra work. It is set back a hair, so the painted surface always wins against its own shape. */
  if (!/iP(hone|ad|od)|Android|Mac/.test(navigator.userAgent)) {
    const depth = Object.assign(new THREE.ShaderMaterial({ vertexShader: casterVertex, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), { isDepth: true });
    for (const o of [...scene.children]) {
      const stone = o.isInstancedMesh && o.material.isStone; if (!stone && !(o.isMesh && o.material.fragmentShader === groundFragment && !o.material.defines.HEAPED)) continue;
      const twin = add(scene, stone ? new THREE.InstancedMesh(o.geometry, depth, 0) : new THREE.Mesh(o.geometry, depth), -1);
      for (const key of ['visible', 'frustumCulled', ...(stone ? ['count', 'instanceMatrix', 'boundingSphere'] : [])]) Object.defineProperty(twin, key, { get: () => o[key], set() {} });
    }
  }
  function drawLayers() {
    calendar.light();
    uniforms.uEye.value.set(...camera.position, (headset.eyes ? 1 : camera.zoom) * lush.now); uniforms.uLush.value = lush.reach;
    tracer.mark(0); followShadows();
    if (headset.eyes) { headset.settle(); cullReflection(headset.both); cullStones(headset.both); cullPlants(headset.both); cullEelgrass(headset.both); headset.draw(); return; }
    tracer.mark(1); drawReflection();
    tracer.mark(2); cullStones(camera);
    tracer.mark(3); cullPlants(camera); cullEelgrass(camera);
    tracer.mark(8); renderer.render(scene, camera); // from here each object says which layer it belongs to
    tracer.mark(8);
  }

