  /* Flying. Left stick: move. Right stick: height and turn. Motion: lean the phone to move and turn. Let go and we hover. */
  const sticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }, keys = new Set();
  const input = { ahead: 0, side: 0, rise: 0, turn: 0 }; // eased, each -1 to 1
  const speed = new THREE.Vector3(), wish = new THREE.Vector3(), facing = new THREE.Euler(0, 0, 0, 'YXZ');
  let flying = false, turnRate = 0;
  const ease = (rate, dt) => 1 - Math.exp(-rate * dt), clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  // The lowest we may be: skimming turf, water, column tops and fallen stones.
  const SKIM = 2.6;
  const under = (x, z) => Math.max(island.surface(x, z), island.surface(x + 5, z), island.surface(x - 5, z), island.surface(x, z + 5), island.surface(x, z - 5), 0);
  // Standing stones are solid: we go round them, or over the top. Fallen ones we lift over.
  const HULL = 1.1; // how near the drone may come to a stone's side
  const standing = [];
  for (const { spans, stones } of plots.values()) spans.forEach(([from], kind) => { if (kind < 5) stones.filter(m => m.kind === kind).forEach((m, k) => {
    for (const c of shapes[kind].userData.columns) { // each column by itself, as tall as it has grown
      wish.set(c.at[0], c.top + grown(c.at, m), c.at[1]).applyMatrix4(placed[kind][from + k]);
      standing.push({ x: wish.x, z: wish.z, top: wish.y, wide: c.r * m.size + HULL });
    }
  }); });
  wish.set(0, 0, 0);
  const fallen = island.monoliths.filter(m => m.sea && m.kind > 6 && m.y > -0.5).map(m => ({ x: m.x, z: m.z, top: m.top, wide: m.size * girth[m.kind] * 0.85 + HULL }));
  for (const m of island.monoliths) if (m.kind === 5 || m.kind === 6) for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) { // a length on its side is solid along its own body
    const along = t * m.size * Math.cos(m.pitch); fallen.push({ x: m.x + Math.cos(m.turn) * along, z: m.z - Math.sin(m.turn) * along, top: m.y + Math.sin(m.pitch) * t * m.size + m.size * 0.18, wide: m.size * 0.2 + HULL });
  }
  // Builds are solid too: low stones we lift over, tall ones we go round, slabs overhead we may pass beneath.
  const natural = [standing.length, fallen.length];
  builds.after = () => {
    standing.length = natural[0]; fallen.length = natural[1];
    for (const s of builds.stones) {
      const { box, air, m, shape } = s;
      if (shape === 'shelter') { // six pillars to go round, and a roof to pass beneath or over
        for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * (k + 0.5) - m.turn; standing.push({ x: m.x + Math.cos(a) * m.size * 0.63, z: m.z + Math.sin(a) * m.size * 0.63, top: m.y + m.tall * 0.95, wide: m.size * 0.09 + HULL }); }
        standing.push({ x: m.x, z: m.z, top: box.max.y, wide: m.size * 0.86 + 0.4, under: m.y + m.tall * 0.95 - 1 });
        continue;
      }
      const stop = { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, top: box.max.y, wide: Math.min(Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 * 0.92, 30) + HULL * 0.6 };
      if (shape === 'column') { stop.x = m.x; stop.z = m.z; stop.wide = m.size * 0.54 + HULL; }
      if (s.id === 'risers') { stop.girth = stop.wide; s.stop = stop; s.up = -1; standing.push(stop); continue; } // solid only while it is up
      if (air) standing.push({ ...stop, under: box.min.y - 1.4 }); else (shape !== 'cap' && box.max.y - m.y > 5 ? standing : fallen).push(stop);
    }
    builds.leaf(0, camera.position, false); builds.rise(heaven.today, camera.position); castFar(); nearAt = ''; bumps.stale(); draw();
  };
  function floorAt(x, z) {
    let floor = under(x, z);
    for (const m of fallen) if (Math.hypot(x - m.x, z - m.z) < m.wide) floor = Math.max(floor, m.top);
    for (const g of standing) if (Math.abs(x - g.x) < g.wide && camera.position.y > g.top && Math.hypot(x - g.x, z - g.z) < g.wide) floor = Math.max(floor, g.top);
    return floor + SKIM;
  }
  function goRound(p) {
    for (let twice = 0; twice < 2; twice++) for (const g of standing) { // twice, for the corner between two columns
      if (Math.abs(p.x - g.x) >= g.wide) continue;
      const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 0.01;
      if (d >= g.wide || p.y > g.top + 0.5 || p.y < g.under) continue; // a slab overhead can be flown beneath
      p.x = g.x + dx / d * g.wide; p.z = g.z + dz / d * g.wide;
      const into = (speed.x * dx + speed.z * dz) / d;
      if (into < 0) { speed.x -= dx / d * into; speed.z -= dz / d * into; } // slide along it
    }
  }

