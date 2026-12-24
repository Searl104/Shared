  // The sky sits at the far plane and is drawn last, so nothing hidden is ever shaded.
  add(scene, new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), material(
    'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    domeFragment, { depthWrite: false })), 2);
  add(scene, new THREE.Mesh(new THREE.CircleGeometry(REACH, 64).rotateX(-Math.PI / 2).translate(0, 0.1, 0), material(waterVertex, waterFragment, { transparent: true, depthWrite: false })), 3);

  // Rain: a box of fine streaks that travels with the eye, though each drop falls straight through the world.
  { const { W, H, far } = trailMap(), map = new THREE.DataTexture(far, W, H, THREE.RGFormat); map.magFilter = map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true; uniforms.uTrail = { value: map }; uniforms.uPebble = { value: buildPebbles(THREE) }; }
  uniforms.uDry = { value: builds.dry }; uniforms.uBare = { value: builds.bare }; uniforms.uBares = builds.bares;
  const DROPS = 7200, BOX = [130, 90, 130], drops = new Float32Array(DROPS * 6 * 3), ends = new Float32Array(DROPS * 6 * 2);
  for (let n = 0; n < DROPS; n++) {
    const at = [0, 1, 2].map(() => Math.random());
    [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]].forEach((end, k) => { drops.set(at, (n * 6 + k) * 3); ends.set(end, (n * 6 + k) * 2); });
  }
  const rain = new THREE.BufferGeometry();
  rain.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  rain.setAttribute('aEnd', new THREE.BufferAttribute(ends, 2));
  add(scene, new THREE.Mesh(rain, material(`
    attribute vec2 aEnd;
    uniform vec2 uSize;
    uniform float uTime;
    uniform vec4 uDry[32];
    varying float vShow, vSide, vGold;
    varying vec3 vWorld;
    ${LIGHT}
    void main() {
      vec3 box = vec3(${BOX});
      float pace = 85.0 + floor(position.x * 5.0) * 6.0; // whole trips per loop, so it never jumps
      vec3 p = position * box - vec3(0.10, 1.0, 0.04) * box * vec3(0.0, 1.0, 0.0) * fract(uTime / ${LOOP}.0 * pace);
      p = mod(p - cameraPosition, box) - box * 0.5;
      float deep = length(p);
      vec3 low = p + cameraPosition, high = low + vec3(0.0, 1.0, 0.0) * (1.5 + 1.6 * position.z); // the streak lies along the fall
      vec4 a = projectionMatrix * viewMatrix * vec4(low, 1.0), b = projectionMatrix * viewMatrix * vec4(high, 1.0);
      vec2 run = normalize((b.xy / b.w - a.xy / a.w) * uSize + 1e-4);
      vec4 at = mix(a, b, aEnd.x);
      float wide = max(0.026 * projectionMatrix[1][1] * uSize.y * 0.5 / max(at.w, 1.0), 0.62); // never thinner than a pixel can show
      at.xy += vec2(-run.y, run.x) * aEnd.y * wide / uSize * 2.0 * at.w;
      vShow = smoothstep(10.0, 24.0, deep) * (1.0 - smoothstep(38.0, 64.0, deep)) * (1.0 - 0.6 * aEnd.x);
      if (a.w < 1.0 || b.w < 1.0) at = vec4(2.0, 2.0, 2.0, 1.0);
      for (int k = 0; k < 32; k += 2) {
        if (low.y > uDry[k + 1].z) continue;
        vec2 off = low.xz - uDry[k].xy, turn = uDry[k + 1].xy;
        off = vec2(off.x * turn.x - off.y * turn.y, off.x * turn.y + off.y * turn.x);
        if (all(lessThan(abs(off), uDry[k].zw))) at = vec4(2.0, 2.0, 2.0, 1.0);
      }
      vSide = aEnd.y;
      // The roof drops' light: steady from every side, most with the sun behind us, and a wink as each drop turns.
      vGold = 0.55 + pow(sunward(-p), 2.0) * 0.55 + pow(max(sin(low.y * 1.3 + position.x * 40.0), 0.0), 16.0) * 0.30;
      vWorld = mix(low, high, aEnd.x);
      gl_Position = at;
    }`, `
    precision highp float;
    varying float vShow, vSide, vGold;
    varying vec3 vWorld;
    ${LIGHT}
    ${LAND}
    ${SHADOWS}
    void main() {
      float lit = textureLod(uFarDepth, (uFarSun * vec4(vWorld, 1.0)).xyz, 0.0) * vGold; // one look at the shadows is enough for a streak
      gl_FragColor = vec4(mix(vec3(0.80, 0.86, 0.93), mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.92, 0.74), uHour.y), min(lit * 1.4, 1.0)) * mix(0.42, 1.0, uHour.x), vShow * (1.0 - vSide * vSide) * (0.16 + 0.50 * lit)); // in shade, only a pale trace
    }`,
    { transparent: true, depthWrite: false })), 4);

