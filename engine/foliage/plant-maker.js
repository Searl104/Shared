/* ---------- foliage: six plants, modelled in code ----------
   Every plant is one opaque mesh, so many can stand together without the cost of see-through layers.
   aLeaf: along (0 root to 1 tip), across (-1 to 1), how much it sways, and a tone. aTint: colour.
   There are no simpler models to swap to, so nothing ever pops. Every leaf has a rank and a spine (aOrder: spine xyz, rank w). As a plant
   recedes, leaves of ever lower rank narrow away into their spines, and those that stay broaden to fill their places; coming
   back, they unfurl again. The triangles are sorted by rank, so the ones that have closed need not be drawn at all.
   Rank 0 always stands. A rank below 0 is an understudy: a plain broad shape that opens as the fine leaves around it withdraw. */
/* aSkin: which way round a piece (0 to 1, as whole numbers to 120) and which skin it wears. The skins come from the plant models in
   assets/sources/plants, laid as they are there: across each piece and along it from root to tip. */
const BARK = 0, STALK = 1, BLADE = 2, LEAF = 3, HEAD = 4;
const STAY = 0.17, OPEN = 0.36; // understudies are shut above OPEN and fully out below STAY
/* The shade a plant throws on itself, found once from its shape. Its leaves are gathered into a coarse block of cells, and from every point we look
   through them toward a low sun on eight sides, and up at the sky. What is kept per point: how much sun on average, how that leans east and south, and how much sky. */
