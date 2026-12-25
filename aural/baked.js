/* Method 2: baked volumes in four layers. The world is scanned once, and each stretch of one kind of surface becomes a volume. While listening, a volume sounds from its nearest point to the head, so hardly any rays are needed.
     ambient     rain in the air, from no direction
     hemisphere  what lies farther off, in six directions round about
     volume      the baked volumes close by, each from its nearest point
     point       the world's own sources
   Each layer has its way with rays (WAYS). The volume and point layers go by the same looking, bending and bouncing as method 1. */
import { KINDS, makeEar } from './listening.js';
const STEP = 0.5, LEAST = 6, NEAR = 6, FAR = 12, SECTORS = 6, AIR = 0.09; // metres between scanned spots; square metres worth keeping; the volume layer hands over to the hemisphere between these two distances; how loud the air is under an open sky
export const WAYS = { off: 'Off', none: 'No rays', open: 'Openness', sight: 'Line of sight', bend: 'Sight and corners', all: 'Sight, corners, reflections' };
export const LAYERS = { ambient: { name: 'Ambient', ways: ['off', 'none', 'open'], way: 'open' }, hemisphere: { name: 'Hemispherical', ways: ['off', 'none', 'open'], way: 'open' }, volume: { name: 'Volume', ways: ['off', 'none', 'sight', 'bend', 'all'], way: 'bend' }, point: { name: 'Point', ways: ['off', 'none', 'sight', 'bend', 'all'], way: 'all' } };
const smooth = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); }, names = Object.keys(KINDS);

/* Scan the world within `size` { west, east, north, south } and `edge` metres beyond. */
export function bake(world, size, edge = 8) {
  const { cast } = makeEar(world), W = Math.ceil((size.east - size.west + edge * 2) / STEP), D = Math.ceil((size.south - size.north + edge * 2) / STEP), layers = [new Array(W * D), new Array(W * D)]; // what the rain meets first, and what is heard drumming from beneath
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = size.west - edge + (i + 0.5) * STEP, z = size.north - edge + (j + 0.5) * STEP, down = cast([x, 30, z], [0, -1, 0]), up = cast([x, Math.max(world.land(x, z), world.sea) + 0.1, z], [0, 1, 0]);
    if (down) layers[0][j * W + i] = { of: down.of === 'water' && down.deep < 0.45 ? 'surf' : down.of, at: [x, down.at[1] + 0.06, z] }; if (up?.thing?.roof) layers[1][j * W + i] = { of: 'roof', at: [x, up.at[1] - 0.06, z] };
  }
  const regions = [];
  for (const layer of layers) for (let k = 0; k < layer.length; k++) { // spread out over neighbours of the same kind and about the same height
    if (!layer[k] || layer[k].in) continue; const r = { of: layer[k].of, cells: [] }, open = [k]; layer[k].in = r;
    while (open.length) { const n = open.pop(), c = layer[n], i = n % W; r.cells.push(c.at); for (const [m, ok] of [[n - 1, i > 0], [n + 1, i < W - 1], [n - W, n >= W], [n + W, n + W < layer.length]]) { const o = ok && layer[m]; if (o && !o.in && o.of === c.of && Math.abs(o.at[1] - c.at[1]) < 0.4) { o.in = r; open.push(m); } } }
    r.area = r.cells.length * STEP * STEP; if (r.area >= LEAST) regions.push(r);
  }
  // How loud it all is, with nothing in the way, for a head at each metre of the floor: each volume close by, and each kind farther off in each direction.
  const w = Math.round(size.east - size.west) + 1, d = Math.round(size.south - size.north) + 1, near = regions.map(() => new Float32Array(w * d)), far = new Float32Array(w * d * SECTORS * names.length);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const x = size.west + i, z = size.north + j, y = Math.max(world.land(x, z), -0.7) + 1.6; regions.forEach((r, n) => { const loud = KINDS[r.of].loud * STEP * STEP / (4 * Math.PI), kind = names.indexOf(r.of); for (const c of r.cells) {
    const X = c[0] - x, Y = c[1] - y, Z = c[2] - z, s = Math.max(X * X + Y * Y + Z * Z, 0.25), out = smooth(NEAR, FAR, Math.sqrt(s)), e = loud / s; near[n][j * w + i] += e * (1 - out); if (out) far[((j * w + i) * SECTORS + sector(X, Z)) * names.length + kind] += e * out; } }); }
  return { regions, near, far, w, d, size };
}
const sector = (x, z) => Math.floor((Math.atan2(x, -z) / (2 * Math.PI) + 1 + 0.5 / SECTORS) * SECTORS) % SECTORS; // 0 toward -z, then round to the right

