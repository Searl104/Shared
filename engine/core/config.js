// How it works: at load the GPU paints the island (with its light and shadows), the clouds and the
// waves into textures, once. Every frame after that only looks those paintings up, which keeps it fast.
const LOOP = 120;                  // seconds; all motion repeats exactly
const METER = 5;                   // units to one metre: the lectern stands about a metre tall
const SCALE = 10, SPAN = 960;      // island size, and the width its height map covers
const HALF = 420;                  // half the width the island painting covers
const PAINT = 2048, CLOUDS = 2048, WAVES = 512, SHADOW = 2048;
const REACH = 3200;                // how far the sea runs
const glsl = n => n.toFixed(6);
const cycles = n => glsl(2 * Math.PI * n / LOOP); // n whole cycles per loop

