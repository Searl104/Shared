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
    const { edge, top } = TIERS[k], below = TIERS[k + 1]?.top ?? -3.4;
    return { k, w, s, top, below, inside: (edge - s) * coast * SCALE, past: k ? (s - TIERS[k - 1].edge) * coast * SCALE : 99,
      deep: k === 3 ? 38 : 15 + 16 * noise(x * 0.25 + 70, z * 0.25) }; // how far back the columns reach
  }

  let scooped = false; // the stones are laid out first, on the land as it was
  const height = (wx, wz) => lie(wx, wz) - (scooped ? wellAt(wx, wz) * WELL.deep : 0);
  function lie(wx, wz) {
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
    if (y >= 0) return y < 4 ? y * 0.45 + 0.55 * y * (y / 4) ** 2 : y;
    // Under water: a broad, nearly level shelf where eelgrass can root, then the drop to the deep. The shoreline itself stays put.
    const out = -y / 0.44, bed = 4.7 * (1 - Math.exp(-out / 13)) + 0.008 * out + (noise(wx * 0.022 + 60, wz * 0.022) - 0.5) * 1.3 * step(14, 34, out);
    return -Math.min((bed < 4 ? bed * 0.45 + 0.55 * bed * (bed / 4) ** 2 : bed) + 8 * Math.max(step(72, 125, out), step(365, 412, Math.hypot(wx, wz))), 12);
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
  // Give each group a shape and an angle unlike its neighbours'. Hexagons repeat every sixth of a turn, so angles are compared that way too.
  const unlike = (n, x, z, others, kinds) => {
    let best, least = Infinity;
    for (let k = 0; k < 24; k++) {
      const kind = kinds[Math.floor(rand(n, 200 + k) * kinds.length)], turn = rand(n, 230 + k) * 6.28;
      let same = 0;
      for (const m of others) {
        const apart = Math.hypot(m.x - x, m.z - z), gap = Math.abs(((m.turn - turn) % 1.0472 + 1.5708) % 1.0472 - 0.5236) / 0.5236;
        same += ((m.kind === kind ? 1.5 : 0) + (1 - gap)) * Math.exp(-((apart / 60) ** 2));
      }
      if (same < least) { least = same; best = { kind, turn }; }
    }
    return best;
  };
  // Basalt scattered out to sea. How far out a spot is, before the map of distances exists:
  const outAtSea = (wx, wz) => { const x = wx / SCALE, z = wz / SCALE, r = Math.hypot(x, z); return (r / coastAt(x, z, Math.atan2(z, x)) - 1) * coastAt(x, z, Math.atan2(z, x)) * SCALE; };
  // Stacks first: old towers the sea has cut off, standing in the surf, the grandest beyond the causeway.
  // Every group is three to five whole columns, as wide as the shore's own. `bulk` is only its standing among its neighbours: how much room it keeps and how high it is lifted.
  const FULL = WIDE, SPREAD = 12, stacks = [], reefs = [];
  // Each column is put together from the kit (4 long bodies, 3 short, 10 caps): a cap on top, bodies hung beneath it until they are well into the ground.
  // Every piece may be turned to any of the six sides and drawn a little longer or shorter, so hardly two columns are alike.
  const LONG = { at: 9, many: 4, tall: 0.95 }, SHORT = { at: 13, many: 3, tall: 0.42 }, CAPS = [[16, 5, 0.16], [17, 5, 0.28], [18, 2, 0.42], [19, 3, 0.22], [20, 3, 0.34], [21, 4, 0.29], [22, 2, 0.31], [23, 2, 0.32], [24, 4, 0.13], [25, 3, 0.38]]; // which, how common, how tall
  const pick = (cards, luck) => { let at = luck * cards.reduce((sum, c) => sum + c[1], 0); return cards.find(c => (at -= c[1]) < 0) ?? cards[0]; };
  function gather(group, seed) {
    const luck = (k, s) => rand(seed * 1.37 + k * 17.3 + 5, s + 300), low = height(group.x, group.z), many = [3, 4, 5][Math.floor(luck(0, 1) * 3)], stump = !group.sea && luck(0, 2) < 0.25;
    const peak = stump ? 6 + luck(0, 3) * 5 : 9 + group.bulk * 2.1 + luck(0, 3) * 6;
    // One column first, then others against its sides, preferring the nooks between two.
    const round = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], cells = [0], free = [0, 1, 2, 3, 4, 5];
    while (cells.length < many) {
      const nook = free.filter(c => cells.includes((c + 1) % 6 + 1) || cells.includes((c + 5) % 6 + 1)), from = nook.length && luck(cells.length, 4) < 0.7 ? nook : free;
      const c = from[Math.floor(luck(cells.length, 5) * from.length)]; free.splice(free.indexOf(c), 1); cells.push(c + 1);
    }
    const spots = cells.map(c => { const [q, r] = c ? round[c - 1] : [0, 0]; return [q * ROW * 1.103, (r + q / 2) * GAP * 1.103]; });
    const mx = spots.reduce((s, c) => s + c[0], 0) / many, mz = spots.reduce((s, c) => s + c[1], 0) / many, cos = Math.cos(group.turn), sin = Math.sin(group.turn), deck = CAPS.slice(), tallest = Math.floor(luck(0, 6) * many);
    group.wide = 0; group.parts = [];
    group.columns = spots.map(([a, b], k) => {
      const u = a - mx, v = b - mz, x = group.x + u * cos + v * sin, z = group.z - u * sin + v * cos, girth = 0.97 + 0.05 * luck(k, 7);
      group.wide = Math.max(group.wide, Math.hypot(u, v) + 4);
      const cap = pick(deck, luck(k, 8)), capTall = 0.75 + 0.55 * luck(k, 9); deck.splice(deck.indexOf(cap), 1);
      const share = k === tallest ? 1 : luck(k, 10) < 0.28 ? 0.26 + 0.14 * luck(k, 11) : 0.48 + 0.44 * luck(k, 11), ground = height(x, z);
      const top = Math.max((group.sea ? Math.max(low, 0) : low) + peak * share, Math.max(ground, 0) + 3.5);
      const put = (kind, y, tall, s) => { const m = { kind, of: group, x, y, z, size: FULL, girth, tall, wide: 4, turn: group.turn + Math.floor(luck(k, s) * 6) * Math.PI / 3, pitch: 0, sea: group.sea }; group.parts.push(m); return m; };
      let y = top - cap[2] * capTall * FULL; const crown = put(cap[0], y, capTall, 12);
      for (let n = 0; n < 9 && y > ground - 2.5; n++) {
        const kit = luck(k, 20 + n) < 0.5 ? LONG : SHORT, tall = 0.85 + 0.35 * luck(k, 30 + n);
        put(kit.at + Math.floor(luck(k, 40 + n) * kit.many), y, tall, 50 + n); y -= kit.tall * tall * FULL;
      }
      return { x, z, r: 0.205 * FULL * girth, crown };
    });
  }
  for (const [a, out, size, kind] of [[-2.33, 60, 12.5, 3], [-0.62, 70, 13.5, 0], [2.55, 58, 11.5, 1]]) { // three that stand proud
    let far = 200; while (far < 385 && outAtSea(Math.cos(a) * far, Math.sin(a) * far) < out) far += 2;
    const x = Math.cos(a) * far, z = Math.sin(a) * far;
    stacks.push({ kind, x, y: Math.max(height(x, z) + 1, size * 0.6 - 4), z, size: FULL, wide: SPREAD, bulk: size, turn: a * 3, pitch: 0, sea: true });
  }
  for (let n = 0; stacks.length < 22 && n < 900; n++) {
    const north = rand(n, 71) < 0.45, a = north ? -0.94 + (rand(n, 72) - 0.5) * 2.3 : rand(n, 72) * Math.PI * 2;
    const far = 240 + 150 * rand(n, 73), x = Math.cos(a) * far, z = Math.sin(a) * far, out = outAtSea(x, z), size = 3.4 + 6.4 * rand(n, 74) ** 1.6;
    if (far > 385 || out < 14 + size || out > 92 || height(x, z) > -1.5 || stacks.some(m => Math.hypot(m.x - x, m.z - z) < 34 + (m.bulk + size) * 1.5)) continue;
    stacks.push({ ...unlike(n + 2000, x, z, stacks, [0, 1, 3, 3, 2, 0, 1]), x, y: Math.max(height(x, z) + 1, size * 0.6 - 6), z, size: FULL, wide: SPREAD, bulk: size, pitch: 0, sea: true });
  }
  stacks.forEach((m, k) => gather(m, 700 + k));
  // Then flat-topped clumps on the causeway's own honeycomb: thick near its shore, thinning to a few stepping stones, and a skirt round each stack.
  for (let q = -70; q <= 70; q++)
    for (let p = -70; p <= 70; p++) {
      const x = q * ROW, z = (p + (q & 1) / 2) * GAP, out = outAtSea(x, z), t = shelf(x, z), luck = rand(q + 610, p + 640);
      if (t || out < 9 || out > 105 || Math.hypot(x, z) > 395 || height(x, z) > -1.2) continue;
      const turn = Math.abs(((Math.atan2(z, x) * 180 / Math.PI + 54 + 540) % 360) - 180), causeway = 1 - step(50, 95, turn);
      let skirt = 0, inside = false;
      for (const m of stacks) { const d = Math.hypot(m.x - x, m.z - z); inside ||= d < m.wide * 0.95; skirt = Math.max(skirt, 1 - step(m.wide * 0.9, m.wide * 1.2 + 13, d)); }
      const clump = noise(x * 0.045 + 80, z * 0.045 + 20) * 0.72 + noise(x * 0.13 + 7, z * 0.13) * 0.28;
      const rise = clump + causeway * 0.13 + skirt * 0.20 - 0.70 - 0.13 * step(20, 105, out);
      if (inside || rise + (luck - 0.5) * 0.10 < 0) continue;
      const y = Math.round((-0.9 + rise * 21 + (luck - 0.35) * 2.6) / 0.7) * 0.7; // in steps, as columns break; the lowest stay awash
      reefs.push({ kind: luck < 0.7 ? 7 : 8, x, y: Math.min(y, 6.5), z, size: WIDE, turn: Math.floor(luck * 6) * Math.PI / 3, pitch: 0, sea: true });
    }
  for (const list of [steps, reefs]) list.splice(0, list.length, ...list.filter(m => !WELLS.some(([x, z]) => Math.hypot(m.x - x, m.z - z) < WELL.clear)));
  scooped = true;
  // The highest thing underfoot or underwing at a spot, columns included.
  function surface(x, z) {
    const t = shelf(x, z), ground = height(x, z);
    return t && t.inside < t.deep + 6 && wellAt(x, z) < 0.3 ? Math.max(ground, t.top + 1.6) : ground;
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
  for (const m of [...stacks.flatMap(g => g.columns), ...reefs]) if (m.crown || m.y > -0.2) { // and it breaks round every stone that stands clear
    const wide = m.crown ? 5.6 : 2.6, near = Math.ceil(wide / cell);
    for (let j = -near; j <= near; j++) for (let i = -near; i <= near; i++) {
      const u = cellOf(m.x) + i, v = cellOf(m.z) + j;
      if (u >= 0 && v >= 0 && u < N && v < N && Math.hypot(at(u) - m.x, at(v) - m.z) < wide) dry[v * N + u] = 1;
    }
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
  const fallen = [], groups = [];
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
    if (y < 5 || groups.some(m => Math.hypot(m.x - x, m.z - z) < (m.bulk + size) * 1.9)) continue;
    const { kind, turn } = unlike(n, x, z, stacks.concat(groups), [0, 1, 2, 3, 4]);
    const group = { kind, x, y: y - 2.4 + size * 0.35, z, size: FULL, wide: SPREAD, bulk: size, turn, pitch: 0 };
    gather(group, n); groups.push(group);
    if (rand(n, 16) < 0.35) { // and beside one in three, a length that broke off and lies where it fell
      const out = rand(n, 17) * 6.28, lie = out + (rand(n, 30) - 0.5) * 0.9, short = rand(n, 18) < 0.5, tall = 0.9 + 0.4 * rand(n, 19), body = (short ? SHORT : LONG).tall * tall * FULL, long = body + 6, near = group.wide + 5;
      const ax = x + Math.cos(out) * near, az = z - Math.sin(out) * near, bx = ax + Math.cos(lie) * long, bz = az - Math.sin(lie) * long;
      const ay = height(ax, az), by = height(bx, bz), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const blocked = [[ax, az], [bx, bz]].some(([u, v]) => { const f = shelf(u, v); return f && (f.inside < f.deep + 4 || f.past < 5); });
      if (Math.min(ay, by) >= 3 && !blocked) { // a body on its side, with a broken end at each end of it
        const pitch = Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)), y = Math.min((ay + by) / 2, height(mx, mz)) + 0.10 * FULL, log = { of: group, x: mx, y, z: mz, wide: long / 2 + 1, half: long / 2, turn: lie, pitch, parts: [] };
        const lay = (kind, along, tall, tip) => log.parts.push({ kind, of: group, x: mx + Math.cos(lie) * Math.cos(pitch) * along, y: y + Math.sin(pitch) * along, z: mz - Math.sin(lie) * Math.cos(pitch) * along, size: FULL, girth: 1, tall, wide: 4, turn: lie, pitch: pitch + tip });
        lay((short ? SHORT : LONG).at + Math.floor(rand(n, 20) * (short ? 3 : 4)), body / 2, tall, -Math.PI / 2);
        lay(CAPS[Math.floor(rand(n, 21) * 10)][0], body / 2, 0.9, -Math.PI / 2); lay(CAPS[Math.floor(rand(n, 22) * 10)][0], -body / 2, 0.7, Math.PI / 2);
        fallen.push(log);
      }
    }
  }
  // Where two stood close, the greater keeps the ground. None stand on the trail, or on a place taken by hand.
  const TAKEN = [[-106.7, 176.6, 8], [-118, -10, 4], [-84, -55, 4], [-114, -45, 4], [-74, 172, 4], [-144, 157, 4]], onTrail = (x, z, r) => [0, 1, 2, 3, 4, 5, 6, 7, 8].some(k => trailOff(x + (k && r * Math.cos(k * 0.785)), z + (k && r * Math.sin(k * 0.785))) < TRACK.half + 1);
  const kept = []; for (const g of [...groups].sort((a, b) => b.bulk - a.bulk)) if (!kept.some(m => Math.hypot(m.x - g.x, m.z - g.z) < 27) && !onTrail(g.x, g.z, g.wide) && !TAKEN.some(([x, z, r]) => Math.hypot(g.x - x, g.z - z) < r)) kept.push(g);
  const logs = fallen.filter(m => kept.includes(m.of) && !onTrail(m.x, m.z, m.wide + 2) && !kept.some(g => g !== m.of && Math.hypot(m.x - g.x, m.z - g.z) < g.wide + m.wide)), standing = kept.concat(stacks);
  // How far out to sea a spot is; less than nothing on land.
  const landAt = (x, z) => {
    const i = Math.floor((x / SPAN + 0.5) * N), j = Math.floor((z / SPAN + 0.5) * N);
    return i < 0 || j < 0 || i >= N || j >= N ? -12 : heights[j * N + i];
  };
  const offshore = (x, z) => {
    const i = Math.floor((x / SPAN + 0.5) * N), j = Math.floor((z / SPAN + 0.5) * N);
    return i < 0 || j < 0 || i >= N || j >= N ? 150 : edge[j * N + i];
  };
  return { ground: shape(170, 330), far: shape(48, 150), map, bend, offshore, landAt, shore, monoliths: standing.concat(logs).flatMap(g => g.parts).concat(steps, reefs), groups: standing, logs, height: (x, z) => height(x, z) + heapAt(x, z) * HEAP.rise, plain: height, surface: (x, z) => Math.max(surface(x, z), height(x, z) + heapAt(x, z) * HEAP.rise) };
}

