const UNFURL = /* glsl */`
  attribute vec4 aLeaf;
  attribute vec4 aOrder;
  uniform vec4 uEye; // where we look from, and how far off plants keep their leaves: zoom and frame rate together
  uniform float uLush; // how far off plants are seen, as a share of the usual
  vec3 unfurl(mat4 place, out float away) {
    away = distance(place[3].xyz, uEye.xyz);
    float f = clamp(pow(${FULL_TO}.0 / max(away / (uEye.w * length(place[1].xyz)), 1.0), ${glsl(FALL)}), ${glsl(LEAST)}, 1.0) * float(SHARE);
    float rank = aOrder.w, open = 1.0;
    if (rank > 0.0) open = clamp((f - rank) / (0.3 * rank + 0.012), 0.0, 1.0) * min(pow(f, -0.6), 3.2);
    if (rank > 0.0 && aLeaf.y == 0.0) open = min(open, 1.15); // seed heads keep their size
    if (rank < 0.0) {
      float few = clamp(f / ${STAY}, ${FEWEST}, 1.0);
      open = (1.0 - smoothstep(${STAY}, ${OPEN}, f)) * clamp((few + rank * 0.80) / 0.16, 0.0, 1.0) * pow(few, -0.45);
    }
    vec3 p = mix(aOrder.xyz, position, open);
    return mix((place * vec4(p, 1.0)).xyz, place[3].xyz, smoothstep(float(REACH) * uLush * 0.82, float(REACH) * uLush, away)); // the farthest sink into the meadow
  }`;
const plantVertex = /* glsl */`
  ${UNFURL}
  attribute vec3 aTint;
  attribute vec4 aSkin;
  attribute vec4 aShade; // sun let through on average, how that leans, sky let through: see shadePlant
  uniform float uTime;
  varying vec3 vWorld, vN, vTint;
  varying vec4 vLeaf, vShade;
  ${LIGHT}
  void main() {
    vec3 root = instanceMatrix[3].xyz;
    float away;
    vec4 w = vec4(unfurl(instanceMatrix, away), 1.0);
    // Gusts cross the island; each stem answers a little late.
    float gust = sin(uTime * ${cycles(17)} + dot(root.xz, vec2(0.11, 0.07))) * 0.5 + 0.5, flutter = sin(uTime * ${cycles(59)} + root.x * 1.7 + root.z * 2.3 + position.y * 0.8);
    w.xyz += vec3(0.72, -0.12, -0.35) * aLeaf.z * length(instanceMatrix[1].xyz) * (0.35 + gust * 0.9 + flutter * 0.22);
    #ifndef MIRROR
      vec3 off = w.xyz - cameraPosition; float near = length(off);
      w.xyz += off / max(near, 0.05) * max(3.0 - near, 0.0) * step(0.02, aLeaf.x); // leaves part for the drone
    #endif
    vWorld = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vLeaf = aLeaf;
    vec3 from = normalize(transpose(mat3(instanceMatrix)) * vec3(SUN.x, 0.0, SUN.z)); // the sun, as this plant is turned
    vShade = vec4(aShade.x + aShade.y * from.x + aShade.z * from.z, aShade.w, aSkin.x / 120.0, aSkin.y);
    vTint = aTint * (0.82 + 0.36 * fract(root.x * 0.37 + root.z * 0.73));
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const plantFragment = /* glsl */`
  precision highp float;
  precision mediump sampler2DArray;
  uniform sampler2D uDetail;
  uniform sampler2DArray uSkins;
  varying vec3 vWorld, vN, vTint;
  varying vec4 vLeaf, vShade;
  ${LIGHT}
  ${SOLID}
  ${SHADOWS}
  void main() {
    #ifdef MIRROR
      if (vWorld.y < -0.05) discard;
    #endif
    vec3 N = normalize(vN), look = normalize(vWorld - cameraPosition);
    // Long strokes down each leaf, a pale rib, broad dabs of colour across the plant.
    float stroke = texture2D(uDetail, vec2(vLeaf.y * 0.10 + vLeaf.w * 5.0, vLeaf.x * 0.35 + vLeaf.w)).g, dab = texture2D(uDetail, vWorld.xz / 9.0 + vWorld.y / 7.0).b;
    vec3 c = vTint * (0.55 + 0.90 * stroke) * (0.80 + 0.40 * dab);
    #ifndef MIRROR
      // The skin: bark, stalk, blade, leaf or seed head. Its bumps lean the surface across the piece and along it; far off it evens out by itself.
      vec2 lie = vec2(vShade.z, vLeaf.x + vLeaf.w * 3.0); // each piece starts elsewhere on it, so no two match
      vec3 skin = texture(uSkins, vec3(lie, floor(vShade.w + 0.5))).rgb - 0.5;
      vec3 px = dFdx(vWorld), py = dFdy(vWorld), ax = cross(py, N), ay = cross(N, px); vec2 lx = dFdx(lie), ly = dFdy(lie);
      vec3 across = ax * lx.x + ay * ly.x, along = ax * lx.y + ay * ly.y;
      N = normalize(N + (across * inversesqrt(dot(across, across) + 1e-12) * skin.g - along * inversesqrt(dot(along, along) + 1e-12) * skin.b) * 2.6);
      c *= 1.0 + skin.r * 1.15;
    #endif
    c *= 1.0 + 0.22 * (1.0 - smoothstep(0.0, 0.35, abs(vLeaf.y))) * step(0.001, abs(vLeaf.y));
    float sun = sunAt(vWorld, SUN * 0.7 + vec3(0.0, 0.1, 0.0)), face = dot(N, SUN), wrap = max(face * 0.75 + 0.25, 0.0);
    // Shade from the plant's own leaves. Where only some sun comes through it falls in flecks, not as an even dimness.
    float fleck = texture2D(uDetail, vec2(dot(vWorld.xz, vec2(-SUN.z, SUN.x)), vWorld.y) / 5.5).b * 0.6 + stroke * 0.4;
    sun *= mix(vShade.x, smoothstep(-0.22, 0.22, vShade.x - 0.20 - 0.62 * fleck), 0.65) * 1.24;
    vec3 lit = c * (SUNLIGHT * wrap * sun * 0.85 + skylight(N) * mix(0.46, 1.10, vShade.y));
    lit += c * SUNLIGHT * vec3(0.9, 1.0, 0.55) * sun * (pow(max(dot(look, SUN), 0.0), 3.0) * 1.1 + max(-face, 0.0) * 0.30); // the low sun shines through
    vec3 col = develop(lit) + sheen(look, N, sun * 0.8) * 0.22;
    col = mix(col, vec3(0.10, 0.27, 0.29), smoothstep(0.0, -6.0, vWorld.y) * 0.42); // sunk in the shallows
    gl_FragColor = vec4(haze(col, vWorld - cameraPosition), SOLID);
  }
`;

