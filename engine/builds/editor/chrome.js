  /* How the editor looks: docks at the sides and below, a bar on top and a status line, the command search and the list of keys. On a phone, a tab bar and one sheet at a time.
     Panels and tools only sign up with core.js; this puts them where they belong. */
  const editorChrome = (() => {
    const { el } = editor.ui, desk = matchMedia('(min-width: 900px) and (pointer: fine)'), body = document.body, shaper = $('shaper'), details = $('inspector');
    let rshut = editor.kept('rightshut', false), clear = false, sheet = null, closing = false;
    const div = (id, cls = '', ...kids) => { const e = el('div', cls); if (id) e.id = id; e.append(...kids); return e; };
    const key = (cls, sign, label, says, act) => { const b = el('button', cls); b.type = 'button'; const i = el('b'); if (String(sign).startsWith('<')) i.innerHTML = sign; else i.textContent = sign || label.slice(0, 2); b.append(i, el('small', '', label)); b.title = says; b.setAttribute('aria-label', says); b.onclick = e => { act(e); if (e.detail) b.blur(); }; return b; };
    const press = (b, want) => b.setAttribute('aria-pressed', String(Boolean(want)));
    const sorted = side => [...editor.panels.values()].filter(p => !side || p.side === side).sort((a, b) => a.order - b.order);

    /* The docks. */
    const ltabs = div('', 'ed-tabs'), lbody = div('', 'ed-body'), ledge = div('', 'ed-edge'), left = div('edleft', 'ed-dock editor', ltabs, lbody, ledge);
    const rtree = div('edtree'), split = div('edsplit'), rtabs = div('', 'ed-tabs'), rbody = div('', 'ed-body'), redge = div('', 'ed-edge'), right = div('edright', 'ed-dock editor', rtree, split, rtabs, rbody, redge);
    const bbody = div('', 'ed-body'), bottom = div('edbottom', 'ed-dock editor', bbody);
    const lows = div('', 'ed-lows'), chose = el('span'), where = el('span'), snapped = el('span'), tooled = el('span', 'ed-hint'), count = el('span'), status = div('edstatus', 'editor', lows, chose, where, snapped, tooled, count);
    const bar = div('edbar', 'editor'), grip = el('button', 'editor'); grip.id = 'edgrip'; grip.type = 'button'; grip.title = 'Close'; grip.setAttribute('aria-label', 'Close the sheet'); grip.onclick = () => shutSheet();
    rtree.append($('tree')); rbody.append(details); body.append(left, right, bottom, status, grip, bar);

    /* The top bar: tools, then the buttons hands.js knows, in one row. */
    const tools = div('edtools'), row = div('edrow'), says = $('shapesays'), top = $('shapetop');
    const find = key('', '⌕', 'Search', 'Search all commands (Ctrl+K or /)', () => finder(true));
    row.append(tools, $('shapekeys'), find, $('shapeexport')); shaper.prepend(row);

    function drag(handle, move, done) {
      handle.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.onpointermove = move; });
      handle.addEventListener('lostpointercapture', () => { handle.onpointermove = null; done(); });
    }
    const wide = { left: editor.kept('leftwidth', 280), right: editor.kept('rightwidth', 300) }; let part = editor.kept('split', 0.45);
    drag(ledge, e => { wide.left = clamp(e.clientX, 220, Math.min(520, innerWidth / 3)); layout(); }, () => editor.keep('leftwidth', wide.left));
    drag(redge, e => { wide.right = clamp(innerWidth - e.clientX, 220, Math.min(520, innerWidth / 3)); layout(); }, () => editor.keep('rightwidth', wide.right));
    drag(split, e => { const r = right.getBoundingClientRect(); part = clamp((e.clientY - r.top) / r.height, 0.15, 0.8); layout(); }, () => editor.keep('split', part));

    function tabs() { // make the tab strips and the tool buttons again
      for (const p of sorted()) { const host = p.side === 'right' ? rbody : p.side === 'bottom' ? bbody : lbody; if (p.el.parentNode !== host) host.append(p.el); }
      const tab = p => { const b = key('', p.icon, p.title, p.title, () => p.toggle()); b.dataset.ed = p.id; return b; };
      ltabs.replaceChildren(...sorted('left').map(tab)); lows.replaceChildren(...sorted('bottom').map(tab));
      const fold = key('ed-fold', '»', '', 'Fold or unfold this side', () => { rshut = !rshut; editor.keep('rightshut', rshut); inspector.toggle(!rshut); layout(); });
      const det = key('', 'ⓘ', 'Details', 'Details of what is chosen', () => inspector.toggle(true)); det.dataset.ed = 'details';
      rtabs.replaceChildren(det, ...sorted('right').map(tab), fold);
      const scene = key('', '☷', 'Scene', 'Scene', () => turnSheet('scene')), more = key('', 'ⓘ', 'Details', 'Details', () => turnSheet('details')); scene.dataset.ed = 'scene'; more.dataset.ed = 'details';
      bar.replaceChildren(scene, more, ...sorted().map(p => { const b = key('', p.icon, p.title, p.title, () => turnSheet(p.id)); b.dataset.ed = p.id; return b; }));
      const select = key('', '➚', 'Select', 'Select: choose and move (Esc leaves a tool)', () => editor.use(null)); select.dataset.tool = '';
      tools.replaceChildren(select, ...[...editor.tools.values()].map(t => { const b = key('', t.icon, t.title, t.hint ? `${t.title}: ${t.hint}` : t.title, () => editor.use(editor.tool?.id === t.id ? null : t.id)); b.dataset.tool = t.id; return b; }));
      layout();
    }
    let due = false; const soon = () => { if (!due) { due = true; queueMicrotask(() => { due = false; tabs(); }); } };

    function layout() {
      const on = hands.on, d = desk.matches, open = side => sorted(side).find(p => p.open);
      body.classList.toggle('ed-on', on); body.classList.toggle('ed-desk', d); body.classList.toggle('ed-phone', !d); body.classList.toggle('ed-clear', clear);
      if (d) status.insertBefore(says, chose); else top.append(says);
      for (const p of editor.panels.values()) p.el.hidden = !p.open;
      const l = open('left'), r = open('right'), low = open('bottom'), now = sheet ? editor.panels.get(sheet)?.side ?? 'right' : '';
      left.classList.toggle('ed-shown', d || now === 'left'); right.classList.toggle('ed-shown', d || now === 'right'); bottom.classList.toggle('ed-shown', d ? Boolean(low) : now === 'bottom');
      right.classList.toggle('ed-folded', d && rshut); rtree.classList.toggle('ed-small', $('tree').classList.contains('small')); left.classList.toggle('ed-folded', d && !l); if (sheet) body.dataset.sheet = sheet; else delete body.dataset.sheet;
      left.style.width = d ? (l ? wide.left : 46) + 'px' : ''; right.style.width = d ? (rshut ? 32 : wide.right) + 'px' : ''; rtree.style.flexBasis = d && !$('tree').classList.contains('small') ? part * 100 + '%' : '';
      const s = body.style, seen = on && d && !clear;
      s.setProperty('--ed-l', (seen ? (l ? wide.left : 46) : 0) + 'px'); s.setProperty('--ed-r', (seen ? (rshut ? 32 : wide.right) : 0) + 'px'); s.setProperty('--ed-b', (seen ? 26 + (low ? 220 : 0) : 0) + 'px');
      for (const b of document.querySelectorAll('[data-ed]')) { const id = b.dataset.ed; press(b, d ? id === 'details' ? !r && details.open : editor.panels.get(id)?.open : sheet === id); }
      for (const b of tools.children) press(b, (editor.tool?.id ?? '') === b.dataset.tool);
      state();
    }

    /* Sheets, on a phone: never two at once. */
    function others(id) { for (const p of editor.panels.values()) if (p.id !== id) p.set(false); if (id !== 'details' && details.open) inspector.toggle(false); }
    function turnSheet(id) {
      if (sheet === id) return shutSheet();
      others(id); sheet = id;
      if (id === 'details') inspector.toggle(true); else if (id === 'scene') { if ($('tree').classList.contains('small')) $('treefold').click(); } else editor.panels.get(id)?.set(true);
      layout();
    }
    function shutSheet() { others(''); sheet = null; layout(); }
    $('treefold').addEventListener('click', () => { if (!desk.matches && sheet === 'scene' && $('tree').classList.contains('small')) sheet = null; layout(); });

    editor.on('panel', p => {
      if (p.open) {
        clear = false;
        if (desk.matches) { for (const q of sorted(p.side)) if (q !== p) q.set(false); if (p.side === 'right') { rshut = false; if (details.open) inspector.toggle(false); } }
        else { others(p.id); sheet = p.id; }
        if (p.side !== 'right') editor.keep(p.side, p.id);
      } else {
        if (sheet === p.id) sheet = null;
        if (!closing && desk.matches && p.side !== 'right' && !sorted(p.side).some(q => q.open)) editor.keep(p.side, '');
        if (!closing && desk.matches && p.side === 'right' && !rshut && !sorted('right').some(q => q.open)) inspector.toggle(true);
      }
      layout();
    });
    editor.on('details', open => {
      if (open) { if (desk.matches) { rshut = false; for (const q of sorted('right')) q.set(false); } else { others('details'); sheet = 'details'; } }
      else if (sheet === 'details') sheet = null;
      layout();
    });
    function arrive() { // Shape was opened: the panels as they were left
      clear = false; sheet = null;
      if (desk.matches) { const l = editor.kept('left', 'assets'), b = editor.kept('bottom', ''); editor.panels.get(l)?.set(true); editor.panels.get(b)?.set(true); if (rshut) inspector.toggle(false); }
      tabs();
    }
    editor.on('shape', on => { if (on) return arrive(); closing = true; for (const p of editor.panels.values()) p.set(false); closing = false; sheet = null; finder(false); sheetKeys(false); layout(); });
    desk.addEventListener('change', () => { closing = true; for (const p of editor.panels.values()) p.set(false); closing = false; sheet = null; inspector.toggle(desk.matches); if (hands.on) arrive(); else layout(); });
    for (const e of [left, right, bottom, status, bar]) e.addEventListener('click', ev => { if (ev.detail) ev.target.closest('button')?.blur(); }); // so the keys go on steering

    /* The status line. */
    let at = '';
    function state() {
      if (!hands.on || !desk.matches) return;
      const v = hands.values(); chose.textContent = !v ? 'Nothing chosen' : v.count > 1 ? `${v.count} pieces chosen` : `${v.name || v.kind || 'Chosen'} · 1`;
      where.textContent = at; snapped.textContent = hands.snap.on ? `Snap ${hands.snap.move} · ${hands.snap.turn}°` : 'Snap off';
      tooled.textContent = editor.tool ? `${editor.tool.title}${editor.tool.hint ? ': ' + editor.tool.hint : ''}` : 'Select'; count.textContent = `${builds.stones.length} pieces`;
    }
    setInterval(() => {
      if (!hands.on || !desk.matches || clear || document.hidden) return;
      const p = hands.aim()?.point, next = p ? ['x', 'y', 'z'].map((n, k) => `${n} ${(p[k] / METER).toFixed(1)}`).join('  ') + ' m' : 'sky';
      if (next !== at) { at = next; where.textContent = at; }
    }, 250);
    editor.on('change', () => { state(); });
    editor.on('tool', layout); editor.on('tools', soon); editor.on('panels', soon);

    /* Keys in words. */
    const mac = /Mac|iP/.test(navigator.platform), NAMES = { Slash: '/', Backslash: '\\', Minus: '−', Equal: '+', Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '’', Backquote: '`', PageUp: 'Page Up', PageDown: 'Page Down', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc' };
    const words = k => k.split('+').map(q => q === 'Ctrl' ? mac ? '⌘' : 'Ctrl' : NAMES[q] ?? q.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')).join(' ').replace(/^Shift \/$/, '?');
    const window_ = (id, label) => { const d = el('dialog', 'editor edsheet'); d.id = id; d.setAttribute('aria-label', label); body.append(d); return d; };

    /* The command search. */
    const box = window_('edfind', 'Search commands'), seek = el('input'), list = div('', 'ed-list'); seek.type = 'text'; seek.placeholder = 'Search commands'; seek.setAttribute('aria-label', 'Search commands'); seek.autocomplete = 'off'; seek.spellcheck = false; box.append(seek, list);
    let found = [], lit = 0;
    const light = n => { found[lit]?.b.classList.remove('lit'); lit = n; found[lit]?.b.classList.add('lit'); found[lit]?.b.scrollIntoView({ block: 'nearest' }); };
    const go = c => { finder(false); editor.run(c.id); };
    function fill() {
      const sought = seek.value.trim().toLowerCase().split(/\s+/), groups = new Map();
      for (const c of editor.commands.values()) if (sought.every(q => `${c.group} ${c.title}`.toLowerCase().includes(q))) (groups.get(c.group) ?? groups.set(c.group, []).get(c.group)).push(c);
      found = []; list.replaceChildren(...[...groups].flatMap(([name, all]) => [el('b', 'ed-title', name), ...all.map(c => {
        const b = el('button', 'ed-item'); b.type = 'button'; b.disabled = !c.enabled(); b.append(el('span', '', c.title), el('kbd', '', c.keys.map(words).join(', '))); b.onclick = () => go(c);
        if (!b.disabled) { const n = found.length; found.push({ b, c }); b.onpointermove = () => light(n); } return b;
      })]));
      if (!groups.size) list.append(el('p', 'ed-note', 'Nothing by that name.')); lit = 0; light(0);
    }
    function finder(want = !box.open) {
      if (want === box.open) return; if (want && !hands.on) return;
      if (want) { sheetKeys(false); hands.look(false); box.open = true; seek.value = ''; fill(); seek.focus(); } else { box.open = false; seek.blur(); }
    }
    seek.addEventListener('input', fill); seek.addEventListener('keyup', e => e.stopPropagation());
    seek.addEventListener('keydown', e => {
      e.stopPropagation(); const n = found.length;
      if (e.key === 'Escape' || (e.ctrlKey || e.metaKey) && e.code === 'KeyK') { e.preventDefault(); finder(false); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) light((lit + (e.key === 'ArrowDown' ? 1 : n - 1)) % n); }
      else if (e.key === 'Enter') { e.preventDefault(); if (found[lit]) go(found[lit].c); }
    });
    addEventListener('pointerdown', e => { for (const d of [box, keys]) if (d.open && !d.contains(e.target) && e.target !== find) d.open = false; }, true);

    /* The list of keys. */
    const keys = window_('edkeys', 'Shortcuts');
    const TAKEN = [['W A S D', 'Move'], ['↑ ↓ ← →', 'Height and turn of the view'], ['Space', 'Jump'], ['Shift', 'Run'], ['Q E', 'Turn what is chosen'], ['− +', 'Size'], ['Page Up, Page Down', 'Raise, lower'], ['Tab', 'Free the pointer, or look'], ['Esc', 'Leave the tool, drop, let go, close'], ['Delete', 'Delete'], ['Enter', 'Keep what is typed'], ['G', 'Open or close Shape'], ['M', 'Move, drop'], ['F', 'Focus'], ['H', 'Hide'], ['N', 'New'], ['B', 'Snap'], ['End', 'To ground'], ['Ctrl Z', 'Undo'], ['Ctrl Y, Ctrl Shift Z', 'Redo'], ['Ctrl D', 'Duplicate'], ['C', 'Capture'], ['L', 'Lock view'], ['X', 'Collisions']];
    function sheetKeys(want = !keys.open) {
      if (!want || !hands.on) { keys.open = false; return; }
      finder(false); hands.look(false);
      const line = (k, what) => { const e = div('', 'ed-key', el('span', '', what), el('kbd', '', k)); return e; }, groups = new Map(), used = new Set();
      for (const c of editor.commands.values()) if (c.keys.length) { const k = c.keys.map(words); k.forEach(q => used.add(q)); (groups.get(c.group) ?? groups.set(c.group, []).get(c.group)).push(line(k.join(', '), c.title)); }
      const head = div('', 'ed-head', el('b', '', 'Shortcuts'), editor.ui.button('Close', () => sheetKeys(false)));
      keys.replaceChildren(head, div('', 'ed-cols', ...[...groups].map(([name, all]) => div('', '', el('b', 'ed-title', name), ...all)), div('', '', el('b', 'ed-title', 'Always'), ...TAKEN.filter(([k]) => !used.has(k)).map(([k, what]) => line(k, what)))));
      keys.open = true; keys.querySelector('button').focus();
    }
    keys.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sheetKeys(false); document.activeElement?.blur?.(); } });

    editor.command({ id: 'palette', title: 'Search commands', group: 'View', keys: ['Ctrl+KeyK', 'Slash'], run: () => finder() });
    editor.command({ id: 'shortcuts', title: 'Show the shortcuts', group: 'View', keys: 'Shift+Slash', run: () => sheetKeys() });
    editor.command({ id: 'clearview', title: 'Clear view', group: 'View', keys: 'Backslash', run: () => { clear = !clear; layout(); } });
    soon();
    return { finder, shortcuts: sheetKeys };
  })();
