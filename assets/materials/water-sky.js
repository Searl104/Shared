const waterVertex = 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const waterFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uWaves, uMirror;
  uniform vec2 uSize, uPane; // how big the picture is, and where it starts: a headset's two eyes share one sheet
  uniform float uTime, uTiles;
  varying vec3 vWorld;
  ${LIGHT}
  ${SKY}
  ${LAND}
  ${RINGS}
  void main() {
    vec2 g = vWorld.xz;
    vec3 look = vWorld - cameraPosition;
    float dist = length(look);
    look /= dist;
    float t = uTime / ${LOOP}.0;
    float off = max(abs(g.x), abs(g.y)) < ${SPAN / 2 - 4}.0 ? land(g).g : 150.0;
    off = mix(off, 150.0, smoothstep(${SPAN / 2 - 90}.0, ${SPAN / 2 - 6}.0, max(abs(g.x), abs(g.y))));

    float deep = off < 149.0 ? -land(g).r : 12.0, shoal = 1.0 - smoothstep(4.6, 9.0, deep);

    // Three sheets of the painted waves slide over one another. Their mipmaps calm the distance.
    vec4 a = texture2D(uWaves, g / 173.0 + vec2(1.0, -4.0) * t);
    vec4 b = texture2D(uWaves, mat2(0.8, 0.6, -0.6, 0.8) * g / 61.0 + vec2(-3.0, -7.0) * t);
    vec4 c = texture2D(uWaves, mat2(0.6, -0.8, 0.8, 0.6) * g / 23.0 + vec2(5.0, -9.0) * t);
    float calm = smoothstep(-2.0, 60.0, off) * 0.75 + 0.25;
    vec2 slope = ((a.xy - 0.5) * 0.17 + (b.xy - 0.5) * 0.13 + (c.xy - 0.5) * 0.075) * calm / (1.0 + dist / 900.0);
    slope += (ring(g / 3.4, 131.0, t) + ring(g / 2.3 + 7.7, 157.0, t)) * (1.0 - smoothstep(60.0, 210.0, dist));
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 R = reflect(look, N);
    R.y = abs(R.y) + 0.01;
    R = normalize(R);
    float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(-dot(N, look), 0.0, 1.0), 4.6);

    // Body colour, from the pale shelf out to the deep.
    float lift = (a.z * 0.6 + b.z * 0.4) * calm;
    vec3 body = mix(vec3(0.21, 0.40, 0.42), vec3(0.085, 0.265, 0.325), smoothstep(0.0, 20.0, off + (a.z - 0.4) * 16.0));
    body = mix(body, vec3(0.055, 0.160, 0.235), smoothstep(14.0, 62.0, off + (a.z - 0.4) * 40.0) * (1.0 - shoal * 0.80));
    body = mix(body, vec3(0.040, 0.105, 0.170), smoothstep(50.0, 150.0, off) * (1.0 - shoal));
    body = mix(body, vec3(0.120, 0.350, 0.365), shoal * smoothstep(4.0, 16.0, off) * 0.65); // light comes back off the shelf
    body += vec3(0.020, 0.060, 0.065) * smoothstep(0.35, 0.75, lift);

    body *= uAmb * mix(1.0, 1.12, uHour.z * uHour.x) + uKeyLight * 0.05 * (1.0 - uHour.x);

    vec2 at = clamp((gl_FragCoord.xy - uPane) / uSize + slope * vec2(0.22, 0.55) * min(1.0, 130.0 / dist), 0.0, 0.9999);
    vec4 isle = texture2D(uMirror, at);
    float far = texelFetch(uMirror, ivec2(at * vec2(textureSize(uMirror, 0))), 0).a; // unblended, so the distance stays true
    float cover = far > 0.25 ? min(isle.a / far, 1.0) : 0.0;
    isle.rgb /= max(cover, 0.2); // edges were blended with empty black: take it back out
    // Only what stands beyond this water can be reflected in it. Without this, ripples behind the island pick up the hill in front of them.
    isle.a = smoothstep(0.3, 1.0, cover) * smoothstep(-18.0, -8.0, (far * 2.0 - 1.0) * ${FAR}.0 - min(dist, ${FAR}.0));
    vec3 mirror = mix(skyColor(R, 1.5), isle.rgb * vec3(0.72, 0.84, 0.92), isle.a);
    vec3 col = mix(body, mirror, clamp(fresnel * 1.05 + isle.a * 0.26, 0.0, 0.94));

    // Sunlight breaking on the crests.
    float s = max(dot(R, SUN), 0.0), spark = pow(s, 420.0);
    col += uGlint * 1.06 * (smoothstep(0.16, 0.75, spark * (0.45 + c.z)) * 0.85 + pow(s, 90.0) * 0.28 * (0.4 + c.z));

    // The sea runs up the sand and slips back; foam rides its edge and trails behind in lace.
    float breath = sin(uTime * ${cycles(16)} + (a.w + b.z) * 1.3 + g.x * 0.013 - g.y * 0.017);
    float edge = off + 3.4 + breath * 2.8 + (b.z - 0.4) * 5.0;
    float film = smoothstep(0.0, 0.9, edge);
    float lace = max(b.w, c.w * 0.8);
    float foam = 1.0 - smoothstep(0.7, 2.6 + breath * 0.7, edge);
    foam = max(foam, (1.0 - smoothstep(1.0, 11.0 - breath * 4.0, edge)) * lace);
    float roll = fract(edge / 15.0 + t * 16.0 + a.z * 0.5);
    float line = smoothstep(0.80, 0.93, roll) * (1.0 - smoothstep(0.95, 1.0, roll));
    foam = max(foam, line * smoothstep(4.0, 12.0, edge) * (1.0 - smoothstep(16.0, 46.0, edge)) * (0.35 + lace) * 0.8);
    col = mix(col, mix(vec3(0.74, 0.79, 0.84), vec3(1.0, 0.86, 0.68), pow(sunward(look), 4.0) * 0.7) * (uAmb + uKeyLight * 0.10 * (1.0 - uHour.x)), clamp(foam, 0.0, 1.0) * 0.93);
    // Follow the look down to the seabed. Where it would pass over the painted floor's rim, the water closes first.
    vec2 slant = look.xz / max(-look.y, 0.02), bed = g + slant * clamp(deep, 0.0, 14.0);
    for (int k = 0; k < 3; k++) bed = g + slant * clamp(-land(bed).r, 0.0, 14.0);
    float open = 1.0 - smoothstep(${HALF - 70}.0, ${HALF - 18}.0, max(length(bed), length(g)));
    float alpha = max(mix(1.0, mix(0.24, 1.0, smoothstep(2.2, 10.5, deep)), open), max(foam, fresnel)) * film;

    if (uTiles > 0.5) {
      vec2 wide = max(fwidth(g), vec2(0.001)), s = abs(fract(g / 8.0 + 0.5) - 0.5) * 8.0;
      vec2 seam = (1.0 - min(s / wide, 1.0)) * (1.0 - smoothstep(0.06, 0.25, wide / 8.0));
      col = mix(col, vec3(0.75, 0.90, 1.0), max(seam.x, seam.y) * 0.3);
    }
    col = mix(haze(col, vWorld - cameraPosition), skyOver(normalize(vec3(look.x, 0.004, look.z)), 0.0, 0.0), smoothstep(1100.0, 3000.0, dist));
    gl_FragColor = vec4(col, alpha);
  }
`;

const domeFragment = `precision highp float; varying vec3 vDir; ${LIGHT} ${SKY} void main() { gl_FragColor = vec4(skyColor(normalize(vDir), -0.5), 1.0); }`;

