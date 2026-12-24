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

  // The rainbow: a band round the point straight across from the sun, 42 degrees out from wherever we stand, and a fainter one, turned about, at 51. It hangs in the rain, so near things stand before it.
  { const ROUND = 160, OUT = [32, 38, 44, 50, 56], spin = [], faces = [];
    for (let i = 0; i <= ROUND; i++) for (const off of OUT) spin.push(i / ROUND * Math.PI * 2, off, 0);
    for (let i = 0; i < ROUND; i++) for (let k = 0; k < OUT.length - 1; k++) { const a = i * OUT.length + k, b = a + OUT.length; faces.push(a, b, a + 1, a + 1, b, b + 1); }
    const bow = new THREE.BufferGeometry(); bow.setAttribute('position', new THREE.Float32BufferAttribute(spin, 3)); bow.setIndex(faces);
    add(scene, new THREE.Mesh(bow, material(`
    uniform vec3 uSunNow;
    varying vec3 vWay;
    void main() {
      vec3 u = normalize(cross(uSunNow, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0)), v = cross(u, uSunNow); float off = radians(position.y);
      vWay = -uSunNow * cos(off) + (u * cos(position.x) + v * sin(position.x)) * sin(off);
      gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + vWay * 420.0, 1.0);
    }`, `
    precision highp float;
    varying vec3 vWay;
    ${LIGHT}
    uniform vec2 uShadow;
    vec3 band(float t) { vec3 q = (t - vec3(0.84, 0.54, 0.26)) / vec3(0.24, 0.21, 0.20); vec3 c = exp(-q * q); c.r += 0.34 * exp(-pow((t - 0.04) / 0.14, 2.0)); return c; } // violet at 0, red at 1
    void main() {
      vec3 d = normalize(vWay); float off = degrees(acos(clamp(-dot(d, uSunNow), -1.0, 1.0)));
      vec3 c = band((off - 39.9) / 2.7) + band((54.2 - off) / 3.9) * 0.30 + vec3(0.10) * smoothstep(33.0, 40.0, off) * (1.0 - smoothstep(40.5, 42.0, off)); // and the sky is paler inside it
      float shower = 0.80 + 0.20 * sin(atan(d.z, d.x) * 5.0 + uMist.y) , sun = uHour.x * (1.0 - uShadow.x) * smoothstep(0.0, 0.05, uSunNow.y);
      gl_FragColor = vec4(c * mix(vec3(1.0), vec3(1.0, 0.80, 0.62), uHour.y) * 0.46 * shower * sun * smoothstep(-0.16, 0.03, d.y), 1.0);
    }`,
    { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor })), 4); }
