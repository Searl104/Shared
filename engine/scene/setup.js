async function start(saved) {
  let THREE;
  try {
    THREE = await import('three');
  } catch { return fail('The 3D library did not load. Check your connection and reopen.'); }

  const canvas = $('view');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch { return fail('3D graphics are not available in this browser.'); }
  renderer.debug.onShaderError = () => fail('The scene could not be drawn on this device.');
  $('status').textContent = 'Painting the island…';
  await new Promise(done => setTimeout(done, 30)); // let the words appear first

  const camera = new THREE.PerspectiveCamera(55, 1, 0.8, 5000);
  // Set a target and the drone faces it, with its gimbal centred.
  const controls = { target: new THREE.Vector3(), faced: new THREE.Vector3(Infinity), update() {
    if (this.faced.equals(this.target)) return false;
    this.faced.copy(this.target);
    camera.lookAt(this.target);
    facing.setFromQuaternion(camera.quaternion);
    Object.assign(gimbal, { spin: 0, pitch: facing.x, toPitch: null, zoom: 1, toZoom: 1, busy: false });
    point();
    return true;
  } };

  const island = buildIsland(THREE);
  const sheet = (size, wrap, more) => new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: wrap, wrapT: wrap, anisotropy: 4, ...more });
  const paint = sheet(PAINT, THREE.ClampToEdgeWrapping), shade = sheet(PAINT / 2, THREE.ClampToEdgeWrapping, { anisotropy: 2 }), clouds = sheet(CLOUDS, THREE.ClampToEdgeWrapping, { anisotropy: 1 }), waves = sheet(WAVES, THREE.RepeatWrapping), moons = sheet(1024, THREE.ClampToEdgeWrapping, { anisotropy: 1 });
  const mirror = new THREE.WebGLRenderTarget(16, 16, { samples: 0 });
  const sunMap = (w, h, generateMipmaps) => {
    const map = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, generateMipmaps, minFilter: generateMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter });
    map.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedShortType);
    map.depthTexture.compareFunction = THREE.LessEqualCompare;
    map.depthTexture.minFilter = map.depthTexture.magFilter = THREE.LinearFilter;
    return map;
  };
  const farMap = sunMap(SHADOW * 2, SHADOW / 2, false), nearMap = sunMap(SHADOW, SHADOW / 2, true);
  const uniforms = { uShade: { value: shade.texture }, uFarDepth: { value: farMap.depthTexture }, uNearDepth: { value: nearMap.depthTexture }, uNearCast: { value: nearMap.texture },
    uFarSun: { value: new THREE.Matrix4() }, uNearSun: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector4(0, 0, 0, 1) }, uLush: { value: 1 }, uMist: { value: new THREE.Vector2(0.0115, 0) }, uTime: { value: 0 }, uPane: { value: new THREE.Vector2() }, uDrift: { value: 0 }, uNearTall: { value: NEAR_H }, uHour: { value: new THREE.Vector4(1, 1, 0, 1) }, ...Object.fromEntries(['uKey', 'uKeyLight', 'uAmb', 'uGlint', 'uDisc', 'uLesser', 'uGreater', 'uSunNow', 'uPole'].map(name => [name, { value: new THREE.Vector3(1, 1, 1) }])), uTiles: { value: 0 }, uSize: { value: new THREE.Vector2() },
    uLand: { value: island.map }, uBend: { value: island.bend }, uShore: { value: island.shore }, uDetail: { value: buildDetail(THREE) }, uGrain: { value: await loadGrain(THREE) }, uBump: { value: await loadGrain(THREE, BUMP, 4) }, uCaps: { value: await loadCaps(THREE) }, uSkins: { value: await loadSkins(THREE) }, uWrap: { value: await loadWrap(THREE) }, uCover: { value: await loadWrap(THREE, SHELTER.colour) }, uCoverSky: { value: await loadWrap(THREE, SHELTER.sky) }, uPaint: { value: paint.texture },
    uClouds: { value: clouds.texture }, uMoons: { value: moons.texture }, uRing: { value: new THREE.Vector3() }, uSigns: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uFaces: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uPhase: { value: new THREE.Vector4(0.034, 0.088, 1, 1) }, uShadow: { value: new THREE.Vector2() }, uStars: { value: new THREE.Matrix3() }, uWaves: { value: waves.texture }, uMirror: { value: mirror.texture } };
  const material = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
  const add = (to, mesh, order = 0) => { mesh.frustumCulled = false; mesh.renderOrder = order; to.add(mesh); return mesh; };

  const scene = new THREE.Scene(), reflected = new THREE.Scene();
