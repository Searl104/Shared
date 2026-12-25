/* Packs the plant models for the island: reads every <plant>.glb named in assets/plants/plants.js and writes plant-models.js; move it to assets/data/.
   Run from this folder: node pack-plants.js   (after sculta, atlas.js and texture.py; needs only Node)
   Give a folder holding other .glb files with their -uv.svg to try those instead.

   What it adds to a model, so that its leaves can fold and sway on the island (engine/foliage/plant-maker.js says how they do):
   - A slab becomes the sheet through its middle. Tubes are drawn with five sides, balls with twenty faces.
   - Each piece finds the stalk it grows from, and moves with it.
   - Each gets a rank, its turn to fold away, dealt evenly through the plant. Leaflets on a stem go every other one first.
   - Stand-ins are made from the pieces themselves.
   What it asks of a model: every blade, leaf, stalk and head a piece of its own, laid out by atlas.js, root at the bottom of the square. */
const fs = require('fs'), path = require('path'), here = __dirname, from = process.argv[2] || here;
const read = f => fs.readFileSync(path.join(here, '../../..', f), 'utf8');
const { PLANTS, STAY, SKIN } = new Function(read('engine/foliage/plant-maker.js') + read('assets/plants/plants.js') + '; return { PLANTS, STAY, SKIN: { stalk: STALK, blade: BLADE, leaf: LEAF, head: HEAD } };')();
const SCALE = 5, SHEET = 0, LEAFLET = 1, TUBE = 2, BALL = 3; // five island units to the metre
const add = (a, b) => a.map((v, k) => v + b[k]), sub = (a, b) => a.map((v, k) => v - b[k]), mul = (a, s) => a.map(v => v * s), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mean = list => mul(list.reduce(add), 1 / list.length), lerp = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
const groups = (list, by, gap) => { const out = []; for (const q of [...list].sort((a, b) => by(a) - by(b))) { const last = out[out.length - 1]; if (last && by(q) - by(last[last.length - 1]) < gap) last.push(q); else out.push([q]); } return out; };

