  /* Changes to the recipes themselves: names, folders, hiding and locking, copies, new things, and exact places for many at once. Each is one step to undo.
     They join `hands`, so everything is asked for in one place. */
  Object.assign(hands, (() => {
    const RAD = Math.PI / 180, r = v => +v.toFixed(3), { finish, keep, clean, renew, choose, say, stones, titled, pieceOf } = hands.inner;
    const plain = s => hands.names[s.shape] || s.shape[0].toUpperCase() + s.shape.slice(1), numbers = new Map(); let counted = null;
    const nameOf = s => { // its own name, or what it is and which of them, hidden ones counted too
      const own = builds.recipes.get(s.id)?.names?.[s.item]; if (own) return own;
      if (counted !== builds.stones) { counted = builds.stones; numbers.clear(); const kin = {}; for (const o of [...builds.stones, ...builds.hidden].sort((a, b) => a.item - b.item)) numbers.set(o.id + '/' + o.item, (kin[o.id + o.shape] ??= []).push(o) && [kin[o.id + o.shape].length, kin[o.id + o.shape]]); }
      const [n, all] = numbers.get(s.id + '/' + s.item) ?? [1, [s]]; return all.length > 1 ? `${plain(s)} ${n}` : plain(s);
    };
    async function alter(ids, how, title = 'Settings') { // change what recipes say about themselves
      finish(); const entries = [...new Set(ids)].filter(id => builds.recipes.has(id)).map(id => { const recipe = clean(builds.recipes.get(id)); how(recipe, id); return [id, clean(recipe)]; });
      if (!entries.length) return; await keep(entries, title); renew();
    }
    const flag = (refs, what, want) => alter(refs.map(q => q.id ?? q.mark), (recipe, id) => {
      const mine = refs.filter(q => (q.id ?? q.mark) === id), all = [...builds.stones, ...builds.hidden].filter(s => s.id === id).map(s => s.item), now = new Set(recipe[what] === true ? all : recipe[what] ?? []);
      if (mine.some(q => q.n === undefined)) { if (want) recipe[what] = true; else delete recipe[what]; return; }
      for (const { n } of mine) if (want) now.add(n); else now.delete(n);
      if (now.size) recipe[what] = [...now]; else delete recipe[what];
    });
    const rename = (to, name) => { if (!to) return; name = String(name ?? '').trim().slice(0, 60); return alter([to.id ?? to.mark], recipe => { if (to.n === undefined) { if (name) recipe.name = name; else delete recipe.name; } else { recipe.names = { ...recipe.names }; if (name) recipe.names[to.n] = name; else delete recipe.names[to.n]; } }); };
    const file = (ids, folder) => alter(ids, recipe => { if (folder) recipe.folder = String(folder).trim().slice(0, 40); else delete recipe.folder; });
    const unused = (base_, taken = []) => { let n = 1; while (builds.recipes.has(`${base_}-${n}`) || taken.includes(`${base_}-${n}`)) n++; return `${base_}-${n}`; };
    async function duplicate() {
      const chosen = hands.chosen; if (!chosen) return; finish(); const entries = [], leads = [];
      if (chosen.mark) { const recipe = clean(builds.recipes.get(chosen.mark)), id = unused(chosen.mark); if (recipe.points) recipe.points = recipe.points.map(p => { const q = readPoint(p); q[0] += 4; return pointText(q); }); else if (recipe.at) recipe.at[0] += 4; await keep([[id, recipe]]); choose({ mark: id }); return; }
      const list = stones(); if (list.some(s => s.shape === 'book')) { say('There is only one book, so it can’t be copied.'); return; }
      const wide = Math.max(...list.map(s => s.m.x)) - Math.min(...list.map(s => s.m.x)) + Math.max(...list.map(s => s.box.max.x - s.box.min.x));
      for (const from of new Set(list.map(s => s.id))) {
        const recipe = clean(builds.recipes.get(from)), id = unused(from + '-copy', entries.map(q => q[0])), mine = list.filter(s => s.id === from); recipe.seed ??= from; recipe.only = mine.map(s => s.item); recipe.shift = { ...recipe.shift }; for (const k of ['lock', 'hide', 'without']) delete recipe[k]; recipe.name = titled(from) + ' copy';
        for (const s of mine) recipe.shift[s.item] = { ...recipe.shift[s.item], x: r((recipe.shift[s.item]?.x ?? 0) + wide) }; entries.push([id, recipe]); leads.push(...mine.map(s => ({ id, n: s.item })));
      }
      await keep(entries, 'Copy'); choose({ leads, whole: false }); say('Copied beside the first. Move it where you like.');
    }
    const KINDS = { column: { shape: 'column', size: 3.3, tall: 12 }, boulder: { shape: 'boulder', size: 4 }, menhir: { shape: 'menhir', size: 10 }, slab: { shape: 'slab', size: 6 }, block: { shape: 'block', size: 4 }, seat: { shape: 'seat', size: 3 }, cap: { shape: 'cap', size: 19 }, basket: { shape: 'basket', size: 2.3 } };
    async function make(kind) { // something new, where the laser points
      const met = headset.through(() => laser.cast({ view: [0, 0] })); if (!KINDS[kind]) return; if (!met.point || met.away > 320) { say('Look at the ground where it should stand, then choose again.'); return; }
      finish(); const id = unused(kind), [x, y, z] = met.point, recipe = { how: 'one', at: [r(x), r(z)], loose: 0, seed: id, name: hands.names[kind] ?? kind, folder: 'Added', ...KINDS[kind] }; if (y - island.height(x, z) > 0.3) recipe.lift = r(y - island.height(x, z)); // on top of what is there
      await keep([[id, recipe]], 'Add ' + recipe.name); const s = builds.stones.find(s => s.id === id); if (!s) { say('That could not be made here.'); return; }
      choose({ leads: [{ id, n: s.item }], whole: false }); if (matchMedia('(pointer: fine)').matches && !headset.on) hands.look(true);
    }
    async function edit(entries, title) { finish(); entries = entries.map(([id, recipe]) => [id, recipe && clean(recipe)]); if (!entries.length) return; await keep(entries, title); renew(); }
    function transform(list, title = 'Arrange') { // put pieces at exact places: [{ id, n, x, y, z, turn (degrees clockwise), size }], leaving out what stays
      const all = new Map(); finish();
      for (const to of list) {
        const s = builds.stones.find(s => s.id === to.id && s.item === to.n); if (!s || hands.isLocked(to.id, to.n) || s.id === 'risers') continue;
        const now = { ...pieceOf(s), ...Object.fromEntries(Object.entries(to).filter(([, v]) => Number.isFinite(v))) }, recipe = all.get(s.id) ?? all.set(s.id, clean(builds.recipes.get(s.id))).get(s.id), raw = s.raw;
        (recipe.shift ??= {})[s.item] = { x: r(now.x - raw.x), y: r(now.y - raw.y), z: r(now.z - raw.z), turn: r(now.turn + raw.turn / RAD), size: +(now.size / raw.size).toFixed(6) };
      }
      return edit([...all], title);
    }
    return { nameOf, flag, rename, file, unused, duplicate, add: make, edit, transform, kinds: KINDS };
  })());

