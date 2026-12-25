// A model from a .glb, as its pack.py left it.
function unpackModel(THREE, { corners, data }) { // corners: place, then place on its picture; then which corners make each face. All faces are flat
  const all = new Int16Array(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer), wraps = new Uint16Array(all.buffer), order = wraps.subarray(corners * 5), at = new Float32Array(order.length * 3), wrap = new Uint16Array(order.length * 2);
  order.forEach((k, n) => { k *= 5; for (let c = 0; c < 3; c++) at[n * 3 + c] = all[k + c] / 25000; wrap[n * 2] = wraps[k + 3]; wrap[n * 2 + 1] = wraps[k + 4]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.computeVertexNormals(); g.setAttribute('aWrap', new THREE.BufferAttribute(wrap, 2, true));
  for (const name of ['aStone', 'aColumn']) g.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(order.length * 4), 4)); g.userData.columns = []; return g;
}
// The casing round the book: nine pieces cut from eight shapes, each about its own pivot, in metres. Bronze wears its picture by the side it shows.
function unpackCasing(THREE) {
  const all = new Int16Array(Uint8Array.from(atob(CASING.data), c => c.charCodeAt(0)).buffer), orders = new Uint16Array(all.buffer), out = {}; let v = 0, i = CASING.shapes.reduce((n, s) => n + s[0], 0) * 4;
  CASING.shapes.forEach(([corners, long, bronze], n) => {
    const at = new Float32Array(long * 3), stone = new Float32Array(long * 2), wrap = new Float32Array(long * 2);
    for (let k = 0; k < long; k++) { const c = (v + orders[i + k]) * 4; for (let q = 0; q < 3; q++) at[k * 3 + q] = all[c + q] / 25000; stone[k * 2] = all[c + 3] / 255; stone[k * 2 + 1] = bronze ? 23 : 0; }
    v += corners; i += long; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.computeVertexNormals(); const face = g.attributes.normal;
    for (let k = 0; k < long; k++) { const x = Math.abs(face.getX(k)), y = Math.abs(face.getY(k)), z = Math.abs(face.getZ(k)), [a, b] = x > y && x > z ? [2, 1] : y > z ? [0, 2] : [0, 1]; wrap[k * 2] = at[k * 3 + a] * 5; wrap[k * 2 + 1] = at[k * 3 + b] * 5; }
    g.setAttribute('aStone', new THREE.BufferAttribute(stone, 2)); g.setAttribute('aWrap', new THREE.BufferAttribute(wrap, 2)); g.setAttribute('aColumn', new THREE.BufferAttribute(new Uint8Array(long * 4), 4)); g.userData.columns = []; out['casing' + n] = g;
  });
  return out;
}
// Five clusters of three to five whole columns, two fallen lengths and two step columns, sculpted in Sculta and packed small. Each keeps flat, chiselled faces.
function unpackRocks(THREE, table = ROCKS, packed = ROCK_DATA, first = 0) {
  const bytes = Uint8Array.from(atob(packed), c => c.charCodeAt(0)).buffer;
  const xyz = new Int16Array(bytes), tone = new Uint8Array(bytes);
  let v = 0, i = table.reduce((sum, r) => sum + r[0], 0) * 4;
  return table.map(([vertices, indices], n) => {
    const kind = first + n;
    const position = [], stone = [];
    for (const k of xyz.subarray(i, i + indices)) {
      const at = v + k;
      position.push(xyz[at * 4] / 8000, xyz[at * 4 + 1] / 8000, xyz[at * 4 + 2] / 8000);
      stone.push(tone[at * 8 + 6] / 255, tone[at * 8 + 7] / 50);
    }
    v += vertices; i += indices;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('aStone', new THREE.Float32BufferAttribute(stone, 2));
    // Which column each corner belongs to: its centre, its tone and its height. Only standing groups have heights to play with.
    const count = position.length / 3, root = new Map(), find = k => { while (root.get(k) !== k) k = root.get(k); return k; };
    const names = Array.from({ length: count }, (_, k) => position.slice(k * 3, k * 3 + 3).join() + '|' + stone[k * 2]), columns = new Map();
    names.forEach(k => root.set(k, k));
    for (let k = 0; k < count; k += 3) { root.set(find(names[k + 1]), find(names[k])); root.set(find(names[k + 2]), find(names[k])); }
    const whose = names.map((name, k) => {
      const id = find(name), c = columns.get(id) ?? columns.set(id, { x0: 9, x1: -9, z0: 9, z1: -9, top: -9, tone: stone[k * 2] }).get(id), [x, y, z] = position.slice(k * 3, k * 3 + 3);
      c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); c.top = Math.max(c.top, y);
      return c;
    });
    g.userData.columns = kind < 5 ? [...columns.values()].map(c => ({ at: [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, c.tone, c.top + 0.95], top: c.top, r: (c.x1 - c.x0 + c.z1 - c.z0) / 4 })) : [];
    g.setAttribute('aColumn', new THREE.Float32BufferAttribute(whose.flatMap(c => kind < 5 ? [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, c.tone, c.top + 0.95] : [0, 0, 0, 0]), 4));
    g.computeVertexNormals();
    return g;
  });
}

