/* Gives every stalk, blade, leaf and head of each plant its own UV island, overlays them by kind in one atlas per plant and writes <plant>-uv.svg.
   A blade or leaf is laid out straightened along its length (its two faces share the island), a tube is slit lengthwise, a ball is
   mapped round its axis. Shapes are read from <plant>.sculta. Run after sculta has written the .glb files: node atlas.js */
const fs = require('fs');
const sub = (a, b) => a.map((v, k) => v - b[k]), add = (a, b) => a.map((v, k) => v + b[k]), mul = (a, s) => a.map(v => v * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const COLOUR = { stalk: '#8a4b12', blade: '#1a7a2e', leaf: '#1d5fb4', head: '#8a2a8a' };

function sheet(rows) { // → vertex → [across, along], straightened
  const mid = rows.map(([l, r]) => mul(add(l, r), 0.5)), side = rows.map(([l, r]) => sub(r, l)), at = [0];
  for (let k = 1; k < mid.length; k++) at.push(at[k - 1] + len(sub(mid[k], mid[k - 1])));
  return p => {
    let best;
    for (let k = 0; k + 1 < mid.length; k++) {
      const way = sub(mid[k + 1], mid[k]), t = Math.min(Math.max(dot(sub(p, mid[k]), way) / (dot(way, way) || 1), 0), 1);
      const c = add(mid[k], mul(way, t)), far = len(sub(p, c));
      if (!best || far < best.far) best = { far, across: dot(sub(p, c), unit(add(mul(side[k], 1 - t), mul(side[k + 1], t)))), along: at[k] + (at[k + 1] - at[k]) * t };
    }
    return [best.across, best.along];
  };
}
function round(a, way, radius) { // → vertex → [angle × radius, height]
  const axis = unit(way), x = unit(cross(axis, Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), y = cross(axis, x);
  return p => { const d = sub(p, a); return [Math.atan2(dot(d, y), dot(d, x)) * radius, dot(d, axis)]; };
}

for (const id of ['thorn', 'bracken', 'reed', 'rush', 'marram', 'eelgrass']) {
  const shapes = new Map();
  for (const line of fs.readFileSync(`${id}.sculta`, 'utf8').split('\n')) {
    const m = line.match(/^(\w+) = (.*?) \| color/); if (!m) continue;
    const [, name, body] = m, pts = [...body.matchAll(/\(([-\d.]+),([-\d.]+),([-\d.]+)\)/g)].map(x => x.slice(1).map(Number));
    if (body.startsWith('sheet')) {
      const rows = []; for (let k = 0; k < pts.length; k += 2) rows.push([pts[k], pts[k + 1]]);
      const long = rows.slice(1).reduce((n, [l], k) => n + len(sub(l, rows[k][0])), 0), half = Math.max(...rows.map(([l, r]) => len(sub(r, l)) / 2));
      // Which blades are really stems: all of bracken's and rush's, the reed's long canes, marram's thin seed stalks.
      const stem = name.startsWith('blade') && (id === 'bracken' || id === 'rush' || id === 'reed' && long > 1.1 || id === 'marram' && half < 0.012);
      shapes.set(name, { type: stem ? 'stalk' : name.startsWith('leaf') ? 'leaf' : 'blade', map: sheet(rows), wrap: 0, points: rows.flat() });
    } else if (body.startsWith('tube')) {
      const r = +body.match(/r=([\d.]+)/)[1];
      shapes.set(name, { type: 'stalk', map: round(pts[0], sub(pts[1], pts[0]), r), wrap: 2 * Math.PI * r, points: pts });
    } else {
      const size = body.match(/scale\(([^)]*)\)/)[1].split(',').map(Number), c = body.match(/move\(([^)]*)\)/)[1].split(',').map(Number), r = (size[0] + size[1] + size[2]) / 3;
      shapes.set(name, { type: 'head', map: round(c, [0, 0, 1], r), wrap: 2 * Math.PI * r, points: [c] });
    }
  }
  const glb = fs.readFileSync(`${id}.glb`), jlen = glb.readUInt32LE(12), gltf = JSON.parse(glb.slice(20, 20 + jlen)), bin = glb.slice(28 + jlen);
  const SIZE = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] }, WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const get = i => { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], [size, read] = SIZE[a.componentType], n = WIDTH[a.type];
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => bin[read]((v.byteOffset || 0) + (a.byteOffset || 0) + k * (v.byteStride || size * n) + c * size))); };
  const islands = [], meshes = [];
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    const shape = shapes.get(node.name), prims = gltf.meshes[node.mesh].primitives;
    if (!shape || prims.length !== 1 || node.matrix || node.children) throw Error(`${id}: cannot match ${node.name}`);
    const p = { material: prims[0].material, mode: prims[0].mode }, from = prims[0], idx = from.indices === undefined ? null : get(from.indices).map(x => x[0]);
    const take = list => idx ? idx.map(i => list[i]) : list;
    // Sculta may share one mesh between parts and place it with the node's scale, turn and offset: bake those in.
    const s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0], [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1];
    const turn = v => { const q = [qx, qy, qz], u = cross(q, v); return add(v, add(mul(u, 2 * qw), mul(cross(q, u), 2))); };
    const pos = take(get(from.attributes.POSITION)).map(v => add(turn(v.map((x, k) => x * s[k])), t));
    const normal = take(get(from.attributes.NORMAL)).map(v => unit(turn(v.map((x, k) => x / s[k]))));
    // Every part gets a mesh of its own.
    delete node.scale; delete node.translation; delete node.rotation;
    node.mesh = meshes.push({ name: node.name, primitives: [p] }) - 1;
    const z = q => [q[0], -q[2], q[1]]; // glTF is Y-up, the script Z-up
    const centre = pts => mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length);
    if (len(sub(centre(pos.map(z)), centre(shape.points))) > 0.15) throw Error(`${id}: axes do not match at ${node.name} ${centre(pos.map(z))} vs ${centre(shape.points)}`);
    const uv = pos.map(q => shape.map(z(q)));
    if (shape.wrap) for (let k = 0; k < uv.length; k += 3) { // keep each triangle on one side of the slit
      const u = [0, 1, 2].map(j => uv[k + j][0]);
      if (Math.max(...u) - Math.min(...u) > shape.wrap / 2) for (let j = 0; j < 3; j++) if (uv[k + j][0] < 0) uv[k + j] = [uv[k + j][0] + shape.wrap, uv[k + j][1]];
    }
    const lo = [0, 1].map(j => Math.min(...uv.map(q => q[j]))), hi = [0, 1].map(j => Math.max(...uv.map(q => q[j])));
    islands.push({ p, type: shape.type, pos, normal, uv: uv.map(q => [q[0] - lo[0], q[1] - lo[1]]), w: hi[0] - lo[0], h: hi[1] - lo[1] });
  }
  // Pieces of a kind lie on top of one another: each kind gets an equal column, and every island is stretched to fill it.
  const types = Object.keys(COLOUR).filter(t => islands.some(c => c.type === t)), gap = 4 / 2048;
  for (const c of islands) c.uv = c.uv.map(q => [types.indexOf(c.type) / types.length + gap + (q[0] / (c.w || 1)) * (1 / types.length - 2 * gap), gap + (q[1] / (c.h || 1)) * (1 - 2 * gap)]);
  // Write the model afresh: unshared corners, positions, normals and the new UVs.
  const chunks = [], views = [], accessors = []; let offset = 0;
  const put = (list, type, bounds) => {
    const n = WIDTH[type], buf = Buffer.alloc(list.length * n * 4);
    list.forEach((q, k) => q.forEach((v, c) => buf.writeFloatLE(v, (k * n + c) * 4)));
    views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target: 34962 }); chunks.push(buf); offset += buf.length;
    const a = { bufferView: views.length - 1, componentType: 5126, count: list.length, type };
    if (bounds) { a.min = [0, 1, 2].map(c => Math.min(...list.map(q => Math.fround(q[c])))); a.max = [0, 1, 2].map(c => Math.max(...list.map(q => Math.fround(q[c])))); }
    return accessors.push(a) - 1;
  };
  const lines = {};
  for (const c of islands) {
    const uv = c.uv;
    c.p.attributes = { POSITION: put(c.pos, 'VEC3', true), NORMAL: put(c.normal, 'VEC3'), TEXCOORD_0: put(uv, 'VEC2') }; delete c.p.indices;
    for (let k = 0; k < uv.length; k += 3) (lines[c.type] ||= []).push('M' + [0, 1, 2].map(j => uv[k + j].map(v => (v * 2048).toFixed(1)).join(' ')).join('L') + 'Z');
  }
  Object.assign(gltf, { meshes, accessors, bufferViews: views, buffers: [{ byteLength: offset }] });
  let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const head = Buffer.from(glb.slice(0, 20)), bhead = Buffer.alloc(8);
  head.writeUInt32LE(28 + json.length + offset, 8); head.writeUInt32LE(json.length, 12); bhead.writeUInt32LE(offset, 0); bhead.write('BIN\0', 4);
  fs.writeFileSync(`${id}.glb`, Buffer.concat([head, json, bhead, ...chunks]));
  fs.writeFileSync(`${id}-uv.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048"><rect width="2048" height="2048" fill="#fff"/>${Object.entries(lines).map(([t, d]) => `<path id="${t}" fill="${COLOUR[t]}" fill-opacity="0.15" stroke="${COLOUR[t]}" stroke-width="0.6" d="${d.join('')}"/>`).join('')}</svg>\n`);
  console.log(id, types.map(t => `${t} ${islands.filter(c => c.type === t).length}`).join(', '));
}
