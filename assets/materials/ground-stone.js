const groundVertex = '\n#ifdef HEAPED\nattribute float aHeap; varying float vHeap; varying vec3 vUp;\n#endif\nvarying vec3 vWorld; void main() {\n#ifdef HEAPED\nvHeap = aHeap; vUp = normal;\n#endif\nvWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const groundFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uPaint, uShade, uDetail, uGrain, uBump;
  uniform float uTime, uShore;
  uniform sampler2D uBend; // how far round the shore each spot is, as a point on a circle
  varying vec3 vWorld;
  ${LIGHT}
  ${LAND}
  ${SOLID}
  ${SHADOWS}
  // Lay a texture along the shore: its width runs round the coast, its height runs inland. It fits a whole number of times, so the ends join.
  vec4 bent(sampler2D sheet, vec3 at, vec3 ax, vec3 ay, vec2 size, vec2 nudge) {
    float times = floor(uShore / size.x + 0.5), turn = times / 6.28318 / max(dot(at.xy, at.xy), 1e-4);
    vec2 uv = vec2(atan(at.y, at.x) / 6.28318 * times, at.z / size.y) + nudge;
    return textureGrad(sheet, uv, vec2((at.x * ax.y - at.y * ax.x) * turn, ax.z / size.y), vec2((at.x * ay.y - at.y * ay.x) * turn, ay.z / size.y));
  }
  #ifdef HEAPED
    varying float vHeap; varying vec3 vUp;
  #endif
  uniform vec4 uBare[12]; // clearings: middle, half width
  uniform int uBares;
  uniform sampler2D uTrail;
  uniform sampler2D uPebble;
  float pebbledAt(vec2 q) { return (textureLod(uTrail, (q - vec2(${TRACK.x}.0, ${TRACK.z}.0)) / vec2(${TRACK.wide}.0, ${TRACK.long}.0), 0.0).g - 0.5) * ${TRACK.reach * 2}.0; }
  float trailAt(vec2 q) { return textureLod(uTrail, (q - vec2(${TRACK.x}.0, ${TRACK.z}.0)) / vec2(${TRACK.wide}.0, ${TRACK.long}.0), 0.0).r * ${TRACK.reach}.0; }
  vec3 bendAt(vec2 q) { return vec3(textureLod(uBend, q / ${SPAN}.0 + 0.5, 0.0).rg, textureLod(uLand, q / ${SPAN}.0 + 0.5, 0.0).g); }
  void main() {
    #ifdef MIRROR
      if (vWorld.y < -0.05) discard;
    #endif
    vec4 paint = texture2D(uPaint, vWorld.xz / ${2 * HALF}.0 + 0.5);
    vec3 dark = texture2D(uShade, vWorld.xz / ${2 * HALF}.0 + 0.5).rgb;
    // Land turned from the sun looks the same either way, so it never asks.
    vec3 light_ = vec3(0.6); float shone = 1.0; // and how much of the sun reaches it
    if (uHour.w > 0.999) { if (vWorld.y > -6.0 && paint.r - dark.r > 0.015) { shone = sunAt(vWorld, vec3(0.0, 0.30, 0.0)); paint.rgb = mix(dark, paint.rgb, shone); } }
    else {
      vec2 at_ = vWorld.xz / ${SPAN}.0 + 0.5; float e_ = 1.6 / ${SPAN}.0; // which way the ground leans
      vec3 lean_ = normalize(vec3(textureLod(uLand, at_ - vec2(e_, 0.0), 0.0).r - textureLod(uLand, at_ + vec2(e_, 0.0), 0.0).r, 3.2, textureLod(uLand, at_ - vec2(0.0, e_), 0.0).r - textureLod(uLand, at_ + vec2(0.0, e_), 0.0).r));
      if (max(abs(at_.x - 0.5), abs(at_.y - 0.5)) > 0.49) lean_ = vec3(0.0, 1.0, 0.0);
      float l_ = dot(dark, vec3(0.3, 0.59, 0.11)); vec3 raw = -log(max(1.0 - ((dark - l_) / 1.12 + l_), 0.02)) / 1.3; // the shade painting, taken back to plain light
      vec3 stuff = raw / (mix(vec3(0.34, 0.33, 0.40), vec3(0.60, 0.67, 0.78), lean_.y * 0.5 + 0.5) + 0.06); // and to what the ground is made of
      float face_ = clamp(dot(lean_, SUN), 0.0, 1.0), sun_ = vWorld.y > -6.0 && face_ > 0.0 ? sunAt(vWorld, vec3(0.0, 0.30, 0.0)) : 1.0; face_ = mix(face_, sqrt(face_), 0.16); shone = sun_ * smoothstep(0.0, 0.05, face_);
      light_ = skylight(lean_) + SUNLIGHT * face_ * sun_;
      vec3 live = develop(raw * uAmb + stuff * SUNLIGHT * face_ * sun_);
      paint.rgb = uHour.w > 0.001 ? mix(live, mix(dark, paint.rgb, sun_), uHour.w) : live;
    }
    #ifndef MIRROR
      // Clearings: the turf is worn through to the earth, raggedly at the rim, and takes whatever light fell on the grass.
      float bare = 0.0;
      for (int k = 0; k < 12; k++) {
        if (k >= uBares) break;
        float off = distance(vWorld.xz, uBare[k].xy);
        if (off > uBare[k].z + 2.0) continue;
        vec2 fray = vec2(texture2D(uDetail, vWorld.xz / 19.0).b, texture2D(uDetail, vWorld.zx / 7.0).r) - 0.5;
        bare = max(bare, 1.0 - smoothstep(-0.45, 0.45, off - uBare[k].z + fray.x * 2.4 + fray.y * 2.6));
      }
      #ifdef HEAPED
        float crumb = texture2D(uDetail, vWorld.xz / 7.0).r - 0.5, clod = texture2D(uDetail, vWorld.zx / 3.1).g - 0.5;
        bare = max(bare, smoothstep(0.07, 0.24, vHeap + crumb * 0.22 + clod * 0.08));
        // The painting knows only the level ground, so the heap finds its own light and its own dark side.
        vec3 heapUp = normalize(normalize(vUp) + vec3(crumb, 0.0, clod) * 0.35);
        paint.rgb *= 1.0 + clamp((dot(heapUp, SUN) - SUN.y) * 1.7, -0.5, 1.1) * smoothstep(0.0, 0.10, vHeap) * mix(0.35, 1.0, sunAt(vWorld, vec3(0.0, 0.30, 0.0)));
        paint.rgb *= 1.0 - 0.45 * smoothstep(0.86, 1.0, vHeap); // damp and dim against the stone
      #endif
      // The trail: packed and dark where feet fall, crumbling at the sides, its pebbles washed out by the rain.
      float trail = 0.0, trod = 0.0, puddle = 0.0, off = trailAt(vWorld.xz);
      if (off < 6.5) {
        float sway = texture2D(uDetail, vWorld.xz / 41.0).b - 0.5, tuft = texture2D(uDetail, vWorld.zx / 7.0).r - 0.5, nick = texture2D(uDetail, vWorld.xz / 2.9).r - 0.5;
        float rim = off - ${TRACK.half} + sway * 3.0 + tuft * 1.9 + nick * 0.9;
        trail = (1.0 - smoothstep(-0.55, 0.45, rim)) * mix(0.30, 1.0, smoothstep(0.44, 0.60, paint.a)); // on the beach it is only a track in the sand
        trod = trail * (1.0 - smoothstep(0.3, 2.7, off + sway * 2.0));
        puddle = smoothstep(0.545, 0.60, texture2D(uDetail, vWorld.xz / 23.0 + 0.17).b + nick * 0.05) * trod;
        // Worn a little below the turf: the bank facing the sun is lit, the one that turns away is dim.
        vec2 fall = vec2(trailAt(vWorld.xz + vec2(0.7, 0.0)) - off, trailAt(vWorld.xz + vec2(0.0, 0.7)) - off);
        float bank = smoothstep(-1.5, -0.3, rim) * (1.0 - smoothstep(0.0, 1.0, rim));
        paint.rgb *= 1.0 - bank * clamp(dot(fall, normalize(SUN.xz)) * 0.75 + 0.14, -0.35, 0.55);
        bare = max(bare, trail);
      }
      // The pebbled ground: washed stones packed together, spilling a little into the grass.
      float shingle = 0.0; vec4 stones_ = vec4(0.5, 0.5, 0.0, 0.5);
      if (vWorld.x > -80.0 && vWorld.x < -46.0 && vWorld.z > 228.0 && vWorld.z < 264.0) {
        stones_ = texture2D(uPebble, vWorld.xz / 15.0);
        float inside = pebbledAt(vWorld.xz) + (texture2D(uDetail, vWorld.xz / 13.0).b - 0.5) * 2.6 + (stones_.b - 0.5) * 1.5;
        shingle = smoothstep(-0.25, 0.25, inside);
        bare = max(bare, shingle); trail *= 1.0 - shingle; trod *= 1.0 - shingle; puddle *= 1.0 - shingle;
      }
      if (bare > 0.0) {
        vec3 lit = paint.rgb / vec3(0.22, 0.36, 0.11);
        lit = mix(vec3(dot(lit, vec3(0.4, 0.5, 0.1))), lit, 0.35);
        float mottle = texture2D(uDetail, vWorld.xz / 11.0 + 0.3).b;
        vec3 earth = mix(vec3(0.200, 0.140, 0.098), vec3(0.330, 0.245, 0.170), smoothstep(0.30, 0.70, mottle));
        if (trail > 0.0) {
          float grit = texture2D(uDetail, vWorld.zx / 3.7).g, pebble = smoothstep(0.60, 0.70, texture2D(uDetail, vWorld.xz / 4.3).g) * (1.0 - trod * 0.75);
          vec3 packed_ = mix(earth * mix(1.10, 0.66, trod), vec3(0.30, 0.29, 0.31), pebble * 0.55) * (0.72 + 0.56 * grit);
          packed_ *= 1.0 - 0.30 * smoothstep(0.54, 0.66, texture2D(uDetail, vWorld.xz / 5.3 + 0.4).b) * trod; // scuffs
          earth = mix(earth, mix(packed_, vec3(0.085, 0.075, 0.075), puddle * 0.8), trail);
        }
        if (shingle > 0.0) {
          vec3 pale = mix(vec3(0.100, 0.105, 0.128), vec3(0.400, 0.390, 0.395), smoothstep(0.15, 1.0, stones_.a));
          pale = mix(pale, vec3(0.330, 0.215, 0.160), smoothstep(0.78, 0.84, fract(stones_.a * 7.3)) * 0.7); // a few rusty ones
          pale *= (0.16 + 1.10 * stones_.b) * (0.86 + 0.28 * mottle) * (1.0 + clamp(dot(stones_.rg - 0.5, normalize(SUN.xz)) * 1.7, -0.55, 0.9));
          earth = mix(earth, pale, shingle);
        }
        paint = mix(paint, vec4(mix(develop(earth * 0.85 * light_), earth * lit, uHour.w), 0.62), bare);
      }
    #endif
    vec3 c = paint.rgb;
    #ifndef MIRROR
      // Close to the eye, blades and grains take over from the brushwork.
      float near = 1.0 - smoothstep(90.0, 480.0, length(vWorld - cameraPosition));
      float turf = smoothstep(0.45, 0.90, paint.a) * (1.0 - bare), stone = 1.0 - smoothstep(0.03, 0.24, paint.a);
      float sand = smoothstep(0.24, 0.38, paint.a) * (1.0 - smoothstep(0.44, 0.58, paint.a));
      float sandy = sand * (1.0 - smoothstep(6.0, 8.5, vWorld.y));
      vec4 wide = texture2D(uDetail, vWorld.zx / 67.0);
      float blades = texture2D(uDetail, vWorld.xz / 21.0).r - 0.5;
      float plates = texture2D(uGrain, vWorld.xz / 26.0).r - 0.5;
      vec2 px = dFdx(vWorld.xz), py = dFdy(vWorld.xz);
      sand *= near * smoothstep(-5.0, -2.0, vWorld.y) * (1.0 - smoothstep(6.0, 8.5, vWorld.y)); // the beach and its shallows, not the deep
      float ripples = 0.0; vec3 here, east, south, across, down; // where round the shore we are, and how that changes over the ground and over the screen
      if (sand > 0.01) { // only sand pays for the bending
        here = bendAt(vWorld.xz); east = (bendAt(vWorld.xz + vec2(6.0, 0.0)) - here) / 6.0; south = (bendAt(vWorld.xz + vec2(0.0, 6.0)) - here) / 6.0; across = east * px.x + south * px.y; down = east * py.x + south * py.y;
        ripples = bent(uGrain, here, across, down, vec2(58.0, 30.0), vec2(0.0)).g - 0.5 + (bent(uGrain, here, across, down, vec2(37.0, 17.0), vec2(0.37, 0.61)).g - 0.5) * 0.6;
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
      // Micro-bumps on sand, bare rock and trodden earth. The paint has its light in it already, so a bump only makes it brighter where it leans to the sun and darker where it leans away.
      vec2 lean = vec2(0.0); float rough_ = max(max(sand, stone), bare * 0.6) * (1.0 - puddle) * (1.0 - shingle), off_ = length(vWorld - cameraPosition), feel = (1.0 - smoothstep(45.0, 170.0, off_)) * rough_;
      if (feel > 0.01) {
        float close = 1.0 - smoothstep(12.0, 42.0, off_); // finer grains by our feet
        if (sand > max(stone, 0.01)) { // sand is combed along the shore, like the ripples painted on it
          vec2 up_ = normalize(vec2(east.z, south.z) + 1e-6), round_ = vec2(-up_.y, up_.x); round_ *= sign(dot(round_, vec2(here.x * east.y - here.y * east.x, here.x * south.y - here.y * south.x)) + 1e-9);
          vec2 b = bent(uBump, here, across, down, vec2(23.0, 12.0), vec2(0.0)).ba * 2.0 - 1.0;
          lean = (round_ * b.x + up_ * b.y) * 0.45;
        } else {
          lean = textureGrad(uBump, vWorld.xz / 13.0, px / 13.0, py / 13.0).rg * 2.0 - 1.0; mat2 spin = mat2(0.80, 0.60, -0.60, 0.80);
          if (close > 0.0) lean += ((textureGrad(uBump, spin * vWorld.xz / 3.7, spin * px / 3.7, spin * py / 3.7).rg * 2.0 - 1.0) * spin) * 0.6 * close;
          lean *= 0.42;
        }
        lean *= feel; c *= 1.0 + clamp(dot(lean, SUN.xz) * 1.5 / max(SUN.y, 0.35), -0.40, 0.55) * shone;
      }
      // Wind crossing the meadow, and cloud shadow crossing the land.
      float gust = texture2D(uDetail, vWorld.xz / 240.0 - vec2(3.0, 1.0) * uTime / ${LOOP}.0).b;
      c += c * vec3(0.55, 0.50, 0.20) * smoothstep(0.54, 0.78, gust) * turf;
      float shade = texture2D(uDetail, vWorld.zx / 1150.0 + vec2(1.0, 0.0) * uTime / ${LOOP}.0).b;
      c *= mix(vec3(1.0), vec3(0.84, 0.87, 0.93), smoothstep(0.54, 0.68, shade));
      float wet = max(sandy * 0.85, stone * 0.60) + turf * 0.16 + bare * 0.10 + trod * 0.16 + puddle * 1.1 + shingle * stones_.b * 0.75;
      vec3 up = normalize(cross(dFdy(vWorld), dFdx(vWorld))); // the slope itself, roughened a little
      up = normalize(up * sign(up.y + 1e-4) + vec3((wide.r - 0.5) * 0.30 + blades * 0.10, 0.0, (wide.g - 0.5) * 0.30));
      up = normalize(up + vec3(lean.x, 0.0, lean.y) * 0.6);
      up = normalize(mix(up, vec3(0.0, 1.0, 0.0), puddle * 0.9));
      if (shingle > 0.0) up = normalize(mix(up, vec3(stones_.r - 0.5, 0.6, stones_.g - 0.5), shingle));
      c += sheen(normalize(vWorld - cameraPosition), up, 0.35 + 0.65 * smoothstep(0.10, 0.45, dot(paint.rgb, vec3(0.6, 0.5, -0.4)))) * wet;
    #endif
    gl_FragColor = vec4(haze(c, vWorld - cameraPosition), SOLID);
  }
`;

const stoneVertex = /* glsl */`
  attribute vec2 aStone; // the column's tone, and distance along it
  attribute vec2 aWrap; // the lectern only: its place on its own texture
  varying vec3 vWorld, vN;
  varying vec2 vStone;
  varying vec3 vRoot;
  varying float vClean; // 1 where no moss grows: under a roof, or freshly laid
  varying vec3 vCap; // where on a column's top, and whether it wears the weathered texture
  varying float vSunk; // how far a rising column still has to climb: its rock moves with it
  #ifdef TURNS
    varying vec3 vRest, vAcross, vAlong; // where on the stone itself, and which way the stone is turned
  #endif
  ${GROW}
  void main() {
    vec4 w = vec4((instanceMatrix * vec4(position.x, position.y + grow(instanceMatrix[3].xyz), position.z, 1.0)).xyz, 1.0);
    vRoot = instanceMatrix[3].xyz; vSunk = instanceMatrix[2].w; vClean = instanceMatrix[0].w; vCap = vec3(instanceMatrix[1].w > 1.5 ? aWrap : position.xz / 0.205, instanceMatrix[1].w);
    #ifdef TURNS
      vRest = position * length(instanceMatrix[0].xyz) + 40.0; vAcross = normalize(instanceMatrix[0].xyz); vAlong = normalize(instanceMatrix[1].xyz);
    #endif
    vWorld = w.xyz;
    mat3 M = mat3(instanceMatrix); // a stretched stone's faces turn the other way from its corners, so divide by the stretch
    vN = normalize(M * (normal / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2]))));
    vStone = vec2(fract(aStone.x + instanceMatrix[3].x * 0.37), aStone.y);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
