  let heardAt = 0;
  function render(now) {
    frame = 0;
    if (held) return;
    if (pad.id) readPad(now);
    const running = !paused || flying || gimbal.busy;
    if (running && last !== null) tracer.begin(now - last);
    rate(now, running);
    note(now, running);
    if (running && last !== null) {
      const gap = now - last, dt = Math.min(gap, 100) / 1000;
      if (!paused) {
        time = (time + dt) % LOOP;
        heaven.pass(dt, walking ? foot.hurry : 0, walking && foot.landed && !pad.id && !calm.matches);
        sway = (sway + dt * 0.004) % (Math.PI * 2), drift = 0.3 * Math.sin(sway); // to and fro, so the painted light keeps facing the sun
      }
      if (walking) walk(dt); else if (flying) fly(dt);
      widen(dt);
      if (builds.leaf(dt, camera.position, calm.matches)) nearAt = ''; // the book on the lectern
      if (flying || gimbal.busy) steady(dt);
      // As sharp as 60 frames a second allows.
      if (camera.position.distanceTo(judged.place) > 60 || Math.abs(facing.y - judged.facing) > 0.5 || Math.abs(gimbal.pitch - judged.tilt) > 0.3) {
        judged.place.copy(camera.position); judged.facing = facing.y; judged.tilt = gimbal.pitch;
        tuner.elsewhere(); lush.elsewhere(); headset.scale?.elsewhere();
      }
      if (headset.on) { const even = gap * headset.rate / 60; if (lush.settled) headset.scale.frame(even); lush.frame(even, dt); } // a headset draws oftener, so a frame is late sooner
      else if (lush.settled && tuner.frame(gap) !== sharp) { sharp = tuner.ratio; resize(); }
      if (!headset.on) lush.frame(gap, dt);
    }
    last = running ? now : null;
    uniforms.uTime.value = time; uniforms.uMist.value.y = time / LOOP * Math.PI * 2;
    uniforms.uDrift.value = drift + heaven.drift();
    const moving = flying || controls.update() || gimbal.busy;
    if (!flying) camera.position.y = Math.max(camera.position.y, floorAt(camera.position.x, camera.position.z) - 0.8);
    headset.through(() => {
      sound.frame(running ? Math.min(now - (heardAt || now), 200) / 1000 : 0); heardAt = now; laser.aim(); if (orbit) laser.dot.visible = false; hands.frame(); bumps.frame();
      drawLayers();
    });
    tracer.end();
    if (!paused || moving || flying) draw();
  }
