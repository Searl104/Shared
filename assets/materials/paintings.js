/* ---------- paintings made once, at load ---------- */

const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const cloudPainting = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  ${LIGHT0}
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec2 o = vec2(0, 1);
    return mix(mix(mix(hash3(i), hash3(i + o.yxx), f.x), mix(hash3(i + o.xyx), hash3(i + o.yyx), f.x), f.y),
               mix(mix(hash3(i + o.xxy), hash3(i + o.yxy), f.x), mix(hash3(i + o.xyy), hash3(i + o.yyy), f.x), f.y), f.z);
  }
  vec2 toss(vec2 p, float k) { return vec2(hash3(vec3(p, k)), hash3(vec3(p, k + 17.0))); }
  float billow(vec3 p) { // soft rounded masses, heavier below
    mat2 turn = mat2(0.8, 0.6, -0.6, 0.8); // each finer layer is turned, so no direction shows
    float n = noise3(p) * 0.46;
    p.xy = turn * p.xy * 2.1 + 5.0; n += noise3(p) * 0.29;
    p.xy = turn * p.xy * 2.1 + 5.0; n += noise3(p) * 0.16;
    p.xy = turn * p.xy * 2.1 + 5.0; n += noise3(p) * 0.09;
    return 1.0 - abs(n * 2.0 - 1.0) * 0.75 + (n - 0.5) * 0.9;
  }
  uniform sampler2D uBillows; // how far the cloud hangs down: see billowPainting
  const float HANG = 0.46, LOW = 0.56; // LOW: how near the ceiling is, 1 as it first was
  float hang(vec2 p, float lod) {
    float broad = textureLod(uBillows, p / 7.0, lod).r, fine = textureLod(uBillows, mat2(0.8, 0.6, -0.6, 0.8) * p / 3.1 + 0.37, lod + 1.2).r;
    return broad * 0.74 + fine * 0.26;
  }
  void main() {
    vec2 q = (vUv - 0.5) / 0.495;
    float r2 = min(dot(q, q), 1.0);
    vec3 d = vec3(2.0 * q.x, 1.0 - r2, 2.0 * q.y) / (1.0 + r2);
    vec2 dir = normalize(d.xz + 1e-5);
    float el = d.y / max(length(d.xz), 0.05);
    // Look up along this line until it meets the underside of the cloud. Near billows hide those behind them.
    vec3 ray = vec3(d.x, d.y + 0.055, d.z);
    float t0 = LOW * (1.0 - HANG) / ray.y, t1 = LOW / ray.y, lod = clamp(log2(t1 * 0.55), 0.0, 4.0), t = t0, was = t0;
    for (int i = 1; i <= 34; i++) {
      t = mix(t0, t1, float(i) / 34.0);
      if (ray.y * t > LOW * (1.0 - HANG * hang(ray.xz * t, lod))) break;
      was = t;
    }
    for (int i = 0; i < 5; i++) { float m = (was + t) * 0.5; if (ray.y * m > LOW * (1.0 - HANG * hang(ray.xz * m, lod))) t = m; else was = m; }
    vec2 p = ray.xz * t;
    float h = hang(p, lod), e = 0.035 * exp2(lod * 0.7);
    vec2 tilt = vec2(hang(p + vec2(e, 0.0), lod) - hang(p - vec2(e, 0.0), lod), hang(p + vec2(0.0, e), lod) - hang(p - vec2(0.0, e), lod)) * HANG * LOW / (2.0 * e);
    vec3 n = normalize(vec3(-tilt.x, -1.0, -tilt.y)); // the underside looks down
    // The low sun rakes along beneath: it strikes the near side of each billow, and each shades the next.
    vec2 toSun = normalize(SUN.xz);
    float shade = 0.0;
    for (int i = 1; i <= 6; i++) { float far = float(i) * 0.15; shade = max(shade, hang(p + toSun * far, lod + 0.5) - h - far * 0.10); }
    float struck = smoothstep(0.02, 0.62, dot(n, normalize(vec3(toSun.x, -0.12, toSun.y)))) * (1.0 - smoothstep(0.02, 0.22, shade));
    // Skylight soaks through where the cloud is thin; its heavy bellies are dark, with soft light on their round sides.
    float around = hang(p, lod + 3.5), thin = 1.0 - smoothstep(0.12, 0.82, around * 0.6 + h * 0.4);
    float form = clamp(0.16 + thin * 0.62 + (h - around) * 0.55 + (1.0 + n.y) * 0.55 - max(around - h, 0.0) * 0.9, 0.0, 1.0);
    float weather = noise3(vec3(p * 0.16, 31.0)); // broad heavier and lighter weather
    form = clamp(form * mix(0.70, 1.18, weather) + (noise3(vec3(p * 9.0, 3.0)) - 0.5) * 0.035, 0.0, 1.0);
    // The lower edge follows the billows, with torn scraps drifting beneath it.
    float edge = mix(0.040, 0.066, pow(sunward(d), 5.0)) + (noise3(vec3(dir * 3.2, 7.0)) - 0.5) * 0.030 + (0.5 - h) * 0.030 + (noise3(vec3(dir * 13.0, 2.0)) - 0.5) * 0.016;
    float cover = smoothstep(edge - 0.007, edge + 0.017, el);
    float scraps = noise3(vec3(dir * 11.0, el * 95.0)) * 0.65 + noise3(vec3(dir * 34.0, el * 210.0)) * 0.35;
    cover = max(cover, smoothstep(0.62, 0.76, scraps) * smoothstep(0.022, 0.060, el) * 0.7);
    // Rain hanging in curtains from the cloud to the sea.
    float lean = atan(dir.y, dir.x) + el * 0.22;
    vec2 fall = vec2(cos(lean), sin(lean));
    float curtain = smoothstep(0.44, 0.70, noise3(vec3(fall * 2.6, 51.0))) * (0.62 + 0.38 * noise3(vec3(fall * 60.0, 5.0))) * (1.0 - smoothstep(0.055, 0.125, el));
    gl_FragColor = vec4(form, struck, curtain * 0.85, cover);
  }
