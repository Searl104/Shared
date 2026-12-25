  /* Two thumbs, tracked separately. A stick is centred wherever the thumb lands on it. */
  const grips = new Map();
  for (const side of ['left', 'right']) {
    const pad = $(side), knob = pad.firstElementChild, stick = sticks[side];
    const set = (x, y) => {
      stick.x = x; stick.y = y;
      knob.style.transform = `translate(${(x * 100).toFixed(1)}%, ${(-y * 100).toFixed(1)}%)`;
    };
    const release = e => { if (grips.get(side)?.id === e.pointerId) { grips.delete(side); pad.classList.remove('live'); set(0, 0); draw(); } };
    pad.addEventListener('pointerdown', e => {
      if (grips.has(side) || e.button) return;
      e.preventDefault();
      grips.set(side, { id: e.pointerId, x: e.clientX, y: e.clientY });
      try { pad.setPointerCapture(e.pointerId); } catch { /* still works inside the pad */ }
      pad.classList.add('live');
      if (!asking) tell('');
    });
    pad.addEventListener('pointermove', e => {
      const grip = grips.get(side);
      if (grip?.id !== e.pointerId) return;
      const dx = e.clientX - grip.x, dy = grip.y - e.clientY, far = Math.hypot(dx, dy), reach = pad.clientWidth * 0.36, slack = 4;
      const push = far > slack ? Math.min((far - slack) / reach, 1) / far : 0;
      set(dx * push, dy * push);
      if (push) takeOff();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, release);
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.letGo = () => { grips.delete(side); pad.classList.remove('live'); set(0, 0); };
  }
  const flightKeys = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
  window.addEventListener('keydown', e => {
    if (e.target.matches?.('input') || !flightKeys.test(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault(); keys.add(e.code); takeOff();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  // Run and jump: the two buttons between the sticks, Shift and Space.
  const letLegs = () => { foot.held = foot.shift = false; $('run').classList.remove('live'); $('jump').classList.remove('live'); };
  for (const id of ['run', 'jump']) {
    const b = $(id);
    b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); b.classList.add('live'); if (id === 'run') foot.held = true; else leap(); try { b.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => { b.classList.remove('live'); if (id === 'run') foot.held = false; });
  }
  const elsewhere = () => document.querySelector('dialog[open]:not(#controls, #marker, #shaper, #tree, #inspector, #palette, .editor)'); // those stay open while we move about
  window.addEventListener('keydown', e => {
    if (!walking || e.target.matches?.('input') || e.target.closest?.('dialog') || elsewhere()) return;
    if (e.key === 'Shift') foot.shift = true;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) leap(); }
  });
  window.addEventListener('keyup', e => { if (e.key === 'Shift') foot.shift = false; if (e.code === 'Space' && walking && !e.target.closest?.('dialog') && !elsewhere()) e.preventDefault(); });
  const letGo = () => { letLegs(); keys.clear(); $('left').letGo(); $('right').letGo(); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (tilt === 'on') setTilt('off'); } });

