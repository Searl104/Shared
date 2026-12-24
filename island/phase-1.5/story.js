const $ = id => document.getElementById(id);
const fail = text => { $('status').textContent = text; shown.stuck = true; show(); };

/* The view stays clear. A touch brings the controls up at once; when the last finger lifts they fade over a second.
   While flying they fade as well, all but the fps and a mark at the middle of each stick and the wheel.
   A hidden stick still works the moment it is touched. A hidden button does not: the touch only reveals it. */
const FADE = 1000, FLIGHT = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/, ui = document.documentElement.classList;
const shown = { touches: new Map(), keys: new Set(), tilting: false, stuck: true, timer: 0, blind: false }; // touches: each finger is on a 'stick' (or the wheel), the 'view', or was aiming in 'flight'
function show() {
  clearTimeout(shown.timer); shown.timer = 0;
  if (!ui.contains('quiet')) return;
  ui.remove('quiet', 'fly', 'gone');
  getComputedStyle(document.querySelector('nav')).opacity; // settle it now, so that the next fade starts afresh
}
function refresh() {
  const steering = shown.keys.size > 0 || [...shown.touches.values()].includes('stick');
  if (steering) for (const [id, on] of shown.touches) if (on === 'view') shown.touches.set(id, 'flight');
  if (shown.stuck || !$('note').hidden || document.activeElement?.matches('button:focus-visible') || [...shown.touches.values()].includes('view')) return show();
  ui.toggle('fly', steering || shown.tilting);
  if (ui.contains('quiet')) return;
  ui.add('quiet');
  shown.timer = setTimeout(() => ui.add('gone'), FADE);
}
addEventListener('pointerdown', e => { shown.blind = ui.contains('gone'); if (!e.target.closest?.('#fps, dialog')) shown.touches.set(e.pointerId, e.target.closest?.('.stick, .wheel') ? 'stick' : 'view'); refresh(); }, true);
addEventListener('click', e => { if (shown.blind && !e.target.closest?.('#fps, dialog')) { shown.blind = false; e.stopPropagation(); e.preventDefault(); } }, true); // that finger could not see the button
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { shown.touches.delete(e.pointerId); refresh(); }, true);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons && !shown.keys.size) { show(); refresh(); } }, true);
addEventListener('keydown', e => {
  shown.blind = false;
  if (FLIGHT.test(e.code)) shown.keys.add(e.code); else show();
  refresh();
}, true);
addEventListener('keyup', e => { shown.keys.delete(e.code); refresh(); }, true);
addEventListener('focusin', refresh);
addEventListener('focusout', () => setTimeout(refresh));
const letAllGo = () => { shown.touches.clear(); shown.keys.clear(); refresh(); };
addEventListener('blur', letAllGo);
document.addEventListener('visibilitychange', letAllGo);
// iOS Safari ignores user-scalable=no; stop page zoom so pinch reaches the scene.
for (const type of ['gesturestart', 'gesturechange', 'dblclick'])
  document.addEventListener(type, e => e.preventDefault(), { passive: false });

// How it works: at load the GPU paints the island (with its light and shadows), the clouds and the
// waves into textures, once. Every frame after that only looks those paintings up, which keeps it fast.
const LOOP = 120;                  // seconds; all motion repeats exactly
const SCALE = 10, SPAN = 960;      // island size, and the width its height map covers
const HALF = 420;                  // half the width the island painting covers
const PAINT = 2048, CLOUDS = 2048, WAVES = 512, SHADOW = 2048;
const REACH = 3200;                // how far the sea runs
const glsl = n => n.toFixed(6);
const cycles = n => glsl(2 * Math.PI * n / LOOP); // n whole cycles per loop

/* ---------- shader pieces ---------- */

const SUNWARD = [0.718, 0.064, 0.696]; // low, in the gap between cloud and sea
const LIGHT = /* glsl */`
  const vec3 SUN = normalize(vec3(${SUNWARD}));
  const vec3 SUNLIGHT = vec3(3.10, 1.72, 0.74);
  vec3 skylight(vec3 n) { return mix(vec3(0.34, 0.33, 0.40), vec3(0.60, 0.67, 0.78), n.y * 0.5 + 0.5); }
  vec3 develop(vec3 c) { c = 1.0 - exp(-1.3 * c); return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.12); }
  float sunward(vec3 d) { return max(dot(normalize(d.xz + 1e-5), normalize(SUN.xz)), 0.0); }
  // Rain greys the distance, except toward the sun, where it glows.
  vec3 haze(vec3 c, vec3 fromEye) {
    float gold = pow(sunward(fromEye), 6.0);
    return mix(c, mix(vec3(0.50, 0.56, 0.64), vec3(0.98, 0.74, 0.47), gold), 1.0 - exp(-max(length(fromEye) - 160.0, 0.0) / mix(1900.0, 1500.0, gold)));
  }
  // What a wet face gives back: the dull sky at a glance, and the gold of the gap when it lies toward us.
  vec3 sheen(vec3 look, vec3 n, float sun) {
    float graze = pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 4.0);
    float glint = max(dot(reflect(look, n), SUN), 0.0);
    return vec3(0.40, 0.45, 0.53) * graze * 0.45 + vec3(1.0, 0.66, 0.32) * (pow(glint, 10.0) * 0.35 + pow(glint, 70.0) * 0.55) * (0.25 + 0.75 * graze) * sun;
  }
`;

const NOISE = /* glsl */`
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 3.1)); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
    return s / 0.96875;
  }
`;

// The hemisphere of sky laid flat on a disc: no seam, and most detail near the horizon.
const SKY = /* glsl */`
  uniform sampler2D uClouds;
  uniform float uDrift;
  vec3 skyGradient(vec3 d) { // the clear air in the gap
    float h = max(d.y, 0.0), near = sunward(d);
    vec3 low = mix(vec3(0.66, 0.71, 0.76), vec3(1.0, 0.78, 0.46), pow(near, 3.0));
    vec3 c = mix(low, mix(vec3(0.60, 0.70, 0.79), vec3(1.0, 0.88, 0.64), pow(near, 5.0)), smoothstep(0.0, 0.09, h));
    float s = max(dot(d, SUN), 0.0);
    return c + vec3(1.0, 0.72, 0.38) * (pow(s, 40.0) * 0.22 + pow(s, 500.0) * 0.40) + vec3(1.0, 0.92, 0.70) * smoothstep(0.99960, 0.99975, s);
  }
  // The painting holds form, not colour: r the modelling of the cloud, g its weight, b hanging rain, a cover.
  vec3 skyColor(vec3 d, float soft) {
    d.y = max(d.y, 0.0);
    float c = cos(uDrift), s = sin(uDrift);
    vec4 cloud = texture2D(uClouds, mat2(c, s, -s, c) * d.xz / (1.0 + d.y) * 0.495 + 0.5, soft);
    float near = sunward(d), under = exp(-d.y * 5.5) * pow(near, 3.5);
    vec3 grey = mix(vec3(0.235, 0.275, 0.350), vec3(0.545, 0.590, 0.655), cloud.r) * mix(1.0, 0.74, cloud.g);
    grey = mix(grey, vec3(0.50, 0.44, 0.50), exp(-d.y * 7.0) * 0.35);                               // a little rose along the lower edge
    grey += mix(vec3(0.62, 0.26, 0.20), vec3(1.0, 0.62, 0.26), cloud.r) * under * (0.25 + 0.75 * cloud.r); // lit from beneath
    vec3 sky = mix(skyGradient(d), grey, cloud.a);
    vec3 veil = mix(vec3(0.42, 0.47, 0.55), vec3(0.95, 0.62, 0.38), pow(near, 5.0) * 0.8);
    return mix(sky, veil, cloud.b * (1.0 - 0.85 * pow(near, 14.0)));
  }
`;

const LAND = /* glsl */`
  uniform sampler2D uLand; // r: height, g: distance from the waterline, positive at sea
  vec2 land(vec2 q) { return texture2D(uLand, q / ${SPAN}.0 + 0.5).rg; }
`;

/* ---------- paintings made once, at load ---------- */