// One stone, four ways, so that plain rock does not carry the book's tooling with it. PLAIN: rock and nothing else. CAPPED: with a worn top that holds rain.
// TURNS: painted by its own places, not the world's, for stone that swings. SIGNED: with the calendar's signs. BAKED: a model with its own colours, the cover over the lectern. None of these: everything carved, woven or bound.
const stoneFragment = /* glsl */`
  precision highp float;
  uniform sampler2D uPaint, uShade, uDetail, uGrain, uCaps, uWrap, uBump;
  uniform vec4 uDry[32]; // the roofs, for what the film in the book gives back
  varying vec3 vWorld, vN;
  varying vec2 vStone;
  varying vec3 vRoot;
  varying float vClean; // 1 where no moss grows: under a roof, or freshly laid
  varying vec3 vCap; // where on a column's top, and whether it wears the weathered texture
  varying float vSunk;
  #ifdef TURNS
    varying vec3 vRest, vAcross, vAlong;
  #endif
  #if defined(PLAIN) || defined(CAPPED) || defined(SIGNED)
    #define ROCK
  #endif
  #ifdef BAKED
    uniform sampler2D uCover, uCoverSky;
    #define WHAT 7.0
  #elif defined(CAPPED)
    #define WHAT 1.0
  #elif defined(ROCK)
    #define WHAT 0.0
  #else
    #define WHAT vCap.z
  #endif
  ${LIGHT}
  ${LAND}
  ${SOLID}
  ${SHADOWS}
  #ifndef MIRROR
  uniform float uTime;
  ${SKY}
  ${RINGS}
  #ifdef SIGNED
  /* The ring of stones is the island's calendar: one sign cut in each column. How far q lies from the groove, in half widths of the sign. */
  uniform vec3 uRing; // its middle, and how far out it reaches
  uniform vec4 uSigns[6], uFaces[6]; // where each sign is cut and how brightly it glows; which way it faces and how big it is
  float hoop(vec2 q, float r) { return abs(length(q) - r) - 0.062; }
  float stroke_(vec2 q, vec2 a, vec2 b) { vec2 p = q - a, l = b - a; return length(p - l * clamp(dot(p, l) / dot(l, l), 0.0, 1.0)) - 0.062; }
  float sign_(int k, vec2 q) {
    k = k == 0 ? 1 : k == 1 || k == 5 ? 2 : k == 4 ? 5 : k + 1; // round the ring: the Meeting, the First Crown, the Starwatch, the Long Shadow, the Lesser's Reign, the Second Crown
    if (k == 0) return hoop(vec2(abs(q.x) - 0.47, q.y), 0.36);                                                          // the Twin Lanterns: two moons abreast
    if (k == 1) return min(hoop(q + vec2(0.20, 0.10), 0.56), hoop(q - vec2(0.47, 0.36), 0.32));                         // the Meeting: the lesser overtakes the greater
    if (k == 2) { float a = atan(q.y, q.x), n = 0.7854; a = mod(a + n * 0.5, n) - n * 0.5; return min(length(q) - 0.36, stroke_(length(q) * vec2(cos(a), sin(a)), vec2(0.58, 0.0), vec2(0.86, 0.0))); } // the Crown
    if (k == 3) { q = abs(q); if (q.x < q.y) q = q.yx; return min(stroke_(q, vec2(0.0), vec2(0.88, 0.0)), stroke_(q, vec2(0.0), vec2(0.36))); } // the Starwatch
    if (k == 4) return min(length(q) - 0.50, hoop(q, 0.80));                                                            // the Long Shadow
    return min(length(q - vec2(0.0, 0.26)) - 0.30, stroke_(q, vec2(-0.74, -0.42), vec2(0.74, -0.42)));                  // the Lesser's Reign: alone above the sea
  }
  #endif
  #endif
  /* The basalt is one body of rock. Its textures are fixed in the world, not on each stone, so they run on unbroken from piece to piece and round every corner.
     Each spot takes them from the side, front or top, whichever it faces most, with a short blend where two are equal. And so that no pattern shows, the rock is
     divided into wandering regions some ten paces wide, each with its own part of the texture, melting into the next. */
  vec2 on, onX, onY, on2, on2X, on2Y, partA, partB; vec3 sideA, sideB, upA, upB; float turned_ = 0.0, melt = 0.0, bed = 0.5;
  // Opposite sides run opposite ways and take different parts, or the cracks would mirror each other where two of them meet at a corner.
  void face_(vec3 at, vec3 ax, vec3 ay, vec3 N, bool x, bool y, out vec2 uv, out vec2 dx, out vec2 dy, out vec3 side, out vec3 rise) {
    if (x) { float s = N.x < 0.0 ? -1.0 : 1.0; uv = vec2(at.z * s + s * 31.7, at.y + s * 12.3); dx = vec2(ax.z * s, ax.y); dy = vec2(ay.z * s, ay.y); side = vec3(0.0, 0.0, s); rise = vec3(0.0, 1.0, 0.0); }
    else if (y) { uv = at.xz; dx = ax.xz; dy = ay.xz; side = vec3(1.0, 0.0, 0.0); rise = vec3(0.0, 0.0, 1.0); }
    else { float s = N.z < 0.0 ? -1.0 : 1.0; uv = vec2(at.x * s + s * 17.9, at.y + s * 23.1); dx = vec2(ax.x * s, ax.y); dy = vec2(ay.x * s, ay.y); side = vec3(s, 0.0, 0.0); rise = vec3(0.0, 1.0, 0.0); }
  }
  void lay(vec3 at, vec3 N) {
    vec3 m = abs(N), ax = dFdx(at), ay = dFdy(at); bool x = m.x > m.y && m.x > m.z, y = !x && m.y > m.z;
    face_(at, ax, ay, N, x, y, on, onX, onY, sideA, upA);
    float first = max(m.x, max(m.y, m.z)), second = x ? max(m.y, m.z) : y ? max(m.x, m.z) : max(m.x, m.y); turned_ = second > first - 0.05 ? 0.5 + (second - first) * 10.0 : 0.0;
    if (turned_ > 0.0) face_(at, ax, ay, N, !x && (y ? m.x > m.z : m.x > m.y), !y && (x ? m.y > m.z : m.y >= m.x), on2, on2X, on2Y, sideB, upB);
    float p = sin(at.x * 0.083 + at.z * 0.031 + 1.4 * sin(at.z * 0.061)), q = sin(at.y * 0.121 + at.x * 0.043 - at.z * 0.052), k = 1.9 * p + 1.5 * q + 9.0; bed = 0.5 + 0.23 * p * q + 0.20 * sin(k * 2.3);
    float i = floor(k);
    melt = clamp((k - i - 0.44) / 0.12, 0.0, 1.0); partA = fract(i * vec2(0.3819, 0.7549)); partB = fract((i + 1.0) * vec2(0.3819, 0.7549));
  }
  // The quick lookup serves nearly everywhere. Where two sides or two regions blend, the slopes are handed over by hand, as the graphics card cannot work them out across a jump.
  vec4 rock(sampler2D sheet, float size) { // plain, for soft textures that hide their own repeats
    vec4 t = texture2D(sheet, on / size);
    if (turned_ > 0.0) t = mix(t, textureGrad(sheet, on2 / size, on2X / size, on2Y / size), turned_);
    return t;
  }
  vec4 broken(sampler2D sheet, float size) { // in regions, for cracks and pits, where an eye would catch the pattern
    vec2 part = melt > 0.5 ? partB : partA; vec4 t = texture2D(sheet, on / size + part);
    if (melt > 0.0 && melt < 1.0) t = mix(textureGrad(sheet, on / size + partA, onX / size, onY / size), textureGrad(sheet, on / size + partB, onX / size, onY / size), melt);
    if (turned_ > 0.0) t = mix(t, textureGrad(sheet, on2 / size + part, on2X / size, on2Y / size), turned_);
    return t;
  }
  void main() {
    #ifdef MIRROR
      if (vWorld.y < -0.05) discard;
    #endif
    vec3 N = normalize(vN);
    // Some faces are wound inside out. Whatever side we can see is the outside, so turn its normal to agree with the surface on screen.
    #ifdef MIRROR
      vec3 eye = vec3(cameraPosition.x, -abs(cameraPosition.y), cameraPosition.z);
    #else
      vec3 eye = cameraPosition;
    #endif
    vec3 seen = cross(dFdx(vWorld), dFdy(vWorld));
    if (dot(seen, eye - vWorld) * dot(seen, N) < 0.0) N = -N;
    float up = vWorld.y - land(vWorld.xz).r;
    vec3 spot = vWorld - vRoot;
    #ifdef TURNS
      mat3 turnedBy = mat3(vAcross, vAlong, cross(vAcross, vAlong)); lay(vRest, N * turnedBy); // a stone that swings carries its grain with it
    #else
      lay(vWorld + vec3(0.0, vSunk, 0.0), N);
    #endif
    float grain = rock(uDetail, 9.0).g, tone = bed, pool = 0.0, rained = 0.0, gloss = 1.0, film = 0.0, mossy = 1.0, sky_ = 1.0, cover = 0.0, away = length(vWorld - cameraPosition);
    #ifdef BAKED
      // Its colours are painted on: stone, honed panels, moss and damp. From close by, the live grain of the rock is laid over them, finer than any picture could hold.
      vec3 c = pow(texture2D(uCover, vCap.xy).rgb, vec3(2.2)); sky_ = texture2D(uCoverSky, vCap.xy).r;
      float within = 1.0 - smoothstep(14.0, 50.0, away); if (within > 0.0) c *= 1.0 + (rock(uGrain, 3.1).b - 0.5) * 0.7 * within;
      cover = smoothstep(0.0, 0.05, c.g - c.b); rained = step(10.0, spot.y) * smoothstep(0.6, 0.95, N.y) * (1.0 - cover) * 0.8; // the roof, wet between its mosses
    #else
    #ifndef ROCK
      if (WHAT > 0.5 && WHAT < 6.5) tone = vStone.x; else
    #endif
      tone = clamp(tone + (grain - 0.5) * 0.4, 0.0, 1.0); // paler and darker beds, running through the whole rock and never stopping at a joint
    vec3 c = mix(vec3(0.105, 0.110, 0.140), vec3(0.260, 0.255, 0.275), tone * 0.75 + grain * 0.2) * vec3(1.02, 1.05, 1.22); // the bedrock's own colours
    c *= 0.80 + grain * 0.40;
    c *= 1.0 + (broken(uGrain, 8.0).b - 0.5) * 1.5; // chipped, pitted faces
    #ifndef ROCK
    if (WHAT > 5.5) { // a book: tooled leather, paper, brass
      float part = floor(vStone.y + 0.5), aged = step(19.5, part); part -= aged * 10.0; float moved = step(9.5, part), h = 0.0, near_ = 1.0 - smoothstep(18.0, 70.0, length(vWorld - cameraPosition));
      part -= moved * 10.0; vec2 p = vCap.xy; float fine = max(fwidth(p.x), fwidth(p.y)) + 0.002;
      float hide = texture2D(uDetail, p * 1.9 + 0.3).g, pores = texture2D(uGrain, p * 1.35 + part * 0.37).b, worn = texture2D(uDetail, p * 0.33 + 0.6).b;
      if (part < 1.5 || (part > 3.5 && part < 4.5)) {
        c = mix(vec3(0.098, 0.030, 0.020), vec3(0.165, 0.058, 0.034), smoothstep(0.25, 0.75, hide * 0.35 + worn * 0.65)) * (0.88 + 0.24 * pores);
        h = (pores - 0.5) * 0.0045 + (hide - 0.5) * 0.003; gloss = 0.65;
        if (part < 0.5) { // the boards: a gilt frame, a band of small six-sided cells pressed into the leather, a ring of six round the boss
          vec2 half_ = vec2(0.785, 1.24), q = half_ - abs(p); float d = min(q.x, q.y), rub = smoothstep(0.085, 0.0, d + (hide - 0.5) * 0.06);
          c = mix(c, vec3(0.330, 0.150, 0.070), rub * 0.62); // rubbed pale at the edges by hands
          float six = max(abs(p.y) * 0.866 + abs(p.x + 0.05) * 0.5, abs(p.x + 0.05)), gilt = 0.0; six = max(abs(p.x + 0.05) * 0.866 + abs(p.y) * 0.5, abs(p.y));
          for (int k = 0; k < 5; k++) { float r = k == 0 ? abs(d - 0.105) - 0.007 : k == 1 ? abs(d - 0.130) - 0.003 : k == 2 ? abs(d - 0.285) - 0.006 : k == 3 ? abs(six - 0.300) - 0.007 : abs(six - 0.335) - 0.003; gilt = max(gilt, 1.0 - smoothstep(0.0, fine, r)); }
          float ray = abs(sin(atan(p.y, p.x + 0.05) * 3.0)), star = (1.0 - smoothstep(0.03, 0.03 + fine * 6.0, ray)) * step(0.335, six) * step(six, 0.44); gilt = max(gilt, star);
          vec2 cell = p / 0.066, g1 = mod(cell, vec2(1.0, 1.732)) - vec2(0.5, 0.866), g2 = mod(cell - vec2(0.5, 0.866), vec2(1.0, 1.732)) - vec2(0.5, 0.866), g = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
          float comb = max(dot(abs(g), vec2(0.5, 0.866)), abs(g.x)), band = smoothstep(0.145, 0.155, d) * smoothstep(0.272, 0.262, d), pressed = band * smoothstep(0.37, 0.45, comb) * clamp(1.6 - fine * 28.0, 0.0, 1.0);
          h -= gilt * 0.010 + pressed * 0.009; c *= 1.0 - 0.60 * pressed;
          float left = smoothstep(0.20, 0.55, worn * 0.7 + hide * 0.5 - rub * 0.4); c = mix(c, vec3(0.640, 0.400, 0.110) * (0.7 + 0.6 * pores), gilt * (0.35 + 0.60 * left)); gloss = mix(gloss, 1.7, gilt * left);
        } else if (part < 1.5) { // the spine: gilt rules beside each cord, the cords rubbed
          float z = abs(mod(p.y + 0.215, 0.43) - 0.215), in_ = step(abs(p.y), 1.10) * step(p.x, 1.5), rule = in_ * (1.0 - smoothstep(0.004, 0.004 + fine, abs(z - 0.075))), cord = in_ * smoothstep(0.045, 0.010, z);
          c = mix(c, vec3(0.300, 0.130, 0.060), cord * 0.45); c = mix(c, vec3(0.600, 0.370, 0.100), rule * 0.75); gloss = mix(gloss, 1.6, rule); h -= rule * 0.006;
          c *= p.x > 1.5 ? 0.5 : 1.0;
        } else { float stitch = (1.0 - smoothstep(0.03, 0.06, abs(abs(p.x) - 0.76))) * step(0.35, fract(p.y * 5.0)); c = mix(c * 0.62, vec3(0.420, 0.300, 0.160), stitch * 0.8); h += stitch * 0.004; }
      } else if (part < 2.5) { // the paper: leaf upon leaf, browner toward the boards
        float leaves = texture2D(uDetail, vec2(p.x * 0.05, p.y * 2.3)).g, thin = texture2D(uGrain, vec2(p.x * 0.10, p.y * 1.9)).b, rim = smoothstep(0.0, 0.16, p.y) * smoothstep(1.0, 0.84, p.y);
        c = mix(vec3(0.270, 0.190, 0.115), vec3(0.520, 0.450, 0.335), rim * 0.75 + 0.25 * leaves) * (0.74 + 0.26 * leaves + 0.26 * thin); c *= mix(0.55, 1.0, rim); h = (thin - 0.5) * 0.006; gloss = 0.05;
      } else if (part < 3.5) { // old brass, darker in its dips
        c = mix(vec3(0.120, 0.085, 0.035), vec3(0.560, 0.370, 0.120), smoothstep(0.25, 0.8, worn * 0.5 + pores * 0.55)); h = (pores - 0.5) * 0.004; gloss = 2.4;
        if (aged > 0.5) { c = mix(c * vec3(0.50, 0.50, 0.62), vec3(0.060, 0.115, 0.100), smoothstep(0.50, 0.72, hide * 0.55 + worn * 0.45) * 0.75); gloss = 1.5; } // bronze that has stood in sea air: brown, with green where the damp sits
      } else if (part < 5.5) { c = vec3(0.045, 0.105, 0.150) * (0.75 + 0.5 * hide) * (1.0 - 0.3 * smoothstep(0.7, 0.9, abs(p.x))); gloss = 0.5; } // a blue silk ribbon
      else if (part > 7.5) { // the lining: marbled paper, combed blue, ochre and rust
        vec2 q = p * 1.1 + 0.35 * vec2(texture2D(uDetail, p * 0.16).b, texture2D(uDetail, p.yx * 0.16 + 0.4).b); float comb = abs(fract(p.x * 3.2) - 0.5), wave = q.y * 3.2 + comb * 1.3 + 1.6 * texture2D(uDetail, p * 0.22 + 0.7).g, vein = fract(wave), hue = fract(floor(wave) * 0.381);
        c = hue < 0.34 ? vec3(0.055, 0.120, 0.180) : hue < 0.67 ? vec3(0.300, 0.085, 0.045) : vec3(0.420, 0.270, 0.095); c = mix(c, vec3(0.560, 0.480, 0.350), smoothstep(0.30, 0.10, abs(vein - 0.5)) * 0.35 + smoothstep(0.42, 0.48, abs(vein - 0.5)) * 0.8) * (0.85 + 0.3 * pores); gloss = 0.35;
      } else if (part > 6.5) { // the first page: bare old paper, foxed toward the edges, with a black film laid in the middle of its upper half
        vec2 m = min(p, 1.0 - p); float old = smoothstep(0.16, 0.0, min(m.x * 0.66, m.y) + (worn - 0.5) * 0.10), spots = smoothstep(0.72, 0.80, texture2D(uDetail, p * vec2(1.1, 1.7) + 0.2).b);
        c = mix(vec3(0.640, 0.565, 0.430), vec3(0.400, 0.285, 0.160), old * 0.75 + spots * 0.22) * (0.94 + 0.12 * texture2D(uGrain, p * vec2(1.6, 2.5)).b); c *= mix(0.45, 1.0, smoothstep(0.0, 0.10, p.x)); gloss = 0.04;
        vec2 f = abs((p - vec2(0.5, 0.715)) * vec2(1.567, 2.362)) - vec2(0.500, 0.343); float rim = length(max(f, 0.0)) + min(max(f.x, f.y), 0.0) - 0.025, thin = fwidth(rim) + 0.0015;
        film = 1.0 - smoothstep(-thin, thin, rim); c *= 1.0 - 0.45 * (1.0 - film) * smoothstep(0.035, 0.0, rim); // it presses a faint shade into the paper round it
        c = mix(c, vec3(0.0025, 0.0025, 0.0035), film); gloss *= 1.0 - film;
      }
      else { float turn = fract(p.x); c = mix(vec3(0.300, 0.060, 0.040), vec3(0.560, 0.430, 0.240), step(0.5, turn)) * (0.5 + 0.8 * abs(sin(turn * 6.283))); gloss = 0.4; }
      // Raise the tooling: tilt the face by the slope of h across the screen.
      vec3 sx = dFdx(vWorld), sy = dFdy(vWorld), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      N = normalize(abs(det) * N - slope * 2.2 * near_);
      c *= mix(0.55, 1.0, max(moved, smoothstep(0.0, 0.10, spot.y))); // dim where it meets the stone
    } else if (WHAT > 4.5) { // the measuring stick: a band to every ten centimetres, red and white, black and white in the second half of each metre
      float high = spot.y / ${METER}.0, band = step(0.5, fract(high * 5.0)), half_ = step(0.5, fract(high)), whole = 1.0 - step(0.012, abs(high - floor(high + 0.5)));
      c = mix(mix(vec3(0.75, 0.03, 0.03), vec3(0.02), half_), vec3(0.85), band); c = mix(c, vec3(0.95, 0.75, 0.05), whole);
    } else if (WHAT > 3.5) c = mix(vec3(0.105, 0.110, 0.130), vec3(0.420, 0.405, 0.405), fract(vRoot.x * 3.7 + vRoot.z * 5.1)) * (0.65 + 0.70 * grain); // a loose pebble
    else if (WHAT > 2.5) { // a basket: reeds passing over and under the stakes, a band of fern, everything bleached by weather
      float kind = floor(vStone.y + 0.5), old = fract(vStone.x * 5.7);
      vec2 w = vCap.xy, f = fract(w) - 0.5, wide = max(fwidth(w), vec2(1e-4)); float row = floor(w.y), fine = 1.0 - smoothstep(0.25, 0.8, max(wide.x, wide.y));
      vec3 reed = mix(vec3(0.560, 0.410, 0.200), vec3(0.400, 0.335, 0.225), old), fern = mix(vec3(0.170, 0.235, 0.075), vec3(0.370, 0.165, 0.065), old * 0.8);
      if (kind < 1.5) {
        float over = cos((w.x + row) * 3.14159), strand = cos(f.y * 2.9) * (0.60 + 0.40 * over), stake = cos(f.x * 2.6) * 0.72, top = max(strand, stake);
        float hue = fract(sin(row * 12.99 + floor(vStone.x * 9.0)) * 43.7), band = step(abs(row - 5.0), 1.5);
        vec3 lace = mix(reed * (0.72 + 0.56 * hue), fern * (0.8 + 0.5 * hue), band);
        lace *= 0.86 + 0.28 * texture2D(uDetail, vec2(w.x * 0.35, w.y * 0.9 + row * 0.37)).g; // the grain of the split reed
        c = mix(lace * 0.68, mix(reed * 0.55, lace, step(stake, strand)) * (0.20 + 0.98 * max(top, 0.0)), fine);
        N = normalize(N + vec3(0.0, f.y * 0.9, 0.0) * fine * step(stake, strand));
        c *= kind > 0.5 ? 0.42 : 0.80 + 0.20 * smoothstep(0.0, 3.0, w.y); // dim within, damp at the foot
      } else if (kind < 2.5) { float turn = fract(w.x + w.y * 0.8); c = mix(reed, fern, step(0.72, fract(w.y * 0.27)) * 0.8) * (0.45 + 0.75 * sin(turn * 3.14159)); }
      else c = reed * 1.15;
    } else if (WHAT > 1.5) { // the lectern: carved, worn and cracked in a texture of its own, with a little grit when we are close
      float carved = texture2D(uWrap, vCap.xy).r;
      c = mix(vec3(0.026, 0.028, 0.042), vec3(0.290, 0.300, 0.385), smoothstep(0.02, 0.95, carved)) * (0.90 + 0.20 * rock(uDetail, 1.7).g);
    }
    #endif
    #ifndef PLAIN
    if (WHAT > 0.5 && WHAT < 1.5 && N.y > 0.7) {
      vec2 worn = texture2D(uCaps, vec2((clamp(vCap.x * 0.485 + 0.5, 0.01, 0.99) + step(0.5, fract(vStone.x * 7.3))) * 0.5, vCap.y * 0.485 + 0.5)).rg;
      c *= 0.55 + 1.75 * worn.r;
      rained = 1.0 - smoothstep(0.90, 0.97, vClean); // dry under a roof
      // Water stands in the hollow, and in whatever dips the carving leaves around it.
      pool = smoothstep(0.10, 0.34, worn.g * 0.8 + (0.5 - worn.r) * 0.55 + (texture2D(uDetail, vWorld.xz / 9.0).b - 0.5) * 1.1) * rained * smoothstep(0.93, 0.80, max(abs(vCap.y) / 0.866, abs(vCap.x) * 0.866 + abs(vCap.y) * 0.5));
      c *= mix(1.0, mix(0.66, 0.34, pool), rained); // wet stone is darker, drowned stone darker still
    }
    #endif
    // Moss and lichen where rain can rest.
    float rest = N.y + (grain - 0.5) * 0.5, high = smoothstep(4.0, 15.0, vWorld.y + grain * 4.0) * (1.0 - vClean);
    cover = smoothstep(0.34, 0.60, rest * 0.62 + (grain - 0.5) * 0.9) * high * mossy;
    #ifdef MIRROR
      c = mix(c, vec3(0.165, 0.230, 0.070), cover * 0.94);
    #else
    if (rest > 0.2 && high > 0.0) {
      // Cushions first. Tufts, dry patches and sprigs join in as we come nearer; far off they are too small to see.
      float close = 1.0 - smoothstep(110.0, 170.0, away), tuft = grain, frond = 0.5, dry = grain;
      if (close > 0.0) {
        vec4 patches = rock(uDetail, 13.7);
        float fine = rock(uDetail, 3.1).g;
        tuft = mix(grain, fine, close); frond = mix(0.5, patches.g, close); dry = mix(grain, patches.b, close);
      }
      float deep = dry * 0.5 + tuft * 0.32 + frond * 0.18;
      cover = smoothstep(0.34, 0.60, rest * 0.62 + (deep - 0.5) * 1.5) * high * mossy;
      vec3 moss = mix(vec3(0.075, 0.135, 0.040), vec3(0.235, 0.330, 0.085), smoothstep(0.30, 0.68, deep));
      moss = mix(moss, vec3(0.40, 0.40, 0.15), smoothstep(0.54, 0.76, dry) * 0.45); // drier, yellower patches
      moss *= 0.62 + 0.76 * tuft + (frond - 0.5) * 0.5;
      float reach = 1.0 - smoothstep(10.0, 45.0, away);
      if (reach > 0.0) moss *= max(1.0 + (rock(uDetail, 11.0).r + rock(uDetail, 7.3).r - 0.90) * 1.7 * reach, 0.45); // sprigs
      c *= 1.0 - 0.35 * smoothstep(0.0, 0.5, cover) * (1.0 - cover);     // a dark rim where the cushion meets the stone
      c = mix(c, moss, cover * 0.94);
    }
    #endif
    #endif
    float cut_ = 0.0, halo_ = 0.0, wakes = 0.0;
    #if defined(SIGNED) && !defined(MIRROR)
    if (distance(vWorld.xz, uRing.xy) < uRing.z) for (int k = 0; k < 6; k++) {
      vec3 off = vWorld - uSigns[k].xyz, face = uFaces[k].xyz; float size = uFaces[k].w; if (size < 0.1 || dot(off, off) > size * size * 7.0 || abs(dot(off, face)) > 0.8 || dot(N, face) < 0.75) continue;
      vec3 side = normalize(vec3(face.z, 0.0, -face.x)), rise_ = cross(face, side); vec2 q = vec2(dot(off, side), dot(off, rise_)) / size;
      vec2 hand = (vec2(texture2D(uDetail, on / 5.0).g, texture2D(uDetail, on.yx / 5.0 + 0.4).g) - 0.5) * 0.050; q += hand; // no line quite true: pecked with a harder stone
      float d = sign_(k, q), soft_ = max(fwidth(q.x) * 1.2, 0.018); cut_ = 1.0 - smoothstep(-soft_, soft_, d);
      vec2 lean = vec2(sign_(k, q + vec2(0.02, 0.0)) - d, sign_(k, q + vec2(0.0, 0.02)) - d) / 0.02;
      N = normalize(N - (side * lean.x + rise_ * lean.y) * 1.1 * (smoothstep(-0.075, -0.01, d) - smoothstep(-0.005, 0.03, d))); // the groove's sides
      c = mix(c * (1.0 + 0.22 * (smoothstep(0.0, 0.02, d) - smoothstep(0.02, 0.09, d))), vec3(0.075, 0.075, 0.090) * (0.6 + grain * 0.8), cut_ * 0.80); // bare stone within, a bruised lip about it
      wakes = uSigns[k].w; halo_ = exp(-max(d, 0.0) * 5.5) * (1.0 - cut_);
      break;
    }
    #endif
    #ifndef MIRROR
      // Micro-bumps: every face tilts a little, pit by pit, so the light finds them from wherever it stands. They lie exactly on the painted grain, and flatten as they shrink into the distance.
      float feel = 1.0 - smoothstep(50.0, 190.0, away);
      #ifndef ROCK
        feel *= WHAT > 6.5 ? 0.8 : WHAT > 4.5 || (WHAT > 2.5 && WHAT < 3.5) ? 0.0 : 1.0; // not the book, the baskets or the stick
      #endif
      feel *= (1.0 - 0.55 * cover) * (1.0 - pool);
      if (feel > 0.01) {
        vec2 t = broken(uBump, 8.0).rg * 2.0 - 1.0; vec3 lean = mix(sideA, sideB, turned_) * t.x + mix(upA, upB, turned_) * t.y; float close = 1.0 - smoothstep(12.0, 48.0, away);
        if (close > 0.0) { t = rock(uBump, 2.7).rg * 2.0 - 1.0; lean += (sideA * t.x + upA * t.y) * 0.7 * close; } // finer, for when we stand before it
        #ifdef TURNS
          lean = turnedBy * lean;
        #endif
        N = normalize(N + (lean - N * dot(lean, N)) * feel * 0.8);
      }
    #endif
    float open = smoothstep(-0.5, 5.0, up);
    #ifndef BAKED
    c *= 0.82; // wet
    float wash = 1.0 - smoothstep(0.3, 2.6, vWorld.y + (grain - 0.5) * 2.2);
    c = mix(c, c * vec3(0.50, 0.62, 0.52) + vec3(0.004, 0.012, 0.006), wash * step(up, 30.0)); // weed and wet where the tide reaches
    #endif
    float facing = max(dot(N, SUN), 0.0), sun = facing > 0.0 || up < 2.0 ? sunAt(vWorld, N * 0.22 + vec3(0.0, 0.05, 0.0)) : 0.0;
    vec3 lit = c * (SUNLIGHT * facing * sun * 0.85 + skylight(N) * mix(0.35, 1.0, open) * sky_);
    lit += c * vec3(0.30, 0.42, 0.12) * uAmb * max(-N.y * 0.5 + 0.5, 0.0) * (1.0 - open * 0.6) * (WHAT > 6.5 ? 0.25 : 1.0); // green bounced off the meadow
    // Under the cover, light comes in low between the columns and up off the wet floor, more from the sun's side: enough to read the carving by.
    #ifdef BAKED
    lit += uAmb * c * (vec3(0.50, 0.55, 0.66) * max(-N.y, 0.0) + mix(vec3(0.16, 0.19, 0.25), vec3(0.62, 0.42, 0.28), max(dot(N, normalize(vec3(SUN.x, 0.0, SUN.z))), 0.0) * uHour.y) * (1.0 - abs(N.y))) * pow(sky_, 2.0) * 1.9 * smoothstep(0.92, 0.70, sky_);
    #endif
    vec3 col = develop(lit);
    #ifndef MIRROR
      #ifdef SIGNED
      if (wakes > 0.0) { // light wells up in the groove and spills on the stone about it
        float breath = 0.94 + 0.06 * sin(uTime * ${cycles(30)}), w = wakes * breath;
        col = mix(col, mix(vec3(0.85, 0.36, 0.10), vec3(1.0, 0.86, 0.56), w * w) * (0.55 + 0.65 * w), cut_ * smoothstep(0.0, 0.35, w)); col += vec3(1.0, 0.50, 0.18) * halo_ * w * w * 0.55;
      }
      #endif
      col += sheen(normalize(vWorld - cameraPosition), normalize(N + vec3(grain - 0.5, 0.0, 0.5 - grain) * 0.22 * (1.0 - 0.85 * pool)), 0.25 + 0.75 * sun) * mix(0.45, 0.8, smoothstep(0.5, 0.9, N.y)) * (1.0 + 0.9 * pool) * gloss * (WHAT > 5.5 ? mix(vec3(1.0), c * 3.0 + 0.25, 0.7) : vec3(1.0));
      #ifndef ROCK
      if (film > 0.0) {
        // The black film is a dark mirror. It gives back the underside of the roof, the six pillars, and the sky between them, each found by following the ray.
        vec3 look = normalize(vWorld - cameraPosition), up_ = normalize(mix(N, vec3(0.0, 1.0, 0.0), 0.85) + vec3(grain - 0.5, 0.0, 0.5 - grain) * 0.006), R = reflect(look, up_); R.y = max(R.y, 0.01); R = normalize(R);
        float size = uDry[0].z / 0.72, high = (uDry[1].z - vWorld.y) / R.y, near_ = 1e5; vec2 off = vWorld.xz - uDry[0].xy; vec3 seen_ = skyColor(R, 0.4);
        vec2 cs = uDry[1].xy, at = off + R.xz * high, q = abs(vec2(at.x * cs.x - at.y * cs.y, at.x * cs.y + at.y * cs.x)); // the roof, six-sided
        if (size > 1.0 && length(off) < size && high > 0.0) {
          if (max(q.x, dot(q, vec2(0.5, 0.866))) < size * 0.745) { float r = length(at) / size; seen_ = develop(uAmb * vec3(0.060, 0.062, 0.072) * (0.55 + 0.9 * texture2D(uDetail, at * 0.09).g) * mix(0.7, 1.5, smoothstep(0.35, 0.80, r))); near_ = high; }
          float run = max(length(R.xz), 1e-4); vec2 way = R.xz / run;
          for (int k = 0; k < 6; k++) {
            float a = (float(k) + 0.5) * 1.0472; vec2 l = vec2(cos(a), sin(a)) * size * 0.634, post = vec2(l.x * cs.x + l.y * cs.y, -l.x * cs.y + l.y * cs.x) - off;
            float along = dot(post, way), side = dot(post, vec2(-way.y, way.x)), wide = size * 0.062, t = along / run;
            if (along > 0.0 && abs(side) < wide && t < near_) { vec2 n = -way * sqrt(1.0 - side * side / (wide * wide)) - vec2(-way.y, way.x) * side / wide; vec3 n3 = vec3(n.x, 0.0, n.y); float tall = vWorld.y + R.y * t;
              seen_ = develop(vec3(0.150, 0.125, 0.115) * (0.6 + 0.8 * texture2D(uDetail, vec2(side, tall) * 0.12 + float(k) * 0.3).g) * (SUNLIGHT * max(dot(n3, SUN), 0.0) * 0.75 + skylight(n3) * 0.6)); near_ = t; }
          }
        }
        float graze = pow(1.0 - clamp(-dot(look, up_), 0.0, 1.0), 3.0);
        col = mix(col, seen_ * mix(0.42, 0.95, graze), film);
      }
      #endif
      #ifndef PLAIN
      if (rained > 0.0) {
        // A film of rain gives back the sky; the puddles give it back clearly, broken by the rings of falling drops.
        vec3 look = vWorld - cameraPosition; float far = length(look), t = uTime / ${LOOP}.0; look /= far;
        vec2 drops = far < 130.0 ? (ring(vWorld.xz / 1.5, 163.0, t) + ring(vWorld.xz / 1.05 + 5.3, 191.0, t)) * (1.0 - smoothstep(50.0, 130.0, far)) : vec2(0.0);
        float level = mix(0.88, 1.0, pool) * smoothstep(0.80, 0.97, N.y); // water lies level, whatever way the stone's own facets lean: else each would hold its own slice of the moon
        vec3 flat_ = normalize(mix(N, vec3(0.0, 1.0, 0.0), level) + vec3(grain - 0.5, 0.0, 0.5 - grain) * 0.35 * (1.0 - pool) + vec3(drops.x, 0.0, drops.y) * (0.35 + 0.65 * pool) * 1.6);
        vec3 R = reflect(look, flat_); R.y = abs(R.y) + 0.02; R = normalize(R);
        float graze = pow(1.0 - clamp(-dot(look, flat_), 0.0, 1.0), 3.0);
        col = mix(col, skyColor(R, mix(3.5, 0.3, pool)) * mix(1.0, 1.10, pool), rained * mix(0.07 + 0.42 * graze, 0.24 + 0.72 * graze, pool));
        col += vec3(0.55, 0.60, 0.68) * min(length(drops) * 1.6, 0.5) * (0.4 + 0.6 * pool); // the lip of each ring catches the light
      }
      #endif
    #endif
    // Turf creeps up the foot in ragged tufts. It borrows only the meadow's broad colour, so nothing smears down the side.
    if (up < 1.7) {
      float tufts = textureGrad(uDetail, on.yx / 11.0, onX.yx / 11.0, onY.yx / 11.0).r, foot = (1.0 - smoothstep(0.0, 0.9, up + (tufts - 0.45) * 1.3)) * max(1.0 - vClean * 1.45, 0.0);
      vec2 at = vWorld.xz / ${2 * HALF}.0 + 0.5;
      col = mix(col, mix(textureLod(uShade, at, 3.0).rgb, textureLod(uPaint, at, 4.0).rgb, sun) * (0.40 + 0.95 * tufts), foot);
    }
    gl_FragColor = vec4(haze(col, vWorld - cameraPosition), SOLID);
  }
`;

