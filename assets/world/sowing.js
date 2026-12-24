/* Where each plant would settle. `turf(x, z)` reads the island's own painting: 1 turf, 0.4 sand, 0 bare stone. */
function sowIsland(island, turf) {
  const rand = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const drift = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = rand(i, j) + (rand(i + 1, j) - rand(i, j)) * u, b = rand(i, j + 1) + (rand(i + 1, j + 1) - rand(i, j + 1)) * u; return a + (b - a) * v; };
  const plants = [], thorns = [], GAP = 3.9, WAY = Math.ceil(330 / GAP), { landAt, offshore } = island;
  const stones = new Map(), KEY = 24, key = (x, z) => Math.floor(x / KEY) + ',' + Math.floor(z / KEY);
  for (const m of island.monoliths) if (m.kind < 7) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(m.x + i * KEY, m.z + j * KEY); if (!stones.has(k)) stones.set(k, []); stones.get(k).push(m); }
  for (let q = -WAY; q <= WAY; q++) for (let p = -WAY; p <= WAY; p++) {
    const luck = rand(q + 500, p + 700), x = (q + rand(q + 100, p + 900) * 0.9) * GAP, z = (p + rand(q + 300, p + 200) * 0.9) * GAP, off = offshore(x, z);
    if (off > 95) continue;
    const y = landAt(x, z), size = 0.8 + 0.5 * rand(q + 40, p + 60), put = (kind, scale, turn = (rand(q + 7, p + 3) - 0.5) * 1.1) => plants.push({ kind, x, y: island.height(x, z) - 0.12, z, size: scale, turn });
    if (island.surface(x, z) > island.height(x, z) + 0.4) continue; // a column stands here
        // Sheltered water: more land than sea all round.
    let land = 0; if (off > -9) for (let k = 0; k < 12; k++) land += offshore(x + Math.cos(k * 0.5236) * 42, z + Math.sin(k * 0.5236) * 42) < 0 ? 1 / 12 : 0;
    if (off < 4 && island.height(x, z) < -2.2) continue; // a stone stands here in the sea
    if (off > 6.5) { if (y < -1.6 && y > -6.6 && drift(x * 0.024 + 11, z * 0.024) * 0.75 + drift(x * 0.08, z * 0.08) * 0.25 + luck * 0.20 > 0.60) put(5, Math.min(size * 1.25, -y * 0.25), rand(q, p) * 0.9 - 0.45); continue; } // meadows, with clear sand between
    if (off > -7) { if (y > -1.7 && land > 0.52 && drift(x * 0.030 + 50, z * 0.030) > 0.40 && luck < 0.86) put(2, size * (0.72 + 0.25 * drift(x * 0.1, z * 0.1))); continue; }
    const kind = turf(x, z), close = stones.get(key(x, z)) ?? [];
    let near = 99; for (const m of close) near = Math.min(near, Math.hypot(m.x - x, m.z - z) - m.size * (m.kind < 5 ? 1.15 : 0.95));
    if (near < 0.8) continue;
    if (kind > 0.25 && kind < 0.60) { // sand: thick along the dune's edge, thinning toward the sea
      let green = 0; for (let k = 0; k < 6; k++) green = Math.max(green, turf(x + Math.cos(k * 1.047) * 9, z + Math.sin(k * 1.047) * 9));
      if (y > 1.0 && off < -11 && drift(x * 0.028 + 5, z * 0.028) + luck * 0.35 + (green > 0.7 ? 0.42 : 0) > 0.86) put(4, size * 0.95);
      continue;
    }
    if (kind < 0.60) continue;
    let around = 0; for (let k = 0; k < 12; k++) around += landAt(x + Math.cos(k * 2.4) * (9 + 4.5 * k), z + Math.sin(k * 2.4) * (9 + 4.5 * k)) / 12;
    const hollow = around - y, lean = Math.hypot(landAt(x + 5, z) - landAt(x - 5, z), landAt(x, z + 5) - landAt(x, z - 5)) / 10;
    let sandy = 1; for (let k = 0; k < 6; k++) sandy = Math.min(sandy, Math.abs(turf(x + Math.cos(k * 1.047) * 7, z + Math.sin(k * 1.047) * 7) - 0.4));
    if (sandy < 0.08 && y < 9 && luck < 0.62) { put(4, size); continue; }
    if (luck > 0.955 && y > 9 && lean < 0.45 && near > 5 && thorns.every(t => Math.hypot(t.x - x, t.z - z) > 26) && drift(x * 0.02 + 90, z * 0.02) > 0.40) { put(0, 1.25 + 0.75 * rand(q + 9, p + 9), (rand(q + 7, p + 3) - 0.5) * 0.7); thorns.push({ x, z }); continue; }
    if (thorns.some(t => Math.hypot(t.x - x, t.z - z) < 4)) continue;
    if (hollow > 0.9 && lean < 0.32 && drift(x * 0.045 + 21, z * 0.045) + luck * 0.25 > 0.66) { put(3, size * 0.85); continue; }
    const beside = near < 7 ? 0.30 : 0;
    if (y > 8 && drift(x * 0.024 + 33, z * 0.024) * 0.8 + drift(x * 0.09, z * 0.09) * 0.2 + luck * 0.22 + beside + Math.min(lean, 0.5) * 0.30 > 0.82) put(1, size * 0.88);
  }
  return plants;
}

