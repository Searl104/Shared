  /* Plants. One model each, whose leaves open and close with distance: see plants.js. */
  const leafy = PLANTS.map(p => makePlant(THREE, p));
  const beds = new Map();
  function sow() {
    const S = 512, read = new Uint8Array(S * S * 4), small = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false });
    paintIsland(small, 1); renderer.readRenderTargetPixels(small, 0, 0, S, S, read); small.dispose();
    const turf = (x, z) => read[(Math.min(Math.max(Math.floor((z / HALF + 1) / 2 * S), 0), S - 1) * S + Math.min(Math.max(Math.floor((x / HALF + 1) / 2 * S), 0), S - 1)) * 4 + 3] / 255;
    island.turf = turf; // the rain asks it too, to know what it falls on
    for (const p of sowIsland(island, turf)) {
      const key = Math.floor(p.x / 40) + ',' + Math.floor(p.z / 40);
      if (!beds.has(key)) beds.set(key, { plants: [], box: new THREE.Box3() });
      pose.position.set(p.x, p.y, p.z); pose.rotation.set(0, p.turn, 0); pose.scale.setScalar(p.size); pose.updateMatrix();
      p.at = Float32Array.from(pose.matrix.elements);
      beds.get(key).plants.push(p);
      beds.get(key).box.union(leafy[p.kind].boundingBox.clone().applyMatrix4(pose.matrix));
    }
  }
  /* Plants cast no live shadows: small ones, coming and going with the eye, only flicker. Each has a soft shade
     painted on the ground instead, once, leaning away from the sun. */
  function shadePlants() {
    const list = [...beds.values()].flatMap(b => b.plants).filter(p => p.kind !== 5 && p.y > 0.2), spots = new Float32Array(list.length * 4);
    list.forEach((p, k) => spots.set([p.x, p.z, p.size * [2.6, 2.7, 1.3, 1.3, 1.6][p.kind], [0.42, 0.40, 0.30, 0.36, 0.36][p.kind]], k * 4));
    const quad = new THREE.InstancedBufferGeometry(), s = new THREE.Scene(), flat = new THREE.Camera();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    quad.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4));
    quad.instanceCount = list.length;
    const look = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // darken the colour, leave the ground's kind alone
      vertexShader: `attribute vec4 aSpot; varying vec2 vAt; varying float vDark; ${LIGHT0}
        void main() { vAt = position.xy; vDark = aSpot.w; vec2 away = -normalize(SUN.xz), side = vec2(-away.y, away.x);
          gl_Position = vec4((aSpot.xy + (away * (position.x * 1.7 + 0.75) + side * position.y) * aSpot.z) / ${HALF}.0, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; varying vec2 vAt; varying float vDark;
        void main() { float d = smoothstep(1.0, 0.0, length(vAt)); gl_FragColor = vec4(mix(vec3(1.0), vec3(0.72, 0.80, 0.92), d) - vec3(vDark * d * 0.75), 1.0); }` });
    add(s, new THREE.Mesh(quad, look));
    renderer.autoClear = false;
    for (const target of [paint, shade]) { renderer.setRenderTarget(target); renderer.render(s, flat); }
    renderer.setRenderTarget(null); renderer.autoClear = true;
    quad.dispose(); look.dispose();
  }

  // `share`: how much of its leaves a plant shows here, next to the main view. `kinds`: which plants.
  /* Plant distance: it starts at its least, which is always kept, and reaches outward, step by step, until frames come late or the slider's limit is met; then it steps
     back to the last distance that held. Until it has settled the sharpness waits, so only one of the two is ever being tried. After that it tries
     again now and then, sooner in a new place. Leaves furl and unfurl as it moves, so the change is never a jump. */
  const lush = { least: 0.5, most: 1.5, now: 0.5, goal: 0.5, reach: 0.5, settled: false, clock: 0, moved: 0, calm: 0, eased: -9, before: 0.5, gaps: [], ratio: 0, wall: 9, retry: 0, wait: 10,
    frame(gap, dt) {
      if (gap > 250) { this.gaps = []; this.calm = 0; return; }
      this.clock += gap / 1000;
      if (tuner.ratio !== this.ratio) { this.ratio = tuner.ratio; this.moved = this.clock; this.gaps = []; this.calm = 0; }
      this.gaps.push(tuner.late(gap)); if (this.gaps.length > 30) this.gaps.shift();
      const late = this.gaps.filter(Boolean).length, still = this.clock - this.moved, { least } = this;
      this.calm = late > 1 ? 0 : this.calm + gap / 1000;
      if (this.clock < 2.5) { this.gaps = []; this.calm = 0; } // loading makes frames late too
      else if (tuner.slow) { this.goal = least; this.settled = true; this.gaps = []; this.calm = 0; } // evenly slow, as in Low Power Mode: keep to the least, so that 60 has its chance to return
      else if (late >= 3 && (!this.settled || still > 1 || this.ratio < Math.max(devicePixelRatio, 1) * 0.7 && still > 0.25)) {
        const reaching = this.clock - this.eased < 2.5; // our last step did it
        if (this.goal > least) {
          if (reaching) { this.wall = this.goal; this.retry = this.clock + this.wait; this.wait = Math.min(this.wait * 2, 80); } else { this.wall = this.goal; this.retry = this.clock + 5; this.wait = 10; }
          this.goal = Math.max(reaching ? this.before * 0.94 : this.goal * 0.82, least);
        }
        this.settled = true; this.gaps = []; this.calm = 0; this.eased = -9;
      } else if (this.goal >= this.most) this.settled = true;
      else if (this.calm > 0.7 && (!this.settled || still > 2)) {
        const next = Math.min(this.goal * 1.12, this.most);
        if (next < this.wall * 0.999 || this.clock > this.retry) { this.before = this.goal; this.goal = next; this.eased = this.clock; this.calm = 0; }
      }
      this.now += (this.goal - this.now) * (1 - Math.exp(-dt * 3));
      this.reach = Math.max(this.now, 0.45);
    },
    elsewhere() { this.retry = Math.min(this.retry, this.clock + 3); this.wait = 10; },
    set(least, most, at_once) { // from the sliders: reach on from here, or come in to the new limits
      this.least = least; this.most = most; this.goal = Math.min(Math.max(this.goal, least), most); this.settled = false; this.wall = 9; this.wait = 10; this.gaps = []; this.calm = 0; this.eased = -9;
      if (at_once) { this.now = at_once; this.reach = Math.max(at_once, 0.45); } // paused: show what that limit looks like
    } };
  try { const kept = +localStorage.getItem('plants'); if (kept >= 0.3 && kept <= 3) lush.most = kept; } catch { /* the usual, then */ }
  try { const kept = +localStorage.getItem('plantsleast'); if (kept >= 0.1 && kept <= 1.5) lush.least = kept; } catch { /* the usual, then */ }
  lush.least = Math.min(lush.least, lush.most); lush.now = lush.goal = lush.before = lush.least; lush.reach = Math.max(lush.now, 0.45);
  function growPlants(to, vertex, fragment, share, seenTo, kinds, defines) {
    const look = material(vertex, fragment, { defines: { SHARE: share.toFixed(3), REACH: seenTo.toFixed(1), ...defines } });
    const most = PLANTS.map(() => 0); for (const { plants } of beds.values()) for (const p of plants) most[p.kind]++;
    const meshes = leafy.map((shape, kind) => !kinds.includes(kind) ? [] : shape.userData.cuts.map(cut => {
      const part = new THREE.BufferGeometry(); // the same leaves, drawn only as far down the list as any are open
      for (const name in shape.attributes) part.setAttribute(name, shape.attributes[name]);
      part.setIndex(shape.index); part.setDrawRange(...cut);
      const mesh = add(to, new THREE.InstancedMesh(part, look, most[kind] || 1));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.visible = false;
      return mesh;
    }));
    let shown = '';
    return view => {
      const { x, y, z } = camera.position, zoom = camera.zoom * (Math.ceil(lush.now * 20) / 20), reach = Math.ceil(seenTo * lush.reach / 20) * 20;
      frustum.setFromProjectionMatrix(onScreen.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse));
      const seen = []; let now = Math.round(x / 4) + ',' + Math.round(y / 4) + ',' + Math.round(z / 4) + ',' + Math.ceil(zoom * 8) + ',' + Math.ceil(reach / 20) + ',' + builds.version;
      for (const [key, bed] of beds) if (bed.box.distanceToPoint(camera.position) < reach && frustum.intersectsBox(bed.box)) { seen.push(bed); now += key + ';'; }
      if (now === shown) return;
      shown = now;
      const counts = meshes.map(list => list.map(() => 0)), near = Math.ceil(zoom * 8) / 8;
      for (const { plants } of seen) for (const p of plants) {
        if (p.gone || !meshes[p.kind].length) continue;
        const away = Math.max(Math.hypot(p.x - x, p.y - y, p.z - z) - 7.5, 1); // allow for how far we may go before this runs again
        if (away > reach) continue;
        const f = outAt(away / (near * p.size)) * share;
        let k = CUTS.length - 1; while (k && f > CUTS[k]) k--;
        meshes[p.kind][k].instanceMatrix.array.set(p.at, counts[p.kind][k]++ * 16);
      }
      meshes.forEach((list, kind) => list.forEach((mesh, k) => {
        const n = mesh.count = counts[kind][k];
        mesh.visible = n > 0;
        if (!n) return;
        mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true;
      }));
    };
  }