/* An ear like method 1's, but for baked volumes. ear.ways: { layer: its way }. */
export function makeBakedEar(world, baked) {
  const parts = baked.regions.map(r => ({ of: r.of, region: r, at: r.cells[0].slice(), size: 0.05, power: 0, on: false, span: Math.min(Math.sqrt(r.area) / 2, 5), fresh: true })), inner = Object.create(world, { sources: { value: [...world.sources, ...parts] } }), ear = makeEar(inner), listen = ear.listen, forget = ear.forget, points = Object.getOwnPropertyDescriptor(ear, 'volumes').get;
  ear.area = false; ear.ways = Object.fromEntries(Object.entries(LAYERS).map(([k, l]) => [k, l.way])); ear.paths = s => ear.ways[s.region ? 'volume' : 'point'];
  const seen = Array.from({ length: SECTORS }, () => ({ all: 0, open: 0 })), sky = { all: 0, open: 0 }, round = [], share = o => o.all > 0.5 ? o.open / o.all : 1; let air = null;
  Object.defineProperty(ear, 'volumes', { get: () => [...points.call(ear), ...round.filter(v => v.loud > 2e-4), ...air?.loud > 2e-4 ? [air] : []] });
  function map(head, get) { // read a map of the floor between its metres
    const { w, d, size } = baked, x = Math.min(Math.max(head[0] - size.west, 0), w - 1.001), z = Math.min(Math.max(head[2] - size.north, 0), d - 1.001), i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, k = j * w + i; return (get(k) * (1 - a) + get(k + 1) * a) * (1 - b) + (get(k + w) * (1 - a) + get(k + w + 1) * a) * b;
  }
  ear.listen = (head, dt, many, tell) => {
    const n = Math.ceil(many / 3), ease = 1 - Math.exp(-dt * 8), fade = Math.exp(-dt / 1.2), H = STEP / 2; // a third of the rays will do
    parts.forEach((s, k) => {
      const loud = world.dry && s.of !== 'surf' ? 0 : map(head, i => baked.near[k][i]); s.on = loud > 3e-4; if (!s.on) { s.fresh = true; return; }
      let best = Infinity, x = 0, y = 0, z = 0; for (const c of s.region.cells) { const X = Math.min(Math.max(head[0], c[0] - H), c[0] + H), Z = Math.min(Math.max(head[2], c[2] - H), c[2] + H), e = (X - head[0]) ** 2 + (c[1] - head[1]) ** 2 + (Z - head[2]) ** 2; if (e < best) { best = e; x = X; y = c[1]; z = Z; } }
      [x, y, z].forEach((v, j) => { s.at[j] += (v - s.at[j]) * (s.fresh ? 1 : ease); }); s.fresh = false; s.power = loud * 4 * Math.PI * Math.max(Math.hypot(...s.at.map((v, j) => v - head[j])), 0.7) ** 2;
    });
    for (const o of [sky, ...seen]) { o.all *= fade; o.open *= fade; }
    listen(head, dt, n, (hit, d, ...more) => { // which ways are open: nothing upright or overhead close by
      const free = !hit || hit.far > FAR || hit.normal[1] > 0.5; if (d[1] > 0.1) { sky.all++; sky.open += !hit; } if (d[1] > -0.25 && d[1] < 0.6) { const o = seen[sector(d[0], d[2])]; o.all++; o.open += free; } tell?.(hit, d, ...more); });
    const way = ear.ways.hemisphere; for (let s = 0; s < SECTORS; s++) {
      let total = 0, top = 0, kind = 0, sea = 0; const surf = names.indexOf('surf'), free = way === 'open' ? share(seen[s]) : 1; names.forEach((of, k) => { const v = free * (way === 'off' || world.dry && of !== 'surf' ? 0 : map(head, i => baked.far[(i * SECTORS + s) * names.length + k])); if (k === surf) { sea = v; return; } total += v; if (v > top) { top = v; kind = k; } }); // two voices each way: the rain, as whatever it is loudest on there, and the surf
      const a = s / SECTORS * 2 * Math.PI; for (const [k, v] of [[kind, total], [surf, sea]]) if (v && !round.some(o => o.turn === a && o.of === names[k])) round.push({ id: 1e6 + s * 100 + k, turn: a, of: names[k], via: '', at: [0, 0, 0], wide: [0.5, 0.5, 0.5], span: 7, loud: 0, layer: 'hemisphere' });
      for (const v of round) if (v.turn === a) { v.loud += ((v.of === 'surf' ? sea : v.of === names[kind] ? total : 0) - v.loud) * ease; v.at = [head[0] + Math.sin(a) * FAR, head[1] + 1, head[2] - Math.cos(a) * FAR]; if (ear.heard && v.loud > 1e-4) for (let k = 0; k < 3; k++) { const t = a + (Math.random() - 0.5) * 2 * Math.PI / SECTORS, y = Math.random() * 0.35 - 0.2, l = Math.hypot(1, y); ear.heard([Math.sin(t) / l, y / l, -Math.cos(t) / l], v.of, v.loud * n / 3, ''); } }
    }
    air ??= { id: 2e6, of: 'air', via: '', at: [0, 0, 0], wide: [0.3, 0.3, 0.3], span: 9, loud: 0, layer: 'ambient' };
    air.loud += ((world.dry || ear.ways.ambient === 'off' ? 0 : AIR * (ear.ways.ambient === 'open' ? 0.25 + 0.75 * share(sky) : 1)) - air.loud) * ease; air.at = [head[0], head[1] + 0.4, head[2]];
    if (ear.heard && air.loud > 1e-4) for (let k = 0; k < 6; k++) { const y = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, r = Math.sqrt(1 - y * y); ear.heard([Math.cos(a) * r, y, Math.sin(a) * r], 'air', air.loud * n / 6, ''); }
  };
  ear.forget = () => { forget(); for (const s of parts) s.fresh = true; for (const o of [sky, ...seen]) o.all = o.open = 0; };
  return ear;
}
