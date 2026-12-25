  /* The assets browser: tiles with drawn pictures, a tool that places what is chosen, and prefabs saved from the chosen pieces. */
  const assets = (() => {
    const { el, button, row, group, note, slider, toggle, text, quiet } = editor.ui, RAD = Math.PI / 180;
    const one = (cat, name, shape, size, tall) => ({ key: shape + (tall ? ':' + tall : ''), cat, name, shape, size, tall });
    const TILES = [
      one('Stones', 'Stone', 'boulder', 4), one('Stones', 'Big stone', 'boulder', 10), one('Stones', 'Pebble', 'pebble', 1.5),
      one('Columns', 'Column', 'column', 3.3, 12), one('Columns', 'Short column', 'column', 3.3, 5), one('Columns', 'Plain column', 'column', 4),
      ...[['Tower', 'tower'], ['Shed', 'shed'], ['Snapped', 'snapped'], ['Twins', 'twins'], ['Worn', 'worn'], ['Length', 'length'], ['Shard', 'shard'], ['Step', 'step'], ['Chipped', 'chipped']].map(([n, s]) => one('Columns', n, s, 8)),
      one('Carved', 'Standing stone', 'menhir', 10), one('Carved', 'Pillar', 'menhir', 8, 10), one('Carved', 'Slab', 'slab', 6), one('Carved', 'Block', 'block', 4), one('Carved', 'Sitting stone', 'seat', 3), one('Carved', 'Platform stone', 'cap', 19),
      one('Props', 'Basket', 'basket', 2.3),
    ];
    const opts = { turn: false, vary: false, percent: 20, stick: true, grid: true, folder: 'Added', ...editor.kept('assets.options', {}) };
    let prefabs = editor.kept('assets.prefabs', []), recent = editor.kept('assets.recent', []);
    if (!Array.isArray(prefabs)) prefabs = [];
    const savePrefabs = () => editor.keep('assets.prefabs', prefabs), saveOpts = () => { editor.keep('assets.options', opts); dirty = true; };
    const tiles = () => [...TILES, ...prefabs.map(p => ({ key: 'p:' + p.name, cat: 'Prefabs', name: p.name, prefab: p }))];

    /* Placing. */
    let chosen = null, angle = 0, scale = 1, luckTurn = 0, luckSize = 1, dirty = true, shown = null, last = 0, busy = false;
    const roll = () => { luckTurn = Math.round(Math.random() * 360); luckSize = 1 + (Math.random() * 2 - 1) * opts.percent / 100; dirty = true; };
    const round = v => Math.round(v * 1000) / 1000;
    function make(met, id) { // the recipe for what is chosen, standing at what was met
      let [x, y, z] = met.point;
      if (opts.grid && hands.snap.on && hands.snap.move > 0) x = Math.round(x / hands.snap.move) * hands.snap.move, z = Math.round(z / hands.snap.move) * hands.snap.move;
      const onTop = opts.stick && met.on === 'build' && y - island.height(x, z) > 0.3, turn = angle + (opts.turn ? luckTurn : 0), k = scale * (opts.vary ? luckSize : 1);
      const head = { how: 'one', at: [round(x), round(z)], loose: 0, seed: id, name: chosen.name, folder: opts.folder || 'Added' };
      const stand = (recipe, want) => { const raw = layOut(recipe, island.height)[0]; if (raw) { const lift = want - raw.y; if (Math.abs(lift) > 0.02) recipe.lift = round(lift); } return recipe; };
      if (!chosen.prefab) {
        const r = { ...head, shape: chosen.shape, size: round(clamp(chosen.size * k, 0.3, 40)), face: round(turn % 360) };
        if (chosen.tall) r.tall = round(clamp(chosen.tall * k, 0.1, 60));
        return onTop ? stand(r, y) : r;
      }
      const base = onTop ? y : island.height(x, z), cos = Math.cos(turn * RAD), sin = Math.sin(turn * RAD);
      head.parts = chosen.prefab.parts.map((p, n) => {
        const part = { how: 'one', loose: 0, seed: id + '.' + n, shape: p.shape, at: [round(x + (p.dx * cos - p.dz * sin) * k), round(z + (p.dx * sin + p.dz * cos) * k)], size: round(clamp(p.size * k, 0.3, 40)), face: round((p.face + turn) % 360) };
        for (const q of ['tall', 'deep']) if (p[q]) part[q] = round(clamp(p[q] * k, 0.1, 60));
        for (const q of ['lean', 'color', 'clean']) if (p[q]) part[q] = p[q];
        return stand(part, base + p.dy * k);
      });
      return head;
    }
    const newId = () => hands.unused(chosen.prefab ? (chosen.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'prefab') : chosen.shape);
    function show(met) {
      if (!chosen || !met?.point || met.away > 320) { if (shown) { shown = null; hands.ghost(null); draw(); } return; }
      const now = performance.now(), p = met.point;
      if (now - last < 50 || !dirty && shown && shown.on === met.on && Math.hypot(p[0] - shown.p[0], p[1] - shown.p[1], p[2] - shown.p[2]) < 0.25) return;
      last = now; dirty = false; shown = { p: [...p], on: met.on }; hands.ghost(make(met, newId()));
    }
    async function place(met) {
      if (!chosen || busy) return;
      if (!met?.point || met.away > 320) { hands.say('Aim at the ground or a stone, then press.'); return; }
      busy = true;
      try {
        const id = newId(), recipe = make(met, id);
        await hands.edit([[id, recipe]], 'Place ' + chosen.name);
        recent = [chosen.key, ...recent.filter(k => k !== chosen.key)].slice(0, 12); editor.keep('assets.recent', recent);
        roll(); shown = null; if (cat === 'Recent') list();
      } catch (error) { console.warn(error); hands.say(error.message); } finally { busy = false; }
    }
    editor.addTool({ id: 'place', title: 'Place', icon: '＋', hint: 'Press to put it down. R turns it, T makes it larger, Y smaller. Escape ends.',
      enter() { hands.choose(null); dirty = true; shown = null; roll(); },
      leave() { hands.ghost(null); shown = null; mark(); },
      down(met) { place(met); return true; },
      drag(met) { show(met); },
      frame() { show(hands.aim()); },
    });
    function pick(tile) {
      chosen = tile; scale = 1; angle = 0; dirty = true; shown = null;
      if (editor.tool?.id !== 'place') editor.use('place');
      mark(); hands.say('Placing ' + tile.name + '. Press to put it down, Escape to end.');
    }
    const using = () => editor.tool?.id === 'place';
    for (const [id, title, keys, act] of [
      ['turn', 'Turn what is being placed', 'KeyR', () => { angle += hands.snap.turn; }], ['back', 'Turn it the other way', 'Shift+KeyR', () => { angle -= hands.snap.turn; }],
      ['larger', 'Place it larger', 'KeyT', () => { scale = Math.min(scale * 1.12, 8); }], ['smaller', 'Place it smaller', 'KeyY', () => { scale = Math.max(scale / 1.12, 0.12); }],
    ]) editor.command({ id: 'place.' + id, title, group: 'Assets', keys, enabled: using, run() { act(); dirty = true; } });

    /* Prefabs: the chosen pieces, kept relative to their middle and the ground there. */
    function savePrefab(name) {
      const stones = hands.pieces().map(p => builds.stones.find(s => s.id === p.id && s.item === p.n)).filter(s => s && s.id !== 'risers' && !['book', 'shelter', 'plinth', 'stick', 'clearing'].includes(s.shape));
      if (!stones.length) { hands.say('Choose some pieces first, then save them as a prefab.'); return; }
      const xs = stones.map(s => s.said.x), zs = stones.map(s => s.said.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, gy = island.height(cx, cz);
      const parts = stones.map(({ said: s }) => {
        const p = { shape: s.shape, dx: round(s.x - cx), dy: round(s.y - gy), dz: round(s.z - cz), size: round(s.size), face: round(-s.turn / RAD) }, tall = s.shape === 'slab' ? s.thick ?? s.tall : s.tall;
        if (tall) p.tall = round(tall); if (s.deep) p.deep = round(s.deep); if (s.lean) p.lean = round(s.lean / RAD); if (s.color) p.color = s.color; if (s.clean) p.clean = s.clean;
        return p;
      });
      const title = free(name || 'Prefab'); prefabs.push({ name: title, parts }); savePrefabs(); cat = 'Prefabs'; list(); hands.say('Saved “' + title + '” with ' + parts.length + (parts.length > 1 ? ' pieces.' : ' piece.'));
    }
    const free = (name, but) => { let to = name, n = 1; while (prefabs.some(p => p !== but && p.name === to)) to = name + ' ' + ++n; return to; };
    editor.command({ id: 'assets.save', title: 'Save as prefab', group: 'Assets', keys: 'Ctrl+KeyG', enabled: () => Boolean(hands.chosen), run: () => savePrefab(naming?.input.value.trim()) });
    function good(p) { return p && typeof p.name === 'string' && Array.isArray(p.parts) && p.parts.length && p.parts.length <= 400 && p.parts.every(q => q && typeof q.shape === 'string' && ['dx', 'dy', 'dz', 'size', 'face'].every(k => Number.isFinite(q[k]))); }
    function bring(source) {
      let data; try { data = JSON.parse(source); } catch { hands.say('That text is not a prefab.'); return; }
      const all = [data].flat().filter(good); if (!all.length) { hands.say('No prefab was found in that text.'); return; }
      for (const p of all) prefabs.push({ name: free(p.name.slice(0, 60)), parts: p.parts });
      savePrefabs(); cat = 'Prefabs'; list(); hands.say('Brought in ' + all.length + '.');
    }

    /* Thumbnails: each shape drawn once on a small 2D canvas, one in each idle moment. */
    const pictures = new Map(), waiting = []; let asked = false;
    function picture(tile) {
      const key = tile.prefab ? tile.prefab : tile.key; let c = pictures.get(key); if (c) return c;
      c = el('canvas'); c.width = c.height = 128; pictures.set(key, c); waiting.push([c, tile]); later(); return c;
    }
    function later() {
      if (asked || !waiting.length) return; asked = true;
      (window.requestIdleCallback ?? (f => setTimeout(f, 30)))(() => { asked = false; const [c, tile] = waiting.shift(); try { paint(c, tile); } catch (error) { console.warn('No picture:', tile.name, error); } later(); });
    }
    function paint(canvas_, tile) {
      const raws = tile.prefab
        ? tile.prefab.parts.slice(0, 60).map((p, n) => ({ ...p, n, x: p.dx, y: p.dy, z: p.dz, turn: -p.face * RAD, lean: (p.lean ?? 0) * RAD, tip: 0, tone: 0.3 }))
        : layOut({ id: 'thumb', seed: 'thumb', shape: tile.shape, size: tile.size, tall: tile.tall, face: 0, loose: 0 }, island.height);
      const ya = 0.6, pa = 0.45, cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pa), sp = Math.sin(pa);
      const turned = (x, y, z) => { const u = x * cy - z * sy, w = x * sy + z * cy; return [u, y * cp - w * sp, y * sp + w * cp]; }; // right, up, near
      const light = [-0.45, 0.75, 0.48], tris = [], most = Math.max(Math.floor(2400 / raws.length), 60);
      let lo = [1e9, 1e9], hi = [-1e9, -1e9];
      for (const raw of raws) {
        const s = builds.stand(raw, 'thumb'); if (!s) continue;
        const p = s.geo.attributes.position, index = s.geo.index, m = s.place.elements, count = (index ? index.count : p.count) / 3, step = Math.max(Math.ceil(count / (most * 2)), 1), reed = raw.shape === 'basket';
        for (let t = 0; t < count; t += step) {
          const v = [0, 1, 2].map(k => { const i = index ? index.getX(t * 3 + k) : t * 3 + k, x = p.getX(i), y = p.getY(i), z = p.getZ(i); return turned(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); });
          const [a, b, c] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
          let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const far = Math.hypot(nx, ny, nz) || 1; nx /= far; ny /= far; nz /= far;
          if (nz < 0) { if (!reed) continue; nx = -nx; ny = -ny; nz = -nz; }
          for (const q of v) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); }
          const lit = Math.max(nx * light[0] + ny * light[1] + nz * light[2], 0), base = reed ? [120, 86, 48] : [82, 86, 92];
          const color = base.map((b, k) => Math.min(Math.round(b * (0.55 + lit * [1.05, 0.95, 0.8][k])), 255));
          tris.push({ v, deep: a[2] + b[2] + c[2], color: 'rgb(' + color + ')', grow: Math.sqrt(step) });
        }
      }
      if (!tris.length) return;
      const g = canvas_.getContext('2d'), k = 116 / Math.max(hi[0] - lo[0], hi[1] - lo[1], 0.01), mx = (lo[0] + hi[0]) / 2, my = (lo[1] + hi[1]) / 2;
      tris.sort((a, b) => a.deep - b.deep); g.clearRect(0, 0, 128, 128); g.lineWidth = 0.8; g.lineJoin = 'round';
      for (const t of tris) {
        const at = t.v.map(q => [64 + (q[0] - mx) * k, 64 - (q[1] - my) * k]), ox = (at[0][0] + at[1][0] + at[2][0]) / 3, oy = (at[0][1] + at[1][1] + at[2][1]) / 3;
        g.beginPath(); at.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](ox + (x - ox) * t.grow, oy + (y - oy) * t.grow)); g.closePath();
        g.fillStyle = g.strokeStyle = t.color; g.fill(); g.stroke();
      }
    }

    /* The panel. */
    let grid = null, find = null, tabs = null, naming = null, extra = null, paste = null, cat = 'Stones';
    const CATS = ['Stones', 'Columns', 'Carved', 'Props', 'Prefabs', 'Recent'];
    function list() {
      if (!grid) return;
      tabs.replaceChildren(...CATS.map(name => { const b = button(name, () => { cat = name; find.value = ''; list(); }); b.setAttribute('aria-pressed', String(cat === name)); return b; }));
      const want = find.value.trim().toLowerCase(), all = tiles();
      const some = want ? all.filter(t => (t.name + ' ' + t.cat).toLowerCase().includes(want)) : cat === 'Recent' ? recent.map(k => all.find(t => t.key === k)).filter(Boolean) : all.filter(t => t.cat === cat);
      grid.replaceChildren(...some.map(tile => { const b = button('', () => pick(tile), 'Place ' + tile.name); b.className = 'ed-tile'; b.dataset.key = tile.key; b.append(picture(tile), el('span', '', tile.name)); return b; }));
      if (!some.length) grid.append(note(cat === 'Prefabs' ? 'Choose pieces, then Save as prefab (Ctrl+G).' : 'Nothing here yet.'));
      mark();
    }
    function mark() {
      if (!grid) return;
      for (const b of grid.querySelectorAll('.ed-tile')) b.setAttribute('aria-pressed', String(using() && b.dataset.key === chosen?.key));
      const p = chosen?.prefab; extra.replaceChildren();
      if (!p || !prefabs.includes(p)) return;
      const name = text('Name', p.name, to => { if (!to) return; const was = 'p:' + p.name; p.name = free(to.slice(0, 60), p); recent = recent.map(k => k === was ? 'p:' + p.name : k); chosen = tiles().find(t => t.prefab === p); savePrefabs(); list(); });
      extra.append(group('This prefab', name, row(button('Delete', () => { prefabs = prefabs.filter(q => q !== p); savePrefabs(); chosen = null; if (using()) editor.use(null); list(); }))));
    }
    const panel = editor.panel({ id: 'assets', title: 'Assets', icon: '◆', side: 'left', order: 10,
      build(box) {
        find = quiet(el('input')); find.type = 'search'; find.placeholder = 'Search'; find.setAttribute('aria-label', 'Search assets'); find.oninput = list;
        tabs = el('div', 'ed-row ed-cats'); grid = el('div', 'ed-tiles'); extra = el('div');
        naming = text('Name', '', () => {});
        paste = quiet(el('textarea', 'ed-paste')); paste.placeholder = 'Paste prefab text here'; paste.setAttribute('aria-label', 'Prefab text');
        const size = slider('Size varies by %', opts.percent, v => { opts.percent = v; saveOpts(); roll(); }, { min: 0, max: 60, step: 5 });
        box.append(find, tabs, grid, extra,
          group('Placing', row(toggle('Random turn', opts.turn, v => { opts.turn = v; saveOpts(); }), toggle('Random size', opts.vary, v => { opts.vary = v; saveOpts(); })), size,
            row(toggle('Stick to surfaces', opts.stick, v => { opts.stick = v; saveOpts(); }), toggle('Grid when snapping', opts.grid, v => { opts.grid = v; saveOpts(); })),
            text('Folder', opts.folder, v => { opts.folder = v.slice(0, 40); saveOpts(); })),
          group('Prefabs', naming, row(button('Save as prefab', () => savePrefab(naming.input.value.trim()), 'Ctrl+G'),
            button('Export', () => { if (!prefabs.length) return hands.say('There are no prefabs yet.'); const out = JSON.stringify(chosen?.prefab ?? prefabs); paste.value = out; Promise.resolve(navigator.clipboard?.writeText(out)).then(() => hands.say('Copied.'), () => { paste.select(); hands.say('Copy the text from the box.'); }); }),
            button('Import', () => bring(paste.value))), paste));
        list();
      },
    });
    editor.command({ id: 'assets.open', title: 'Assets', group: 'Assets', keys: 'KeyN', run() { panel.set(true); hands.look(false); } });
    editor.style(`.ed-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 4px; max-height: 40vh; overflow: auto; }
      .ed-tile { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 3px; font: inherit; font-size: 11px; color: inherit; background: rgba(255,255,255,0.05); border: 1px solid transparent; border-radius: 6px; cursor: pointer; }
      .ed-tile canvas { width: 100%; aspect-ratio: 1; } .ed-tile[aria-pressed="true"] { border-color: #e9b85a; background: rgba(233,184,90,0.18); }
      .ed-cats { flex-wrap: wrap; } .ed-paste { width: 100%; min-height: 48px; box-sizing: border-box; font: 11px monospace; }`);
    return { pick, savePrefab };
  })();
