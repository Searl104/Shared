  /* Selecting: choose many pieces at once, keep choices by name, isolate, hide and lock. */
  const selecting = (() => {
    const { ui } = editor, key = p => p.id + '/' + p.n;
    const open = () => hands.all().filter(p => !p.locked && p.id !== 'risers'); // what may be chosen here
    const refs = () => hands.chosen?.refs ?? [];
    const held = () => new Set(refs().map(key));
    const picked = () => { const k = held(); return hands.all().filter(p => k.has(key(p))); };
    const choose = (list, say) => { // many at once
      if (list.length) hands.pick({ leads: list.map(({ id, n }) => ({ id, n })), whole: false }); else hands.choose(null);
      hands.say(say ?? (list.length ? `${list.length} chosen` : 'Nothing chosen.')); draw();
    };
    const mid = p => [(p.box.min.x + p.box.max.x) / 2, (p.box.min.y + p.box.max.y) / 2, (p.box.min.z + p.box.max.z) / 2];
    const apart = (a, b) => Math.hypot(...mid(a).map((v, k) => v - mid(b)[k]));
    const nearest = (p, list) => list.reduce((best, q) => !best || apart(p, q) < apart(p, best) ? q : best, null);
    const has = () => refs().length > 0;

    /* Choosing by rule. */
    let metres = 5;
    const also = test => { const k = held(), mine = picked(); choose(open().filter(p => k.has(key(p)) || test(p, mine))); };
    const near = () => also((p, mine) => mine.some(q => apart(p, q) <= metres * METER));
    function stacked() { // what rests on or stands over the chosen, and what is on that
      const all = open(), got = new Map(picked().map(p => [key(p), p])), queue = [...got.values()];
      while (queue.length) {
        const a = queue.pop();
        for (const b of all) if (!got.has(key(b)) && b.box.min.y >= mid(a)[1] && b.box.min.x < a.box.max.x - 0.1 && b.box.max.x > a.box.min.x + 0.1 && b.box.min.z < a.box.max.z - 0.1 && b.box.max.z > a.box.min.z + 0.1) { got.set(key(b), b); queue.push(b); }
      }
      choose([...got.values()]);
    }
    function grow() { // each chosen one takes its nearest neighbour
      const k = held(), all = open(), rest = all.filter(p => !k.has(key(p))), add = new Set(picked().map(p => nearest(p, rest)).filter(Boolean).map(key));
      choose(all.filter(p => k.has(key(p)) || add.has(key(p))));
    }
    function shrink() { // let go of the ones at the edge
      const k = held(), mine = picked(), rest = open().filter(p => !k.has(key(p)));
      const centre = [0, 1, 2].map(i => mine.reduce((s, p) => s + mid(p)[i], 0) / mine.length), far = p => Math.hypot(...mid(p).map((v, i) => v - centre[i]));
      const edge = rest.length ? rest.map(p => nearest(p, mine)) : [mine.reduce((a, b) => far(b) > far(a) ? b : a)], gone = new Set(edge.map(key));
      choose(mine.filter(p => !gone.has(key(p))));
    }

    /* Hiding and locking: each one undo step across the sets. */
    const everyPiece = () => [...builds.stones, ...builds.hidden];
    async function write(ids, how, title) {
      const entries = [];
      for (const id of new Set(ids)) {
        const old = id !== 'risers' && builds.recipes.get(id); if (!old) continue;
        const recipe = structuredClone(old); how(recipe, id);
        if (JSON.stringify(recipe) !== JSON.stringify(old)) entries.push([id, recipe]);
      }
      if (entries.length) await hands.edit(entries, title);
      return entries.length;
    }
    function mark(what) { // hide or lock what is chosen
      const c = hands.chosen; if (!c) return;
      if (c.mark) return write([c.mark], r => { r[what] = true; }, what === 'hide' ? 'Hide mark' : 'Lock mark');
      const mine = [...c.refs], done = write(mine.map(q => q.id), (r, id) => {
        if (r[what] === true) return;
        r[what] = [...new Set([...(r[what] ?? []), ...mine.filter(q => q.id === id).map(q => q.n)])];
      }, `${what === 'hide' ? 'Hide' : 'Lock'} ${mine.length} pieces`);
      if (what === 'hide') hands.choose(null);
      return done;
    }
    const clear = (what, title) => write([...builds.recipes.keys()], r => { delete r[what]; }, title);

    /* Isolate shows only what is chosen, on this screen alone: nothing is saved, and leaving Shape ends it. */
    function isolate() {
      const k = held(); if (!k.size) { hands.say('Choose what to keep in view first.'); return; }
      builds.isolate(new Set(k)); draw(); hands.say('Only the chosen are shown, on your screen. I ends it.');
    }
    function endIsolate() { if (!builds.apart) return; builds.isolate(null); draw(); hands.say('Everything is back in view.'); }
    editor.on('shape', on => { if (!on) endIsolate(); });

    /* Box select. */
    let from = null, frame = null, looked = false;
    const at = new THREE.Vector3(), unbox = () => { frame?.remove(); frame = null; from = null; };
    const rect = e => [Math.min(from.x, e.clientX), Math.min(from.y, e.clientY), Math.max(from.x, e.clientX), Math.max(from.y, e.clientY)];
    function inside([l, t, r, b]) {
      const view = canvas.getBoundingClientRect(); camera.updateMatrixWorld();
      return open().filter(p => {
        at.set(...mid(p)); if (at.distanceTo(camera.position) > 400 || at.applyMatrix4(camera.matrixWorldInverse).z >= 0) return false;
        at.applyMatrix4(camera.projectionMatrix);
        const x = view.left + (at.x + 1) / 2 * view.width, y = view.top + (1 - at.y) / 2 * view.height;
        return x >= l && x <= r && y >= t && y <= b;
      });
    }
    editor.addTool({ id: 'box', title: 'Box select', icon: '▭', hint: 'Drag a box. Shift adds, Alt takes away.',
      enter() { looked = Boolean(hands.looking); if (looked) hands.look(false); },
      leave() { unbox(); if (looked) hands.look(true); looked = false; },
      down(met, e) { unbox(); from = { x: e.clientX, y: e.clientY, met }; frame = ui.el('div', 'ed-marquee'); document.body.append(frame); return true; },
      drag(met, e) { if (!from) return; const [l, t, r, b] = rect(e); Object.assign(frame.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: b - t + 'px' }); },
      up(met, e) {
        if (!from) return; const box = rect(e), start = from.met; unbox();
        const small = box[2] - box[0] < 5 && box[3] - box[1] < 5;
        const got = small ? open().filter(p => start?.on === 'build' && p.id === start.id && p.n === start.item) : inside(box);
        const k = new Set(got.map(key)), mine = picked();
        if (e.altKey) choose(mine.filter(p => !k.has(key(p))));
        else if (e.shiftKey) { const old = held(); choose([...mine, ...got.filter(p => !old.has(key(p)))]); }
        else choose(got);
      } });
    editor.style('.ed-marquee { position: fixed; z-index: 30; pointer-events: none; border: 1px dashed #ffbd38; background: rgba(255, 189, 56, 0.14); }');

    /* Commands. */
    const C = (id, title, keys, run, enabled) => editor.command({ id: 'select.' + id, title, group: 'Select', keys, run, ...(enabled && { enabled }) });
    C('all', 'Select all', 'Ctrl+KeyA', () => choose(open()));
    C('none', 'Select none', 'Ctrl+Shift+KeyA', () => choose([]), () => Boolean(hands.chosen));
    C('invert', 'Invert selection', 'Ctrl+KeyI', () => { const k = held(); choose(open().filter(p => !k.has(key(p)))); });
    C('kind', 'Select same kind', 'Ctrl+Shift+KeyK', () => { const kinds = new Set(picked().map(p => p.shape)); also(p => kinds.has(p.shape)); }, has);
    C('set', 'Select same set', [], () => { const ids = new Set(refs().map(q => q.id)); also(p => ids.has(p.id)); }, has);
    C('near', 'Select within distance', [], near, has);
    C('stacked', 'Select stacked above', [], stacked, has);
    C('grow', 'Grow selection', [], grow, has);
    C('shrink', 'Shrink selection', [], shrink, has);
    C('box', 'Box select tool', 'KeyV', () => editor.use(editor.tool?.id === 'box' ? null : 'box'));
    C('isolate', 'Isolate chosen (again to end)', 'KeyI', () => builds.apart ? endIsolate() : isolate(), () => Boolean(builds.apart) || has());
    C('endIsolate', 'End isolate', [], endIsolate, () => Boolean(builds.apart));
    C('hide', 'Hide chosen', [], () => mark('hide'), () => Boolean(hands.chosen));
    C('show', 'Show everything hidden', 'Alt+KeyH', () => { return clear('hide', 'Show everything'); });
    C('lock', 'Lock chosen', 'Ctrl+KeyL', () => mark('lock'), () => Boolean(hands.chosen));
    C('unlock', 'Unlock everything', 'Ctrl+Shift+KeyL', () => clear('lock', 'Unlock all'));

    /* The panel. */
    let shape = '', words = '', kinds, count, list, shapes = null, name = '';
    const named = () => editor.kept('selections', []);
    const kindName = s => hands.names[s] ?? s[0].toUpperCase() + s.slice(1);
    const matches = () => open().filter(p => (!shape || p.shape === shape) && (!words || `${hands.nameOf({ id: p.id, item: p.n, shape: p.shape })} ${hands.titled(p.id)}`.toLowerCase().includes(words)));
    const go = (label, id) => ui.button(label, () => editor.run('select.' + id), editor.commands.get('select.' + id).title);
    const tally = () => { count.textContent = `${matches().length} match`; };
    function listed() {
      list.replaceChildren(...named().map((s, k) => ui.row(
        ui.button(`${s.name} (${s.leads.length})`, () => { const want = new Set(s.leads.map(key)); choose(open().filter(p => want.has(key(p)))); }),
        ui.button('✕', () => { editor.keep('selections', named().filter((_, i) => i !== k)); listed(); }, 'Delete ' + s.name))));
    }
    function save() {
      const leads = refs().map(({ id, n }) => ({ id, n })); if (!leads.length) { hands.say('Choose something to save first.'); return; }
      const all = named(), title = name || `Selection ${all.length + 1}`;
      editor.keep('selections', [...all.filter(s => s.name !== title), { name: title, leads }]); listed();
    }
    const panel = editor.panel({ id: 'select', title: 'Selection', icon: '⬚', side: 'left', order: 20,
      build(el) {
        kinds = ui.select('Shape', '', [['', 'Any']], v => { shape = v; tally(); });
        const search = ui.text('Name', words, () => {}); search.input.oninput = () => { words = search.input.value.trim().toLowerCase(); tally(); };
        count = ui.note(''); list = ui.el('div'); shapes = null;
        el.append(
          ui.group('Choose', ui.row(go('All', 'all'), go('None', 'none'), go('Invert', 'invert'), go('Box', 'box')),
            ui.row(go('Same kind', 'kind'), go('Same set', 'set'), go('Stacked', 'stacked'), go('Grow', 'grow'), go('Shrink', 'shrink')),
            ui.number('Metres', metres, v => { metres = v; }, { min: 0, max: 400 }), ui.row(go('Within that distance', 'near'))),
          ui.group('Filter', kinds, search, count, ui.row(ui.button('Select these', () => choose(matches())))),
          ui.group('Saved', ui.text('Name', name, v => { name = v; }), ui.row(ui.button('Save the choice', save)), list),
          ui.group('View', ui.row(go('Isolate', 'isolate'), go('End isolate', 'endIsolate')), ui.row(go('Hide', 'hide'), go('Show all', 'show')), ui.row(go('Lock', 'lock'), go('Unlock all', 'unlock'))));
        listed();
      },
      refresh() {
        const now = [...new Set(open().map(p => p.shape))].sort();
        if (now.join() !== shapes) {
          shapes = now.join(); if (!now.includes(shape)) shape = '';
          kinds.input.replaceChildren(...[['', 'Any'], ...now.map(s => [s, kindName(s)])].map(([v, t]) => { const o = ui.el('option', '', t); o.value = v; return o; }));
          kinds.input.value = shape;
        }
        tally();
      } });
    return { choose, isolate, endIsolate, panel };
  })();
