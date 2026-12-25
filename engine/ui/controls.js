  function rested() { last = null; tuner.rest(); }
  function draw() { if (!headset.on && !frame && !held && !document.hidden) frame = requestAnimationFrame(render); }
  document.addEventListener('visibilitychange', () => { last = null; tuner.rest(); draw(); });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || headset.on) return;
    renderer.setDrawingBufferSize(w, h, sharp);
    renderer.getDrawingBufferSize(uniforms.uSize.value);
    mirror.setSize(Math.ceil(uniforms.uSize.value.x / 2), Math.ceil(uniforms.uSize.value.y / 2));
    camera.aspect = w / h;
    camera.fov = lensFor();
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(canvas);

  function reset() {
    onFoot(false); freed();
    if (flying) land();
    controls.target.set(-14, 34, -60);
    controls.faced.set(Infinity, 0, 0); // face it again, wherever we were looking
    camera.position.set(-352, 92, -452);
    controls.update();
    level = tiltNow;
    if (inUse()) takeOff();
    draw();
  }
  function hint() { if (walking) return 'On foot · Left: walk · Right: look · Run, Jump between'; return tilt === 'on' ? 'Tilt phone: fly, turn · Wheel: camera · Right: height' : 'Left: move · Wheel: tilt · Right: height, turn'; }
  setInterval(() => { if (!document.hidden) { if (!pad.id || !frame) readPad(performance.now()); if ($('log').open) $('pads').textContent = 'Controller: ' + pad.state; if ($('controls').open) $('padline').textContent = 'Controller: ' + pad.state, plantLine(), viewLine(); } }, 200); // looks for one, and listens while nothing is being drawn
  function setPaused(on) {
    paused = on; last = null; sound.rest();
    $('pause').setAttribute('aria-pressed', String(on));
    $('pause').textContent = on ? 'Play' : 'Pause';
    draw();
  }
  function setTiles(on) {
    uniforms.uTiles.value = on ? 1 : 0;
    $('tiles').setAttribute('aria-pressed', String(on));
    draw();
  }
  $('pause').onclick = () => setPaused(!paused);
  $('tiles').onclick = () => setTiles(!uniforms.uTiles.value);
  $('reset').onclick = reset;
  const pane = on => { $('controls').open = on; $('open').setAttribute('aria-expanded', String(on)); if (!on && $('controls').contains(document.activeElement)) document.activeElement.blur(); };
  $('open').onclick = () => pane(!$('controls').open);
  $('shut').onclick = () => pane(false); // and nothing else shuts it but Escape
  $('controls').addEventListener('click', e => { if (e.detail) e.target.closest('.keys button')?.blur(); }); // so the keys go on steering, and Space does not press it again
  $('layers').onclick = () => openTrace();
  const plantLine = () => { $('plantsays').textContent = Math.round(lush.most * 100) + '%'; $('leastsays').textContent = Math.round(lush.least * 100) + '%'; $('plantnow').textContent = `Now ${Math.round(lush.now * 100)}%. ${paused ? 'Paused.' : lush.goal >= lush.most - 0.005 ? 'As far as you allow.' : tuner.slow ? 'Held at your minimum: frames are coming slowly but evenly.' : lush.settled ? 'Held here to keep the frame rate up.' : 'Reaching outward…'}`; };
  const plantSet = moved => { // the two push each other along rather than cross
    let least = $('plantleast').value / 100, most = $('plantmost').value / 100;
    if (least > most) if (moved === 'least') most = least; else least = most;
    lush.set(least, most, paused && (moved === 'least' ? least : most)); plantShow(); draw();
    try { localStorage.setItem('plants', most); localStorage.setItem('plantsleast', least); } catch { /* only for this visit */ }
  };
  const plantShow = () => { $('plantmost').value = Math.round(lush.most * 100); $('plantleast').value = Math.round(lush.least * 100); plantLine(); };
  // Field of view, said along the long side of the screen as games say it. It is the angle now, so it reads wider on foot.
  const viewLine = () => { const w = canvas.clientWidth, h = canvas.clientHeight, long = Math.atan(Math.tan(lensFor() * Math.PI / 360) * Math.max(w / h, 1) || 0) * 360 / Math.PI; $('fovsays').textContent = Math.round(long) + '°' + (walking ? ' on foot' : ''); };
  $('fov').value = Math.round(lensWide.by * 100); viewLine();
  $('fov').oninput = () => { lensWide.by = $('fov').value / 100; camera.fov = lensFor(); camera.updateProjectionMatrix(); viewLine(); draw(); try { localStorage.setItem('fov', lensWide.by); } catch { /* only for this visit */ } };
  $('plantmost').oninput = () => plantSet('most'); $('plantleast').oninput = () => plantSet('least'); plantShow();
