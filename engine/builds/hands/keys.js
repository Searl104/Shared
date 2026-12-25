  /* Shape's toolbar and keys. Each only asks `hands` to do something. The editor's own keys are in editor/core.js. */
  {
    const offer = () => { hands.look(false); inspector.palette(); };
    for (const b of document.querySelectorAll('#shaper [data-do]')) {
      const [what, way] = b.dataset.do.split(' ');
      b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } hands.held(what, +way); });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => hands.rest());
      b.addEventListener('click', e => { if (!e.detail) { hands.tap(what, +way); } }); // from the keyboard
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    $('shape').onclick = () => hands.toggle(); $('shapeshut').onclick = () => hands.close(); $('shapemove').onclick = hands.grip; $('shapedelete').onclick = hands.remove; $('shapeundo').onclick = hands.undo; $('shaperedo').onclick = hands.redo; $('shapecopy').onclick = () => hands.duplicate(); $('shapenew').onclick = offer; $('shapedetails').onclick = () => inspector.toggle();
    $('shapeset').onclick = () => { const c = hands.chosen; if (c?.leads) hands.choose({ leads: c.leads, whole: !c.whole }); };
    $('shapeadd').onclick = () => { hands.adding = !hands.adding; };
    new ResizeObserver(() => { const end = $('shaper').getBoundingClientRect().bottom; if (end) document.body.style.setProperty('--under', Math.round(end + 8) + 'px'); }).observe($('shaper')); // the panels hang beneath the toolbar
    $('shaper').addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }); // so the keys go on steering
    const KEYS = { KeyQ: ['turn', -1], KeyE: ['turn', 1], Minus: ['size', -1], Equal: ['size', 1], NumpadSubtract: ['size', -1], NumpadAdd: ['size', 1], PageDown: ['lift', -1], PageUp: ['lift', 1] };
    addEventListener('keydown', e => {
      if (e.target.matches?.('input') || elsewhere()) return;
      if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return hands.toggle();
      if (!hands.on) return;
      if (e.code === 'Tab' && matchMedia('(pointer: fine)').matches && !headset.on && (hands.looking || !document.activeElement?.closest?.('dialog'))) { e.preventDefault(); if (!e.repeat) hands.look(!hands.looking); return; }
      if ((e.ctrlKey || e.metaKey) && !e.altKey) { const act = e.code === 'KeyZ' ? e.shiftKey ? hands.redo : hands.undo : e.code === 'KeyY' ? hands.redo : e.code === 'KeyD' ? hands.duplicate : null; if (act) { e.preventDefault(); if (!e.repeat) act(); return; } }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) hands.held(...KEYS[e.code]); }
      else if (e.code === 'KeyM' && !e.repeat) hands.grip();
      else if (e.repeat) return; else if (e.code === 'KeyF') hands.focus(); else if (e.code === 'KeyH' && hands.chosen) hands.flag(hands.chosen.mark ? [{ id: hands.chosen.mark }] : hands.chosen.refs, 'hide', true); else if (e.code === 'KeyN') offer(); else if (e.code === 'KeyB') hands.snap.on = !hands.snap.on, hands.told_(); else if (e.code === 'End') hands.drop();
      else if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); if (!e.repeat) hands.remove(); }
      else if (e.code === 'Escape' && !e.target.closest?.('#controls')) hands.back();
    });
    addEventListener('keyup', e => { if (KEYS[e.code]) hands.rest(); });
  }

