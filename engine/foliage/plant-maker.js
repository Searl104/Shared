/* ---------- foliage: six plants, grown from their models ----------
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
/* Grows a plant from its packed model (PLANT_MODELS, from assets/sources/plants/pack-plants.js). Each piece comes as: skin, corners, triangles, form (0 sheet, 1 leaf, 2 tube,
   3 ball), rank, colour, the sway of what it hangs on, its own sway at the tip; then its corners (x, y, z, along and round); then its triangles, three corners to a number. */
function makePlant(THREE, { id, fade }) {
  const raw = atob(PLANT_MODELS[id]), bytes = Uint8Array.from(raw, c => c.charCodeAt(0)), read = new Int16Array(bytes.buffer), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const places = [], normals = [], leaves = [], tints = [], spines = [], skinned = [], parts = [], UP = V(0, 1, 0);
  const tintAt = (keys, t) => { const k = t < 0.45 ? 0 : 1, u = k ? (t - 0.45) / 0.55 : t / 0.45; return [0, 1, 2].map(c => { const at = q => q[c] ?? q; return at(keys[k]) * (1 - u) + at(keys[k + 1]) * u; }); };
  for (let at = 0, piece = 0; at < read.length; piece++) {
    const [skin, corners, count, form, rank, r, g, b, hung, own] = read.subarray(at, at += 10), points = [], along = [], round = [], faces = [], from = places.length / 3;
    for (let k = 0; k < corners; k++, at += 4) { points.push(V(read[at], read[at + 1], read[at + 2]).divideScalar(2000)); along.push((read[at + 3] >> 8) / 120); round.push(read[at + 3] & 255); }
    for (let k = 0; k < count; k++) { const f = read[at++]; faces.push(f & 31, f >> 5 & 31, f >> 10 & 31); }
    // The line it narrows into: the middle of each row of corners.
    const rows = new Map(); points.forEach((p, k) => { const row = rows.get(along[k]) ?? rows.set(along[k], []).get(along[k]); row.push(p); });
    const mids = new Map([...rows].map(([t, row]) => { const edge = form === 2 ? row.slice(1) : row; return [t, edge.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(edge.length)]; })), heart = points.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(corners);
    const middle = k => form === 3 ? heart : mids.get(along[k]);
    // Which way it faces: sheets toward the sky and a little outward, round things out from their middle.
    const face = points.map(() => V(0, 0, 0));
    if (form < 2) {
      for (let k = 0; k < faces.length; k += 3) { const [i, j, l] = faces.slice(k, k + 3), n = points[j].clone().sub(points[i]).cross(points[l].clone().sub(points[i])); for (const q of [i, j, l]) face[q].add(n); }
      const ts = [...mids.keys()].sort((p, q) => p - q), out = mids.get(ts[ts.length - 1]).clone().sub(mids.get(ts[0])).setY(0).normalize();
      face.forEach((n, k) => {
        n.normalize(); if (n.y < 0) n.negate();
        if (form) { n.lerp(UP, hung ? 0.1 : 0.4); const side = points[k].clone().sub(middle(k)); if (side.lengthSq() > 1e-6) n.addScaledVector(side.normalize(), 0.4); } else n.addScaledVector(V(out.x, 0.5, out.z), 0.45);
        n.normalize();
      });
    } else points.forEach((p, k) => face[k].copy(p).sub(middle(k)).normalize());
    const tone = piece * 0.7548777 % 1, colour = [r, g, b].map(v => (v / 32767) ** 2), keys = fade[skin] ?? [1, 1, 1];
    const put = (k, turn = round[k]) => {
      const p = points[k], s = middle(k), n = face[k], t = form === 3 ? n.y * 0.5 + 0.5 : along[k], sway = (hung + own * t * t * (form < 2 ? 1 : 0)) / 5000;
      places.push(p.x, p.y, p.z); spines.push(s.x, s.y, s.z); normals.push(n.x, n.y, n.z); leaves.push(t, form < 2 ? turn / 60 - 1 : 0, sway, tone);
      tints.push(...tintAt(keys, t).map((v, c) => v * colour[c])); skinned.push(turn, skin, 0, 0);
    };
    let index;
    if (form < 3) { points.forEach((_, k) => put(k)); index = faces.map(k => from + k); }
    else { // how far round each corner is, with no triangle astride the join
      for (let k = 0; k < faces.length; k += 3) {
        const three = faces.slice(k, k + 3), turn = three.map(q => Math.atan2(face[q].z, face[q].x) / 6.2832 + 0.5), split = Math.max(...turn) - Math.min(...turn) > 0.5;
        three.forEach((q, j) => put(q, Math.round((split && turn[j] < 0.5 ? turn[j] + 1 : turn[j]) * 120)));
      }
      index = faces.map((_, k) => from + k);
    }
    parts.push({ rank: rank / 32000, index });
  }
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