function pieces(id) { // every piece of the model: its kind, its colour and its corners with their place on the skin
  const glb = fs.readFileSync(path.join(from, id + '.glb')), size = glb.readUInt32LE(12), gltf = JSON.parse(glb.slice(20, 20 + size)), bin = glb.slice(28 + size);
  const kinds = ['stalk', 'blade', 'leaf', 'head'].filter(k => fs.readFileSync(path.join(from, id + '-uv.svg'), 'utf8').includes(`<path id="${k}"`));
  const get = i => { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], n = { VEC2: 2, VEC3: 3 }[a.type]; if (a.componentType !== 5126) throw Error(`${id}: run atlas.js on it first`);
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => bin.readFloatLE((v.byteOffset || 0) + (a.byteOffset || 0) + k * (v.byteStride || n * 4) + c * 4))); };
  const number = n => +(n.name.match(/\d+$/)?.[0] ?? 1e9); // in the order they were sculpted: the file lists them by the alphabet
  return gltf.nodes.filter(n => n.mesh !== undefined).sort((a, b) => number(a) - number(b)).map(node => {
    const prim = gltf.meshes[node.mesh].primitives[0]; if (prim.attributes.TEXCOORD_0 === undefined || prim.indices !== undefined || node.scale || node.rotation || node.translation) throw Error(`${id}, ${node.name}: run atlas.js on it first`);
    const uv = get(prim.attributes.TEXCOORD_0), column = Math.floor(uv.reduce((s, q) => s + q[0], 0) / uv.length * kinds.length);
    const all = get(prim.attributes.POSITION).map((p, k) => ({ p: mul(p, SCALE), u: uv[k][0] * kinds.length - column, v: uv[k][1] }));
    let front = 0, back = 0; for (let k = 0; k < all.length; k += 3) { const [a, b, c] = all.slice(k, k + 3), area = (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u); if (area > 0) front += area; else back -= area; }
    return { name: node.name, kind: kinds[column], all, flat: Math.min(front, back) > Math.max(front, back) * 0.3, colour: gltf.materials[prim.material].pbrMetallicRoughness.baseColorFactor.slice(0, 3) };
  });
}
function sheet(piece, id, apart = 0.2) { // the sheet through the middle of a slab, row by row from root to tip
  const rows = groups(piece.all, q => q.v, 0.07).map(row => {
    const us = row.map(q => q.u), wide = Math.max(...us) - Math.min(...us), v = row.reduce((s, q) => s + q.v, 0) / row.length;
    const across = groups(row, q => q.u, Math.max(wide * apart, 1e-4)).map(g => mean([...new Map(g.map(q => [q.p.map(x => x.toFixed(4)).join(), q.p])).values()]));
    return { v, wide, across };
  }), widest = Math.max(...rows.map(r => r.wide)), low = rows[0].v, high = rows[rows.length - 1].v;
  for (const r of rows) { r.t = (r.v - low) / (high - low); if (r.wide < widest * 0.12) r.across = [mean(r.across)]; }
  if (rows.length < 2 || !(high > low)) throw Error(`${id}, ${piece.name}: too few rows to be a leaf`);
  const n = Math.max(...rows.map(r => r.across.length)); for (const r of rows) if (r.across.length !== n && r.across.length !== 1) if (apart < 0.5) return sheet(piece, id, apart + 0.1); /* a slab nearly as thick as wide */ else throw Error(`${id}, ${piece.name}: its rows have ${r.across.length} and ${n} corners; give every row the same, or one at a tip`);
  return ribbon(rows);
}
function ribbon(rows) {
  const points = [], faces = []; let last;
  for (const r of rows) {
    const now = r.across.map((p, k) => points.push({ p, t: r.t, round: r.across.length > 1 ? k / (r.across.length - 1) : 0.5 }) - 1);
    if (last) for (let k = 0; k + 1 < Math.max(last.length, now.length); k++) { if (last.length > 1) faces.push([last[k], last[k + 1], now[Math.min(k, now.length - 1)]]); if (now.length > 1) faces.push([last[Math.min(k + 1, last.length - 1)], now[k + 1], now[k]]); }
    last = now;
  }
  if (points.length === 4 && rows.length === 3 && faces.length === 2) faces.splice(0, 2, [0, 2, 3], [0, 3, 1]); // a small leaf creases along its rib
  return { form: SHEET, points, faces, line: rows.map(r => ({ t: r.t, p: mean(r.across), half: r.across.length > 1 ? len(sub(r.across[r.across.length - 1], r.across[0])) / 2 : 0 })) };
}
function tube(piece) {
  const rows = groups(piece.all, q => q.v, 0.07).map(row => { const ring = [...new Map(row.map(q => [q.p.map(x => x.toFixed(4)).join(), q.p])).values()], c = mean(ring); return { v: row[0].v, p: c, half: Math.max(...ring.map(p => len(sub(p, c)))) }; });
  const low = rows[0].v, high = rows[rows.length - 1].v, points = [], faces = [], N = 5;
  rows.forEach((r, j) => {
    r.t = (r.v - low) / (high - low);
    const way = unit(sub(rows[Math.min(j + 1, rows.length - 1)].p, rows[Math.max(j - 1, 0)].p)), x = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), y = cross(way, x);
    for (let k = 0; k <= N; k++) { const a = k / N * 2 * Math.PI; points.push({ p: add(r.p, add(mul(x, Math.cos(a) * r.half), mul(y, Math.sin(a) * r.half))), t: r.t, round: k / N }); if (j && k < N) { const q = (j - 1) * (N + 1) + k, w = q + N + 1; faces.push([q, q + 1, w], [q + 1, w + 1, w]); } }
  });
  return { form: TUBE, points, faces, line: rows };
}
const G = (1 + Math.sqrt(5)) / 2, ICO = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(unit);
const ICO_FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
function ball(piece) { // twenty faces drawn round it, corners on its skin
  const box = [Math.min, Math.max].map(f => [0, 1, 2].map(c => piece.all.reduce((m, q) => f(m, q.p[c]), f === Math.min ? 1e9 : -1e9))), c = mean(box), half = mul(sub(box[1], box[0]), 0.5);
  const points = ICO.map(d => { let best, near = -1; for (const q of piece.all) { const e = sub(q.p, c).map((v, k) => v / half[k]), n = dot(unit(e), d); if (n > near) { near = n; best = len(e); } } return { p: add(c, d.map((v, k) => v * half[k] * best)), t: 0, round: 0 }; });
  return { form: BALL, points, faces: ICO_FACES, line: [{ t: 0, p: c, half: 0 }] };
}