function shadePlant(THREE, shape, solid) {
  const p = shape.attributes.position, N = 18, box = new THREE.Box3(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const k of solid) box.expandByPoint(v.fromBufferAttribute(p, k));
  const span = box.getSize(new THREE.Vector3()), cell = Math.max(span.x, span.y, span.z) / N, wide = [span.x, span.y, span.z].map(d => Math.ceil(d / cell) + 1), full = new Float32Array(wide[0] * wide[1] * wide[2]);
  const at = (x, y, z) => { const i = Math.floor((x - box.min.x) / cell), j = Math.floor((y - box.min.y) / cell), k = Math.floor((z - box.min.z) / cell); return i < 0 || j < 0 || k < 0 || i >= wide[0] || j >= wide[1] || k >= wide[2] ? -1 : (k * wide[1] + j) * wide[0] + i; };
  for (let t = 0; t < solid.length; t += 3) {
    a.fromBufferAttribute(p, solid[t]); b.fromBufferAttribute(p, solid[t + 1]); c.fromBufferAttribute(p, solid[t + 2]);
    const area = v.copy(b).sub(a).cross(c.clone().sub(a)).length() / 2, n = Math.min(Math.max(Math.ceil(area / cell / cell * 6), 3), 40);
    for (let k = 0; k < n; k++) { let u = (k + 0.5) / n, w = k * 0.618034 % 1; if (u + w > 1) { u = 1 - u; w = 1 - w; } const i = at(a.x + (b.x - a.x) * u + (c.x - a.x) * w, a.y + (b.y - a.y) * u + (c.y - a.y) * w, a.z + (b.z - a.z) * u + (c.z - a.z) * w); if (i >= 0) full[i] += area / n / (cell * cell); }
  }
  const through = (x, y, z, dx, dy, dz) => { let sum = 0; for (let t = 1.3; t < N * 1.5; t += 0.8) { const i = at(x + dx * t * cell, y + dy * t * cell, z + dz * t * cell); if (i >= 0) sum += full[i]; } return Math.exp(-0.42 * sum); };
  const out = new Int8Array(p.count * 4);
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k); let mean = 0, east = 0, south = 0, sky = through(x, y, z, 0, 1, 0) * 2;
    for (let d = 0; d < 8; d++) { const u = Math.cos(d * Math.PI / 4), w = Math.sin(d * Math.PI / 4), sun = through(x, y, z, u * 0.99, 0.12, w * 0.99); mean += sun / 8; east += sun * u / 4; south += sun * w / 4; if (d % 2) sky += through(x, y, z, u * 0.75, 0.66, w * 0.75); }
    out.set([mean, east, south, sky / 6].map(q => Math.round(Math.min(Math.max(q, -1), 1) * 127)), k * 4);
  }
  shape.setAttribute('aShade', new THREE.BufferAttribute(out, 4, true));
}
function makePlant(THREE, { build, understudies, skins = {} }, seed = 7) {
  let s = seed * 7919 + 13;
  const dice = (a = 0, b = 1) => a + (b - a) * ((s = s * 48271 % 2147483647) / 2147483647);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), places = [], normals = [], leaves = [], tints = [], spines = [], parts = [], skinned = [];
  let skin = LEAF;
  let index = [], count = 0, last = 0;
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const put = (p, n, leaf, tint, spine = p, round = leaf[1] * 0.5 + 0.5) => { skinned.push(Math.round(round * 120), skin, 0, 0); spines.push(spine.x, spine.y, spine.z); places.push(p.x, p.y, p.z); normals.push(n.x, n.y, n.z); leaves.push(...leaf); tints.push(...tint); return places.length / 3 - 1; };
  // Ranks are dealt out evenly, so what is left at any distance is spread through the whole plant.
  const enter = rank => { if (rank === undefined) { const low = understudies ? STAY : 0.01; rank = low + (0.76 - low) * (++count * 0.7548777 % 1); } last = rank; parts.push({ rank, index: index = [] }); };
  let own = seed + 91; const grit = () => (own = own * 48271 % 2147483647) / 2147483647 * 2 - 1;
  const kit = {
    last: () => last,
    dice, V, mix, LEE: V(0.72, 0, -0.35),       // the way the wind has combed everything
    around: (k, n, wobble = 0.5) => (k + dice(-wobble, wobble)) / n * Math.PI * 2,
    /* A blade: a ribbon that rises, leans and bows over. */
    blade({ from, turn = dice(0, 6.283), lean = 0.2, bow = 0.6, long, wide, steps = 5, low, high, face = null, lee = 0.25, sway = 1, shape = t => Math.pow(1 - t, 0.7), dark = 0.45, twist = 0, base = 0, rank }) {
      enter(rank); skin = skins.blade?.(long, wide, last) ?? BLADE;
      const out = V(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(kit.LEE, lee), p = from.clone(), tone = dice(), rows = [], bend = face ?? turn + Math.PI / 2;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps, tilt = lean + bow * t * t, way = V(out.x * Math.sin(tilt), Math.cos(tilt), out.z * Math.sin(tilt)).normalize();
        const side = V(Math.cos(bend + twist * t), 0, Math.sin(bend + twist * t)), w = wide * shape(t), n = side.clone().cross(way).normalize();
        if (n.y < 0) n.negate();
        n.addScaledVector(V(out.x, 0.5, out.z), 0.45).normalize();
        const tint = mix(low, high, t), leaf = x => [t, x, base + sway * t * t * long * 0.10, tone];
        const shaded = tint.map(v => v * (dark + (1 - dark) * Math.min(t * 2.2, 1)));
        rows.push(k === steps ? [put(p, n, leaf(0), shaded)] : [put(p.clone().addScaledVector(side, -w), n, leaf(-1), shaded, p), put(p.clone().addScaledVector(side, w), n, leaf(1), shaded, p)]);
        if (k < steps) p.addScaledVector(way, long / steps);
      }
      for (let k = 0; k < steps; k++) { const [a, b] = rows[k], [c, d] = rows[k + 1]; index.push(a, b, c); if (d !== undefined) index.push(b, d, c); }
      return p;
    },
    /* A leaf: a kite with a crease. */
    leaf({ at, way, size, wide = 0.4, tint, sway = 0.15, up = V(0, 1, 0), tip = 1.25, rank }) {
      const tone = dice();
      enter(rank); skin = LEAF;
      const side = way.clone().cross(up).normalize(), n = side.clone().cross(way).normalize();
      if (side.lengthSq() < 0.1) side.set(1, 0, 0);
      const soft = n.clone().lerp(up, 0.4).normalize(), mid = at.clone().addScaledVector(way, size * 0.45);
      const a = put(at, soft, [0, 0, sway, tone], tint.map(v => v * 0.6)), z = put(at.clone().addScaledVector(way, size), soft, [1, 0, sway, tone], tint.map(v => v * tip));
      const l = put(mid.clone().addScaledVector(side, -size * wide).addScaledVector(n, size * 0.08), soft.clone().addScaledVector(side, -0.4).normalize(), [0.5, -1, sway, tone], tint, mid);
      const r = put(mid.clone().addScaledVector(side, size * wide).addScaledVector(n, size * 0.08), soft.clone().addScaledVector(side, 0.4).normalize(), [0.5, 1, sway, tone], tint, mid);
      index.push(a, r, z, a, z, l);
    },
    /* A rounded thing: heart of a bush, seed head, flower. */
    ball({ at, size, detail = 0, tint, sway = 0, rough = 0, shade = 0.4, rank = 0 }) {
      enter(rank); skin = skins.ball ?? HEAD;
      const g = new THREE.IcosahedronGeometry(1, detail), q = g.attributes.position, from = places.length / 3, known = new Map();
      for (let k = 0; k < q.count; k++) {
        const v = V(q.getX(k), q.getY(k), q.getZ(k)), key = v.toArray().map(x => x.toFixed(2)).join();
        if (!known.has(key)) known.set(key, 1 + grit() * rough);
        const n = v.clone(); v.multiplyScalar(known.get(key));
        put(V(at.x + v.x * size.x, at.y + v.y * size.y, at.z + v.z * size.z), n, [0.5 + n.y * 0.5, 0, sway, 0.5 + grit() * 0.5], tint.map(c => c * (1 - shade + shade * (n.y * 0.5 + 0.5))), at);
        index.push(from + k);
      }
      for (let k = from; k < from + q.count; k += 3) { // how far round each corner is, with no triangle astride the join
        const round = [0, 1, 2].map(j => Math.atan2(places[(k + j) * 3 + 2] - at.z, places[(k + j) * 3] - at.x) / 6.2832 + 0.5), split = Math.max(...round) - Math.min(...round) > 0.5;
        round.forEach((r, j) => { skinned[(k + j) * 4] = Math.round((split && r < 0.5 ? r + 1 : r) * 120); });
      }
    },
    tube({ a, b, thick, thin = thick, sides = 5, tint, swayA = 0, swayB = 0, rank = 0 }) {
      enter(rank); skin = BARK;
      const way = b.clone().sub(a).normalize(), u = way.clone().cross(Math.abs(way.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), w = way.clone().cross(u), from = places.length / 3;
      for (let k = 0; k <= sides; k++) { const t = k / sides * 6.283, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); put(a.clone().addScaledVector(n, thick), n, [0, 0, swayA, 0.5], tint.map(v => v * 0.7), a, k / sides); put(b.clone().addScaledVector(n, thin), n, [1, 0, swayB, 0.5], tint, b, k / sides); }
      for (let k = 0; k < sides; k++) { const p = from + k * 2, q = p + 2; index.push(p, q, p + 1, q, q + 1, p + 1); }
    },
    /* A spot on a dome, and which way it faces. */
    dome(k, n, w, h, low = 0.02) { const y = low + (1 - low) * (k + 0.5) / n, a = k * 2.39996 + dice(-0.3, 0.3), r = Math.sqrt(1 - y * y); return { at: V(Math.cos(a) * r * w, y * h, Math.sin(a) * r * w), way: V(Math.cos(a) * r / w, y / h, Math.sin(a) * r / w).normalize() }; },
  };
  build(kit);
  const shape = new THREE.BufferGeometry(), set = (name, list, n) => shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), n));
  set('position', places, 3); set('normal', normals, 3); set('aLeaf', leaves, 4); set('aTint', tints, 3);
  shape.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array(skinned), 4));
  const order = new Float32Array(places.length / 3 * 4);
  for (let k = 0; k < order.length / 4; k++) order.set([spines[k * 3], spines[k * 3 + 1], spines[k * 3 + 2]], k * 4);
  parts.sort((a, b) => a.rank - b.rank); // understudies first, the longest lasting nearest the middle; then what always stands; then the rest
  for (const { rank, index } of parts) for (const k of index) order[k * 4 + 3] = rank;
  shape.setAttribute('aOrder', new THREE.BufferAttribute(order, 4));
  shape.setIndex(parts.flatMap(p => p.index)); shape.computeBoundingBox();
  shadePlant(THREE, shape, parts.filter(p => p.rank >= 0).flatMap(p => p.index));
  // Which stretch of the list can be open at all while no more than `f` of the plant is out.
  const size = test => parts.reduce((n, p) => n + (test(p.rank) ? p.index.length : 0), 0);
  shape.userData.cuts = CUTS.map(f => { const from = size(q => q < 0 && (f > 0.6 || -q * 0.80 >= fewAt(f))); return [from, size(q => q < f) - from]; });
  return shape;
}

// How much of a plant is out, by distance over its size. Drawing is grouped by these steps, but the leaves themselves know no steps.
const CUTS = [1, 0.75, 0.5, 0.36, 0.26, 0.17, 0.1, 0.052], FULL_TO = 27, FALL = 1.7, LEAST = 0.04, FEWEST = 0.30;
const fewAt = f => Math.min(Math.max(f / STAY, FEWEST), 1);
const outAt = far => Math.min(Math.max((FULL_TO / Math.max(far, 1)) ** FALL, LEAST), 1);

