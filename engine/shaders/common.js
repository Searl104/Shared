/* ---------- shader pieces ---------- */

const SUNWARD = [0.718, 0.064, 0.696]; // low, in the gap between cloud and sea
const LIGHT0 = /* glsl */`
  const vec3 SUN = normalize(vec3(${SUNWARD}));
  const vec3 SUNLIGHT = vec3(3.10, 1.72, 0.74);
  vec3 skylight(vec3 n) { return mix(vec3(0.34, 0.33, 0.40), vec3(0.60, 0.67, 0.78), n.y * 0.5 + 0.5); }
  vec3 develop(vec3 c) { c = 1.0 - exp(-1.3 * c); return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.12); }
  float sunward(vec3 d) { return max(dot(normalize(d.xz + 1e-5), normalize(SUN.xz)), 0.0); }
  uniform vec2 uMist; // how thick, and how far round its loop
  vec3 mistColor(vec3 d) { return mix(vec3(0.60, 0.65, 0.715), vec3(1.0, 0.78, 0.52), pow(sunward(d), 4.0) * 0.85); }
  float banks(vec2 q) { // long soft banks, rolling in from every side
    float r = length(q), t = uMist.y;
    vec2 w = q + 34.0 * sin(q.yx * 0.013 + vec2(t, -t) + 1.3);
    float roll = sin(r * 0.034 + t * 3.0 + 2.2 * sin(w.x * 0.011 + 0.7) + 1.8 * sin(w.y * 0.014)), patch_ = sin(w.x * 0.021 - t * 2.0) * sin(w.y * 0.018 + t) + 0.45 * sin(w.x * 0.053 + w.y * 0.031 + t * 2.0);
    return clamp(0.52 + 0.30 * roll + 0.34 * patch_, 0.0, 1.3) * mix(0.75, 1.15, smoothstep(130.0, 420.0, r));
  }
  // Rain greys the distance, except toward the sun, where it glows. Mist lies under it.
  vec3 haze(vec3 c, vec3 fromEye) {
    float gold = pow(sunward(fromEye), 6.0), far = length(fromEye), top = max(cameraPosition.y, 0.0) / 13.0, foot = max(cameraPosition.y + fromEye.y, 0.0) / 13.0, drop = top - foot;
    float lies = abs(drop) < 0.01 ? exp(-foot) : (exp(-foot) - exp(-top)) / drop; // the mist met along the way, on average
    c = mix(c, mistColor(fromEye), (1.0 - exp(-uMist.x * lies * max(far - 14.0, 0.0) * (0.25 + 1.25 * banks(cameraPosition.xz + fromEye.xz)))) * 0.94);
    return mix(c, mix(vec3(0.50, 0.56, 0.64), vec3(0.98, 0.74, 0.47), gold), 1.0 - exp(-max(length(fromEye) - 160.0, 0.0) / mix(1900.0, 1500.0, gold)));
  }
  // What a wet face gives back: the dull sky at a glance, and the gold of the gap when it lies toward us.
  vec3 sheen(vec3 look, vec3 n, float sun) {
    float graze = pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 4.0);
    float glint = max(dot(reflect(look, n), SUN), 0.0);
    return vec3(0.40, 0.45, 0.53) * graze * 0.45 + vec3(1.0, 0.66, 0.32) * (pow(glint, 10.0) * 0.35 + pow(glint, 70.0) * 0.55) * (0.25 + 0.75 * graze) * sun;
  }
`;
// The same light, as it is at this hour.
const LIGHT = /* glsl */`
  uniform vec3 uKey, uKeyLight, uAmb, uGlint, uDisc, uLesser, uGreater, uSunNow; // the light that casts shadows just now and its colour; how bright the sky is; what glitters; and where each body stands
  uniform vec4 uHour; // how much it is day, how low and golden the sun, how far the cloud has opened, and 1 while the light is as it was painted
  #define SUN uKey
  #define SUNLIGHT uKeyLight
  vec3 skylight(vec3 n) { return mix(vec3(0.34, 0.33, 0.40), vec3(0.60, 0.67, 0.78), n.y * 0.5 + 0.5) * uAmb; }
  vec3 develop(vec3 c) { c = mix(dot(c, vec3(0.25, 0.60, 0.15)) * vec3(0.78, 0.98, 1.42), c, mix(0.42, 1.0, uHour.x)); c = 1.0 - exp(-1.3 * c); return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.12); }
  float sunward(vec3 d) { return max(dot(normalize(d.xz + 1e-5), normalize(uDisc.xz)), 0.0) * uHour.y; }
  uniform vec2 uMist; // how thick, and how far round its loop
  vec3 mistRaw(vec3 d) { return mix(vec3(0.60, 0.65, 0.715), vec3(1.0, 0.78, 0.52), pow(sunward(d), 4.0) * 0.85); }
  vec3 mistColor(vec3 d) { return mistRaw(d) * uAmb; }
  float banks(vec2 q) { // long soft banks, rolling in from every side
    float r = length(q), t = uMist.y;
    vec2 w = q + 34.0 * sin(q.yx * 0.013 + vec2(t, -t) + 1.3);
    float roll = sin(r * 0.034 + t * 3.0 + 2.2 * sin(w.x * 0.011 + 0.7) + 1.8 * sin(w.y * 0.014)), patch_ = sin(w.x * 0.021 - t * 2.0) * sin(w.y * 0.018 + t) + 0.45 * sin(w.x * 0.053 + w.y * 0.031 + t * 2.0);
    return clamp(0.52 + 0.30 * roll + 0.34 * patch_, 0.0, 1.3) * mix(0.75, 1.15, smoothstep(130.0, 420.0, r));
  }
  // Rain greys the distance, except toward the sun, where it glows. Mist lies under it.
  vec3 haze(vec3 c, vec3 fromEye) {
    float gold = pow(sunward(fromEye), 6.0), far = length(fromEye), top = max(cameraPosition.y, 0.0) / 13.0, foot = max(cameraPosition.y + fromEye.y, 0.0) / 13.0, drop = top - foot;
    float lies = abs(drop) < 0.01 ? exp(-foot) : (exp(-foot) - exp(-top)) / drop; // the mist met along the way, on average
    c = mix(c, mistColor(fromEye), (1.0 - exp(-uMist.x * lies * max(far - 14.0, 0.0) * (0.25 + 1.25 * banks(cameraPosition.xz + fromEye.xz)))) * 0.94);
    return mix(c, mix(vec3(0.50, 0.56, 0.64), vec3(0.98, 0.74, 0.47), gold) * uAmb, 1.0 - exp(-max(length(fromEye) - 160.0, 0.0) / mix(1900.0, 1500.0, gold)));
  }
  // What a wet face gives back: the dull sky at a glance, and the gold of the gap when it lies toward us.
  vec3 sheen(vec3 look, vec3 n, float sun) {
    float graze = pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 4.0);
    float glint = max(dot(reflect(look, n), SUN), 0.0);
    return vec3(0.40, 0.45, 0.53) * uAmb * graze * 0.45 + uGlint * (pow(glint, 10.0) * 0.35 + pow(glint, 70.0) * 0.55) * (0.25 + 0.75 * graze) * sun;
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
  uniform sampler2D uMoons; // both faces side by side: see moonPainting
  uniform vec4 uPhase; // the lesser's and the greater's size, then how much of each is lit
  uniform vec2 uShadow; // an eclipse: how much of the sun is covered, and how near the moon has come
  uniform vec3 uPole; // what the sky turns about
  uniform mat3 uStars;
  vec3 seen() { return normalize(uDisc - vec3(0.0, max(cameraPosition.y, 0.0) / ${REACH}.0, 0.0)); } // where the disc hangs: the sea has an edge, which sinks as we climb
  vec3 skyGradient(vec3 d, float s, float disc) { // the clear air in the gap
    float h = max(d.y, 0.0), near = sunward(d);
    vec3 low = mix(vec3(0.66, 0.71, 0.76), vec3(1.0, 0.78, 0.46), pow(near, 3.0));
    vec3 c = mix(low, mix(vec3(0.60, 0.70, 0.79), vec3(1.0, 0.88, 0.64), pow(near, 5.0)), smoothstep(0.0, 0.09, h));
    c = mix(c, mix(vec3(0.46, 0.60, 0.76), vec3(0.17, 0.34, 0.60), smoothstep(0.15, 0.95, h)), smoothstep(0.03, 0.40, h) * uHour.z); // blue above, where the cloud has opened
    return c + vec3(1.0, 0.72, 0.38) * (pow(s, 40.0) * 0.22 + pow(s, 500.0) * 0.40 * disc) * (1.0 - uShadow.x) + vec3(1.0, 0.92, 0.70) * smoothstep(0.99960, 0.99975, s) * disc;
  }
  // The painting holds form, not colour: r how light the cloud is, g where the sun strikes it, b hanging rain, a cover.
  float speck(vec2 i, float n) { i.x = mod(i.x, n); vec3 q = fract(vec3(i.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float drawn(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(speck(i, n), speck(i + vec2(1, 0), n), f.x), mix(speck(i + vec2(0, 1), n), speck(i + 1.0, n), f.x), f.y); }
  // Cloud drawn out along the horizon: x once round the sky, y how high. Solid at its foot, streaks and gaps toward its top.
  float layers(vec2 at) {
    float n = drawn(vec2(at.x * 47.0, at.y * 150.0 + 3.0), 47.0) * 0.50 + drawn(vec2(at.x * 131.0, at.y * 420.0 + 9.0), 131.0) * 0.32 + drawn(vec2(at.x * 390.0, at.y * 800.0), 390.0) * 0.18;
    float need = mix(0.10, 0.80, smoothstep(0.004, 0.044, at.y));
    return smoothstep(need - 0.035, need + 0.060, n);
  }
  /* A moon: a ball of stone lit by the sun wherever it stands, so its face waxes and wanes. It only ever adds light: the air glows in front of its dark side as it does everywhere else.
     xyz its light, w how much of the sky behind it hides. px is how wide a pixel is. */
  vec4 moon(vec3 d, vec3 m, float size, vec3 pale, vec3 dim, float which, float px) {
    vec3 off = d - m; if (dot(off, off) > size * size * 1.7) return vec4(0.0);
    off.y *= 1.0 + 0.17 * exp(-max(m.y, 0.0) * 13.0);                                       // the thick air low down flattens it
    vec3 u = normalize(cross(uPole, m)), v = cross(m, u); vec2 q = vec2(dot(off, u), dot(off, v)) / size; // its face keeps its place among the stars, so it leans as it crosses
    float r = length(q), edge = 0.010 + px / size, z = sqrt(max(1.0 - r * r, 0.0));
    vec4 stone = textureLod(uMoons, vec2(q.x * 0.24 + 0.25 + 0.5 * which, q.y * 0.48 + 0.5), max(log2(px / size * 420.0), 0.0));
    vec2 tilt = (stone.xy - 0.5) * 2.4 * z;
    float mu = max(z, 0.06), whole = dot(u * q.x + v * q.y - m * z, uSunNow), mu0 = max(dot(normalize(u * (q.x + tilt.x) + v * (q.y + tilt.y) - m * mu), uSunNow), 0.0);
    float lit = 1.35 * mu0 / (mu0 + mu * 0.55 + 0.06) * smoothstep(-0.10, 0.12, whole);     // dust throws light straight back, so a full moon is bright to its rim
    return vec4(mix(dim, pale, stone.z) * (min(lit, 1.12) + 0.022) , 1.0) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge * 0.6, r));
  }
  vec3 stars(vec3 way) { // fixed to a sphere that turns about the pole
    vec3 d = way * uStars, a = abs(d), sum = vec3(0.0); // laid out on the six sides of a box, so they crowd nowhere
    vec2 p = a.x > a.y && a.x > a.z ? d.yz / a.x + vec2(3.0, 3.0 * sign(d.x)) : a.y > a.z ? d.xz / a.y + vec2(9.0, 3.0 * sign(d.y)) : d.xy / a.z + vec2(15.0, 3.0 * sign(d.z));
    for (int k = 0; k < 2; k++) { vec2 g = p * (k == 0 ? 19.0 : 41.0) + 200.0, i = floor(g); float luck = speck(i, 1999.0); if (luck < 0.62) continue; vec2 o = vec2(speck(i + 7.0, 1999.0), speck(i + 19.0, 1999.0)); float far = length(fract(g) - 0.2 - 0.6 * o), size = (k == 0 ? 0.026 : 0.038) * (0.4 + luck);
      sum += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.70), o.x * o.x) * exp(-far * far / (size * size)) * pow(luck, 7.0) * (k == 0 ? 1.7 : 0.9); }
    float band = drawn(d.xy * 4.0 + d.z * 2.3 + 50.0, 997.0) * 0.6 + drawn(d.yz * 11.0 + d.x * 5.0 + 90.0, 997.0) * 0.4; // a pale river of them
    return sum + vec3(0.060, 0.070, 0.115) * smoothstep(0.36, 0.02, abs(dot(d, normalize(vec3(0.35, 0.55, 0.76))))) * smoothstep(0.25, 0.75, band);
  }
  // How a moon lights the air and the cloud between: a bright close rim, a wide soft glow, and in thin cloud a faint tawny ring.
  vec3 aureole(vec3 d, vec3 m, float size, vec3 tint, float veiled) {
    float a = max(length(d - m) - size, 0.0), ring_ = (a - 0.055) / 0.020;
    return tint * (exp(-a * 34.0) * (0.10 + 0.34 * veiled) + exp(-a * 6.5) * (0.055 + 0.16 * veiled)) + tint * vec3(1.25, 0.80, 0.50) * exp(-ring_ * ring_) * veiled * 0.10;
  }
  // The sun's own white breath, seen only when a moon stands before it: fine rays, longer along its waist.
  vec3 corona(vec3 d, vec3 sun) {
    vec3 u = normalize(cross(uPole, sun)), v = cross(sun, u); vec2 q = vec2(dot(d - sun, u), dot(d - sun, v)) / 0.0245; float r = max(length(q), 1.0); vec2 w = q / r;
    float rays = drawn(w * 3.1 + 60.0, 997.0) * 0.6 + drawn(w * 9.0 + 30.0 + r * 0.05, 997.0) * 0.4, waist = mix(0.75, 1.25, w.x * w.x);
    return vec3(0.96, 0.97, 1.0) * (exp(-(r - 1.0) * 1.4) * 0.9 + exp(-(r - 1.0) * 0.36 / waist) * (0.15 + 0.95 * rays * rays));
  }
  // The sun's halo: a soft bloom, and far out the ring that ice in the high air makes, 22 degrees from it, red within and pale without.
  vec3 halo(float s) {
    if (s < 0.84) return vec3(0.0);
    float off = degrees(acos(min(s, 1.0)));
    vec3 past = off - vec3(21.7, 21.9, 22.1), ring = smoothstep(-0.55, 0.45, past) * exp(-max(past, 0.0) * 0.42);
    return (ring * vec3(0.15, 0.135, 0.12) + vec3(1.0, 0.80, 0.52) * (exp(-off * 0.42) * 0.25 + exp(-off * 0.13) * 0.04)) * uHour.x * (1.0 - uShadow.x) * smoothstep(-0.05, 0.05, uSunNow.y);
  }
  vec3 skyOver(vec3 d, float soft, float disc) {
    float s0 = max(dot(d, seen()), 0.0), rise = d.y, px = length(fwidth(d)) * 0.6; vec3 way0 = d;
    vec3 dip = vec3(0.0, max(cameraPosition.y, 0.0) / ${REACH}.0, 0.0), mL = normalize(uLesser - dip), mG = normalize(uGreater - dip); vec4 less = vec4(0.0), great = vec4(0.0); float moons = disc;
    if (disc > 0.5) { // the moons first, for they can stand before the sun
      less = moon(way0, mL, uPhase.x, vec3(1.00, 0.72, 0.50), vec3(0.44, 0.235, 0.16), 0.0, px); great = moon(way0, mG, uPhase.y, vec3(1.00, 0.945, 0.83), vec3(0.40, 0.41, 0.43), 1.0, px);
      disc *= 1.0 - max(less.a, great.a);
    }
    d.y = max(d.y, 0.0);
    float c = cos(uDrift), s = sin(uDrift);
    vec4 cloud = texture2D(uClouds, mat2(c, s, -s, c) * d.xz / (1.0 + d.y) * 0.495 + 0.5, soft);
    // Through the day and the night the overcast thins to drifting cloud; at either end of the day it closes again.
    cloud.a *= 1.0 - uHour.z * smoothstep(0.30, 0.52, cloud.r) * smoothstep(0.04, 0.22, d.y) * 0.97; cloud.a *= 1.0 - 0.92 * uShadow.y * smoothstep(0.80, 0.96, s0); cloud.b *= 1.0 - uShadow.y * smoothstep(0.80, 0.96, s0); float through = 1.0 - cloud.a; // and it draws aside for an eclipse
    float near = sunward(d), low = exp(-d.y * 2.6);
    vec3 grey = mix(vec3(0.205, 0.240, 0.315), vec3(0.630, 0.665, 0.715), cloud.r);
    grey = mix(grey, mix(vec3(0.42, 0.36, 0.44), vec3(0.74, 0.62, 0.62), cloud.r), low * low * 0.55);            // a little rose toward the horizon
    vec3 gold = mix(vec3(0.86, 0.50, 0.44), vec3(1.0, 0.70, 0.34), pow(near, 1.5));                              // rose away from the sun, gold beside it
    grey = mix(grey, gold * (0.72 + 0.42 * cloud.r), cloud.g * low * mix(0.42, 0.92, pow(near, 2.0)));            // sides the sun strikes
    grey += vec3(0.95, 0.50, 0.22) * exp(-d.y * 6.5) * pow(near, 4.0) * (0.22 + 0.55 * cloud.r) * uHour.y;                 // the glow close above it
    grey += (vec3(0.20, 0.19, 0.17) * cloud.r + vec3(0.55, 0.48, 0.36) * pow(s0, 14.0) * (0.25 + cloud.r)) * uHour.z * uHour.x; // a high sun soaks through
    vec3 sky = mix(skyGradient(d, s0, disc), grey, cloud.a);
    vec3 veil = mix(vec3(0.42, 0.47, 0.55), vec3(0.95, 0.62, 0.38), pow(near, 5.0) * 0.8);
    sky = mix(sky, veil, cloud.b * (1.0 - 0.85 * pow(near, 14.0))); through *= 1.0 - cloud.b * 0.7;
    vec2 way = normalize(d.xz + 1e-5);
    float crest = 0.030 + 0.011 * sin(way.x * 7.0 + way.y * 4.0 + uMist.y) + 0.007 * sin(way.y * 17.0 - way.x * 9.0 - uMist.y * 2.0);
    through *= smoothstep(0.0, crest * 2.6, d.y) * 0.85 + 0.15;
    sky = mix(sky, mistRaw(d), (1.0 - smoothstep(0.0, crest * 2.2, d.y)) * mix(0.92, 0.55, pow(near, 10.0)) * (1.0 - 0.85 * smoothstep(0.9990, 0.9996, s0) * disc) * min(uMist.x * 87.0, 1.0));
    // Far clouds lying in torn layers along the edge of the sea, high enough to hide the foot of the sun.
    float high = rise + max(cameraPosition.y, 0.0) / ${REACH}.0;
    if (moons > 0.5 && high < 0.060 && high > -0.01) {
      vec2 at = vec2(atan(d.z, d.x) / 6.28318, high);
      float body = layers(at), above = layers(at + vec2(0.0, 0.0024));
      vec3 bank = mix(vec3(0.49, 0.50, 0.58), vec3(0.72, 0.47, 0.42), pow(near, 6.0));
      // The sea's own colour at its edge, sunlight and all: what the water is given at the horizon.
      vec3 rim = normalize(vec3(d.x, 0.004, d.z));
      vec3 edge = mix(skyGradient(rim, max(dot(rim, seen()), 0.0), 0.0), veil, cloud.b * (1.0 - 0.85 * pow(near, 14.0)));
      edge = mix(edge, mistRaw(rim), (1.0 - smoothstep(0.0, crest * 2.2, 0.004)) * mix(0.92, 0.55, pow(near, 10.0)) * min(uMist.x * 87.0, 1.0));
      bank = mix(bank, edge, 1.0 - mix(0.40, 0.75, pow(near, 14.0)) * smoothstep(0.001, 0.026, high));                  // its foot is lost in the mist
      bank += vec3(1.0, 0.62, 0.28) * max(body - above, 0.0) * (0.08 + 0.75 * pow(near, 20.0));               // light along each upper edge
      sky = mix(sky, bank, body * mix(0.32, 0.97, pow(near, 14.0))); through *= 1.0 - body * 0.75;
    }
    sky *= uAmb;
    sky += vec3(0.62, 0.31, 0.13) * exp(-max(rise, 0.0) * 8.0) * pow(uShadow.x, 5.0) * 0.42; // in the shadow it is dusk all round the horizon
    if (moons > 0.5) { // what shines by itself, seen where nothing hangs before it
      sky += halo(s0) * mix(0.55, 1.0, through) * (1.0 - max(less.a, great.a)) * smoothstep(-0.01, 0.06, rise);
      float dark = 1.0 - uHour.x, up = smoothstep(-0.02, 0.05, rise), hides = max(less.a, great.a);
      vec3 air = exp(-vec3(0.045, 0.095, 0.190) * min(1.0 / (max(rise, 0.0) + 0.075), 12.0));  // low down, much air: they rise amber and pale as they climb
      if (dark > 0.02 && soft < 1.0) sky += stars(way0) * dark * dark * through * (1.0 - hides) * smoothstep(0.02, 0.25, rise);
      vec3 shine = less.rgb + great.rgb * (1.0 - less.a);                                      // the lesser is nearer, and passes before the greater
      sky += shine * air * through * up * mix(0.98, 0.30, uHour.x);
      if (uShadow.x > 0.5 && s0 > 0.9) sky += corona(way0, seen()) * smoothstep(0.86, 1.0, uShadow.x) * through * (1.0 - hides);
      float veiled = clamp(cloud.a * (0.30 + 0.90 * cloud.r) + 0.30 * exp(-rise * 7.0), 0.0, 1.0); // cloud and mist take up their light
      sky += (aureole(way0, mG, uPhase.y, vec3(0.62, 0.72, 0.92), veiled) * uPhase.w * smoothstep(-0.06, 0.10, uGreater.y) + aureole(way0, mL, uPhase.x, vec3(0.70, 0.52, 0.42), veiled) * uPhase.z * 0.55 * smoothstep(-0.06, 0.10, uLesser.y)) * mix(vec3(1.0), air, 0.7) * dark;
    }
    return sky;
  }
  vec3 skyColor(vec3 d, float soft) { return skyOver(d, soft, 1.0); }
`;

const RINGS = /* glsl */`
  // Raindrops: in every square a ring opens, spreads and is gone, then falls somewhere else.
  vec2 ring(vec2 p, float times, float t) {
    vec2 i = floor(p);
    vec3 o = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5);
    float age = fract(t * times + o.z), wide = age * 0.34;
    vec2 q = fract(p) - 0.36 - 0.28 * o.xy;
    float r = length(q);
    return q / max(r, 0.02) * sin((r - wide) * 42.0) * smoothstep(0.085, 0.0, abs(r - wide)) * (1.0 - age) * 0.20 * step(0.35, fract(o.x * 7.0));
  }
`;

const LAND = /* glsl */`
  uniform sampler2D uLand; // r: height, g: distance from the waterline, positive at sea
  vec2 land(vec2 q) { return texture2D(uLand, q / ${SPAN}.0 + 0.5).rg; }
`;