function grow(plant) {
  const { id, skins = {}, flex = 1, flutter = 0, standins } = plant, low = standins ? STAY : 0.01;
  const parts = pieces(id).map(piece => {
    const part = piece.flat ? sheet(piece, id) : piece.kind === 'head' ? ball(piece) : tube(piece);
    if (piece.kind === 'leaf' && part.form === SHEET) part.form = LEAFLET;
    let long = 0; part.line.forEach((r, k) => { if (k) long += len(sub(r.p, part.line[k - 1].p)); });
    return { ...part, name: piece.name, kind: piece.kind, skin: skins[piece.kind] ?? SKIN[piece.kind], colour: piece.colour, long, root: part.line[0].p, tip: part.line[part.line.length - 1].p, hung: 0, own: part.form === SHEET ? flex * long * 0.1 : 0, leaves: [] };
  });
  // What each grows from: the nearest stalk, unless it is one or stands on the ground.
  const stalks = parts.filter(p => p.kind === 'stalk');
  for (const p of parts) {
    if (p.kind === 'stalk' || p.kind !== 'leaf' && p.root[1] < 0.3) continue;
    let near = 1e9;
    for (const s of stalks) for (let k = 1; k < s.line.length; k++) {
      const a = s.line[k - 1], b = s.line[k], way = sub(b.p, a.p), u = Math.min(Math.max(dot(sub(p.root, a.p), way) / (dot(way, way) || 1), 0), 1), far = len(sub(p.root, lerp(a.p, b.p, u)));
      if (far < near - 1e-3) { near = far; p.on = s; p.at = a.t + (b.t - a.t) * u; }
    }
    if (!p.on) continue;
    p.off = near; p.on.leaves.push(p); p.hung = p.on.own * p.at * p.at;
    if (p.form === SHEET) p.own = Math.min(p.own, 0.1 * p.long * flex);
  }
  for (const p of parts) if (p.kind === 'leaf') p.hung += flutter;
  // Ranks.
  let dealt = 0; const deal = () => low + (0.76 - low) * (++dealt * 0.7548777 % 1), stems = stalks.filter(s => s.form === SHEET && s.leaves.some(l => l.kind === 'leaf'));
  for (const p of parts) if (p.form === TUBE || p.form === BALL && !(p.on?.form === SHEET)) p.rank = 0; else if (!(p.kind === 'leaf' && stems.includes(p.on)) && p.form !== BALL && !(p.on && p.at > 0.98 && p.off < 0.012)) p.rank = deal();
  stems.forEach((s, f) => {
    const stations = groups(s.leaves.filter(l => l.kind === 'leaf'), l => l.at, 0.02), turned = k => [8, 4, 2, 1].reduce((n, bit, j) => n + (k & bit ? 1 << j : 0), 0) + (k >> 4) / 64;
    const order = stations.map((_, k) => k).sort((a, b) => turned(a) - turned(b));
    order.forEach((k, place) => stations[k].forEach(l => { l.rank = STAY + 0.59 * (place + f / stems.length * 0.9) / stations.length; }));
  });
  for (const p of parts) p.rank ??= p.on.rank; // a head stays as long as its stalk
  // Stand-ins.
  const made = [], stand = (like, line, side, half, more) => {
    let far = 0; const at = line.map((p, k) => k ? far += len(sub(p, line[k - 1])) : 0);
    made.push({ ...like, ...ribbon(line.map((p, k) => { const s = mul(side, half(at[k] / far)); return { t: at[k] / far, across: half(at[k] / far) > 0.001 ? [sub(p, s), add(p, s)] : [p] }; })), ...more });
  };
  const along = (s, t) => { let k = 1; while (k < s.line.length - 1 && s.line[k].t < t) k++; const a = s.line[k - 1], b = s.line[k]; return lerp(a.p, b.p, (t - a.t) / (b.t - a.t)); };
  const widest = p => Math.max(...p.line.map(r => r.half)), sideOf = p => { const r = p.points.filter(q => q.t === 0); return r.length > 1 ? unit(sub(r[r.length - 1].p, r[0].p)) : [1, 0, 0]; };
  if (standins?.as === 'tuft') {
    const all = parts.filter(p => p.form === SHEET && !p.on), chosen = [all[0]];
    while (chosen.length < Math.min(standins.count, all.length)) chosen.push(all.reduce((best, p) => { const d = chosen.includes(p) ? -1 : Math.min(...chosen.map(c => len(sub(c.tip, p.tip)))); return d > best.d ? { d, p } : best; }, { d: -1 }).p); // spread through the plant
    const wide = widest(all[all.length >> 1]) * standins.wide * all.length / chosen.length;
    chosen.forEach(p => stand(p, [0, 0.5, 1].map(t => along(p, t)), sideOf(p), t => t === 1 ? 0 : wide * (1 - t * 0.4)));
  } else if (standins?.as === 'fronds') {
    for (const s of stems) {
      const leaves = s.leaves.filter(l => l.kind === 'leaf'), way = unit(sub(s.tip, s.root)), side = unit(cross(way, [0, 1, 0])), first = Math.min(...leaves.map(l => l.at));
      const reach = t => { const by = [...leaves].sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t)).slice(0, 4); return Math.max(...by.map(l => Math.abs(dot(sub(l.tip, l.root), side)))); };
      stand(s, [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => along(s, t)), side, t => t < first * 0.8 ? 0.05 : t > 0.99 ? 0 : reach(t) * 0.85 * (Math.round(t * 5) % 2 ? 1.12 : 0.82), { form: SHEET, kind: 'leaf', skin: SKIN.leaf, colour: mean(leaves.map(l => l.colour)) });
    }
  } else if (standins?.as === 'canes') {
    const canes = []; for (const s of stalks) { const twin = canes.find(c => len(sub(c.root, s.root)) < 0.05); if (twin) twin.leaves = [...twin.leaves, ...s.leaves]; else canes.push({ ...s }); }
    for (const c of canes) {
      stand(c, [0, 0.5, 1].map(t => along(c, t)), sideOf(c), t => widest(c) * standins.wide * (1 - t * 0.6), { of: c });
      const head = c.leaves.filter(l => l.at > 0.8); if (!head.length) continue;
      const root = head.reduce((a, b) => a.at < b.at ? a : b), tip = mean(head.map(h => h.tip)), long = len(sub(tip, root.root)), side = unit(cross(sub(tip, root.root), [Math.cos(canes.indexOf(c) * 0.9), 0, Math.sin(canes.indexOf(c) * 0.9)]));
      stand(root, [0, 0.33, 0.67, 1].map(t => lerp(root.root, tip, t)), side, t => long * 0.22 * (0.25 + 0.75 * Math.sin(Math.PI * t ** 0.8)), { of: c, colour: mean(head.map(h => h.colour)) });
    }
  }
  const owners = [...new Set(made.map(m => m.of ?? m))]; made.forEach(m => { m.rank = -0.02 - (owners.indexOf(m.of ?? m) * 7 % owners.length) / owners.length; });
  return { parts, made };
}

