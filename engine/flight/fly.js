  function fly(dt) {
    const phone = readTilt(), soft = v => Math.sign(v) * Math.min(Math.abs(v), 1) ** 1.5, key = (more, less) => keys.has(more) - keys.has(less);
    const want = {
      ahead: sticks.left.y + pad.move.y + (phone ? -phone.y : 0) + key('KeyW', 'KeyS'),
      side: sticks.left.x + pad.move.x + key('KeyD', 'KeyA'),
      rise: sticks.right.y + pad.look.y + key('ArrowUp', 'ArrowDown'),
      turn: sticks.right.x + pad.look.x + (phone ? phone.x : 0) + key('ArrowRight', 'ArrowLeft') };
    for (const k in input) input[k] += (soft(want[k]) - input[k]) * ease(9, dt);
    const { ahead, rise } = input, p = camera.position, side = orbit ? clamp(input.side + input.turn, -1, 1) : input.side, turn = orbit ? 0 : input.turn; // locked on, turning circles too
    const was = orbit ? Math.hypot(orbit.at.x - p.x, orbit.at.z - p.z) : 0;

    turnRate += (turn * 1.05 - turnRate) * ease(4.5, dt);
    facing.y -= turnRate * dt;
    facing.x += (gaze(p.y) + rise * 0.07 - ahead * 0.07 - facing.x) * ease(2.2, dt);
    facing.z += ((calm.matches ? 0 : -side * 0.20 - turn * (0.10 + 0.22 * Math.max(ahead, 0))) - facing.z) * ease(3.5, dt);

    // Momentum lags the nose a little, so turns drift the way a drone's do.
    const nose = orbit && was > 1.5 ? Math.atan2(p.x - orbit.at.x, p.z - orbit.at.z) : facing.y + headset.yaw, sin = Math.sin(nose), cos = Math.cos(nose), low = clamp((p.y - under(p.x, p.z) - SKIM) / 45, 0, 1), pace = 0.42 + 0.58 * low; // slower and finer near the ground
    const push = clamp((Math.hypot(ahead, side) - 0.6) / 0.4, 0, 1), boost = 1 + push * push * (3 - 2 * push); // the last of the stick doubles the speed; below that it stays fine
    const go = ahead * (ahead > 0 ? 72 : 46) * pace * boost, slip = side * 46 * pace * boost;
    wish.set(-sin * go + cos * slip, rise * 40 * (0.45 + 0.55 * low), -cos * go - sin * slip);
    const out = Math.hypot(p.x, p.z), edge = clamp((1000 - out) / 200, 0, 1); // the story ends at the horizon, gently
    const away = (wish.x * p.x + wish.z * p.z) / Math.max(out, 1);
    if (away > 0) { wish.x -= p.x / out * away * (1 - edge); wish.z -= p.z / out * away * (1 - edge); }
    if (wish.y > 0) wish.y *= clamp((420 - p.y) / 60, 0, 1);
    const using = inUse();
    speed.lerp(wish, ease(using ? 2.6 : 3.4, dt));
    p.addScaledVector(speed, dt);
    if (orbit) { orbit.from = nose; holdOn(dt, was); }
    goRound(p);
    let floor = 0;
    for (const soon of [0, 0.2, 0.45, 0.7, 0.95]) floor = Math.max(floor, floorAt(p.x + speed.x * soon, p.z + speed.z * soon));
    if (p.y < floor) { p.y += (floor - p.y) * ease(5, dt); speed.y = Math.max(speed.y, 0); }
    p.y = Math.max(p.y, floorAt(p.x, p.z) - 0.8);
    if (!using && speed.length() < 0.4 && Math.abs(facing.z) < 0.002 && Math.abs(facing.x - gaze(p.y)) < 0.01) { facing.z = 0; land(); }
  }

