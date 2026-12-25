  /* Brushes: scatter, erase, push, resize and clearings. Each shows a ring on the ground at the aim. Nothing is kept until the stroke is let go, and each stroke is one undo step. */
  const brushes = (() => {
    const RAD = Math.PI / 180, MOST = 80, r = v => +v.toFixed(3), { ui } = editor;
    const SHAPES = ['boulder', 'menhir', 'column', 'snapped', 'worn', 'length', 'shard', 'step', 'chipped', 'slab', 'block', 'seat', 'basket'];
    const TALL = { column: 3, snapped: 2.2, worn: 2.2, length: 1.6, shard: 1.8, step: 0.9, chipped: 1.6 };
    const set = Object.assign({ radius: 10, shapes: ['boulder'], density: 0.5, least: 2, most: 4, turn: true, lean: 0, gap: 3, slope: 35, dry: true, push: 'slide' }, editor.kept('brushes', {}));
    const save = () => editor.keep('brushes', set), only = new Set(); // what the eraser is held to, 'f:folder' or 's:id'; nothing: everything
    let using = null, stroke = null, met = null, byMouse = true, alt = false, ticked = 0, shown = 0, lit = 0, where = '';

    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3)), new THREE.LineBasicMaterial({ color: 0x8fd4ff, depthTest: false, transparent: true, toneMapped: false }));
    ring.frustumCulled = false; ring.renderOrder = 20; ring.visible = false; scene.add(ring);
    const wide = () => using === 'clear-plants' ? Math.min(set.radius, 20) : set.radius;
    function place() {
      const p = met?.point, want = Boolean(using && p), key = want ? [p[0], p[2], wide()].map(v => v.toFixed(2)).join() : '';
      if (key === where) return; where = key; ring.visible = want;
      if (want) { const a = ring.geometry.attributes.position; for (let k = 0; k < 64; k++) { const x = p[0] + Math.cos(k / 64 * Math.PI * 2) * wide(), z = p[2] + Math.sin(k / 64 * Math.PI * 2) * wide(); a.setXYZ(k, x, Math.max(island.height(x, z), 0) + 0.15, z); } a.needsUpdate = true; }
      draw();
    }

    const locked = (id, n) => hands.isLocked(id, n);
    const free = s => s.id !== 'risers' && !['book', 'shelter', 'plinth'].includes(s.shape) && !locked(s.id, s.item);
    const under = (p, reach = wide()) => builds.stones.filter(s => free(s) && Math.hypot(s.said.x - p[0], s.said.z - p[2]) <= reach);
    const slope = (x, z) => Math.atan(Math.hypot(island.height(x + 1, z) - island.height(x - 1, z), island.height(x, z + 1) - island.height(x, z - 1)) / 2) / RAD;

    /* Scatter. */
    function strew(p) {
      const list = stroke.parts, gap = set.gap, R = wide(), far = (x, z, o) => Math.hypot(o.x - x, o.z - z) >= gap;
      const near = builds.stones.map(s => s.said).filter(s => Math.hypot(s.x - p[0], s.z - p[2]) < R + gap), mine = list.map(q => ({ x: q.at[0], z: q.at[1] }));
      const want = Math.max(1, Math.round(set.density * (R / Math.max(gap, 1)) ** 2 * 1.6));
      let have = mine.filter(o => Math.hypot(o.x - p[0], o.z - p[2]) <= R).length, added = 0;
      for (let k = 0; k < 40 && have < want && added < 6 && set.shapes.length; k++) {
        if (list.length >= MOST) { if (!stroke.full) hands.say(`That stroke is full: ${MOST} pieces. Let go to keep it.`); stroke.full = true; return; }
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d;
        if (set.dry && island.height(x, z) < 0.3 || slope(x, z) > set.slope || !near.every(o => far(x, z, o)) || !mine.every(o => far(x, z, o))) continue;
        const shape = set.shapes[Math.floor(Math.random() * set.shapes.length)];
        if (builds.stones.filter(s => s.shape === shape).length + list.filter(q => q.shape === shape).length >= 600) { hands.say(`The island can't hold more of ${shape}.`); continue; }
        const size = r(Math.min(set.least, set.most) + Math.random() * Math.abs(set.most - set.least));
        list.push({ shape, how: 'one', at: [r(x), r(z)], size, face: set.turn ? Math.round(Math.random() * 360) : 0, lean: r((Math.random() * 2 - 1) * set.lean), loose: 0, seed: `${stroke.seed}.${list.length}`, ...(TALL[shape] ? { tall: r(size * TALL[shape]) } : {}) });
        mine.push({ x, z }); have++; added++; stroke.dirty = true;
      }
    }

    /* Push and resize work on copies of the pieces, shown pale. */
    const copyOf = s => { const key = s.id + '/' + s.item; return stroke.copies.get(key) ?? stroke.copies.set(key, { id: s.id, n: s.item, said: s.said, x: s.said.x, z: s.said.z, k: 1 }).get(key); };
    const yOf = q => q.said.y + island.height(q.x, q.z) - island.height(q.said.x, q.said.z);
    function shape(q) {
      const s = q.said, tall = s.thick ?? s.tall, rec = { shape: s.shape, how: 'one', at: [q.x, q.z], size: s.size * q.k, face: -s.turn / RAD, lean: (s.lean || 0) / RAD, loose: 0, seed: q.id, ...(tall ? { tall: tall * q.k } : {}), ...(s.deep ? { deep: s.deep * q.k } : {}), ...(s.color ? { color: s.color } : {}) };
      rec.lift = yOf(q) - layOut(rec, island.height)[0].y; return rec;
    }
    function shift(p, dt) {
      const R = wide(), from = stroke.last ?? p, dx = p[0] - from[0], dz = p[2] - from[2]; stroke.last = [...p];
      const at = using === 'push' && set.push === 'slide' ? from : p, seen = new Set();
      for (const q of stroke.copies.values()) if (Math.hypot(q.x - at[0], q.z - at[2]) <= R) seen.add(q);
      for (const s of under(at)) if (!stroke.copies.has(s.id + '/' + s.item)) seen.add(copyOf(s));
      for (const q of seen) {
        const d = Math.hypot(q.x - at[0], q.z - at[2]), weight = 1 - 0.6 * (d / R) ** 2;
        if (using === 'resize-brush') { q.k = clamp(q.k * Math.exp((alt ? -0.8 : 0.8) * weight * dt), 0.3 / q.said.size, Math.max(40 / q.said.size, 1)); stroke.dirty = true; }
        else if (set.push === 'slide') { if (dx || dz) { q.x += dx * weight; q.z += dz * weight; stroke.dirty = true; } }
        else if (d > 0.1) { const t = set.push === 'gather' ? -Math.min(dt * 1.2, 0.5) * Math.min(1, d / 2) : dt * 0.9 * weight; q.x += (q.x - p[0]) * t; q.z += (q.z - p[2]) * t; stroke.dirty = true; }
      }
    }

    /* Erase. */
    const allowed = s => !only.size || only.has('s:' + s.id) || only.has('f:' + builds.recipes.get(s.id)?.folder);
    const without = gone => [...gone].map(([id, ns]) => {
      const recipe = structuredClone(builds.recipes.get(id)), left = [...builds.stones, ...builds.hidden].some(s => s.id === id && !ns.has(s.item));
      return [id, left ? { ...recipe, without: [...new Set([...(recipe.without ?? []), ...ns])] } : { ...recipe, gone: true }];
    });
    function rub(p, now) {
      for (const s of under(p)) if (allowed(s)) { const ns = stroke.gone.get(s.id) ?? stroke.gone.set(s.id, new Set()).get(s.id); if (!ns.has(s.item)) { ns.add(s.item); stroke.dirty = true; } }
      if (stroke.dirty && now - lit > 300) { lit = now; stroke.dirty = false; const leads = [...stroke.gone].flatMap(([id, ns]) => [...ns].map(n => ({ id, n }))); hands.pick({ leads, whole: false }); hands.say(`${leads.length} to take away.`); }
    }

    /* Clearings: round places where nothing grows. */
    const holds = rec => rec.shape === 'clearing' || rec.parts?.some(q => q.shape === 'clearing');
    function clearings() {
      const out = [];
      for (const [id, rec] of builds.recipes) if (holds(rec)) for (const s of layOut({ ...rec, id }, island.height)) if (s.shape === 'clearing' && (!rec.only || rec.only.includes(s.n))) out.push({ id, n: s.n, name: rec.name || id, x: s.x + (rec.shift?.[s.n]?.x || 0), z: s.z + (rec.shift?.[s.n]?.z || 0), size: s.size * (rec.shift?.[s.n]?.size || 1) });
      return out;
    }
    const keepUp = (entries, title, after) => Promise.resolve(hands.edit(entries, title)).then(() => { after?.(); box.refresh(); }).catch(error => hands.say(error.message));
    function unclear(c) {
      if (locked(c.id, c.n)) return hands.say('That clearing is locked.');
      const rec = structuredClone(builds.recipes.get(c.id)), left = clearings().some(o => o.id === c.id && o.n !== c.n) || builds.stones.some(s => s.id === c.id);
      keepUp([[c.id, left ? { ...rec, without: [...(rec.without ?? []), c.n] } : { ...rec, gone: true }]], 'Remove clearing');
    }
    function clearAt(p) {
      const all = clearings(), here = all.filter(c => Math.hypot(c.x - p[0], c.z - p[2]) <= c.size / 2).sort((a, b) => a.size - b.size)[0];
      if (here) return unclear(here);
      if (all.length >= 12) return hands.say('All 12 clearings are in use. Remove one first.');
      const id = hands.unused('clearing');
      keepUp([[id, { shape: 'clearing', how: 'one', at: [r(p[0]), r(p[2])], size: r(wide() * 2), loose: 0, seed: id, name: 'Clearing', folder: 'Clearings' }]], 'Clear plants', () => hands.say(`Cleared. ${11 - all.length} of 12 left.`));
    }

    /* The stroke. */
    function step(now, dt) {
      const p = met?.point; if (!stroke || !p) return;
      if (using === 'scatter') strew(p); else if (using === 'erase') rub(p, now); else shift(p, dt);
      if (stroke.dirty && using !== 'erase' && now - shown > 125) { shown = now; stroke.dirty = false; hands.ghost(using === 'scatter' ? [{ how: 'one', parts: stroke.parts }] : [...stroke.copies.values()].map(shape)); }
    }
    function finish() {
      const done = stroke; stroke = null; if (!done) return; const fail = error => hands.say(error.message);
      if (using === 'scatter') {
        hands.ghost(null); if (!done.parts.length) return;
        keepUp([[done.seed, { how: 'one', parts: done.parts, seed: done.seed, name: 'Painted stones', folder: 'Painted' }]], 'Scatter stones', () => hands.say(`${done.parts.length} strewn.`));
      } else if (using === 'erase') {
        if (!done.gone.size) return; hands.choose(null); keepUp(without(done.gone), 'Erase', () => hands.say('Taken away. Undo brings them back.'));
      } else if (using === 'push' || using === 'resize-brush') {
        hands.ghost(null);
        const list = [...done.copies.values()].filter(q => q.k !== 1 || q.x !== q.said.x || q.z !== q.said.z).map(q => ({ id: q.id, n: q.n, x: q.x, y: yOf(q), z: q.z, size: q.said.size * q.k }));
        if (list.length) Promise.resolve(hands.transform(list, using === 'push' ? 'Push' : 'Resize')).catch(fail);
      }
    }
    const note = (m, e) => { met = m; byMouse = e.pointerType === 'mouse'; alt = e.altKey; };
    const tool = (id, title, icon, hint) => editor.addTool({
      id, title, icon, hint,
      enter() { using = id; where = ''; met = hands.aim(); place(); box.refresh(); },
      leave() { finish(); using = null; place(); box.refresh(); },
      down(m, e) {
        note(m, e); place(); if (!m.point) return true;
        if (id === 'clear-plants') { clearAt(m.point); return true; }
        stroke = { parts: [], copies: new Map(), gone: new Map(), seed: hands.unused('painted'), dirty: false }; step(performance.now(), 0.05); draw(); return true;
      },
      drag(m, e) { note(m, e); place(); },
      up(m, e) { note(m, e); finish(); },
      frame() {
        const now = performance.now(), dt = Math.min((now - ticked) / 1000, 0.1); if (now - ticked < 33) { if (stroke) draw(); return; } ticked = now;
        if (byMouse) met = hands.aim(); place(); if (stroke) { step(now, dt); draw(); }
      },
    });

    const TOOLS = [['scatter', 'Scatter stones', '✎', 'KeyP', 'Hold and look around to strew stones.'], ['erase', 'Erase', '⌫', 'KeyX', 'Hold and look around to take pieces away.'], ['push', 'Push', '⇥', 'KeyJ', 'Hold and look around to push pieces.'], ['resize-brush', 'Resize brush', '⤢', 'KeyK', 'Hold to make pieces larger; with Alt, smaller.'], ['clear-plants', 'Clear plants', '○', [], 'Press to clear plants; press inside a clearing to remove it.']];
    const toggle = id => editor.use(editor.tool?.id === id ? null : id);
    for (const [id, title, icon, key, hint] of TOOLS) { tool(id, title, icon, hint); editor.command({ id: 'brush.' + id, title, group: 'Brushes', keys: key, run: () => toggle(id) }); }
    const size = k => { set.radius = r(clamp(set.radius * k, 1, 40)); save(); where = ''; place(); radius?.put(set.radius); };
    editor.command({ id: 'brush.smaller', title: 'Smaller brush', group: 'Brushes', keys: 'Comma', repeats: true, enabled: () => Boolean(using), run: () => size(1 / 1.15) });
    editor.command({ id: 'brush.larger', title: 'Larger brush', group: 'Brushes', keys: 'Period', repeats: true, enabled: () => Boolean(using), run: () => size(1.15) });

    /* The panel. */
    let radius = null, groups = {}, buttons = [], from = null, list = null, left = null, listed = '', sets = '';
    const slide = (label, key, min, max, step_) => ui.slider(label, set[key], v => { set[key] = v; save(); }, { min, max, step: step_ });
    const box = editor.panel({
      id: 'paint', title: 'Brushes', icon: '✎', side: 'left', order: 40,
      build(el) {
        buttons = TOOLS.map(([id, title, icon]) => { const b = ui.button(icon + ' ' + title, () => toggle(id)); b.dataset.brush = id; return b; });
        radius = ui.slider('Ring', set.radius, v => { set.radius = v; save(); where = ''; place(); }, { min: 1, max: 40, step: 0.5 });
        groups.scatter = ui.group('Scatter', ui.row(...SHAPES.map(name => ui.toggle(name, set.shapes.includes(name), on => { set.shapes = SHAPES.filter(s => s === name ? on : set.shapes.includes(s)); save(); }))),
          slide('Density', 'density', 0.05, 1, 0.05), slide('Smallest', 'least', 0.5, 20, 0.1), slide('Largest', 'most', 0.5, 20, 0.1), slide('Least apart', 'gap', 0.5, 30, 0.5), slide('Lean', 'lean', 0, 45, 1), slide('Slopes under', 'slope', 5, 90, 1),
          ui.toggle('Random turn', set.turn, v => { set.turn = v; save(); }), ui.toggle('Stay above water', set.dry, v => { set.dry = v; save(); }));
        from = ui.row(); groups.erase = ui.group('Erase only from', from, ui.note('With none ticked: everything not locked.'));
        groups.push = ui.group('Push', ui.select('It', set.push, [['slide', 'slides them along'], ['gather', 'gathers them'], ['spread', 'spreads them']], v => { set.push = v; save(); }));
        left = ui.note(''); list = ui.el('div'); groups['clear-plants'] = ui.group('Clearings', left, list);
        el.append(ui.row(...buttons), radius, ...Object.values(groups));
      },
      refresh() {
        if (!list) return; radius.put(set.radius);
        for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.brush === using));
        if (stroke) return;
        const folders = new Set(), count = new Map(); for (const s of builds.stones) if (free(s)) { count.set(s.id, (count.get(s.id) ?? 0) + 1); const f = builds.recipes.get(s.id)?.folder; if (f) folders.add(f); }
        const options = [...[...folders].sort().map(f => ['f:' + f, '▸ ' + f]), ...[...count].filter(q => q[1] > 1).map(([id]) => ['s:' + id, hands.titled(id)])];
        if (JSON.stringify(options) !== sets) { sets = JSON.stringify(options); for (const key of only) if (!options.some(o => o[0] === key)) only.delete(key); from.replaceChildren(...options.map(([key, name]) => ui.toggle(name, only.has(key), on => { if (on) only.add(key); else only.delete(key); }))); }
        const all = clearings(), now = JSON.stringify(all);
        left.textContent = `${Math.max(12 - all.length, 0)} of 12 left.`;
        if (now !== listed) { listed = now; list.replaceChildren(...all.map(c => ui.row(ui.el('span', '', `${c.name}, ${r(c.size / METER)} m`), ui.button('Go to', () => tree.goTo({ x: c.x, y: island.height(c.x, c.z), z: c.z, wide: Math.max(c.size / 2, 3) })), ui.button('Delete', () => unclear(c))))); }
      },
    });
    return { panel: box };
  })();
