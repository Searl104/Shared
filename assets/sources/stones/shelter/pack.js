// Packs shelter.glb into shelter.js, for the page: move that to assets/data/. The island is drawn 5 units to a metre, and a build is 1 across: here 20 units wide and 14 to the eaves.
// A face's material says what it is, by the start of its name; the grey of its colour is how much sky it sees, and the alpha its stone's tone. A model without them gets plain ones.
const fs = require('fs'), path = require('path'), { read } = require('./glb.js'), SIZE = [20 / 5, 14 / 5, 20 / 5], WHAT = ['split', 'honed', 'roof', 'footing'];
const FINE = 25000, seen = new Map(), corners = [], index = []; let smooth = false;
for (const p of read(path.join(__dirname, 'shelter.glb'))) {
  const what = Math.max(WHAT.findIndex(w => p.material.toLowerCase().startsWith(w)), 0);
  for (let t = 0; t < p.position.length; t += 3) {
    const [a, b, c] = p.position.slice(t, t + 3), u = b.map((x, n) => x - a[n]), v = c.map((x, n) => x - a[n]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) continue;
    for (let k = 0; k < 3; k++) {
      const q = p.normal?.[t + k] ?? n.map(x => x / l), sky = p.colour?.[t + k][0] ?? 0.85, tone = p.colour?.[t + k][3] ?? 0.45; if ((q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) / l < 0.999) smooth = true;
      const at = p.position[t + k].map((x, n) => Math.round(x / SIZE[n] * FINE)); if (at.some(x => Math.abs(x) > 32767)) throw new Error('The model is too large to pack: ' + p.piece);
      corners.push({ at, q: q.map((x, n) => x * SIZE[n]), sky: Math.round(sky * 60) + what * 64, tone: Math.round(Math.min(Math.max(tone, 0), 1) * 255) });
    }
  }
}
const list = []; for (const c of corners) { const m = Math.max(...c.q.map(Math.abs)) || 1, n = smooth ? c.q.map(x => Math.round(x / m * 32767)) : [], key = [...c.at, c.sky, c.tone, ...n].join(); if (!seen.has(key)) { seen.set(key, list.length); list.push([...c.at, c.sky | c.tone << 8, ...n]); } index.push(seen.get(key)); }
if (list.length > 65535) throw new Error('Too many corners to pack');
const wide = list[0].length, data = new Int16Array(list.length * wide + index.length); list.forEach((v, k) => v.forEach((x, n) => { data[k * wide + n] = x; })); index.forEach((x, k) => { data[list.length * wide + k] = x; });
fs.writeFileSync(path.join(__dirname, 'shelter.js'), `const SHELTER = { corners: ${list.length}, smooth: ${smooth}, data: "${Buffer.from(data.buffer).toString('base64')}" };\n`); console.log(index.length / 3, 'triangles,', list.length, 'corners,', Math.round(data.byteLength / 1024 * 4 / 3), 'KB in the page', smooth ? 'with its own normals' : 'flat');
