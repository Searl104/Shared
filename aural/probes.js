/* Method 3: probes, like those that hold baked light. At each point of a grid, method 1 has listened long beforehand, with many bounces and round every corner, and what it heard is kept: how loud each kind of rain and surf is from each of twelve directions, and how echoes linger there.
   While listening, the four probes about the head are blended, leaving out any it cannot see, so sound does not leak through walls. No rays are spent on rain or surf.
   The world's own sources stay live, as in method 1, and may move. Their long echo comes from the probes by the source and by the head.
   The bake is made by dev-tools/bake-aural.mjs and must be made again when the room changes. */
import { KINDS, BOUNCE, makeEar } from './listening.js';
export const FIELD = ['stone', 'leaves', 'sand', 'water', 'surf', 'roof']; // the kinds that are baked
export const DIRS = [[0, 1, 0]]; for (const [y, turn] of [[1 / Math.sqrt(5), 0], [-1 / Math.sqrt(5), 0.5]]) for (let k = 0; k < 5; k++) { const a = (k + turn) * 2 * Math.PI / 5; DIRS.push([Math.sin(a) * 2 / Math.sqrt(5), y, -Math.cos(a) * 2 / Math.sqrt(5)]); } DIRS.push([0, -1, 0]); // the corners of an icosahedron: up, two rings of five, down
export const FACES = [0, 1, 2, 3, 4].flatMap(k => { const j = (k + 1) % 5; return [0, 1 + k, 1 + j, 1 + k, 6 + k, 1 + j, 6 + k, 6 + j, 1 + j, 11, 6 + j, 6 + k]; });
const N = DIRS.length, K = FIELD.length, EARS = 1.6, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const stamp = (world, area) => JSON.stringify([world.things, area, world.sea]); // tells whether a bake is of this room as it is

/* area: { west, east, north, south } where a head may be. Returns plain numbers, ready to keep in a file. */
export function bakeProbes(world, area, step = 1.45, rays = 9000) {
  const ear = makeEar(Object.create(world, { sources: { value: [] }, dry: { value: false } })), { sounds, thrown, strength, beyond } = ear.tools, w = Math.round((area.east - area.west) / step) + 1, d = Math.round((area.south - area.north) / step) + 1, field = new Float32Array(w * d * K * N), good = [], tail = [], last = [];
  const inside = p => world.things.some(({ box: b, post: o }) => b ? p[0] > b[0] && p[0] < b[3] && p[1] > b[1] && p[1] < b[4] && p[2] > b[2] && p[2] < b[5] : Math.hypot(p[0] - o[0], p[2] - o[1]) < o[2] && p[1] > o[3] && p[1] < o[4]), any = () => { const y = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const at = j * w + i, x = area.west + (area.east - area.west) * i / (w - 1), z = area.north + (area.south - area.north) * j / (d - 1), p = [x, Math.max(world.land(x, z), -0.7) + EARS, z]; good.push(inside(p) ? 0 : 1); if (!good[at]) { tail.push(0); last.push(0); continue; }
    const add = (dir, kind, v) => { const share = DIRS.map(e => Math.max(dot(e, dir), 0) ** 6), sum = share.reduce((a, b) => a + b), k = FIELD.indexOf(kind); share.forEach((s, n) => { field[(at * K + k) * N + n] += v / rays * s / sum; }); };
    for (let k = 0; k < rays; k++) { const first = any(); let from = p, dir = first, left = 1; for (let n = 0; n < 5; n++) { const hit = ear.cast(from, dir); if (!hit) break; const kind = sounds(hit); if (kind) add(first, kind, left * strength(kind, hit, dir)); left *= BOUNCE[hit.of].keeps; dir = thrown(hit, dir); from = hit.at.map((v, q) => v + hit.normal[q] * 0.01); } }
    ear.heard = (dir, kind, v) => add(dir, kind, v); for (let k = 0; k < rays / 10; k++) beyond(p, 10); ear.heard = null; ear.forget();
    // The echo: what comes back here, of a sound made here, after the two bounces that are traced live; and how fast it dies.
    let back = 0, life = 0; const throws = rays / 3; for (let k = 0; k < throws; k++) { let from = p, dir = any(), left = 1; for (let n = 1; n < 14; n++) { const hit = ear.cast(from, dir); if (!hit) break; life += left * hit.far / 343; left *= BOUNCE[hit.of].keeps; from = hit.at.map((v, q) => v + hit.normal[q] * 0.01); if (n > 2) { const to = p.map((v, q) => v - from[q]), far = Math.hypot(...to), e = to.map(v => v / far), slant = dot(e, hit.normal); if (slant > 0 && !ear.cast(from, e, far)) back += left * slant / (Math.PI * Math.max(far, 0.5) ** 2); } dir = thrown(hit, dir); } }
    tail.push(back / throws); last.push(13.8 * life / throws); // seconds to die away by 60 decibels
  }
  return { stamp: stamp(world, area), area, w, d, good, tail, last, field };
}
// To and from a file: a byte to a number, finer for the quiet ones.
export function pack(b) { const most = Math.max(...b.field); return { ...b, tail: b.tail.map(v => +v.toPrecision(3)), last: b.last.map(v => +v.toFixed(3)), most, field: btoa(String.fromCharCode(...Array.from(b.field, v => Math.round(255 * (v / most) ** 0.25)))) }; }
export const unpack = b => ({ ...b, field: Float32Array.from(atob(b.field), c => (c.charCodeAt(0) / 255) ** 4 * b.most) });

