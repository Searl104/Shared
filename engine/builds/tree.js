  /* The tree: everything that stands on the island, in folders, by set and by kind, beside the Shape toolbar while that is open.
     A press on a row chooses it, as a click in the view does; Ctrl adds or lets go, Shift takes all between. Press twice, or F2, to rename. A set can be dragged to another folder.
     The eye hides, the lock keeps from being moved, ◎ goes there. What grew with the island can only be visited. */
  const tree = (() => {
    const SETS = { plinth: 'Platform', book: 'Book', baskets: 'Baskets', 'sitting-spot': 'Sitting stones', 'spot-demo': 'Ring of stones', risers: 'Rising columns' };
    const FOLDERS = { plinth: 'Book hill', book: 'Book hill', 'spot-demo': 'Ring and path', baskets: 'Sitting place', 'sitting-spot': 'Sitting place', risers: 'Sky events' }, LAST = 'Unfiled', ORDER = ['Book hill', 'Ring and path', 'Sitting place', 'Sky events'];
    const MANY = { cap: 'Platform stones', basket: 'Baskets', seat: 'Sitting stones', column: 'Columns', boulder: 'Stones', menhir: 'Standing stones', slab: 'Slabs', block: 'Blocks', book: 'Book', plinth: 'Lectern', shelter: 'Shelter', stick: 'Measuring sticks' };
    const PLANTS = ['Bushes', 'Ferns', 'Reeds', 'Rushes', 'Dune grass', 'Sea grass'];
    const spread = new Set(ORDER.map(name => 'folder:' + name)), flipped = new Set(), rows = new Map(), panel = $('tree'), body = $('treebody'), seek = $('treeseek'), fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let signed = '', seen = null, small = matchMedia('(max-width: 759px)').matches, sought = '', last = null, editing = false, dragged = null, unseen = new Set();
    const named = id => builds.recipes.get(id)?.name || (SETS[id] ?? id[0].toUpperCase() + id.slice(1).replace(/-/g, ' ')), folderOf = id => builds.recipes.get(id)?.folder || FOLDERS[id] || LAST;
    const spot = list => { const n = list.length, mean = k => list.reduce((sum, m) => sum + m[k], 0) / n, x = mean('x'), z = mean('z'); return { x, y: mean('y'), z, wide: Math.max(...list.map(m => Math.hypot(m.x - x, m.z - z) + (m.wide ?? 3))) }; };
    const ofStones = list => spot(list.map(({ box }) => ({ x: (box.min.x + box.max.x) / 2, y: box.max.y, z: (box.min.z + box.max.z) / 2, wide: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 })));
    const whereOf = list => { const there = list.filter(s => s.box); return there.length ? () => ofStones(there) : null; };
    const veiled = refs => refs.length > 0 && refs.every(q => unseen.has(q.id + '/' + q.n)), shutIn = refs => refs.length > 0 && refs.every(q => hands.isLocked(q.id, q.n));
    const refsOf = list => list.map(s => ({ id: s.id, n: s.item }));

    /* What there is. Each row: its key, name and count, what it holds, where it is, and what can be done with it. */
    const piece = (s, name) => { const fixed = s.id === 'risers', refs = refsOf([s]); return { key: s.id + '/' + s.item, name: name ?? hands.nameOf(s), at: whereOf([s]), ...(fixed ? {} : { leads: refs, refs, flags: refs, called: refs[0] }) }; };
    function setOf(id, list) {
      const fixed = id === 'risers', refs = refsOf(list), can = fixed ? {} : { set: id, refs, flags: [{ id }], called: { id } };
      if (list.length === 1) return { ...piece(list[0], named(id)), ...can, leads: fixed ? null : refs, movable: id };
      const kinds = new Map(); for (const s of list) (kinds.get(s.shape) ?? kinds.set(s.shape, []).get(s.shape)).push(s);
      return { key: 'set:' + id, name: named(id), count: list.length, at: whereOf(list), movable: id, whole: !fixed, ...can,
        kids: () => kinds.size === 1 ? list.map(s => piece(s)) : [...kinds].flatMap(([shape, all]) => { const some = refsOf(all); return all.length === 1 ? [piece(all[0])] : [{ key: `kind:${id}/${shape}`, name: MANY[shape] ?? shape, count: all.length, at: whereOf(all), leads: some, refs: some, flags: some, kids: () => all.map(s => piece(s)) }]; }) };
    }
    function folders() {
      const sets = new Map(), all = new Map(); for (const s of [...builds.stones, ...(builds.hidden ?? [])]) (sets.get(s.id) ?? sets.set(s.id, []).get(s.id)).push(s);
      for (const [id, list] of sets) { list.sort((a, b) => a.item - b.item); const name = folderOf(id); (all.get(name) ?? all.set(name, []).get(name)).push(setOf(id, list)); }
      const place = name => name === LAST ? 99 : ORDER.includes(name) ? ORDER.indexOf(name) : 50;
      return [...all].sort((a, b) => place(a[0]) - place(b[0]) || a[0].localeCompare(b[0])).map(([name, list]) => { const own = list.filter(q => q.set); return { key: 'folder:' + name, name, folder: name, count: list.length, kids: () => list, ...(own.length ? { refs: own.flatMap(q => q.refs), flags: own.flatMap(q => q.flags) } : {}), ids: list.map(q => q.movable) }; });
    }
    const isMarked = () => [...builds.recipes].filter(([, r]) => isMark(r));
    const markAt = r => { const at = r?.points ? r.points.map(readPoint) : [readPoint(r?.at ?? [0, 0])]; return spot(at.map(([x, y, z]) => ({ x, y: y ?? Math.max(island.height(x, z), 0), z, wide: r?.radius ?? 3 }))); };
    const ground = (x, z) => Math.max(island.surface(x, z), 0);
    const nearest = list => { const p = camera.position; let best = list[0], least = Infinity; for (const m of list) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < least) { least = d; best = m; } } return { x: best.x, y: ground(best.x, best.z), z: best.z, wide: 5 }; };
    const wild = (key, name, list, each) => list.length > 100 ? { key, name, count: list.length, at: () => nearest(list) } : { key, name, count: list.length, kids: () => list.map((m, k) => ({ key: key + k, name: `${each} ${k + 1}`, at: () => ({ x: m.x, y: ground(m.x, m.z), z: m.z, wide: m.wide ?? 4 }) })) };
    function plants() {
      const kinds = PLANTS.map(() => []); for (const { plants: list } of beds.values()) for (const p of list) if (!p.gone) kinds[p.kind]?.push(p);
      return kinds.map((list, k) => ({ key: 'plant' + k, name: PLANTS[k], count: list.length, at: () => nearest(list) })).filter(q => q.count);
    }
    function roots() {
      const marks_ = isMarked(), loose = island.monoliths.filter(m => !m.of && (m.kind === 7 || m.kind === 8)), halfway = line => { const [x, z] = line[Math.floor(line.length / 2)]; return { x, y: ground(x, z), z, wide: 12 }; };
      return [...folders(),
        ...(marks_.length ? [{ key: 'marks', name: 'Marks', count: marks_.length, kids: () => marks_.map(([id, r]) => ({ key: 'mark:' + id, name: r.name || id, mark: id, called: { mark: id }, flags: [{ id }], veiled: r.hide === true, shut: r.lock === true, at: () => markAt(r) })) }] : []),
        { key: 'island', name: 'Island', kids: () => [
          { key: 'stones', name: 'Stones', kids: () => [
            wild('land', 'Column groups', island.groups.filter(g => !g.sea), 'Group'), wild('sea', 'Columns in the sea', island.groups.filter(g => g.sea), 'Sea group'),
            wild('logs', 'Fallen columns', island.logs, 'Fallen column'), wild('shelf', 'Stone shelves', loose.filter(m => !m.sea), 'Shelf stone'), wild('reef', 'Stones off shore', loose.filter(m => m.sea), 'Stone')].filter(q => q.count) },
          { key: 'ground', name: 'Ground', kids: () => [{ key: 'path', name: 'Path', at: () => halfway(TRAIL) }, { key: 'yard', name: 'Sitting ground', at: () => spot(YARD.map(([x, z]) => ({ x, y: ground(x, z), z, wide: 0 }))) }] },
          { key: 'plants', name: 'Plants', kids: plants }] }];
    }
    function sift(node, inside) { // while searching: what matches, and what leads to it
      if (node.name.toLowerCase().includes(sought)) return { ...node, forced: false };
      const kids = node.kids?.().map(kid => sift(kid, true)).filter(Boolean); return kids?.length ? { ...node, forced: true, kids: () => kids } : null;
    }
    function goTo({ x, y, z, wide }) { // stand back from it, on the side we came from
      onFoot(false); freed(); takeOff(); speed.set(0, 0, 0);
      const p = camera.position, away = clamp(wide * 2.2, 11, 130), a = Math.hypot(p.x - x, p.z - z) > 1 ? Math.atan2(p.z - z, p.x - x) : 0;
      const free = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].map(turn => { const u = x + Math.cos(a + turn) * away, v = z + Math.sin(a + turn) * away; return [u, Math.max(y + away * 0.55, island.surface(u, v) + 4, 3), v]; });
      const [u, h, v] = free.find(q => q[1] < y + away * 0.8) ?? free[0]; p.set(u, h, v);
      const dx = x - u, dz = z - v; facing.set(0, Math.atan2(-dx, -dz), 0); gimbal.spin = 0; gimbal.toPitch = gimbal.pitch = Math.atan2(y - h, Math.hypot(dx, dz)); gimbal.busy = true; draw();
    }

    /* The rows. */
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const button = (cls, sign, says, act) => { const b = el('button', cls, sign); b.title = says; b.setAttribute('aria-label', says); b.onclick = act; return b; };
    const isOpen = node => sought ? Boolean(node.forced) !== flipped.has(node.key) : spread.has(node.key);
    function typed(host, value, done) { // a line to write in, in place of what `host` shows
      const line = el('input', 'write'); line.value = value; line.setAttribute('aria-label', 'Name'); line.maxLength = 60; line.autocomplete = 'off'; editing = true; host.hidden = true; host.after(line); line.focus(); line.select(); let over = false;
      const end = keep => { if (over) return; over = true; editing = false; const text = line.value.trim(); line.remove(); host.hidden = false; if (keep && text && text !== value) done(text); build(); };
      line.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }); line.addEventListener('blur', () => end(true));
    }
    const rename = key => { const r = rows.get(key); if (!r || editing) return; const { node, name } = r; if (node.folder && node.folder !== LAST) typed(name, node.name, text => { spread.add('folder:' + text); hands.file(node.ids, text); }); else if (node.called) typed(name, node.name, text => hands.rename(node.called, text)); };
    function press(node, e, turn) {
      const more = e.ctrlKey || e.metaKey;
      if (node.mark) hands.pick({ mark: node.mark });
      else if (e.shiftKey && last && node.leads) { // all from the last one to this one
        const list = [...(rows.get(node.key).li.parentElement?.children ?? [])].map(li => li.node), a = list.findIndex(q => q.key === last), b = list.indexOf(node);
        hands.pick({ leads: (a < 0 ? [node] : list.slice(Math.min(a, b), Math.max(a, b) + 1)).filter(q => q.leads && !veiled(q.refs)).flatMap(q => q.leads), whole: false }, a < 0); return;
      }
      else if (node.whole && !more) hands.pick({ leads: node.refs.slice(0, 1), whole: true });
      else if (node.leads || node.whole) hands.pick({ leads: node.leads ?? node.refs, whole: false }, more || e.shiftKey);
      else if (node.kids) turn(); else if (node.at) goTo(node.at());
      last = node.key;
    }
    function row(node, deep) {
      const li = el('li'), line = el('div', 'row' + (node.folder || deep === 0 ? ' folder' : '')); line.style.paddingLeft = deep * 13 + 'px'; li.node = node;
      const turn = () => { const list = sought ? flipped : spread; if (!list.delete(node.key)) list.add(node.key); fill(li, node, deep, twist); show(); };
      const twist = node.kids ? button('twist', '▸', 'Open ' + node.name, turn) : el('span', 'twist');
      const name = el('div', 'name', node.name); name.tabIndex = 0; name.setAttribute('role', 'button'); if (node.count !== undefined) name.append(el('small', '', node.count));
      name.onclick = e => press(node, e, turn); name.ondblclick = () => rename(node.key); name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); press(node, e, turn); } };
      line.append(twist, name);
      const off = node.veiled ?? veiled(node.refs ?? []), shut = node.shut ?? shutIn(node.refs ?? []); line.classList.toggle('off', off);
      if (node.flags) {
        const eye = button('sign eye', off ? '○' : '●', (off ? 'Show ' : 'Hide ') + node.name, () => { hands.flag(node.flags, 'hide', !off); later(); }), lock = button('sign lock', shut ? '■' : '□', (shut ? 'Unlock ' : 'Lock ') + node.name, () => { hands.flag(node.flags, 'lock', !shut); later(); });
        eye.setAttribute('aria-pressed', String(off)); lock.setAttribute('aria-pressed', String(shut)); line.append(eye, lock);
      }
      if (node.at) line.append(button('sign go', '◎', 'Go to ' + node.name, () => goTo(node.at())));
      if (fine && node.movable) { line.draggable = true; line.ondragstart = e => { dragged = node.movable; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', node.name); }; line.ondragend = () => { dragged = null; }; }
      if (fine && node.folder) { // a set can be let go here
        line.ondragover = e => { if (dragged) { e.preventDefault(); line.classList.add('drop'); } }; line.ondragleave = () => line.classList.remove('drop');
        line.ondrop = e => { e.preventDefault(); line.classList.remove('drop'); if (dragged && folderOf(dragged) !== node.folder) { spread.add(node.key); hands.file([dragged], node.folder); later(); } dragged = null; };
      }
      li.append(line); rows.set(node.key, { li, line, name, node }); if (node.kids) fill(li, node, deep, twist); return li;
    }
    function fill(li, node, deep, twist) {
      li.querySelector(':scope > ul')?.remove(); const open = isOpen(node); twist.setAttribute('aria-expanded', String(open));
      if (open) { const ul = el('ul'); ul.append(...node.kids().map(kid => row(kid, deep + 1))); li.append(ul); }
    }
    function show() { // light the rows of what is chosen
      const { mark, keys } = hands.chosen ?? {};
      for (const [key, r] of rows) {
        if (!r.line.isConnected) { rows.delete(key); continue; } const { node } = r, lit = mark ? node.mark === mark : Boolean(keys?.size && !node.folder && node.refs?.length && node.refs.every(q => keys.has(q.id + '/' + q.n)));
        r.line.classList.toggle('lit', lit); if (node.leads || node.whole || node.mark) r.name.setAttribute('aria-pressed', String(lit));
      }
    }
    function keyOf() { // the row of what was chosen last, and the rows it lies in
      const { mark, leads, whole } = hands.chosen ?? {}, lead = leads?.at(-1); if (mark) return { key: 'mark:' + mark, way: ['marks'] }; if (!lead) return null;
      const list = [...builds.stones, ...(builds.hidden ?? [])].filter(s => s.id === lead.id), s = list.find(s => s.item === lead.n), way = ['folder:' + folderOf(lead.id)]; if (!s) return null;
      if (whole && list.length > 1) return { key: 'set:' + lead.id, way }; if (list.length > 1) way.push('set:' + lead.id);
      if (list.some(o => o.shape !== s.shape) && list.filter(o => o.shape === s.shape).length > 1) way.push(`kind:${lead.id}/${s.shape}`);
      return { key: lead.id + '/' + lead.n, way };
    }
    function reveal() { // open the way to what was chosen in the view
      const to = keyOf(); if (!to || sought) { show(); return; } const more = to.way.filter(k => !spread.has(k)); more.forEach(k => spread.add(k));
      if (more.length) build(); else show(); last = to.key; rows.get(to.key)?.line.scrollIntoView({ block: 'nearest' });
    }
    const sign = () => JSON.stringify([...builds.recipes].map(([id, r]) => [id, r.name, r.folder, r.names, r.hide, r.lock, r.gone, r.mark && [r.points, r.at]]));
    function build() {
      if (editing) return; const top = body.scrollTop; rows.clear(); seen = builds.stones; signed = sign(); unseen = new Set((builds.hidden ?? []).map(s => s.id + '/' + s.item));
      let list = roots(); if (sought) list = list.map(node => sift(node)).filter(Boolean);
      const ul = el('ul'); ul.append(...list.map(node => row(node, 0))); body.replaceChildren(list.length ? ul : el('p', 'none', 'Nothing by that name.')); body.scrollTop = top; show();
    }
    const later = () => setTimeout(() => { if (panel.open && !small && !editing) build(); }, 0);

    /* The head: search, a new folder, open or shut all, and fold away. */
    seek.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { seek.value = ''; seek.dispatchEvent(new Event('input')); seek.blur(); } });
    seek.addEventListener('input', () => { sought = seek.value.trim().toLowerCase(); flipped.clear(); build(); });
    $('treenew').onclick = () => {
      const ids = [...new Set((hands.chosen?.refs ?? []).map(q => q.id))].filter(id => id !== 'risers'); if (!ids.length) { seek.placeholder = 'First choose what goes in it'; setTimeout(() => { seek.placeholder = 'Search'; }, 2500); return; }
      typed(seek, 'New folder', text => { spread.add('folder:' + text); hands.file(ids, text); });
    };
    $('treeall').onclick = () => { const all = roots(), some = all.some(q => spread.has(q.key)); if (some) spread.clear(); else for (const q of all) { spread.add(q.key); if (q.key === 'island') q.kids().forEach(kid => spread.add(kid.key)); } build(); $('treeall').textContent = some ? '⊞' : '⊟'; };
    const size = () => { panel.classList.toggle('small', small); $('treefold').textContent = small ? 'Show' : 'Hide'; $('treefold').setAttribute('aria-expanded', String(!small)); };
    $('treefold').onclick = () => { small = !small; size(); if (!small) { build(); reveal(); } };
    panel.addEventListener('click', e => { if (e.detail) e.target.closest('button, [role="button"]')?.blur(); }); // so the keys go on steering
    addEventListener('keydown', e => { if (e.key !== 'F2' || !panel.open || small || editing || e.target.matches?.('input')) return; const c = hands.chosen; if (!c || (!c.mark && !c.whole && c.leads.length > 1)) return; e.preventDefault(); reveal(); const to = keyOf(); if (to) rename(to.key); });
    let own = false;
    hands.told = () => { if (!panel.open || small || editing) return; if (builds.stones !== seen) build(); if (own) show(); else reveal(); };
    hands.opened = want => { panel.open = want; if (want) { size(); if (!small) build(); } };
    const pick = hands.pick; hands.pick = (...all) => { own = true; try { pick(...all); } finally { own = false; } };
    setInterval(() => { if (panel.open && !small && !editing && !dragged && (builds.stones !== seen || sign() !== signed)) build(); }, 400);
    return { build, goTo };
  })();
