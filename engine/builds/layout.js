function layOut(recipe, ground, numbered = { n: 0 }) {
  if (!recipe || recipe.gone) return [];
  if (Array.isArray(recipe.parts)) return recipe.parts.flatMap(part => layOut({ ...recipe, parts: undefined, without: undefined, edit: undefined, ...part }, ground, numbered)).filter(s => !recipe.without?.includes(s.n)).map(s => ({ ...s, ...recipe.edit?.[s.n] }));
  const num = (v, or, lo = -1e4, hi = 1e4) => Number.isFinite(+v) && v !== null && v !== '' && !Array.isArray(v) ? Math.min(Math.max(+v, lo), hi) : or;
  const { shape = 'boulder', how = 'one', at = [0, 0] } = recipe, RAD = Math.PI / 180, [cx, cz] = [num(at[0], 0), num(at[1], 0)], size = num(recipe.size, 4, 0.3, 40);
  let state = [...String(recipe.seed ?? recipe.id ?? how)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const dice = () => { state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, about = () => dice() * 2 - 1;
  const wide = { menhir: 0.44, tower: 1.2, shed: 1.1, snapped: 1.1, twins: 1.2, worn: 1.1 }[shape] * size || (COLUMNS.includes(shape) ? size * 0.45 : size);
  const loose = num(recipe.loose, 0.15, 0, 1), vary = num(recipe.vary, 0.15, 0, 1), radius = num(recipe.radius, 14, 0, 400), gap = num(recipe.gap, how === 'scatter' ? wide * 1.4 : wide * 1.9, 0.2, 400), spots = []; // each: x, z, and the way "out" points
  const many = or => Math.round(num(recipe.count, or, 1, 400)), way = deg => [Math.sin(deg * RAD), -Math.cos(deg * RAD)];
  let datum = null;
  if (recipe.level) { const r = num(recipe.level, 5, 0, 90); datum = ground(cx, cz); for (let k = 0; k < 96; k++) datum = Math.max(datum, ground(cx + Math.sin(k * 0.3927) * r * (1 + (k >> 4)) / 6, cz + Math.cos(k * 0.3927) * r * (1 + (k >> 4)) / 6)); }
  if (how === 'ring') {
    const from = num(recipe.from, 0), sweep = num(recipe.sweep, 360), whole = Math.abs(sweep) >= 360, count = many(Math.max(Math.round(radius * Math.abs(sweep) * RAD / gap), 1));
    for (let k = 0; k < count; k++) { const [ox, oz] = way(from + sweep * k / Math.max(whole ? count : count - 1, 1)); spots.push({ x: cx + ox * radius, z: cz + oz * radius, ox, oz }); }
  } else if (how === 'line') {
    const [hx, hz] = way(num(recipe.heading, 90)), long = num(recipe.length, 30, 0, 800), [tx, tz] = Array.isArray(recipe.to) ? recipe.to.map(v => num(v, 0)) : [cx + hx * long, cz + hz * long], far = Math.hypot(tx - cx, tz - cz) || 1, count = many(Math.floor(far / gap) + 1);
    for (let k = 0; k < count; k++) { const t = count > 1 ? k / (count - 1) : 0; spots.push({ x: cx + (tx - cx) * t, z: cz + (tz - cz) * t, ox: (cz - tz) / far, oz: (tx - cx) / far }); }
  } else if (how === 'grid') {
    const rows = Math.round(num(recipe.rows, 4, 1, 40)), cols = Math.round(num(recipe.cols, 4, 1, 40)), [fx, fz] = way(num(recipe.heading, 0));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const f = (r - (rows - 1) / 2) * gap, a = (c - (cols - 1) / 2) * gap; spots.push({ x: cx + fx * f - fz * a, z: cz + fz * f + fx * a, ox: fx, oz: fz }); }
  } else if (how === 'platform') {
    const turn = -num(recipe.heading, 0) * RAD, row = size * 0.3135, step = size * 0.362, skirt = num(recipe.skirt, 11, 0, 40), top = (datum ?? ground(cx, cz)) + num(recipe.lift, 0), rows = Math.min(Math.ceil((radius + skirt) / row), 24);
    for (let q = -rows; q <= rows; q++) for (let p = -rows; p <= rows; p++) {
      const i = q * row, j = (p + (q & 1) / 2) * step, a = Math.atan2(j, i), far = Math.hypot(i, j) - radius - (2.0 * Math.sin(3 * a + 1) + 1.4 * Math.sin(7 * a + 2)) * loose, x = cx + i * Math.cos(turn) + j * Math.sin(turn), z = cz - i * Math.sin(turn) + j * Math.cos(turn), fall = top - ground(x, z);
      if (far > skirt) continue;
      const luck = dice(), more = dice();
      let down = 0;
      if (far > 0) { if (fall < 5 || luck < 0.10) continue; down = Math.round(fall * Math.min(0.30 + 0.50 * far / skirt + 0.22 * more, 0.95) * 2) / 2; } // the broken steps below its edge
      else if (far > -step && fall > 6) down = luck < 0.35 ? 0.8 + 2.4 * more : 0;
      else if (Math.hypot(i, j) > step * 2.1) down = num(recipe.uneven, 0) * more;
      spots.push({ x, z, ox: 0, oz: -1, up: -down, spin: Math.floor(more * 6) * Math.PI / 3, clean: Math.hypot(i, j) < step * 2.1 ? 1 : undefined });
    }
  } else if (how === 'comb') {
    const turn = -num(recipe.heading, 0) * RAD, rows = Math.min(Math.ceil(radius / gap / 0.866), 14);
    for (let r = -rows; r <= rows; r++) for (let c = -rows - 1; c <= rows + 1; c++) { const i = (c + (r & 1) / 2) * gap, j = r * gap * 0.866; if (Math.hypot(i, j) <= radius) spots.push({ x: cx + i * Math.cos(turn) + j * Math.sin(turn), z: cz - i * Math.sin(turn) + j * Math.cos(turn), ox: 0, oz: -1 }); }
  } else if (how === 'scatter') {
    for (let k = 0, want = many(12); k < want * 30 && spots.length < want; k++) { const a = dice() * 360, r = Math.sqrt(dice()) * radius, [ox, oz] = way(a), x = cx + ox * r, z = cz + oz * r; if (spots.every(s => Math.hypot(s.x - x, s.z - z) > gap)) spots.push({ x, z, ox, oz }); }
  } else if (how === 'spiral') {
    const turns = num(recipe.turns, 2, 0.1, 12), count = many(Math.max(Math.round(Math.PI * radius * turns / gap), 2));
    for (let k = 0; k < count; k++) { const t = Math.sqrt((k + 0.5) / count), [ox, oz] = way(num(recipe.from, 0) + 360 * turns * t); spots.push({ x: cx + ox * radius * t, z: cz + oz * radius * t, ox, oz }); }
  } else if (how === 'pile') {
    const layers = Math.round(num(recipe.layers, 5, 1, 12)), broad = num(recipe.radius, layers * size * 0.45, 0, 60);
    for (let l = 0; l < layers; l++) for (let r = broad * (1 - l / layers) - (l === layers - 1 ? broad : 0); ; r -= size * 0.8) {
      const count = r > size * 0.3 ? Math.round(2 * Math.PI * r / (size * 0.85)) : 1, spin = dice() * 360;
      for (let k = 0; k < count; k++) { const [ox, oz] = way(spin + 360 * k / count), out = count > 1 ? r : 0; spots.push({ x: cx + ox * out, z: cz + oz * out, ox, oz, up: l * size * 0.5 }); }
      if (count === 1) break;
    }
  } else { const [ox, oz] = way(0); spots.push({ x: cx, z: cz, ox, oz }); }
  const floor = how === 'pile' ? ground(cx, cz) : 0, free = how === 'one' ? 0 : loose, cap = Boolean(recipe.cap);
  let list = spots.map(({ x, z, ox, oz, up = 0, spin, clean }) => {
    const n = numbered.n++, set = how === 'platform', big = size * (1 + (how === 'one' || set ? 0 : vary) * about() * 0.6);
    if (!set) x += about() * free * gap * 0.2, z += about() * free * gap * 0.2;
    const look = recipe.face ?? (shape === 'boulder' || how === 'scatter' || how === 'pile' ? 'random' : how === 'one' ? 0 : 'in');
    const turn = Number.isFinite(+look) ? -look * RAD : look === 'random' ? dice() * Math.PI * 2 : Math.atan2(ox, oz) + (look === 'along' ? Math.PI / 2 : 0) + about() * free * 0.35;
    const lean = num(recipe.lean, 0, -80, 80) * RAD, own = recipe.edit?.[n] ?? {};
    const s = { n, shape, x: num(own.x, x), z: num(own.z, z), size: num(own.size, big, 0.3, 40), turn: own.turn === undefined ? turn : -num(own.turn, 0) * RAD, lean: own.lean === undefined ? (how === 'one' ? lean : lean * about()) : num(own.lean, 0) * RAD, tip: how === 'one' ? 0 : lean * about() * 0.6, tone: dice(), clean: clean ?? num(recipe.clean, 0, 0, 1) };
    if (set && own.turn === undefined) s.turn = spin - num(recipe.heading, 0) * RAD;
    for (const side of ['tall', 'deep']) { const v = num(own[side] ?? recipe[side], 0, 0.1, 60); if (v) s[side] = v; }
    const reach = Math.min(wide * 0.4, 3), feet = [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]].slice(0, shape === 'stick' || shape === 'book' ? 1 : 5).map(([i, j]) => ground(s.x + i, s.z + j));
    if (recipe.color) s.color = recipe.color; // orb: [red, green, blue], each 0 to 1
    s.y = (datum !== null ? datum : how === 'pile' ? floor : Math.min(...feet)) + up + num(recipe.lift, 0) + (recipe.uneven && !set ? num(recipe.uneven, 0) * about() : 0);
    return s;
  }).filter(s => !recipe.without?.includes(s.n));
  if (cap && list.length > 1) {
    const top = Math.max(...list.map(s => s.y + s.size)), closed = how === 'ring' && Math.abs(num(recipe.sweep, 360)) >= 360;
    for (const s of list) { s.tall = top - s.y; s.lean = s.tip = 0; }
    const across = list.map((s, k) => [s, list[k + 1] ?? (closed && list.length > 2 ? list[0] : null)]).filter(([, b]) => b);
    list = list.concat(across.map(([a, b]) => { const far = Math.hypot(b.x - a.x, b.z - a.z); return { n: numbered.n++, shape: 'slab', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: top - 0.05, size: far + 0.02 * size, thick: size * 0.16, deep: size * 0.30, turn: Math.atan2(a.z - b.z, b.x - a.x), lean: 0, tip: 0, tone: dice(), air: true }; })).filter(s => !recipe.without?.includes(s.n));
  }
  return list;
}
