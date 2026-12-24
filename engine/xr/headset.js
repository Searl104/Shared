  /* A headset, such as the Valve Index, by way of the browser's WebXR.
     The drone, or the walker, carries a place for the head: it goes where they go and turns as they turn, but always stays level. In it the head moves freely, and we fly and
     walk toward wherever it looks. A step or a lean of the head takes the body along beneath it, so turning always turns us about our own head. Looking about, leaning and crouching are the head's own; tilting the camera does nothing here. Where the hands are is not asked yet.
     How big we are is a matter of taste, so `size` shrinks us against the island: our eyes come closer together and nearer the ground, and a step of the head goes less far.
     Index controllers do serve as an ordinary controller. The page itself stands still meanwhile, and wakes when the headset is put away. */
  const headset = (() => {
    const RATES = [72, 80, 90, 120, 144], api = { session: null, eyes: null, scale: null, rate: 90, size: 0.7, yaw: 0, get on() { return !!this.session; } };
    const target = new THREE.WebGLRenderTarget(1, 1), flat = new THREE.Matrix4(), place = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), way = new THREE.Vector3();
    target.isXRRenderTarget = true; target.texture.colorSpace = renderer.outputColorSpace; target.scissorTest = true; // drawn as the page is, so nothing has to be built again
    const still = () => { const eye = Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }); eye.layers.enableAll(); return eye; }; // the layer tracker keeps everything on layers of its own
    const both = api.both = still(); // sees all that either eye does: what lies outside it is left out once, for the two of them
    try { const kept = +localStorage.getItem('headset-size'); if (kept >= 0.3 && kept <= 1.2) api.size = kept; } catch { /* the usual, then */ }
    let space = null, seen = [], gaps = [], last = 0, home = null, body = null;
    const head = { at: new THREE.Vector3(), turn: new THREE.Quaternion() }, level = new THREE.Quaternion(), lean = new THREE.Vector3(), heading = new THREE.Euler(0, 0, 0, 'YXZ'), UPWARD = new THREE.Vector3(0, 1, 0), was = new THREE.Vector3(), apart = new THREE.Vector3(), inHead = new THREE.Matrix4(), eyeAt = new THREE.Matrix4(), full = new THREE.Vector3(1, 1, 1);
    const yawOf = q => heading.setFromQuaternion(q).y;
    // Where the head is now becomes the middle: straight ahead, and at the drone's or the walker's own height.
    api.recenter = () => { if (!api.on || !seen.length) return; home = { high: head.at.y, yaw: yawOf(head.turn), rough: home?.rough }; api.yaw = 0; apart.set(0, 0, 0); };
    // The body turns to where the head looks, and the view stays as it is: facing and home turn alike, so what lies between them does not change.
    api.face = () => { if (!home) return; facing.y += api.yaw; home.yaw += api.yaw; api.yaw = 0; };
    // Put the camera where the head is for as long as f takes: all that is seen or aimed at goes by the head, all that moves goes by the body.
    api.through = f => {
      if (!api.on || !home || body) return f();
      body = { at: camera.position.clone(), turn: camera.quaternion.clone() };
      try {
        level.setFromAxisAngle(UPWARD, facing.y - home.yaw); camera.quaternion.copy(level).multiply(head.turn); camera.position.add(apart); camera.position.y += (head.at.y - home.high) * METER * api.size; camera.updateMatrixWorld();
        return f();
      } finally { camera.position.copy(body.at); camera.quaternion.copy(body.turn); camera.updateMatrixWorld(); body = null; }
    };
    api.grow = times => { api.size = clamp(api.size * times, 0.3, 1.2); sizeLine(); try { localStorage.setItem('headset-size', api.size.toFixed(2)); } catch { /* only for this visit */ } };
    const sizeLine = () => { $('size').value = Math.round(api.size * 100); $('sizesays').textContent = Math.round(api.size * 100) + '%'; };
    $('size').oninput = () => api.grow($('size').value / 100 / api.size);
    function place_(eyes) { // hang the eyes from the camera, as far apart as the headset says, in the island's own measure
      let left = 0, right = 0, low = 0, high = 0, apart = 0;
      for (const eye of eyes) {
        eye.view.matrixWorld.multiplyMatrices(camera.matrixWorld, eye.from); eye.view.matrixWorldInverse.copy(eye.view.matrixWorld).invert();
        const p = eye.view.projectionMatrix.elements; apart = Math.max(apart, Math.hypot(eye.from.elements[12], eye.from.elements[13], eye.from.elements[14]));
        for (const x of [-1, 1]) for (const y of [-1, 1]) { // the corners of what it sees, turned as its lens is turned
          way.set((x + p[8]) / p[0], (y + p[9]) / p[5], -1).applyQuaternion(eye.turn); const a = way.x / -way.z, b = way.y / -way.z;
          left = Math.min(left, a); right = Math.max(right, a); low = Math.min(low, b); high = Math.max(high, b);
        }
      }
      const back = apart / Math.min(-left, right, -low, high), near = 0.8; both.matrixWorld.copy(camera.matrixWorld).multiply(flat.makeTranslation(0, 0, back)); both.matrixWorldInverse.copy(both.matrixWorld).invert();
      both.projectionMatrix.makePerspective(left * near, right * near, high * near, low * near, near, 5000);
    }
    // The body follows the head over the ground. `apart` is how far the head has gone where the body could not, through a wall say; it is kept in the island's own directions, so no turn swings it.
    function follow() {
      lean.copy(head.at).sub(was); was.copy(head.at); lean.y = 0; if (lean.length() > 0.5) return; // no one moves so fast: the headset has found its place again
      apart.add(lean.multiplyScalar(METER * api.size).applyQuaternion(level.setFromAxisAngle(UPWARD, facing.y - home.yaw)));
      const p = camera.position, x = p.x, z = p.z;
      if (walking) footing.go(p, foot.y, apart.x, apart.z, false); else { p.x += apart.x; p.z += apart.z; if (flying) goRound(p); }
      apart.x -= p.x - x; apart.z -= p.z - z;
    }
    function onFrame(now, frame) {
      const { session } = api; if (!session) return;
      session.requestAnimationFrame(onFrame);
      const layer = session.renderState.baseLayer, pose = frame.getViewerPose(space);
      if (pose) {
        const { position: p, orientation: q } = pose.transform; head.at.set(p.x, p.y, p.z); head.turn.set(q.x, q.y, q.z, q.w); inHead.compose(head.at, head.turn, full).invert();
        if (!home || home.rough && !pose.emulatedPosition) { home = { high: head.at.y, yaw: yawOf(head.turn), rough: pose.emulatedPosition }; apart.set(0, 0, 0); was.copy(head.at); } // the first sure word of where we are
        api.yaw = yawOf(head.turn) - home.yaw; follow();
      }
      if (pose) seen = pose.views.map((v, k) => {
        v.requestViewportScale?.(api.scale.ratio); const box = layer.getViewport(v), { position: at, orientation: q } = v.transform, eye = seen[k] ?? { view: still(), from: new THREE.Matrix4(), turn: new THREE.Quaternion() };
        eye.from.multiplyMatrices(inHead, eyeAt.compose(place.set(at.x, at.y, at.z), eye.turn.set(q.x, q.y, q.z, q.w), one)).decompose(place, eye.turn, way); eye.from.setPosition(place.multiplyScalar(METER * api.size)); // from the head to this eye
        eye.view.projectionMatrix.fromArray(v.projectionMatrix); eye.view.projectionMatrixInverse.copy(eye.view.projectionMatrix).invert(); eye.box = [box.x, box.y, box.width, box.height]; return eye;
      });
      if (!seen.length) return; // no word yet of what the lenses are like
      // How often this headset draws: some browsers say, for the rest we listen.
      if (last) gaps.push(now - last); last = now; if (gaps.length > 90) { const quick = 1000 / gaps.sort((a, b) => a - b)[9]; api.rate = session.frameRate || RATES.reduce((a, b) => Math.abs(b - quick) < Math.abs(a - quick) ? b : a); gaps = []; }
      renderer.setRenderTargetFramebuffer(target, layer.framebuffer);
      api.eyes = seen; try { render(now); } finally { api.eyes = null; renderer.setRenderTarget(null); }
    }
    api.draw = () => { // both eyes, one after the other
      camera.updateMatrixWorld();
      for (const eye of api.eyes) {
        const [x, y, w, h] = eye.box; uniforms.uSize.value.set(w, h); uniforms.uPane.value.set(x, y); mirror.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
        drawReflection(eye.view, false);
        target.viewport.set(x, y, w, h); target.scissor.set(x, y, w, h); renderer.setRenderTarget(target); renderer.render(scene, eye.view);
      }
      renderer.setRenderTarget(null); renderer.getDrawingBufferSize(uniforms.uSize.value); uniforms.uPane.value.set(0, 0);
    };
    api.settle = () => { camera.updateMatrixWorld(); place_(api.eyes); };
    // Its controllers, laid out like any other: sticks, triggers, A on the right to jump or lock, B on the right to pause, A and B on the left for smaller and bigger, and the sticks press.
    api.hands = () => {
      const hand = side => [...api.session?.inputSources ?? []].find(s => s.handedness === side && s.gamepad?.mapping === 'xr-standard')?.gamepad, l = hand('left'), r = hand('right'); if (!l && !r) return null;
      const b = (pad, k) => pad?.buttons[k] ?? { value: 0 }, none = { value: 0 }, buttons = Array(16).fill(none);
      buttons[4] = b(l, 4); buttons[5] = b(l, 5); buttons[0] = b(r, 4); buttons[9] = b(r, 5); buttons[6] = b(l, 0); buttons[7] = b(r, 0); buttons[10] = b(l, 3); buttons[11] = b(r, 3);
      return { id: 'headset controllers', buttons, axes: [l?.axes[2] ?? 0, l?.axes[3] ?? 0, r?.axes[2] ?? 0, r?.axes[3] ?? 0] };
    };
    async function enter() {
      const gl = renderer.getContext(); let session;
      try {
        session = await navigator.xr.requestSession('immersive-vr'); // first, while the press still counts
        await gl.makeXRCompatible(); // on a PC with two graphics cards this may move the page to the headset's
        session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl, { antialias: true, alpha: false, ignoreDepthValues: true }), depthNear: 0.8, depthFar: 5000 });
        space = await session.requestReferenceSpace('local'); space.addEventListener?.('reset', () => { home = null; });
      } catch (e) { console.warn('The headset did not start.', e); session?.end().catch(() => {}); if (framed && !session) { window.open(HOME, '_blank', 'noopener'); return tell('This window may not use a headset. The island is opening in a tab of its own: press Headset there. If no tab opens, go to searl104.github.io/Shared/island'); } return tell('The headset did not start. Check that SteamVR is running, then try again.'); }
      session.addEventListener('end', () => { api.session = null; seen = []; space = home = null; api.yaw = 0; restart(); label(); resize(); draw(); });
      seen = []; home = null; gaps = []; last = 0; api.scale = makeTuner(1, 0.5); api.session = session; gimbal.toZoom = 1; gimbal.busy = true; restart(); label(); session.requestAnimationFrame(onFrame);
    }
    const restart = () => { cancelAnimationFrame(frame); frame = 0; rested(); };
    const label = () => { $('headset').setAttribute('aria-pressed', String(api.on)); $('headset').textContent = api.on ? 'Leave headset' : 'Headset'; };
    // Shown where a headset is found. Inside another page, such as Claude's, we may not even be told, so there it is shown wherever the browser knows of headsets, and pressing it finds out.
    const framed = window !== window.top, HOME = 'https://searl104.github.io/Shared/island/';
    const look = async () => { let found = false; try { found = Boolean(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { /* not ours to ask */ } $('sizerow').hidden = !found; $('headset').hidden = !found && !(framed && navigator.xr); };
    $('headset').onclick = () => { if (api.on) api.session.end(); else enter(); };
    navigator.xr?.addEventListener?.('devicechange', look); look(); sizeLine();
    return api;
  })();
