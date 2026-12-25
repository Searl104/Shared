  /* Arrange: line up, space out, set round, turn, mirror, drop, stack, scatter and copy numbers. Each is one undo step through hands.transform; locked pieces stay. */
  const arranging = (() => {
    const RAD = Math.PI / 180, opt = { rel: 'middle', gap: 2, radius: 0, along: 'x', lift: 1, turn: 30, size: 15, move: 0.5, seed: 1, ...editor.kept('arrange', {}) };
    const ticks = { x: false, y: false, z: false, turn: true, size: true };
    let copied = null, scatter = null;
    const save = (k, v) => { opt[k] = v; editor.keep('arrange', opt); };
    const free = () => hands.pieces().filter(p => !p.locked && p.id !== 'risers');
    /* The book, its casing and the lectern go as one; everything else on its own. */
    function units() {
      const list = free(), tied = list.filter(p => p.shape === 'plinth' || p.shape === 'book'), sets = list.filter(p => !tied.includes(p)).map(p => [p]); if (tied.length) sets.push(tied);
      return sets.map(members => { const lead = members.find(p => p.shape === 'plinth') ?? members[0]; return { members, key: lead.id + '/' + lead.n, x: lead.x, y: lead.y, z: lead.z, turn: lead.turn, size: lead.size, high: Math.max(...members.map(p => p.box.max.y)) - lead.y }; });
    }
    function apply(list, change, title) { // change(u, k, list): the new numbers of one unit, or nothing
      const out = [];
      list.forEach((u, k) => {
        const to = change(u, k, list); if (!to) return; const now = { x: u.x, y: u.y, z: u.z, turn: u.turn, size: u.size, ...to }, by = -(now.turn - u.turn) * RAD, grow = now.size / u.size, c = Math.cos(by), s = Math.sin(by);
        for (const m of u.members) { const dx = (m.x - u.x) * grow, dz = (m.z - u.z) * grow; out.push({ id: m.id, n: m.n, x: now.x + dx * c + dz * s, z: now.z - dx * s + dz * c, y: now.y + (m.y - u.y) * grow, turn: (((m.turn + now.turn - u.turn) % 360) + 360) % 360, size: m.size * grow }); }
      });
      if (out.length) return hands.transform(out, title);
    }
    function act(need, title, change) { const list = units(); if (list.length < need) return hands.say(need > 1 ? `Choose at least ${need} pieces that are not locked.` : 'Choose a piece that is not locked.'); return apply(list, change(list), title); }
    const span = (list, k) => { const v = list.map(u => u[k]); return [Math.min(...v), Math.max(...v)]; }, mid = (list, k) => { const [a, b] = span(list, k); return (a + b) / 2; };
    const align = k => act(2, 'Align ' + (k === 'y' ? 'height' : k.toUpperCase()), list => { const [a, b] = span(list, k), at = opt.rel === 'lowest' ? a : opt.rel === 'highest' ? b : (a + b) / 2; return () => ({ [k]: at }); });
    function lineOf(list, axis) { // a start, a direction, and each unit's place along it
      let from = list[0], dir = axis === 'x' ? [1, 0] : [0, 1];
      if (axis === 'line') { let far = -1, to; for (const a of list) for (const b of list) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > far) { far = d; from = a; to = b; } } dir = far > 1e-3 ? [(to.x - from.x) / far, (to.z - from.z) / far] : [1, 0]; }
      const far = u => axis === 'x' ? u.x : axis === 'z' ? u.z : (u.x - from.x) * dir[0] + (u.z - from.z) * dir[1], order = [...list].sort((a, b) => far(a) - far(b));
      const place = (u, d) => axis === 'x' ? { x: d } : axis === 'z' ? { z: d } : { x: from.x + dir[0] * d, z: from.z + dir[1] * d };
      return { far, order, place, first: far(order[0]), last: far(order[order.length - 1]) };
    }
    const distribute = axis => act(3, 'Distribute', list => { const l = lineOf(list, axis); return u => l.place(u, l.first + (l.last - l.first) * l.order.indexOf(u) / (list.length - 1)); });
    const spacing = () => act(2, 'Spacing', list => { const l = lineOf(list, opt.along); return u => l.place(u, l.first + l.order.indexOf(u) * opt.gap * METER); });
    const ring = () => act(3, 'Ring', list => {
      const cx = mid(list, 'x'), cz = mid(list, 'z'), angle = u => Math.atan2(u.z - cz, u.x - cx), order = [...list].sort((a, b) => angle(a) - angle(b)), start = angle(order[0]);
      const R = opt.radius > 0 ? opt.radius * METER : Math.max(list.reduce((sum, u) => sum + Math.hypot(u.x - cx, u.z - cz), 0) / list.length, 2 * METER);
      return u => { const a = start + order.indexOf(u) / list.length * Math.PI * 2; return { x: cx + Math.cos(a) * R, z: cz + Math.sin(a) * R }; };
    });
    const row = () => act(2, 'Line up', list => { const l = lineOf(list, 'line'), cx = mid(list, 'x'), cz = mid(list, 'z'), a = l.order[0], b = l.order[list.length - 1], long = Math.hypot(b.x - a.x, b.z - a.z), d = opt.along === 'x' ? [1, 0] : opt.along === 'z' ? [0, 1] : long > 1e-3 ? [(b.x - a.x) / long, (b.z - a.z) / long] : [1, 0];
      return u => { const t = (l.order.indexOf(u) - (list.length - 1) / 2) * opt.gap * METER; return { x: cx + d[0] * t, z: cz + d[1] * t }; }; });
    const grid = () => act(2, 'Grid', list => {
      const cols = Math.ceil(Math.sqrt(list.length)), rows = Math.ceil(list.length / cols), cx = mid(list, 'x'), cz = mid(list, 'z'), step = opt.gap * METER, order = [...list].sort((a, b) => a.z - b.z || a.x - b.x);
      return u => { const k = order.indexOf(u); return { x: cx + (k % cols - (cols - 1) / 2) * step, z: cz + (Math.floor(k / cols) - (rows - 1) / 2) * step }; };
    });
    const face = way => act(way === 'same' ? 2 : 1, 'Face', list => { // the front is the piece's own +Z
      const cx = mid(list, 'x'), cz = mid(list, 'z');
      return u => { if (way === 'same') return { turn: list[0].turn }; const dx = (cx - u.x) * (way === 'away' ? -1 : 1), dz = (cz - u.z) * (way === 'away' ? -1 : 1); return Math.hypot(dx, dz) < 1e-3 ? null : { turn: -Math.atan2(dx, dz) / RAD }; };
    });
    const quarter = way => act(1, 'Turn 90°', () => u => ({ turn: u.turn + way * 90 }));
    const mirror = k => act(1, 'Mirror ' + k.toUpperCase(), list => { const c = mid(list, k); return u => ({ [k]: 2 * c - u[k], turn: (k === 'x' ? 0 : 180) - u.turn }); });
    function swap() { const list = units(); if (list.length !== 2) return hands.say('Choose two pieces to swap.'); return apply(list, (u, k) => { const o = list[1 - k]; return { x: o.x, y: o.y, z: o.z }; }, 'Swap'); }
    const dropEach = () => act(1, 'Drop to the ground', () => u => ({ y: hands.landAt(u.x, u.z, u.y) }));
    const lift = way => act(1, 'Lift', () => u => ({ y: u.y + way * opt.lift * METER }));
    const stack = () => act(2, 'Stack', list => { const order = [...list].sort((a, b) => a.y - b.y), base = order[0], at = new Map(); let y = base.y; for (const u of order) { at.set(u, y); y += u.high; } return u => ({ x: base.x, z: base.z, y: at.get(u) }); });

    /* Scatter is worked from where they stood at its first press, so pressing again does not drift. A move made by hand since then starts it afresh. */
    const dice = seed => () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const near = (a, b) => b && ['x', 'z', 'size'].every(k => Math.abs(a[k] - b[k]) < 0.02) && Math.abs(((a.turn - b.turn + 540) % 360) - 180) < 0.1;
    function randomise(again) {
      const list = units().sort((a, b) => a.key < b.key ? -1 : 1); if (!list.length) return hands.say('Choose a piece that is not locked.');
      if (again) save('seed', opt.seed + 1);
      const keys = list.map(u => u.key).join();
      if (scatter?.keys !== keys || !list.every(u => near(u, scatter.from.get(u.key)) || near(u, scatter.to.get(u.key)))) scatter = { keys, from: new Map(list.map(u => [u.key, { x: u.x, z: u.z, turn: u.turn, size: u.size }])), to: new Map() };
      const roll = dice(opt.seed);
      return apply(list, u => {
        const from = scatter.from.get(u.key), turn = from.turn + (roll() * 2 - 1) * opt.turn, size = from.size * Math.max(1 + (roll() * 2 - 1) * opt.size / 100, 0.1), a = roll() * Math.PI * 2, d = Math.sqrt(roll()) * opt.move * METER;
        const to = { x: from.x + Math.cos(a) * d, z: from.z + Math.sin(a) * d, turn: ((turn % 360) + 360) % 360, size }; scatter.to.set(u.key, to); return to;
      }, 'Randomise');
    }
    function copy() { const [u] = units(); const p = u ?? hands.pieces()[0]; if (!p) return hands.say('Choose a piece to copy from.'); copied = { x: p.x, y: p.y, z: p.z, turn: p.turn, size: p.size }; hands.say('Numbers copied.'); }
    function paste() {
      if (!copied) return hands.say('Copy the numbers of a piece first.');
      const take = Object.fromEntries(Object.keys(ticks).filter(k => ticks[k]).map(k => [k, copied[k]]));
      return act(1, 'Paste numbers', () => () => take);
    }
    function nudge(way, up = 0) { // way: [right, ahead] as seen, kept to the nearest world axis
      const step = hands.snap.move > 0 ? hands.snap.move : 1, look = camera.getWorldDirection(new THREE.Vector3()), f = Math.abs(look.x) > Math.abs(look.z) ? [Math.sign(look.x), 0] : [0, Math.sign(look.z) || -1];
      return act(1, 'Nudge', () => u => ({ x: u.x + (-f[1] * way[0] + f[0] * way[1]) * step, z: u.z + (f[0] * way[0] + f[1] * way[1]) * step, y: u.y + up * step }));
    }

    const some = () => free().length > 0;
    const command = (id, title, keys, run, enabled = some) => editor.command({ id: 'arrange.' + id, title, group: 'Arrange', keys, run, enabled });
    [['all', 'All handles'], ['move', 'Move handles'], ['turn', 'Turn handle'], ['size', 'Size handle']].forEach(([m, title], k) => command(m, title, 'Digit' + (k + 1), () => { hands.mode = m; hands.say(title); }, () => true));
    command('space', 'Own or world axes', 'KeyO', () => { hands.space = hands.space === 'own' ? 'world' : 'own'; hands.say(hands.space === 'own' ? 'Handles follow the piece.' : 'Handles follow the world.'); }, () => true);
    for (const [k, name] of [['x', 'X'], ['z', 'Z'], ['y', 'height']]) command('align-' + k, 'Align ' + name, [], () => align(k));
    for (const [k, name] of [['x', 'along X'], ['z', 'along Z'], ['line', 'between the furthest two']]) command('distribute-' + k, 'Distribute ' + name, [], () => distribute(k));
    command('spacing', 'Set the spacing', [], spacing); command('ring', 'Arrange in a ring', [], ring); command('line', 'Arrange in a line', [], row); command('grid', 'Arrange in a grid', [], grid);
    command('face-in', 'Face the middle', [], () => face('in')); command('face-away', 'Face away', [], () => face('away')); command('face-same', 'Face the same way', [], () => face('same'));
    command('left', 'Turn 90° left', 'BracketLeft', () => quarter(-1)); command('right', 'Turn 90° right', 'BracketRight', () => quarter(1));
    command('mirror-x', 'Mirror across X', [], () => mirror('x')); command('mirror-z', 'Mirror across Z', [], () => mirror('z')); command('swap', 'Swap two pieces', [], swap);
    command('drop', 'Drop each to the ground', 'Shift+End', dropEach); command('up', 'Lift', [], () => lift(1)); command('down', 'Lower', [], () => lift(-1)); command('stack', 'Stack on each other', [], stack);
    command('random', 'Randomise', [], () => randomise(false)); command('again', 'Randomise again', [], () => randomise(true));
    command('copy', 'Copy numbers', 'Ctrl+Alt+KeyC', copy, () => hands.pieces().length > 0); command('paste', 'Paste numbers', 'Ctrl+Alt+KeyV', paste);
    for (const [key, name, way] of [['ArrowUp', 'away', [0, 1]], ['ArrowDown', 'closer', [0, -1]], ['ArrowLeft', 'left', [-1, 0]], ['ArrowRight', 'right', [1, 0]]]) command('nudge-' + name, 'Nudge ' + name, 'Alt+' + key, () => nudge(way));
    command('nudge-up', 'Nudge up', 'Alt+PageUp', () => nudge([0, 0], 1)); command('nudge-down', 'Nudge down', 'Alt+PageDown', () => nudge([0, 0], -1));

    let modes, own;
    const panel = editor.panel({ id: 'arrange', title: 'Arrange', icon: '⟷', side: 'left', order: 30,
      build(el) {
        const { ui } = editor, b = (label, id) => ui.button(label, () => editor.run('arrange.' + id), editor.commands.get('arrange.' + id)?.title);
        const num = (label, k, min = 0) => ui.number(label, opt[k], v => save(k, v), { min });
        modes = ['all', 'move', 'turn', 'size'].map(m => { const x = b(m[0].toUpperCase() + m.slice(1), m); x.dataset.mode = m; return x; }); own = b('Own axes', 'space');
        el.append(
          ui.group('Handles', ui.row(...modes), ui.row(own)),
          ui.group('Align', ui.select('To', opt.rel, [['lowest', 'Lowest'], ['middle', 'Middle'], ['highest', 'Highest']], v => save('rel', v)), ui.row(b('X', 'align-x'), b('Z', 'align-z'), b('Height', 'align-y'))),
          ui.group('Space out', ui.row(b('Even X', 'distribute-x'), b('Even Z', 'distribute-z'), b('Even line', 'distribute-line')), num('Spacing (m)', 'gap'), ui.select('Along', opt.along, [['x', 'X'], ['z', 'Z'], ['line', 'Furthest two']], v => save('along', v)), ui.row(b('Space', 'spacing'), b('Line', 'line'), b('Grid', 'grid'))),
          ui.group('Ring', num('Radius (m, 0 keeps)', 'radius'), ui.row(b('Ring', 'ring'))),
          ui.group('Facing', ui.row(b('Middle', 'face-in'), b('Away', 'face-away'), b('Same', 'face-same')), ui.row(b('90° left', 'left'), b('90° right', 'right'))),
          ui.group('Flip', ui.row(b('Mirror X', 'mirror-x'), b('Mirror Z', 'mirror-z'), b('Swap', 'swap'))),
          ui.group('Height', num('Lift by (m)', 'lift'), ui.row(b('Up', 'up'), b('Down', 'down'), b('Drop each', 'drop'), b('Stack', 'stack'))),
          ui.group('Randomise', num('Turn (°)', 'turn'), num('Size (%)', 'size'), num('Position (m)', 'move'), num('Seed', 'seed'), ui.row(b('Randomise', 'random'), b('Again', 'again'))),
          ui.group('Numbers', ui.row(...[['x', 'X'], ['y', 'Height'], ['z', 'Z'], ['turn', 'Turn'], ['size', 'Size']].map(([k, name]) => ui.toggle(name, ticks[k], v => { ticks[k] = v; }))), ui.row(b('Copy', 'copy'), b('Paste', 'paste'))));
      },
      refresh() { if (!modes) return; for (const x of modes) x.setAttribute('aria-pressed', String(x.dataset.mode === hands.mode)); own.setAttribute('aria-pressed', String(hands.space === 'own')); } });
    return { panel };
  })();