// A small tiling swatch for close range. R: grass blades, G: stone grain, B: broad soft patches.
function buildDetail(THREE) {
  const N = 256, data = new Uint8Array(N * N * 4);
  const rand = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const wrap = (i, n) => ((i % n) + n) % n;
  const noise = (u, v, n) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
    let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const at = (p, q) => rand(wrap(p, n) + n, wrap(q, n));
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * a, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * a;
    return top + (low - top) * b;
  };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, k = (j * N + i) * 4;
      data[k] = 85;
      data[k + 1] = 255 * (noise(u, v, 9) * 0.3 + noise(u, v, 27) * 0.35 + noise(u, v, 83) * 0.35);
      data[k + 2] = 255 * (noise(u, v, 3) * 0.5 + noise(u, v, 7) * 0.32 + noise(u, v, 17) * 0.18);
      data[k + 3] = 255;
    }
  for (let n = 0; n < 5200; n++) {
    const x = rand(n, 31) * N, y = rand(n, 32) * N, lean = (rand(n, 33) - 0.5) * 1.2, long = 5 + rand(n, 34) * 10, tone = 90 + rand(n, 35) * 165;
    for (let t = 0; t < long; t++) data[(wrap(Math.round(y + t), N) * N + wrap(Math.round(x + t * lean), N)) * 4] = tone * (0.4 + 0.6 * t / long);
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Three greyscale swatches of basalt and sand relief, made with hypbr, packed into one texture's channels.
// Weathered column tops, made with hypbr: two of them side by side, and under each where rain lies on it.
async function loadWrap(THREE, from = WRAP) { // a picture made for one model's own faces: the lectern's stone, the shelter's colours and shade
  const map = new THREE.Texture(new Image());
  try { map.image.src = from; await map.image.decode(); map.flipY = false; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 8; map.needsUpdate = true; } catch { /* dark stone, then */ }
  return map;
}
async function loadCaps(THREE) {
  const N = 512, image = new Image(), data = new Uint8Array(N * N * 2).fill(128), map = new THREE.DataTexture(data, N, N / 2, THREE.RGFormat);
  try {
    image.src = CAPS;
    await image.decode();
    const flat = document.createElement('canvas');
    flat.width = flat.height = N;
    const pen = flat.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const seen = pen.getImageData(0, 0, N, N).data;
    for (let k = 0; k < N * N / 2; k++) { data[k * 2] = seen[k * 4]; data[k * 2 + 1] = seen[(k + N * N / 2) * 4]; }
  } catch { /* plain stone, then */ }
  map.image.data = data.subarray(0, N * N);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}
async function loadSkins(THREE) { // the plants' skins, five deep: tone, and the bump's slope across and along
  const N = 256, KINDS = 5, image = new Image(), data = new Uint8Array(N * N * 4 * KINDS).fill(128), map = new THREE.DataArrayTexture(data, N, N, KINDS);
  try {
    image.src = SKINS;
    await image.decode();
    const flat = document.createElement('canvas');
    flat.width = N; flat.height = N * KINDS * 3;
    const pen = flat.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const seen = pen.getImageData(0, 0, N, flat.height).data;
    for (let kind = 0; kind < KINDS; kind++) for (let k = 0; k < N * N; k++) for (let c = 0; c < 3; c++) data[(kind * N * N + k) * 4 + c] = seen[((kind * 3 + c) * N * N + k) * 4];
  } catch { /* the painted strokes alone, then */ }
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 2; map.needsUpdate = true;
  return map;
}
async function loadGrain(THREE, from = GRAIN, rows = 3) { // grey sheets one above another, each into a channel of its own
  const N = 512, image = new Image(), data = new Uint8Array(N * N * 4).fill(128);
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  try {
    image.src = from;
    await image.decode();
    const flat = document.createElement('canvas');
    flat.width = N; flat.height = N * rows;
    const pen = flat.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    const seen = pen.getImageData(0, 0, N, N * rows).data;
    for (let k = 0; k < N * N; k++) for (let row = 0; row < rows; row++) data[k * 4 + row] = seen[(k + row * N * N) * 4];
  } catch { /* the paint alone still looks right */ }
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = rows > 3 ? 2 : 4;
  map.needsUpdate = true;
  return map;
}

