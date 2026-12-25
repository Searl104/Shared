// Makes shelter.glb in this folder: the untextured shelter in named pieces, before ../../shelter/shelter.glb took its place. Kept for its measurements.
// Metres, y up, the platform at 0. Materials say what a face is; the colour's grey is how much sky a spot sees, and its alpha the stone's own tone.
const fs = require('fs'), path = require('path');
/* The cover over the lectern: six columns, a ring of beams, one low roof. The basalt keeps its own angles; the mason only answered them.
   Built in world units (the platform at 0), then brought to 1: 20 across, 14 to the eaves. Every face is flat, every edge knocked off by hand.
   Parts (aStone.y, whole number): 0 stone as it split, 1 cut and honed, 2 the roof's weather side, 3 footings; the rest of the number is how much sky the spot sees. */
const place = [], facing = [], stone = [], names = []; let piece = ''; const SIXTH = Math.PI / 3, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q); }, noise = (x, y) => { const i = Math.floor(x), t = sm(x - i); return lerp(hash(i, y), hash(i + 1, y), t) * 2 - 1; };
// A flat face, given its corners in order; the shader turns it to whichever side we see.
const face = (points, part, tone, sky) => { for (let k = 1; k < points.length - 1; k++) { const [a, b, c] = [points[0], points[k], points[k + 1]], u = b.map((x, n) => x - a[n]), v = c.map((x, n) => x - a[n]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-6) continue;
  const e = [n[0] / l * 20, n[1] / l * 14, n[2] / l * 20], m = Math.hypot(...e); names.push(piece); for (const p of [a, b, c]) { place.push(p[0] / 20, p[1] / 14, p[2] / 20); facing.push(e[0] / m, e[1] / m, e[2] / m); stone.push(tone, part + 0.04 + 0.9 * Math.min(Math.max(typeof sky === 'function' ? sky(p) : sky, 0), 1)); } } };
