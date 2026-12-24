  /* The heavens. The sun climbs from where it was first painted, crosses, and sets opposite; the lesser moon comes after it, and then the greater.
     All of it turns about one pole. Each moon keeps to a flat round with the island at its middle, tilted to the sun's. They drift back against the stars along it, so each night they rise later, wax to full and wane to nothing:
     the lesser in 6 days, the greater in 12, so the whole pattern comes round again every 12 days. Their paths climb high and sink low by turns, and they swing nearer and farther as they go.
     Once in each pattern either moon passes before the sun near midday: the lesser on the sixth day, the greater on the eighth. `days` counts the dawns.
     `turn` is how far round the day has gone, in radians: 0 as the sun comes up. Time creeps while we are about, and when we stand still in the middle of the stone ring it runs: a day and a night in ten seconds.
     One light at a time casts the shadows: the sun, then whichever moon is highest in rank above the sea. Each fades out before the next takes over. */
  const heaven = (() => {
    const DAWN = 0.0684, FAST = Math.PI * 2 / 10, SLOW = Math.PI * 2 / 2160, WAIT = 0.9, FULL = Math.PI * 2, api = { days: 0, turn: DAWN, rate: SLOW, still: 0 }, u = uniforms, V = () => new THREE.Vector3();
    const rise = V().set(SUNWARD[0], 0, SUNWARD[2]).normalize(), side = V().set(-rise.z, 0, rise.x), sun = V(), key = V(), cast = V().set(0, -1, 0), was = V().set(1e9, 0, 0); let since = 0, farDue = false;
    const ramp = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
    const across = V().copy(side).multiplyScalar(0.36).addScaledVector(sunEye.up, Math.sqrt(1 - 0.36 * 0.36)), pole = u.uPole.value.crossVectors(rise, across).normalize(), a = V(), b = V();
    const along = (out, t, off = 0) => out.copy(rise).multiplyScalar(Math.cos(t) * Math.cos(off)).addScaledVector(across, Math.sin(t) * Math.cos(off)).addScaledVector(pole, Math.sin(off)).normalize();
    // month in days, when it stands before the sun (in days, a little before noon), how steeply its round is tilted to the sun's, how far the crossing of the two sways away and back over the pattern (so only one new moon in it eclipses), how far out of true its round is, and its size
    const NOON = 0.215, SUNWIDE = 0.0245, LESSER = [6, 5 + NOON, 0.26, 0.9, 0.13, 0.034], GREATER = [12, 7 + NOON, 0.50, 0, 0.07, 0.080];
    const wander = (out, [month, meets, tilt, wheel, oval, size], day) => {
      const mean = (day - meets) / month * FULL, behind = mean - 2 * oval * Math.sin(mean), swell = (1 - oval * Math.cos(mean)) / (1 - oval * oval); // it is at its farthest, and slowest, as it meets the sun
      const sway = wheel * (1 - Math.cos((day - meets) / 12 * FULL)), gone = behind + sway; // how far along its own round it is, from where that crosses the sun's
      along(out, api.turn + sway - Math.atan2(Math.cos(tilt) * Math.sin(gone), Math.cos(gone)), Math.asin(Math.sin(tilt) * Math.sin(gone)));
      return size * swell * (1 + 0.16 * Math.exp(-Math.max(out.y, 0) * 6)); // and they look larger low over the sea
    };
    const covered = (gap, R) => { // how much of the sun a moon this wide hides, this far off its middle
      const r = SUNWIDE; if (gap >= R + r) return 0; if (gap <= Math.abs(R - r)) return Math.min(R * R / (r * r), 1);
      const p = Math.acos((gap * gap + r * r - R * R) / (2 * gap * r)), q = Math.acos((gap * gap + R * R - r * r) / (2 * gap * R));
      return (r * r * (p - Math.sin(2 * p) / 2) + R * R * (q - Math.sin(2 * q) / 2)) / (Math.PI * r * r);
    };
    api.set = turn => {
      api.turn = turn = ((turn % FULL) + FULL) % FULL;
      along(sun, turn); if (Math.abs(turn - DAWN) < 1e-6) sun.set(...SUNWARD).normalize();
      const small = u.uLesser.value, great = u.uGreater.value, h = sun.y, today = api.days + turn / FULL;
      const s0 = wander(small, LESSER, today), s1 = wander(great, GREATER, today), full0 = Math.max(1 - small.dot(sun), 0) / 2, full1 = Math.max(1 - great.dot(sun), 0) / 2; // never below nothing, or the light is lost at the very middle of an eclipse
       u.uPhase.value.set(s0, s1, full0 ** 1.3, full1 ** 1.3);
      along(a, turn); along(b, turn + Math.PI / 2); u.uStars.value.set(a.x, b.x, pole.x, a.y, b.y, pole.y, a.z, b.z, pole.z);
      const lift = 0.0323 * (1 - ramp(0.064, 0.40, h)), gap0 = small.angleTo(sun), gap1 = great.angleTo(sun), dusk = h > 0.2 ? Math.max(covered(gap0, s0), covered(gap1, s1)) : 0; // of the two, the deeper
      const near_ = h > 0.2 ? Math.max(1 - ramp(s0 + SUNWIDE, s0 + 0.13, gap0), 1 - ramp(s1 + SUNWIDE, s1 + 0.13, gap1)) : 0; u.uShadow.value.set(dusk, near_); api.dusk = dusk; api.small = h > 0.2 ? covered(gap0, s0) : 0; // the lesser's eclipse is so brief that time lingers over it
      const day = ramp(-0.34, 0.06, h), low = 1 - ramp(0.10, 0.45, h), gone = 1 - ramp(-0.17, -0.085, h), S = ramp(-0.08, 0.062, h), wG = ramp(0.02, 0.22, great.y) * full1 ** 1.4, wL = ramp(0.02, 0.20, small.y) * full0 ** 1.4 * 0.5, lead = ramp(0, 0.45, Math.abs(wG - wL)) * gone; // whichever gives more light casts the shadows, and they change over unseen
      const G = wG >= wL ? wG * lead : 0, L = wL > wG ? wL * 2 * lead : 0;
      key.copy(S > 0 ? sun : wL > wG ? small : wG > 0 ? great : sun); if (key.y < 0.012) { key.y = 0.012; key.normalize(); }
      u.uKey.value.copy(key); u.uSunNow.value.copy(sun); u.uDisc.value.copy(sun).setY(sun.y - lift).multiplyScalar(1.0);
      u.uKeyLight.value.set(...mix([2.30, 2.12, 1.84], [3.10, 1.72, 0.74], low)).multiplyScalar(S); if (!S) u.uKeyLight.value.set(...mix([0, 0, 0], G ? [0.80, 1.00, 1.50] : [0.80, 0.60, 0.55], G || L));
      const night = [0.175, 0.225, 0.350].map(x => x * (0.80 + (0.46 * wG + 0.40 * wL) * gone)); u.uAmb.value.set(...mix(night, mix([1, 1, 1], [1.16, 1.16, 1.14], 1 - low), day));
      u.uGlint.value.set(...(S ? mix([0.80, 0.77, 0.70], [1.0, 0.66, 0.32], low).map(x => x * S) : G ? [0.44, 0.55, 0.82].map(x => x * G) : [0.42, 0.29, 0.25].map(x => x * L)));
      if (dusk) { // the light goes as the sun is covered, slowly and then all at once
        const deep = dusk ** 3; u.uKeyLight.value.multiplyScalar(1 - 0.992 * dusk); u.uGlint.value.multiplyScalar(1 - 0.98 * dusk);
        u.uAmb.value.set(...mix(u.uAmb.value.toArray(), [0.25, 0.27, 0.36], 0.18 * dusk + 0.82 * deep));
      }
      u.uHour.value.set(day * (1 - 0.86 * dusk ** 5), low * ramp(-0.24, 0.03, h), Math.max(ramp(0.10, 0.42, h), ramp(0.03, 0.24, -h)), 1 - ramp(0.02, 0.14, Math.min(Math.abs(turn - DAWN), FULL - Math.abs(turn - DAWN))));
    };
    // Turn the shadows to the light: ten times a second close by, twice a second far off, never both in one frame. While time runs, the fine map every other frame and the broad one every sixth.
    api.shine = (hurry, broad = true) => {
      if (cast.dot(key) > 1 - 1e-8 && !farDue) return;
      since++; if (cast.dot(key) <= 1 - 1e-8 && (!hurry || since % 2 === 0)) { cast.copy(key); sunEye.position.copy(key).multiplyScalar(600); sunEye.lookAt(0, 0, 0); sunEye.updateMatrixWorld(); u.uNearTall.value = NEAR_H + (key.y > 0.13 ? NEAR_W * 0.9 * key.y : 0); nearAt = ''; farDue = true; }
      if (farDue && broad && (!hurry || since % 6 === 1)) { castFar(); farDue = false; }
    };
    // Only the middle of the stone ring by the beach hurries time: within three metres of the point its columns stand round.
    const inRing = () => { const ring = builds.stones.filter(s => s.id === 'spot-demo'), mid = k => ring.reduce((sum, s) => sum + s.m[k], 0) / ring.length; return ring.length > 2 && Math.hypot(camera.position.x - mid('x'), camera.position.z - mid('z')) < 3 * METER; };
    api.pass = (dt, standing, calm) => { // time goes by
      const moved = Math.hypot(camera.position.x - was.x, camera.position.z - was.z) > 0.15 * dt + 1e-4; was.copy(camera.position);
      api.still = standing && !moved ? api.still + dt : 0; const run = api.still > WAIT && !calm && inRing();
      api.rate += ((run ? FAST : SLOW) - api.rate) * (1 - Math.exp(-(run ? 1.8 : 5) * dt)); api.fast = api.rate > SLOW * 3;
      const next = api.turn + api.rate * dt * (api.fast ? 1 - 0.85 * api.small : 1); if (next >= FULL) api.days++; api.set(next); api.due = (api.due ?? 0) + dt; if (api.fast || api.due > 0.099) { api.due = 0; api.shine(api.fast, api.fast); }
      else if (farDue && (api.wide = (api.wide ?? 0) + dt) > 0.4) { api.wide = 0; castFar(); farDue = false; }
    };
    Object.defineProperty(api, 'today', { get: () => (api.days + api.turn / FULL) % 12 }); // which day of the twelve, and how far through it
    api.drift = () => { const t = api.turn - DAWN; return -t; }; // the clouds go round with the light that paints them
    api.set(DAWN); cast.copy(key); return api;
  })();
  // Keep the fine map just ahead of the eye. It is redrawn when we have moved on, or the light has.
  function followShadows() {
    camera.getWorldDirection(focus);
    const level = Math.max(Math.hypot(focus.x, focus.z), 0.2), { x, y, z } = camera.position, ahead = 55 * Math.min(level * 1.5, 1) / level; // looking down, it stays underneath us
    focus.set(x + focus.x * ahead, 0, z + focus.z * ahead);
    focus.y = Math.max(island.landAt(focus.x, focus.z), island.landAt(x, z), 0) + 8;
    focus.applyMatrix4(sunEye.matrixWorldInverse);
    const cx = Math.round(focus.x / 10) * 10, cy = Math.round(focus.y / 10) * 10, now = cx + ',' + cy;
    if (now === nearAt) return;
    nearAt = now;
    const tall = uniforms.uNearTall.value; castShadows(nearMap, uniforms.uNearSun, cx - NEAR_W / 2, cx + NEAR_W / 2, cy + tall / 2, cy - tall / 2);
  }