const FULL = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const cloudPainting = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  ${LIGHT}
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
  void main() {
    vec2 q = (vUv - 0.5) / 0.495;
    float r2 = min(dot(q, q), 1.0);
    vec3 d = vec3(2.0 * q.x, 1.0 - r2, 2.0 * q.y) / (1.0 + r2);
    vec2 dir = normalize(d.xz + 1e-5);
    float el = d.y / max(length(d.xz), 0.05);
    // A ceiling seen from below: its swells crowd together toward the horizon.
    vec2 w = d.xz / (d.y + 0.16) * 1.9;
    w += (vec2(noise3(vec3(w * 0.9, 4.0)), noise3(vec3(w * 0.9, 14.0))) - 0.5) * 0.9;
    vec2 away = dir * 0.16;
    float here = billow(vec3(w * vec2(1.0, 1.35), 1.0)), beyond = billow(vec3((w + away) * vec2(1.0, 1.35), 1.0));
    float form = clamp(0.46 + (here - beyond) * 2.3 + (here - 0.75) * 0.55, 0.0, 1.0);
    form = mix(form, smoothstep(0.34, 0.50, form) * 0.55 + smoothstep(0.56, 0.72, form) * 0.45, 0.72); // laid on in flat, confident strokes
    float weight = noise3(vec3(w * 0.32, 31.0));
    // The lower edge: ragged, with torn scraps drifting beneath it.
    float edge = 0.079 + (noise3(vec3(dir * 3.2, 7.0)) - 0.5) * 0.030 + (noise3(vec3(dir * 13.0, 2.0)) - 0.5) * 0.022 + (noise3(vec3(dir * 46.0, el * 60.0)) - 0.5) * 0.016;
    float cover = smoothstep(edge - 0.006, edge + 0.014, el);
    float scraps = noise3(vec3(dir * 11.0, el * 95.0)) * 0.65 + noise3(vec3(dir * 34.0, el * 210.0)) * 0.35;
    cover = max(cover, smoothstep(0.60, 0.74, scraps) * smoothstep(0.022, 0.060, el) * 0.8);
    // Rain hanging in curtains from the cloud to the sea.
    float lean = atan(dir.y, dir.x) + el * 0.22;
    vec2 fall = vec2(cos(lean), sin(lean));
    float curtain = smoothstep(0.50, 0.72, noise3(vec3(fall * 2.6, 51.0))) * (0.62 + 0.38 * noise3(vec3(fall * 60.0, 5.0))) * (1.0 - smoothstep(0.055, 0.125, el));
    gl_FragColor = vec4(form, weight, curtain * 0.85, cover);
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
  ${LIGHT}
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
    beach = mix(beach, vec3(0.16, 0.36, 0.38), smoothstep(-2.0, -16.0, inland) * 0.8);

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

/* ---------- drawn every frame ---------- */

// In the reflection, the top half of alpha holds how far each thing is from the eye.
const FAR = 1300, SOLID = `
  #ifdef MIRROR
    #define SOLID (0.5 + 0.5 * min(distance(vWorld, vec3(cameraPosition.x, -abs(cameraPosition.y), cameraPosition.z)) / ${FAR}.0, 1.0))
  #else
    #define SOLID 1.0
  #endif`;
/* Shadows, looked up live. The sun sees the island as a low strip, so two small maps hold it all:
   one of the whole island, drawn once, and a finer one that travels with the eye. */
const NEAR_W = 160, NEAR_H = 80;
const SHADOWS = /* glsl */`
  precision highp sampler2DShadow;
  uniform sampler2DShadow uFarDepth, uNearDepth;
  uniform sampler2D uNearCast; // the same view as plain distance; its small mipmaps tell how far off the caster is
  uniform mat4 uFarSun, uNearSun;
  float sunAt(vec3 p, vec3 off) {
    vec3 s = (uFarSun * vec4(p + off * 1.6, 1.0)).xyz;
    #ifdef MIRROR
      return textureLod(uFarDepth, s, 0.0);
    #else
      vec3 n = (uNearSun * vec4(p + off, 1.0)).xyz;
      vec2 edge = abs(n.xy - 0.5);
      float fine = 1.0 - smoothstep(0.43, 0.49, max(edge.x, edge.y)), lit = 0.0, wide = 0.0;
      if (fine < 1.0) {
        const vec2 r = vec2(0.28 / 860.0, 0.20 / 173.0);
        wide = (textureLod(uFarDepth, s + vec3(r, 0.0), 0.0) + textureLod(uFarDepth, s - vec3(r, 0.0), 0.0)) * 0.5;
      }
      if (fine > 0.0) {
        // Crisp at the foot of a stone, softer the farther its shadow has come.
        float gap = max(n.z - textureLod(uNearCast, n.xy, 3.0).r, 0.0) * 1190.0;
        vec2 r = clamp(gap * 0.006, 0.05, 0.55) / vec2(${NEAR_W}.0, ${NEAR_H}.0);
        float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
        vec2 u = vec2(cos(a), sin(a)), v = vec2(-u.y, u.x);
        lit = (textureLod(uNearDepth, vec3(n.xy + u * r, n.z), 0.0) + textureLod(uNearDepth, vec3(n.xy - u * r * 0.85, n.z), 0.0)
             + textureLod(uNearDepth, vec3(n.xy + v * r * 0.65, n.z), 0.0) + textureLod(uNearDepth, vec3(n.xy - v * r * 0.45, n.z), 0.0)
             + textureLod(uNearDepth, n, 0.0)) * 0.2;
      }
      return mix(wide, lit, fine);
    #endif
  }`;
const casterVertex = `void main() {
  #ifdef USE_INSTANCING
    vec4 w = vec4((instanceMatrix * vec4(position, 1.0)).xyz, 1.0);
  #else
    vec4 w = vec4(position, 1.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const casterFragment = 'void main() { gl_FragColor = vec4(gl_FragCoord.z); }';
const groundVertex = 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const groundFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uPaint, uShade, uDetail, uGrain;
  uniform float uTime, uShore;
  uniform sampler2D uBend; // how far round the shore each spot is, as a point on a circle
  varying vec3 vWorld;
  ${LIGHT}
  ${LAND}
  ${SOLID}
  ${SHADOWS}
  // Lay a texture along the shore: its width runs round the coast, its height runs inland. It fits a whole number of times, so the ends join.
  float bent(vec3 at, vec3 ax, vec3 ay, vec2 size, vec2 nudge) {
    float times = floor(uShore / size.x + 0.5), turn = times / 6.28318 / max(dot(at.xy, at.xy), 1e-4);
    vec2 uv = vec2(atan(at.y, at.x) / 6.28318 * times, at.z / size.y) + nudge;
    return textureGrad(uGrain, uv, vec2((at.x * ax.y - at.y * ax.x) * turn, ax.z / size.y), vec2((at.x * ay.y - at.y * ay.x) * turn, ay.z / size.y)).g - 0.5;
  }
  vec3 bendAt(vec2 q) { return vec3(textureLod(uBend, q / ${SPAN}.0 + 0.5, 0.0).rg, textureLod(uLand, q / ${SPAN}.0 + 0.5, 0.0).g); }
  void main() {
    #ifdef MIRROR
      if (vWorld.y < -0.05) discard;
    #endif
    vec4 paint = texture2D(uPaint, vWorld.xz / ${2 * HALF}.0 + 0.5);
    vec3 dark = texture2D(uShade, vWorld.xz / ${2 * HALF}.0 + 0.5).rgb;
    // Land turned from the sun looks the same either way, so it never asks.
    if (vWorld.y > -6.0 && paint.r - dark.r > 0.015) paint.rgb = mix(dark, paint.rgb, sunAt(vWorld, vec3(0.0, 0.30, 0.0)));
    vec3 c = paint.rgb;
    #ifndef MIRROR
      // Close to the eye, blades and grains take over from the brushwork.
      float near = 1.0 - smoothstep(90.0, 480.0, length(vWorld - cameraPosition));
      float turf = smoothstep(0.45, 0.90, paint.a), stone = 1.0 - smoothstep(0.03, 0.24, paint.a);
      float sand = smoothstep(0.24, 0.38, paint.a) * (1.0 - smoothstep(0.44, 0.58, paint.a));
      float sandy = sand * (1.0 - smoothstep(6.0, 8.5, vWorld.y));
      vec4 wide = texture2D(uDetail, vWorld.zx / 67.0);
      float blades = texture2D(uDetail, vWorld.xz / 21.0).r - 0.5;
      float plates = texture2D(uGrain, vWorld.xz / 26.0).r - 0.5;
      vec2 px = dFdx(vWorld.xz), py = dFdy(vWorld.xz);
      sand *= near * smoothstep(-5.0, -2.0, vWorld.y) * (1.0 - smoothstep(6.0, 8.5, vWorld.y)); // the beach and its shallows, not the deep
      float ripples = 0.0;
      if (sand > 0.01) { // only sand pays for the bending
        vec3 here = bendAt(vWorld.xz), across = bendAt(vWorld.xz + px) - here, down = bendAt(vWorld.xz + py) - here;
        ripples = bent(here, across, down, vec2(58.0, 30.0), vec2(0.0)) + bent(here, across, down, vec2(37.0, 17.0), vec2(0.37, 0.61)) * 0.6;
        ripples *= smoothstep(0.90, 0.985, length(here.xy));
      }
      c *= 1.0 + (blades * turf * 0.75 + plates * stone * 1.7) * near + ripples * sand * 2.1 + (mix(wide.g, wide.r, turf) - 0.5) * 0.30;
      // Skimming the ground: single blades, grit and grains, only within arm's reach.
      float reach = 1.0 - smoothstep(12.0, 75.0, length(vWorld - cameraPosition));
      if (reach > 0.0) {
        const mat2 one = mat2(0.200, 0.026, -0.095, 0.055), two = mat2(0.250, -0.030, 0.105, 0.072);
        vec2 q = vWorld.xz;
        float blade = 0.0, grit = 0.0, lean = smoothstep(0.42, 0.58, wide.b); // tufts lie this way and that
        // Each surface pays only for its own detail.
        if (turf > 0.03) {
          if (lean < 0.97) blade += (textureGrad(uDetail, one * q, one * px, one * py).r - 0.5) * (1.0 - lean) * 1.85;
          if (lean > 0.03) blade += (textureGrad(uDetail, two * q + 0.4, two * px, two * py).r - 0.5) * lean * 1.85;
        }
        if (turf < 0.97) grit = textureLod(uDetail, q * 0.27, log2(max(length(px), length(py)) * 0.27 * 256.0)).g + textureLod(uDetail, q.yx * 0.67, log2(max(length(px), length(py)) * 0.67 * 256.0)).g - 1.0;
        c *= max(1.0 + mix(grit * 0.75, blade * 1.25, turf) * reach, 0.25);
      }
      // Wind crossing the meadow, and cloud shadow crossing the land.
      float gust = texture2D(uDetail, vWorld.xz / 240.0 - vec2(3.0, 1.0) * uTime / ${LOOP}.0).b;
      c += c * vec3(0.55, 0.50, 0.20) * smoothstep(0.54, 0.78, gust) * turf;
      float shade = texture2D(uDetail, vWorld.zx / 1150.0 + vec2(1.0, 0.0) * uTime / ${LOOP}.0).b;
      c *= mix(vec3(1.0), vec3(0.84, 0.87, 0.93), smoothstep(0.54, 0.68, shade));
      float wet = max(sandy * 0.85, stone * 0.60) + turf * 0.16;
      vec3 up = normalize(cross(dFdy(vWorld), dFdx(vWorld))); // the slope itself, roughened a little
      up = normalize(up * sign(up.y + 1e-4) + vec3((wide.r - 0.5) * 0.30 + blades * 0.10, 0.0, (wide.g - 0.5) * 0.30));
      c += sheen(normalize(vWorld - cameraPosition), up, 0.35 + 0.65 * smoothstep(0.10, 0.45, dot(paint.rgb, vec3(0.6, 0.5, -0.4)))) * wet;
    #endif
    gl_FragColor = vec4(haze(c, vWorld - cameraPosition), SOLID);
  }
`;

const stoneVertex = /* glsl */`
  attribute vec2 aStone; // the column's tone, and distance along it
  varying vec3 vWorld, vN;
  varying vec2 vStone;
  varying vec3 vRoot;
  void main() {
    vec4 w = vec4((instanceMatrix * vec4(position, 1.0)).xyz, 1.0);
    vRoot = instanceMatrix[3].xyz;
    vWorld = w.xyz;
    vN = normalize(mat3(instanceMatrix) * normal);
    vStone = vec2(fract(aStone.x + instanceMatrix[3].x * 0.37), aStone.y);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const stoneFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uPaint, uShade, uDetail, uGrain;
  varying vec3 vWorld, vN;
  varying vec2 vStone;
  varying vec3 vRoot;
  ${LIGHT}
  ${LAND}
  ${SOLID}
  ${SHADOWS}
  void main() {
    #ifdef MIRROR
      if (vWorld.y < -0.05) discard;
    #endif
    vec3 N = normalize(vN);
    float up = vWorld.y - land(vWorld.xz).r;
    // Lay every texture flat on the face it covers, whichever way that face leans.
    vec3 along = N.y > 0.94 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-N.z, 0.0, N.x) + 1e-5), across = N.y > 0.94 ? vec3(0.0, 0.0, 1.0) : cross(N, along);
    vec3 spot = vWorld - vRoot;
    vec2 on = vec2(dot(spot, along), dot(spot, across)) + vRoot.xz * 0.37;
    float grain = texture2D(uDetail, on / 9.0).g;
    vec3 c = mix(vec3(0.105, 0.110, 0.140), vec3(0.260, 0.255, 0.275), vStone.x * 0.75 + grain * 0.2) * vec3(1.02, 1.05, 1.22); // the bedrock's own colours
    c *= 0.80 + grain * 0.40;
    // Chipped, pitted faces, laid flat on whichever side this is.
    c *= 1.0 + (texture2D(uGrain, on / 8.0 + vStone.x).b - 0.5) * 1.5;
    float joint = abs(fract(vStone.y * 0.75 + vStone.x * 5.0) - 0.5);
    c *= 1.0 - 0.16 * (1.0 - smoothstep(0.01, 0.03, joint));
    // Moss and lichen where rain can rest.
    float rest = N.y + (grain - 0.5) * 0.5, high = smoothstep(4.0, 15.0, vWorld.y + grain * 4.0);
    float cover = smoothstep(0.34, 0.60, rest * 0.62 + (grain - 0.5) * 0.9) * high, away = length(vWorld - cameraPosition);
    #ifdef MIRROR
      c = mix(c, vec3(0.165, 0.230, 0.070), cover * 0.94);
    #else
    if (rest > 0.2 && high > 0.0) {
      // Cushions first. Tufts, dry patches and sprigs join in as we come nearer; far off they are too small to see.
      float close = 1.0 - smoothstep(110.0, 170.0, away), tuft = grain, frond = 0.5, dry = grain;
      vec2 turned = mat2(0.80, 0.60, -0.60, 0.80) * on;
      if (close > 0.0) {
        vec4 patches = texture2D(uDetail, turned / 13.0 + 0.3);
        float fine = texture2D(uDetail, on / 3.1).g;
        tuft = mix(grain, fine, close); frond = mix(0.5, patches.g, close); dry = mix(grain, patches.b, close);
      }
      float deep = dry * 0.5 + tuft * 0.32 + frond * 0.18;
      cover = smoothstep(0.34, 0.60, rest * 0.62 + (deep - 0.5) * 1.5) * high;
      vec3 moss = mix(vec3(0.075, 0.135, 0.040), vec3(0.235, 0.330, 0.085), smoothstep(0.30, 0.68, deep));
      moss = mix(moss, vec3(0.40, 0.40, 0.15), smoothstep(0.54, 0.76, dry) * 0.45); // drier, yellower patches
      moss *= 0.62 + 0.76 * tuft + (frond - 0.5) * 0.5;
      float reach = 1.0 - smoothstep(10.0, 45.0, away);
      if (reach > 0.0) moss *= max(1.0 + (texture2D(uDetail, on / 11.0).r + texture2D(uDetail, turned / 8.0).r - 0.90) * 1.7 * reach, 0.45); // sprigs
      c *= 1.0 - 0.35 * smoothstep(0.0, 0.5, cover) * (1.0 - cover);     // a dark rim where the cushion meets the stone
      c = mix(c, moss, cover * 0.94);
    }
    #endif
    float open = smoothstep(-0.5, 5.0, up);
    c *= 0.82; // wet
    float facing = max(dot(N, SUN), 0.0), sun = facing > 0.0 || up < 2.0 ? sunAt(vWorld, N * 0.22 + vec3(0.0, 0.05, 0.0)) : 0.0;
    vec3 lit = c * (SUNLIGHT * facing * sun * 0.85 + skylight(N) * mix(0.35, 1.0, open));
    lit += c * vec3(0.30, 0.42, 0.12) * max(-N.y * 0.5 + 0.5, 0.0) * (1.0 - open * 0.6); // green bounced off the meadow
    vec3 col = develop(lit);
    #ifndef MIRROR
      col += sheen(normalize(vWorld - cameraPosition), normalize(N + vec3(grain - 0.5, 0.0, 0.5 - grain) * 0.22), 0.25 + 0.75 * sun) * mix(0.45, 0.8, smoothstep(0.5, 0.9, N.y));
    #endif
    // Turf creeps up the foot in ragged tufts. It borrows only the meadow's broad colour, so nothing smears down the side.
    if (up < 1.7) {
      float tufts = texture2D(uDetail, on.yx / 11.0).r, foot = 1.0 - smoothstep(0.0, 0.9, up + (tufts - 0.45) * 1.3);
      vec2 at = vWorld.xz / ${2 * HALF}.0 + 0.5;
      col = mix(col, mix(textureLod(uShade, at, 3.0).rgb, textureLod(uPaint, at, 4.0).rgb, sun) * (0.40 + 0.95 * tufts), foot);
    }
    gl_FragColor = vec4(haze(col, vWorld - cameraPosition), SOLID);
  }
`;

const waterVertex = 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const waterFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uWaves, uMirror;
  uniform vec2 uSize;
  uniform float uTime, uTiles;
  varying vec3 vWorld;
  ${LIGHT}
  ${SKY}
  ${LAND}
  // Raindrops: in every square a ring opens, spreads and is gone, then falls somewhere else.
  vec2 ring(vec2 p, float times, float t) {
    vec2 i = floor(p);
    vec3 o = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5);
    float age = fract(t * times + o.z), wide = age * 0.34;
    vec2 q = fract(p) - 0.36 - 0.28 * o.xy;
    float r = length(q);
    return q / max(r, 0.02) * sin((r - wide) * 42.0) * smoothstep(0.085, 0.0, abs(r - wide)) * (1.0 - age) * 0.20 * step(0.35, fract(o.x * 7.0));
  }
  void main() {
    vec2 g = vWorld.xz;
    vec3 look = vWorld - cameraPosition;
    float dist = length(look);
    look /= dist;
    float t = uTime / ${LOOP}.0;
    float off = max(abs(g.x), abs(g.y)) < ${SPAN / 2 - 4}.0 ? land(g).g : 150.0;
    off = mix(off, 150.0, smoothstep(${SPAN / 2 - 90}.0, ${SPAN / 2 - 6}.0, max(abs(g.x), abs(g.y))));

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
    body = mix(body, vec3(0.055, 0.160, 0.235), smoothstep(14.0, 62.0, off + (a.z - 0.4) * 40.0));
    body = mix(body, vec3(0.040, 0.105, 0.170), smoothstep(50.0, 150.0, off));
    body += vec3(0.020, 0.060, 0.065) * smoothstep(0.35, 0.75, lift);

    vec2 at = clamp(gl_FragCoord.xy / uSize + slope * vec2(0.22, 0.55) * min(1.0, 130.0 / dist), 0.0, 0.9999);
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
    col += vec3(1.0, 0.70, 0.36) * (smoothstep(0.16, 0.75, spark * (0.45 + c.z)) * 0.85 + pow(s, 90.0) * 0.28 * (0.4 + c.z));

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
    col = mix(col, mix(vec3(0.74, 0.79, 0.84), vec3(1.0, 0.86, 0.68), pow(sunward(look), 4.0) * 0.7), clamp(foam, 0.0, 1.0) * 0.93);
    float alpha = max(mix(0.30, 1.0, smoothstep(1.0, 26.0, edge)), max(foam, fresnel)) * film;

    if (uTiles > 0.5) {
      vec2 wide = max(fwidth(g), vec2(0.001)), s = abs(fract(g / 8.0 + 0.5) - 0.5) * 8.0;
      vec2 seam = (1.0 - min(s / wide, 1.0)) * (1.0 - smoothstep(0.06, 0.25, wide / 8.0));
      col = mix(col, vec3(0.75, 0.90, 1.0), max(seam.x, seam.y) * 0.3);
    }
    col = mix(haze(col, vWorld - cameraPosition), skyColor(normalize(vec3(look.x, 0.004, look.z)), 0.0), smoothstep(1100.0, 3000.0, dist));
    gl_FragColor = vec4(col, alpha);
  }