const whole = v => { const n = Math.round(v); if (Math.abs(n) > 32767) throw Error('too big to pack: ' + v); return n; };
const lines = PLANTS.map(plant => {
  const { parts, made } = grow(plant), out = [];
  for (const p of [...parts, ...made]) {
    if (p.points.length > 32) throw Error(`${plant.id}, ${p.name}: ${p.points.length} corners once flattened; 32 is the most. Give it fewer rows, or make it two pieces`);
    out.push(p.skin, p.points.length, p.faces.length, p.form, whole(p.rank * 32000), ...p.colour.map(c => whole(Math.sqrt(c) * 32767)), whole(p.hung * 5000), whole(p.own * 5000));
    for (const q of p.points) out.push(...q.p.map(v => whole(v * 2000)), Math.round(q.t * 120) * 256 + Math.round(q.round * 120));
    for (const [a, b, c] of p.faces) out.push(a | b << 5 | c << 10);
  }
  const count = list => list.reduce((n, p) => n + p.faces.length, 0);
  console.log(plant.id.padEnd(9), parts.length, 'pieces,', count(parts), 'triangles; stand-ins', made.length + ',', count(made), 'triangles;', parts.filter(p => p.on).length, 'grow from a stalk; reach', Math.max(...parts.flatMap(p => p.points.map(q => len(q.p)))).toFixed(1) + ';', (out.length * 2 / 1024).toFixed(0), 'KB');
  return `  ${plant.id}: "${Buffer.from(Int16Array.from(out).buffer).toString('base64')}"`;
});
fs.writeFileSync('plant-models.js', '/* The plants\' shapes, from assets/sources/plants/pack-plants.js: see makePlant */\nconst PLANT_MODELS = {\n' + lines.join(',\n') + '\n};\n');
