  // history
  /* The History panel: undo steps, saved versions, the layout as a file, and copy and paste. Every change goes through hands.edit, as one step. */
  const chronicle = (() => {
    const { ui } = editor, { el, button } = ui, MOST = 20, BIG = 200000, CLIP = 'island-shape:';
    let panel = null, parts = null, versions = [], asking = null, comparing = null, naming = null, info = '', saved = null, busy = false, visit = false, drawn = '';
    const tell = text => { info = text; hands.say(text); redraw(true); };
    const ask = (text, yes, label = 'Yes') => { asking = { text, yes, label }; panel.set(true); redraw(true); };

    /* The layout now: every recipe that is not a mark's preview. */
    const layout = () => Object.fromEntries([...builds.recipes].filter(([, r]) => !r.preview).map(([id, r]) => [id, JSON.parse(JSON.stringify(r))]));
    const canon = v => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map(key => [key, o[key]])) : o);
    const differ = then => {
      const now = layout(), out = { added: [], removed: [], changed: [], entries: [], locked: 0 };
      for (const id of new Set([...Object.keys(now), ...Object.keys(then)])) {
        const a = Object.hasOwn(now, id) ? now[id] : null, b = Object.hasOwn(then, id) ? then[id] : null;
        if (id === 'risers' || canon(a) === canon(b)) continue;
        const here = a && !a.gone, there = b && !b.gone;
        if (here || there) out[!there ? 'added' : !here ? 'removed' : 'changed'].push(id);
        if (a?.lock) out.locked++; else out.entries.push([id, b && structuredClone(b)]);
      }
      return out;
    };
    const summary = d => `${d.added.length} added, ${d.removed.length} removed, ${d.changed.length} changed since` + (d.locked ? `; ${d.locked} locked, left alone` : '');
    function replace(then, title) {
      const d = differ(then); if (!d.entries.length) return tell('Nothing to change.');
      ask(`${title}? Since then: ${summary(d)}. Undo brings the present back.`, async () => { await hands.edit(differ(then).entries, title); tell(title + ': done.'); }, 'Restore');
    }

    /* Is a recipe from outside fit to be kept? */
    const finite = v => typeof v === 'number' ? Number.isFinite(v) : !v || typeof v !== 'object' || Object.values(v).every(finite);
    function sane(id, r) {
      try {
        if (!/^[^\/\u0000-\u001f]{1,120}$/.test(id) || id === '.' || id === '..' || id === '__proto__' || !r || typeof r !== 'object' || Array.isArray(r) || !finite(r) || JSON.stringify(r).length > 100000) return false;
        if (r.gone) return true;
        if (['only', 'without'].some(k => r[k] !== undefined && !Array.isArray(r[k]))) return false;
        if (isMark(r)) return (Array.isArray(r.points) ? r.points : r.at ? [r.at] : []).map(readPoint).every(p => Number.isFinite(p[0]) && Number.isFinite(p[2]));
        const list = layOut({ ...r, id }, island.height);
        return list.length <= 3000 && list.every(s => Number.isFinite(s.x + s.y + s.z + s.size) && (s.shape === 'clearing' || s.shape === 'orb' || builds.stand(s, id)));
      } catch { return false; }
    }

    /* Where versions are kept: this browser, and the owner's database if it takes them. */
    let base = null, loaded = null, asked = false;
    const open = () => base ??= new Promise((done, no) => { const q = indexedDB.open('island-editor', 1); q.onupgradeneeded = () => q.result.createObjectStore('versions', { keyPath: 'id' }); q.onsuccess = () => done(q.result); q.onerror = () => no(q.error); });
    const store = async (mode, act) => { const t = (await open()).transaction('versions', mode), q = act(t.objectStore('versions')); return new Promise((done, no) => { t.oncomplete = () => done(q.result); t.onerror = t.onabort = () => no(t.error); }); };
    async function local(v) {
      try { await store('readwrite', s => s.put(v)); return true; } catch { /* the small store, then */ }
      const list = [...editor.kept('versions', []).filter(o => o.id !== v.id), v]; if (JSON.stringify(list).length > 2e6) return false;
      editor.keep('versions', list); return editor.kept('versions', []).some(o => o.id === v.id);
    }
    const merge = list => { for (const v of list) if (!versions.some(o => o.id === v.id)) versions.push(v); versions.sort((a, b) => b.time - a.time); };
    async function load() {
      await (loaded ??= (async () => { let list = []; try { list = await store('readonly', s => s.getAll()); } catch { /* none there */ } merge([...list, ...editor.kept('versions', [])]); })());
      if (!asked && log.db) {
        asked = true;
        try { const q = await log.db.collection('laser').get(); merge(q.docs.filter(d => d.id.startsWith('version-')).map(d => ({ ...d.data(), id: d.id }))); } catch { /* not its owner */ }
      }
      redraw(true);
    }
    async function write(v) { // returns what to say about where it went
      const here = await local(v); let there = false, big = new TextEncoder().encode(JSON.stringify(v)).length > BIG;
      if (!big && log.db) try { await log.db.doc('laser/' + v.id).set(v); there = true; } catch { /* stays in this browser */ }
      return there ? here ? 'Kept here and in the database.' : 'Kept in the database.' : (here ? 'Kept in this browser only.' : 'Could not be kept beyond this visit.') + (big ? ' Too large for the database.' : '');
    }
    async function forget(v) {
      versions = versions.filter(o => o.id !== v.id); if (comparing === v.id) comparing = null;
      try { await store('readwrite', s => s.delete(v.id)); } catch { /* none there */ }
      editor.keep('versions', editor.kept('versions', []).filter(o => o.id !== v.id));
      try { await log.db?.doc('laser/' + v.id).delete(); } catch { /* not its owner */ }
      redraw(true);
    }
    const snapshot = (name, auto) => { const time = Date.now(); return { id: 'version-' + time, name, time, auto, pieces: builds.stones.length + builds.hidden.length, data: JSON.stringify(layout()) }; };
    async function add(v) { merge([v]); const where = await write(v); tell(`“${v.name}” saved. ${where}`); }
    async function save() {
      panel.set(true); const v = snapshot(parts?.name.input.value.trim() || 'Version ' + new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }), false);
      await load();
      const go = () => { if (parts) parts.name.input.value = ''; return add(v); };
      if (versions.length < MOST) return go();
      const old = versions.slice(MOST - 1);
      ask(`There are ${versions.length} versions, and ${MOST} is the most. Drop “${old.at(-1).name}”${old.length > 1 ? ` and ${old.length - 1} more` : ''} to make room?`, async () => { for (const o of old) await forget(o); await go(); }, 'Drop and save');
    }
    async function before(v) { // the automatic one replaces the last automatic one
      await load(); for (const o of versions.filter(o => o.auto)) await forget(o);
      if (versions.length >= MOST) return tell(`No room for “Before this visit”: ${MOST} versions are kept.`);
      merge([v]); await write(v); redraw(true);
    }

    /* Watching what is written: whether it was kept, and the first change of the visit. */
    for (const name of ['change', 'back', 'again']) {
      const act = marks[name];
      marks[name] = async (...what) => {
        if (name === 'change' && !visit) { visit = true; before(snapshot('Before this visit', true)).catch(console.warn); }
        const going = act(...what); queueMicrotask(() => redraw());
        const out = await going; saved = name === 'back' ? out.kept : out; redraw(); return out;
      };
    }

    /* Going back and forward to a step. */
    async function goTo(length) {
      if (busy) return; busy = true; redraw(true);
      try {
        while (marks.past.length !== length) {
          const had = marks.past.length, was = saved; await (had > length ? hands.undo() : hands.redo());
          if (marks.past.length === had || was && saved === false) break;
        }
      } finally { busy = false; redraw(true); }
    }

    /* The layout as a file. */
    let downloads = null; window.claude?.use?.('downloads').then(d => { downloads = d; }, () => {});
    async function download() {
      const data = new Blob([JSON.stringify({ kind: 'island-layout', time: new Date().toISOString(), recipes: layout() }, null, 1)], { type: 'application/json' }), filename = `island-layout-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
      try {
        if (downloads) await downloads.save({ filename, data });
        else { const a = el('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
        tell('Layout downloaded.');
      } catch (error) { tell(error?.code === 'declined' ? 'Not saved.' : 'The file could not be saved from this window.'); }
    }
    const picker = el('input'); picker.type = 'file'; picker.accept = '.json,application/json';
    picker.onchange = async () => {
      const file = picker.files[0]; picker.value = ''; if (!file) return; panel.set(true);
      try {
        if (file.size > 5e6) throw new Error('That file is too large.');
        const recipes = JSON.parse(await file.text())?.recipes, all = Object.entries(recipes ?? {});
        if (!all.length || Array.isArray(recipes)) throw new Error('That is not a layout file.');
        const bad = all.find(([id, r]) => !sane(id, r)); if (bad) throw new Error(`“${bad[0].slice(0, 40)}” in the file is not a sound recipe. Nothing was changed.`);
        replace(Object.fromEntries(all.filter(([, r]) => !r.preview)), 'Read layout');
      } catch (error) { tell(error instanceof SyntaxError ? 'That file could not be read.' : error.message); }
    };

    /* Copy, cut and paste. */
    let clip = editor.kept('clip', null);
    const lockedChoice = () => { const c = hands.chosen; return c.mark ? builds.recipes.get(c.mark)?.lock === true : c.refs.some(q => hands.isLocked(q.id, q.n)); };
    function copy() {
      const c = hands.chosen; if (!c) return false; const sets = [];
      if (c.mark) { const recipe = structuredClone(builds.recipes.get(c.mark)); delete recipe.lock; delete recipe.hide; sets.push({ from: c.mark, recipe }); }
      else {
        const list = builds.stones.filter(s => c.keys.has(s.id + '/' + s.item));
        if (list.some(s => s.shape === 'book')) { tell('There is only one book, so it can’t be copied.'); return false; }
        for (const from of new Set(list.map(s => s.id))) {
          if (from === 'risers') continue;
          const recipe = JSON.parse(JSON.stringify(builds.recipes.get(from))), mine = list.filter(s => s.id === from);
          recipe.seed ??= from; recipe.only = mine.map(s => s.item); for (const k of ['lock', 'hide', 'without']) delete recipe[k]; recipe.name = hands.titled(from) + ' copy';
          sets.push({ from, recipe, at: mine.map(s => [s.item, s.said.x, s.said.z]) });
        }
      }
      if (!sets.length) return false;
      clip = { sets }; editor.keep('clip', clip);
      try { navigator.clipboard?.writeText(CLIP + JSON.stringify(clip)).catch(() => {}); } catch { /* this browser's own copy will do */ }
      tell(c.mark ? 'Mark copied.' : `${sets.reduce((n, s) => n + s.at.length, 0)} copied.`); return true;
    }
    async function cut() {
      if (!hands.chosen) return; if (lockedChoice()) return tell('That is locked. It can be copied, not cut.');
      if (copy()) await hands.remove();
    }
    async function held() { // what another tab put on the clipboard, or our own
      try {
        const text = await Promise.race([navigator.clipboard.readText(), new Promise(done => setTimeout(done, 1500, ''))]);
        if (text?.startsWith(CLIP) && text.length < 1e6) { const got = JSON.parse(text.slice(CLIP.length)); if (got.sets?.length && got.sets.every(s => typeof s.from === 'string' && sane(s.from, s.recipe) && finite(s.at))) return got; }
      } catch { /* not allowed, or not ours */ }
      return clip;
    }
    const middle = v => (Math.min(...v) + Math.max(...v)) / 2, round = v => +v.toFixed(3);
    async function paste(inPlace) {
      const aim = inPlace ? null : hands.aim()?.point, got = await held(); if (!got) return tell('Nothing has been copied.');
      if (!inPlace && !aim) return tell('Aim at the ground first.');
      const spots = got.sets.flatMap(s => s.at ? s.at.map(q => [q[1], q[2]]) : (s.recipe.points ?? [s.recipe.at ?? [0, 0]]).map(readPoint).map(p => [p[0], p[2]]));
      const dx = inPlace ? 0 : aim[0] - middle(spots.map(p => p[0])), dz = inPlace ? 0 : aim[2] - middle(spots.map(p => p[1]));
      const rise = (x, z) => island.height(x + dx, z + dz) - island.height(x, z), entries = [], leads = []; let mark = null;
      for (const set of got.sets) {
        const recipe = structuredClone(set.recipe), id = hands.unused(set.at ? set.from.replace(/(-copy)?-\d+$/, '') + '-copy' : set.from, entries.map(e => e[0]));
        if (set.at) {
          recipe.shift = { ...recipe.shift };
          for (const [n, x, z] of set.at) { const old = recipe.shift[n] ?? {}; if (dx || dz) recipe.shift[n] = { ...old, x: round((old.x ?? 0) + dx), y: round((old.y ?? 0) + rise(x, z)), z: round((old.z ?? 0) + dz) }; leads.push({ id, n }); }
        } else {
          mark = id;
          if (recipe.points) recipe.points = recipe.points.map(p => { const q = readPoint(p); return pointText([round(q[0] + dx), q[1] === null ? null : round(q[1] + rise(q[0], q[2])), round(q[2] + dz)]); });
          else if (recipe.at) recipe.at = [round(recipe.at[0] + dx), round(recipe.at[1] + dz)];
        }
        entries.push([id, recipe]);
      }
      await hands.edit(entries, inPlace ? 'Paste in place' : 'Paste'); hands.pick(mark && !leads.length ? { mark } : { leads, whole: false });
    }

    /* The panel. */
    const ago = t => { const s = (Date.now() - t) / 1000; return s < 45 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
    const step = (title, when, length, now) => { const b = button('', () => goTo(length)); b.classList.add('ed-step'); b.append(el('span', '', (now ? '● ' : '') + title), el('small', '', when)); b.disabled = busy || now; if (now) b.setAttribute('aria-current', 'step'); return b; };
    function card(v) {
      const box = el('div', 'ed-version');
      if (naming === v.id) {
        const field = ui.text('Name', v.name, () => {}), done = () => { v.name = field.input.value.trim().slice(0, 60) || v.name; naming = null; write(v).then(tell); redraw(true); };
        box.append(field, ui.row(button('Rename', done), button('Cancel', () => { naming = null; redraw(true); })));
      } else box.append(el('b', '', v.name), el('small', '', `${new Date(v.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${v.pieces} pieces`), ui.row(
        button('Compare', () => { comparing = comparing === v.id ? null : v.id; redraw(true); }), button('Restore', () => replace(JSON.parse(v.data), `Restore “${v.name}”`)),
        button('Rename', () => { naming = v.id; redraw(true); }), button('Delete', () => ask(`Delete “${v.name}”?`, () => forget(v), 'Delete'))));
      if (comparing === v.id) {
        const d = differ(JSON.parse(v.data)), some = ids => ids.slice(0, 12).map(hands.titled).join(', ') + (ids.length > 12 ? '…' : '');
        for (const [label, ids] of [['Added', d.added], ['Removed', d.removed], ['Changed', d.changed]]) if (ids.length) box.append(ui.note(`${label} (${ids.length}): ${some(ids)}`));
        if (!d.added.length && !d.removed.length && !d.changed.length) box.append(ui.note('The same as now.'));
        if (d.changed.length) box.append(button('Choose the changed', () => hands.pick({ leads: builds.stones.filter(s => d.changed.includes(s.id) && s.id !== 'risers').map(s => ({ id: s.id, n: s.item })), whole: false })));
      }
      return box;
    }
    function redraw(force) {
      if (!parts || !panel.open) return;
      const past = marks.past, future = marks.future, sign = [past.length, future.length, past.at(-1)?.time, future.at(-1)?.time, saved, busy, Math.floor(Date.now() / 30000)].join();
      if (!force && sign === drawn) return; drawn = sign;
      parts.state.textContent = saved === false ? 'Only on this screen' : saved ? 'All saved' : 'No changes yet';
      parts.info.textContent = info;
      parts.ask.replaceChildren(); if (asking) { const { text, yes, label } = asking, close = () => { asking = null; redraw(true); }; parts.ask.append(ui.note(text), ui.row(button(label, () => { close(); Promise.resolve(yes()).catch(e => tell(e.message)); }), button('Cancel', close))); }
      const n = past.length;
      parts.steps.replaceChildren(step('Start', '', 0, !n), ...past.map((s, k) => step(s.title, ago(s.time), k + 1, k === n - 1)), ...[...future].reverse().map((s, k) => step(s.title, ago(s.time), n + k + 1, false)));
      if (!naming || !parts.list.querySelector('input')) parts.list.replaceChildren(...versions.length ? versions.map(card) : [ui.note('No versions yet.')]);
    }
    editor.style('#ed-history .ed-steps{max-height:14em;overflow:auto;display:flex;flex-direction:column;gap:2px}#ed-history .ed-step{display:flex;justify-content:space-between;gap:8px;text-align:left;flex:none}#ed-history .ed-step small{opacity:.6}#ed-history .ed-version{display:flex;flex-direction:column;gap:3px;padding:6px 0;border-top:1px solid #8884}');
    panel = editor.panel({ id: 'history', title: 'History', icon: '↺', side: 'right', order: 20,
      build(box) {
        parts = { state: el('p', 'ed-note'), info: el('p', 'ed-note'), ask: el('div', 'ed-group'), steps: el('div', 'ed-steps'), list: el('div'), name: ui.text('Name', '', () => {}) };
        box.append(parts.state, parts.ask, parts.info, ui.group('Steps', parts.steps), ui.group('Versions', parts.name, button('Save version', save), parts.list), ui.group('File', ui.row(button('Download', download), button('Read a file', () => picker.click()))));
      },
      refresh: () => redraw(), opened() { drawn = ''; load(); } });

    const chosen = () => Boolean(hands.chosen);
    editor.command({ id: 'save-version', title: 'Save version', group: 'File', keys: 'Ctrl+KeyS', run: save });
    editor.command({ id: 'download-layout', title: 'Download layout', group: 'File', run: download });
    editor.command({ id: 'read-layout', title: 'Read a layout file', group: 'File', run: () => picker.click() });
    editor.command({ id: 'copy', title: 'Copy', group: 'Edit', keys: 'Ctrl+KeyC', enabled: chosen, run: copy });
    editor.command({ id: 'cut', title: 'Cut', group: 'Edit', keys: 'Ctrl+KeyX', enabled: chosen, run: cut });
    editor.command({ id: 'paste', title: 'Paste where the laser points', group: 'Edit', keys: 'Ctrl+KeyV', run: () => paste(false) });
    editor.command({ id: 'paste-in-place', title: 'Paste in place', group: 'Edit', keys: 'Ctrl+Shift+KeyV', run: () => paste(true) });
    return { save, goTo, copy, cut, paste, download };
  })();