`;

// The underside of the overcast as a map of depths, tiling: round masses, with smaller ones clustered on them.
const billowPainting = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  vec2 dot2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float soft(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dot2(mod(i, n)).x, dot2(mod(i + vec2(1, 0), n)).x, f.x), mix(dot2(mod(i + vec2(0, 1), n)).x, dot2(mod(i + 1.0, n)).x, f.x), f.y); }
  float puffs(vec2 u, float n) { // round domes, melting together where they touch
    vec2 p = u * n, i = floor(p); float sum = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y), o = dot2(mod(c, n) + n * 3.0);
      float size = 0.62 + 0.42 * fract(o.x * 7.3 + o.y * 3.1), d = length(c + o - p) / size;
      sum += exp(9.0 * sqrt(max(1.0 - d * d, 0.0)) * size);
    }
    return log(sum / 9.0) / 9.0;
  }
  void main() {
    vec2 u = vUv;
    u += (vec2(soft(u * 6.0, 6.0), soft(u * 6.0 + 0.5, 6.0)) - 0.5) * 0.050 + (vec2(soft(u * 19.0, 19.0), soft(u.yx * 19.0, 19.0)) - 0.5) * 0.014;
    float mass = soft(u * 4.0, 4.0) * 0.6 + soft(u * 9.0, 9.0) * 0.4;
    float a = puffs(u, 7.0), b = puffs(u, 17.0), c = puffs(u, 39.0), f = puffs(u, 83.0);
    float h = a * 0.52 + b * 0.27 * (0.45 + a) + c * 0.13 * (0.4 + a) + f * 0.055;
    gl_FragColor = vec4(clamp(h * (0.62 + 0.75 * mass) * 1.12 - 0.06, 0.0, 1.0), 0.0, 0.0, 1.0);
  }
`;

/* Two faces of stone, the lesser on the left and the greater on the right. xy how the ground leans, z how pale it is.
   Craters of every size, each with a floor, a raised rim and, if large, a peak; old seas of dark lava that drowned the small ones; and pale rays thrown out by the youngest. */
