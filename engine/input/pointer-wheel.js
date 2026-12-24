  const fingers = new Map();
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    window.focus(); // controllers speak only to the page in focus
    if (e.button || fingers.size > 1) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ }
  });
  canvas.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], now = { x: e.clientX, y: e.clientY };
    if (other) lens(Math.max(Math.hypot(now.x - other.x, now.y - other.y), 20) / Math.max(Math.hypot(was.x - other.x, was.y - other.y), 20));
    fingers.set(e.pointerId, now);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => fingers.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); lens(Math.exp(-clamp(e.deltaY, -60, 60) * 0.004)); }, { passive: false });

  // The tilt wheel: roll it up to look up. Flick it and it runs on. Tap it twice to centre the camera.
  let grip = null, tapped = -Infinity;
  $('wheel').addEventListener('pointerdown', e => {
    if (grip || e.button) return;
    grip = { id: e.pointerId, y: e.clientY, at: e.timeStamp, pace: 0, from: e.clientY, since: e.timeStamp, far: 0 };
    gimbal.spin = 0;
    try { $('wheel').setPointerCapture(e.pointerId); } catch { /* it may already be gone */ }
  });
  $('wheel').addEventListener('pointermove', e => {
    if (grip?.id !== e.pointerId) return;
    const up = grip.y - e.clientY, gap = Math.max(e.timeStamp - grip.at, 1) / 1000;
    grip.pace += (up / gap - grip.pace) * Math.min(gap / 0.04, 1);
    grip.far = Math.max(grip.far, Math.abs(e.clientY - grip.from));
    grip.y = e.clientY; grip.at = e.timeStamp;
    aim(up);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('wheel').addEventListener(type, e => {
    if (grip?.id !== e.pointerId) return;
    const tap = type === 'pointerup' && grip.far < 10 && e.timeStamp - grip.since < 300;
    if (tap && e.timeStamp - tapped < 450) { center(); tapped = -Infinity; }
    else if (tap) tapped = e.timeStamp;
    else tapped = -Infinity;
    if (!tap && type === 'pointerup' && e.timeStamp - grip.at < 60 && Math.abs(grip.pace) > 80) { gimbal.spin = clamp(grip.pace, -900, 900); gimbal.busy = true; draw(); }
    grip = null;
  });

