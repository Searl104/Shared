  /* Builds. Each shape is one instanced mesh in the columns' own stone, so hundreds of stones cost a handful of draws. */
  const builds = (() => {
    const v = new THREE.Vector3(), HOLD = 600, made = {}, bare = Array.from({ length: 12 }, () => new THREE.Vector4()), dry = Array.from({ length: 32 }, () => new THREE.Vector4());
    const hew = (geometry, shift, rough) => { // knock a plain solid into flat, uneven facets
      const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k);
        const key = [v.x, v.y, v.z].map(c => Math.round(c * 50)), knock = m => { const q = Math.sin(key[0] * 1.27 + key[1] * 3.11 + key[2] * 7.43 + m) * 437.58; return (q - Math.floor(q)) * 2 - 1; }; // the same for every facet that meets here
        shift(v, knock); v.x += knock(1) * rough; v.y += knock(2) * rough * 0.6; v.z += knock(3) * rough;
        p.setXYZ(k, v.x, v.y, v.z);
      }
      g.deleteAttribute('uv'); g.computeVertexNormals();
      g.setAttribute('aStone', new THREE.BufferAttribute(new Float32Array(p.count * 2).fill(0.45), 2));
      g.setAttribute('aColumn', new THREE.BufferAttribute(new Float32Array(p.count * 4), 4));
      g.userData.columns = []; return g;
    };
    /* A basket, one unit across at its widest: reeds woven round upright stakes, with a band of fern. The shader draws the weave from aWrap (stakes round, rows up);
       aStone.y says what a face is: 0 outside, 1 inside, 2 a bound rim or handle, 3 a bare reed. */
    const weave = ([foot, swell, tall, rows, stakes, handle], kind) => {
      const at = [], shade = [], wrap = [], facing = [], AROUND = 30, UPWARD = 9, luck = k => { const n = Math.sin(k * 57.3 + kind * 19.1) * 43758.5453; return n - Math.floor(n); };
      const wide = t => kind === 0 ? foot + swell * Math.sin(t * 2.45 + 0.1) : kind === 1 ? foot + swell * Math.sin(t * 2.2 + 0.15) * 0.8 : foot + swell * t ** 0.75;
      const spot = (a, t, r) => { const w = wide(t) * r, sag = 0.045 * t * t; return [Math.cos(a) * w * 1.03 + sag * 1.4, t * tall * (1 + 0.035 * Math.sin(a * 2 + kind)), Math.sin(a) * w * 0.95 - sag]; }; // slumped a little with age
      const put = (corners, uv, what) => { const m = new THREE.Vector3(), i = new THREE.Vector3(...corners[0]), j = new THREE.Vector3(...corners[1]).sub(i), k = new THREE.Vector3(...corners[2]).sub(i); m.crossVectors(j, k).normalize(); corners.forEach((c, n) => { at.push(...c); shade.push(0.45, what); wrap.push(...uv[n]); facing.push(m.x, m.y, m.z); }); };
      const quad = (a, b, c, d, ua, ub, uc, ud, what) => { put([a, b, c], [ua, ub, uc], what); put([a, c, d], [ua, uc, ud], what); };
      for (const [r, what] of [[1, 0], [0.93, 1]]) for (let y = 0; y < UPWARD; y++) for (let k = 0; k < AROUND; k++) {
        const a = k / AROUND * Math.PI * 2, b = (k + 1) / AROUND * Math.PI * 2, t = y / UPWARD, u = (y + 1) / UPWARD, S = stakes / AROUND, from = shade.length / 2;
        quad(spot(a, t, r), spot(a, u, r), spot(b, u, r), spot(b, t, r), [k * S, t * rows], [k * S, u * rows], [(k + 1) * S, u * rows], [(k + 1) * S, t * rows], what);
        for (let q = from; q < shade.length / 2; q++) { const x = at[q * 3], z = at[q * 3 + 2], l = Math.hypot(x, z) || 1, slope = (wide(Math.min(t + 0.08, 1)) - wide(Math.max(t - 0.08, 0))) / (0.16 * tall), h = Math.hypot(1, slope), g = what ? -1 : 1; facing[q * 3] = g * x / l / h; facing[q * 3 + 1] = -g * slope / h; facing[q * 3 + 2] = g * z / l / h; }
      }
      for (const [y, what] of [[0.0, 0], [0.05, 1]]) for (let k = 0; k < AROUND; k++) { const a = k / AROUND * Math.PI * 2, b = (k + 1) / AROUND * Math.PI * 2, p = q => { const [x, , z] = spot(q, 0, 0.99); return [x, y, z]; }; put([[0, y, 0], p(a), p(b)], [[0, 0], [k * 0.7, 5], [k * 0.7 + 0.7, 5]], what); }
      const rope = (line, thick, what, closed) => { // a round strand through these points
        const SIDES = 6, n = line.length, rings = line.map((c, k) => { const p = line[closed ? (k + n - 1) % n : Math.max(k - 1, 0)], q = line[closed ? (k + 1) % n : Math.min(k + 1, n - 1)], along = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), one = new THREE.Vector3(0.13, 0.21, 0.97).cross(along).normalize(), two = one.clone().cross(along), w = thick * (what === 3 ? 1 - 0.55 * k / n : 1);
          return Array.from({ length: SIDES + 1 }, (_, i) => { const a = i / SIDES * Math.PI * 2, d = one.clone().multiplyScalar(Math.cos(a)).addScaledVector(two, Math.sin(a)); return { p: [c[0] + d.x * w, c[1] + d.y * w, c[2] + d.z * w], d }; }); });
        for (let k = 0; k < (closed ? n : n - 1); k++) for (let i = 0; i < SIDES; i++) { const A = rings[k][i], B = rings[(k + 1) % n][i], C = rings[(k + 1) % n][i + 1], D = rings[k][i + 1], from = facing.length; quad(A.p, B.p, C.p, D.p, [i / SIDES, k], [i / SIDES, k + 1], [(i + 1) / SIDES, k + 1], [(i + 1) / SIDES, k], what); [A, B, C, A, C, D].forEach((q, m) => { facing[from + m * 3] = q.d.x; facing[from + m * 3 + 1] = q.d.y; facing[from + m * 3 + 2] = q.d.z; }); }
      };
      rope(Array.from({ length: AROUND }, (_, k) => spot(k / AROUND * Math.PI * 2, 1, 0.965)), 0.042, 2, true);
      rope(Array.from({ length: AROUND }, (_, k) => spot(k / AROUND * Math.PI * 2, 0.02, 1.0)), 0.034, 2, true);
      if (handle) { const [x0, y0, z0] = spot(0, 0.95, 1), [x1, , z1] = spot(Math.PI, 0.95, 1); rope(Array.from({ length: 13 }, (_, k) => { const a = k / 12 * Math.PI; return [(x0 + x1) / 2 + (x0 - x1) / 2 * Math.cos(a) * (1 + 0.05 * Math.sin(a)), y0 + Math.sin(a) * 0.52, (z0 + z1) / 2 + (z0 - z1) / 2 * Math.cos(a) + 0.05 * Math.sin(a)]; }), 0.036, 2, false); }
      else if (kind === 0) for (const a of [0.2, Math.PI + 0.2]) rope(Array.from({ length: 7 }, (_, k) => { const q = k / 6, c = spot(a - 0.32 + 0.64 * q, 0.86 - 0.16 * Math.sin(q * Math.PI), 1.03 + 0.24 * Math.sin(q * Math.PI)); return c; }), 0.026, 2, false); // a loop at each side
      for (let k = 0; k < 7; k++) { const a = luck(k) * 6.28, long = 0.08 + 0.24 * luck(k + 20), c = spot(a, 0.97, 0.98), out = 0.5 * (luck(k + 40) - 0.25); rope([0, 0.5, 1].map(q => [c[0] + Math.cos(a) * out * long * q * (0.6 + q), c[1] + long * q * (1 - 0.35 * q * Math.abs(out)), c[2] + Math.sin(a) * out * long * q * (0.6 + q)]), 0.013, 3, false); } // stakes that have sprung loose
      const g = new THREE.BufferGeometry(), count = at.length / 3;
      for (const [name, list, n] of [['position', at, 3], ['normal', facing, 3], ['aStone', shade, 2], ['aWrap', wrap, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
      g.setAttribute('aColumn', new THREE.BufferAttribute(new Float32Array(count * 4), 4)); g.userData.columns = []; g.userData.girth = wide(kind === 0 ? 0.6 : 1); return g;
    };
    const ball = seed => hew(new THREE.IcosahedronGeometry(1, 1), (q, knock) => { q.multiplyScalar(0.41 * (0.99 + 0.13 * knock(seed))); q.x *= 1.22; q.y = Math.max(q.y * 0.86, -0.21) + 0.15; q.z *= 0.96; }, 0);
    const geometry = { boulder: ball(0), boulder2: ball(5), boulder3: ball(9),
      menhir: hew(new THREE.BoxGeometry(1, 1, 1, 2, 4, 2), q => { const t = q.y + 0.5; q.x *= 0.46 * (1 - 0.30 * t * t); q.z *= 0.27 * (1 - 0.22 * t); q.y = t * 1.08 - 0.08 + q.x * 0.22 * t; }, 0.018),
      pillar: hew(new THREE.BoxGeometry(1, 1, 1, 2, 4, 2), q => { q.y += 0.5; q.x *= 0.40; q.z *= 0.26; if (q.y < 0.01) q.y = -0.08; }, 0.012), // a menhir with a level top, to carry a slab
      ...Object.fromEntries(unpackRocks(THREE, DAIS, DAIS_DATA, 9).map((g, n) => [['cap', 'cap2', 'cap3', 'plinth', 'shelter'][n], g])), // sculpted in Sculta
      ...Object.fromEntries(unpackRocks(THREE, MONO, MONO_DATA, 20).map((g, n) => ['mono' + n, g.scale(1, 1 / 3.6, 1)])), // a column more than twice as tall as it is wide
      column: hew(new THREE.CylinderGeometry(0.577, 0.577, 1, 6, 2), q => { q.y += 0.5; }, 0.01),
      block: hew(new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), q => { q.y = (q.y + 0.5) * 1.06 - 0.06; }, 0.02),
      slab: hew(new THREE.BoxGeometry(1, 1, 1, 6, 1, 2), q => { q.y += 0.5; }, 0.012) };
    Object.assign(geometry, Object.fromEntries(unpackRocks(THREE, SEATS, SEAT_DATA, 30).map((g, n) => ['seat' + n, g])));
    { const g = geometry.pebble = hew(new THREE.IcosahedronGeometry(0.5, 1), q => { q.x *= 1.15; q.y *= 0.55; q.z *= 0.85; }, 0.02), p = g.attributes.position, q = g.attributes.normal; // rounded by the sea
      for (let k = 0; k < p.count; k++) { v.set(p.getX(k) / 1.32, p.getY(k) / 0.30, p.getZ(k) / 0.72).normalize(); q.setXYZ(k, v.x, v.y, v.z); } }
    [[0.36, 0.15, 1.15, 14, 22, 0], [0.33, 0.21, 0.72, 9, 26, 1], [0.27, 0.25, 0.60, 8, 24, 0]].forEach((form, n) => { geometry['basket' + n] = weave(form, n); });
    { const g = geometry.stick = new THREE.BoxGeometry(0.05, 1.1, 0.05).translate(0, 0.45, 0).toNonIndexed(), n = g.attributes.position.count; // its top is exactly its size above the ground; a tenth more goes under
      g.deleteAttribute('uv'); g.setAttribute('aStone', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aColumn', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aWrap', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.userData.columns = []; }
    /* The book. Closed, front cover up, read from +z. It lies on the right of its own middle line, spine at the middle, so that the front cover, swung over
       to the left, leaves it open and centred. Made here at the lectern's scale, 3.9 wide when open, then brought to a width of 1.
       Parts (aStone.y): 0 leather boards, 1 spine, 2 paper, 3 brass, 4 straps, 5 ribbon, 6 head bands, 7 the title page, 8 the marbled lining; ten more on whatever moves.
       It comes in three pieces, so that it can open: the book, its front cover, and the loose ends of the straps. */
    Object.assign(geometry, (() => {
      let at = [], facing = [], wrap = [], shade = [], moves = 0; const T = 0.58, H = 1.24, X0 = 0.29, X1 = 1.86, WIDE = 3.9, mid = (X0 + X1) / 2, sm = t => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
      const put = (p, n, w, part, tone) => { at.push(p[0] / WIDE, p[1] / WIDE, p[2] / WIDE); facing.push(...n); wrap.push(...w); shade.push(tone, part + moves); };
      function sheet(f, U, V, part, tone, uv) { // a surface f(u, v), smooth all over
        const us = Array.isArray(U) ? U : Array.from({ length: U + 1 }, (_, k) => k / U), vs = Array.isArray(V) ? V : Array.from({ length: V + 1 }, (_, k) => k / V), D = 1e-3, a = new THREE.Vector3(), b = new THREE.Vector3();
        const dots = us.map(u => vs.map(v => { const p = f(u, v), p1 = f(Math.min(u + D, 1), v), p0 = f(Math.max(u - D, 0), v), q1 = f(u, Math.min(v + D, 1)), q0 = f(u, Math.max(v - D, 0));
          a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); b.set(q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]); a.cross(b).normalize(); return { p, n: a.toArray(), w: uv(u, v, p) }; }));
        for (let i = 0; i < us.length - 1; i++) for (let k = 0; k < vs.length - 1; k++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const d = dots[i + x][k + y]; put(d.p, d.n, d.w, part, tone); }
      }
      function solid(lo, hi, r, part, tone, uv, bend = p => p, cuts = 6) { // a box with rounded edges
        const rows = c => { const l = lo[c], h = hi[c], list = [l, l + r * 0.3, l + r]; for (let k = 1; k < cuts; k++) list.push(l + r + (h - l - 2 * r) * k / cuts); return [...list, h - r, h - r * 0.3, h]; }, ease = q => { const c = q.map((v, k) => Math.min(Math.max(v, lo[k] + r), hi[k] - r)), d = q.map((v, k) => v - c[k]), l = Math.hypot(...d) || 1; return { p: bend(c.map((v, k) => v + d[k] / l * r)), n: d.map(v => v / l) }; };
        for (let axis = 0; axis < 3; axis++) for (const side of [lo, hi]) { const i = (axis + 1) % 3, k = (axis + 2) % 3, us = rows(i), vs = rows(k);
          const dots = us.map(u => vs.map(v => { const q = []; q[axis] = side[axis]; q[i] = u; q[k] = v; const d = ease(q); if (us.indexOf(u) > 1 && us.indexOf(u) < us.length - 2 && vs.indexOf(v) > 1 && vs.indexOf(v) < vs.length - 2) { d.n = [0, 0, 0]; d.n[axis] = side === lo ? -1 : 1; } return { ...d, w: uv(d.p) }; }));
          for (let a = 0; a < us.length - 1; a++) for (let b = 0; b < vs.length - 1; b++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const d = dots[a + x][b + y]; put(d.p, d.n, d.w, part, tone); } }
      }
      // The boards: padded, and the front one lifted a hair at its free corners by a hundred damp years.
      const cover = p => [p[0] - mid, p[2]], lift = p => { const u = (p[0] - X0) / (X1 - X0), v = Math.abs(p[2]) / H; return [p[0], p[1] + 0.030 * sm((u - 0.55) / 0.45) * sm((v - 0.5) / 0.5) + 0.010 * Math.sin(u * 3.14) * Math.cos(v * 1.57), p[2]]; };
      const done = () => { const g = new THREE.BufferGeometry(), count = at.length / 3;
        for (const [name, list, n] of [['position', at, 3], ['normal', facing, 3], ['aStone', shade, 2], ['aWrap', wrap, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
        g.setAttribute('aColumn', new THREE.BufferAttribute(new Float32Array(count * 4), 4)); g.userData.columns = []; at = []; facing = []; wrap = []; shade = []; return g; };
      solid([X0, 0, -H], [X1, 0.065, H], 0.026, 0, 0.35, cover);
      // The spine: rounded, five raised cords under the leather, dipping into a groove where the boards hinge.
      const cords = [-0.86, -0.43, 0, 0.43, 0.86], round = (u, v) => { const z = (v * 2 - 1) * (H - 0.012), a = (u - 0.5) * Math.PI, cord = Math.max(...cords.map(c => 1 - Math.min(Math.abs(z - c) / 0.050, 1))), out = 0.125 + 0.032 * sm(cord * 1.6) - 0.02 * sm((Math.abs(z) - H + 0.09) / 0.08); return [0.20 - Math.cos(a) * out, T / 2 + Math.sin(a) * (T / 2 - 0.012), z]; };
      const long = [...new Set([0, 0.01, 0.03, ...cords.flatMap(c => [-0.055, -0.035, -0.018, 0, 0.018, 0.035, 0.055].map(d => (c + d) / (2 * H) + 0.5)), 0.22, 0.41, 0.59, 0.78, 0.97, 0.99, 1])].sort((a, b) => a - b);
      sheet(round, 14, long, 1, 0.35, (u, v, p) => [u * 0.86, p[2]]);
      for (const y of [0.012, T - 0.012]) sheet((u, v) => { const x = 0.19 + u * 0.125; return [x, y + (y < 0.1 ? 1 : -1) * 0.030 * Math.sin(u * Math.PI), (v * 2 - 1) * (H - 0.012)]; }, 6, 2, 1, 0.35, (u, v, p) => [2, p[2]]); // the grooves
      for (const z of [-1, 1]) sheet((u, v) => { const [x, y] = round(u, 0.5 + z * 0.499); return [x + (0.30 - x) * v, y, z * (H - 0.012 - 0.05 * sm(v * 3))]; }, 14, 5, 1, 0.35, (u, v, p) => [2, p[2]]);
      // The pages: a hollow fore-edge, leaves of slightly uneven length.
      const deep = H - 0.055, low = 0.062, high = T - 0.062, edge = (u, v) => { const z = (u * 2 - 1) * deep; return [X1 - 0.055 - 0.055 * Math.sin(v * Math.PI) + 0.006 * Math.sin(v * 41 + z * 1.3) * Math.sin(v * Math.PI), low + (high - low) * v, z]; };
      sheet(edge, 10, 14, 2, 0.6, (u, v, p) => [p[2], v]);
      for (const z of [-1, 1]) sheet((u, v) => { const x1 = edge(z > 0 ? 1 : 0, v)[0], x0 = 0.24 - 0.06 * Math.sin(v * Math.PI); return [x0 + (x1 - x0) * u, low + (high - low) * v, z * (deep - 0.004 * Math.sin(v * 37 + u * 2))]; }, 10, 14, 2, 0.6, (u, v, p) => [p[0] + 5, v]);
      for (const z of [-1, 1]) sheet((u, v) => { const a = v * Math.PI * 1.2 - 0.3, y = low + 0.01 + (high - low - 0.02) * u; return [0.185 - 0.055 * Math.sin(u * Math.PI) + 0.028 * Math.cos(a), y, z * (deep + 0.012 + 0.028 * Math.sin(a))]; }, 24, 5, 6, 0.5, (u, v) => [u * 13, v]);
      sheet((u, v) => { const x = 0.235 + (X1 - 0.058 - 0.235) * u, z = (v * 2 - 1) * (deep - 0.004), free = sm((u - 0.6) / 0.4) * sm((v - 0.55) / 0.45); return [x, high - 0.003 - 0.030 * Math.exp(-u * 16) + 0.012 * Math.sin(Math.min(u * 5, 1) * Math.PI) - 0.004 * free, z]; }, [0, 0.02, 0.05, 0.09, 0.14, 0.2, 0.3, 0.5, 0.75, 1], 6, 7, 0.6, (u, v) => [u, 1 - v]);
      // A ribbon, left at someone's page, trailing out at the foot onto the stone.
      { const way = [[0.98, 0.30, deep - 0.05], [0.99, 0.30, H - 0.02], [1.00, 0.27, H + 0.035], [1.01, 0.14, H + 0.050], [1.02, 0.035, H + 0.055], [1.06, 0.012, H + 0.085], [1.20, 0.010, H + 0.105], [1.36, 0.010, H + 0.090]], walk = t => { const f = Math.min(t * (way.length - 1), way.length - 1.0001), k = Math.floor(f); return way[k].map((q, n) => q + (way[k + 1][n] - q) * (sm(f - k) * 0.4 + (f - k) * 0.6)); };
        sheet((u, v) => { const p = walk(u), w = (v - 0.5) * 0.085, turn = sm((u - 0.62) / 0.2); return [p[0] + w * (1 - turn), p[1] + 0.006 * Math.sin(u * 9 + v * 2) * turn, p[2] + w * 0.55 * turn]; }, 28, 2, 5, 0.5, (u, v) => [v * 2 - 1, u]); }
      const book = done(); moves = 10;
      solid([X0, T - 0.065, -H], [X1, T, H], 0.026, 0, 0.35, cover, lift, 10);
      sheet((u, v) => { const p = lift([X0 + 0.035 + (X1 - 0.055 - X0 - 0.035) * u, T - 0.0665, (v * 2 - 1) * (H - 0.055)]); return p; }, 10, 10, 8, 0.6, (u, v, p) => [p[0], p[2]]);
      const loose = []; // what belongs to the ends of the straps waits until the cover is made
      // Two straps from the front board round the fore-edge to the back one, each closed by a brass clasp.
      const bow = (a, b, r) => a.map((v, k) => v + (b[k] - v) * r);
      for (const z0 of [-0.66, 0.66]) {
        const xo = X1 + 0.022, over = [[1.22, T + 0.016], [1.50, T + 0.018], [1.78, T + 0.022], [X1 - 0.004, T + 0.018], [xo - 0.006, T - 0.004], [xo - 0.001, T - 0.03]], end = [[xo - 0.002, T - 0.02], [xo, T * 0.72], [xo, T * 0.4], [xo, 0.07], [xo - 0.004, 0.03]];
        const strap = line => { const walk = t => { const f = Math.min(t * (line.length - 1), line.length - 1.0001), k = Math.floor(f); return bow(line[k], line[k + 1], f - k); }, half = 0.084, top = line === over;
          sheet((u, v) => { const [x, y] = walk(u), w = v * 2 - 1; return [x, y - (top ? 0.010 * w ** 6 : 0), z0 + w * half]; }, 16, 8, 4, 0.2, (u, v) => [v * 2 - 1, u * 4]);
          if (!top) sheet((u, v) => { const [x, y] = walk(u); return [x - 0.018, y, z0 + (v * 2 - 1) * half]; }, 8, 1, 4, 0.2, () => [0.98, 0]); // its underside, seen once it falls open
          for (const w of [-1, 1]) sheet((u, v) => { const [x, y] = walk(u); return [x - (top ? 0 : v * 0.02), y - (top ? 0.010 + v * 0.02 : 0), z0 + w * half]; }, 16, 1, 4, 0.2, () => [0.98, 0]); };
        strap(over);
        solid([1.13, T - 0.004, z0 - 0.125], [1.30, T + 0.036, z0 + 0.125], 0.014, 3, 0.5, p => [p[0] - 1.215, p[2] - z0], p => p, 2); // where it is fixed
        const stud = (c, n, r) => sheet((u, v) => { const a = u * Math.PI * 2, b = v * Math.PI / 2, o = Math.sin(b) * r, h = Math.cos(b) * r * 0.7; return n ? [c[0] + Math.cos(a) * o, c[1] + h, c[2] + Math.sin(a) * o] : [c[0] + h, c[1] + Math.cos(a) * o, c[2] + Math.sin(a) * o]; }, 10, 4, 3, 0.9, () => [0, 0]);
        for (const w of [-0.07, 0.07]) stud([1.215, T + 0.034, z0 + w], true, 0.026);
        loose.push(() => { strap(end); solid([xo - 0.024, T * 0.16, z0 - 0.115], [xo + 0.030, T * 0.52, z0 + 0.115], 0.014, 3, 0.5, p => [p[1] - T * 0.34, p[2] - z0], p => p, 2); stud([xo + 0.028, T * 0.34, z0], false, 0.040); }); // the clasp
      }
      // Brass on the corners, and a six-sided boss in the middle, like the stones it stands among.
      const plate = (ring, y, thick, inset, bend = p => p) => { const n = ring.length, c = ring.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), inner = ring.map(p => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return [c[0] + (p[0] - c[0]) * (1 - inset / d), c[1] + (p[1] - c[1]) * (1 - inset / d)]; });
        const flat = (list, norms) => list.forEach((p, k) => put(bend(p), norms, [p[0] - c[0], p[2] - c[1]], 3, 0.5)), v3 = new THREE.Vector3();
        ring.forEach((p, k) => { const q = ring[(k + 1) % n], a = inner[k], b = inner[(k + 1) % n]; v3.set((p[0] + q[0]) / 2 - c[0], 0, (p[1] + q[1]) / 2 - c[1]).normalize(); const side = [v3.x * 0.75, 0.66, v3.z * 0.75], P = [p[0], y - 0.01, p[1]], Q = [q[0], y - 0.01, q[1]], A = [a[0], y + thick, a[1]], B = [b[0], y + thick, b[1]];
          flat([P, Q, B, P, B, A], side); flat([A, B, [c[0], y + thick, c[1]]], [0, 1, 0]); }); };
      const hex = r => Array.from({ length: 6 }, (_, k) => [mid - 0.05 + Math.cos(k * Math.PI / 3) * r, Math.sin(k * Math.PI / 3) * r]);
      for (const [cx, sx] of [[X0 + 0.012, 1], [X1 - 0.002, -1]]) for (const sz of [-1, 1]) { const z = sz * (H - 0.002), corner = [[cx, z], [cx + sx * 0.30, z], [cx + sx * 0.25, z - sz * 0.07], [cx + sx * 0.12, z - sz * 0.12], [cx + sx * 0.07, z - sz * 0.25], [cx, z - sz * 0.30]]; plate(corner, T + 0.004, 0.016, 0.02, lift); }
      plate(hex(0.225), T + 0.008, 0.018, 0.03); plate(hex(0.130), T + 0.024, 0.022, 0.03);
      const cover_ = done(); loose.forEach(make => make());
      return { book, bookcover: cover_, bookstraps: done() };
    })());
    /* The cover over the lectern: six columns, a ring of beams, one low roof. The basalt keeps its own angles; the mason only answered them.
       Built in world units (the platform at 0), then brought to 1: 20 across, 14 to the eaves. Every face is flat, every edge knocked off by hand.
       Parts (aStone.y, whole number): 0 stone as it split, 1 cut and honed, 2 the roof's weather side, 3 footings; the rest of the number is how much sky the spot sees. */
    geometry.shelter = (() => {
      const place = [], facing = [], stone = [], SIXTH = Math.PI / 3, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = Math.min(Math.max(t, 0), 1); return t * t * (3 - 2 * t); };
      const hash = (x, y) => { const q = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return q - Math.floor(q); }, noise = (x, y) => { const i = Math.floor(x), t = sm(x - i); return lerp(hash(i, y), hash(i + 1, y), t) * 2 - 1; };
      // A flat face, given its corners in order; the shader turns it to whichever side we see.
      const face = (points, part, tone, sky) => { for (let k = 1; k < points.length - 1; k++) { const [a, b, c] = [points[0], points[k], points[k + 1]], u = b.map((x, n) => x - a[n]), v = c.map((x, n) => x - a[n]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-6) continue;
        const e = [n[0] / l * 20, n[1] / l * 14, n[2] / l * 20], m = Math.hypot(...e); for (const p of [a, b, c]) { place.push(p[0] / 20, p[1] / 14, p[2] / 20); facing.push(e[0] / m, e[1] / m, e[2] / m); stone.push(tone, part + 0.04 + 0.9 * Math.min(Math.max(typeof sky === 'function' ? sky(p) : sky, 0), 1)); } } };
      const strip = (a, b, part, tone, sky) => { for (let k = 0; k < a.length - 1; k++) face([a[k], a[k + 1], b[k + 1], b[k]], part, tone, sky); };
      /* A face with a long six-sided panel sunk in it, its ends cut to the basalt's own angle. `on(x, y, in)` puts a spot of the face in the world; `edge(side, y)` is half its width there. */
      function panel(on, y0, y1, edge, { rim = 0.24, end = 0.45, deep = 0.10, bevel = 0.09, rows = 10, part = 0, tone, sky }) {
        const w = Math.min(edge(-1, y0), edge(1, y0), edge(-1, y1), edge(1, y1)) - rim, tall = w * 0.577, lo = y0 + end, hi = y1 - end, a = lo + tall, b = hi - tall, w2 = w - bevel, lo2 = lo + bevel * 1.155, hi2 = hi - bevel * 1.155, a2 = lo2 + w2 * 0.577, b2 = hi2 - w2 * 0.577, ys = Array.from({ length: rows + 1 }, (_, k) => k / rows);
        for (const s of [-1, 1]) {
          strip(ys.map(t => { const y = lerp(y0, y1, t); return on(s * edge(s, y), y, 0); }), ys.map(t => on(s * w, lerp(a, b, t), 0)), part, tone, sky);
          face([on(s * edge(s, y0), y0, 0), on(s * w, a, 0), on(0, lo, 0), on(0, y0, 0)], part, tone, sky); face([on(s * edge(s, y1), y1, 0), on(s * w, b, 0), on(0, hi, 0), on(0, y1, 0)], part, tone, sky);
          strip(ys.map(t => on(s * w, lerp(a, b, t), 0)), ys.map(t => on(s * w2, lerp(a2, b2, t), deep)), 1, tone, p => sky(p) * 0.8);
          face([on(s * w, a, 0), on(0, lo, 0), on(0, lo2, deep), on(s * w2, a2, deep)], 1, tone, sky); face([on(s * w, b, 0), on(0, hi, 0), on(0, hi2, deep), on(s * w2, b2, deep)], 1, tone, sky);
        }
        face([on(0, lo2, deep), on(w2, a2, deep), on(w2, b2, deep), on(0, hi2, deep), on(-w2, b2, deep), on(-w2, a2, deep)], 1, tone, p => sky(p) * 0.92);
      }
      const RING = 12.68, FEET = 0.62, HEAD = 11.05;
      for (let k = 0; k < 6; k++) {
        const a = SIXTH * (k + 0.5), px = Math.cos(a) * RING, pz = Math.sin(a) * RING, tone = 0.25 + 0.5 * hash(k, 3), open = p => lerp(0.98, 0.70, sm((p[1] - 7) / 5));
        const spoke = (n, r, y) => { const t = a + SIXTH * n; return [px + Math.cos(t) * r, y, pz + Math.sin(t) * r]; }; // the stone's corners point along the ring's own lines
        // Each footing and head is one six-sided stone, its edges bevelled once.
        const turned = (list, part, sky) => { for (let q = 0; q < list.length - 1; q++) for (let n = 0; n < 6; n++) { const [[r0, y0], [r1, y1]] = [list[q], list[q + 1]], v = (m, r) => 1 + 0.016 * noise(m % 6 * 3.1 + k, q > 0 && q < list.length - 1 ? 2 : 4); face([spoke(n, r0 * v(n), y0), spoke(n + 1, r0 * v(n + 1), y0), spoke(n + 1, r1 * v(n + 1), y1), spoke(n, r1 * v(n), y1)], part, tone, sky); } };
        turned([[2.30, -0.7], [2.30, 0.40], [2.10, 0.60], [1.40, 0.62]], 3, 0.8);
        turned([[1.50, 0.62], [1.50, 0.98], [1.36, 1.12], [1.2, 1.12]], 3, 0.8);
        // The shaft: one column, drawn in a little toward the top. Its corners were worn by whoever leaned there.
        const radius = y => lerp(1.36, 1.20, (y - FEET) / (HEAD - FEET)), wear = (n, y) => { const m = ((n % 6) + 6) % 6, near = noise(y * 1.3 + m * 5.7 + k * 11, m), chip = Math.max(noise(y * 2.9 + m * 9.1 + k * 3, m + 20) - 0.45, 0); return 0.050 + 0.018 * near + 0.16 * chip; }, rows = 13;
        for (let n = 0; n < 6; n++) {
          const t = a + SIXTH * (n + 0.5), c = Math.cos(t), s = Math.sin(t), on = (x, y, deep) => { const out = radius(y) * 0.866 - deep; return [px + c * out - s * x, y, pz + s * out + c * x]; }, edge = (side, y) => radius(y) / 2 - wear(side > 0 ? n + 1 : n, y);
          panel(on, 1.12, HEAD, edge, { rim: 0.13, end: 0.62, deep: 0.085, bevel: 0.075, rows, tone, sky: open });
          const t2 = t + SIXTH, c2 = Math.cos(t2), s2 = Math.sin(t2), next = (x, y) => { const out = radius(y) * 0.866; return [px + c2 * out - s2 * x, y, pz + s2 * out + c2 * x]; }, ys = Array.from({ length: rows + 1 }, (_, q) => lerp(1.12, HEAD, q / rows));
          strip(ys.map(y => on(edge(1, y), y, 0)), ys.map(y => next(-(radius(y) / 2 - wear(n + 1, y)), y)), 0, Math.min(tone + 0.25, 1), open);
        }
        turned([[1.10, 11.0], [1.30, 11.02], [1.34, 11.10], [1.34, 11.22], [1.95, 11.78], [2.02, 11.86], [2.02, 12.22], [1.2, 12.24]], 0, p => lerp(0.75, 0.6, sm((p[1] - 11.2) / 0.8)));
      }
      // The beams: six lengths, mitred over the columns, three long panels on each face within and without.
      const side = (k, r, along, y) => { const t = SIXTH * k, out = r * 0.866; return [Math.cos(t) * out + Math.sin(t) * along, y, Math.sin(t) * out - Math.cos(t) * along]; };
      for (let k = 0; k < 6; k++) {
        const tone = 0.3 + 0.4 * hash(k, 8), B0 = 12.22, B1 = 13.46, OUT = 13.42, IN = 11.94, C = 0.09;
        for (const [r, way, sky] of [[OUT, 1, () => 0.80], [IN, -1, () => 0.72]]) {
          const half = r / 2, cell = r / 3; for (let q = 0; q < 3; q++) { const mid = (q - 1) * cell; // the panels lie on their sides here
            panel((x, y, deep) => side(k, r - way * deep / 0.866, mid + y, (B0 + C + B1) / 2 + x), -cell / 2, cell / 2, () => (B1 - B0 - C) / 2, { rim: 0.24, end: 0.30, deep: 0.085, bevel: 0.075, rows: 1, tone, sky }); }
          face([side(k, r, -half, B0 + C), side(k, r, half, B0 + C), side(k, r - way * C, (r - way * C) / 2, B0), side(k, r - way * C, -(r - way * C) / 2, B0)], 0, tone + 0.2, sky);
        }
        face([side(k, OUT - C, -(OUT - C) / 2, B0), side(k, OUT - C, (OUT - C) / 2, B0), side(k, IN + C, (IN + C) / 2, B0), side(k, IN + C, -(IN + C) / 2, B0)], 0, tone, 0.62);
      }
      // The roof: one low stone, cut like a crystal. [radius to a corner, height, part, sky, how chipped]
      const roof = [[13.3, 13.46, 0, 0.62, 0], [15.75, 13.46, 0, 0.72, 0], [15.83, 13.58, 1, 0.55, 0], [16.17, 13.58, 1, 0.55, 0], [16.25, 13.46, 0, 0.75, 0], [16.92, 13.46, 0, 0.8, 0.3], [17.22, 13.72, 0, 0.9, 1], [17.22, 14.30, 0, 0.95, 0.2], [17.10, 14.37, 1, 0.7, 0], [17.10, 14.47, 1, 0.7, 0], [17.22, 14.54, 0, 0.95, 0.2], [17.22, 14.74, 0, 0.95, 1], [16.96, 14.96, 2, 0.95, 0.6], [10.2, 15.86, 2, 0.95, 0], [10.08, 16.20, 2, 0.7, 0.5], [9.86, 16.34, 2, 1, 0.4], [4.5, 17.05, 2, 1, 0], [4.38, 17.42, 2, 0.7, 0.4], [4.14, 17.55, 2, 1, 0.3], [0, 17.72, 2, 1, 0]];
      const spot = (n, k, t) => { const [r, y, , , rough] = roof[n], f = t * 2 - 1, id = k + t, chip = rough * (0.045 * noise(id * 9 + n * 0.1, 40) + 0.20 * Math.max(noise(id * 23, 41 + (n < 9 ? 0 : 1)) - 0.60, 0)); return side(k, r - Math.abs(chip) * 0.9, f * (r - Math.abs(chip) * 0.9) / 2, y + (n > 10 ? -1 : 1) * Math.abs(chip) * 0.55); };
      const cuts = 10; for (let k = 0; k < 6; k++) for (let n = 0; n < roof.length - 1; n++) { const [, , , sky0] = roof[n], [, , part, sky1] = roof[n + 1], many = r => Array.from({ length: cuts + 1 }, (_, q) => spot(r, k, q / cuts)); strip(many(n), many(n + 1), part, 0.30 + 0.35 * hash(k, n < 12 ? 60 : n < 16 ? 61 : 62), Math.min(sky0, sky1) * 0.5 + 0.5 * sky1); }
      // The ceiling: a honeycomb, nineteen cells, each cut up into the stone in two steps; the one above the book is cut deepest.
      const SOFFIT = 13.40, CELL = 4.06; for (let k = 0; k < 6; k++) face([side(k, 12.1, -6.05, SOFFIT + 0.22), side(k, 12.1, 6.05, SOFFIT + 0.22), side(k, 8.6, 4.3, SOFFIT + 0.22), side(k, 8.6, -4.3, SOFFIT + 0.22)], 0, 0.4, 0.58);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        if (Math.abs(i + j) > 2) continue;
        const u = SIXTH / 2, v = SIXTH * 1.5, x = (Math.cos(u) * i + Math.cos(v) * j) * CELL, z = (Math.sin(u) * i + Math.sin(v) * j) * CELL, far = Math.max(Math.abs(i), Math.abs(j), Math.abs(i + j)), tone = 0.25 + 0.4 * hash(i * 3 + 9, j + 5), core = far === 0;
        const ring = (ap, y) => Array.from({ length: 6 }, (_, n) => { const t = SIXTH * n; return [x + Math.cos(t) * ap / 0.866, y, z + Math.sin(t) * ap / 0.866]; }), half = CELL / 2;
        const steps = [[half, 0, 0, 0.66], [half - 0.22, 0, 0, 0.66], [half - 0.30, 0.08, 1, 0.62], [half - 0.34, 0.52, 1, 0.50], [half - 0.74, 0.58, 1, 0.56], [half - 0.80, 0.98, 1, 0.42]]; if (core) steps.push([half - 1.14, 1.04, 1, 0.52], [half - 1.20, 1.44, 1, 0.40]);
        const rings = steps.map(([ap, y]) => ring(ap, SOFFIT + y)); for (let q = 0; q < rings.length - 1; q++) for (let n = 0; n < 6; n++) face([rings[q][n], rings[q][(n + 1) % 6], rings[q + 1][(n + 1) % 6], rings[q + 1][n]], steps[q + 1][2], tone, steps[q + 1][3]);
        face(rings.at(-1), 1, tone, core ? 0.46 : 0.52);
        for (let n = 0; n < 6; n++) { const t = SIXTH * (n + 0.5), nx = x + Math.cos(t) * CELL, nz = z + Math.sin(t) * CELL; if (Math.hypot(nx, nz) > CELL * 2.02) { const p = rings[0][n], q = rings[0][(n + 1) % 6]; face([p, q, [q[0], SOFFIT + 0.24, q[2]], [p[0], SOFFIT + 0.24, p[2]]], 0, tone, 0.45); } }
      }
      const g = new THREE.BufferGeometry(), count = place.length / 3; for (const [name, list, n] of [['position', place, 3], ['normal', facing, 3], ['aStone', stone, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
      g.setAttribute('aWrap', new THREE.BufferAttribute(new Uint8Array(count * 4), 4)); g.setAttribute('aColumn', new THREE.BufferAttribute(new Uint8Array(count * 4), 4)); g.userData.columns = []; return g;
    })();
    COLUMNS.forEach((name, kind) => { geometry[name] = shapes[kind]; });
    const wrap = new Uint16Array(Uint8Array.from(atob(WRAP_AT), c => c.charCodeAt(0)).buffer);
    geometry.plinth.setAttribute('aWrap', new THREE.BufferAttribute(wrap, 2, true));
    const lookOf = name => /^cap/.test(name) ? cappedStone : /^(boulder|seat)/.test(name) || COLUMNS.includes(name) ? plainStone : /^(mono|pillar|slab)/.test(name) ? signedStone : stoneMaterial;
    for (const name in geometry) {
      made[name] = [[scene, lookOf(name)], [casters, caster]].map(([to, look]) => { const mesh = add(to, new THREE.InstancedMesh(geometry[name], look, HOLD)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.visible = false; return mesh; });
    }
    // The trail's stones: basalt treads sunk where it is steep, and cobbles kicked to its edges.
    { const luck = (a, b) => { const n = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return n - Math.floor(n); }, treads = [], cobbles = [];
      for (const line of [TRAIL, SPUR]) for (let n = 1, since = 0, along = 0; n < line.length - 1; n++) {
        const [x, z] = line[n], [ax, az] = line[n - 1], [bx, bz] = line[n + 1], long = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / long, uz = (bz - az) / long, step = Math.hypot(x - ax, z - az);
        along += step; since += step;
        const steep = Math.abs(island.height(x + ux * 4, z + uz * 4) - island.height(x - ux * 4, z - uz * 4)) / 8, y = island.height(x, z);
        if (y > 5 && pebbled(x, z) < -1.5 && (line === TRAIL || trailOff(x, z) > 0.8) && since > (steep > 0.2 ? 3.7 : 5.2) && (line === SPUR || steep > 0.2 || Math.sin(along * 0.075) > 0.25)) {
          const side = (luck(n, 1) - 0.5) * 2.2, tx = x - uz * side, tz = z + ux * side;
          treads.push({ x: tx, z: tz, size: 8.5 + 3.5 * luck(n, 2), turn: luck(n, 3) * 6.28, y: island.height(tx, tz) + 0.16 + 0.10 * luck(n, 4) }); since = 0;
        }
        for (const hand of [-1, 1]) if (luck(n, 6 + hand) < 0.42) {
          const out = hand * (TRACK.half - (line === SPUR ? 0.9 : 0) + (luck(n, 9 + hand) - 0.35) * 1.9), cx = x - uz * out, cz = z + ux * out, big = luck(n, 13 + hand);
          if (pebbled(cx, cz) < 0 && trailOff(cx, cz) > TRACK.half - 1.2 && island.surface(cx, cz) < island.height(cx, cz) + 0.3 && island.height(cx, cz) > 1) cobbles.push({ x: cx, z: cz, size: 0.55 + 1.5 * big ** 3, turn: luck(n, 17 + hand) * 6.28 });
        }
      }
      const loose = [];
      for (let n = 0; n < 900 && loose.length < 230; n++) { // thick at the rim, where feet have pushed them, and strewn over the middle
        const x = -79 + 32 * luck(n, 31), z = 230 + 32 * luck(n, 32), deep = pebbled(x, z); if (deep < -1.3 || trailOff(x, z) < 1.5 || luck(n, 33) > (deep < 1.2 ? 0.9 : 0.35)) continue;
        loose.push({ x, z, size: 0.42 + 0.85 * luck(n, 34) ** 3, turn: luck(n, 35) * 6.28 });
      }
      // In stretches of forty, so those out of view are left out.
      const lay = (name, all, put) => { const g = geometry[name]; g.computeBoundingBox(); for (let from = 0; from < all.length; from += 40) for (const [to, look] of [[scene, lookOf(name)], [casters, caster]]) {
        const list = all.slice(from, from + 40), mesh = add(to, new THREE.InstancedMesh(g, look, list.length));
        list.forEach((s, k) => { put(s, g.boundingBox); pose.updateMatrix(); mesh.setMatrixAt(k, pose.matrix); });
        mesh.computeBoundingSphere(); mesh.frustumCulled = true; // before the marks below, which are kept in the matrices' spare corners
        list.forEach((s, k) => { if (look.isStone) { mesh.instanceMatrix.array[k * 16 + 3] = name === 'cap2' ? 0.75 : name === 'pebble' ? 1 : 0.55; mesh.instanceMatrix.array[k * 16 + 7] = name === 'cap2' ? 1 : name === 'pebble' ? 4 : 0; } });
      } };
      lay('cap2', treads, (s, box) => { pose.position.set(s.x, s.y - box.max.y * s.size, s.z); const lean = new THREE.Vector3((island.height(s.x - 1.5, s.z) - island.height(s.x + 1.5, s.z)) / 3, 1, (island.height(s.x, s.z - 1.5) - island.height(s.x, s.z + 1.5)) / 3).multiply(new THREE.Vector3(0.75, 1, 0.75)).normalize();
        pose.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.turn)); pose.scale.setScalar(s.size); });
      lay('pebble', loose, s => { pose.position.set(s.x, island.height(s.x, s.z) + 0.05 * s.size, s.z); pose.rotation.set(0, s.turn, 0); pose.scale.set(s.size, s.size * 0.8, s.size); });
      lay('boulder', cobbles, s => { pose.position.set(s.x, island.height(s.x, s.z) - 0.04 * s.size, s.z); pose.rotation.set(0, s.turn, 0); pose.scale.set(s.size, s.size * 0.75, s.size * 0.85); });
    }
    const recipes = new Map(), api = { bare, bares: { value: 0 }, dry, roofs: 0, stones: [], plots: [], version: 0, recipes, after: null };
    function stand(s, id) { // one stone of a layout, put in its place
      let name = s.shape === 'boulder' ? ['boulder', 'boulder2', 'boulder3'][Math.floor(s.tone * 3)] : s.shape === 'cap' ? (s.tone < 0.6 ? 'cap' : s.tone < 0.82 ? 'cap2' : 'cap3') : s.shape === 'column' && s.tall > s.size * 2 ? 'mono' + s.n % 3 : s.shape === 'seat' ? 'seat' + s.n % 2 : s.shape === 'basket' ? 'basket' + [0, 1, 2, 1, 0, 2, 0, 1][s.n % 8] : s.tall ? (s.shape === 'menhir' ? 'pillar' : s.shape) : s.shape;
      const g = geometry[name]; if (!g) return null;
      const kind = COLUMNS.indexOf(name);
      pose.position.set(s.x, s.y + (kind === 5 || kind === 6 ? s.size * 0.12 : 0), s.z); pose.rotation.set(s.lean, s.turn + (name.startsWith('mono') ? (s.n * 5 % 6) * Math.PI / 3 : 0), s.tip, 'YXZ'); // each shows us another side
      if (s.shape === 'basket') pose.position.y += Math.abs(Math.sin(s.lean)) * g.userData.girth * s.size * 0.93 - 0.04 * s.size; // one that has fallen rests on its side
      if (name === 'slab') pose.scale.set(s.size, s.thick ?? s.tall ?? s.size * 0.18, s.deep ?? s.size * 0.45); else pose.scale.set(s.size, s.tall ?? s.size, s.deep ?? s.size);
      if (name === 'stick') pose.scale.setScalar(s.size * METER);
      pose.updateMatrix();
      const place = pose.matrix.clone(), m = { x: s.x, y: pose.position.y, z: s.z, size: s.size, tall: s.tall ?? s.size, turn: s.turn };
      if (!g.boundingBox) g.computeBoundingBox();
      if (name === 'book') m.wide = s.size / 3.9;
      const box = g.boundingBox.clone(); if (kind >= 0 && kind < 5) box.max.y = Math.max(...g.userData.columns.map(c => c.top + grown(c.at, m)));
      const hull = box.clone(); box.applyMatrix4(place);
      return { name, hull, m, kind: kind < 0 ? 99 : kind, geo: g, place, back: place.clone().invert(), box, ball: box.getBoundingSphere(new THREE.Sphere()), id, item: s.n, shape: s.shape, clean: s.clean || (s.shape === 'basket' || s.shape === 'stick' || s.shape === 'book' ? 1 : s.shape === 'seat' ? 0.72 : 0), air: Boolean(s.air) || s.shape !== 'plinth' && box.min.y > island.height(s.x, s.z) + 3 };
    }
    function build() {
      const lists = {}; api.stones = []; let bares = 0;
      for (const [id, recipe] of recipes) {
        if (isMark(recipe)) continue;
        let list; try { list = layOut({ ...recipe, id }, island.height); } catch (error) { console.warn('That recipe could not be built:', id, error); continue; }
        for (const s of list) {
          if (s.shape === 'clearing') { if (bares < 12) bare[bares++].set(s.x, s.z, s.size / 2, 0); continue; }
          const stone = stand(s, id); if (!stone || (lists[stone.name] ??= []).length >= HOLD) continue;
          lists[stone.name].push(stone); api.stones.push(stone);
        }
      }
      const covered = api.stones.filter(s => s.air && s.shape === 'slab');
      for (const s of api.stones) if (covered.some(roof => roof !== s && roof.m.y > s.box.max.y - 0.4 && Math.abs(v.set(s.m.x, roof.m.y, s.m.z).applyMatrix4(roof.back).x) < 0.5 && Math.abs(v.z) < 0.5)) s.clean = 1;
      for (const name in made) for (const mesh of made[name]) {
        const list = lists[name] ?? [];
        list.forEach((s, k) => { s.slot = k; mesh.setMatrixAt(k, s.place); if (mesh.material.isStone) { mesh.instanceMatrix.array[k * 16 + 3] = s.clean; mesh.instanceMatrix.array[k * 16 + 7] = s.shape === 'cap' ? 1 : s.shape === 'plinth' ? 2 : s.shape === 'basket' ? 3 : s.shape === 'stick' ? 5 : s.shape === 'book' ? 6 : s.shape === 'shelter' ? 7 : 0; } });
        mesh.count = list.length; mesh.visible = list.length > 0; mesh.instanceMatrix.needsUpdate = true;
        if (!list.length) continue;
        const ball = mesh.boundingSphere = list[0].ball.clone(); for (const s of list) ball.union(s.ball); // where they all are, so the lot can be left out when none is in view
        ball.radius += list.some(s => s.id === 'risers') ? Math.max(...list.map(s => s.m.tall)) + 4 : 4; mesh.frustumCulled = true;
      }
      // Rain stops at a roof: the widest slabs overhead, each as its middle and width, then its depth, turn and underside.
      const roofs = api.stones.filter(s => s.air && s.shape === 'slab').map(s => { const c = v.setFromMatrixScale(s.place); return [s.m.x, s.m.z, c.x / 2, c.z / 2, s.m.turn, s.m.y]; }).concat(api.stones.filter(s => s.shape === 'shelter').map(({ m }) => [m.x, m.z, m.size * 0.72, m.size * 0.72, m.turn, m.y + m.tall * 0.95])).sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, 16);
      for (let k = 0; k < 16; k++) { const f = roofs[k] ?? [0, 0, 0, 0, 0, -1e4]; dry[k * 2].set(f[0], f[1], f[2], f[3]); dry[k * 2 + 1].set(Math.cos(f[4]), Math.sin(f[4]), f[5], 0); }
      api.roofs = roofs.length; api.plots = api.stones.map(s => ({ ball: s.ball, stones: [s] }));
      // Nothing grows through a stone.
      for (const { plants } of beds.values()) for (const p of plants) p.gone = heapAt(p.x, p.z) > 0.12 || wellAt(p.x, p.z) > 0.25 || trailOff(p.x, p.z) < TRACK.half + (p.kind === 0 ? 2.6 : 1.5) || pebbled(p.x, p.z) > -1.1 || bare.some((c, k) => k < bares && Math.hypot(p.x - c.x, p.z - c.y) < c.z + 0.8) || api.stones.some(({ box, air }) => !air && p.x > box.min.x - 0.6 && p.x < box.max.x + 0.6 && p.z > box.min.z - 0.6 && p.z < box.max.z + 0.6);
      api.bares.value = bares; api.version++; hangDrips(); api.after?.();
    }
    /* The book opens as someone comes near, and shuts when they go. First the clasps let go and the straps swing free, then the cover goes over. The
       body never moves: it lies a little left of its spine line, where the open book is centred. `api.pages` turns true while anything moves, so its shadow is drawn afresh. */
    const BOOK = { near: 14, far: 19, hinge: [0.285, 0.55], over: 196.5 * Math.PI / 180, slide: -0.32, edge: [1.878, 0.555], free: 58 * Math.PI / 180, seconds: 2.3, wide: 3.9 }, opened = new Map(), hingeOn = new THREE.Matrix4(), swung = new THREE.Matrix4(), told = new THREE.Vector3();
    const about = (m, [x, y], angle) => m.multiply(hingeOn.makeTranslation(x / BOOK.wide, y / BOOK.wide, 0)).multiply(hingeOn.makeRotationZ(angle)).multiply(hingeOn.makeTranslation(-x / BOOK.wide, -y / BOOK.wide, 0));
    const smooth = (a, b, t) => { t = Math.min(Math.max((t - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
    api.leaf = (dt, eye, still) => { // true while a cover is moving
      const books = api.stones.filter(s => s.shape === 'book'); let moving = false;
      books.forEach((s, k) => {
        const key = s.id + '/' + s.item, state = opened.get(key) ?? opened.set(key, { t: 0, wants: false, drawn: '' }).get(key); s.rest ??= s.place.clone();
        const off = told.set(s.m.x, s.m.y, s.m.z).distanceTo(eye); state.wants = off < (state.wants ? BOOK.far : BOOK.near) * s.m.wide;
        const goal = state.wants ? 1 : 0; if (state.t !== goal) state.t = still ? goal : Math.min(Math.max(state.t + Math.sign(goal - state.t) * dt / BOOK.seconds, 0), 1);
        const mark = state.t + '/' + k + '/' + api.version; if (mark === state.drawn) return;
        state.drawn = mark; moving = true;
        const t = state.t, fall = Math.min(Math.max((t - 0.16) / 0.84, 0), 1), turn = fall < 0.5 ? 2.6 * fall * fall * (1 - fall * 0.46) : 1 - 2.6 * (1 - fall) ** 2 * (1 - (1 - fall) * 0.46), swing = Math.min(Math.max(turn, 0), 1);
        const bounce = 0.05 * Math.sin(smooth(0.86, 1, t) * Math.PI) * (state.wants ? 1 : 0); // it gives a little as it lands
        s.place.copy(s.rest).multiply(hingeOn.makeTranslation(BOOK.slide / BOOK.wide, 0, 0)); s.back.copy(s.place).invert();
        const cover = about(swung.copy(s.place).multiply(hingeOn.makeTranslation(-0.015 / BOOK.wide * smooth(0.5, 1, swing), 0.062 / BOOK.wide * smooth(0.5, 1, swing), 0)), BOOK.hinge, BOOK.over * swing - bounce), put = (name, m) => { for (const mesh of made[name]) { mesh.setMatrixAt(k, m); if (mesh.material.isStone) { mesh.instanceMatrix.array[k * 16 + 3] = s.clean; mesh.instanceMatrix.array[k * 16 + 7] = 6; } mesh.count = books.length; mesh.visible = true; mesh.instanceMatrix.needsUpdate = true; } };
        put('book', s.place); put('bookcover', cover);
        put('bookstraps', about(cover, BOOK.edge, BOOK.free * smooth(0, 0.20, t) + 0.35 * Math.sin(Math.min(fall * 1.15, 1) * Math.PI) * (state.wants ? 1 : 0.4)));
      });
      return moving;
    };
    /* The six that rise. The stones of the recipe 'risers', in the order of COMING, wait under the sand; each stands at its full
       height for a quarter of a day about the middle of its hour (for an eclipse, the moment of it), climbing just before and sinking just after. The day alone says how high, so it is the same however time runs. */
    const echo = material(stoneVertex, stoneFragment, { defines: { MIRROR: 1, PLAIN: 1 } });
    const echoes = Object.fromEntries(['mono0', 'mono1', 'mono2'].map(name => { const mesh = add(reflected, new THREE.InstancedMesh(geometry[name], echo, COMING.length)); mesh.count = 0; mesh.visible = false; return [name, mesh]; }));
    let risers = [], risersOf = null;
    api.rise = (day, eye) => { // true when one near the eye has moved, so its shadow must too
      if (risersOf !== api.stones) {
        risersOf = api.stones; risers = api.stones.filter(s => s.id === 'risers' && COMING[s.item]); const many = {};
        for (const s of risers) {
          const lows = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => island.height(s.m.x + (k && Math.cos(k * 0.785) * s.m.size * 0.6), s.m.z + (k && Math.sin(k * 0.785) * s.m.size * 0.6)));
          s.rest = s.place.clone(); s.full = s.box.clone(); s.deep = s.box.max.y - Math.min(...lows) + 1.5; s.up = -1; s.echo = many[s.name] = (many[s.name] ?? -1) + 1;
        }
        for (const name in echoes) { echoes[name].count = (many[name] ?? -1) + 1; echoes[name].visible = echoes[name].count > 0; }
      }
      let near = false;
      for (const s of risers) {
        const [, begins, ends] = COMING[s.item], off = Math.abs(day - (begins + ends) / 2), up = 1 - smooth(STAND / 2, STAND / 2 + CLIMB, off);
        if (up === s.up || (Math.abs(up - s.up) * s.deep < 0.03 && up > 0 && up < 1)) continue;
        s.up = up; const down = s.deep * (1 - up);
        s.place.copy(s.rest); s.place.elements[13] -= down; s.back.copy(s.place).invert(); s.box.copy(s.full); s.box.min.y -= down; s.box.max.y -= down; s.box.getBoundingSphere(s.ball);
        if (s.stop) { s.stop.top = s.box.max.y; s.stop.wide = up ? s.stop.girth : 0; }
        for (const [mesh, k] of [...made[s.name].map(mesh => [mesh, s.slot]), [echoes[s.name], s.echo]]) { mesh.setMatrixAt(k, s.place); if (mesh.material.isStone || mesh.material === echo) { mesh.instanceMatrix.array[k * 16 + 3] = s.clean; mesh.instanceMatrix.array[k * 16 + 7] = 0; mesh.instanceMatrix.array[k * 16 + 11] = down; } mesh.instanceMatrix.needsUpdate = true; }
        near ||= Math.hypot(eye.x - s.m.x, eye.z - s.m.z) < 260;
      }
      return near;
    };
    /* Water off the eaves: beads swell along a shelter's edge, let go, fall, and ring where they land. The shader does all the moving. */
    const drips = add(scene, new THREE.Mesh(new THREE.BufferGeometry(), material(`
      attribute vec4 aDrip, aEnd; // where it lands, trips a loop, its start, seconds to fall; end, side, part, girth
      uniform vec2 uSize;
      uniform float uTime;
      varying vec3 vAt;
      varying float vShow, vGold;
      varying vec3 vWorld;
      ${LIGHT}
      void main() {
        float whole = ${LOOP}.0 / aDrip.y, s = fract(uTime / ${LOOP}.0 * aDrip.y + aDrip.z) * whole - (whole - aDrip.w - 0.7); // below 0 it still hangs
        float far = distance(position, cameraPosition);
        vAt = vec3(aEnd.xy, aEnd.z);
        // Seen only by the sun they catch: steadily with the sun behind us, as they throw it back, and from elsewhere as a brief wink while they turn.
        vGold = 0.55 + pow(sunward(cameraPosition - position), 2.0) * 0.55 + pow(max(sin(s * 17.0 + aDrip.z * 40.0), 0.0), 16.0) * 0.30;
        vWorld = vec3(position.x, max(position.y - ${(4.9 * METER).toFixed(2)} * max(s, 0.0) * max(s, 0.0), aDrip.x + 0.2), position.z);
        if (aEnd.z > 0.5) { // the ring it leaves
          float age = (s - aDrip.w) / 0.7;
          vShow = age > 0.0 ? (1.0 - age) * (1.0 - smoothstep(60.0, 140.0, far)) : 0.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(position.x + aEnd.x * (0.08 + 0.42 * age), aDrip.x + 0.05, position.z + aEnd.y * (0.08 + 0.42 * age), 1.0);
        } else {
          float grow = smoothstep(-1.6, 0.0, s), fell = ${(4.9 * METER).toFixed(2)} * max(s, 0.0) * max(s, 0.0), low = max(position.y - 0.08 * grow - fell, aDrip.x), high = min(low + 0.08 * grow + max(s, 0.0) * 0.45, position.y);
          vShow = s > aDrip.w ? 0.0 : grow * (1.0 - smoothstep(110.0, 220.0, far));
          vec4 a = projectionMatrix * viewMatrix * vec4(position.x, low, position.z, 1.0), b = projectionMatrix * viewMatrix * vec4(position.x, high, position.z, 1.0), at = mix(a, b, aEnd.x);
          vec2 run = normalize((b.xy / max(b.w, 0.1) - a.xy / max(a.w, 0.1)) * uSize + vec2(0.0, 1e-3));
          float wide = max(aEnd.w * projectionMatrix[1][1] * uSize.y * 0.5 / max(at.w, 1.0), 0.7);
          at.xy += vec2(-run.y, run.x) * aEnd.y * wide / uSize * 2.0 * at.w;
          gl_Position = a.w < 0.5 || b.w < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : at;
        }
        if (vShow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`, `
      precision highp float;
      varying vec3 vAt;
      varying float vShow, vGold;
      varying vec3 vWorld;
      ${LIGHT}
      ${LAND}
      ${SHADOWS}
      void main() {
        float r = length(vAt.xy);
        float a = vAt.z > 0.5 ? smoothstep(0.62, 0.80, r) * smoothstep(1.0, 0.86, r) * 0.40 : 0.0;
        if (vAt.z < 0.5) { // a round bead below, drawn out to a point above
          float x = vAt.x, b = (0.22 - x) / 0.22, half_ = x < 0.22 ? sqrt(max(1.0 - b * b, 0.0)) : pow((1.0 - x) / 0.78, 0.8);
          a = (1.0 - smoothstep(0.45, 1.0, abs(vAt.y) / max(half_, 0.02))) * (1.0 - 0.85 * x);
        }
        gl_FragColor = vec4(mix(vec3(0.62, 0.72, 0.95), vec3(1.0, 0.92, 0.74), uHour.x), a * vShow * vGold * sunAt(vWorld, vec3(0.0)) * mix(0.5, 1.0, uHour.x));
      }`, { transparent: true, depthWrite: false })), 4);
    drips.visible = false;
    function hangDrips() {
      const at = [], fall = [], ends = [], falls = [], caps = api.stones.filter(s => s.shape === 'cap');
      for (const { m, place } of api.stones.filter(s => s.shape === 'shelter').slice(0, 4)) {
        const chance = n => { const q = Math.sin(n * 127.1 + m.x * 3.7) * 43758.5453; return q - Math.floor(q); };
        for (let k = 0; k < 168; k++) {
          // Along the six edges; water finds the same few places, so many drips share a spot and take turns.
          const side = k % 6, t = Math.floor(chance(k) * 17 + 0.5) / 17 + (chance(k + 300) - 0.5) * 0.02, a = (side + 0.5) * Math.PI / 3, b = a + Math.PI / 3, share = Math.min(Math.max(t, 0.01), 0.99);
          v.set((Math.cos(a) * (1 - share) + Math.cos(b) * share) * 0.846, 0.961, (Math.sin(a) * (1 - share) + Math.sin(b) * share) * 0.846).applyMatrix4(place);
          let floor = island.height(v.x, v.z);
          for (const c of caps) if (Math.hypot(c.m.x - v.x, c.m.z - v.z) < c.m.size * 0.19) floor = Math.max(floor, c.m.y);
          const seconds = Math.sqrt(Math.max(v.y - floor, 0.5) / (4.9 * METER)), trips = 30 + Math.floor(chance(k + 600) * 20), start = chance(k + 900);
          falls.push({ x: v.x, z: v.z, floor, trips, start, fell: (v.y - floor) / METER, lands: 1 - 0.7 * trips / LOOP, pool: chance(Math.floor(t * 17) + side * 20 + 1500) }); // to be heard as it lands
          for (const part of [0, 1]) for (const [x, y] of part ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) {
            at.push(v.x, v.y, v.z); fall.push(floor, trips, start, seconds); ends.push(x, y, part, 0.016 + 0.012 * chance(k + 1200));
          }
        }
      }
      api.falls = falls;
      drips.geometry.dispose(); drips.geometry = new THREE.BufferGeometry(); drips.visible = at.length > 0;
      drips.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      drips.geometry.setAttribute('aDrip', new THREE.Float32BufferAttribute(fall, 4));
      drips.geometry.setAttribute('aEnd', new THREE.Float32BufferAttribute(ends, 4));
    }
    // What is saved, with any change of ours still on its way laid over it. Stones are only stood again if a stone has changed.
    let saved = [], stood = '';
    const waiting = new Map();
    api.stand = stand; api.marks = null;
    api.set = list => { saved = list; api.refresh(); };
    api.refresh = () => {
      const all = new Map(); for (const { id, ...recipe } of [...RECIPES, ...saved]) all.set(id, recipe);
      for (const [id, recipe] of waiting) if (recipe) all.set(id, recipe); else all.delete(id);
      recipes.clear();
      for (const [id, recipe] of all) try { recipes.set(id, recipe.run ? { ...recipeOf(readCommand(recipe.run, null)), ...recipe, run: undefined } : recipe); } catch (error) { console.warn('That command could not be read:', id, error.message); }
      const now = JSON.stringify([...recipes].filter(([, r]) => !isMark(r)));
      if (now !== stood) { stood = now; build(); }
      api.marks?.();
    };
    api.save = async (db, id, recipe) => { // seen at once, and kept if this is the owner; a null recipe takes it away
      waiting.set(id, recipe); api.refresh();
      const doc = db?.doc('builds/' + id);
      if (!doc) return false;
      try { await (recipe ? doc.set(recipe) : doc.delete()); } catch { return false; }
      if (waiting.get(id) === recipe) { waiting.delete(id); saved = saved.filter(d => d.id !== id); if (recipe) saved.push({ ...recipe, id }); }
      return true;
    };
    api.set([]);
    return api;
  })();