const moonPainting = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  float which;
  vec3 luck(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(luck(i).x, luck(i + vec2(1, 0)).x, f.x), mix(luck(i + vec2(0, 1)).x, luck(i + 1.0).x, f.x), f.y); }
  float cloudy(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * soft(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.3; a *= 0.5; } return s; }
  float seas(vec2 p) { vec2 w = p + 0.55 * (vec2(cloudy(p * 1.7 + 11.0), cloudy(p * 1.7 + 47.0)) - 0.5); return smoothstep(0.47, 0.58, cloudy(w * (which > 0.5 ? 1.05 : 1.5) + (which > 0.5 ? 3.7 : 21.0))); }
  vec2 ground(vec2 p, float sea) { // x height, y pale dust thrown out
    float h = (cloudy(p * 5.0 + 70.0) - 0.5) * 0.05 * (1.0 - 0.7 * sea) + (cloudy(p * 19.0) - 0.5) * 0.012, dust = 0.0, F = which > 0.5 ? 1.7 : 1.3;
    for (int k = 0; k < 6; k++) {
      vec2 g = p * F + 17.0 * float(k) + which * 91.0, i = floor(g);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 o = luck(i + vec2(x, y)), o2 = luck(i + vec2(x, y) + 53.0); if (o.z > (k == 0 ? 0.42 : 0.66)) continue;
        vec2 to = g - i - vec2(x, y) - 0.15 - 0.7 * o.xy; float R = 0.09 + 0.34 * o2.x * o2.x * o2.x, r = length(to) / R * (1.0 + 0.10 * (soft(p * F * 5.0) - 0.5));
        float worn = mix(1.0, 0.35, o2.y) * (k > 1 ? 1.0 - 0.75 * sea : 1.0 - 0.45 * sea);
        float bowl = r < 1.0 ? mix(-1.0, 0.0, smoothstep(0.55, 1.0, r)) : 0.0, rim = exp(-(r - 1.0) * (r - 1.0) * (r < 1.0 ? 60.0 : 9.0)) * 0.45, peak = k < 2 ? exp(-r * r * 40.0) * 0.5 : 0.0;
        h += (bowl + rim + peak) * R / F * 0.30 * worn;
        if (k > 0 && k < 4 && o2.y < 0.13) { float a = atan(to.y, to.x); dust += exp(-r * 0.42) * smoothstep(0.35, 0.85, soft(vec2(a * 5.0 + 40.0, r * 0.35 + o.x * 90.0))) * smoothstep(0.7, 1.2, r) + (1.0 - smoothstep(0.8, 1.4, r)) * 0.8; }
      }
      F *= 1.95;
    }
    return vec2(h, dust);
  }
  void main() {
    which = step(0.5, vUv.x);
    vec2 q = vec2((vUv.x - 0.25 - 0.5 * which) / 0.24, (vUv.y - 0.5) / 0.48); float r = length(q);
    if (r > 1.0) q /= r; r = min(r, 1.0);
    vec2 p = q * (asin(r * 0.985) / max(r, 1e-3)); // round the ball: things crowd together toward its rim
    float sea = seas(p), E = 0.0035; vec2 here = ground(p, sea);
    vec2 lean = vec2(ground(p + vec2(E, 0.0), sea).x, ground(p + vec2(0.0, E), sea).x) - here.x; lean /= E;
    float pale = mix(0.80, 0.20, sea * (which > 0.5 ? 0.92 : 0.75)) + (cloudy(p * 7.0 + 9.0) - 0.5) * 0.34 + (cloudy(p * 26.0) - 0.5) * 0.16 + min(here.y, 1.0) * 0.30 - clamp(-here.x * 5.0, 0.0, 0.14);
    gl_FragColor = vec4(clamp(0.5 - lean / 2.4, 0.0, 1.0), clamp(pale, 0.0, 1.0), 1.0);
  }
`;

const wavePainting = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  ${NOISE}
  vec2 wrapCell(vec2 i, float n) { return mod(i, n); }
  float lace(vec2 uv, float n) { // thin threads between rounded cells, tiling
    vec2 p = uv * n, i = floor(p); float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y); float d = length(c + 0.15 + 0.7 * hash2(wrapCell(c, n)) - p);
      if (d < a) { b = a; a = d; } else b = min(b, d);
    }
    return pow(1.0 - smoothstep(0.0, 0.34, b - a), 1.6);
  }
  void main() {
    vec2 slope = vec2(0.0); float height = 0.0;
    for (int n = 0; n < 34; n++) {
      float f = float(n), turn = (hash(vec2(f, 2.0)) - 0.5) * 2.5, size = 1.5 + 15.0 * pow(hash(vec2(f, 5.0)), 1.6);
      vec2 k = floor(vec2(sin(turn), cos(turn)) * size + 0.5);
      if (dot(k, k) < 0.5) continue;
      float ph = 6.2831853 * (dot(k, vUv) + hash(vec2(f, 7.0))), amp = 0.10 / pow(length(k), 0.92);
      float crest = exp(sin(ph) - 1.0); // peaked tops, broad troughs
      height += amp * crest; slope += k * amp * crest * cos(ph);
    }
    vec2 bent = vUv + slope * 0.035 + 0.022 * vec2(sin(6.2831853 * (vUv.y * 3.0 + 0.2)) + 0.6 * sin(6.2831853 * (vUv.y * 8.0 + vUv.x * 5.0)), sin(6.2831853 * (vUv.x * 4.0 + 0.6)) + 0.6 * sin(6.2831853 * (vUv.x * 7.0 - vUv.y * 6.0)));
    gl_FragColor = vec4(slope * 1.1 + 0.5, clamp(height * 1.6, 0.0, 1.0), max(lace(bent, 9.0), lace(bent + 0.37, 21.0) * 0.6));
  }
`;

