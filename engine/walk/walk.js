  /* On foot. We drop to the ground below and see with a person's eyes: 1.62 metres up, walking at the edge of the stick's travel and jogging at its end.
     The laser's own rays feel for the ground and for stones in the way, so what can be seen can be stood on or bumped into. */
  const eyes = () => 1.62 * METER * (headset.on ? headset.size : 1), STEP = 0.62 * METER, GIRTH = 0.3 * METER, WADE = -0.8 * METER;
  let walking = false;
  const foot = { y: 0, fall: 0, stride: 0, bob: 0, sink: 0, sinking: 0, rush: 0, heavy: 0, stagger: 0, trigger: 0, hurry: 0, held: false, shift: false, wants: 0, since: 0, daze: 1, stare: 0, drop: null, landed: false }, gone = new THREE.Vector3(), feel = new THREE.Vector3(), downward = new THREE.Vector3(0, -1, 0);
  const plumb = (x, z, from) => { const hit = laser.meet(feel.set(x, from, z), downward, 900), land = island.height(x, z); return hit.on === 'build' || hit.on === 'basalt' ? Math.max(hit.point[1], land) : land; };
  const SOLE = 0.32 * METER;
  function groundBelow(x, z, from, now = Infinity) { // the height to stand at, looking down from `from`; `now` is where we stand already
    const y = plumb(x, z, from);
    if (y > now - 0.4) return y;
    // Lower here than where we stood: an edge, or only a crack? Feet have width, so ground under three points of six around us still carries us.
    const round = []; for (let k = 0; k < 6; k++) round.push(plumb(x + Math.cos(k * Math.PI / 3 + 0.2) * SOLE, z + Math.sin(k * Math.PI / 3 + 0.2) * SOLE, from));
    const held = round.sort((a, b) => b - a)[2];
    return held - y > 1.2 ? held : y; // a slope is not a crack
  }
  const lensWide = { by: 1 }; try { const kept = +localStorage.getItem('fov'); if (kept >= 0.6 && kept <= 1.8) lensWide.by = kept; } catch { /* the usual, then */ }
  const lensFor = () => { const w = canvas.clientWidth, h = canvas.clientHeight, usual = walking ? (w < h ? 74 : 58) : w < h ? 56 : 42; return Math.atan(Math.tan(usual * Math.PI / 360) * lensWide.by) * 360 / Math.PI; }; // wider on foot, as eyes are; and as wide as the slider says
  function onFoot(yes) {
    if (yes === walking) return;
    freed();
    const p = camera.position;
    if (yes) {
      const y = groundBelow(p.x, p.z, p.y);
      if (y < WADE) { tell('That is deep water. Fly over land or a stone, then press again.'); setTimeout(() => tell(''), 3500); return; }
      takeOff(); speed.set(0, 0, 0);
      foot.y = p.y - eyes(); foot.wants = foot.fall = foot.bob = foot.stride = foot.sink = foot.sinking = 0; foot.landed = foot.y <= y;
      const far = foot.y - y; // the drop: the air simply lets go; and we come down as a stone would
      foot.drop = foot.landed ? null : { from: foot.y, to: y, far, t: 0, takes: Math.max(Math.sqrt(2 * far / PULL), 0.1) }; foot.daze = 1;
      gimbal.spin = 0; gimbal.toPitch = foot.drop && !calm.matches ? gimbal.pitch : 0; gimbal.toZoom = 1; gimbal.busy = true; turnRate = 0;
    }
    walking = yes; ui.toggle('walk', yes); letLegs();
    if (!yes) { facing.x = gimbal.pitch; facing.z = 0; speed.set(0, 26, 0); foot.drop = null; foot.rush = 0; center(); takeOff(); } // up and away
    $('walk').setAttribute('aria-pressed', String(yes)); $('rightsays').textContent = yes ? 'Look' : 'Height · Turn'; $('status').textContent = hint();
    draw();
  }
  // May someone standing at x, y, z take a step of `go` along (ax, az)? The walk and the collision view both ask this.
  function mayStep(x, y, z, ax, az, go) {
    const met = laser.meet(feel.set(x, y + STEP + 0.25, z), gone.set(ax, 0, az), go + GIRTH);
    if (met.on === 'build' || met.on === 'basalt') return { why: 'wall' };
    const to = groundBelow(x + ax * go, z + az * go, y + STEP, y);
    return to < WADE ? { why: 'deep' } : { y: to };
  }
  const LOW = new Set(['basket', 'seat', 'boulder', 'plinth']); // low things we go round
  const lowThings = () => builds.stones.filter(s => LOW.has(s.shape)).map(({ box }) => ({ x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, low: box.min.y, top: box.max.y, wide: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + 0.7 }));
  let lows = null;
  function leap() { foot.wants = 0.14; draw(); } // remembered for a moment, so a press just before landing still counts
  const PULL = 9.8 * METER, HOP = Math.sqrt(2 * PULL * 0.6 * METER); // enough to rise six tenths of a metre, and quickly down again
  const blow = v => clamp((v / METER - 2.5) / 7.5, 0, 1); // how hard we land: a hop is nothing much, three metres is a real fall, five and over is all the knees can take
  function touchDown(hard) { // 0 to 1: a dead stop, knees that give and push back, and a thump in the hands
    foot.landed = true; foot.fall = 0; foot.drop = null; foot.rush = 0;
    foot.heavy = hard; foot.stagger = hard > 0.4 ? hard : 0; foot.sinking = -hard * (calm.matches ? 12 : 100);
    try { [...navigator.getGamepads?.() ?? []].find(q => q?.id === pad.id)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 60 + 120 * hard, weakMagnitude: 0.4 * hard, strongMagnitude: 0.9 * hard })?.catch?.(() => {}); } catch { /* no controller, no thump */ }
  }
  function widen(dt) { // the lens eases between flying, walking and falling
    const to = lensFor() + foot.rush;
    if (Math.abs(to - camera.fov) < 0.02) return;
    camera.fov += (to - camera.fov) * ease(foot.rush ? 20 : 13, dt); camera.updateProjectionMatrix();
  }
  function walk(dt) {
    const phone = readTilt(), soft = v => Math.sign(v) * Math.min(Math.abs(v), 1) ** 1.5, key = (more, less) => keys.has(more) - keys.has(less), p = camera.position;
    const want = {
      ahead: sticks.left.y + pad.move.y + (phone ? -phone.y : 0) + key('KeyW', 'KeyS'), side: sticks.left.x + pad.move.x + key('KeyD', 'KeyA'),
      rise: sticks.right.y + pad.look.y + key('ArrowUp', 'ArrowDown'), turn: sticks.right.x + pad.look.x + (phone ? phone.x : 0) + key('ArrowRight', 'ArrowLeft') };
    for (const k in input) input[k] += (soft(want[k]) - input[k]) * ease(14, dt);
    facing.y -= input.turn * 2.2 * dt; facing.x = 0; facing.z = 0;
    if (Math.abs(input.rise) > 0.002) { gimbal.toPitch = clamp((gimbal.toPitch ?? gimbal.pitch) + input.rise * 1.5 * dt, -1.35, 1.05); gimbal.busy = true; }
    foot.stagger = Math.max(foot.stagger - dt / 0.9, 0); // slow to set off again after a hard landing
    // Which way we would like to go, and how fast: 3.5 metres a second at full push, 7.5 with the run held.
    const run = foot.held || foot.shift ? 1 : foot.trigger, push = Math.min(Math.hypot(input.ahead, input.side), 1), pace = push * (3.5 + 4 * run) * METER * (1 - 0.85 * foot.stagger), sin = Math.sin(facing.y + headset.yaw), cos = Math.cos(facing.y + headset.yaw), l = Math.hypot(input.ahead, input.side) || 1;
    wish.set((-sin * input.ahead + cos * input.side) / l * pace, 0, (-cos * input.ahead - sin * input.side) / l * pace);
    const grip = ease(foot.landed ? 9 : 2, dt); speed.x += (wish.x - speed.x) * grip; speed.z += (wish.z - speed.z) * grip; speed.y = 0;
    const quick = Math.hypot(speed.x, speed.z);
    if (!foot.drop && quick > 0.05) { // in the air too: a fall carries us on
      // Straight on if the way is clear, else along whatever is in the way.
      const way = Math.atan2(speed.z, speed.x), reach = quick * dt + GIRTH;
      for (const off of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) {
        const a = way + off, go = quick * dt * Math.cos(off), ax = Math.cos(a), az = Math.sin(a);
        if (mayStep(p.x, foot.y, p.z, ax, az, go).why) continue; // something in the way, or deeper than the waist
        p.x += ax * go; p.z += az * go; foot.stride += go; if (off) { const keep = Math.cos(off); speed.x = ax * quick * keep; speed.z = az * quick * keep; }
        break;
      }
      for (const { x, z, top, wide } of lows ??= lowThings()) if (foot.y < top - 0.3) {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01;
        if (d < wide) { p.x = x + dx / d * wide; p.z = z + dz / d * wide; }
      }
    }
    if (foot.drop) {
      const d = foot.drop; d.t += dt;
      const k = clamp(d.t / d.takes, 0, 1), big = calm.matches ? 0 : Math.min(d.far / 15, 1);
      foot.y = d.from - d.far * k * k; foot.rush = calm.matches ? 0 : Math.min(PULL * d.t / METER * 1.5, 18); // wider the faster we go
      // Caught off guard: the eyes go straight to the ground below and stay on it, the body tipping a little.
      const left = clamp((d.takes - d.t - 0.025) / Math.min(d.takes * 0.35, 0.28), 0, 1), down = left * left * (3 - 2 * left); // down at once, up in the last moment, level as we land
      if (big) { gimbal.toPitch = -Math.min(Math.atan2(foot.y - d.to + eyes(), 6), 1.35) * big * down; gimbal.pitch += (gimbal.toPitch - gimbal.pitch) * ease(45, dt); } // held on the spot we are falling to
      facing.z = Math.sin(d.t * 6) * 0.1 * big * down * Math.min(d.t / 0.3, 1); gimbal.busy = true;
      if (k >= 1) { foot.y = d.to; touchDown(blow(PULL * d.takes)); gimbal.toPitch = 0; }
    } else {
      const ground = groundBelow(p.x, p.z, foot.y + STEP, foot.y), gap = foot.y - ground;
      foot.since = foot.landed ? 0 : foot.since + dt; foot.wants -= dt;
      if (foot.wants > 0 && foot.since < 0.1 && foot.fall >= 0) { foot.wants = 0; foot.since = 1; foot.landed = false; foot.fall = -HOP; foot.daze = 1; } // up we go
      if (foot.fall < 0) { foot.y -= foot.fall * dt; foot.fall += PULL * dt; } // rising
      else if (gap > (foot.landed ? STEP : 0)) { // a real edge. Slopes, stairs and anything we could step back up are simply walked down
        foot.landed = false; foot.fall += PULL * dt; foot.y = Math.max(foot.y - foot.fall * dt, ground);
        if (foot.y <= ground) { const hard = blow(foot.fall); if (hard > 0) touchDown(hard); else { foot.landed = true; foot.fall = 0; } }
      } else { if (!foot.landed && blow(foot.fall)) touchDown(blow(foot.fall)); foot.landed = true; foot.fall = 0; foot.y -= gap * ease(16, dt); }
    }
    if (foot.daze < 1) { // still staring at our feet; then the head comes up, unless we choose to look elsewhere
      foot.daze = Math.min(foot.daze + dt / 0.28, 1);
      const up = clamp((foot.daze - 0.1) / 0.9, 0, 1), rise = up * up * (3 - 2 * up);
      if (Math.abs(input.rise) > 0.05) foot.daze = 1; else { gimbal.toPitch = foot.stare * (1 - rise); gimbal.busy = true; }
    }
    for (let k = 0, n = Math.ceil(dt / 0.008), h = dt / n; k < n; k++) { foot.sinking += (-foot.sink * (210 - 145 * foot.heavy) - foot.sinking * (19 - 5 * foot.heavy)) * h; foot.sink += foot.sinking * h; } // knees: a stiff spring for a hop; after a fall they fold right down and push back up slowly
    foot.sink = Math.max(foot.sink, -1.05 * METER);
    foot.bob += ((calm.matches ? 0 : Math.sin(foot.stride / METER * 4.4) * 0.09 * Math.min(quick / 10, 1)) - foot.bob) * ease(9, dt); // the sway of a step
    p.y = foot.y + eyes() + (headset.on ? foot.sink * 0.3 : foot.bob + foot.sink); // a headset does its own swaying
  }

