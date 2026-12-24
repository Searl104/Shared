  /* A headset, such as the Valve Index, by way of the browser's WebXR.
     For now it is only a viewport: each eye gets a picture of its own, so the island has depth, but the view hangs from the drone, or from the walker's eyes, and is
     steered as on a screen. Where the head or the hands are is never asked. The pictures are laid out in the 'viewer' space, which moves with the head.
     Index controllers do serve as an ordinary controller. The page itself stands still meanwhile, and wakes when the headset is put away. */
  const headset = (() => {
    const RATES = [72, 80, 90, 120, 144], api = { session: null, eyes: null, scale: null, rate: 90, get on() { return !!this.session; } };
    const target = new THREE.WebGLRenderTarget(1, 1), flat = new THREE.Matrix4(), place = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), way = new THREE.Vector3();
    target.isXRRenderTarget = true; target.texture.colorSpace = renderer.outputColorSpace; target.scissorTest = true; // drawn as the page is, so nothing has to be built again
    const still = () => { const eye = Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }); eye.layers.enableAll(); return eye; }; // the layer tracker keeps everything on layers of its own
    const both = api.both = still(); // sees all that either eye does: what lies outside it is left out once, for the two of them
    let space = null, seen = [], gaps = [], last = 0;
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
    function onFrame(now, frame) {
      const { session } = api; if (!session) return;
      session.requestAnimationFrame(onFrame);
      const layer = session.renderState.baseLayer, pose = frame.getViewerPose(space);
      if (pose) seen = pose.views.map((v, k) => {
        v.requestViewportScale?.(api.scale.ratio); const box = layer.getViewport(v), { position: at, orientation: q } = v.transform, eye = seen[k] ?? { view: still(), from: new THREE.Matrix4(), turn: new THREE.Quaternion() };
        eye.turn.set(q.x, q.y, q.z, q.w); eye.from.compose(place.set(at.x, at.y, at.z).multiplyScalar(METER), eye.turn, one);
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
    // Its controllers, laid out like any other: sticks, triggers, A on the right to jump or lock, B on the right to pause, and the sticks press.
    api.hands = () => {
      const hand = side => [...api.session?.inputSources ?? []].find(s => s.handedness === side && s.gamepad?.mapping === 'xr-standard')?.gamepad, l = hand('left'), r = hand('right'); if (!l && !r) return null;
      const b = (pad, k) => pad?.buttons[k] ?? { value: 0 }, none = { value: 0 }, buttons = Array(16).fill(none);
      buttons[0] = b(r, 4); buttons[9] = b(r, 5); buttons[6] = b(l, 0); buttons[7] = b(r, 0); buttons[10] = b(l, 3); buttons[11] = b(r, 3);
      return { id: 'headset controllers', buttons, axes: [l?.axes[2] ?? 0, l?.axes[3] ?? 0, r?.axes[2] ?? 0, r?.axes[3] ?? 0] };
    };
    async function enter() {
      const gl = renderer.getContext(); let session;
      try {
        session = await navigator.xr.requestSession('immersive-vr'); // first, while the press still counts
        await gl.makeXRCompatible(); // on a PC with two graphics cards this may move the page to the headset's
        session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl, { antialias: true, alpha: false, ignoreDepthValues: true }), depthNear: 0.8, depthFar: 5000 });
        space = await session.requestReferenceSpace('viewer');
      } catch (e) { console.warn('The headset did not start.', e); session?.end().catch(() => {}); return tell('The headset did not start. Check that SteamVR is running, then try again.'); }
      session.addEventListener('end', () => { api.session = null; seen = []; space = null; restart(); label(); resize(); draw(); });
      seen = []; gaps = []; last = 0; api.scale = makeTuner(1, 0.5); api.session = session; gimbal.toZoom = 1; gimbal.busy = true; restart(); label(); session.requestAnimationFrame(onFrame);
    }
    const restart = () => { cancelAnimationFrame(frame); frame = 0; rested(); };
    const label = () => { $('headset').setAttribute('aria-pressed', String(api.on)); $('headset').textContent = api.on ? 'Leave headset' : 'Headset'; };
    const look = async () => { try { $('headset').hidden = !await navigator.xr?.isSessionSupported('immersive-vr'); } catch { $('headset').hidden = true; } }; // no headset, or a page that may not use one
    $('headset').onclick = () => { if (api.on) api.session.end(); else enter(); };
    navigator.xr?.addEventListener?.('devicechange', look); look();
    return api;
  })();
