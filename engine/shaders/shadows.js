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
const PLANTS_SEEN = 520; // how far off the last plant fades
const SHADOWS = /* glsl */`
  precision highp sampler2DShadow;
  uniform sampler2DShadow uFarDepth, uNearDepth;
  uniform sampler2D uNearCast; // the same view as plain distance; its small mipmaps tell how far off the caster is
  uniform mat4 uFarSun, uNearSun;
  uniform float uNearTall;
  float sunAt(vec3 p, vec3 off) {
    vec3 s = (uFarSun * vec4(p + off * 1.6, 1.0)).xyz;
    #ifdef MIRROR
      return textureLod(uFarDepth, s, 0.0);
    #else
      vec3 n = (uNearSun * vec4(p + off, 1.0)).xyz;
      vec2 edge = abs(n.xy - 0.5);
      float fine = 1.0 - smoothstep(0.43, 0.49, max(edge.x, edge.y)), lit = 0.0, wide = 0.0;
      if (fine < 1.0) {
        const vec2 r = vec2(0.28 / 860.0, 0.20 / 145.0);
        wide = (textureLod(uFarDepth, s + vec3(r, 0.0), 0.0) + textureLod(uFarDepth, s - vec3(r, 0.0), 0.0)) * 0.5;
      }
      if (fine > 0.0) {
        // Crisp at the foot of a stone, softer the farther its shadow has come.
        float gap = max(n.z - textureLod(uNearCast, n.xy, 3.0).r, 0.0) * 1190.0;
        vec2 r = clamp(gap * 0.006, 0.05, 0.55) / vec2(${NEAR_W}.0, uNearTall);
        float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
        vec2 u = vec2(cos(a), sin(a)), v = vec2(-u.y, u.x);
        lit = (textureLod(uNearDepth, vec3(n.xy + u * r, n.z), 0.0) + textureLod(uNearDepth, vec3(n.xy - u * r * 0.85, n.z), 0.0)
             + textureLod(uNearDepth, vec3(n.xy + v * r * 0.65, n.z), 0.0) + textureLod(uNearDepth, vec3(n.xy - v * r * 0.45, n.z), 0.0)
             + textureLod(uNearDepth, n, 0.0)) * 0.2;
      }
      return mix(wide, lit, fine);
    #endif
  }`;
// No two groups alike: every column rises, sinks or has broken off by its own amount, set by where the group stands.
// `grown` says the same thing to the drone, so it knows how high each group really is. Keep the two in step.
const GROW = /* glsl */`
  attribute vec4 aColumn; // centre, tone, height
  float grow(vec3 root) {
    float s = root.x * 0.37 + root.z * 0.53, far = length(aColumn.xy);
    float k = 0.10 * sin(s + aColumn.z * 41.0) + 0.09 * sin(s * 1.7 + aColumn.z * 97.0) + 0.24 * dot(aColumn.xy, vec2(cos(s * 2.3), sin(s * 2.3)));
    k -= 0.55 * smoothstep(0.35, 0.75, sin(s * 3.1 + aColumn.z * 67.0)) * smoothstep(0.45, 0.70, far);
    return position.y > -0.9 ? clamp(k, -0.62, 0.16) * aColumn.w : 0.0;
  }`;
const grown = ([x, z, tone, tall], root) => {
  const s = root.x * 0.37 + root.z * 0.53, ease = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const k = 0.10 * Math.sin(s + tone * 41) + 0.09 * Math.sin(s * 1.7 + tone * 97) + 0.24 * (x * Math.cos(s * 2.3) + z * Math.sin(s * 2.3))
    - 0.55 * ease(0.35, 0.75, Math.sin(s * 3.1 + tone * 67)) * ease(0.45, 0.70, Math.hypot(x, z));
  return Math.min(Math.max(k, -0.62), 0.16) * tall;
};
const casterVertex = `
#ifdef USE_INSTANCING
${GROW}
#endif
void main() {
  #ifdef USE_INSTANCING
    vec4 w = vec4((instanceMatrix * vec4(position.x, position.y + grow(instanceMatrix[3].xyz), position.z, 1.0)).xyz, 1.0);
  #else
    vec4 w = vec4(position, 1.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const casterFragment = 'void main() { gl_FragColor = vec4(gl_FragCoord.z); }';