const strip = (a, b, part, tone, sky) => { for (let k = 0; k < a.length - 1; k++) face([a[k], a[k + 1], b[k + 1], b[k]], part, tone, sky); };
/* A face with a long six-sided panel sunk in it, its ends cut to the basalt's own angle. `on(x, y, in)` puts a spot of the face in the world; `edge(side, y)` is half its width there. */
function panel(on, y0, y1, edge, { rim = 0.24, end = 0.45, deep = 0.10, bevel = 0.09, rows = 10, part = 0, tone, sky }) {
  const w = Math.min(edge(-1, y0), edge(1, y0), edge(-1, y1), edge(1, y1)) - rim, tall = w * 0.577, lo = y0 + end, hi = y1 - end, a = lo + tall, b = hi - tall, w2 = w - bevel, lo2 = lo + bevel * 1.155, hi2 = hi - bevel * 1.155, a2 = lo2 + w2 * 0.577, b2 = hi2 - w2 * 0.577, ys = Array.from({ length: rows + 1 }, (_, k) => k / rows);
  for (const s of [-1, 1]) {
    strip(ys.map(t => { const y = lerp(y0, y1, t); return on(s * edge(s, y), y, 0); }), ys.map(t => on(s * w, lerp(a, b, t), 0)), part, tone, sky);
    face([on(s * edge(s, y0), y0, 0), on(s * w, a, 0), on(0, lo, 0), on(0, y0, 0)], part, tone, sky); face([on(s * edge(s, y1), y1, 0), on(s * w, b, 0), on(0, hi, 0), on(0, y1, 0)], part, tone, sky);
    strip(ys.map(t => on(s * w, lerp(a, b, t), 0)), ys.map(t => on(s * w2, lerp(a2, b2, t), deep)), 1, tone, p => sky(p) * 0.8);
    face([on(s * w, a, 0), on(0, lo, 0), on(0, lo2, deep), on(s * w2, a2, deep)], 1, tone, sky); face([on(s * w, b, 0), on(0, hi, 0), on(0, hi2, deep), on(s * w2, b2, deep)], 1, tone, sky);
  }
  face([on(0, lo2, deep), on(w2, a2, deep), on(w2, b2, deep), on(0, hi2, deep), on(-w2, b2, deep), on(-w2, a2, deep)], 1, tone, p => sky(p) * 0.92);
}
const RING = 12.68, FEET = 0.62, HEAD = 11.05;
for (let k = 0; k < 6; k++) {
  piece = 'Column ' + (k + 1); const a = SIXTH * (k + 0.5), px = Math.cos(a) * RING, pz = Math.sin(a) * RING, tone = 0.25 + 0.5 * hash(k, 3), open = p => lerp(0.98, 0.70, sm((p[1] - 7) / 5));
  const spoke = (n, r, y) => { const t = a + SIXTH * n; return [px + Math.cos(t) * r, y, pz + Math.sin(t) * r]; }; // the stone's corners point along the ring's own lines
  // Each footing and head is one six-sided stone, its edges bevelled once.
  const turned = (list, part, sky) => { for (let q = 0; q < list.length - 1; q++) for (let n = 0; n < 6; n++) { const [[r0, y0], [r1, y1]] = [list[q], list[q + 1]], v = (m, r) => 1 + 0.016 * noise(m % 6 * 3.1 + k, q > 0 && q < list.length - 1 ? 2 : 4); face([spoke(n, r0 * v(n), y0), spoke(n + 1, r0 * v(n + 1), y0), spoke(n + 1, r1 * v(n + 1), y1), spoke(n, r1 * v(n), y1)], part, tone, sky); } };
  turned([[2.30, -0.7], [2.30, 0.40], [2.10, 0.60], [1.40, 0.62]], 3, 0.8);
  turned([[1.50, 0.62], [1.50, 0.98], [1.36, 1.12], [1.2, 1.12]], 3, 0.8);
  // The shaft: one column, drawn in a little toward the top. Its corners were worn by whoever leaned there.
  const radius = y => lerp(1.36, 1.20, (y - FEET) / (HEAD - FEET)), wear = (n, y) => { const m = ((n % 6) + 6) % 6, near = noise(y * 1.3 + m * 5.7 + k * 11, m), chip = Math.max(noise(y * 2.9 + m * 9.1 + k * 3, m + 20) - 0.45, 0); return 0.050 + 0.018 * near + 0.16 * chip; }, rows = 13;
  for (let n = 0; n < 6; n++) {
    const t = a + SIXTH * (n + 0.5), c = Math.cos(t), s = Math.sin(t), on = (x, y, deep) => { const out = radius(y) * 0.866 - deep; return [px + c * out - s * x, y, pz + s * out + c * x]; }, edge = (side, y) => radius(y) / 2 - wear(side > 0 ? n + 1 : n, y);
    panel(on, 1.12, HEAD, edge, { rim: 0.13, end: 0.62, deep: 0.085, bevel: 0.075, rows, tone, sky: open });
    const t2 = t + SIXTH, c2 = Math.cos(t2), s2 = Math.sin(t2), next = (x, y) => { const out = radius(y) * 0.866; return [px + c2 * out - s2 * x, y, pz + s2 * out + c2 * x]; }, ys = Array.from({ length: rows + 1 }, (_, q) => lerp(1.12, HEAD, q / rows));
    strip(ys.map(y => on(edge(1, y), y, 0)), ys.map(y => next(-(radius(y) / 2 - wear(n + 1, y)), y)), 0, Math.min(tone + 0.25, 1), open);
  }
  turned([[1.10, 11.0], [1.30, 11.02], [1.34, 11.10], [1.34, 11.22], [1.95, 11.78], [2.02, 11.86], [2.02, 12.22], [1.2, 12.24]], 0, p => lerp(0.75, 0.6, sm((p[1] - 11.2) / 0.8)));
}
// The beams: six lengths, mitred over the columns, three long panels on each face within and without.
const side = (k, r, along, y) => { const t = SIXTH * k, out = r * 0.866; return [Math.cos(t) * out + Math.sin(t) * along, y, Math.sin(t) * out - Math.cos(t) * along]; };
for (let k = 0; k < 6; k++) {
  piece = 'Beam ' + (k + 1); const tone = 0.3 + 0.4 * hash(k, 8), B0 = 12.22, B1 = 13.46, OUT = 13.42, IN = 11.94, C = 0.09;
  for (const [r, way, sky] of [[OUT, 1, () => 0.80], [IN, -1, () => 0.72]]) {
    const half = r / 2, cell = r / 3; for (let q = 0; q < 3; q++) { const mid = (q - 1) * cell; // the panels lie on their sides here
      panel((x, y, deep) => side(k, r - way * deep / 0.866, mid + y, (B0 + C + B1) / 2 + x), -cell / 2, cell / 2, () => (B1 - B0 - C) / 2, { rim: 0.24, end: 0.30, deep: 0.085, bevel: 0.075, rows: 1, tone, sky }); }
    face([side(k, r, -half, B0 + C), side(k, r, half, B0 + C), side(k, r - way * C, (r - way * C) / 2, B0), side(k, r - way * C, -(r - way * C) / 2, B0)], 0, tone + 0.2, sky);
  }
  face([side(k, OUT - C, -(OUT - C) / 2, B0), side(k, OUT - C, (OUT - C) / 2, B0), side(k, IN + C, (IN + C) / 2, B0), side(k, IN + C, -(IN + C) / 2, B0)], 0, tone, 0.62);
}
// The roof: one low stone, cut like a crystal. [radius to a corner, height, part, sky, how chipped]
piece = 'Roof'; const roof = [[13.3, 13.46, 0, 0.62, 0], [15.75, 13.46, 0, 0.72, 0], [15.83, 13.58, 1, 0.55, 0], [16.17, 13.58, 1, 0.55, 0], [16.25, 13.46, 0, 0.75, 0], [16.92, 13.46, 0, 0.8, 0.3], [17.22, 13.72, 0, 0.9, 1], [17.22, 14.30, 0, 0.95, 0.2], [17.10, 14.37, 1, 0.7, 0], [17.10, 14.47, 1, 0.7, 0], [17.22, 14.54, 0, 0.95, 0.2], [17.22, 14.74, 0, 0.95, 1], [16.96, 14.96, 2, 0.95, 0.6], [10.2, 15.86, 2, 0.95, 0], [10.08, 16.20, 2, 0.7, 0.5], [9.86, 16.34, 2, 1, 0.4], [4.5, 17.05, 2, 1, 0], [4.38, 17.42, 2, 0.7, 0.4], [4.14, 17.55, 2, 1, 0.3], [0, 17.72, 2, 1, 0]];
const spot = (n, k, t) => { const [r, y, , , rough] = roof[n], f = t * 2 - 1, id = k + t, chip = rough * (0.045 * noise(id * 9 + n * 0.1, 40) + 0.20 * Math.max(noise(id * 23, 41 + (n < 9 ? 0 : 1)) - 0.60, 0)); return side(k, r - Math.abs(chip) * 0.9, f * (r - Math.abs(chip) * 0.9) / 2, y + (n > 10 ? -1 : 1) * Math.abs(chip) * 0.55); };
const cuts = 10; for (let k = 0; k < 6; k++) for (let n = 0; n < roof.length - 1; n++) { const [, , , sky0] = roof[n], [, , part, sky1] = roof[n + 1], many = r => Array.from({ length: cuts + 1 }, (_, q) => spot(r, k, q / cuts)); strip(many(n), many(n + 1), part, 0.30 + 0.35 * hash(k, n < 12 ? 60 : n < 16 ? 61 : 62), Math.min(sky0, sky1) * 0.5 + 0.5 * sky1); }
// The ceiling: a honeycomb, nineteen cells, each cut up into the stone in two steps; the one above the book is cut deepest.
piece = 'Ceiling'; const SOFFIT = 13.40, CELL = 4.06; for (let k = 0; k < 6; k++) face([side(k, 12.1, -6.05, SOFFIT + 0.22), side(k, 12.1, 6.05, SOFFIT + 0.22), side(k, 8.6, 4.3, SOFFIT + 0.22), side(k, 8.6, -4.3, SOFFIT + 0.22)], 0, 0.4, 0.58);
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
  if (Math.abs(i + j) > 2) continue;
  const u = SIXTH / 2, v = SIXTH * 1.5, x = (Math.cos(u) * i + Math.cos(v) * j) * CELL, z = (Math.sin(u) * i + Math.sin(v) * j) * CELL, far = Math.max(Math.abs(i), Math.abs(j), Math.abs(i + j)), tone = 0.25 + 0.4 * hash(i * 3 + 9, j + 5), core = far === 0;
  const ring = (ap, y) => Array.from({ length: 6 }, (_, n) => { const t = SIXTH * n; return [x + Math.cos(t) * ap / 0.866, y, z + Math.sin(t) * ap / 0.866]; }), half = CELL / 2;
  const steps = [[half, 0, 0, 0.66], [half - 0.22, 0, 0, 0.66], [half - 0.30, 0.08, 1, 0.62], [half - 0.34, 0.52, 1, 0.50], [half - 0.74, 0.58, 1, 0.56], [half - 0.80, 0.98, 1, 0.42]]; if (core) steps.push([half - 1.14, 1.04, 1, 0.52], [half - 1.20, 1.44, 1, 0.40]);
  const rings = steps.map(([ap, y]) => ring(ap, SOFFIT + y)); for (let q = 0; q < rings.length - 1; q++) for (let n = 0; n < 6; n++) face([rings[q][n], rings[q][(n + 1) % 6], rings[q + 1][(n + 1) % 6], rings[q + 1][n]], steps[q + 1][2], tone, steps[q + 1][3]);
  face(rings.at(-1), 1, tone, core ? 0.46 : 0.52);
  for (let n = 0; n < 6; n++) { const t = SIXTH * (n + 0.5), nx = x + Math.cos(t) * CELL, nz = z + Math.sin(t) * CELL; if (Math.hypot(nx, nz) > CELL * 2.02) { const p = rings[0][n], q = rings[0][(n + 1) % 6]; face([p, q, [q[0], SOFFIT + 0.24, q[2]], [p[0], SOFFIT + 0.24, p[2]]], 0, tone, 0.45); } }
}

