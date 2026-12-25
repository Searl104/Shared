/* Sound bends round corners. From one point to another with something in the way, it follows a taut string: over, under, or round either side.
   We cut each thing in the way with a flat sheet through both points, once upright and once lying across, and wrap the string about the cut. What else the string runs into is wrapped as well. */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const GAP = 0.04, FARTHEST = 6, SOUND = 343; // metres: how far off the surface the string runs, and the longest detour worth hearing
/* How much of the loudness is left at a pitch after a detour `extra` metres longer than the straight way: Maekawa's rule for sound screens. */
export const bend = (extra, pitch) => 1 / (3 + 40 * extra * pitch / SOUND);
export const dulling = (extra, pitch) => 10 * Math.log10(bend(extra, pitch * 4) / bend(extra, pitch)); // decibels lost two octaves up, beyond those lost at the pitch itself

const corners = new WeakMap(); // each thing as [corners, edges between them], a little larger than it is
function wire(t) {
  let w = corners.get(t); if (w) return w; const p = [], e = [], ring = t.box ? [[t.box[0] - GAP, t.box[2] - GAP], [t.box[3] + GAP, t.box[2] - GAP], [t.box[3] + GAP, t.box[5] + GAP], [t.box[0] - GAP, t.box[5] + GAP]] : Array.from({ length: 10 }, (_, k) => { const r = (t.post[2] + GAP) / Math.cos(Math.PI / 10), a = k * Math.PI / 5; return [t.post[0] + Math.cos(a) * r, t.post[1] + Math.sin(a) * r]; });
  const [low, top] = t.box ? [t.box[1], t.box[4]] : [t.post[3], t.post[4]], n = ring.length; for (const [x, z] of ring) p.push([x, low - GAP, z], [x, top + GAP, z]); for (let k = 0; k < n; k++) { const j = (k + 1) % n; e.push([k * 2, k * 2 + 1], [k * 2, j * 2], [k * 2 + 1, j * 2 + 1]); }
  corners.set(t, w = [p, e]); return w;
}
function cut(t, o, along, up, off, out) { // where the sheet through o crosses the thing, as [along, up]
  const [p, e] = wire(t), side = p.map(q => dot(minus(q, o), off)); for (const [a, b] of e) if (side[a] * side[b] < 0) { const s = side[a] / (side[a] - side[b]), q = minus(p[a].map((v, k) => v + (p[b][k] - v) * s), o); out.push([dot(q, along), dot(q, up)]); }
}
function wrap(points, far, sign) { // the string from [0, 0] to [far, 0] on one side of the points; null if an end is hemmed in
  const start = [0, 0], end = [far, 0], all = [start, end, ...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; }, hull = [...half(all), ...half(all.slice().reverse())]; // counterclockwise
  const n = hull.length, a = hull.indexOf(start), b = hull.indexOf(end); if (a < 0 || b < 0) return null; const way = []; for (let k = (a + sign + n) % n; k !== b; k = (k + sign + n) % n) way.push(hull[k]); return way;
}
/* Every open way from a to b round `thing`, as [{ places: the bends in order from a, extra, long }]. size: how near b is near enough. pitch: the sound's own. cast: the ear's own. */
export function detours(cast, a, b, thing, size, pitch) {
  const to = minus(b, a), far = Math.hypot(...to), along = to.map(v => v / far), found = []; let off = cross(along, [0, 1, 0]); const flat = Math.hypot(...off); if (!thing || far < 0.1) return found; off = flat < 0.05 ? [1, 0, 0] : off.map(v => v / flat); const up = cross(off, along);
  for (const [u, m] of [[up, off], [off, up]]) for (const sign of [1, -1]) {
    const met = [thing]; for (let tries = 0; tries < 4; tries++) {
      const points = []; for (const t of met) cut(t, a, along, u, m, points); const way = wrap(points, far, sign); if (!way?.length) break;
      const places = way.map(([s, h]) => a.map((v, k) => v + along[k] * s + u[k] * h)); let long = 0, stop = null, from = a; for (const q of [...places, b]) { long += Math.hypot(...minus(q, from)); from = q; } if (long - far > FARTHEST) break;
      from = a; for (const q of [...places, b]) { const d = minus(q, from), l = Math.hypot(...d), reach = q === b ? l - size : l; if (reach > 1e-3) stop = cast(from, d.map(v => v / l), reach); if (stop) break; from = q; }
      if (!stop) { found.push({ places, long, extra: long - far }); break; } if (!stop.thing || met.includes(stop.thing)) break; met.push(stop.thing); // the ground, or no way past
    }
  }
  const sum = found.reduce((s, f) => s + bend(f.extra, pitch), 0); for (const f of found) f.share = bend(f.extra, pitch) / Math.max(sum, 1); return found;
}
