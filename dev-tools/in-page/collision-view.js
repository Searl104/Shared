  /* The collision view. On foot: every step from where we stand is tried with the walk's own rule, and the answer painted on the ground, spreading outward.
     In the air: the drums and slabs the drone goes round, the low things it lifts over, and the floor it cannot sink below. */
  const bumps = (() => {
    const CELL = 2, FAR = 46, MOST = 60000, group = new THREE.Group(), tint = { walk: [0.2, 0.95, 0.45], wade: [0.2, 0.6, 1], wall: [1, 0.1, 0.12], drop: [1, 0.6, 0.05], deep: [0.1, 0.25, 1] };
    const paint = (opacity, extra) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, ...extra });
    const sheetOf = most => { const g = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['color', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0); return g; };
    const maps = [0, 1].map(() => add(group, new THREE.Mesh(sheetOf(MOST), paint(0.42)), 5)), solids = add(group, new THREE.Mesh(new THREE.BufferGeometry(), paint(0.16)), 5);
    const rims = add(group, new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })), 5);
    const floor = add(group, new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x40e8ff, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false })), 5);
    group.visible = false; scene.add(group);
    let kind = '', drumsAt = [0, 0], job = null, done = null, front = 0, floorAtX = null, drawn = '';
    const api = { get kind() { return kind; }, get job() { return job; }, get done() { return done; }, stale() { footing.stale(); job = done = null; floorAtX = null; drawn = ''; } };
    const fill = (g, at, colors) => { g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); };
    function drums(list) { // each { x, z, low, top, wide, color, open: rim only }
      const at = [], tints = [], rim = [], rimTints = [], N = 14;
      for (const { x, z, low, top, wide, color, open } of list) for (let k = 0; k < N; k++) {
        const a = k / N * Math.PI * 2, b = (k + 1) / N * Math.PI * 2, ax = x + Math.cos(a) * wide, az = z + Math.sin(a) * wide, bx = x + Math.cos(b) * wide, bz = z + Math.sin(b) * wide;
        if (!open) at.push(ax, low, az, bx, low, bz, bx, top, bz, ax, low, az, bx, top, bz, ax, top, az, ax, top, az, bx, top, bz, x, top, z);
        rim.push(ax, top, az, bx, top, bz); if (!open) { rim.push(ax, low, az, bx, low, bz); if (k % 7 === 0) rim.push(ax, low, az, ax, top, az); }
        for (let i = 0; i < (open ? 0 : 9); i++) tints.push(...color); for (let i = 0; i < (open ? 2 : k % 7 ? 4 : 6); i++) rimTints.push(...color);
      }
      fill(solids.geometry, at, tints); fill(rims.geometry, rim, rimTints);
    }
    function quad(g, tint, ...corners) {
      const n = g.drawRange.count; if (n + 6 > MOST) return;
      const at = g.attributes.position.array, col = g.attributes.color.array;
      [0, 1, 2, 0, 2, 3].forEach((c, k) => { at.set(corners[c], (n + k) * 3); col.set(tint, (n + k) * 3); });
      g.setDrawRange(0, n + 6);
    }
    function cell(g, x, y, z) {
      const h = CELL * 0.46, base = island.height(x, z), lies = Math.abs(y - base) < 0.05, up = (X, Z) => [X, (lies ? y + island.height(X, Z) - base : y) + 0.14, Z];
      quad(g, y < 0 ? tint.wade : tint.walk, up(x - h, z - h), up(x + h, z - h), up(x + h, z + h), up(x - h, z + h));
    }
    function start(x, y, z) {
      const g = maps[done ? 1 - front : front].geometry; g.setDrawRange(0, 0);
      job = { x, y, z, g, seen: new Map([['0,0', y]]), tried: new Set(), next: [[0, 0]], head: 0 }; cell(g, x, y, z);
    }
    function spread(ms) { // as many steps as fit in the time given
      const until = performance.now() + ms, { x, z, g, seen, tried, next } = job;
      while (job.head < next.length) {
        const [i, k] = next[job.head++], y = seen.get(i + ',' + k), X = x + i * CELL, Z = z + k * CELL;
        for (const [di, dk] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const I = i + di, K = k + dk, name = I + ',' + K, edge = Math.min(i, I) + ',' + Math.min(k, K) + (di ? 'x' : 'z');
          if (Math.hypot(I, K) * CELL > FAR || tried.has(edge)) continue;
          tried.add(edge);
          const tx = X + di * CELL, tz = Z + dk * CELL, ground = footing.floor(tx, tz, y + STEP), step = footing.blocked(tx, y, tz) || footing.blocked(X + di * CELL / 2, y, Z + dk * CELL / 2) ? { why: 'wall' } : ground < WADE ? { why: 'deep' } : { y: ground };
          // Drawn on the line between the two cells.
          const ex = X + di * CELL / 2, ez = Z + dk * CELL / 2, sx = dk * CELL / 2, sz = di * CELL / 2, fence = (tint, lo, hi) => quad(g, tint, [ex - sx, lo, ez - sz], [ex + sx, lo, ez + sz], [ex + sx, hi, ez + sz], [ex - sx, hi, ez - sz]);
          if (step.why) { fence(tint[step.why], y, y + (step.why === 'wall' ? 5 : 2)); continue; }
          if (y - step.y > STEP) fence(tint.drop, step.y, y + 0.3); // down, but not back up
          if (!seen.has(name)) { seen.set(name, step.y); next.push([I, K]); cell(g, X + di * CELL, step.y, Z + dk * CELL); }
        }
        if (performance.now() > until) break;
      }
      for (const a of Object.values(g.attributes)) a.needsUpdate = true;
      if (job.head >= next.length) { if (done) front = 1 - front; done = job; job = null; }
    }
    api.frame = (ms = 4) => {
      if (!kind) return;
      const p = camera.position, onLand = kind === 'walk';
      const lay = () => { maps.forEach((m, k) => { m.visible = onLand && k === front; }); floor.visible = !onLand; }; lay();
      if (onLand) {
        if (drawn !== 'walk' || Math.hypot(p.x - drumsAt[0], p.z - drumsAt[1]) > 40 || walking && foot.landed && Math.abs(foot.y - drumsAt[2]) > 1.5) { drawn = 'walk'; drumsAt = [p.x, p.z, walking ? foot.y : footing.floor(p.x, p.z, p.y)]; drums(footing.posts.filter(o => !o.eaves && Math.hypot(o.x - p.x, o.z - p.z) < 90 && o.top > island.height(o.x, o.z)).map(o => { const low = island.height(o.x, o.z), floor = !o.solid && o.top <= drumsAt[2] + STEP; return { x: o.x, z: o.z, low, top: o.top, wide: o.r, color: floor ? tint.walk : tint.wall, open: floor }; })); }
        if (!job && (!walking || foot.landed)) {
          const near = done && Math.hypot(p.x - done.x, p.z - done.z) < 16, y = near ? null : walking ? foot.y : footing.floor(p.x, p.z, p.y);
          if (!near && y > WADE) start(p.x, y, p.z);
        }
        if (job) { spread(ms); lay(); draw(); } // on it goes, even while paused
        return;
      }
      if (drawn !== 'fly' || Math.hypot(p.x - drumsAt[0], p.z - drumsAt[1]) > 50) { drawn = 'fly'; drumsAt = [p.x, p.z]; const close = o => Math.hypot(o.x - p.x, o.z - p.z) < 170; drums([...standing.filter(close).map(o => ({ ...o, low: o.under ?? Math.min(island.height(o.x, o.z), o.top) - 1, top: o.top + SKIM, color: tint.wall })), ...fallen.filter(close).map(o => ({ ...o, low: o.top, top: o.top + SKIM, color: tint.drop, open: true }))]); }
      if (!floorAtX || Math.hypot(p.x - floorAtX[0], p.z - floorAtX[1]) > 10) {
        const N = 24, W = 4, X = Math.round(p.x / W) * W, Z = Math.round(p.z / W) * W, at = [], tall = new Float32Array((2 * N + 1) ** 2); floorAtX = [X, Z];
        const of = (i, k) => tall[(i + N) * (2 * N + 1) + k + N], put = (i, k) => at.push(X + i * W, of(i, k), Z + k * W);
        for (let i = -N; i <= N; i++) for (let k = -N; k <= N; k++) tall[(i + N) * (2 * N + 1) + k + N] = under(X + i * W, Z + k * W) + SKIM;
        for (let i = -N; i <= N; i++) for (let k = -N; k <= N; k++) { if (i < N) { put(i, k); put(i + 1, k); } if (k < N) { put(i, k); put(i, k + 1); } }
        fill(floor.geometry, at);
      }
    };
    api.show = (to, quiet) => {
      kind = to; group.visible = Boolean(to); drawn = ''; if (!to) job = null;
      $('bumps').setAttribute('aria-pressed', String(Boolean(to))); $('bumpsays').textContent = $('bumpsays').title = { walk: 'Collisions on foot. Green: you can walk. Red: blocked. Orange: a drop you can’t climb back. Blue: water, with a fence where it gets too deep.', fly: 'Collisions in the air. Red: solid, go round or over. Orange rings: low things that lift you over. Cyan grid: the lowest you can fly.' }[to] ?? 'Collisions: off.';
      if (quiet) return draw();
      const words = to ? $('bumpsays').textContent : 'Collision view off.';
      tell(words); setTimeout(() => { if ($('note').textContent === words) tell(''); }, to ? 7000 : 1500); draw();
    };
    api.turn = () => { const mine = walking ? 'walk' : 'fly', other = walking ? 'fly' : 'walk'; api.show(!kind ? mine : kind === mine ? other : ''); }; // what stops us now, then the other, then off
    api.follow = () => { const mine = walking ? 'walk' : 'fly'; if (kind && kind !== mine) api.show(mine, true); }; // taken to our feet, or to the air: show what stops us now, without a word
    return api;
  })();

