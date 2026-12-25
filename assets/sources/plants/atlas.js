/* Packs the per-part UVs of each .glb into one atlas per plant, so no two leaves overlap, and writes <plant>-uv.svg.
   Run after sculta has written the .glb files: node atlas.js */
const fs = require('fs');
const WIDE = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
for (const id of ['thorn', 'bracken', 'reed', 'rush', 'marram', 'eelgrass']) {
  const glb = fs.readFileSync(`${id}.glb`), jlen = glb.readUInt32LE(12), gltf = JSON.parse(glb.slice(20, 20 + jlen)), bin = glb.slice(20 + jlen + 8);
  const where = (i, n) => { const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], size = WIDE[a.componentType][0]; return { a, read: WIDE[a.componentType][1], at: (k, c) => (v.byteOffset || 0) + (a.byteOffset || 0) + k * (v.byteStride || size * n) + c * size }; };
  const get = (i, n) => { const w = where(i, n); return Array.from({ length: w.a.count }, (_, k) => Array.from({ length: n }, (_, c) => bin[w.read](w.at(k, c)))); };
  const charts = [], seen = new Set();
  for (const mesh of gltf.meshes) for (const p of mesh.primitives) {
    const t = p.attributes.TEXCOORD_0;
    if (t === undefined) throw Error(`${id}: a part has no UVs`);
    if (seen.has(t)) throw Error(`${id}: parts share UVs`); seen.add(t);
    const pos = get(p.attributes.POSITION, 3), uv = get(t, 2), idx = p.indices === undefined ? pos.map((_, k) => k) : get(p.indices, 1).map(x => x[0]);
    let real = 0, flat = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map(j => idx[k + j]), u = pos[b].map((v, j) => v - pos[a][j]), w = pos[c].map((v, j) => v - pos[a][j]);
      real += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      flat += Math.abs((uv[b][0] - uv[a][0]) * (uv[c][1] - uv[a][1]) - (uv[c][0] - uv[a][0]) * (uv[b][1] - uv[a][1])) / 2;
    }
    const s = Math.sqrt(real / flat), lo = [0, 1].map(j => Math.min(...uv.map(q => q[j]))), hi = [0, 1].map(j => Math.max(...uv.map(q => q[j])));
    charts.push({ t, idx, uv: uv.map(q => [(q[0] - lo[0]) * s, (q[1] - lo[1]) * s]), w: (hi[0] - lo[0]) * s, h: (hi[1] - lo[1]) * s });
  }
  // Shelves, tallest first; the atlas side grows until everything fits.
  charts.sort((a, b) => b.h - a.h);
  let side = Math.sqrt(charts.reduce((n, c) => n + c.w * c.h, 0)), gap;
  for (;; side *= 1.02) {
    gap = side / 1024; let x = gap, y = gap, row = 0, fits = true;
    for (const c of charts) {
      if (x + c.w + gap > side) { x = gap; y += row + gap; row = 0; }
      if (x + c.w + gap > side || y + c.h + gap > side) { fits = false; break; }
      c.x = x; c.y = y; x += c.w + gap; row = Math.max(row, c.h);
    }
    if (fits) break;
  }
  const lines = [];
  for (const c of charts) {
    const w = where(c.t, 2); if (w.a.componentType !== 5126) throw Error('UVs are not floats');
    const uv = c.uv.map(q => [(q[0] + c.x) / side, (q[1] + c.y) / side]);
    uv.forEach((q, k) => { bin.writeFloatLE(q[0], w.at(k, 0)); bin.writeFloatLE(q[1], w.at(k, 1)); });
    delete w.a.min; delete w.a.max;
    for (let k = 0; k < c.idx.length; k += 3) lines.push('M' + [0, 1, 2].map(j => uv[c.idx[k + j]].map(v => (v * 2048).toFixed(1)).join(' ')).join('L') + 'Z');
  }
  let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const head = Buffer.from(glb.slice(0, 20)), bhead = Buffer.alloc(8);
  head.writeUInt32LE(28 + json.length + bin.length, 8); head.writeUInt32LE(json.length, 12); bhead.writeUInt32LE(bin.length, 0); bhead.write('BIN\0', 4);
  fs.writeFileSync(`${id}.glb`, Buffer.concat([head, json, bhead, bin]));
  fs.writeFileSync(`${id}-uv.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048"><rect width="2048" height="2048" fill="#fff"/><path fill="none" stroke="#000" stroke-width="0.6" d="${lines.join('')}"/></svg>\n`);
  console.log(id, charts.length, 'charts, filled', (charts.reduce((n, c) => n + c.w * c.h, 0) / side / side * 100).toFixed(0) + '%');
}