`;

const domeFragment = `precision highp float; varying vec3 vDir; ${LIGHT} ${SKY} void main() { gl_FragColor = vec4(skyColor(normalize(vDir), -0.5), 1.0); }`;

/* ---------- the island ---------- */

function buildIsland(THREE) {
  const rand = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = rand(i, j) + (rand(i + 1, j) - rand(i, j)) * u, b = rand(i, j + 1) + (rand(i + 1, j + 1) - rand(i, j + 1)) * u;
    return a + (b - a) * v;
  };
  const step = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const hill = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
  const coastAt = (x, z, a) => 27.5 * (1 + 0.17 * Math.sin(3 * a + 1) + 0.11 * Math.sin(5 * a + 4) + 0.22 * (noise(x * 0.09 + 3, z * 0.09) - 0.5));

  // A staircase for gods: four shelves down the north and east slopes, from the middle of the hill into the sea.
  const TIERS = [{ edge: 0.58, top: 28 }, { edge: 0.74, top: 18.5 }, { edge: 0.90, top: 9.5 }, { edge: 1.07, top: 2.2 }];
  function shelf(wx, wz) {
    const x = wx / SCALE, z = wz / SCALE, a = Math.atan2(z, x), r = Math.hypot(x, z);
    const turn = Math.abs(a * 180 / Math.PI + 54 + (noise(x * 0.3, z * 0.3) - 0.5) * 14); // centred between north and east
    const w = 1 - step(68, 78, turn);
    if (!w) return null;
    const coast = coastAt(x, z, a), wander = (noise(x * 0.16 + 40, z * 0.16) - 0.5) * 0.085 + (noise(x * 0.45 + 9, z * 0.45) - 0.5) * 0.03;
    const s = r / coast + wander, k = TIERS.findIndex(t => s < t.edge);
    if (k < 0) return null;
    const { edge, top } = TIERS[k], below = TIERS[k + 1]?.top ?? -5;
    return { k, w, s, top, below, inside: (edge - s) * coast * SCALE, past: k ? (s - TIERS[k - 1].edge) * coast * SCALE : 99,
      deep: k === 3 ? 38 : 15 + 16 * noise(x * 0.25 + 70, z * 0.25) }; // how far back the columns reach
  }

  function height(wx, wz) {
    const plain = slope(wx, wz), t = shelf(wx, wz);
    if (!t) return plain;
    // Behind the columns lies a level tread; under them the ground drops away to the next.
    const rise = step(0, 1, t.inside / t.deep), tread = t.top + (noise(wx * 0.03, wz * 0.03) - 0.5) * 1.6 * step(t.deep, t.deep + 12, t.inside);
    const level = t.below + (tread - t.below) * rise;
    const ease = t.w * (t.k ? 1 : step(0.36, 0.47, t.s));
    return plain + (level - plain) * ease;
  }

  function slope(wx, wz) {
    const x = wx / SCALE, z = wz / SCALE;
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const s = r / coastAt(x, z, a), inland = 1 - step(0.45, 1.0, s);
    let h = s < 1 ? 2.6 * (1 - s) ** 1.5 + 0.55 * (1 - s) : -(s - 1) * 14;
    h += 3.6 * hill(x, z, -3, -2, 12) + 1.6 * hill(x, z, 9, 4, 9) - 0.4 * hill(x, z, -3, -2, 3.5); // the worn mountain
    h += ((noise(x * 0.17, z * 0.17) - 0.5) * 1.1 + (noise(x * 0.42 + 7, z * 0.42) - 0.5) * 0.28) * inland;
    // A low broken bank where the plain ends and the beach begins.
    h += 0.42 * (1 - step(0.80, 0.86, s + (noise(x * 0.35, z * 0.35) - 0.5) * 0.12));
    h += 1.2 * hill(x, z, 24, 15, 4) + 1.0 * hill(x, z, -26, 7, 3.4); // two weathered headlands
    if (s < 1) h = Math.max(h, 0.25 * (1 - s));
    const y = h * 0.85 * SCALE;
    return Math.abs(y) < 4 ? y * 0.45 + 0.55 * y * (y / 4) ** 2 : Math.max(y, -12);
  }

  function shape(rings, around) {
    const vertices = [], index = [];
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j < around; j++) {
        const a = j / around * Math.PI * 2, r = HALF * i / rings, x = Math.cos(a) * r, z = Math.sin(a) * r;
        vertices.push(x, height(x, z), z);
      }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < around; j++) {
        const a = i * around + j, b = i * around + (j + 1) % around;
        index.push(a, b, a + around, b, b + around, a + around);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  // The shelves' columns: a tight honeycomb along every edge, breaking down in steps toward the front.
  const steps = [], WIDE = 19, ROW = 0.3135 * WIDE, GAP = 0.362 * WIDE;
  for (let q = -70; q <= 70; q++)
    for (let p = -70; p <= 70; p++) {
      const x = q * ROW, z = (p + (q & 1) / 2) * GAP, t = shelf(x, z), luck = rand(q + 200, p + 200);
      if (!t || t.inside > t.deep + 3 || t.w + luck * 0.5 < 0.72) continue;
      const front = 1 - Math.min(Math.max(t.inside / t.deep, 0), 1), fall = (t.top - Math.max(t.below, 0)) * 0.72;
      const broken = Math.floor(front * front * (0.35 + rand(q + 300, p + 300)) * 5) / 5; // whole steps, never a ramp
      const y = t.k === 3 ? t.top + 1.6 * (1 - front) - front * 2.6 * luck : t.top + luck * 0.8 - fall * Math.min(broken, 1);
      steps.push({ kind: rand(q + 400, p + 400) < 0.72 ? 7 : 8, x, y, z, size: WIDE, turn: Math.floor(luck * 6) * Math.PI / 3, pitch: 0 });
    }
  // The highest thing underfoot or underwing at a spot, columns included.
  function surface(x, z) {
    const t = shelf(x, z), ground = height(x, z);
    return t && t.inside < t.deep + 6 ? Math.max(ground, t.top + 1.6) : ground;
  }

  // Height, and distance to the waterline, for the water and the painting.
  const N = 512, cell = SPAN / N, at = i => ((i + 0.5) / N - 0.5) * SPAN;
  const heights = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = height(at(i), at(j));
  const dry = heights.slice(), cellOf = v => Math.round((v / SPAN + 0.5) * N - 0.5); // foam breaks just clear of the columns' faces
  for (const c of steps) if (c.y > 0.3)
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const u = cellOf(c.x) + i, v = cellOf(c.z) + j;
      if (Math.hypot(at(u) - c.x, at(v) - c.z) < 9.5) dry[v * N + u] = 1;
    }
  const toEdge = sea => {
    const d = new Float32Array(N * N);
    for (let i = 0; i < d.length; i++) d[i] = dry[i] > 0 === sea ? 0 : 1e6;
    const reach = (i, j, di, dj, w) => {
      const p = i + di, q = j + dj;
      if (p >= 0 && q >= 0 && p < N && q < N) d[j * N + i] = Math.min(d[j * N + i], d[q * N + p] + w);
    };
    const near = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-1, -2, 2.2361], [1, -2, 2.2361], [-2, -1, 2.2361], [2, -1, 2.2361]];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [a, b, w] of near) reach(i, j, a, b, w);
    for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) for (const [a, b, w] of near) reach(i, j, -a, -b, w);
    return d;
  };
  const toLand = toEdge(true), toSea = toEdge(false);
  let edge = toLand.map((d, i) => (d - toSea[i]) * cell);
  for (let pass = 0; pass < 3; pass++) { // smooth away the grid's stair steps
    const next = edge.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      next[k] = (edge[k] * 4 + (edge[k - 1] + edge[k + 1] + edge[k - N] + edge[k + N]) * 2 + edge[k - N - 1] + edge[k - N + 1] + edge[k + N - 1] + edge[k + N + 1]) / 16;
    }
    edge = next;
  }
  /* The bend: a map that lays textures along the shore instead of straight across the land.
     Each spot learns how far round the coast it is, kept as a point on a circle so the two ends meet without a seam. */
  const LINE = -12, REACHES = 80; // follow a line a little way up the beach, and carry it this far either side
  let soft = edge.slice();
  for (let pass = 0; pass < 10; pass++) {
    const next = soft.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; next[k] = (soft[k] * 2 + soft[k - 1] + soft[k + 1] + soft[k - N] + soft[k + N]) / 6; }
    soft = next;
  }
  const links = new Map(), spots = new Map(); // where the line crosses each grid square's sides
  const cross = (p, q) => {
    const key = p * 2 + (q - p === 1 ? 0 : 1), f = (LINE - soft[p]) / (soft[q] - soft[p]);
    if (!spots.has(key)) spots.set(key, [at(p % N + (q - p === 1 ? f : 0)), at(Math.floor(p / N) + (q - p === 1 ? 0 : f))]);
    return key;
  };
  const join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { if (!links.has(p)) links.set(p, []); links.get(p).push(q); } };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const k = j * N + i, hits = [];
    for (const [p, q] of [[k, k + 1], [k + 1, k + N + 1], [k + N, k + N + 1], [k, k + N]]) if (soft[p] < LINE !== soft[q] < LINE) hits.push(cross(p, q));
    for (let h = 0; h + 1 < hits.length; h += 2) join(hits[h], hits[h + 1]);
  }
  let coast = [];
  for (const walked = new Set(), starts = links.keys(); ;) { // the longest loop is the island's own shore
    const { value, done } = starts.next();
    if (done) break;
    const loop = [];
    for (let k = value; k !== undefined && !walked.has(k); k = links.get(k).find(n => !walked.has(n))) { walked.add(k); loop.push(spots.get(k)); }
    if (loop.length > coast.length) coast = loop;
  }
  for (let pass = 0; pass < 12; pass++) coast = coast.map((p, i) => { const a = coast.at(i - 1), b = coast[(i + 1) % coast.length]; return [(a[0] + b[0] + p[0] * 2) / 4, (a[1] + b[1] + p[1] * 2) / 4]; });
  const walk = [0];
  for (let i = 1; i <= coast.length; i++) walk.push(walk[i - 1] + Math.hypot(coast[i % coast.length][0] - coast[i - 1][0], coast[i % coast.length][1] - coast[i - 1][1]));
  const shore = walk[coast.length], C = coast.length, STEP = 10;
  let round = new Float32Array(N * N * 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (Math.abs(edge[k] - LINE) > REACHES) continue;
    const x = at(i), z = at(j), gap = n => { const p = coast[(n + C) % C]; return (p[0] - x) ** 2 + (p[1] - z) ** 2; };
    let best = 0, least = Infinity;
    for (let n = 0; n < C; n += STEP) { const d = gap(n); if (d < least) { least = d; best = n; } }
    for (let n = best - STEP + 1, end = best + STEP; n < end; n++) { const d = gap(n); if (d < least) { least = d; best = n; } }
    // Slide along the line to the exact nearest point, so neighbours don't share a step.
    const m = (best + C) % C, a = coast[(m - 1 + C) % C], b = coast[(m + 1) % C], ux = b[0] - a[0], uz = b[1] - a[1];
    const slide = ((x - coast[m][0]) * ux + (z - coast[m][1]) * uz) / Math.hypot(ux, uz), way = (walk[m] + Math.min(Math.max(slide, -2), 2)) / shore * Math.PI * 2;
    round[k * 2] = Math.cos(way); round[k * 2 + 1] = Math.sin(way);
  }
  for (let pass = 0; pass < 3; pass++) { // where two shores meet, the directions cancel and the ripples die away
    const next = round.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) for (let c = 0; c < 2; c++) { const k = (j * N + i) * 2 + c; next[k] = (round[k] * 2 + round[k - 2] + round[k + 2] + round[k - N * 2] + round[k + N * 2]) / 6; }
    round = next;
  }

  const data = new Uint16Array(N * N * 2), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N * N; i++) { data[i * 2] = half(heights[i]); data[i * 2 + 1] = half(edge[i]); }
  const sheet = values => {
    const map = new THREE.DataTexture(values, N, N, THREE.RGFormat, THREE.HalfFloatType);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    return map;
  };
  const map = sheet(data), bend = sheet(Uint16Array.from(round, half));

  // Groups of basalt columns, always upright. Lengths that fell from them lie on the turf at their edges.
  const monoliths = [], groups = [];
  for (let n = 0; groups.length < 50 && n < 1500; n++) {
    const a = rand(n, 11) * Math.PI * 2, far = (6 + 16 * rand(n, 12)) * SCALE;
    const x = -3 * SCALE + Math.cos(a) * far, z = -2 * SCALE + Math.sin(a) * far, y = height(x, z);
    const size = 2.6 + 6.5 * rand(n, 13) ** 2.2;
    // Keep the staircase clear.
    const near = size * 0.9 + 10, crowds = [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => {
      const f = shelf(x + (k && near * Math.cos(k * 0.785)), z + (k && near * Math.sin(k * 0.785)));
      return f && f.inside < f.deep + 3;
    });
    if (crowds) continue;
    if (y < 5 || groups.some(m => Math.hypot(m.x - x, m.z - z) < (m.size + size) * 1.9)) continue;
    const kind = Math.floor(rand(n, 14) * 5), turn = rand(n, 15) * 6.28;
    const group = { kind, x, y: y - size * 0.06, z, size, turn, pitch: 0 };
    groups.push(group); monoliths.push(group);
    const count = [1, 3, 3, 2, 1][kind] + (rand(n, 16) < 0.35 ? 1 : 0), first = kind === 1 ? turn - 0.6 : rand(n, 17) * 6.28;
    for (let k = 0; k < count; k++) {
      // Outward from the group; the shed's all lie on its broken side.
      const out = first + (kind === 1 ? k * 0.55 : k * 6.28 / count) + (rand(n, 20 + k) - 0.5) * 0.3, lie = out + (rand(n, 30 + k) - 0.5) * 0.9;
      const shard = rand(n, 40 + k) < 0.5, s = size * (0.85 + 0.3 * rand(n, 50 + k)), long = (shard ? 1.35 : 1.9) * s, near = size * (kind > 2 ? 1.36 : 1.14);
      const ax = x + Math.cos(out) * near, az = z - Math.sin(out) * near, bx = ax + Math.cos(lie) * long, bz = az - Math.sin(lie) * long;
      const ay = height(ax, az), by = height(bx, bz), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const blocked = [[ax, az], [bx, bz]].some(([u, v]) => { const f = shelf(u, v); return f && (f.inside < f.deep + 4 || f.past < 5); });
      if (Math.min(ay, by) < 3 || blocked) continue;
      monoliths.push({ kind: shard ? 6 : 5, x: mx, y: Math.min((ay + by) / 2, height(mx, mz)) + 0.09 * s, z: mz, size: s, turn: lie, pitch: Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)) });
    }
  }
  // How far out to sea a spot is; less than nothing on land.
  const landAt = (x, z) => {
    const i = Math.floor((x / SPAN + 0.5) * N), j = Math.floor((z / SPAN + 0.5) * N);
    return i < 0 || j < 0 || i >= N || j >= N ? -12 : heights[j * N + i];
  };
  const offshore = (x, z) => {
    const i = Math.floor((x / SPAN + 0.5) * N), j = Math.floor((z / SPAN + 0.5) * N);
    return i < 0 || j < 0 || i >= N || j >= N ? 150 : edge[j * N + i];
  };
  return { ground: shape(170, 330), far: shape(48, 150), map, bend, offshore, landAt, shore, monoliths: monoliths.concat(steps), groups, height, surface };
}

// Five column groups, two fallen lengths and two step columns, sculpted in Sculta and packed small. Each keeps flat, chiselled faces.
function unpackRocks(THREE) {
  const bytes = Uint8Array.from(atob(ROCK_DATA), c => c.charCodeAt(0)).buffer;
  const xyz = new Int16Array(bytes), tone = new Uint8Array(bytes);
  let v = 0, i = ROCKS.reduce((sum, r) => sum + r[0], 0) * 4;
  return ROCKS.map(([vertices, indices]) => {
    const position = [], stone = [];
    for (const k of xyz.subarray(i, i + indices)) {
      const at = v + k;
      position.push(xyz[at * 4] / 8000, xyz[at * 4 + 1] / 8000, xyz[at * 4 + 2] / 8000);
      stone.push(tone[at * 8 + 6] / 255, tone[at * 8 + 7] / 50);
    }
    v += vertices; i += indices;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('aStone', new THREE.Float32BufferAttribute(stone, 2));
    g.computeVertexNormals();
    return g;
  });
}

// A small tiling swatch for close range. R: grass blades, G: stone grain, B: broad soft patches.
function buildDetail(THREE) {
  const N = 256, data = new Uint8Array(N * N * 4);
  const rand = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const wrap = (i, n) => ((i % n) + n) % n;
  const noise = (u, v, n) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const at = (p, q) => rand(wrap(p, n) + n, wrap(q, n));
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * a, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * a;
    return top + (low - top) * b;
  };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, k = (j * N + i) * 4;
      data[k] = 85;
      data[k + 1] = 255 * (noise(u, v, 9) * 0.3 + noise(u, v, 27) * 0.35 + noise(u, v, 83) * 0.35);
      data[k + 2] = 255 * (noise(u, v, 3) * 0.5 + noise(u, v, 7) * 0.32 + noise(u, v, 17) * 0.18);
      data[k + 3] = 255;
    }
  for (let n = 0; n < 5200; n++) {
    const x = rand(n, 31) * N, y = rand(n, 32) * N, lean = (rand(n, 33) - 0.5) * 1.2, long = 5 + rand(n, 34) * 10, tone = 90 + rand(n, 35) * 165;
    for (let t = 0; t < long; t++) data[(wrap(Math.round(y + t), N) * N + wrap(Math.round(x + t * lean), N)) * 4] = tone * (0.4 + 0.6 * t / long);
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Three greyscale swatches of basalt and sand relief, made with hypbr, packed into one texture's channels.
async function loadGrain(THREE) {
  const N = 512, image = new Image(), data = new Uint8Array(N * N * 4).fill(128);
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  try {
    image.src = GRAIN;
    await image.decode();
    const flat = document.createElement('canvas');
    flat.width = N; flat.height = N * 3;
    const pen = flat.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const seen = pen.getImageData(0, 0, N, N * 3).data;
    for (let k = 0; k < N * N; k++) for (let row = 0; row < 3; row++) data[k * 4 + row] = seen[(k + row * N * N) * 4];
  } catch { /* the paint alone still looks right */ }
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/* ---------- the scene ---------- */

/* ---------- the Christmas tree on the summit ---------- */
const TREE = { x: -9, z: 21, tall: 60, wide: 19 };
// One mesh for boughs, trunk, baubles and star, in world space. aTree: what it is (0 bough, 1 trunk, 2 bauble, 3 star), how far out along the bough, how far from its rib, and a tone. A bough's tint holds its length.
function buildTree(THREE, foot) {
  let seed = 25122026;
  const dice = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 48271 % 2147483647) / 2147483647);
  const { tall, wide } = TREE, places = [], normals = [], marks = [], tints = [], index = [], lamps = [];
  const reach = up => wide * Math.pow(Math.max(1 - up, 0), 0.86) + 0.9;
  const point = (p, n, mark, tint = [1, 1, 1]) => { places.push(TREE.x + p[0], foot + p[1], TREE.z + p[2]); normals.push(...n); marks.push(...mark); tints.push(...tint); return places.length / 3 - 1; };
  const solid = (shape, at, size, mark, tint) => {
    const p = shape.attributes.position, n = shape.attributes.normal, from = places.length / 3;
    for (let k = 0; k < p.count; k++) point([at[0] + p.getX(k) * size, at[1] + p.getY(k) * size, at[2] + p.getZ(k) * size], [n.getX(k), n.getY(k), n.getZ(k)], mark, tint);
    for (let k = 0; k < (shape.index?.count ?? p.count); k++) index.push(from + (shape.index ? shape.index.getX(k) : k));
  };
  // Trunk, and a dark heart so nothing shows through.
  solid(new THREE.CylinderGeometry(1.1, 2.1, 12, 9, 1, true), [0, 4, 0], 1, [1, 0, 0, 0.5]);
  for (const [low, high] of [[0.05, 0.5], [0.42, 0.95]]) solid(new THREE.CylinderGeometry(reach(high) * 0.25, reach(low) * 0.58, (high - low) * tall, 12, 1, true), [0, (low + high) / 2 * tall, 0], 1, [0, 0.12, 0, 0.2], [6, 1, 1]);
  solid(new THREE.CylinderGeometry(0.16, 1.5, 8.5, 9, 1, true), [0, tall - 3.6, 0], 1, [0, 0.75, 0, 0.6], [6, 1, 1]); // the leading shoot, up to the star

  const LAYERS = 18, balls = [[0.62, 0.035, 0.035], [0.80, 0.47, 0.10], [0.62, 0.035, 0.035], [0.10, 0.22, 0.55], [0.72, 0.70, 0.74]];
  const glows = [[1.0, 0.62, 0.22], [1.0, 0.72, 0.36], [1.0, 0.22, 0.14], [1.0, 0.62, 0.22], [0.30, 0.62, 1.0], [0.35, 0.95, 0.42]];
  for (let layer = 0; layer < LAYERS; layer++) {
    const up = layer / LAYERS, y = tall * (0.115 + 0.90 * Math.pow(up, 0.94)), out = reach(up), count = Math.round(7 + 12 * (1 - up));
    for (let b = 0; b < count; b++) {
      const turn = (b + dice(-0.22, 0.22)) / count * Math.PI * 2 + layer * 2.4, long = out * dice(0.88, 1.12), tone = dice(), high = y + dice(-0.5, 0.5);
      const cos = Math.cos(turn), sin = Math.sin(turn), broad = Math.PI * 2 * out / count * 0.78, STEPS = 14, rows = [];
      const along = s => [long * s, high - long * (0.16 * s + 0.36 * s * s - 0.10 * s ** 5)];
      for (let k = 0; k <= STEPS; k++) {
        const s = k / STEPS, [r, h] = along(s);
        // Broad at the shoulder, pointed at the tip, with a toothed edge.
        const half = broad * (k === STEPS ? 0 : (0.35 + 1.25 * s) * Math.pow(1 - s, 0.62) * (k % 2 ? 1.18 : 0.70)), sag = half * 0.42 + (k % 2 ? 0.25 : 0);
        rows.push([-1, 0, 1].map(side => {
          const w = side * half, p = [cos * r - sin * w, h - Math.abs(side) * sag, sin * r + cos * w];
          const n = new THREE.Vector3(cos * 0.62 - sin * side * 0.62, 0.62, sin * 0.62 + cos * side * 0.62).normalize();
          return point(p, n.toArray(), [0, s, w, tone], [long, 1, 1]);
        }));
      }
      for (let k = 0; k < STEPS; k++) for (const j of [0, 1]) index.push(rows[k][j], rows[k + 1][j], rows[k][j + 1], rows[k][j + 1], rows[k + 1][j], rows[k + 1][j + 1]);
      const hang = (s, drop, aside = 0) => { const [r, h] = along(s); return [cos * r - sin * aside, h - drop, sin * r + cos * aside]; };
      if (dice() < 0.36 && layer < LAYERS - 1) {
        const size = dice(0.75, 1.15) * (1 - up * 0.35);
        solid(new THREE.SphereGeometry(1, 14, 9), hang(0.93, size * 0.9), size, [2, 0, 0, dice()], balls[Math.floor(dice(0, balls.length))]);
      }
      for (const s of up < 0.7 ? [dice(0.5, 0.7), dice(0.85, 1)] : [dice(0.8, 1)]) {
        const p = hang(s, -0.35, dice(-0.3, 0.3) * broad * (1 - s));
        lamps.push([TREE.x + p[0], foot + p[1], TREE.z + p[2], ...glows[Math.floor(dice(0, glows.length))], dice(0.75, 1.1), Math.floor(dice(18, 60)) + dice()]);
      }
    }
  }
  // The star: five points, a ridge down each.
  const crown = tall + 1.6, R = 4.2;
  for (const face of [1, -1]) for (let k = 0; k < 10; k++) {
    const rim = n => { const a = n / 10 * Math.PI * 2, r = n % 2 ? R * 0.42 : R; return [Math.sin(a) * r * 0.707, crown + Math.cos(a) * r, -Math.sin(a) * r * 0.707]; };
    const tip = [face * 0.75, crown, face * 0.75], a = rim(k), b = rim(k + 1);
    const n = new THREE.Vector3(...a).sub(new THREE.Vector3(...tip)).cross(new THREE.Vector3(...b).sub(new THREE.Vector3(...tip))).normalize();
    if (n.x * face < 0) n.negate();
    index.push(...[tip, a, b].map(p => point(p, n.toArray(), [3, 0, 0, 1])));
  }
  lamps.push([TREE.x, foot + crown, TREE.z, 1.0, 0.66, 0.26, 7.5, 6.25]);

  const shape = new THREE.BufferGeometry(), put = (name, list, n) => shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), n));
  put('position', places, 3); put('normal', normals, 3); put('aTree', marks, 4); put('aTint', tints, 3);
  shape.setIndex(index); shape.computeBoundingSphere();
  const glow = new THREE.InstancedBufferGeometry();
  glow.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); glow.setIndex([0, 1, 2, 0, 2, 3]);
  const lamp = new Float32Array(lamps.flat()), sheet = new THREE.InstancedInterleavedBuffer(lamp, 8);
  glow.setAttribute('aSpot', new THREE.InterleavedBufferAttribute(sheet, 3, 0)); glow.setAttribute('aGlow', new THREE.InterleavedBufferAttribute(sheet, 3, 3)); glow.setAttribute('aLamp', new THREE.InterleavedBufferAttribute(sheet, 2, 6));
  glow.instanceCount = lamps.length;
  glow.boundingSphere = shape.boundingSphere;
  return { shape, glow, top: foot + tall + 6 };
}
const treeVertex = /* glsl */`
  attribute vec4 aTree;
  attribute vec3 aTint;
  varying vec3 vWorld, vN, vTint;
  varying vec4 vTree;
  void main() { vWorld = position; vN = normal; vTree = aTree; vTint = aTint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const treeFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uDetail;
  varying vec3 vWorld, vN, vTint;
  varying vec4 vTree;
  ${LIGHT}
  ${SOLID}
  ${SHADOWS}
  void main() {
    vec3 N = normalize(vN), look = normalize(vWorld - cameraPosition), c, glow = vec3(0.0);
    float facing = dot(N, SUN), sun = sunAt(vWorld, N * 0.5), open = 1.0;
    if (vTree.x < 0.5) {
      // Boughs: dark within, fresh at the tips, brushed outward in needles.
      // Needles sweep out and forward from the rib, in strokes of two sizes.
      float out_ = vTree.y, side = abs(vTree.z), sweep = out_ * vTint.x - side * 0.85;
      vec2 at = vec2(sweep, side * 0.22 + vTree.w * 9.0);
      float brush = texture2D(uDetail, at / vec2(4.2, 9.0)).g * 0.6 + texture2D(uDetail, at.yx / vec2(5.0, 1.9) + vTree.w).g * 0.4;
      brush = smoothstep(0.22, 0.78, brush);
      float dab = texture2D(uDetail, vWorld.xz / 23.0 + vWorld.y / 17.0).b;
      float fresh = smoothstep(0.15, 1.0, out_ + (brush - 0.5) * 0.9);
      c = mix(vec3(0.018, 0.055, 0.040), mix(vec3(0.060, 0.165, 0.070), vec3(0.150, 0.250, 0.075), dab), fresh);
      c *= (0.42 + 1.05 * brush) * (1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.22, side)));
      open = mix(0.30, 1.0, smoothstep(0.0, 0.8, out_)) * (0.72 + 0.28 * smoothstep(-0.2, 0.3, N.y));
      glow = c * SUNLIGHT * pow(max(dot(look, SUN), 0.0), 3.0) * sun * fresh * 0.55; // low sun through the needles
    } else if (vTree.x < 1.5) c = vec3(0.115, 0.075, 0.052) * (0.7 + 0.6 * texture2D(uDetail, vec2(vWorld.x + vWorld.z, vWorld.y * 0.25) / 7.0).g);
    else c = vTint;
    vec3 lit = c * (SUNLIGHT * max(facing, 0.0) * sun * 0.85 + skylight(N) * open) + glow, col;
    if (vTree.x > 2.5) col = vec3(1.0, 0.70, 0.27) * (0.62 + 0.55 * max(dot(N, -look), 0.0));       // the star shines by itself
    else {
      col = develop(lit);
      if (vTree.x > 1.5) col += sheen(look, N, 0.25 + 0.75 * sun) + vec3(1.0, 0.85, 0.65) * pow(max(dot(N, normalize(vec3(0.2, 0.75, -0.5) - look * 0.6)), 0.0), 40.0) * 0.55;
    }
    gl_FragColor = vec4(haze(col, vWorld - cameraPosition), SOLID);
  }
