  /* The tree: everything that stands on the island, by set and by kind, beside the Shape toolbar while that is open.
     A press on a row chooses it, as a click in the view does; Shift adds. ◎ goes there. What grew with the island can only be visited. */
  const tree = (() => {
    const SETS = { plinth: 'Book platform', book: 'Book', baskets: 'Baskets', 'sitting-spot': 'Sitting stones', 'spot-demo': 'Ring of stones', risers: 'Rising columns' };
    const MANY = { cap: 'Platform stones', basket: 'Baskets', seat: 'Sitting stones', column: 'Columns', boulder: 'Stones', menhir: 'Standing stones', slab: 'Slabs', block: 'Blocks', book: 'Book', plinth: 'Lectern', shelter: 'Shelter', stick: 'Measuring sticks' };
    const spread = new Set(['placed']), rows = new Map(), panel = $('tree'), body = $('treebody'), narrow = matchMedia('(max-width: 759px)');
    let seen = null, marked = '', small = narrow.matches;
    const named = id => SETS[id] ?? id[0].toUpperCase() + id.slice(1).replace(/-/g, ' '), one = s => hands.names[s.shape] ?? s.shape[0].toUpperCase() + s.shape.slice(1);
    const spot = list => { const n = list.length, mean = k => list.reduce((sum, m) => sum + m[k], 0) / n, x = mean('x'), z = mean('z'); return { x, y: mean('y'), z, wide: Math.max(...list.map(m => Math.hypot(m.x - x, m.z - z) + (m.wide ?? 3))) }; };
    const ofStones = list => spot(list.map(({ box }) => ({ x: (box.min.x + box.max.x) / 2, y: box.max.y, z: (box.min.z + box.max.z) / 2, wide: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 })));
    const piece = (s, name) => ({ key: s.id + '/' + s.item, name, leads: s.id === 'risers' ? null : [{ id: s.id, n: s.item }], at: () => ofStones([s]) });
    function placed() {
      const sets = new Map(); for (const s of builds.stones) (sets.get(s.id) ?? sets.set(s.id, []).get(s.id)).push(s);
      return [...sets].map(([id, list]) => {
        if (list.length === 1) return piece(list[0], named(id));
        const kinds = new Map(); for (const s of list) (kinds.get(s.shape) ?? kinds.set(s.shape, []).get(s.shape)).push(s);
        const pieces = all => all.length === 1 ? [piece(all[0], one(all[0]))] : all.map((s, k) => piece(s, `${one(s)} ${k + 1}`));
        return { key: 'set:' + id, name: named(id), whole: id === 'risers' ? null : id, count: list.length, at: () => ofStones(list),
          kids: () => kinds.size === 1 ? pieces(list) : [...kinds].flatMap(([shape, all]) => all.length === 1 ? pieces(all) : [{ key: `kind:${id}/${shape}`, name: MANY[shape] ?? one(all[0]), count: all.length, leads: all.map(s => ({ id, n: s.item })), at: () => ofStones(all), kids: () => pieces(all) }]) };
      });
    }
    const isMarked = () => [...builds.recipes].filter(([, r]) => isMark(r)).map(([id]) => id);
    const markAt = id => { const r = builds.recipes.get(id), at = r?.points ? r.points.map(readPoint) : [readPoint(r?.at ?? [0, 0])]; return spot(at.map(([x, y, z]) => ({ x, y: y ?? Math.max(island.height(x, z), 0), z, wide: r?.radius ?? 3 }))); };
    const nearest = list => { const p = camera.position; let best = list[0], least = Infinity; for (const m of list) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < least) { least = d; best = m; } } return { x: best.x, y: Math.max(island.surface(best.x, best.z), 0), z: best.z, wide: 5 }; };
    const wild = (key, name, list, each) => list.length > 100 ? { key, name, count: list.length, at: () => nearest(list) } : ({ key, name, count: list.length, kids: () => list.map((m, k) => ({ key: key + k, name: `${each} ${k + 1}`, at: () => ({ x: m.x, y: Math.max(island.surface(m.x, m.z), 0), z: m.z, wide: m.wide ?? 4 }) })) });
    function roots() {
      const list = placed(), marks_ = isMarked(), loose = island.monoliths.filter(m => !m.of), middle_ = line => { const [x, z] = line[Math.floor(line.length / 2)]; return { x, y: Math.max(island.height(x, z), 0), z, wide: 12 }; };
      return [
        { key: 'placed', name: 'Placed', count: list.length, kids: () => list },
        ...(marks_.length ? [{ key: 'marks', name: 'Marks', count: marks_.length, kids: () => marks_.map(id => ({ key: 'mark:' + id, name: id, mark: id, at: () => markAt(id) })) }] : []),
        { key: 'grown', name: 'Grown here', kids: () => [
          wild('land', 'Column groups', island.groups.filter(g => !g.sea), 'Group'), wild('sea', 'Columns in the sea', island.groups.filter(g => g.sea), 'Group'),
          wild('logs', 'Fallen columns', island.logs, 'Fallen column'), wild('shelf', 'Stone shelves', loose.filter(m => (m.kind === 7 || m.kind === 8) && !m.sea), 'Shelf stone'), wild('reef', 'Stones off shore', loose.filter(m => (m.kind === 7 || m.kind === 8) && m.sea), 'Stone')].filter(q => q.count) },
        { key: 'ground', name: 'Ground', kids: () => [{ key: 'path', name: 'Path', at: () => middle_(TRAIL) }, { key: 'yard', name: 'Sitting place', at: () => spot(YARD.map(([x, z]) => ({ x, y: Math.max(island.height(x, z), 0), z, wide: 0 }))) }] }];
    }
    function goTo({ x, y, z, wide }) { // stand back from it, on the side we came from
      onFoot(false); freed(); takeOff(); speed.set(0, 0, 0);
      const p = camera.position, away = clamp(wide * 2.2, 11, 130), a = Math.hypot(p.x - x, p.z - z) > 1 ? Math.atan2(p.z - z, p.x - x) : 0;
      const free = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].map(turn => { const u = x + Math.cos(a + turn) * away, v = z + Math.sin(a + turn) * away; return [u, Math.max(y + away * 0.55, island.surface(u, v) + 4, 3), v]; });
      const [u, h, v] = free.find(q => q[1] < y + away * 0.8) ?? free[0]; p.set(u, h, v);
      const dx = x - u, dz = z - v; facing.set(0, Math.atan2(-dx, -dz), 0); gimbal.spin = 0; gimbal.toPitch = gimbal.pitch = Math.atan2(y - h, Math.hypot(dx, dz)); gimbal.busy = true; draw();
    }
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    function row(node, deep) {
      const li = el('li'), line = el('div', 'row'), open = node.kids && spread.has(node.key); line.style.paddingLeft = deep * 14 + 'px';
      const turn = () => { if (spread.has(node.key)) spread.delete(node.key); else spread.add(node.key); fill(li, node, deep, twist); show(); };
      const twist = el(node.kids ? 'button' : 'span', 'twist', node.kids ? '▸' : ''); if (node.kids) { twist.setAttribute('aria-label', 'Open ' + node.name); twist.onclick = turn; }
      const name = el('button', 'name', node.name), can = node.leads || node.whole || node.mark;
      name.onclick = e => { if (node.mark) hands.pick({ mark: node.mark }); else if (node.whole) hands.pick({ leads: builds.stones.filter(s => s.id === node.whole).slice(0, 1).map(s => ({ id: s.id, n: s.item })), whole: true }); else if (node.leads) hands.pick({ leads: node.leads, whole: false }, e.shiftKey || e.ctrlKey || e.metaKey); else if (node.kids) turn(); else goTo(node.at()); };
      line.append(twist, name); if (node.count !== undefined) name.append(el('small', '', node.count));
      if (node.at) { const go = el('button', 'go', '◎'); go.title = 'Go there'; go.setAttribute('aria-label', 'Go to ' + node.name); go.onclick = () => goTo(node.at()); line.append(go); }
      li.append(line); rows.set(node.key, { line, name, node, can }); if (node.kids) fill(li, node, deep, twist, open); return li;
    }
    function fill(li, node, deep, twist) {
      li.querySelector(':scope > ul')?.remove(); const open = spread.has(node.key); twist.setAttribute('aria-expanded', String(open));
      if (open) { const ul = el('ul'); ul.append(...node.kids().map(kid => row(kid, deep + 1))); li.append(ul); }
    }
    function show() { // light the rows of what is chosen
      const { mark, keys, whole } = hands.chosen ?? {};
      for (const [key, r] of rows) { if (!r.line.isConnected) { rows.delete(key); continue; } const lit = mark ? r.node.mark === mark : Boolean(keys?.has(key) || (whole && r.node.whole && [...keys].some(k => k.startsWith(r.node.whole + '/')))); r.line.classList.toggle('lit', lit); if (r.can) r.name.setAttribute('aria-pressed', String(lit)); }
    }
    function reveal() { // open the way to what was chosen in the view
      const { mark, leads, whole } = hands.chosen ?? {}, lead = leads?.at(-1); let key = null, more = false; const need = k => { if (!spread.has(k)) { spread.add(k); more = true; } };
      if (mark) { need('marks'); key = 'mark:' + mark; }
      else if (lead) { const list = builds.stones.filter(s => s.id === lead.id), s = list.find(s => s.item === lead.n); need('placed'); if (whole && list.length > 1) key = 'set:' + lead.id; else if (s) { key = lead.id + '/' + lead.n; if (list.length > 1) need('set:' + lead.id); if (list.some(o => o.shape !== s.shape) && list.filter(o => o.shape === s.shape).length > 1) need(`kind:${lead.id}/${s.shape}`); } }
      if (more) build(); else show(); if (key) rows.get(key)?.line.scrollIntoView({ block: 'nearest' });
    }
    function build() { const top = body.scrollTop; rows.clear(); seen = builds.stones; marked = isMarked().join(); const ul = el('ul'); ul.append(...roots().map(node => row(node, 0))); body.replaceChildren(ul); body.scrollTop = top; show(); }
    const size = () => { panel.classList.toggle('small', small); $('treefold').textContent = small ? 'Show' : 'Hide'; $('treefold').setAttribute('aria-expanded', String(!small)); };
    $('treefold').onclick = () => { small = !small; size(); if (!small) reveal(); };
    panel.addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }); // so the keys go on steering
    let own = false;
    hands.told = () => { if (!panel.open || small) return; if (builds.stones !== seen) build(); if (own) show(); else reveal(); };
    hands.opened = want => { panel.open = want; if (want) { size(); build(); } };
    const pick = hands.pick; hands.pick = (...all) => { own = true; try { pick(...all); } finally { own = false; } };
    setInterval(() => { if (panel.open && !small && (builds.stones !== seen || isMarked().join() !== marked)) build(); }, 400);
    return { build, goTo };
  })();
