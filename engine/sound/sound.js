  /* What the island sounds like: rain and surf, as one slow bed (aural/ambience.js, worked out in the test room).
     The rain takes its tone from the ground in earshot: some fifty spots about the head are looked at over and over, a few each time, to see what the rain falls on there. The surf keeps time with the foam that the water draws.
     Browsers allow no sound before a tap, so it waits for the Sound button, and on later visits for the first touch. */
  const sound = (() => {
    const RINGS = [1.5, 3.5, 8, 18, 40], WAYS = 10, LOUD = { stone: 1, leaves: 0.7, sand: 0.35, water: 0.8, roof: 0.45 }, KIND = Object.keys(LOUD); // metres about the head; how loud rain is on each
    const spots = RINGS.flatMap((r, i) => Array.from({ length: WAYS }, (_, k) => { const a = (k + i * 0.38) / WAYS * Math.PI * 2; return { x: Math.sin(a), z: -Math.cos(a), r, of: 'stone', high: 1.6, eased: null }; }));
    const heard = [...KIND, 'surf'].map(of => ({ of, loud: 0, way: [0, 0, 0] })), by = Object.fromEntries(heard.map(v => [v.of, v])), eye = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3(), head = [0, 0, 0];
    let ctx = null, out = null, bed = null, edge = [], turn = 0, owed = 0, on = false, loud = 1, making = null;
    const api = { get on() { return on; }, heard, get bed() { return bed; }, get ctx() { return ctx; } };

    // The water's edge all the way round, in metres, a point every two or so.
    function shoreline() { const list = []; for (let k = 0; k < 180; k++) { const a = k / 180 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let far = HALF - 10, near = 150; if (island.offshore(c * far, s * far) < 0 || island.offshore(c * near, s * near) > 0) continue; for (let n = 0; n < 12; n++) { const mid = (far + near) / 2; if (island.offshore(c * mid, s * mid) > 0) far = mid; else near = mid; } list.push([c * near / METER, 0, s * near / METER]); } return list; }
    const beat = spot => time / LOOP * 16 + (1.3 + spot[0] * METER * 0.013 - spot[2] * METER * 0.017) / (Math.PI * 2) + 0.2; // the shore's own breath, as in waterFragment

    // The sounds are worked out beside the page, not in it, so nothing stutters meanwhile.
    const TAKES = [['stone', 2], ['leaves', 2], ['sand', 2], ['water', 2], ['roof', 1], ['air', 2], ['roll', 1], ['foam', 1]];
    function make(rate) {
      const each = (kit, of) => of === 'roll' || of === 'foam' ? kit.water(of, rate) : kit.wash(of, rate), list = TAKES.flatMap(([of, n]) => Array(n).fill(of)), done = {}, keep = (of, d) => { const b = ctx.createBuffer(1, d.length, rate); b.getChannelData(0).set(d); (done[of] ??= []).push(b); };
      const here = async () => { const kit = soundKit(); for (const k in done) delete done[k]; for (const of of list) { keep(of, each(kit, of)); await new Promise(r => setTimeout(r, 30)); } return done; };
      return new Promise((yes, no) => {
        const url = URL.createObjectURL(new Blob([`const kit = (${soundKit})(), rate = ${rate}, each = ${each}; for (const of of ${JSON.stringify(list)}) { const d = each(kit, of); postMessage([of, d], [d.buffer]); }`], { type: 'text/javascript' })), w = new Worker(url); let left = list.length;
        w.onmessage = e => { keep(...e.data); if (!--left) { w.terminate(); URL.revokeObjectURL(url); yes(done); } }; w.onerror = e => { w.terminate(); no(e); };
      }).catch(here);
    }
    async function start() {
      if (!ctx) {
        try { navigator.audioSession.type = 'playback'; } catch { /* only some phones have it: heard even when set to silent */ }
        ctx = new (window.AudioContext ?? window.webkitAudioContext)(); const guard = ctx.createDynamicsCompressor(); Object.entries({ threshold: -9, knee: 6, ratio: 14, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { guard[k].value = v; }); guard.connect(ctx.destination); // only catches peaks
        out = ctx.createGain(); out.gain.value = 0; out.connect(guard);
      }
      const awake = ctx.resume(); making ??= make(ctx.sampleRate).then(takes => { edge = shoreline(); bed = kitOf.makeAmbience(ctx, out, takes, edge, beat); }); await making; await awake; level();
    }
    const kitOf = soundKit(), level = () => out?.gain.setTargetAtTime(on ? 0.6 * loud ** 2 : 0, ctx.currentTime, 0.4);
    const awake = () => { if (ctx) if (on && !paused && !document.hidden) ctx.resume(); else ctx.suspend(); };

    function look(s) { // what the rain falls on at one spot, and how far below the head that is
      const x = (head[0] + s.x * s.r) * METER, z = (head[2] + s.z * s.r) * METER, y = island.height(x, z), top = y < -0.3 ? Math.max(footing.floor(x, z, 1e9), 0) : footing.floor(x, z, 1e9); let of = 'water';
      if (y > -0.3 || top > 0.3) { const t = island.turf?.(x, z) ?? 1; of = top > y + 0.5 || t < 0.25 ? 'stone' : t < 0.6 ? 'sand' : 'leaves'; }
      s.of = of; s.high = Math.max(head[1] - top / METER, 0.8);
    }
    function listen(dt) {
      for (let n = 0; n < 8; n++) look(spots[turn = (turn + 1) % spots.length]);
      const x = head[0] * METER, y = head[1] * METER, z = head[2] * METER; let under = 0, roof = null;
      for (const s of builds.stones) if (s.shape === 'shelter') { const m = s.m, wide = m.size * 0.9, d = Math.hypot(m.x - x, m.z - z), high = m.y + m.tall; if (y > m.y - 2 && y < high) { const u = clamp((wide - d) / (METER * 0.8) + 0.5, 0, 1); if (u > under) { under = u; roof = { x: m.x / METER, z: m.z / METER, r: wide / METER }; } } }
      const goal = {}; for (const v of heard) goal[v.of] = [0, 0, 0, 0];
      for (const s of spots) { const w = LOUD[s.of] * s.r * s.r / (s.r * s.r + s.high * s.high) / spots.length * (roof && Math.hypot(head[0] + s.x * s.r - roof.x, head[2] + s.z * s.r - roof.z) < roof.r ? 1 - under : 1), g = goal[s.of]; g[0] += w; g[1] += s.x * w; g[2] -= 0.3 * w; g[3] += s.z * w; }
      if (under) goal.roof = [LOUD.roof * under * 0.6, 0, LOUD.roof * under * 0.6, 0];
      let far = 1e9; for (const p of edge) far = Math.min(far, Math.hypot(p[0] - head[0], p[2] - head[2])); far = Math.hypot(far, Math.max(head[1] - 1.6, 0)); goal.surf = [0.9 / (1 + far / 8), 0, 0, 0];
      const ease = 1 - Math.exp(-dt * 2.5); for (const v of heard) { const g = goal[v.of]; v.loud += (g[0] - v.loud) * ease; for (let k = 0; k < 3; k++) v.way[k] += ((g[0] ? g[k + 1] / g[0] : 0) - v.way[k]) * ease; }
    }
    // Every frame, from where the head is; the sound itself is steered twenty times a second.
    api.frame = dt => {
      if (!bed || !on) return; owed += dt; if (owed < 0.05) return; dt = owed; owed = 0;
      camera.getWorldPosition(eye); camera.getWorldDirection(ahead); up.set(0, 1, 0).applyQuaternion(camera.quaternion); head[0] = eye.x / METER; head[1] = eye.y / METER; head[2] = eye.z / METER;
      const L = ctx.listener, now = ctx.currentTime; if (L.positionX) [['positionX', head[0]], ['positionY', head[1]], ['positionZ', head[2]], ['forwardX', ahead.x], ['forwardY', ahead.y], ['forwardZ', ahead.z], ['upX', up.x], ['upY', up.y], ['upZ', up.z]].forEach(([k, v]) => L[k].setTargetAtTime(v, now, 0.05)); else { L.setPosition(...head); L.setOrientation(ahead.x, ahead.y, ahead.z, up.x, up.y, up.z); }
      listen(dt); bed.play(heard, head, dt);
    };
    api.rest = () => awake();
    document.addEventListener('visibilitychange', awake);

    const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* only for this visit */ } }, says = () => { $('loudsays').textContent = Math.round(loud * 100) + '%'; };
    api.set = async yes => {
      on = yes; const b = $('sound'); b.setAttribute('aria-pressed', String(yes)); $('loudrow').hidden = !yes; keep('sound', yes ? 1 : 0); window.removeEventListener('pointerup', first, true); window.removeEventListener('keydown', first, true);
      if (!yes) { level(); setTimeout(awake, 1500); return; }
      if (!bed) b.textContent = 'Making sound…'; try { await start(); awake(); } catch (e) { console.warn('No sound here.', e); making = null; on = false; b.setAttribute('aria-pressed', 'false'); $('loudrow').hidden = true; } b.textContent = 'Sound'; draw();
    };
    const first = e => { if (!e.target.closest?.('#sound')) api.set(true); };
    $('sound').onclick = () => api.set(!on);
    $('loud').oninput = () => { loud = $('loud').value / 100; says(); level(); keep('loud', loud); };
    try { const v = localStorage.getItem('loud'); if (v !== null && +v >= 0 && +v <= 1.5) loud = +v; if (localStorage.getItem('sound') === '1') { window.addEventListener('pointerup', first, true); window.addEventListener('keydown', first, true); } } catch { /* begin silent */ }
    $('loud').value = Math.round(loud * 100); says();
    return api;
  })();

