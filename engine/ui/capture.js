  // The view as it is on screen, soft dark edges included, without the controls.
  function takeShot() {
    renderer.render(scene, camera); // the drawing is only there to copy in the same instant it is made
    const shot = document.createElement('canvas'), w = shot.width = canvas.width, h = shot.height = canvas.height, pen = shot.getContext('2d');
    pen.drawImage(canvas, 0, 0);
    pen.translate(w * 0.5, h * 0.46); pen.scale(w * 0.78, h * 0.72); // the same oval as #vignette
    const edge = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    edge.addColorStop(0.55, 'rgba(22, 18, 52, 0)'); edge.addColorStop(1, 'rgba(22, 18, 52, .34)');
    pen.fillStyle = edge; pen.fillRect(-1, -1, 2, 2);
    return shot;
  }
  /* The observer: a second camera left standing in laser/eye, { at: [x, height, z], look: [x, y, z] or to: [x, height, z] }, while the drone flies on.
     "observe" sets it where the drone is; laser/look { id, eye: true } takes a picture from it, and { id, from, to } one from anywhere.
     Its frame is drawn and copied between two of the drone's, so it never shows on screen. */
  let eye = null;
  const eyeMark = (() => {
    const w = 1.5, h = 1.5, d = 3.2, c = [[-w, -h, -d], [w, -h, -d], [w, h, -d], [-w, h, -d]], o = [0, 0, 0], list = [];
    for (let k = 0; k < 4; k++) list.push(...o, ...c[k], ...c[k], ...c[(k + 1) % 4]); list.push(-0.6, h, -d, 0, h + 0.8, -d, 0, h + 0.8, -d, 0.6, h, -d);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    const lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.35, 0.80, 1.0, 1.0); }' }));
    lines.visible = false; lines.frustumCulled = false; lines.renderOrder = 5; scene.add(lines); return lines;
  })();
  function eyeFor(q) { // where a picture is to be taken from
    const good = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), from = good(q?.from) ? q.from : good(q?.at) ? q.at : null;
    if (!from) { if (q?.eye && eye) return eye; throw new Error('There is no observer yet.'); }
    const look = good(q.look) ? new THREE.Vector3(...q.look) : good(q.to) ? new THREE.Vector3(...q.to).sub(new THREE.Vector3(...from)) : null;
    if (!look || !look.lengthSq()) throw new Error('Say which way it looks.');
    return { at: new THREE.Vector3(...from), look: look.normalize() };
  }
  function posed(from, act) { // lend the camera out for a moment, and put it back exactly
    const at = camera.position.clone(), turn = camera.quaternion.clone(), { zoom, fov } = camera, half = Math.tan(25 * Math.PI / 180); // 50 degrees across the square
    try {
      camera.position.copy(from.at); camera.up.set(0, 1, 0); camera.lookAt(from.at.clone().add(Math.abs(from.look.y) > 0.999 ? new THREE.Vector3(0.001, from.look.y, 0) : from.look));
      camera.zoom = 1; camera.fov = 2 * Math.atan(half / Math.min(camera.aspect, 1)) * 180 / Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      return act();
    } finally { camera.position.copy(at); camera.quaternion.copy(turn); camera.zoom = zoom; camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  }
  function observed(from) { // what the observer sees, 512 square
    const box = document.createElement('canvas'), was = [laser.dot.visible, eyeMark.visible]; box.width = box.height = 512;
    const seen = posed(from, () => {
      laser.dot.visible = eyeMark.visible = false; drawLayers();
      const side = Math.min(canvas.width, canvas.height), pen = box.getContext('2d'); pen.imageSmoothingQuality = 'high';
      pen.drawImage(canvas, (canvas.width - side) / 2, (canvas.height - side) / 2, side, side, 0, 0, 512, 512);
      return laser.trace();
    });
    [laser.dot.visible, eyeMark.visible] = was; laser.aim(); drawLayers(); // the drone's own view again, before anyone sees
    return { box, seen };
  }
  function setEye(q) {
    try { eye = q && !q.off ? eyeFor(q) : null; } catch { eye = null; }
    eyeMark.visible = Boolean(eye);
    if (eye) { eyeMark.position.copy(eye.at); eyeMark.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye.at, eye.at.clone().add(eye.look), new THREE.Vector3(0, 1, 0))); }
    if ($('marker').open) markKeys(); draw();
  }
  async function observe(text) { // the bar's "observe" and "observe off"
    const off = /\b(off|stop|end)\b/.test(text), look = camera.getWorldDirection(new THREE.Vector3()), row = off ? { off: true } : { at: camera.position.toArray().map(n => +n.toFixed(2)), look: look.toArray().map(n => +n.toFixed(4)), time: new Date().toISOString() };
    if (off && !eye) throw new Error('Nothing is observing.');
    let kept = true; try { await log.db.doc('laser/eye').set(row); } catch { kept = false; }
    setEye(row); return (off ? 'Observer removed.' : 'Observing from here. Fly on.') + (kept ? '' : ' It is only on this screen, not saved.');
  }

  /* Capture: the 512 by 512 pixels round the laser, as sharp as they were drawn, kept in laser/shot for Claude to look at. Each one overwrites the last; no record is kept.
     The button or C takes one; so does a document laser/look, { id }, while the page is open. The picture carries the same id. */
  let taking = false;
  async function capture(id = '', from = null) {
    if (!log.db || taking) return false;
    taking = true;
    try {
      let box, w = 512, h = 512, seen, whole = canvas;
      if (from) ({ box, seen } = observed(from));
      else {
        whole = takeShot(); box = document.createElement('canvas'); w = box.width = Math.min(512, whole.width); h = box.height = Math.min(512, whole.height); seen = laser.trace();
        box.getContext('2d').drawImage(whole, Math.round((whole.width - w) / 2), Math.round((whole.height - h) / 2), w, h, 0, 0, w, h);
      }
      let image = ''; for (const fine of [0.88, 0.75, 0.6]) { image = box.toDataURL('image/jpeg', fine); if (image.length < 260000) break; }
      const p = camera.position, look = camera.getWorldDirection(new THREE.Vector3()), short = v => [v.x, v.y, v.z].map(n => +n.toFixed(2));
      await log.db.doc('laser/shot').set({ id, time: new Date().toISOString(), size: [w, h], view: [whole.width, whole.height], laser: seen, ...(from ? { observer: { at: short(from.at), look: short(from.look) } } : {}), drone: { at: short(p), look: short(look), zoom: +camera.zoom.toFixed(2) }, image });
      return true;
    } catch (error) { console.warn('The capture was not saved.', error); return false; } finally { taking = false; }
  }
  const captureNow = async () => tell(await capture() ? 'Captured for Claude.' : 'The capture was not saved.');
  $('capture').onclick = captureNow;
  $('bumps').onclick = () => { bumps.turn(); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'x' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; bumps.turn(); });
  $('lock').onclick = () => { if (walking) say('Lock view works while flying.'); else lockOn(); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'l' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; lockOn(); });
  $('casing').onclick = () => { // from afar, first to the lectern
    const s = builds.stones.find(s => s.id === 'book'), c = builds.casing; if (!s) return;
    const m = s.m, p = camera.position, far = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) > 30 && !headset.on;
    if (far) {
      onFoot(false); freed(); takeOff(); speed.set(0, 0, 0);
      const x = 4, z = 10.5, cos = Math.cos(m.turn), sin = Math.sin(m.turn); p.set(m.x + x * cos + z * sin, m.y + 5.5, m.z - x * sin + z * cos);
      const dx = m.x - p.x, dz = m.z - p.z; facing.set(0, Math.atan2(-dx, -dz), 0); gimbal.spin = 0; gimbal.toPitch = gimbal.pitch = Math.atan2(m.y + 0.6 - p.y, Math.hypot(dx, dz)); gimbal.busy = true;
    }
    const open = !(c.asked ?? c.day); $('casing').setAttribute('aria-pressed', String(open)); setTimeout(() => { c.asked = open; draw(); }, far ? 1500 : 0); draw();
  };
  setInterval(() => { if ($('controls').open && builds.casing.asked == null) $('casing').setAttribute('aria-pressed', String(Boolean(builds.casing.day))); }, 500);
  $('walk').onclick = () => { onFoot(!walking); };
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'f' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input')) return; onFoot(!walking); });
  addEventListener('keydown', e => { if (e.key.toLowerCase() !== 'c' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input') || $('capture').hidden) return; captureNow(); });
  let pictured = null;
  async function lookFor(snap) { // a picture asked for from outside
    const q = snap.exists ? snap.data() : null; if (!q || q.id === undefined || document.hidden) return;
    try {
      if (pictured === null) { const last = await log.db.doc('laser/shot').get(); pictured = last.exists ? last.data().id : ''; }
      if (q.id === pictured) return;
      pictured = q.id; await capture(q.id, q.eye || q.from ? eyeFor(q) : null);
    } catch (error) { console.warn('The picture asked for was not taken.', error); }
  }
  // Claude shows this page inside a frame, and many browsers let no framed page put a picture on the clipboard. Saving a file always has a way through.
  let picture = null, downloads = null;
  window.claude?.use?.('downloads').then(d => { downloads = d; $('shotsave').hidden = !d; }, () => {});
  async function copyShot() {
    try {
      // Safari allows the copy only if it is asked for within the tap, so the picture is handed over as a promise.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
    } catch (error) {
      if (!navigator.clipboard?.write || error?.name === 'NotAllowedError') throw error;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await picture })]); // some browsers want the picture itself
    }
  }
  $('snap').onclick = async () => {
    const shot = takeShot();
    $('snap').disabled = true;
    picture = new Promise((done, no) => shot.toBlob(blob => blob ? done(blob) : no(new Error('No picture')), 'image/png'));
    picture.catch(() => {});
    try { await copyShot(); tell('Screenshot copied.'); }
    catch {
      $('shotwhy').textContent = 'The picture was not copied: this window does not let the page use the clipboard. ' + (downloads ? 'Save it instead, or right-click it (on a phone, press and hold) and choose Copy image.' : 'Right-click it (on a phone, press and hold) and choose Copy image.');
      $('shotimage').src = shot.toDataURL('image/png');
      if (!$('shot').open) $('shot').showModal();
    }
    $('snap').disabled = false;
  };
  $('shotagain').onclick = async () => {
    try { await copyShot(); $('shotwhy').textContent = 'Copied. You can paste it now.'; }
    catch { $('shotwhy').textContent = 'Still blocked. ' + (downloads ? 'Use Save picture.' : 'Right-click the picture and choose Copy image, or press Windows + Shift + S to capture the screen.'); }
  };
  $('shotsave').onclick = async () => {
    try { await downloads.save({ filename: `new-island-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`, data: await picture }); $('shotwhy').textContent = 'Saved.'; }
    catch (error) { $('shotwhy').textContent = error?.code === 'declined' ? 'Not saved.' : 'The picture could not be saved from this window. Right-click it and choose Copy image.'; }
  };
  $('shotclose').onclick = () => $('shot').close();
