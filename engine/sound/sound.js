  /* Tells the island's physics (physics.js) what is going on around our head, twenty times a second: what the rain falls on, where the sea breaks, which plants the wind is in,
     which stones are on the move. The physics makes the sound itself, live, on the browser's audio thread.
     Browsers allow no sound before a tap, so it waits for the Sound button, and on later visits for the first touch. */
  const sound = (() => {
    const KIND = { stone: 0, leaves: 1, sand: 2, water: 3 }, LOUD = [1, 0.7, 0.35, 0.8], compass = (x, z) => Math.atan2(x, -z);
    const spots = [1.5, 3.5, 8, 18, 40].flatMap((r, i) => Array.from({ length: 18 }, (_, k) => { const way = k * 5 + i, a = way / 45 * Math.PI; return { x: Math.sin(a), z: -Math.cos(a), way, r, of: 'stone', high: 1.6 }; })); // ninety, metres about the head, one to each way that the physics hears along
    const KINDS = [[0.0045, 0.0016, 0.5], [0.003, 0.0012, 0.8], [0.0050, 0.0021, 0.4], [0.0024, 0.0013, 0.9], [0.0018, 0.0009, 1]]; // widths of its stems and its leaves, and how freely it stands: bush, fern, reed, rush, dune grass
    const eye = new THREE.Vector3(), was = new THREE.Vector3(), head = [0, 0, 0], api = { get on() { return on; }, get ctx() { return ctx; }, get ready() { return ready; }, said: null, load: null, mix: {}, shown: null, facing: () => facing(),
      blend(mix) { Object.assign(api.mix, mix); if (ready) tell_({ mix }); }, watch(show) { api.shown = show; if (ready) tell_({ watch: !!show }); } }; // for the balance tool
    let ctx = null, out = null, tell_ = null, ready = false, starting = null, edge = null, rocks = null, nooks = null, turn = 0, owed = 0, on = false, loud = 1, air = 0, green = [], greenAt = 0, steps = 0, aloft = false, sinkFast = 0, beats = time, fresh = true;

    // The water's edge all the way round, in metres, a point every two or so.
    function shoreline() { const list = []; for (let k = 0; k < 180; k++) { const a = k / 180 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let far = HALF - 10, near = 150; if (island.offshore(c * far, s * far) < 0 || island.offshore(c * near, s * near) > 0) continue; for (let n = 0; n < 12; n++) { const mid = (far + near) / 2; if (island.offshore(c * mid, s * mid) > 0) far = mid; else near = mid; } list.push([c * near / METER, s * near / METER]); } return list; }
    const beat = ([x, z]) => time / LOOP * 16 + (1.3 + x * METER * 0.013 - z * METER * 0.017) / (Math.PI * 2) + 0.2; // the shore's own breath, as in waterFragment
    function survey() {
      edge = shoreline(); const luck = m => { const n = Math.sin(m.x * 12.99 + m.z * 78.23) * 43758.55; return n - Math.floor(n); };
      rocks = island.monoliths.filter(m => m.sea && island.height(m.x, m.z) < -0.5).map((m, i) => ({ who: 'r' + i, x: m.x / METER, z: m.z / METER }));
      nooks = [...island.groups.filter(g => !g.sea), ...builds.stones.filter(s => s.shape === 'shelter').map(s => s.m)].map((m, i) => { const deep = 0.28 + 0.5 * luck(m); return { x: m.x / METER, z: m.z / METER, who: 'n' + i, deep, wide: 0.42 * (2.6 + 2.4 * luck({ x: m.z, z: m.x })) / (343 / 4 / (deep + 0.02)) }; }); // cracks between columns, each with the wind that makes it speak
    }

    async function start() {
      if (!ctx) {
        try { navigator.audioSession.type = 'playback'; } catch { /* only some phones have it: heard even when set to silent */ }
        ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'balanced' }); const guard = ctx.createDynamicsCompressor(); Object.entries({ threshold: -3, knee: 3, ratio: 14, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { guard[k].value = v; }); guard.connect(ctx.destination); // only catches peaks
        out = ctx.createGain(); out.gain.value = 0; out.connect(guard);
      }
      const awake = ctx.resume(); starting ??= engine(); await starting; await awake; level();
    }
    async function engine() {
      survey(); let node;
      try {
        // It watches how long its own work takes, and on a slow machine lets fewer things ring at once.
        const url = URL.createObjectURL(new Blob([`const make = ${islandPhysics}; registerProcessor('island', class extends AudioWorkletProcessor {
          constructor() { super(); this.sea = make(sampleRate); this.took = 0; this.done = 0; this.port.onmessage = e => this.sea.hear(e.data); }
          process(_, [o]) { const t = Date.now(); this.sea.run(o[0], o[1] ?? o[0]); const heat = this.sea.heard(); if (heat) this.port.postMessage({ heat }); this.took += Date.now() - t; this.done += o[0].length;
            if (this.done > sampleRate * 2) { const load = this.took / this.done * sampleRate / 1000; this.sea.most = this.sea.most * (load > 0.45 ? 0.7 : load < 0.25 ? 1.15 : 1); this.port.postMessage({ load, live: this.sea.live, most: this.sea.most }); this.took = this.done = 0; }
            return true; } });`], { type: 'text/javascript' }));
        await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
        node = new AudioWorkletNode(ctx, 'island', { numberOfInputs: 0, outputChannelCount: [2] }); node.port.onmessage = e => { if (e.data.heat) api.shown?.(e.data.heat); else api.load = e.data; }; tell_ = m => node.port.postMessage(m); api.how = 'audio thread';
      } catch (e) { // The page around us may not allow the audio thread. Then the same physics runs in a worker, an eighth of a second ahead, and never holds up the picture.
        // Each slice is booked on the audio clock the moment it is made, so a slow frame can't break it.
        console.info('The sound runs in a worker here.', e?.message); const many = 2048, long = many / ctx.sampleRate; let next = 0, asked = 0, lead = 0.14; node = ctx.createGain();
        const worker = new Worker(URL.createObjectURL(new Blob([`const sea = (${islandPhysics})(${ctx.sampleRate}); onmessage = e => { if (e.data !== 1) return sea.hear(e.data); const t = Date.now(), L = new Float32Array(${many}), R = new Float32Array(${many}); sea.run(L, R); const load = (Date.now() - t) / ${many} * ${ctx.sampleRate} / 1000; sea.most = load > 0.5 ? sea.most * 0.8 : sea.most + 2; postMessage([L, R, load, sea.heard()], [L.buffer, R.buffer]); };`], { type: 'text/javascript' })));
        const fill = () => { while (Math.max(next - ctx.currentTime, 0) + asked * long < lead) { asked++; worker.postMessage(1); } };
        worker.onmessage = ({ data }) => {
          asked--; api.load = { load: data[2] }; if (data[3]) api.shown?.(data[3]); const now = ctx.currentTime, slice = ctx.createBuffer(2, many, ctx.sampleRate), play = ctx.createBufferSource(); slice.copyToChannel(data[0], 0); slice.copyToChannel(data[1], 1);
          if (next < now) { if (next) { api.gaps = (api.gaps ?? 0) + 1; lead = Math.min(lead * 1.3, 0.9); } next = now + 0.02; } // it ran dry: keep further ahead from now on
          play.buffer = slice; play.connect(node); play.onended = () => { play.disconnect(); fill(); }; play.start(next); next += long; fill();
        };
        worker.onerror = () => console.warn('No sound here.'); tell_ = m => { worker.postMessage(m); fill(); }; fill(); api.how = 'worker';
      }
      node.connect(out); api.node = node; ready = true; tell_({ mix: api.mix }); tell_({ watch: !!api.shown });
    }
    const level = () => out?.gain.setTargetAtTime(on ? 2.1 * loud ** 2 : 0, ctx.currentTime, 0.4);
    const awake = () => { if (ctx) if (on && !paused && !document.hidden) ctx.resume(); else ctx.suspend(); };

    const under = (x, z) => { const y = island.height(x, z), top = y < -0.3 ? Math.max(footing.floor(x, z, 1e9), 0) : footing.floor(x, z, 1e9); let of = 'water'; if (y > -0.3 || top > 0.3) { const t = island.turf?.(x, z) ?? 1; of = top > y + 0.5 || t < 0.25 ? 'stone' : t < 0.6 ? 'sand' : 'leaves'; } return { of, top }; };
    function look(s) { const { of, top } = under((head[0] + s.x * s.r) * METER, (head[2] + s.z * s.r) * METER); s.of = of; s.high = Math.max(head[1] - top / METER, 0.8); }
    const closest = (list, n, reach) => { const near = []; for (const m of list) { const x = m.x - head[0], z = m.z - head[2], d = Math.hypot(x, z); if (d < reach) near.push({ m, at: compass(x, z), far: Math.hypot(Math.max(d - 1.2, 0.5), Math.max(head[1] - 4, 0)) }); } near.sort((a, b) => a.far - b.far); const end = Math.min(near[n]?.far ?? reach, reach); return near.slice(0, n).map(m => ({ ...m, edge: clamp((1 - m.far / end) * 4, 0, 1) })); }; // each has faded to nothing by the time another takes its place
    function greenery() { // the plants in each of twelve ways, near ones counting most, so that passing one moves the sound smoothly
      const x = head[0] * METER, z = head[2] * METER, reach = 14 * METER, ways = Array.from({ length: 12 }, (_, i) => ({ who: 'p' + i, sum: 0, x: 0, z: 0, stem: 0, leaf: 0, reeds: 0 })); eye.set(x, head[1] * METER, z);
      for (const bed of beds.values()) if (bed.box.distanceToPoint(eye) < reach) for (const p of bed.plants) {
        if (p.gone || p.kind === 5) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz, p.y + 3 - eye.y); if (d > reach) continue; const [stem, leaf, free] = KINDS[p.kind], m = d / METER, edge = 1 - d / reach, power = free * free / (1 + m * m / 4) * edge, a = compass(dx, dz) / Math.PI * 6 + 12, i = Math.floor(a), u = a - i;
        for (const [k, part] of [[i % 12, 1 - u], [(i + 1) % 12, u]]) { const w = ways[k], q = power * part; w.sum += q; w.stem += q * Math.log(stem); w.leaf += q * Math.log(leaf); if (p.kind === 2) w.reeds += q; }
      }
      return ways.map((w, i) => w.sum > 1e-4 ? { who: w.who, at: i / 6 * Math.PI, far: 1, many: Math.min(0.4 * Math.sqrt(w.sum), 1.6), stem: Math.exp(w.stem / w.sum), leaf: Math.exp(w.leaf / w.sum), reeds: w.reeds / w.sum } : null).filter(Boolean);
    }
    const facing = () => Math.atan2(camera.matrixWorld.elements[2], camera.matrixWorld.elements[0]);
    function listen(dt) {
      for (let n = 0; n < 14; n++) look(spots[turn = (turn + 1) % spots.length]);
      const x = head[0] * METER, y = head[1] * METER, z = head[2] * METER; let cover = 0, roof = null;
      for (const s of builds.stones) if (s.shape === 'shelter') { const m = s.m, wide = m.size * 0.9, d = Math.hypot(m.x - x, m.z - z), high = m.y + m.tall; if (y > m.y - 2 && y < high) { const u = clamp((wide - d) / (METER * 2.4) + 0.5, 0, 1); if (u > cover) { cover = u; roof = { x: m.x / METER, z: m.z / METER, r: wide / METER }; } } }
      const said = { yaw: facing(), high: Math.max(head[1] - Math.max(island.height(x, z), 0) / METER, 0.3), under: cover, deep: y < -1 ? 1 : 0, air,
        spots: spots.map(s => ({ kind: KIND[s.of], way: s.way, r: s.r, high: s.high, loud: 0.335 * LOUD[KIND[s.of]] * s.r / Math.hypot(s.r, s.high) * (roof ? 1 - cover * clamp((roof.r - Math.hypot(head[0] + s.x * s.r - roof.x, head[2] + s.z * s.r - roof.z)) / 1.2 + 0.5, 0, 1) : 1) })) };
      // Each of the 36 pieces of shore: how much of our hearing it fills, round which way, how widely, from how far. The far side of the hill is in its shadow. Summed along it, so walking by moves the sound without a step.
      said.shore = edge.length ? Array.from({ length: 36 }, (_, n) => {
        let all = 0, sx = 0, sz = 0, off = 0; const a = Math.floor(n / 36 * edge.length), b = Math.max(Math.floor((n + 1) / 36 * edge.length), a + 1);
        for (let k = a; k < b; k++) { const p = edge[k], q = edge[(k + 1) % edge.length], dx = (p[0] + q[0]) / 2 - head[0], dz = (p[1] + q[1]) / 2 - head[2], up = Math.max(head[1] - 1.6, 0), dd = dx * dx + dz * dz + up * up, d = Math.sqrt(dd), w = Math.min(Math.hypot(q[0] - p[0], q[1] - p[1]), 6) / (dd + 6) / (1 + dd / 1600); all += w; sx += w * dx / (d + 0.5); sz += w * dz / (d + 0.5); off += w * d; }
        return { at: compass(sx, sz), wide: clamp(Math.sqrt(-2 * Math.log(clamp(Math.hypot(sx, sz) / all, 0.3, 0.999))), 0.22, 1.2), far: off / all, fills: all, p: beat(edge[(a + b) >> 1]) % 1, lasts: LOOP / 16 };
      }) : [];
      said.rocks = closest(rocks, 3, 34).map(({ m, at, far, edge }) => ({ who: m.who, at, far, edge })); said.gaps = closest(nooks, 4, 38).map(({ m, at, far, edge }) => ({ who: m.who, at, far, edge, deep: m.deep, wide: m.wide }));
      const lid = builds.casing, book = lid?.t !== null && builds.stones.find(s => s.id === 'book'), lids = []; // the casing round the book grinds as it opens, higher than a whole column
      if (book) { lid.fast = (lid.fast ?? 0) + (Math.abs(lid.down - (lid.was ?? lid.down)) * 2 / dt - (lid.fast ?? 0)) * 0.4; lid.was = lid.down; lids.push({ who: 'casing', at: compass(book.m.x - x, book.m.z - z), far: Math.hypot(book.m.x - x, book.m.z - z, book.m.y - y) / METER, fast: lid.fast > 5e-4 ? lid.fast : 0, tall: 2 }); }
      said.columns = lids.concat(builds.stones.filter(s => s.id === 'risers' && s.deep).map(s => { const up = s.up * s.deep / METER, fast = Math.abs(up - (s.wasUp ?? up)) / dt; s.wasUp = up; s.fast = (s.fast ?? 0) + (fast - (s.fast ?? 0)) * 0.25; return { who: s.m.x + ' ' + s.m.z, at: compass(s.m.x - x, s.m.z - z), far: Math.hypot(s.m.x - x, s.m.z - z, s.m.y - y) / METER, fast: s.fast > 5e-4 ? s.fast : 0, tall: clamp(s.deep / METER, 2.5, 8) }; })).filter(c => c.fast && c.far < 80).sort((a, b) => a.far - b.far).slice(0, 2);
      if ((greenAt -= dt) < 0) { greenAt = 0.2; green = greenery(); } said.plants = green;
      return said;
    }
    function drips(from, to) { // the roof's drops, each as it is seen to land
      for (const d of builds.falls ?? []) { const x = d.x / METER - head[0], z = d.z / METER - head[2], far = Math.hypot(x, z, head[1] - d.floor / METER); if (far > 16) continue; const a = from / LOOP * d.trips + d.start; let b = to / LOOP * d.trips + d.start; if (b < a) b += d.trips; if (b - a > 0.5) continue; for (let n = Math.floor(a); n <= b; n++) { const lands = n + d.lands - builds.early(n % d.trips, d.start); if (lands > a && lands <= b) tell_({ of: 'drip', at: compass(x, z), far, fell: Math.max(d.fell, 0.3), pool: d.pool, on: 'stone' }); } }
    }
    function feet() {
      const now = Math.floor(foot.stride), pace = Math.hypot(speed.x, speed.z) / METER, hit = hard => tell_({ roll: Math.min(0.78 * Math.max(pace, 1) ** -0.89, 0.6), of: 'step', on: walking && foot.y < -0.3 ? 'water' : under(camera.position.x, camera.position.z).of, hard, left: steps & 1 });
      if (walking) { if (!foot.landed) { aloft = true; sinkFast = Math.max(sinkFast, foot.drop ? 9.8 * foot.drop.t : foot.fall / METER); } else { if (aloft) hit(clamp(sinkFast / 6, 0.35, 1.8)); else if (now !== steps) hit(0.30 + 0.45 * clamp(pace / 7.5, 0, 1)); aloft = false; sinkFast = 0; } } else { aloft = false; sinkFast = 0; }
      steps = now;
    }
    // Every frame, from where the head is; what is around us is told twenty times a second.
    api.frame = dt => {
      if (!ready || !on) { fresh = true; return; } feet(); owed += dt; if (owed < 0.05) { camera.updateMatrixWorld(); tell_({ yaw: facing() }); return; } dt = owed; owed = 0;
      camera.updateMatrixWorld(); camera.getWorldPosition(eye); if (fresh) { was.copy(eye); beats = time; fresh = false; }
      const went = eye.distanceTo(was) / METER / dt; was.copy(eye); if (went < 60) air += (went - air) * Math.min(dt * 8, 1); // a leap from place to place makes no wind
      head[0] = eye.x / METER; head[1] = eye.y / METER; head[2] = eye.z / METER; tell_(api.said = listen(dt)); drips(beats, time); beats = time;
    };
    api.rest = () => awake();
    document.addEventListener('visibilitychange', awake);

    const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* only for this visit */ } }, says = () => { $('loudsays').textContent = Math.round(loud * 100) + '%'; };
    api.set = async yes => {
      on = yes; const b = $('sound'); b.setAttribute('aria-pressed', String(yes)); $('loudrow').hidden = !yes; keep('sound', yes ? 1 : 0); window.removeEventListener('pointerup', first, true); window.removeEventListener('keydown', first, true);
      if (!yes) { level(); setTimeout(awake, 1500); return; }
      try { await start(); awake(); } catch (e) { console.warn('No sound here.', e); starting = null; on = false; b.setAttribute('aria-pressed', 'false'); $('loudrow').hidden = true; } draw();
    };
    const first = e => { if (!e.target.closest?.('#sound')) api.set(true); };
    $('sound').onclick = () => api.set(!on);
    $('loud').oninput = () => { loud = $('loud').value / 100; says(); level(); keep('loud', loud); };
    try { const v = localStorage.getItem('loud'); if (v !== null && +v >= 0 && +v <= 1.5) loud = +v; if (localStorage.getItem('sound') === '1') { window.addEventListener('pointerup', first, true); window.addEventListener('keydown', first, true); } } catch { /* begin silent */ }
    $('loud').value = Math.round(loud * 100); says();
    return api;
  })();
