  /* The laser. A red dot rests on whatever the middle of the view points at: a column, the land or the sea (plants let it through).
     What it touches is kept in this artifact's database at laser/now, once a second while it moves. Only the owner can write or read that,
     so the first save that works is also what shows the dot: other visitors never see it. */
  const laser = (() => {
    const names = ['Tower', 'Shed', 'Snapped', 'Twins', 'Worn', 'Length', 'Shard', 'Step', 'Chipped', ...Array(4).fill('Long body'), ...Array(3).fill('Short body'), ...Array(10).fill('Cap')], ray = new THREE.Ray(), own = new THREE.Ray(), hit = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), spot = new THREE.Vector3(Infinity);
    const spots = new THREE.BufferGeometry(); spots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    const dot = add(scene, new THREE.Points(spots, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uSpot: { value: spot }, uSize: uniforms.uSize },
      vertexShader: 'uniform vec3 uSpot; uniform vec2 uSize; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(uSpot, 1.0); gl_PointSize = max(min(uSize.x, uSize.y) * 0.05, 12.0); }',
      fragmentShader: 'precision highp float; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = 1.0 - smoothstep(0.14, 0.24, d), hot = 1.0 - smoothstep(0.0, 0.14, d); gl_FragColor = vec4(mix(vec3(1.0, 0.05, 0.08), vec3(1.0, 0.85, 0.80), hot), max(core, 0.5 * pow(1.0 - d, 2.0))); }' })), 5);
    dot.visible = false;
    const stood = [...plots.values()].map(({ ball, spans, stones }) => ({ ball, stones: spans.flatMap(([from], kind) => stones.filter(m => m.kind === kind).map((m, k) => {
      const place = placed[kind][from + k];
      if (kind > 8) { shapes[kind].computeBoundingSphere(); return { m, kind, place, back: place.clone().invert(), ball: shapes[kind].boundingSphere.clone().applyMatrix4(place) }; }
      return { m, kind, place, back: place.clone().invert(), ball: new THREE.Sphere(new THREE.Vector3(m.x, m.y + m.size * 0.9, m.z), m.size * 3.2) };
    })) }));
    let on = true, mine = false, busy = false, found = null, sent = '';
    try { on = localStorage.getItem('laser') !== 'off'; } catch { /* then it starts on */ }
    const r = (v, places = 2) => +v.toFixed(places), three = v => [r(v.x), r(v.y), r(v.z)];
    let skip = null; // stones the ray passes through, while they are being carried
    const trace = () => { camera.getWorldDirection(ray.direction); ray.origin.copy(camera.position); return shoot(2600); };
    function shoot(far) { // what `ray` meets first, no farther off than `far`
      let on = null;
      for (const plot of stood.concat(builds.plots)) if (ray.intersectsSphere(plot.ball)) for (const s of plot.stones) if (!skip?.has(s) && ray.intersectsSphere(s.ball)) {
        const g = s.geo ?? shapes[s.kind], p = g.attributes.position.array, of = g.attributes.aColumn.array, rise = g.userData.columns.map(col => grown(col.at, s.m));
        const height = k => { let y = p[k * 3 + 1]; if (s.kind < 5 && y > -0.9) { const at = g.userData.columns.findIndex(col => Math.abs(col.at[0] - of[k * 4]) + Math.abs(col.at[1] - of[k * 4 + 1]) < 1e-4); y += rise[at] ?? 0; } return y; };
        own.copy(ray).applyMatrix4(s.back);
        for (let k = 0; k < p.length / 3; k += 3) {
          a.set(p[k * 3], height(k), p[k * 3 + 2]); b.set(p[k * 3 + 3], height(k + 1), p[k * 3 + 5]); c.set(p[k * 3 + 6], height(k + 2), p[k * 3 + 8]);
          if (!own.intersectTriangle(a, b, c, false, hit)) continue;
          const away = hit.applyMatrix4(s.place).distanceTo(ray.origin);
          if (away >= far) continue;
          far = away; n.copy(b).sub(a).cross(c.clone().sub(a)).transformDirection(s.place);
          if (s.id) { on = { on: 'build', id: s.id, item: s.item, shape: s.shape, foot: [r(s.m.x), r(s.m.y), r(s.m.z)], size: r(s.m.size), turn: r(-s.m.turn * 180 / Math.PI) }; continue; }
          on = { on: 'basalt', shape: names[s.kind], stone: island.monoliths.indexOf(s.m), ...(s.m.of && { group: island.groups.indexOf(s.m.of), standsAt: [r(s.m.of.x), r(s.m.of.z)] }), column: s.kind < 5 ? g.userData.columns.findIndex(col => Math.abs(col.at[0] - of[k * 4]) + Math.abs(col.at[1] - of[k * 4 + 1]) < 1e-4) : 0,
            triangle: k / 3, normal: three(n), inside: n.dot(ray.direction) > 0, foot: [r(s.m.x), r(s.m.y), r(s.m.z)], size: r(s.m.size), turn: r(s.m.turn) };
        }
      }
      // The land and the sea: walk along the ray, then close in.
      const over = d => { ray.at(d, hit); return hit.y - Math.max(island.height(hit.x, hit.z), 0); };
      for (let d = 0, step; d < far; d += step) {
        step = Math.max(0.6, d * 0.012);
        if (over(d + step) > 0) { if (hit.y > 90 && ray.direction.y > 0) break; continue; }
        let lo = d, hi = d + step; for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (over(mid) > 0) lo = mid; else hi = mid; }
        if (hi < far) { far = hi; ray.at(hi, hit); on = { on: island.height(hit.x, hit.z) > 0 ? 'land' : 'sea' }; }
        break;
      }
      if (!on) return { on: 'sky' };
      ray.at(far, spot);
      return { ...on, point: three(spot), away: r(far) };
    }
    async function save() {
      if (!log.db || busy || !found || document.hidden || (mine && !on)) return;
      const p = camera.position, degrees = 180 / Math.PI, mark = marks.under(found.away), now = { ...found, ...(mark ? { mark } : {}), drone: { at: three(p), heading: (Math.round(-facing.y * degrees) % 360 + 360) % 360, tilt: r(gimbal.pitch * degrees, 1), zoom: r(camera.zoom), look: three(camera.getWorldDirection(new THREE.Vector3())) } };
      const same = JSON.stringify(now);
      if (same === sent) return;
      busy = true;
      const row = { time: new Date().toISOString(), ...now };
      try {
        await log.db.doc('laser/now').set(row); // the last position only
        sent = same;
        if (!mine) { mine = true; $('laser').hidden = $('marks').hidden = $('shape').hidden = $('capture').hidden = false; $('laser').setAttribute('aria-pressed', String(on)); draw(); }
      } catch { if (!mine) clearInterval(timer); } // not the owner: leave it be
      busy = false;
    }
    /* Rays by request. A document laser/ask, { id, rays: [up to 40] }, is answered in laser/answer, { id, hits: [one to a ray, in order] }, while the page is open.
       A ray is { down: [x, z] } or { down: [x, height, z] } to start below a roof, { from: [x, height, z], to: [x, height, z] } to learn whether the way is clear,
       { from, look: [x, y, z] }, or { view: [across, up] } from the drone, each -1 to 1 over the screen, 0 in the middle; with eye: true, over the observer's picture instead. */
    const point = v => { if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) throw new Error('A point is [x, height, z].'); return new THREE.Vector3(...v); };
    function cast(q) {
      try {
        if (q.down) { const d = q.down.length === 2 ? [q.down[0], 400, q.down[1]] : q.down; ray.origin.copy(point(d)); ray.direction.set(0, -1, 0); return shoot(2600); }
        if (q.view) { if (q.view.length !== 2 || !q.view.every(Number.isFinite)) throw new Error('A view is [across, up].'); if (q.eye) return posed(eyeFor(q), () => cast({ view: q.view })); camera.updateMatrixWorld(); ray.origin.copy(camera.position); ray.direction.set(q.view[0], q.view[1], 0.5).unproject(camera).sub(camera.position).normalize(); return shoot(2600); }
        ray.origin.copy(point(q.from));
        if (q.look) { ray.direction.copy(point(q.look)).normalize(); if (!ray.direction.lengthSq()) throw new Error('That looks nowhere.'); return shoot(2600); }
        ray.direction.copy(point(q.to)).sub(ray.origin); const long = ray.direction.length(); if (long < 1e-3) throw new Error('Both ends are the same.');
        ray.direction.divideScalar(long); const met = shoot(long - 0.05);
        return met.on === 'sky' ? { clear: true, length: r(long) } : { clear: false, length: r(long), ...met };
      } catch (error) { return { error: error.message }; }
    }
    let answered = null;
    async function answer(snap) {
      const q = snap.exists ? snap.data() : null; if (!q || !Array.isArray(q.rays) || q.id === undefined || document.hidden) return;
      try {
        if (answered === null) { const last = await log.db.doc('laser/answer').get(); answered = last.exists ? last.data().id : ''; } // one from an earlier visit is not answered twice
        if (q.id === answered) return;
        answered = q.id;
        await log.db.doc('laser/answer').set({ id: q.id, time: new Date().toISOString(), hits: q.rays.slice(0, 40).map(one => cast(one ?? {})) });
      } catch (error) { console.warn('The rays could not be answered.', error); }
    }
    const timer = setInterval(save, 1000);
    $('laser').onclick = () => { on = !on; $('laser').setAttribute('aria-pressed', String(on)); try { localStorage.setItem('laser', on ? 'on' : 'off'); } catch { /* only for this visit */ } draw(); };
    return { trace, cast, past(stones, act) { skip = stones; try { return act(); } finally { skip = null; } }, meet(from, to, far) { ray.origin.copy(from); ray.direction.copy(to).normalize(); return shoot(far); }, listen(db) { db.doc('laser/ask').onSnapshot(answer, () => {}); }, dot, aim() { if (mine && !on) { dot.visible = false; return; } if (!mine && found) return; found = trace(); dot.visible = mine && found.on !== 'sky'; if (marks.pending) marks.follow(found.point ?? null); } };
  })();

