  /* The ground as feet know it. Walking does not feel the sculpted stones, with their chips and cracks: every stone is a plain round post with a flat top.
     A post no higher than a step is floor, with a short ramp up to it; a higher one is a wall that we slide around. Under it all lies the land, and the whole is
     evened out over the width of two feet, so nobody trips on a joint. The walk, the drop, the headset and the collision view all ask here. */
  const STEP = 0.62 * METER, WADE = -0.8 * METER; // the highest we step up, and the deepest we wade
  const footing = (() => {
    const CELL = 12, BODY = 0.25 * METER, RAMP = 1.4, ROUND = 0.26 * METER, FEET = [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3 + 0.2) * ROUND, Math.sin(k * Math.PI / 3 + 0.2) * ROUND]);
    const HEX = 0.209; // a column's reach from its middle to its corners, for each unit of size
    const natural = [];
    for (const m of island.monoliths) if (!m.of && (m.kind === 7 || m.kind === 8)) natural.push({ x: m.x, z: m.z, r: m.size * HEX, top: m.y }); // the shelves, and the stones off shore
    for (const g of island.groups) for (const { x, z, r, crown } of g.columns) natural.push({ x, z, r, top: crown.y + (crown.top - crown.y) * 0.3 + middle[crown.kind] * crown.tall * crown.size * 0.7 });
    for (const m of island.logs) { const n = Math.max(Math.ceil(m.half / 2), 2); for (let k = 0; k <= n; k++) { const t = (k / n * 2 - 1) * (1 - 2 / m.half), along = t * m.half * Math.cos(m.pitch); natural.push({ x: m.x + Math.cos(m.turn) * along, z: m.z - Math.sin(m.turn) * along, r: 3.4, top: m.y + Math.sin(m.pitch) * t * m.half + 3.6 }); } }
    for (const s of builds.steps) natural.push({ x: s.x, z: s.z, r: s.size * HEX, top: s.y - 0.04 }); // the path's treads
    const ROUNDED = new Set(['basket', 'seat', 'boulder', 'plinth', 'stick']); // small things we go round, however low
    let cells = null, posts = [];
    function gather() { // laid out in squares, so only the few nearby are ever asked
      cells = new Map(); posts = natural.slice();
      for (const s of builds.stones) {
        const { box, m, shape } = s, wide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
        if (shape === 'book') { if (s.id === 'book') for (const i of [-3.6, 3.6]) for (const k of [-1, 1]) posts.push({ x: m.x + Math.cos(m.turn) * i + Math.sin(m.turn) * k, z: m.z - Math.sin(m.turn) * i + Math.cos(m.turn) * k, r: 1.1, top: m.y + 2.4, solid: true }); continue; } // the halves of its casing, where they swing
        if (shape === 'shelter') { // six pillars, and a roof to come down on
          for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * (k + 0.5) - m.turn; posts.push({ x: m.x + Math.cos(a) * m.size * 0.63, z: m.z + Math.sin(a) * m.size * 0.63, r: m.size * 0.09, top: m.y + m.tall * 0.95 }); }
          posts.push({ x: m.x, z: m.z, r: m.size * 0.9, top: box.max.y, eaves: m.y + m.tall * 0.95 }); continue;
        }
        if (s.air) { posts.push({ x, z, r: wide * 0.9, top: box.max.y, eaves: box.max.y }); continue; } // overhead: floor from above, nothing from below
        if (shape === 'cap') posts.push({ x: m.x, z: m.z, r: m.size * HEX, top: box.max.y - 0.12 });
        else if (shape === 'column') posts.push({ x: m.x, z: m.z, r: m.size * 0.54, get top() { return s.box.max.y; } }); // some of them rise
        else posts.push({ x, z, r: wide * 0.9, top: box.max.y, solid: ROUNDED.has(shape) });
      }
      for (const p of posts) {
        const far = p.r + 4, i0 = Math.floor((p.x - far) / CELL), i1 = Math.floor((p.x + far) / CELL), k0 = Math.floor((p.z - far) / CELL), k1 = Math.floor((p.z + far) / CELL);
        for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const key = i * 4096 + k; if (cells.has(key)) cells.get(key).push(p); else cells.set(key, [p]); }
      }
    }
    const NONE = [], near = (x, z) => { if (!cells) gather(); return cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? NONE; };
    function bare(x, z, reach) { // one point of it, counting only what stands no higher than `reach`
      let y = island.height(x, z); const list = near(x, z);
      for (const p of list) if (!p.solid && p.top <= reach && p.top > y) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r) { const top = p.eaves ? p.top - (p.top - p.eaves) * d / p.r : p.top; if (top > y) y = top; } }
      let up = y; // a ramp to whatever is a step higher close by
      for (const p of list) if (!p.solid && !p.eaves && p.top <= reach && p.top > up && p.top <= y + STEP) up = Math.max(up, p.top - (Math.hypot(x - p.x, z - p.z) - p.r) * RAMP);
      return up;
    }
    // The height to stand at, coming from no higher than `reach`.
    function floor(x, z, reach) {
      const y = bare(x, z, reach); let sum = y;
      for (const [dx, dz] of FEET) sum += clamp(bare(x + dx, z + dz, reach), y - 1, y + 1); // an edge is still an edge
      return sum / 7;
    }
    const walls = (x, y, z, f) => { for (const p of near(x, z)) if (!p.eaves && (p.solid ? y < p.top - 0.3 : p.top > y + STEP)) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), wide = (p.solid ? p.r : p.r * 0.93) + BODY; if (d < wide && f(p, dx, dz, d || 0.01, wide)) return true; } return false; };
    let hand = 1; // the side we last stepped round something, kept to while it lasts, so we never dither
    // Move `at` by (dx, dz) with feet at y: out of any wall it runs into, which leaves us sliding along it, and never into deep water. Met head on, a stone is stepped round.
    function go(at, y, dx, dz, round = true) {
      const far = Math.hypot(dx, dz); if (far < 1e-5) return;
      const parts = Math.ceil(far / 1.2), step = far / parts;
      for (let k = 0; k < parts; k++) {
        const X = at.x, Z = at.z; let best = 0, bx = X, bz = Z;
        for (const off of [0, 0.7, -0.7, 1.2, -1.2]) {
          const c = Math.cos(off * hand), s = Math.sin(off * hand); at.x = X + (dx * c - dz * s) / parts; at.z = Z + (dz * c + dx * s) / parts;
          for (let n = 0; n < 3; n++) if (!walls(at.x, y, at.z, (p, ax, az, d, wide) => { at.x = p.x + ax / d * wide; at.z = p.z + az / d * wide; return true; })) break;
          const moved = Math.hypot(at.x - X, at.z - Z);
          if (moved > best + 0.05 * step && !walls(at.x, y, at.z, (p, ax, az, d, wide) => d < wide - 0.05) && floor(at.x, at.z, y + STEP) >= WADE) { best = moved; bx = at.x; bz = at.z; if (off < 0) hand = -hand; }
          if (best > 0.3 * step || !round) break;
        }
        at.x = bx; at.z = bz;
      }
    }
    return { floor, go, blocked: (x, y, z) => walls(x, y, z, () => true), stale() { cells = null; }, get posts() { if (!cells) gather(); return posts; } };
  })();

