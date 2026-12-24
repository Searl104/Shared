  function takeOff() {
    if (!flying) { flying = true; turnRate = 0; speed.set(0, 0, 0); last = null; }
    draw();
  }
  function land() { flying = false; for (const k in input) input[k] = 0; }

  /* The gimbal. The body flies, banks and turns; the camera hangs beneath it, always faces the nose, and tilts.
     The tilt is held level with the world once aimed (null: look as the drone does). */
  const gimbal = { spin: 0, pitch: 0, toPitch: null, zoom: 1, toZoom: 1, busy: false }, view = new THREE.Euler(0, 0, 0, 'YXZ');
  const DOWN = -1.5, UP = 1.05;
  let ridges = '';
  function point() {
    view.set(clamp(gimbal.pitch, DOWN, UP), facing.y, facing.z * (gimbal.toPitch === null ? 1 : 0.35));
    camera.quaternion.setFromEuler(view);
    if (camera.zoom !== gimbal.zoom) { camera.zoom = gimbal.zoom; camera.updateProjectionMatrix(); }
    const rolled = (-gimbal.pitch / GEAR).toFixed(1) + 'px', level = ((facing.x - gimbal.pitch) / GEAR).toFixed(1) + 'px';
    if (rolled + level !== ridges) {
      ridges = rolled + level;
      $('wheel').style.setProperty('--roll', rolled);
      $('wheel').style.setProperty('--level', level); // the blue line: in the middle when the camera is centred
    }
  }
  function steady(dt) { // small motors, quick and smooth
    const g = gimbal;
    if (g.spin) { // the wheel, flicked, runs on and slows
      aim(g.spin * dt);
      g.spin *= Math.exp(-6 * dt);
      if (Math.abs(g.spin) < 12 || g.toPitch === UP || g.toPitch === DOWN) g.spin = 0;
    }
    const pitch = g.toPitch ?? facing.x, k = ease(14, dt);
    g.pitch = g.toPitch === null && !g.busy ? pitch : g.pitch + (pitch - g.pitch) * k;
    g.zoom += (g.toZoom - g.zoom) * k;
    if (g.busy && !g.spin && Math.abs(pitch - g.pitch) < 0.0005 && Math.abs(g.toZoom - g.zoom) < 0.001) {
      g.busy = false; g.pitch = pitch; g.zoom = g.toZoom;
    }
    point();
  }
  const GEAR = 0.0075; // radians for each pixel the wheel rolls
  function aim(up) { // in pixels
    if (!up || orbit) return;
    const g = gimbal, turn = GEAR / g.toZoom;
    g.toPitch = clamp((g.toPitch ?? g.pitch) + up * turn, DOWN, UP);
    g.busy = true; draw();
  }
  function lens(times) { if (headset.on) return headset.grow(times ** 0.4); // a headset's lenses are what they are: there it makes us bigger or smaller
    gimbal.toZoom = clamp(gimbal.toZoom * times, 1, 5); gimbal.busy = true; draw(); }
  function center() {
    const g = gimbal; if (orbit) freed();
    g.spin = 0; g.toPitch = null; g.toZoom = 1; g.busy = true; draw();
  }
  /* The lock. The view holds on one point, the one the laser rested on, while we fly around it: sideways circles it, ahead and back close in and draw off.
     The laser is put away meanwhile, since it would only sit on that point. */
  let orbit = null; // { at, t }
  function lockOn() {
    if (orbit) { freed(); return; }
    if (walking) return;
    const met = headset.through(() => laser.cast({ view: [0, 0] }));
    if (!met.point) return; // only sky there
    takeOff(); headset.face(); gimbal.spin = 0; orbit = { at: new THREE.Vector3(...met.point), t: 0 };
    $('lock').setAttribute('aria-pressed', 'true'); draw(); // no words: they would bring the controls up
  }
  function freed() { if (!orbit) return; orbit = null; facing.x = gimbal.pitch; $('lock').setAttribute('aria-pressed', 'false'); draw(); } // the view stays as it was
  function say(words) { tell(words); setTimeout(() => { if ($('note').textContent === words) tell(''); }, 2500); draw(); }
  function holdOn(dt, was) { // `was`: how far off we were, over the ground, before this step
    const p = camera.position, to = orbit.at;
    let dx = to.x - p.x, dz = to.z - p.z, far = Math.hypot(dx, dz);
    const aside = Math.abs(speed.x * dz - speed.z * dx) / Math.max(far, 0.01) * dt, drift = far > 8 ? Math.hypot(was, aside) - was : 0; // a circle, not a slow spiral outward
    if (drift > 0) { p.x += dx / far * drift; p.z += dz / far * drift; }
    const near = p.distanceTo(to); if (near < 7 && near > 0.01) p.sub(to).multiplyScalar(7 / near).add(to); // no closer than this
    dx = to.x - p.x; dz = to.z - p.z; far = Math.hypot(dx, dz);
    if (was > 1.5 && far > 1.5) { // momentum comes round the circle with us
      const round = Math.atan2(-dx, -dz) - orbit.from, c = Math.cos(round), s = Math.sin(round), x = speed.x; speed.x = x * c + speed.z * s; speed.z = speed.z * c - x * s;
    }
    orbit.t = Math.min(orbit.t + dt * 1.6, 1);
    const k = ease(7 + 90 * orbit.t ** 3, dt), swing = Math.atan2(-dx, -dz) - facing.y;
    if (far > 1.5) facing.y += Math.atan2(Math.sin(swing), Math.cos(swing)) * k;
    gimbal.toPitch = clamp(Math.atan2(to.y - p.y, far), DOWN, UP); gimbal.pitch += (gimbal.toPitch - gimbal.pitch) * k; gimbal.busy = true;
  }
