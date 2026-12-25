  /* Generate: make things from patterns, change a pattern afterwards, break apart, join and repeat. */
  const generating = (() => {
    const { ui } = editor, RAD = Math.PI / 180, copy = o => structuredClone(o), r3 = v => +v.toFixed(3), way = d => [Math.sin(d * RAD), -Math.cos(d * RAD)];
    const SHAPES = ['boulder', 'menhir', 'block', 'slab', 'column', 'cap', 'seat', 'basket', 'stick', 'tower', 'shed', 'snapped', 'twins', 'worn', 'step', 'chipped'].map(s => [s, s[0].toUpperCase() + s.slice(1)]);
    const PATTERNS = [['ring', 'Ring'], ['arc', 'Arc'], ['line', 'Line'], ['grid', 'Grid'], ['scatter', 'Scatter'], ['pile', 'Pile'], ['platform', 'Platform'], ['spiral', 'Spiral'], ['comb', 'Honeycomb'], ['stairs', 'Spiral stairs']];
    // each: label, least, most, step, usual. A usual of 0 on count, radius, gap, tall means "let it follow".
    const F = { count: ['Count', 0, 100, 1, 0], radius: ['Radius', 0, 100, 0.5, 14], gap: ['Gap', 0, 60, 0.2, 0], length: ['Length', 1, 300, 1, 30], heading: ['Heading', 0, 360, 1, 0], rows: ['Rows', 1, 20, 1, 4], cols: ['Columns', 1, 20, 1, 4], from: ['Start at', 0, 360, 1, 0], sweep: ['Sweep', -360, 360, 5, 360], turns: ['Turns', 0.2, 8, 0.1, 2], layers: ['Layers', 1, 12, 1, 5], skirt: ['Skirt', 0, 40, 0.5, 11], uneven: ['Uneven', 0, 6, 0.1, 0], rise: ['Rise each', 0, 6, 0.1, 1], step: ['Degrees each', -90, 90, 1, 25],
      size: ['Size', 0.3, 40, 0.1, 4], tall: ['Tall', 0, 60, 0.5, 0], loose: ['Loose', 0, 1, 0.05, 0.15], vary: ['Vary', 0, 1, 0.05, 0.15], lean: ['Lean', -80, 80, 1, 0], lift: ['Lift', -20, 60, 0.25, 0] };
    const ROUND = ['size', 'tall', 'loose', 'vary', 'lean', 'lift'], READS = {
      ring: ['count', 'radius', 'gap', 'from', 'sweep', ...ROUND], line: ['count', 'gap', 'length', 'heading', ...ROUND], grid: ['rows', 'cols', 'gap', 'heading', ...ROUND], scatter: ['count', 'radius', 'gap', ...ROUND],
      spiral: ['count', 'radius', 'gap', 'turns', 'from', ...ROUND], pile: ['layers', 'radius', ...ROUND], platform: ['radius', 'heading', 'skirt', 'uneven', 'size', 'loose', 'lean', 'lift'], comb: ['radius', 'gap', 'heading', 'uneven', ...ROUND],
      stairs: ['count', 'radius', 'step', 'rise', 'from', 'size', 'tall', 'lift'] };
    const AUTO = ['count', 'gap', 'tall'];
    const made = kept => editor.kept('generate', kept);
    const state = { pattern: 'ring', shape: 'menhir', face: '', seed: 1, cap: false, ...made({}), at: null, to: null };
    const values = () => { const v = state.values ??= {}; return v[state.pattern] ??= {}; };
    const val = k => values()[k] ?? (k === 'sweep' && state.pattern === 'arc' ? 180 : k === 'count' && state.pattern === 'stairs' ? 16 : k === 'radius' && state.pattern === 'pile' ? 0 : F[k][4]);
    const reads = () => READS[state.pattern === 'arc' ? 'ring' : state.pattern];

    /* The pale ghost: at most eight a second, and only ours is taken away. */
    let pending = null, timer = 0, shown = false, drawn = 0;
    function ghost(make) {
      pending = make; if (timer) return;
      timer = setTimeout(() => { timer = 0; drawn = performance.now(); const f = pending; if (!f) return; try { hands.ghost(f()); shown = true; } catch (error) { console.warn(error); } }, Math.max(125 - (performance.now() - drawn), 0));
    }
    const hush = () => { pending = null; clearTimeout(timer); timer = 0; if (shown) hands.ghost(null); shown = false; };

    /* One new recipe from the settings. */
    function recipe() {
      if (!state.at) return null; const [x, z] = state.at, p = state.pattern, out = { shape: state.shape, seed: state.seed };
      for (const k of reads()) { const v = val(k); if ((AUTO.includes(k) || k === 'radius' && p === 'pile') && !v) continue; out[k] = v; }
      if (p === 'stairs') {
        const top = island.height(x, z), parts = [];
        for (let i = 0; i < val('count'); i++) {
          const a = val('from') + i * val('step'), [ox, oz] = way(a), part = { shape: state.shape, how: 'one', at: [r3(x + ox * val('radius')), r3(z + oz * val('radius'))], size: val('size'), face: r3((a + 90) % 360), seed: state.seed + i, ...(val('tall') ? { tall: val('tall') } : {}) };
          const s = layOut({ ...part, lift: 0 }, island.height)[0]; part.lift = r3(top - s.y + val('lift') + i * val('rise')); parts.push(part);
        }
        return { parts };
      }
      out.how = p === 'arc' ? 'ring' : p; out.at = [r3(x), r3(z)];
      if (p === 'line' && state.to) { out.to = state.to.map(r3); delete out.length; delete out.heading; }
      if (p === 'platform') out.level = val('radius');
      if (state.face !== '' && p !== 'platform') out.face = state.face;
      if (state.cap && (p === 'ring' || p === 'arc' || p === 'line')) out.cap = true;
      return out;
    }
    const preview = () => { editor.keep('generate', { ...state, at: null, to: null }); if (state.at && panel.open) ghost(recipe); };

    async function build() {
      if (!state.at) { hands.say('Set a centre first.'); return; }
      const what = recipe(), id = hands.unused(state.pattern), name = (state.name || PATTERNS.find(p => p[0] === state.pattern)[1]) + ' ' + id.split('-').pop();
      editor.use(null); hush(); state.at = state.to = null;
      await hands.edit([[id, { ...what, name, folder: 'Generated' }]], 'Generate ' + name);
      const list = hands.all().filter(s => s.id === id); if (list.length) hands.pick({ leads: list.map(s => ({ id, n: s.n })), whole: true });
    }

    /* The centre follows the laser until pressed. A line takes two presses, one for each end. */
    let first = null, looked = 0;
    const hover = point => { const p = [point[0], point[2]]; if (state.pattern === 'line' && first) { state.at = first; state.to = p; } else { state.at = p; state.to = null; } ghost(recipe); };
    editor.addTool({ id: 'generate', title: 'Centre', icon: '❖', hint: 'Press where the pattern goes. For a line, press both ends.',
      enter() { first = null; panel.set(true); }, leave() { first = null; },
      frame(now) { if (now - looked < 125) return; looked = now; const met = hands.aim(); if (met.point && met.away < 320) hover(met.point); },
      down(met) { if (!met.point) return true; hover(met.point); if (state.pattern === 'line' && !first) { first = state.at; hands.say('Now press the other end.'); return true; } editor.use(null); ghost(recipe); return true; } });

    /* Keeping pieces exactly as one-by-one parts. Some looks hang on a piece's number, so blank places are left out to reach the right one. */
    const CYCLE = s => s.name.startsWith('mono') ? 6 : s.shape === 'seat' ? 2 : s.shape === 'basket' ? 8 : 1;
    const refuse = s => ['book', 'plinth', 'shelter'].includes(s.shape) || s.id === 'risers' ? `The ${s.id === 'risers' ? 'rising column' : s.shape} can’t be kept exactly, so it stays as it is.`
      : Math.abs(s.said.tip) > 0.01 ? 'A piece leans two ways at once, which a single piece can’t keep.' : s.said.size > 40 || (s.said.tall ?? s.said.thick ?? 0) > 60 ? 'A piece is too big to stand on its own.' : null;
    function freeze(stones, tag) {
      const parts = [], without = []; let n = 0;
      for (const s of stones) {
        const q = s.said, old = builds.recipes.get(s.id);
        while (n % CYCLE(s) !== s.item % CYCLE(s)) { parts.push({ how: 'one', shape: 'boulder', at: [r3(q.x), r3(q.z)] }); without.push(n++); }
        const part = { how: 'one', shape: s.shape, at: [q.x, q.z], size: q.size, face: -q.turn / RAD, lean: q.lean / RAD, clean: q.clean };
        const tall = q.thick ?? q.tall; if (tall) part.tall = tall; if (q.deep) part.deep = q.deep; if (q.color ?? old.color) part.color = q.color ?? old.color;
        for (let k = 0; k < 60; k++) { part.seed = `${tag}.${n}.${k}`; if (builds.stand(layOut(part, island.height, { n })[0], 'ghost')?.name === s.name) break; }
        part.lift = q.y - layOut(part, island.height, { n })[0].y; parts.push(part); n++;
      }
      return { parts, without };
    }
    const single = (f) => f.parts.length === 1 ? f.parts[0] : { parts: f.parts, without: f.without };
    const patterned = r => Boolean(r) && (Array.isArray(r.parts) ? r.parts.some(p => (p.how ?? r.how ?? 'one') !== 'one') : (r.how ?? 'one') !== 'one');
    const chosen = () => hands.chosen && !hands.chosen.mark ? hands.pieces() : [];
    const stoneOf = p => builds.stones.find(s => s.id === p.id && s.item === p.n);

    async function breakApart() {
      const ids = [...new Set(chosen().map(p => p.id))].filter(id => { const r = builds.recipes.get(id); return patterned(r) || r?.parts?.length > 1; });
      if (!ids.length) { hands.say('Choose something made from a pattern first.'); return; }
      const stones = builds.stones.filter(s => ids.includes(s.id));
      const no = stones.map(refuse).find(Boolean) ?? (stones.length > 60 ? `That is ${stones.length} pieces. At most 60 can be broken apart.` : stones.some(s => hands.isLocked(s.id, s.item)) ? 'That is locked.'
        : builds.hidden.some(s => ids.includes(s.id)) ? 'Show its hidden pieces first.' : ids.some(id => layOut({ ...builds.recipes.get(id), id }, island.height).some(s => s.shape === 'clearing')) ? 'It clears ground as well, which would be lost.' : null);
      if (no) { hands.say(no); return; }
      const entries = [], taken = [], leads = [];
      for (const s of stones) {
        const old = builds.recipes.get(s.id), id = hands.unused(s.id + '-part', taken); taken.push(id);
        const f = freeze([s], id); entries.push([id, { ...single(f), name: old.names?.[s.item] ?? `${hands.titled(s.id)} ${taken.length}`, folder: old.folder ?? 'Generated' }]); leads.push({ id, n: f.parts.length - 1 });
      }
      for (const id of ids) entries.push([id, { ...copy(builds.recipes.get(id)), gone: true }]);
      hands.pick(null); await hands.edit(entries, 'Break apart'); hands.pick({ leads, whole: false });
    }

    async function join() {
      const list = chosen(), stones = list.map(stoneOf).filter(Boolean);
      const no = stones.length < 2 ? 'Choose two or more pieces to join.' : stones.length > 60 ? 'At most 60 pieces can be joined at once.' : list.some(p => p.locked) ? 'Something chosen is locked.'
        : stones.map(refuse).find(Boolean) ?? (stones.some(s => builds.recipes.get(s.id).cap) ? 'Capped stones hold each other up. Break them apart first.' : null);
      if (no) { hands.say(no); return; }
      const id = hands.unused('set'), f = freeze(stones, id), name = 'Set ' + id.split('-').pop(), names = {}, at = f.parts.map((_, n) => n).filter(n => !f.without.includes(n));
      stones.forEach((s, k) => { const own = builds.recipes.get(s.id).names?.[s.item]; if (own) names[at[k]] = own; });
      const entries = [[id, { parts: f.parts, without: f.without, names, name, folder: 'Generated' }]];
      for (const from of new Set(stones.map(s => s.id))) {
        const gone = new Set(stones.filter(s => s.id === from).map(s => s.item)), old = copy(builds.recipes.get(from));
        entries.push([from, [...builds.stones, ...builds.hidden].some(s => s.id === from && !gone.has(s.item)) ? { ...old, without: [...new Set([...(old.without ?? []), ...gone])] } : { ...old, gone: true }]);
      }
      hands.pick(null); await hands.edit(entries, 'Join into one set'); hands.pick({ leads: at.map(n => ({ id, n })), whole: true });
    }

    /* Repeat along: copies that keep only the chosen pieces, shifted from where their pattern puts them. */
    const array = { times: 3, far: 3, heading: 90, rise: 0, turn: 0 };
    function copies() {
      const list = chosen(); if (!list.length) return { no: 'Choose something to repeat first.' };
      if (list.some(p => p.shape === 'book' || p.id === 'risers')) return { no: 'That can’t be copied.' };
      if (list.length * array.times > 300) return { no: 'That is too many pieces at once.' };
      const mid = k => list.reduce((s, p) => s + p[k], 0) / list.length, cx = mid('x'), cz = mid('z'), entries = [], taken = []; let dx = 0, dz = 0;
      for (let i = 1; i <= array.times; i++) {
        const a = array.turn * i * RAD, c = Math.cos(a), s = Math.sin(a), [hx, hz] = way(array.heading + array.turn * (i - 1)); dx += hx * array.far * METER; dz += hz * array.far * METER;
        for (const from of new Set(list.map(p => p.id))) {
          const to = copy(builds.recipes.get(from)), id = hands.unused(from + '-copy', taken), mine = list.filter(p => p.id === from); taken.push(id);
          to.seed ??= from; to.only = mine.map(p => p.n); to.shift = { ...to.shift }; for (const k of ['lock', 'hide', 'without']) delete to[k]; to.name = hands.titled(from) + ' copy ' + i; to.folder ??= 'Generated';
          for (const p of mine) { const was = to.shift[p.n] ?? {}, x = p.x - cx, z = p.z - cz; to.shift[p.n] = { ...was, x: r3((was.x ?? 0) + cx + x * c - z * s + dx - p.x), y: r3((was.y ?? 0) + array.rise * METER * i), z: r3((was.z ?? 0) + cz + x * s + z * c + dz - p.z), turn: r3((was.turn ?? 0) + array.turn * i) }; }
          entries.push([id, to]);
        }
      }
      return { entries };
    }
    const showCopies = () => ghost(() => copies().entries?.map(e => e[1]) ?? null);
    async function repeat() { const { no, entries } = copies(); if (no) { hands.say(no); return; } hush(); await hands.edit(entries, 'Repeat along'); }

    /* The panel. */
    let fresh, edits, seen = null, dragging = false;
    const slide = (k, value, set, done, label = F[k][0]) => { const [, min, max, step] = F[k]; return ui.slider(label, value, set, { min: Math.min(min, value), max: Math.max(max, value), step, done, show: v => !v && (AUTO.includes(k) || k === 'radius') ? 'auto' : String(+(+v).toFixed(2)) }); };
    function drawNew() {
      const p = state.pattern, rows = [
        ui.select('Pattern', p, PATTERNS, v => { state.pattern = v; state.to = null; if (v === 'platform') state.shape = 'cap'; else if (v === 'comb') state.shape = 'column'; else if (v === 'stairs') state.shape = 'slab'; drawNew(); preview(); }),
        ui.select('Shape', state.shape, SHAPES, v => { state.shape = v; preview(); }),
        ui.text('Name', state.name ?? '', v => { state.name = v.slice(0, 50); }),
        ...reads().filter(k => !(p === 'line' && state.to && (k === 'length' || k === 'heading'))).map(k => slide(k, val(k), v => { values()[k] = v; preview(); }))];
      if (p !== 'platform' && p !== 'stairs') rows.push(ui.select('Facing', String(state.face), [['', 'Usual'], ['in', 'In'], ['along', 'Along'], ['random', 'Random'], ['0', 'North'], ['90', 'East'], ['180', 'South'], ['270', 'West']], v => { state.face = v !== '' && Number.isFinite(+v) ? +v : v; preview(); }));
      if (p === 'ring' || p === 'arc' || p === 'line') rows.push(ui.toggle('Lintels on top', state.cap, v => { state.cap = v; preview(); }));
      const seed = ui.number('Seed', state.seed, v => { state.seed = Math.round(v); preview(); });
      rows.push(seed, ui.row(ui.button('⚄ Dice', () => { state.seed = 1 + Math.floor(Math.random() * 9999); seed.input.value = state.seed; preview(); }), ui.button('Set centre', () => editor.use('generate')), ui.button('Build', build)));
      fresh.replaceChildren(ui.group('New', ...rows));
    }

    function drawEdit(force) {
      if (dragging) return; const list = chosen(), id = list[0]?.id, r = list.every(p => p.id === id) ? builds.recipes.get(id) : null;
      const ok = r && !['risers', 'book', 'plinth'].includes(id) && patterned(r), key = ok ? id + JSON.stringify(r) : '';
      if (key === seen && !force) return; seen = key; edits.replaceChildren(); if (!ok) return;
      if (r.lock) { edits.append(ui.group('Edit ' + hands.titled(id), ui.note('It is locked. Unlock it to change its pattern.'))); return; }
      const draft = copy(r), parts = draft.parts ?? [draft], rows = [];
      const show = () => { dragging = true; ghost(() => ({ ...draft, id })); };
      const save = async () => { dragging = false; hush(); await hands.edit([[id, draft]], 'Change ' + hands.titled(id)); drawEdit(true); };
      parts.forEach((part, i) => {
        const all = draft.parts ? { ...draft, parts: undefined, ...part } : draft, how = all.how ?? 'one'; if (how === 'one' || !READS[how]) return;
        if (draft.parts) rows.push(ui.el('b', 'ed-title', `Part ${i + 1}: ${all.shape ?? 'boulder'} ${how}`));
        rows.push(ui.select('Shape', all.shape ?? 'boulder', SHAPES, v => { part.shape = v; save(); }));
        for (const k of READS[how]) {
          if ((k === 'length' || k === 'heading') && how === 'line' && all.to) continue;
          const usual = k === 'radius' && how === 'pile' ? 0 : k === 'heading' && how === 'line' ? 90 : F[k][4];
          rows.push(slide(k, +(all[k] ?? usual), v => { if ((AUTO.includes(k) || k === 'radius' && how === 'pile') && !v) delete part[k]; else part[k] = v; show(); }, save));
        }
        rows.push(ui.button('⚄ New arrangement', () => { part.seed = 1 + Math.floor(Math.random() * 9999); save(); }));
      });
      if (Object.keys(r.shift ?? {}).length || r.without?.length) {
        rows.push(ui.note('Hand moves and missing pieces stay with piece numbers, so they may land on other stones.'));
        if (Object.keys(r.shift ?? {}).length) rows.push(ui.button('Forget hand moves', () => { delete draft.shift; save(); }));
      }
      edits.append(ui.group('Edit ' + hands.titled(id), ...rows));
    }

    const panel = editor.panel({ id: 'generate', title: 'Generate', icon: '❖', side: 'left', order: 15,
      build(el) {
        fresh = ui.el('div'); edits = ui.el('div');
        const along = (label, k, min, max, step) => ui.slider(label, array[k], v => { array[k] = v; showCopies(); }, { min, max, step });
        el.append(edits, fresh,
          ui.group('Choice', ui.row(ui.button('Break apart', breakApart), ui.button('Join into one set', join))),
          ui.group('Repeat along', along('Copies', 'times', 1, 20, 1), along('Step (m)', 'far', 0, 40, 0.25), along('Heading', 'heading', 0, 360, 1), along('Rise (m)', 'rise', -5, 5, 0.1), along('Turn each', 'turn', -180, 180, 1), ui.row(ui.button('Show', showCopies), ui.button('Repeat', repeat))));
        drawNew();
      },
      refresh() { drawEdit(); },
      closed() { if (editor.tool?.id === 'generate') editor.use(null); dragging = false; hush(); } });

    // The choice changing makes any ghost of copies or edits stale.
    let held = '';
    editor.on('change', () => { const now = chosen().map(p => p.id + '/' + p.n).join(); if (now !== held) { held = now; dragging = false; if (editor.tool?.id !== 'generate') hush(); panel.refresh(); } });
    editor.on('shape', on => { if (!on) hush(); });

    const open = editor.command({ id: 'generate.open', title: 'Generate from a pattern', group: 'Generate', keys: ['KeyR'], run: () => panel.set(true), enabled: () => editor.tool?.id !== 'place' });
    editor.on('tool', t => { open.keys = t?.id === 'place' ? [] : ['KeyR']; }); // the place tool has R while in use
    editor.command({ id: 'generate.break', title: 'Break apart into single pieces', group: 'Generate', run: breakApart, enabled: () => chosen().length > 0 });
    editor.command({ id: 'generate.join', title: 'Join into one set', group: 'Generate', keys: ['Ctrl+KeyJ'], run: join, enabled: () => chosen().length > 1 });
    return { breakApart, join };
  })();