const islandPainting = /* glsl */`
  precision highp float;
  varying vec3 vP;
  varying vec3 vN;
  uniform float uLit; // painted twice: 1 in full sun, 0 in shade
  ${LIGHT0}
  ${NOISE}
  ${LAND}
  vec3 cells(vec2 p) { // nearest, second nearest, and the cell's own number
    vec2 i = floor(p); float a = 9.0, b = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y); float d = length(c + hash2(c) - p);
      if (d < a) { b = a; a = d; id = hash(c + 7.0); } else b = min(b, d);
    }
    return vec3(a, b, id);
  }
  float bumps(vec2 g, float rough) { return (fbm(g * 0.045) * 7.0 + fbm(g * 0.21) * 1.1) * mix(0.55, 1.7, rough); }
  void main() {
    vec2 g = vP.xz, at = land(g);
    float inland = -at.g, y = vP.y;
    float big = fbm(g * 0.0085 + 2.0), mid = fbm(g * 0.034 + 7.0), fine = fbm(g * 0.17);
    float slope = length(vN.xz) / max(vN.y, 0.1);
    // Hollows sit below the ground around them; they stay damp, green and shaded.
    float around = 0.0;
    for (int i = 0; i < 12; i++) { float a = float(i) * 2.4; around += land(g + vec2(cos(a), sin(a)) * (9.0 + 4.5 * float(i))).r; }
    float hollow = clamp((around / 12.0 - y) * 0.30, -1.0, 1.0);

    // What the ground is made of.
    float strand = 30.0 + (big - 0.5) * 70.0;
    float sand = 1.0 - smoothstep(strand - 3.0, strand + 5.0, inland + (fine - 0.5) * 13.0 + (mid - 0.5) * 18.0);
    sand *= 1.0 - smoothstep(6.5, 8.5, y);
    float seat = fbm(g * 0.021 + 31.0) + (fine - 0.5) * 0.16;
    float outcrop = smoothstep(0.665, 0.72, seat + (slope - 0.15) * 0.3);
    float stone = max(outcrop, smoothstep(0.42, 0.56, slope + (mid - 0.5) * 0.36 + (fine - 0.5) * 0.28)) * (1.0 - sand);
    float bare = smoothstep(0.27, 0.42, slope + (mid - 0.5) * 0.46) * 0.7;                                  // thin turf on slopes
    bare = max(bare, 1.0 - smoothstep(1.0, 11.0, inland - strand + (mid - 0.5) * 22.0 + (fine - 0.5) * 9.0)); // worn edge above the beach
    bare = max(bare, smoothstep(0.60, 0.66, seat) * 0.85); // collars of soil round the stone
    bare *= (1.0 - stone) * (1.0 - sand);

    // Form: broad soft undulations, rougher where stone shows.
    float rough = max(stone, bare * 0.4) * (1.0 - sand), e = 0.55;
    float b0 = bumps(g, rough);
    vec2 tilt = vec2(bumps(g + vec2(e, 0), rough) - b0, bumps(g + vec2(0, e), rough) - b0) / e * (1.0 - sand * 0.8);
    vec3 N = normalize(vN / max(vN.y, 0.1) - vec3(tilt.x, 0.0, tilt.y) * 0.62);

    // Meadow: laid down in strokes, deep in the hollows and golden on the crests.
    float lean = big * 5.0;
    vec2 along = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * g;
    float stroke = noise(along * vec2(0.62, 0.13)) * 0.6 + noise(along * vec2(1.5, 0.27) + 9.0) * 0.4;
    vec3 grass = mix(vec3(0.135, 0.285, 0.095), vec3(0.290, 0.440, 0.105), smoothstep(0.32, 0.66, big * 0.55 + mid * 0.45));
    grass = mix(grass, vec3(0.60, 0.60, 0.165), smoothstep(0.50, 0.80, mid * 0.5 + stroke * 0.32 - hollow * 0.30 + 0.12) * 0.72);
    grass = mix(grass, vec3(0.075, 0.250, 0.130), clamp(hollow, 0.0, 1.0) * 0.6);
    grass *= 0.74 + 0.52 * stroke;
    // Drifts of small flowers.
    vec3 bloom = cells(g * 0.62);
    float drifts = smoothstep(0.56, 0.70, fbm(g * 0.027 + 60.0)) * (1.0 - smoothstep(0.13, 0.24, bloom.x)) * step(0.45, bloom.z);
    grass = mix(grass, mix(vec3(0.95, 0.90, 0.74), vec3(0.92, 0.70, 0.28), step(0.78, bloom.z)), drifts * 0.85);

    vec3 soil = mix(vec3(0.150, 0.098, 0.066), vec3(0.300, 0.205, 0.120), mid * 0.6 + stroke * 0.4);
    soil = mix(soil, grass, smoothstep(0.50, 0.66, fine * 0.6 + stroke * 0.4) * 0.55);

    // Basalt: broken plates. Its cracks fade out before they reach the turf.
    vec2 warped = g + (vec2(fine, mid) - 0.5) * 9.0;
    vec3 plate = cells(warped * 0.105), chip = cells(warped * 0.33);
    float crack = (1.0 - smoothstep(0.02, 0.11, plate.y - plate.x)) + (1.0 - smoothstep(0.02, 0.12, chip.y - chip.x)) * 0.45;
    crack *= smoothstep(0.55, 1.0, stone);
    vec3 basalt = mix(vec3(0.105, 0.110, 0.140), vec3(0.260, 0.255, 0.275), plate.z * 0.55 + fine * 0.45);
    basalt = mix(basalt, vec3(0.30, 0.31, 0.16), smoothstep(0.55, 0.75, fbm(g * 0.11 + 80.0)) * 0.45); // lichen
    basalt *= 1.0 - min(crack, 1.0) * 0.62;

    // Black sand: combed by the tides, scattered with pebbles near the water.
    float tide = noise(vec2(inland * 0.42 + mid * 5.0, big * 9.0));
    vec3 beach = mix(vec3(0.080, 0.077, 0.090), vec3(0.195, 0.178, 0.172), tide * 0.45 + smoothstep(4.0, strand, inland) * 0.45);
    vec3 pebble = cells(g * 0.72 + 3.0);
    float pebbles = (1.0 - smoothstep(0.22, 0.34, pebble.x)) * step(0.52, pebble.z) * smoothstep(0.42, 0.66, fbm(g * 0.05 + 15.0) + 0.16 * (1.0 - smoothstep(4.0, 22.0, inland)));
    beach = mix(beach, mix(vec3(0.15, 0.15, 0.18), vec3(0.34, 0.32, 0.31), fract(pebble.z * 7.0)), pebbles * 0.8);
    beach *= mix(0.55, 1.0, smoothstep(0.0, 9.0, inland + (mid - 0.5) * 6.0)); // damp at the edge
    beach = mix(beach, mix(vec3(0.17, 0.33, 0.33), vec3(0.13, 0.27, 0.29), mid), smoothstep(-2.0, -18.0, inland) * 0.72);

    vec3 paint = mix(mix(grass, soil, bare), basalt, stone);
    paint = mix(paint, beach, sand);

    float sun = uLit;
    float open = 1.0 - clamp(hollow, 0.0, 1.0) * 0.28;
    paint *= mix(1.0, 0.78, max(sand, stone)); // rain darkens bare ground
    float graze = clamp(dot(N, SUN), 0.0, 1.0); graze = mix(graze, sqrt(graze), 0.16); // blades and grains stand up into a low sun
    vec3 lit = paint * (SUNLIGHT * graze * sun + skylight(N) * open + vec3(0.10, 0.10, 0.08) * (1.0 - sand));
    gl_FragColor = vec4(develop(lit), mix(mix(1.0 - bare * 0.35, 0.0, stone), 0.40, sand)); // alpha: stone 0, sand 0.4, turf 1, so turf never meets sand by way of cracks
  }
`;