const lib = require('./glb.js'), METER = 5, T = place.length / 9, P = Float64Array.from(place, (v, k) => v * [20, 14, 20][k % 3]);
// Turn every face outward: the side from which more of the open air can be seen.
const ways = Array.from({ length: 14 }, (_, k) => { const y = 1 - (k + 0.5) / 14 * 2, r = Math.sqrt(1 - y * y), a = k * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function blocked(o, d) { for (let k = 0; k < T * 9; k += 9) { const ax = P[k], ay = P[k + 1], az = P[k + 2], e1x = P[k + 3] - ax, e1y = P[k + 4] - ay, e1z = P[k + 5] - az, e2x = P[k + 6] - ax, e2y = P[k + 7] - ay, e2z = P[k + 8] - az, px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) continue; const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue; if ((e2x * qx + e2y * qy + e2z * qz) / det > 0) return true; } return false; }
const parts = new Map(), WHAT = ['Split basalt', 'Honed basalt', 'Roof', 'Footing']; let turned = 0;
for (let t = 0; t < T; t++) {
  const c = [0, 1, 2].map(k => [P[t * 9 + k * 3], P[t * 9 + k * 3 + 1], P[t * 9 + k * 3 + 2]]), u = c[1].map((x, n) => x - c[0][n]), v = c[2].map((x, n) => x - c[0][n]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); n = n.map(x => x / l);
  const mid = [0, 1, 2].map(k => (c[0][k] + c[1][k] + c[2][k]) / 3), free = s => ways.reduce((sum, d) => { const f = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) * s; return f > 0.1 && !blocked(mid.map((x, k) => x + n[k] * s * 0.004), d) ? sum + f : sum; }, 0);
  const back = free(-1) > free(1); if (back) { n = n.map(x => -x); turned++; }
  const what = Math.floor(stone[t * 6 + 1]), key = names[t] + '|' + what, part = parts.get(key) ?? parts.set(key, { piece: names[t], material: what, position: [], normal: [], colour: [] }).get(key);
  for (const k of back ? [0, 2, 1] : [0, 1, 2]) { part.position.push(...c[k].map(x => x / METER)); part.normal.push(...n); const sky = (stone[(t * 3 + k) * 2 + 1] - what - 0.04) / 0.9; part.colour.push(sky, sky, sky, stone[(t * 3 + k) * 2]); }
}
const looks = [[0.20, 0.21, 0.25], [0.31, 0.34, 0.41], [0.17, 0.18, 0.21], [0.24, 0.24, 0.26]].map((c, k) => ({ name: WHAT[k], doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: 0, roughnessFactor: [0.95, 0.7, 0.85, 0.95][k] } }));
fs.writeFileSync(path.join(__dirname, 'shelter.glb'), lib.write([...parts.values()], looks, 'Shelter')); console.log(T, 'triangles,', turned, 'turned outward,', new Set(names).size, 'pieces');
