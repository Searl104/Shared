  /* The inspector: the numbers of what is chosen, to read, type over or drag, on the left while Shape is open. And the palette, from which new things are added.
     Both only ask `hands` to do things, so every change here can be undone like any other. */
  const inspector = (() => {
    const panel = $('inspector'), box = $('palette'), wide = matchMedia('(min-width: 900px) and (pointer: fine)');
    const FIELDS = { x: ['X', 0.05, 2], y: ['Height', 0.05, 2], z: ['Z', 0.05, 2], turn: ['Turn', 0.5, 1], size: ['Size', 0.01, 3] }; // its name, how much a pixel of dragging is worth, and its decimals
    const KINDS = { column: ['Column', 'A tall column of basalt'], menhir: ['Standing stone', 'A rough stone set upright'], boulder: ['Boulder', 'A rounded loose stone'], slab: ['Slab', 'A long flat stone'], block: ['Block', 'A squared stone'], cap: ['Platform stone', 'A six-sided stone to stand on'], seat: ['Sitting stone', 'A low slice of a column'], basket: ['Basket', 'A woven basket'] };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const inputs = {}, keys = {}, body = el('div', 'full'), none = el('p', 'none', 'Nothing selected'), under = el('p', 'under');
    let was = false, scrub = null;
    const wrap = turn => ((turn % 360) + 360) % 360, neat = (k, v) => String(+(+v).toFixed(FIELDS[k][2]));

    // Its keys never reach the flying and shaping ones. Enter keeps what was typed, Escape puts back what was there.
    function typed(input, keep) {
      let from = '', gone = false;
      input.addEventListener('focus', () => { from = input.value; gone = false; input.select?.(); });
      input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') input.blur(); else if (e.key === 'Escape') { e.preventDefault(); gone = true; input.value = from; input.blur(); } });
      input.addEventListener('keyup', e => e.stopPropagation());
      input.addEventListener('blur', () => { if (!gone && input.value !== from) keep(input.value); show(); });
    }
    const name = el('input'); name.type = 'text'; name.maxLength = 60; name.setAttribute('aria-label', 'Name'); name.autocomplete = 'off';
    let naming = null; name.addEventListener('focus', () => { naming = hands.target(); }); // the name is for what was chosen when it was begun
    typed(name, text => { if (naming) hands.rename(naming, text.trim()); });
    const grid = el('div', 'fields');
    for (const [k, [label, worth]] of Object.entries(FIELDS)) {
      const line = el('div', 'field'), tag = el('label', '', label), input = inputs[k] = el('input'); input.type = 'number'; input.step = 'any'; input.id = 'inspect-' + k; tag.htmlFor = input.id; tag.title = 'Drag to change. Shift is finer';
      typed(input, text => { const v = parseFloat(text); if (Number.isFinite(v)) hands.set({ [k]: k === 'size' ? Math.max(v, 0.01) : v }); });
      // Dragging the word shows the number at once, and sets it when let go, so it is one step to undo.
      tag.addEventListener('pointerdown', e => { const v = hands.values(); if (e.button || !v || v.locked) return; e.preventDefault(); document.activeElement?.blur?.(); tag.setPointerCapture(e.pointerId); scrub = { k, id: e.pointerId, x: e.clientX, from: v[k], to: v[k] }; });
      tag.addEventListener('pointermove', e => {
        if (scrub?.id !== e.pointerId) return; const far = (e.clientX - scrub.x) * worth * (e.shiftKey ? 0.1 : 1); scrub.x = e.clientX; scrub.to += far;
        if (k === 'size') scrub.to = Math.max(scrub.to, 0.01); input.value = neat(k, k === 'turn' ? wrap(scrub.to) : scrub.to);
      });
      const end = keep => e => { if (scrub?.id !== e.pointerId) return; const { from, to } = scrub; scrub = null; if (keep && Math.abs(to - from) > 1e-4) hands.set({ [k]: +neat(k, k === 'turn' ? wrap(to) : to) }); show(); };
      tag.addEventListener('pointerup', end(true)); tag.addEventListener('pointercancel', end(false)); tag.addEventListener('click', e => e.preventDefault());
      line.append(tag, input); grid.append(line);
    }

    const row = el('div', 'acts'), flag = (what, on) => { const refs = hands.chosen?.refs; if (refs?.length) hands.flag(refs, what, on); };
    for (const [k, label, act] of [['focus', 'Focus', () => hands.focus()], ['copy', 'Duplicate', () => hands.duplicate()], ['drop', 'To ground', () => hands.drop()], ['hide', 'Hide', () => flag('hide', !hands.values()?.hidden)], ['lock', 'Lock', () => flag('lock', !hands.values()?.locked)], ['gone', 'Delete', () => hands.remove()]]) {
      const b = keys[k] = el('button', '', label); b.onclick = () => { act(); show(); }; row.append(b);
    }

    const snap = el('div', 'snap'), snapKey = el('button', '', 'Snap'), steps = {}; snap.append(snapKey);
    try { const kept = JSON.parse(localStorage.getItem('snap')); if (kept) { hands.snap.on = Boolean(kept.on); for (const k of ['move', 'turn', 'size']) if (kept[k] > 0) hands.snap[k] = +kept[k]; } } catch { /* begin as it is */ }
    const keepSnap = () => { const { on, move, turn, size } = hands.snap; try { localStorage.setItem('snap', JSON.stringify({ on, move, turn, size })); } catch { /* it lasts for this visit */ } show(); };
    snapKey.title = 'Move, turn and size in even steps'; snapKey.onclick = () => { hands.snap.on = !hands.snap.on; keepSnap(); };
    for (const [k, label] of [['move', 'Move'], ['turn', 'Turn°'], ['size', 'Size']]) {
      const tag = el('label', '', label), input = steps[k] = el('input'); input.type = 'number'; input.step = 'any'; input.min = '0'; typed(input, text => { const v = parseFloat(text); if (v > 0) hands.snap[k] = v; keepSnap(); }); tag.append(input); snap.append(tag);
    }
    body.append(name, grid, under, row); panel.append(none, body, snap);

    const put = (input, text) => { if (document.activeElement !== input && input.value !== text) input.value = text; };
    function show() {
      if (!panel.open) return; const v = hands.values(); none.hidden = Boolean(v); body.hidden = !v;
      snapKey.setAttribute('aria-pressed', String(hands.snap.on)); for (const k in steps) put(steps[k], String(hands.snap[k]));
      if (!v) return; const mark = Boolean(hands.chosen?.mark);
      put(name, v.name ?? ''); name.disabled = Boolean(v.locked);
      for (const k in inputs) { inputs[k].disabled = Boolean(v.locked); if (scrub?.k !== k) put(inputs[k], Number.isFinite(v[k]) ? neat(k, v[k]) : ''); }
      const up = (v.ground ?? 0) / METER; under.textContent = [v.count > 1 ? `${v.count} pieces. Size multiplies` : v.kind, Number.isFinite(v.ground) ? Math.abs(up) < 0.005 ? 'on the ground' : `${Math.abs(up).toFixed(2)} m ${up > 0 ? 'above' : 'below'} the ground` : ''].filter(Boolean).join(' · ');
      keys.hide.textContent = v.hidden ? 'Show' : 'Hide'; keys.hide.setAttribute('aria-pressed', String(Boolean(v.hidden))); keys.lock.textContent = v.locked ? 'Unlock' : 'Lock'; keys.lock.setAttribute('aria-pressed', String(Boolean(v.locked)));
      keys.hide.disabled = keys.lock.disabled = mark; for (const k of ['drop', 'gone']) keys[k].disabled = Boolean(v.locked);
    }

    const tiles = el('div', 'tiles'); for (const [kind, [label, words]] of Object.entries(KINDS)) { const b = el('button', '', label); b.title = words; b.onclick = () => { palette(false); hands.add(kind); }; tiles.append(b); }
    { const head = el('div', 'head'), shut = el('button', '', 'Close'); shut.onclick = () => palette(false); head.append(el('b', '', 'Add an object'), shut); box.append(head, tiles); }

    const leave = d => { if (d.contains(document.activeElement)) document.activeElement.blur(); };
    function toggle(want = !panel.open) { if (!want) leave(panel); scrub = null; panel.open = Boolean(want && hands.on); show(); editor.emit('details', panel.open); }
    function shutBox() { leave(box); box.open = false; }
    function palette(want) { // the asset browser, where there is one
      const assets = editor.panels.get('assets'); if (assets) { shutBox(); assets.set(hands.on && (want ?? !assets.open)); return; }
      want ??= !box.open; if (!want) leave(box); box.open = Boolean(want && hands.on);
    }
    function close() { toggle(false); shutBox(); }
    for (const d of [panel, box]) d.addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }); // so the keys go on steering
    hands.watch(() => { if (hands.on !== was) { was = hands.on; if (was) { if (wide.matches) toggle(true); } else close(); } show(); });
    return { toggle, palette, close };
  })();
