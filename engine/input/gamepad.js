  /* A game controller, where the browser and the app around it hand one over. It has to be asked each frame.
     Left stick: move. Right stick: height and turn. Triggers: tilt. Bumpers: zoom. A: lock the view on the laser's point, and let go. Left stick press: reset the view. Right stick press: down on foot, and up again. Menu: pause.
     View: shape things. Then A takes and puts down, B lets go, the cross turns and sizes, X and Y lower and raise.
     On foot: left stick walks, right stick looks, right trigger runs, A jumps, and left trigger hurries time inside the stone ring. Nothing tilts or centres. */
  const pad = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, id: '', held: new Set(), above: 0, at: 0, state: '' };
  function readPad(now) {
    let found = null;
    if (!navigator.getGamepads) pad.state = 'this browser has no controller support.';
    else try {
      found = [...navigator.getGamepads()].filter(p => p?.connected).sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard') || b.timestamp - a.timestamp)[0] ?? null;
      pad.state = found ? found.id : 'none seen. Tap the island, then press a button on the controller.';
    } catch { pad.state = 'the app showing this page keeps controllers from it.'; }
    if (!found && headset.on) found = headset.hands();
    const dt = Math.min(now - pad.at, 100) / 1000; pad.at = now;
    if ((found?.id ?? '') !== pad.id) {
      pad.id = found?.id ?? ''; pad.held.clear();
      const words = found ? 'Controller connected. Sticks fly, triggers tilt, bumpers zoom. A locks the view on the laser, left stick press resets it. Press the right stick to walk; then the right trigger runs, A jumps, and the left trigger hurries time inside the stone ring.' : 'Controller disconnected.';
      tell(words); setTimeout(() => { if ($('note').textContent === words) tell(''); }, 4000);
    }
    const stick = (to, x = 0, y = 0) => { const far = Math.hypot(x, y), push = far > 0.14 ? Math.min((far - 0.14) / 0.82, 1) / far : 0; to.x = x * push; to.y = -y * push || 0; };
    const active = found && (headset.on || !document.hidden) && !$('log').open;
    stick(pad.move, ...(active ? found.axes.slice(0, 2) : [])); stick(pad.look, ...(active ? found.axes.slice(2, 4) : []));
    const using = !!(pad.move.x || pad.move.y || pad.look.x || pad.look.y);
    if (using) takeOff();
    if (using !== shown.keys.has('pad')) { if (using) shown.keys.add('pad'); else shown.keys.delete('pad'); refresh(); }
    if (!active) { foot.trigger = foot.hurry = 0; return; }
    const button = k => found.buttons[k]?.value ?? 0, tilting = walking ? 0 : button(7) - button(6), zooming = button(5) - button(4);
    if (Math.abs(tilting) > 0.05) aim(tilting * 130 * dt);
    foot.trigger = walking ? button(7) : 0; foot.hurry = walking ? button(6) : 0;
    if (zooming) lens(Math.exp(zooming * 1.3 * dt));
    for (const [k, act] of [[0, hands.on ? hands.press : walking ? leap : lockOn], [1, () => { if (hands.on) hands.back(); }], [8, hands.toggle], [10, () => { if (!walking) center(); headset.recenter(); }], [11, () => onFoot(!walking)], [9, () => setPaused(!paused)]]) {
      if (button(k) > 0.5) { if (!pad.held.has(k)) { pad.held.add(k); act(); } } else pad.held.delete(k);
    }
    for (const [k, what, way] of [[12, 'size', 1], [13, 'size', -1], [14, 'turn', -1], [15, 'turn', 1], [2, 'lift', -1], [3, 'lift', 1]]) { // while shaping: the cross turns and sizes, X and Y lower and raise
      if (hands.on && button(k) > 0.5) { if (!pad.held.has(k)) { pad.held.add(k); hands.held(what, way); } } else if (pad.held.delete(k)) hands.rest();
    }
    // A soft tap in the hands as height comes back to centre.
    if (pad.above && pad.look.y * pad.above <= 0) { pad.above = 0; found.vibrationActuator?.playEffect?.('dual-rumble', { duration: 35, weakMagnitude: 0.6, strongMagnitude: 0.25 })?.catch?.(() => {}); }
    else if (Math.abs(pad.look.y) > 0.25) pad.above = Math.sign(pad.look.y);
  }

  const inUse = () => tilt === 'on' || keys.size > 0 || pad.move.x || pad.move.y || pad.look.x || pad.look.y || Object.values(sticks).some(s => s.x || s.y);
  // The higher we are, the more we look down; skimming, we look ahead.
  const gaze = y => -0.05 - 0.12 * clamp((y - 5) / 80, 0, 1) - 0.42 * clamp((y - 90) / 330, 0, 1);
