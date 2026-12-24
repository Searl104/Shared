  /* Motion. The centre button asks the phone, then switches tilt on and off. The sticks always work. */
  let tiltNow = null, level = null, tilt = 'off', access = null, allowed = 'unknown', asking = false;
  const Turn = window.DeviceOrientationEvent, Move = window.DeviceMotionEvent;
  const canTilt = Boolean(Turn || Move) && matchMedia('(any-pointer: coarse)').matches;
  const asksFirst = Boolean(Turn?.requestPermission || Move?.requestPermission); // iPhone and iPad

  // Given which way is up in the phone's own axes, find the lean as the screen sees it, however it is held or turned.
  function lean(ux, uy, uz) {
    const turn = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
    tiltNow = { roll: -Math.asin(clamp(ux * Math.cos(turn) - uy * Math.sin(turn), -1, 1)), pitch: Math.atan2(ux * Math.sin(turn) + uy * Math.cos(turn), uz), turn };
    if (tilt === 'on' && (!level || level.turn !== turn)) level = tiltNow; // the phone was turned round: start level again
  }
  let turnHeard = false, gravity = null;
  function onTurn(e) {
    if (e.beta === null || e.gamma === null) return;
    turnHeard = true;
    const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
    lean(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g));
  }
  // The second sensor: gravity itself. Used only while the first stays silent.
  function onMove(e) {
    const a = e.accelerationIncludingGravity;
    if (turnHeard || !a || a.x === null || !(Math.hypot(a.x, a.y, a.z) > 1)) return;
    const size = Math.hypot(a.x, a.y, a.z) * (asksFirst ? -1 : 1), now = [a.x / size, a.y / size, a.z / size]; // Apple points it the other way
    gravity = gravity ? gravity.map((v, k) => v + (now[k] - v) * 0.25) : now;
    const whole = Math.hypot(...gravity) || 1;
    lean(gravity[0] / whole, gravity[1] / whole, gravity[2] / whole);
  }
  function listen() {
    window.addEventListener('deviceorientation', onTurn);
    window.addEventListener('devicemotion', onMove);
  }
  function readTilt() {
    if (tilt !== 'on' || !tiltNow || !level) return null;
    const shape = a => { const d = Math.atan2(Math.sin(a), Math.cos(a)); return clamp(Math.sign(d) * Math.max(Math.abs(d) - 0.05, 0) / 0.38, -1, 1); };
    return { x: shape(tiltNow.roll - level.roll), y: shape(tiltNow.pitch - level.pitch) };
  }
  function setTilt(state) {
    tilt = state;
    shown.tilting = state === 'on'; refresh();
    level = tiltNow; // however the phone is being held right now counts as level
    $('motion').setAttribute('aria-pressed', String(state === 'on'));
    $('motion').textContent = 'Motion';
    $('motion').hidden = !canTilt;
    $('status').textContent = hint();
    if (state === 'on') { tell(''); takeOff(); }
  }
  // A message holds the controls up long enough to read it.
  let reading = 0;
  function tell(text) {
    clearTimeout(reading);
    $('note').textContent = text; $('note').hidden = !text;
    if (text) reading = setTimeout(tell, 9000, '');
    refresh();
  }

  // Apple shows its question only if we ask in the very instant of the tap, so nothing may come before this.
  function askPhone() {
    listen();
    // Gravity needs fewer sensors shared with the page than orientation does, so one may be granted without the other.
    return Promise.allSettled([Move, Turn].filter(kind => kind?.requestPermission).map(kind => kind.requestPermission()));
  }
  async function readAccess() {
    try { allowed = access ? await access.state('motion') : 'none'; } catch { allowed = 'unknown'; }
  }
  const settled = () => /^(granted|none|unknown|unavailable|denied)$/.test(allowed);
  async function enableMotion() {
    if (asking) return;
    asking = true;
    $('motion').disabled = true;
    let reply = 'granted', trouble = '';
    try {
      // Two gates: Claude's own (once; allowing it reloads the page), then the phone's.
      if (access && !settled()) {
        tell('Choose Allow to let this page feel the phone move.');
        await access.request(['motion']);
        await readAccess();
      }
      tell('Waiting for the phone…');
      const replies = await askPhone();
      if (replies.length && !replies.some(r => r.value === 'granted')) {
        reply = replies.some(r => r.value === 'denied') ? 'denied' : 'refused';
        trouble = replies.find(r => r.reason)?.reason?.name ?? '';
      }
    } catch (error) { reply = 'refused'; trouble = error?.name || 'error'; }
    if (reply === 'granted') for (let n = 0; n < 30 && !tiltNow; n++) await new Promise(done => setTimeout(done, 100));
    asking = false;
    $('motion').disabled = false;
    if (tiltNow) return setTilt('on');
    const details = ` (${[allowed, reply, trouble].filter(Boolean).join(' · ')})`;
    if (allowed === 'unavailable') tell('The Claude app keeps motion from pages. Open this page in Safari and tap Motion there. The sticks work everywhere.' + details);
    else if (allowed === 'denied') tell('Motion is turned off for this page. Allow it for this page, then reload.' + details);
    else if (reply === 'denied') tell('The phone said no. Close this tab, open the page again, and choose Allow.' + details);
    else if (reply === 'refused') { $('motion').textContent = 'Tap again'; tell('One more tap, so the phone can ask you.' + details); }
    else tell('Allowed, but the phone is sending no movement. iOS 26.0 and 26.1 have a fault that does this; updating to 26.2 or later should cure it.' + details);
  }
  $('motion').onclick = () => { if (tilt === 'on') setTilt('off'); else if (tiltNow) setTilt('on'); else enableMotion(); };
  if (!asksFirst) listen(); // other phones need no question
  (async () => {
    try { access = await window.claude?.use?.('permissions') ?? null; } catch { access = null; }
    await readAccess();
  })();