`;
const glowVertex = /* glsl */`
  attribute vec3 aSpot, aGlow;
  attribute vec2 aLamp; // size, and how often it twinkles
  uniform float uTime;
  varying vec2 vAt;
  varying vec3 vGlow;
  void main() {
    vec3 eye = (viewMatrix * vec4(aSpot, 1.0)).xyz;
    float far = length(eye), twinkle = 0.72 + 0.28 * sin(${(2 * Math.PI / LOOP).toFixed(6)} * floor(aLamp.y) * uTime + fract(aLamp.y) * 6.28318);
    float size = max(aLamp.x * 1.5, far * 0.0042);          // still a spark from across the water
    eye.xy += position.xy * size;
    eye.z += min(aLamp.x * 0.8, 1.2);                      // a little toward us, clear of the needles
    vAt = position.xy;
    vGlow = aGlow * twinkle * mix(1.0, 0.55, smoothstep(250.0, 900.0, far));
    gl_Position = projectionMatrix * vec4(eye, 1.0);
  }
`;
const glowFragment = /* glsl */`
  precision highp float;
  varying vec2 vAt;
  varying vec3 vGlow;
  void main() {
    float d = length(vAt), halo = pow(max(1.0 - d, 0.0), 2.6), core = 1.0 - smoothstep(0.10, 0.26, d);
    gl_FragColor = vec4(vGlow * halo * 0.75 + (vGlow * 0.5 + 0.5) * core * 0.85, 1.0);
  }
