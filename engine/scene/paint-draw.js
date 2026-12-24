  /* Paint everything that only needs painting once. */
  function paintAll() {
    const flat = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2);
    const stamp = (target, fragmentShader, more) => {
      const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms: more ?? {}, depthTest: false, depthWrite: false });
      add(s, new THREE.Mesh(quad, m));
      renderer.setRenderTarget(target); renderer.render(s, flat); m.dispose();
    };
    const billows = sheet(1024, THREE.RepeatWrapping, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, anisotropy: 1 });
    stamp(billows, billowPainting);
    clouds.scissorTest = true; // in strips, so a phone never chokes on one long job
    for (let y = 0; y < CLOUDS; y += CLOUDS / 8) {
      clouds.scissor.set(0, y, CLOUDS, CLOUDS / 8);
      stamp(clouds, cloudPainting, { uBillows: { value: billows.texture } });
      renderer.getContext().flush();
    }
    clouds.scissorTest = false;
    billows.dispose();
    stamp(waves, wavePainting); renderer.getContext().flush();
    stamp(moons, moonPainting);

    castFar();
    nearAt = '';
    paintIsland(paint, 1);
    paintIsland(shade, 0);
    quad.dispose();
  }
  function paintIsland(target, lit) {
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial({
      uniforms: { uLand: uniforms.uLand, uLit: { value: lit } },
      vertexShader: `varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = vec4(position.xz / ${HALF}.0, 0.0, 1.0); }`,
      fragmentShader: islandPainting, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    add(s, new THREE.Mesh(island.ground, m));
    renderer.setRenderTarget(target); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
    m.dispose();
  }
  paintAll();
  sow();
  shadePlants();
  cullPlants = growPlants(scene, plantVertex, plantFragment, 1, PLANTS_SEEN, [0, 1, 2, 3, 4]);
  cullEelgrass = growPlants(scene, plantVertex, plantFragment, 1, 270, [5]); // farther off, the water hides it
  cullPlantReflections = growPlants(reflected, plantVertex, plantFragment, 0.3, 240, [2, 4], { MIRROR: 1 });

  /* Drawing. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = saved?.paused ?? calm.matches, time = saved?.time ?? 8, sway = 0, drift = 0, last = null, frame = 0;
  const tuner = makeTuner(Math.max(devicePixelRatio, 1)), judged = { place: new THREE.Vector3(), facing: 0, tilt: 0 };
  let sharp = tuner.ratio;

  const upsideDown = new THREE.PerspectiveCamera(), flipY = new THREE.Matrix4().makeScale(1, -1, 1);
  upsideDown.matrixAutoUpdate = upsideDown.matrixWorldAutoUpdate = false;
  function turnOver(view) {
    upsideDown.projectionMatrix.copy(view.projectionMatrix);
    upsideDown.matrixWorldInverse.copy(view.matrixWorldInverse).multiply(flipY);
    upsideDown.matrixWorld.copy(upsideDown.matrixWorldInverse).invert();
  }
  function cullReflection(view) { turnOver(view); cullReflected(upsideDown, reflects); cullPlantReflections(upsideDown); }
  function drawReflection(view = camera, cull = true) {
    if (view === camera) camera.updateMatrixWorld();
    if (cull) cullReflection(view); else turnOver(view);
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0, 0);
    renderer.render(reflected, upsideDown);
    renderer.setRenderTarget(null);
  }