/* An ear like method 1's. ear.field: Float32Array, twelve directions for each of FIELD. ear.tails: [{ from, loud, last }], the long echo of each source. ear.near: the probes in use, [{ at, share }]. */
export function makeProbeEar(world, b) {
  const ear = makeEar(world), listen = ear.listen, forget = ear.forget, points = Object.getOwnPropertyDescriptor(ear, 'volumes').get, { area, w, d } = b, now = new Float32Array(K * N), sums = FIELD.map((of, k) => ({ id: 3e6 + k, of, via: '', layer: 'field', loud: 0, way: [0, 0, 0], at: [0, 0, 0], wide: [1, 1, 1] })); let fresh = true, turn = 0;
  ear.area = false; ear.field = now; ear.tails = []; ear.near = []; Object.defineProperty(ear, 'volumes', { get: () => [...points.call(ear), ...sums.filter(v => v.loud > 2e-4)] });
  const place = (i, j) => { const x = area.west + (area.east - area.west) * i / (w - 1), z = area.north + (area.south - area.north) * j / (d - 1); return [x, Math.max(world.land(x, z), -0.7) + EARS, z]; }; ear.places = Array.from({ length: w * d }, (_, k) => place(k % w, Math.floor(k / w)));
  function about(p) { // the probes round a point and the share of each
    const x = Math.min(Math.max((p[0] - area.west) / (area.east - area.west) * (w - 1), 0), w - 1.001), z = Math.min(Math.max((p[2] - area.north) / (area.south - area.north) * (d - 1), 0), d - 1.001), i = Math.floor(x), j = Math.floor(z), s = x - i, t = z - j;
    const all = [[j * w + i, (1 - s) * (1 - t)], [j * w + i + 1, s * (1 - t)], [(j + 1) * w + i, (1 - s) * t], [(j + 1) * w + i + 1, s * t]].filter(([k]) => b.good[k]).map(([k, v]) => ({ at: k, share: v + 1e-3 })), sees = all.filter(o => { const q = ear.places[o.at], to = q.map((v, n) => v - p[n]), far = Math.hypot(...to); return far < 0.05 || !ear.cast(p, to.map(v => v / far), far); });
    const list = sees.length ? sees : all, sum = list.reduce((a, o) => a + o.share, 0); for (const o of list) o.share /= sum; return list;
  }
  const read = (list, what) => list.reduce((a, o) => a + what[o.at] * o.share, 0);
  ear.listen = (head, dt, many, tell) => {
    listen(head, dt, Math.ceil(many / 3), tell); const near = ear.near = about(head), ease = fresh ? 1 : 1 - Math.exp(-dt * 9); fresh = false;
    for (let k = 0; k < K; k++) { const v = sums[k], quiet = world.dry && FIELD[k] !== 'surf'; v.loud = 0; v.way = [0, 0, 0]; for (let n = 0; n < N; n++) { let goal = 0; if (!quiet) for (const o of near) goal += b.field[(o.at * K + k) * N + n] * o.share; const at = k * N + n, e = now[at] += (goal - now[at]) * ease; v.loud += e; for (let q = 0; q < 3; q++) v.way[q] += DIRS[n][q] * e; } v.way = v.way.map(x => x / (v.loud || 1)); v.at = head.map((h, q) => h + v.way[q] * 4); }
    const here = read(near, b.tail), stay = read(near, b.last); ear.lingers = stay;
    ear.tails = !ear.bounces ? [] : (world.sources ?? []).filter(s => s.on).map(s => { const there = about(s.at), far = Math.hypot(...s.at.map((v, q) => v - head[q])); return { from: s, loud: s.power * Math.sqrt(here * read(there, b.tail)) / (1 + (far / 8) ** 2), last: Math.sqrt(stay * read(there, b.last)) }; }); // the falling off with distance is by judgement, not worked out
    if (ear.heard) for (let c = 0; c < 18; c++) { turn = (turn + 1) % (K * N); const e = now[turn] * K * N / 18, D = DIRS[turn % N], r = D.map(v => v + (Math.random() - 0.5) * 0.9), l = Math.hypot(...r); if (e > 1e-5) ear.heard(r.map(v => v / l), FIELD[Math.floor(turn / N)], e * ear.rays, ''); }
  };
  ear.forget = () => { forget(); fresh = true; };
  return ear;
}