`;

/* Sharpness: as many pixels as the phone can draw at 60 frames a second.
   A page can only see late frames, not spare time, so it climbs in small steps while every frame is on time, and steps back the moment they are not.
   The level that failed is then left alone for a while, longer each time it fails again. */
function makeTuner(most, least = 1) {
  const UP = 1.08, DOWN = 0.87, WARM = 2500, CALM = 1000, SETTLE = 5, WATCH = 30;
  let now = 0, period = 1000 / 60, ratio = Math.min(most, 2), skip = 0, gaps = [], calm = 0;
  let wall = Infinity, retry = 0, wait = 8000, climbed = -Infinity, before = ratio, failed = 0;
  let recheck = Infinity, patience = 30000, held = 0; // while settling for 30: when to try for 60 again
  const set = next => { ratio = Math.min(Math.max(next, least), most); skip = SETTLE; gaps = []; calm = 0; return ratio; };
  return {
    get ratio() { return ratio; },
    late: gap => gap > period * 1.35,
    // The view is a different one now, so what failed there may work here.
    elsewhere() { retry = Math.min(retry, failed + 10000); wait = 8000; },
    rest() { gaps = []; calm = 0; skip = SETTLE; },
    frame(gap) { // milliseconds since the last frame; returns the ratio to draw at
      if (gap > 250) { this.rest(); return ratio; }
      now += gap;
      if (now < WARM || skip-- > 0) return ratio; // loading and resizing make frames late too
      gaps.push(gap); if (gaps.length > WATCH) gaps.shift();
      if (held) { // a short look at whether 60 is possible after all, with the fewest pixels
        if (gaps.length < 12) return ratio;
        const back = held; held = 0;
        if (gaps.filter(g => g < period * 0.75).length >= 9) { period = 1000 / 60; recheck = Infinity; patience = 30000; wall = Infinity; return set(least); }
        patience = Math.min(patience * 2, 240000); recheck = now + patience;
        return set(back);
      }
      if (now > recheck) { held = ratio; return set(least); }
      const late = gaps.filter(this.late).length;
      if (late >= 3) {
        if (ratio <= least) {
          // Slow and even with the fewest pixels: the phone is limiting the page (Low Power Mode gives 30), so aim for that instead.
          const sorted = [...gaps].sort((a, b) => a - b), middle = sorted[sorted.length >> 1];
          if (gaps.length === WATCH && middle < 36 && sorted[26] - sorted[3] < 4) { period = middle; recheck = now + patience; wall = Infinity; wait = 8000; gaps = []; }
          return ratio;
        }
        const probing = now - climbed < 2500;
        if (ratio >= wall * 0.999) wait = Math.min(wait * 2, 60000); else wait = 8000;
        wall = ratio; failed = now; retry = now + wait;
        climbed = -Infinity;
        return set(probing ? before : ratio * DOWN);
      }
      if (gaps.length === WATCH && Math.max(...gaps) < period * 0.75 && period > 17) { period = 1000 / 60; recheck = Infinity; this.rest(); return ratio; } // the limit was lifted
      calm = late ? 0 : calm + gap;
      if (calm < CALM || ratio >= most) return ratio;
      let next = Math.min(ratio * UP, most);
      if (next >= wall * 0.999) { if (now < retry) return ratio; next = Math.min(next, Math.max(wall, ratio * 1.02)); }
      if (next < ratio * 1.015 && next < most) return ratio;
      before = ratio; climbed = now;
      return set(next);
    },
  };
}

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
  const paint = sheet(PAINT, THREE.ClampToEdgeWrapping), shade = sheet(PAINT / 2, THREE.ClampToEdgeWrapping, { anisotropy: 2 }), clouds = sheet(CLOUDS, THREE.ClampToEdgeWrapping, { anisotropy: 1 }), waves = sheet(WAVES, THREE.RepeatWrapping);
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
    uFarSun: { value: new THREE.Matrix4() }, uNearSun: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uDrift: { value: 0 }, uTiles: { value: 0 }, uSize: { value: new THREE.Vector2() },
    uLand: { value: island.map }, uBend: { value: island.bend }, uShore: { value: island.shore }, uDetail: { value: buildDetail(THREE) }, uGrain: { value: await loadGrain(THREE) }, uPaint: { value: paint.texture },
    uClouds: { value: clouds.texture }, uWaves: { value: waves.texture }, uMirror: { value: mirror.texture } };
  const material = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
  const add = (to, mesh, order = 0) => { mesh.frustumCulled = false; mesh.renderOrder = order; to.add(mesh); return mesh; };

  const scene = new THREE.Scene(), reflected = new THREE.Scene();
  /* Stones, stamped from nine shapes. Each frame only the sections in view are handed over. */
  const PLOT = 55, pose = new THREE.Object3D(), frustum = new THREE.Frustum(), onScreen = new THREE.Matrix4();
  const shapes = unpackRocks(THREE), plots = new Map();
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
        pose.scale.setScalar(m.size);
        pose.updateMatrix();
        const placing = pose.matrix.clone();
        placed[kind].push(placing);
        const box = shape.boundingBox.clone().applyMatrix4(pose.matrix);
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
      const now = seen.map(p => p.spans[0].join() + p.spans[7].join() + p.spans[8].join() + p.box.min.x).join();
      if (now === shown) return;
      shown = now;
      meshes.forEach((mesh, kind) => {
        let n = 0;
        for (const { spans: { [kind]: [from, to] } } of seen) { mesh.instanceMatrix.array.set(allStones[kind].subarray(from * 16, to * 16), n * 16); n += to - from; }
        mesh.count = n;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
      });
    };
  }
  const stoneMaterial = material(stoneVertex, stoneFragment);
  const cullStones = standStones(scene, stoneMaterial), cullReflected = standStones(reflected, material(stoneVertex, stoneFragment, { defines: { MIRROR: 1 } }));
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

  // The ground in square plots, so those out of view are skipped, leaving out whatever can never be seen.
  function layGround(to, whole, look, unseen, plot, order) {
    const p = whole.attributes.position, index = whole.index.array, parts = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const three = [index[i], index[i + 1], index[i + 2]];
      if (three.every(v => unseen(p.getY(v)))) continue;
      const key = Math.floor(p.getX(three[0]) / plot) + ',' + Math.floor(p.getZ(three[0]) / plot);
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push(...three);
    }
    for (const list of parts.values()) {
      const part = new THREE.BufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3();
      part.setAttribute('position', p);
      part.setIndex(list);
      for (const k of list) box.expandByPoint(v.fromBufferAttribute(p, k));
      part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      add(to, new THREE.Mesh(part, look), order).frustumCulled = true;
    }
  }
  layGround(scene, island.ground, material(groundVertex, groundFragment), () => false, 140, 1);
  layGround(reflected, island.far, material(groundVertex, groundFragment, { defines: { MIRROR: 1 } }), y => y < -0.05, 280, 0);

  // The island as the sun sees it.
  const casters = new THREE.Scene(), caster = new THREE.ShaderMaterial({ vertexShader: casterVertex, fragmentShader: casterFragment, side: THREE.DoubleSide });
  const cullCasters = standStones(casters, caster), sunEye = new THREE.OrthographicCamera(-430, 430, 100, -45, 10, 1200), focus = new THREE.Vector3();
  layGround(casters, island.ground, caster, y => y < -8, 140, 0);
  sunEye.position.set(...SUNWARD).normalize().multiplyScalar(600);
  sunEye.lookAt(0, 0, 0);
  sunEye.updateMatrixWorld();
  let nearAt = '';

  // The Christmas tree: boughs, baubles, a star, and lights that twinkle.
  const tree = buildTree(THREE, island.landAt(TREE.x, TREE.z) - 0.6);
  const treeMaterial = more => material(treeVertex, treeFragment, more);
  add(scene, new THREE.Mesh(tree.shape, treeMaterial())).frustumCulled = true;
  add(reflected, new THREE.Mesh(tree.shape, treeMaterial({ defines: { MIRROR: 1 } }))).frustumCulled = true;
  add(casters, new THREE.Mesh(tree.shape, caster)).frustumCulled = true;
  add(scene, new THREE.Mesh(tree.glow, material(glowVertex, glowFragment, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), 4).frustumCulled = true;
  function castShadows(map, matrix, left, right, top, bottom) {
    Object.assign(sunEye, { left, right, top, bottom });
    sunEye.updateProjectionMatrix();
    matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sunEye.projectionMatrix).multiply(sunEye.matrixWorldInverse);
    cullCasters(sunEye);
    renderer.setClearColor(0xffffff, 1); // nothing there: as far as can be
    renderer.setRenderTarget(map); renderer.render(casters, sunEye); renderer.setRenderTarget(null);
  }
  // Keep the fine map just ahead of the eye. Sun and stones hold still, so it is redrawn only when we have moved on.
  function followShadows() {
    camera.getWorldDirection(focus);
    const level = Math.max(Math.hypot(focus.x, focus.z), 0.2), { x, y, z } = camera.position;
    focus.set(x + focus.x / level * 55, 0, z + focus.z / level * 55);
    focus.y = Math.max(island.landAt(focus.x, focus.z), island.landAt(x, z), 0) + 8;
    focus.applyMatrix4(sunEye.matrixWorldInverse);
    const cx = Math.round(focus.x / 10) * 10, cy = Math.round(focus.y / 10) * 10, now = cx + ',' + cy;
    if (now === nearAt) return;
    nearAt = now;
    castShadows(nearMap, uniforms.uNearSun, cx - NEAR_W / 2, cx + NEAR_W / 2, cy + NEAR_H / 2, cy - NEAR_H / 2);
  }

  // The sky sits at the far plane and is drawn last, so nothing hidden is ever shaded.
  add(scene, new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), material(
    'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    domeFragment, { depthWrite: false })), 2);
  add(scene, new THREE.Mesh(new THREE.CircleGeometry(REACH, 64).rotateX(-Math.PI / 2).translate(0, 0.1, 0), material(waterVertex, waterFragment, { transparent: true, depthWrite: false })), 3);

  // Rain: a box of fine streaks that travels with the eye, though each drop falls straight through the world.
  const DROPS = 3600, BOX = [130, 90, 130], drops = new Float32Array(DROPS * 6 * 3), ends = new Float32Array(DROPS * 6 * 2);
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
    varying float vShow, vSide, vGold;
    ${LIGHT}
    void main() {
      vec3 box = vec3(${BOX});
      float pace = 50.0 + floor(position.x * 5.0) * 4.0; // whole trips per loop, so it never jumps
      vec3 p = position * box - vec3(0.10, 1.0, 0.04) * box * vec3(0.0, 1.0, 0.0) * fract(uTime / ${LOOP}.0 * pace);
      p = mod(p - cameraPosition, box) - box * 0.5;
      float deep = length(p);
      vec3 low = p + cameraPosition, high = low + vec3(0.16, 1.0, 0.07) * (1.0 + 1.1 * position.z);
      vec4 a = projectionMatrix * viewMatrix * vec4(low, 1.0), b = projectionMatrix * viewMatrix * vec4(high, 1.0);
      vec2 run = normalize((b.xy / b.w - a.xy / a.w) * uSize + 1e-4);
      vec4 at = mix(a, b, aEnd.x);
      float wide = max(0.026 * projectionMatrix[1][1] * uSize.y * 0.5 / max(at.w, 1.0), 0.62); // never thinner than a pixel can show
      at.xy += vec2(-run.y, run.x) * aEnd.y * wide / uSize * 2.0 * at.w;
      vShow = smoothstep(10.0, 24.0, deep) * (1.0 - smoothstep(38.0, 64.0, deep)) * (1.0 - 0.6 * aEnd.x);
      if (a.w < 1.0 || b.w < 1.0) at = vec4(2.0, 2.0, 2.0, 1.0);
      vSide = aEnd.y;
      vGold = pow(sunward(p), 4.0);
      gl_Position = at;
    }`, `
    precision highp float;
    varying float vShow, vSide, vGold;
    void main() { gl_FragColor = vec4(mix(vec3(0.80, 0.86, 0.93), vec3(1.0, 0.84, 0.60), vGold), vShow * (1.0 - vSide * vSide) * mix(0.30, 0.46, vGold)); }`,
    { transparent: true, depthWrite: false })), 4);

  /* Paint everything that only needs painting once. */
  function paintAll() {
    const flat = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2);
    const stamp = (target, fragmentShader) => {
      const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false });
      add(s, new THREE.Mesh(quad, m));
      renderer.setRenderTarget(target); renderer.render(s, flat); m.dispose();
    };
    stamp(clouds, cloudPainting);
    stamp(waves, wavePainting);

    castShadows(farMap, uniforms.uFarSun, -430, 430, 128, -45);
    nearAt = '';
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial({
      uniforms: { uLand: uniforms.uLand, uLit: { value: 1 } },
      vertexShader: `varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = vec4(position.xz / ${HALF}.0, 0.0, 1.0); }`,
      fragmentShader: islandPainting, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
    add(s, new THREE.Mesh(island.ground, m));
    renderer.setRenderTarget(paint); renderer.render(s, flat);
    m.uniforms.uLit.value = 0;
    renderer.setRenderTarget(shade); renderer.render(s, flat);
    renderer.setRenderTarget(null);
    m.dispose(); quad.dispose();
  }
  paintAll();

  /* Drawing. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = saved?.paused ?? calm.matches, time = saved?.time ?? 8, drift = 0, last = null, frame = 0;
  const tuner = makeTuner(Math.max(devicePixelRatio, 1)), judged = { place: new THREE.Vector3(), facing: 0, tilt: 0 };
  let sharp = tuner.ratio;

  const upsideDown = new THREE.PerspectiveCamera(), flipY = new THREE.Matrix4().makeScale(1, -1, 1);
  upsideDown.matrixAutoUpdate = upsideDown.matrixWorldAutoUpdate = false;
  function drawReflection() {
    camera.updateMatrixWorld();
    upsideDown.projectionMatrix.copy(camera.projectionMatrix);
    upsideDown.matrixWorldInverse.copy(camera.matrixWorldInverse).multiply(flipY);
    upsideDown.matrixWorld.copy(upsideDown.matrixWorldInverse).invert();
    cullReflected(upsideDown, reflects);
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0, 0);
    renderer.render(reflected, upsideDown);
    renderer.setRenderTarget(null);
  }

  /* Flying. Left stick: move. Right stick: height and turn. Motion: lean the phone to move and turn. Let go and we hover. */
  const sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }, keys = new Set();
  const input = { ahead: 0, side: 0, rise: 0, turn: 0 }; // eased, each -1 to 1
  const speed = new THREE.Vector3(), wish = new THREE.Vector3(), facing = new THREE.Euler(0, 0, 0, 'YXZ');
  let flying = false, turnRate = 0;
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt), clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // The lowest we may be: skimming turf, water, column tops and fallen stones.
  const SKIM = 2.6;
  const under = (x, z) => Math.max(island.surface(x, z), island.surface(x + 5, z), island.surface(x - 5, z), island.surface(x, z + 5), island.surface(x, z - 5), 0);
  const treeFoot = tree.top - TREE.tall - 6, roomAt = (g, y) => g.cone ? 4.5 + (TREE.wide + 2.5) * clamp(1 - (y - treeFoot) / TREE.tall, 0.06, 1) : g.wide;
  // Standing stones are solid: we go round them, or over the top. Fallen ones we lift over.
  const standing = island.groups.map(g => ({ x: g.x, z: g.z, top: g.top, wide: g.size * girth[g.kind] + 5.5 }));
  standing.push({ x: TREE.x, z: TREE.z, top: tree.top, cone: true });
  const fallen = island.monoliths.filter(m => m.kind === 5 || m.kind === 6).map(m => ({ x: m.x, z: m.z, top: m.top, wide: m.size * girth[m.kind] + 4 }));
  function floorAt(x, z) {
    let floor = under(x, z);
    for (const m of fallen) if (Math.hypot(x - m.x, z - m.z) < m.wide) floor = Math.max(floor, m.top);
    for (const g of standing) if (camera.position.y > g.top && Math.hypot(x - g.x, z - g.z) < roomAt(g, g.top)) floor = Math.max(floor, g.top);
    return floor + SKIM;
  }
  function goRound(p) {
    for (const g of standing) {
      const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 0.01, wide = roomAt(g, p.y);
      if (d >= wide || p.y > g.top + 0.5) continue;
      p.x = g.x + dx / d * wide; p.z = g.z + dz / d * wide;
      const into = (speed.x * dx + speed.z * dz) / d;
      if (into < 0) { speed.x -= dx / d * into; speed.z -= dz / d * into; } // slide along it
    }
  }

  const inUse = () => tilt === 'on' || keys.size > 0 || Object.values(sticks).some(s => s.x || s.y);
  // The higher we are, the more we look down; skimming, we look ahead.
  const gaze = y => -0.05 - 0.12 * clamp((y - 5) / 80, 0, 1) - 0.42 * clamp((y - 90) / 330, 0, 1);
  function takeOff() {
    if (!flying) { flying = true; turnRate = 0; speed.set(0, 0, 0); last = null; }
    draw();
  }
  function land() { flying = false; for (const k in input) input[k] = 0; }

  /* The gimbal. The body flies, banks and turns; the camera hangs beneath it, always faces the nose, and tilts.
     The tilt is held level with the world once aimed (null: look as the drone does). */
  const gimbal = { spin: 0, pitch: 0, toPitch: null, zoom: 1, toZoom: 1, busy: false }, view = new THREE.Euler(0, 0, 0, 'YXZ');
  const DOWN = -1.5, UP = 1.05;
  let ridges = '';
  function point() {
    view.set(clamp(gimbal.pitch, DOWN, UP), facing.y, facing.z * (gimbal.toPitch === null ? 1 : 0.35));
    camera.quaternion.setFromEuler(view);
    if (camera.zoom !== gimbal.zoom) { camera.zoom = gimbal.zoom; camera.updateProjectionMatrix(); }
    const rolled = (-gimbal.pitch / GEAR).toFixed(1) + 'px', level = ((facing.x - gimbal.pitch) / GEAR).toFixed(1) + 'px';
    if (rolled + level !== ridges) {
      ridges = rolled + level;
      $('wheel').style.setProperty('--roll', rolled);
      $('wheel').style.setProperty('--level', level); // the blue line: in the middle when the camera is centred
    }
  }
  function steady(dt) { // small motors, quick and smooth
    const g = gimbal;
    if (g.spin) { // the wheel, flicked, runs on and slows
      aim(g.spin * dt);
      g.spin *= Math.exp(-6 * dt);
      if (Math.abs(g.spin) < 12 || g.toPitch === UP || g.toPitch === DOWN) g.spin = 0;
    }
    const pitch = g.toPitch ?? facing.x, k = ease(14, dt);
    g.pitch = g.toPitch === null && !g.busy ? pitch : g.pitch + (pitch - g.pitch) * k;
    g.zoom += (g.toZoom - g.zoom) * k;
    if (g.busy && !g.spin && Math.abs(pitch - g.pitch) < 0.0005 && Math.abs(g.toZoom - g.zoom) < 0.001) {
      g.busy = false; g.pitch = pitch; g.zoom = g.toZoom;
    }
    point();
  }
  const GEAR = 0.0075; // radians for each pixel the wheel rolls
  function aim(up) { // in pixels
    if (!up) return;
    const g = gimbal, turn = GEAR / g.toZoom;
    g.toPitch = clamp((g.toPitch ?? g.pitch) + up * turn, DOWN, UP);
    g.busy = true; draw();
  }
  function lens(times) { gimbal.toZoom = clamp(gimbal.toZoom * times, 1, 5); gimbal.busy = true; draw(); }
  function center() {
    const g = gimbal;
    g.spin = 0; g.toPitch = null; g.toZoom = 1; g.busy = true; draw();
  }
  const fingers = new Map();
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    if (e.button || fingers.size > 1) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ }
  });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], now = { x: e.clientX, y: e.clientY };
    if (other) lens(Math.max(Math.hypot(now.x - other.x, now.y - other.y), 20) / Math.max(Math.hypot(was.x - other.x, was.y - other.y), 20));
    fingers.set(e.pointerId, now);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); lens(Math.exp(-clamp(e.deltaY, -60, 60) * 0.004)); }, { passive: false });

  // The tilt wheel: roll it up to look up. Flick it and it runs on. Tap it twice to centre the camera.
  let grip = null, tapped = -Infinity;
  $('wheel').addEventListener('pointerdown', e => {
    if (grip || e.button) return;
    grip = { id: e.pointerId, y: e.clientY, at: e.timeStamp, pace: 0, from: e.clientY, since: e.timeStamp, far: 0 };
    gimbal.spin = 0;
    try { $('wheel').setPointerCapture(e.pointerId); } catch { /* it may already be gone */ }
  });
  $('wheel').addEventListener('pointermove', e => {
    if (grip?.id !== e.pointerId) return;
    const up = grip.y - e.clientY, gap = Math.max(e.timeStamp - grip.at, 1) / 1000;
    grip.pace += (up / gap - grip.pace) * Math.min(gap / 0.04, 1);
    grip.far = Math.max(grip.far, Math.abs(e.clientY - grip.from));
    grip.y = e.clientY; grip.at = e.timeStamp;
    aim(up);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('wheel').addEventListener(type, e => {
    if (grip?.id !== e.pointerId) return;
    const tap = type === 'pointerup' && grip.far < 10 && e.timeStamp - grip.since < 300;
    if (tap && e.timeStamp - tapped < 450) { center(); tapped = -Infinity; }
    else if (tap) tapped = e.timeStamp;
    else tapped = -Infinity;
    if (!tap && type === 'pointerup' && e.timeStamp - grip.at < 60 && Math.abs(grip.pace) > 80) { gimbal.spin = clamp(grip.pace, -900, 900); gimbal.busy = true; draw(); }
    grip = null;
  });

  function fly(dt) {
    const phone = readTilt(), soft = v => Math.sign(v) * Math.min(Math.abs(v), 1) ** 1.5, key = (more, less) => keys.has(more) - keys.has(less);
    const want = {
      ahead: sticks.left.y + (phone ? -phone.y : 0) + key('KeyW', 'KeyS'),
      side: sticks.left.x + key('KeyD', 'KeyA'),
      rise: sticks.right.y + key('ArrowUp', 'ArrowDown'),
      turn: sticks.right.x + (phone ? phone.x : 0) + key('ArrowRight', 'ArrowLeft') };
    for (const k in input) input[k] += (soft(want[k]) - input[k]) * ease(9, dt);
    const { ahead, side, rise, turn } = input, p = camera.position;

    turnRate += (turn * 1.05 - turnRate) * ease(4.5, dt);
    facing.y -= turnRate * dt;
    facing.x += (gaze(p.y) + rise * 0.07 - ahead * 0.07 - facing.x) * ease(2.2, dt);
    facing.z += ((calm.matches ? 0 : -side * 0.20 - turn * (0.10 + 0.22 * Math.max(ahead, 0))) - facing.z) * ease(3.5, dt);

    // Momentum lags the nose a little, so turns drift the way a drone's do.
    const sin = Math.sin(facing.y), cos = Math.cos(facing.y), low = clamp((p.y - under(p.x, p.z) - SKIM) / 45, 0, 1), pace = 0.42 + 0.58 * low; // slower and finer near the ground
    const go = ahead * (ahead > 0 ? 72 : 46) * pace, slip = side * 46 * pace;
    wish.set(-sin * go + cos * slip, rise * 40 * (0.45 + 0.55 * low), -cos * go - sin * slip);
    const out = Math.hypot(p.x, p.z), edge = clamp((1000 - out) / 200, 0, 1); // the story ends at the horizon, gently
    const away = (wish.x * p.x + wish.z * p.z) / Math.max(out, 1);
    if (away > 0) { wish.x -= p.x / out * away * (1 - edge); wish.z -= p.z / out * away * (1 - edge); }
    if (wish.y > 0) wish.y *= clamp((420 - p.y) / 60, 0, 1);
    const using = inUse();
    speed.lerp(wish, ease(using ? 2.6 : 3.4, dt));
    p.addScaledVector(speed, dt);

    goRound(p);
    let floor = 0;
    for (const soon of [0, 0.2, 0.45, 0.7, 0.95]) floor = Math.max(floor, floorAt(p.x + speed.x * soon, p.z + speed.z * soon));
    if (p.y < floor) { p.y += (floor - p.y) * ease(5, dt); speed.y = Math.max(speed.y, 0); }
    p.y = Math.max(p.y, floorAt(p.x, p.z) - 0.8);
    if (!using && speed.length() < 0.4 && Math.abs(facing.z) < 0.002 && Math.abs(facing.x - gaze(p.y)) < 0.01) { facing.z = 0; land(); }
  }

  /* Motion. The centre button asks the phone, then switches tilt on and off. The sticks always work. */
  let tiltNow = null, level = null, tilt = 'off', access = null, allowed = 'unknown', asking = false;
  const Turn = window.DeviceOrientationEvent, Move = window.DeviceMotionEvent;
  const canTilt = Boolean(Turn || Move) && matchMedia('(any-pointer: coarse)').matches;
  const asksFirst = Boolean(Turn?.requestPermission || Move?.requestPermission); // iPhone and iPad

  // Given which way is up in the phone's own axes, find the lean as the screen sees it, however it is held or turned.
  function lean(ux, uy, uz) {
    const turn = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
    tiltNow = { roll: -Math.asin(clamp(ux * Math.cos(turn) - uy * Math.sin(turn), -1, 1)), pitch: Math.atan2(ux * Math.sin(turn) + uy * Math.cos(turn), uz), turn };
    if (tilt === 'on' && (!level || level.turn !== turn)) level = tiltNow; // the phone was turned round: start level again
  }
  let turnHeard = false, gravity = null;
  function onTurn(e) {
    if (e.beta === null || e.gamma === null) return;
    turnHeard = true;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    lean(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g));
  }
  // The second sensor: gravity itself. Used only while the first stays silent.
  function onMove(e) {
    const a = e.accelerationIncludingGravity;
    if (turnHeard || !a || a.x === null || !(Math.hypot(a.x, a.y, a.z) > 1)) return;
    const size = Math.hypot(a.x, a.y, a.z) * (asksFirst ? -1 : 1), now = [a.x / size, a.y / size, a.z / size]; // Apple points it the other way
    gravity = gravity ? gravity.map((v, k) => v + (now[k] - v) * 0.25) : now;
    const whole = Math.hypot(...gravity) || 1;
    lean(gravity[0] / whole, gravity[1] / whole, gravity[2] / whole);
  }
  function listen() {
    window.addEventListener('deviceorientation', onTurn);
    window.addEventListener('devicemotion', onMove);
  }
  function readTilt() {
    if (tilt !== 'on' || !tiltNow || !level) return null;
    const shape = a => { const d = Math.atan2(Math.sin(a), Math.cos(a)); return clamp(Math.sign(d) * Math.max(Math.abs(d) - 0.05, 0) / 0.38, -1, 1); };
    return { x: shape(tiltNow.roll - level.roll), y: shape(tiltNow.pitch - level.pitch) };
  }
  function setTilt(state) {
    tilt = state;
    shown.tilting = state === 'on'; refresh();
    level = tiltNow; // however the phone is being held right now counts as level
    $('motion').setAttribute('aria-pressed', String(state === 'on'));
    $('motion').textContent = 'Motion';
    $('motion').hidden = !canTilt;
    $('status').textContent = hint();
    if (state === 'on') { tell(''); takeOff(); }
  }
  // A message holds the controls up long enough to read it.
  let reading = 0;
  function tell(text) {
    clearTimeout(reading);
    $('note').textContent = text; $('note').hidden = !text;
    if (text) reading = setTimeout(tell, 9000, '');
    refresh();
  }

  // Apple shows its question only if we ask in the very instant of the tap, so nothing may come before this.
  function askPhone() {
    listen();
    // Gravity needs fewer sensors shared with the page than orientation does, so one may be granted without the other.
    return Promise.allSettled([Move, Turn].filter(kind => kind?.requestPermission).map(kind => kind.requestPermission()));
  }
  async function readAccess() {
    try { allowed = access ? await access.state('motion') : 'none'; } catch { allowed = 'unknown'; }
  }
  const settled = () => /^(granted|none|unknown|unavailable|denied)$/.test(allowed);
  async function enableMotion() {
    if (asking) return;
    asking = true;
    $('motion').disabled = true;
    let reply = 'granted', trouble = '';
    try {
      // Two gates: Claude's own (once; allowing it reloads the page), then the phone's.
      if (access && !settled()) {
        tell('Choose Allow to let this page feel the phone move.');
        await access.request(['motion']);
        await readAccess();
      }
      tell('Waiting for the phone…');
      const replies = await askPhone();
      if (replies.length && !replies.some(r => r.value === 'granted')) {
        reply = replies.some(r => r.value === 'denied') ? 'denied' : 'refused';
        trouble = replies.find(r => r.reason)?.reason?.name ?? '';
      }
    } catch (error) { reply = 'refused'; trouble = error?.name || 'error'; }
    if (reply === 'granted') for (let n = 0; n < 30 && !tiltNow; n++) await new Promise(done => setTimeout(done, 100));
    asking = false;
    $('motion').disabled = false;
    if (tiltNow) return setTilt('on');
    const details = ` (${[allowed, reply, trouble].filter(Boolean).join(' · ')})`;
    if (allowed === 'unavailable') tell('The Claude app keeps motion from pages. Open this page in Safari and tap Motion there. The sticks work everywhere.' + details);
    else if (allowed === 'denied') tell('Motion is turned off for this page. Allow it for this page, then reload.' + details);
    else if (reply === 'denied') tell('The phone said no. Close this tab, open the page again, and choose Allow.' + details);
    else if (reply === 'refused') { $('motion').textContent = 'Tap again'; tell('One more tap, so the phone can ask you.' + details); }
    else tell('Allowed, but the phone is sending no movement. iOS 26.0 and 26.1 have a fault that does this; updating to 26.2 or later should cure it.' + details);
  }
  $('motion').onclick = () => { if (tilt === 'on') setTilt('off'); else if (tiltNow) setTilt('on'); else enableMotion(); };
  if (!asksFirst) listen(); // other phones need no question
  (async () => {
    try { access = await window.claude?.use?.('permissions') ?? null; } catch { access = null; }
    await readAccess();
  })();

  /* Two thumbs, tracked separately. A stick is centred wherever the thumb lands on it. */
  const grips = new Map();
  for (const side of ['left', 'right']) {
    const pad = $(side), knob = pad.firstElementChild, stick = sticks[side];
    const set = (x, y) => {
      stick.x = x; stick.y = y;
      knob.style.transform = `translate(${(x * 100).toFixed(1)}%, ${(-y * 100).toFixed(1)}%)`;
    };
    const release = e => { if (grips.get(side)?.id === e.pointerId) { grips.delete(side); pad.classList.remove('live'); set(0, 0); draw(); } };
    pad.addEventListener('pointerdown', e => {
      if (grips.has(side) || e.button) return;
      e.preventDefault();
      grips.set(side, { id: e.pointerId, x: e.clientX, y: e.clientY });
      try { pad.setPointerCapture(e.pointerId); } catch { /* still works inside the pad */ }
      pad.classList.add('live');
      if (!asking) tell('');
    });
    pad.addEventListener('pointermove', e => {
      const grip = grips.get(side);
      if (grip?.id !== e.pointerId) return;
      const dx = e.clientX - grip.x, dy = grip.y - e.clientY, far = Math.hypot(dx, dy), reach = pad.clientWidth * 0.36, slack = 4;
      const push = far > slack ? Math.min((far - slack) / reach, 1) / far : 0;
      set(dx * push, dy * push);
      if (push) takeOff();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, release);
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.letGo = () => { grips.delete(side); pad.classList.remove('live'); set(0, 0); };
  }
  const flightKeys = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
  window.addEventListener('keydown', e => {
    if (!flightKeys.test(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); keys.add(e.code); takeOff();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  const letGo = () => { keys.clear(); $('left').letGo(); $('right').letGo(); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (tilt === 'on') setTilt('off'); } });

  function render(now) {
    frame = 0;
    const running = !paused || flying || gimbal.busy;
    rate(now, running);
    note(now, running);
    if (running && last !== null) {
      const gap = now - last, dt = Math.min(gap, 100) / 1000;
      if (!paused) {
        time = (time + dt) % LOOP;
        drift = (drift + dt * 0.0012) % (Math.PI * 2);
      }
      if (flying) fly(dt);
      if (flying || gimbal.busy) steady(dt);
      // As sharp as 60 frames a second allows.
      if (camera.position.distanceTo(judged.place) > 60 || Math.abs(facing.y - judged.facing) > 0.5 || Math.abs(gimbal.pitch - judged.tilt) > 0.3) {
        judged.place.copy(camera.position); judged.facing = facing.y; judged.tilt = gimbal.pitch;
        tuner.elsewhere();
      }
      if (tuner.frame(gap) !== sharp) { sharp = tuner.ratio; resize(); }
    }
    last = running ? now : null;
    uniforms.uTime.value = time;
    uniforms.uDrift.value = drift;
    const moving = flying || controls.update() || gimbal.busy;
    if (!flying) camera.position.y = Math.max(camera.position.y, floorAt(camera.position.x, camera.position.z) - 0.8);
    followShadows();
    drawReflection();
    cullStones(camera);
    renderer.render(scene, camera);
    if (!paused || moving || flying) draw();
  }
  // Frames per second, averaged over half a second or more. Just "log" when nothing is moving, as nothing is being drawn.
  let since = null, frames = 0;
  function rate(now, running) {
    if (!running || last === null) { since = now; frames = 0; if (!running) $('fps').textContent = 'log'; return; }
    frames++;
    if (now - since < 500) return;
    $('fps').textContent = `${Math.round(frames * 1000 / (now - since))} fps ${sharp.toFixed(1)}×${log.saved && log.logged < ENOUGH ? ' ·' : ''}`;
    since = now; frames = 0;
  }
  /* The speed log: six rows a minute, kept in this artifact's own database (collection "fps"), which only its owner can read.
     Each row averages the fps and the velocity over ten seconds of drawing, and says where the drone ended and what it faced.
     Pausing or leaving the page ends a row early, and ten minutes of rows end the log. A dot after the fps means the log is saving. */
  const SPELL = 10000, ENOUGH = 600000, ROW = ['time UTC', 'at s', 'over s', 'fps', 'pixel ratio', 'x', 'height', 'z', 'heading deg', 'tilt deg', 'velocity x', 'velocity up', 'velocity z', 'speed', 'slowest ms', 'late frames'];
  const log = { db: null, saved: false, busy: false, again: false, run: new Date().toISOString().replace(/[:.]/g, '-'), part: 0, rows: [], unsaved: 0, start: null, from: null, seen: null, frames: 0, sharp: 0, slowest: 0, late: 0, logged: 0, moved: new THREE.Vector3() };
  function note(now, running) {
    if (!running) return closeRow();
    if (log.from === null) { log.from = log.seen = now; return; }
    log.start ??= log.from;
    if (flying) log.moved.addScaledVector(speed, Math.min(now - log.seen, 100) / 1000);
    const gap = now - log.seen;
    log.sharp += sharp * gap; log.slowest = Math.max(log.slowest, gap); log.late += tuner.late(gap);
    log.frames++; log.seen = now;
    if (now - log.from >= SPELL) { closeRow(); log.from = now; }
  }
  function closeRow() {
    const spent = log.seen - log.from;
    if (log.from !== null && spent >= 2000 && log.logged < ENOUGH) {
      const p = camera.position, v = log.moved.multiplyScalar(1000 / spent), r = (n, places = 1) => +n.toFixed(places), degrees = 180 / Math.PI;
      log.rows.push([new Date(Date.now() - performance.now() + log.seen).toISOString().slice(0, 19) + 'Z', r((log.seen - log.start) / 1000), r(spent / 1000), r(log.frames * 1000 / spent), r(log.sharp / spent, 2), r(p.x), r(p.y), r(p.z),
        (Math.round(-facing.y * degrees) % 360 + 360) % 360, r(gimbal.pitch * degrees), r(v.x), r(v.y), r(v.z), r(v.length()), r(log.slowest), log.late]);
      log.logged += spent; log.unsaved++;
      save();
    }
    log.from = null; log.frames = log.sharp = log.slowest = log.late = 0; log.moved.set(0, 0, 0);
  }
  async function save() {
    if (!log.db || !log.unsaved) return;
    if (log.busy) { log.again = true; return; } // one at a time
    log.busy = true; log.unsaved = 0;
    const id = log.run + '-' + String(log.part).padStart(2, '0'), rows = log.rows.map(row => row.join(' '));
    if (log.rows.length >= 60) { log.part++; log.rows = []; }
    try {
      await log.db.doc('fps/' + id).set({ run: log.run, saved: new Date().toISOString(), columns: ROW.join(', '), rows, screen: `${canvas.clientWidth}x${canvas.clientHeight} at ${devicePixelRatio}`, device: navigator.userAgent });
      log.saved = true;
    } catch (e) { log.saved = false; console.warn('The speed log was not saved.', e); }
    log.busy = false;
    if (log.again) { log.again = false; save(); }
  }
  window.claude?.use?.('db').then(db => { log.db = db; save(); }, () => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeRow(); });
  addEventListener('pagehide', closeRow);
  // Tap the fps to read the log: newest visit first, times on this device's clock.
  const SHOWN = [['Time', 0], ['fps', 3], ['Resolution', 4, '×'], ['Slowest', 14, ' ms'], ['Late', 15], ['Speed', 13], ['Height', 6], ['Facing', 8, '°'], ['Tilt', 9, '°'], ['x', 5], ['z', 7], ['Velocity x', 10], ['up', 11], ['z', 12]];
  const make = (tag, text, ...inside) => { const e = document.createElement(tag); if (text) e.textContent = text; e.append(...inside); return e; };
  async function openLog() {
    const say = text => $('logs').replaceChildren(make('p', text));
    say('Reading the log…');
    $('log').showModal();
    if (!log.db) return say('The log can’t be reached from here. Open the page from your own Claude account.');
    let docs;
    try { docs = (await log.db.collection('fps').get()).docs.map(d => d.data()); }
    catch { return say('The log could not be read. Close this and try again.'); }
    const visits = new Map();
    for (const d of docs.sort((a, b) => a.saved < b.saved ? -1 : 1)) if (Array.isArray(d.rows)) visits.set(d.run, [...visits.get(d.run) ?? [], ...d.rows.map(row => String(row).split(' '))]);
    if (!visits.size) return say('Nothing logged yet. Fly for ten seconds and look again.');
    $('logs').replaceChildren(...[...visits.values()].reverse().flatMap(rows => [
      make('h2', new Date(rows[0][0]).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })),
      make('table', '', make('thead', '', make('tr', '', ...SHOWN.map(([name]) => make('th', name)))),
        make('tbody', '', ...rows.map(row => make('tr', '', ...SHOWN.map(([, at, unit = '']) => make('td', at ? (row[at] === undefined ? '–' : row[at] + unit) : new Date(row[0]).toLocaleTimeString()))))))]));
  }
  $('fps').onclick = openLog;
  $('logclose').onclick = () => $('log').close();
  function draw() { if (!frame && !document.hidden) frame = requestAnimationFrame(render); }
  document.addEventListener('visibilitychange', () => { last = null; tuner.rest(); draw(); });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setDrawingBufferSize(w, h, sharp);
    renderer.getDrawingBufferSize(uniforms.uSize.value);
    mirror.setSize(Math.ceil(uniforms.uSize.value.x / 2), Math.ceil(uniforms.uSize.value.y / 2));
    camera.aspect = w / h;
    camera.fov = w < h ? 56 : 42;
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(canvas);

  function reset() {
    if (flying) land();
    controls.target.set(-14, 34, -60);
    controls.faced.set(Infinity, 0, 0); // face it again, wherever we were looking
    camera.position.set(-352, 92, -452);
    controls.update();
    level = tiltNow;
    if (inUse()) takeOff();
    draw();
  }
  function hint() { return tilt === 'on' ? 'Tilt phone: fly, turn · Wheel: camera · Right: height' : 'Left: move · Wheel: tilt · Right: height, turn'; }
  function setPaused(on) {
    paused = on; last = null;
    $('pause').setAttribute('aria-pressed', String(on));
    $('pause').textContent = on ? 'Play' : 'Pause';
    draw();
  }
  function setTiles(on) {
    uniforms.uTiles.value = on ? 1 : 0;
    $('tiles').setAttribute('aria-pressed', String(on));
    draw();
  }
  $('pause').onclick = () => setPaused(!paused);
  $('tiles').onclick = () => setTiles(!uniforms.uTiles.value);
  $('reset').onclick = reset;
  calm.addEventListener('change', () => setPaused(calm.matches));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Graphics paused by the system…'); });
  canvas.addEventListener('webglcontextrestored', () => { paintAll(); $('status').textContent = hint(); draw(); shown.stuck = false; refresh(); });

  reset();
  if (saved?.story) { camera.position.fromArray(saved.story); if (saved.aim) controls.target.fromArray(saved.aim); controls.update(); }
  resize();
  setPaused(paused);
  setTiles(saved?.tiles ?? false);
  setTilt(tilt);
  for (const id of ['pause', 'tiles', 'reset', 'motion']) $(id).disabled = false;
  shown.stuck = false; refresh();
  /* rig */

  window.claude?.hot?.snapshot(() => ({ paused, time, tiles: Boolean(uniforms.uTiles.value), story: camera.position.toArray(), aim: camera.getWorldDirection(focus).multiplyScalar(100).add(camera.position).toArray() }));
}

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data);
