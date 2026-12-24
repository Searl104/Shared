  /* The layer tracker. It keeps the last minute of frames: what each layer cost, and where the drone was, so any frame can be drawn again.
     On Windows and Linux the graphics chip times each layer itself. Phones and Macs do not offer that, or are slowed by it, so there
     a few recorded frames are drawn again, one layer more each time, and the extra wait is that layer's cost. */
  const LAYERS = [['Shadows', '#338ced'], ['Reflection', '#e76624'], ['Basalt', '#00a888'], ['Plants', '#d28e05'], ['Land', '#e24d8b'], ['Sky', '#0aac23'], ['Water', '#9887ef'], ['Rain', '#eb6263'], ['Flight, other', '#7d869c']];
  const make = (tag, text, ...inside) => { const e = document.createElement(tag); if (text) e.textContent = text; e.append(...inside); return e; };
  const KINDS = [['GPU', 'ms'], ['Script', 'ms'], ['Triangles', ''], ['Draws', '']], KEPT = 3600, WIDE = LAYERS.length, POSE = 12;
  let held = false;
  for (const o of scene.children) {
    const k = o.material?.isStone || o.material?.isDepth ? 2 : o.renderOrder ? o.renderOrder + 3 : 3;
    o.layers.set(k); o.onBeforeRender = () => tracer.mark(k);
  }
  camera.layers.enableAll();
  const tracer = (() => {
    const gl = renderer.getContext(), info = renderer.info, timer = /Windows|Linux x86/.test(navigator.userAgent) ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
    const cost = KINDS.map(() => new Float32Array(KEPT * WIDE)), gaps = new Float32Array(KEPT), poses = new Float64Array(KEPT * POSE), known = new Uint8Array(KEPT); // known: 1 timed by the chip, 2 measured by drawing again
    const waiting = [], spare = [];
    let total = 0, row = -1, layer = -1, since = 0, triangles = 0, calls = 0, query = null;
    info.autoReset = false;
    function mark(k) {
      if (row < 0 || k === layer) return;
      const now = performance.now(), r = info.render;
      if (layer >= 0) {
        const at = row * WIDE + layer;
        cost[1][at] += now - since; cost[2][at] += r.triangles - triangles; cost[3][at] += r.calls - calls;
        if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); waiting.push({ query, at, row }); query = null; }
      }
      layer = k; since = now; triangles = r.triangles; calls = r.calls;
      if (timer && k >= 0 && k < 8) gl.beginQuery(timer.TIME_ELAPSED_EXT, query = spare.pop() ?? gl.createQuery());
    }
    function collect() {
      if (!waiting.length) return;
      const upset = gl.getParameter(timer.GPU_DISJOINT_EXT);
      while (waiting.length && gl.getQueryParameter(waiting[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const { query: done, at, row: of } = waiting.shift();
        if (!upset) { cost[0][at] += gl.getQueryParameter(done, gl.QUERY_RESULT) / 1e6; known[of] = 1; }
        spare.push(done);
      }
    }
    return { cost, gaps, poses, known, mark, timed: Boolean(timer), get count() { return Math.min(total, KEPT); },
      at: n => (Math.max(total - KEPT, 0) + n) % KEPT, // the nth frame we still hold
      begin(gap) {
        collect(); info.reset();
        row = total++ % KEPT; layer = -1; known[row] = 0; gaps[row] = gap;
        for (const list of cost) list.fill(0, row * WIDE, (row + 1) * WIDE);
        mark(8);
      },
      end() {
        if (row < 0) return info.reset();
        const p = camera.position, q = camera.quaternion;
        mark(-1);
        poses.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, camera.zoom, sharp, time, drift, performance.now()], row * POSE);
        row = -1;
      },
      collect,
      reset() { waiting.length = 0; spare.length = 0; query = null; row = -1; } };
  })();
  canvas.addEventListener('webglcontextlost', tracer.reset);

  const browse = { kind: 0, only: -1, from: 0, wide: 240, pick: 0, hover: -1, home: null, asked: 0, run: 0, busy: '' };
  const shownAs = n => browse.kind > 1 ? (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : String(Math.round(n))) : n.toFixed(n < 10 ? 2 : 1) + ' ms';
  const sumOf = (at, kind = browse.kind) => { let t = 0; for (let k = 0; k < WIDE; k++) if (browse.only < 0 || browse.only === k) t += tracer.cost[kind][at * WIDE + k]; return t; };
  function putBack(at) { // put the drone back where it was
    const v = tracer.poses.subarray(at * POSE, (at + 1) * POSE);
    camera.position.set(v[0], v[1], v[2]); camera.quaternion.set(v[3], v[4], v[5], v[6]); camera.zoom = v[7]; camera.updateProjectionMatrix();
    uniforms.uTime.value = v[9]; uniforms.uDrift.value = v[10];
    if (Math.abs(v[8] - sharp) > 0.01) { sharp = v[8]; resize(); }
    uniforms.uEye.value.set(...camera.position, camera.zoom * lush.now); uniforms.uLush.value = lush.reach;
  }
  function weigh(at) { // draw it again with one layer more each time, waiting for the chip to finish
    const gl = renderer.getContext(), pixel = new Uint8Array(4), hadShadows = tracer.cost[3][at * WIDE] > 0, runs = [];
    putBack(at); drawLayers();
    for (let round = 0; round < 4; round++) {
      const spent = [];
      for (let upTo = -1; upTo < 8; upTo++) {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const start = performance.now();
        for (let n = 0; n < 2; n++) {
          if (upTo >= 0 && hadShadows) { nearAt = ''; followShadows(); }
          if (upTo >= 1) drawReflection();
          camera.layers.mask = upTo < 2 ? 0 : (1 << upTo + 1) - 4; // layers 2 to upTo
          renderer.render(scene, camera);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        }
        spent.push((performance.now() - start) / 2);
      }
      runs.push(spent);
    }
    camera.layers.enableAll();
    const typical = runs[0].map((_, k) => { const v = runs.map(r => r[k]).sort((a, b) => a - b); return (v[1] + v[2]) / 2; });
    return typical.slice(1).map((t, k) => Math.max(t - typical[k], 0));
  }
  async function measure() { // ten places along the stretch on show
    const run = ++browse.run, SPOTS = 10, { from, wide } = browse, count = Math.min(wide, tracer.count - from);
    for (let n = 0; n < SPOTS; n++) {
      browse.busy = `Measuring ${n + 1} of ${SPOTS}\u2026`; showTrace();
      await new Promise(done => setTimeout(done, 20));
      if (run !== browse.run || !held) return;
      const a = from + Math.round(count * n / SPOTS), b = from + Math.round(count * (n + 1) / SPOTS);
      if (a >= b) continue;
      const found = weigh(tracer.at(a + b >> 1));
      for (let f = a; f < b; f++) { const at = tracer.at(f); tracer.cost[0].set(found, at * WIDE); tracer.known[at] = 2; }
    }
    browse.busy = ''; choose(browse.pick);
  }
  function openTrace() {
    if (held) return;
    closeRow(); letGo();
    if (tracer.timed) tracer.collect();
    held = true; ui.add('tracing');
    browse.home = { p: camera.position.clone(), q: camera.quaternion.clone(), zoom: camera.zoom };
    browse.wide = clamp(browse.wide, 30, Math.max(tracer.count, 30)); browse.from = Math.max(tracer.count - browse.wide, 0);
    $('trace').showModal(); $('tracegraph').focus();
    let latest = tracer.count - 1; if (tracer.timed) while (latest > 0 && !tracer.known[tracer.at(latest)]) latest--; // the chip answers a few frames late
    choose(latest);
    if (!tracer.timed && tracer.count) measure();
  }
  $('trace').addEventListener('close', () => {
    held = false; browse.run++; browse.busy = ''; ui.remove('tracing');
    camera.position.copy(browse.home.p); camera.quaternion.copy(browse.home.q); camera.zoom = browse.home.zoom; camera.updateProjectionMatrix();
    sharp = tracker(); last = null; resize(); draw();
  });
  const tracker = () => { tuner.rest(); return tuner.ratio; };
  $('traceclose').onclick = () => $('trace').close();
  function choose(n) {
    browse.pick = clamp(n, 0, Math.max(tracer.count - 1, 0));
    if (browse.pick < browse.from) browse.from = browse.pick;
    if (browse.pick >= browse.from + browse.wide) browse.from = browse.pick - browse.wide + 1;
    showTrace();
    if (!browse.asked) browse.asked = requestAnimationFrame(() => { browse.asked = 0; if (held && !browse.busy && tracer.count) { putBack(tracer.at(browse.pick)); drawLayers(); } });
  }
  function zoomTo(wide) {
    const middle = (browse.pick - browse.from) / browse.wide;
    browse.wide = clamp(Math.round(wide), 30, Math.max(tracer.count, 30));
    browse.from = clamp(Math.round(browse.pick - middle * browse.wide), 0, Math.max(tracer.count - browse.wide, 0));
    choose(browse.pick);
  }
  const nearer = make('button', '+'), wider = make('button', '−'), gapHere = make('span');
  nearer.id = 'tracein'; wider.id = 'traceout'; nearer.setAttribute('aria-label', 'Show fewer frames'); wider.setAttribute('aria-label', 'Show more frames'); gapHere.style.flex = '1';
  KINDS.forEach(([name], kind) => { const b = make('button', name); b.onclick = () => { browse.kind = kind; showTrace(); }; $('tracekinds').append(b); });
  $('tracekinds').append(gapHere, wider, nearer);
  const lines = LAYERS.map(([name, color], k) => {
    const dot = make('i'), value = make('span'), share = make('span'), b = make('button', '', dot, make('span', name), value, share);
    dot.style.background = color;
    b.onclick = () => { browse.only = browse.only === k ? -1 : k; showTrace(); };
    $('tracelist').append(b);
    return { b, value, share };
  });
  const remark = make('p'); $('tracelist').append(remark);
  const REACHES = { top: 8, strip: 34, plot: 62, left: 44 };
  function showTrace() {
    const { count } = tracer, at = tracer.at(browse.pick), gap = tracer.gaps[at], blank = browse.kind === 0 && !tracer.known[at];
    [...$('tracekinds').children].slice(0, KINDS.length).forEach((b, k) => b.setAttribute('aria-pressed', String(k === browse.kind)));
    let whole = 0; for (let k = 0; k < WIDE; k++) whole += tracer.cost[browse.kind][at * WIDE + k];
    lines.forEach(({ b, value, share }, k) => {
      const v = tracer.cost[browse.kind][at * WIDE + k], none = !count || blank;
      b.hidden = k === 8 && browse.kind !== 1;
      b.style.display = b.hidden ? 'none' : '';
      b.setAttribute('aria-pressed', String(browse.only === k));
      value.textContent = none ? '\u2013' : shownAs(v); share.textContent = none || !whole ? '' : Math.round(v / whole * 100) + '%';
    });
    $('tracesays').textContent = browse.busy || (!count ? 'Press Play or fly, then look again.' : `Frame ${browse.pick + 1} of ${count}\n${gap.toFixed(1)} ms gap \u00b7 ${blank ? 'no GPU time' : shownAs(whole) + (browse.kind > 1 ? ' ' + KINDS[browse.kind][0].toLowerCase() : ['', ' GPU', ' script'][browse.kind + 1])}`);
    remark.replaceChildren();
    if (browse.kind === 0 && !tracer.timed) {
      remark.textContent = 'This device can\u2019t time its graphics chip, so ten frames of the stretch on show are drawn again, layer by layer, and timed. ';
      const again = make('button', 'Measure this stretch'); again.style.cssText = 'display:block;width:auto;min-height:44px;margin-top:8px;background:#2a55c4;font-weight:600'; again.disabled = Boolean(browse.busy); again.onclick = measure; remark.append(again);
    } else remark.textContent = browse.kind === 1 ? 'Time the page\u2019s own code spends on each layer before the graphics chip draws it.' : 'Tap a layer to see it alone. Shadows are redrawn only after the drone has moved on.';
    graph();
  }
  function graph() {
    const c = $('tracegraph'), w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio, pen = c.getContext('2d'), { count } = tracer, { left, top, strip, plot } = REACHES;
    if (!w || !h) return;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); pen.scale(dpr, dpr);
    pen.font = '11px -apple-system, system-ui, sans-serif'; pen.textBaseline = 'middle';
    if (!count) return;
    const across = w - left, foot = h - 18, tall = foot - plot, x = n => left + (n - browse.from) / browse.wide * across;
    const words = (text, tx, ty, align = 'left', ink = '#aab3c8') => { pen.fillStyle = ink; pen.textAlign = align; pen.fillText(text, tx, ty); };
    // Above: the whole recording, the slowest gap between frames in each step, with the stretch on show picked out.
    pen.fillStyle = '#252c40'; pen.fillRect(left + browse.from / count * across, top - 4, Math.max(Math.min(browse.wide / count, 1) * across, 3), strip + 8);
    pen.strokeStyle = '#c6cede'; pen.lineWidth = 1.5; pen.beginPath();
    for (let px = 0; px < across; px++) {
      const a = Math.floor(px / across * count), b = Math.max(Math.floor((px + 1) / across * count), a + 1); let worst = 0;
      for (let n = a; n < b && n < count; n++) worst = Math.max(worst, tracer.gaps[tracer.at(n)]);
      pen[px ? 'lineTo' : 'moveTo'](left + px, top + strip * (1 - Math.min(worst, 66.7) / 66.7));
    }
    pen.stroke(); words('Frame', 0, top + 9); words('gap', 0, top + 23);
    // Below: that stretch, a bar for each frame or for a few averaged together.
    const step = Math.max(Math.ceil(browse.wide / across * 3), 1), bars = [];
    let most = 0;
    for (let a = browse.from; a < Math.min(browse.from + browse.wide, count); a += step) {
      const parts = new Array(WIDE).fill(0); let n = 0;
      for (let f = a; f < Math.min(a + step, count); f++) { const at = tracer.at(f); if (browse.kind === 0 && !tracer.known[at]) continue; n++; for (let k = 0; k < WIDE; k++) if (browse.only < 0 || browse.only === k) parts[k] += tracer.cost[browse.kind][at * WIDE + k]; }
      if (!n) continue;
      const sum = parts.reduce((t, v) => t + v, 0) / n; most = Math.max(most, sum); bars.push({ a, parts: parts.map(v => v / n) });
    }
    const timing = browse.kind < 2, rough = Math.max(most, timing ? 0.5 : 4) * 1.05, unit = 10 ** Math.floor(Math.log10(rough / 2)), mark = [1, 2, 5, 10].map(m => m * unit).find(m => rough / m <= 4), high = Math.ceil(rough / mark) * mark;
    const y = v => foot - v / high * tall;
    pen.lineWidth = 1; pen.strokeStyle = '#2b334a';
    for (let v = 0; v <= high + mark / 2; v += mark) {
      pen.beginPath(); pen.moveTo(left, Math.round(y(v)) + 0.5); pen.lineTo(w, Math.round(y(v)) + 0.5); pen.stroke();
      words((timing ? String(+v.toFixed(2)) : v >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'K' : String(+v.toFixed(1))) + (timing && v + mark > high + mark / 2 ? ' ms' : ''), left - 6, y(v), 'right');
    }
    const wide = across * step / browse.wide, thin = wide > 5 ? 2 : wide >= 3 ? 1 : 0;
    for (const { a, parts } of bars) {
      let under = 0;
      parts.forEach((v, k) => {
        if (!v) return;
        const low = y(under), up = y(under += v), space = low - up > 3 ? 1 : 0;
        pen.fillStyle = LAYERS[k][1]; pen.fillRect(x(a), up + space, Math.max(Math.min(wide, w - x(a)) - thin, 1), Math.max(low - up - space, 0));
      });
    }
    if (timing && high >= 16.7) {
      pen.strokeStyle = '#eef1f8'; pen.setLineDash([4, 4]); pen.beginPath(); pen.moveTo(left, y(16.7)); pen.lineTo(w, y(16.7)); pen.stroke(); pen.setLineDash([]);
      words('60 fps limit', w - 2, y(16.7) - 8, 'right', '#eef1f8');
    }
    const cursor = (n, ink) => { pen.fillStyle = ink; pen.fillRect(x(n + 0.5) - 0.75, plot - 4, 1.5, foot - plot + 4); };
    if (browse.hover >= 0 && browse.hover < count) { cursor(browse.hover, '#aab3c8'); const hx = x(browse.hover), right = hx > w - 90; words(shownAs(sumOf(tracer.at(browse.hover))), hx + (right ? -6 : 6), plot + 2, right ? 'right' : 'left', '#eef1f8'); }
    cursor(browse.pick, '#ffffff');
    const when = n => -(tracer.poses[tracer.at(count - 1) * POSE + 11] - tracer.poses[tracer.at(clamp(n, 0, count - 1)) * POSE + 11]) / 1000, clock = n => { const t = when(n); return t > -0.05 ? 'now' : `${t.toFixed(1).replace('-', '\u2212')} s`; };
    words(clock(browse.from), left, h - 6); words(clock(browse.from + browse.wide - 1), w, h - 6, 'right');
  }
  { // Drag along the bars to choose a frame, or along the strip above them to move the stretch on show.
    const c = $('tracegraph'); let grip = '';
    const spot = e => { const box = c.getBoundingClientRect(); return { across: clamp((e.clientX - box.left - REACHES.left) / (box.width - REACHES.left), 0, 0.9999), y: e.clientY - box.top }; };
    const move = e => {
      const { across } = spot(e);
      if (grip === 'strip') { const n = Math.floor(across * tracer.count); browse.from = clamp(n - (browse.wide >> 1), 0, Math.max(tracer.count - browse.wide, 0)); choose(n); }
      else choose(browse.from + Math.floor(across * browse.wide));
    };
    c.addEventListener('pointerdown', e => { if (!tracer.count) return; grip = spot(e).y < REACHES.plot - 8 ? 'strip' : 'bars'; browse.hover = -1; try { c.setPointerCapture(e.pointerId); } catch { /* fine without */ } move(e); });
    c.addEventListener('pointermove', e => { if (grip) return move(e); if (e.pointerType !== 'mouse') return; const { across, y } = spot(e); browse.hover = y > REACHES.plot - 8 ? browse.from + Math.floor(across * browse.wide) : -1; graph(); });
    for (const type of ['pointerup', 'pointercancel']) c.addEventListener(type, () => { grip = ''; });
    c.addEventListener('pointerleave', () => { browse.hover = -1; graph(); });
    c.addEventListener('wheel', e => { e.preventDefault(); zoomTo(browse.wide * Math.exp(clamp(e.deltaY, -60, 60) * 0.006)); }, { passive: false });
    new ResizeObserver(() => { if (held) graph(); }).observe(c);
  }
  $('trace').addEventListener('keydown', e => {
    e.stopPropagation();
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (way) { e.preventDefault(); choose(browse.pick + way * (e.shiftKey ? 10 : 1)); }
  });
  $('traceback').onclick = () => choose(browse.pick - 1);
  $('tracenext').onclick = () => choose(browse.pick + 1);
  $('tracein').onclick = () => zoomTo(browse.wide / 2);
  $('traceout').onclick = () => zoomTo(browse.wide * 2);
  $('traceworst').onclick = () => { let worst = 0; for (let n = 1; n < tracer.count; n++) if (tracer.gaps[tracer.at(n)] > tracer.gaps[tracer.at(worst)]) worst = n; browse.from = clamp(worst - (browse.wide >> 1), 0, Math.max(tracer.count - browse.wide, 0)); choose(worst); };
