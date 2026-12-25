  /* Environment: time, weather, work light, speed of drawing and presets. All of it is a preview on this screen.
     A previewed time only changes what is drawn: heaven.days and heaven.turn stay the island's, so the sky clock goes on writing the true time. */
  const surroundings = (() => {
    const FULL = Math.PI * 2, wrap = (v, n) => ((v % n) + n) % n, ui = editor.ui;
    const bow = scene.children.find(o => o.material?.blending === THREE.CustomBlending && o.material.blendSrc === THREE.OneMinusDstColorFactor);
    const usual = { mist: uniforms.uMist.value.x, rain: 1, bow: true }, air = { ...usual };
    let at = null, speed = 0, rate = 24 / 2160, keepTime = false, keepAir = false, before; // at: previewed day of the sky, 0 to 12; speed: hours a second

    /* Time. */
    const real = { pass: heaven.pass, shine: heaven.shine };
    const now = () => at ?? heaven.today, hourOf = t => wrap(6 + t * 24, 24), dayOf = t => Math.floor(wrap(t - FIRST, 12)) + 1; // counted from sunset, as the island does
    function show() {
      const { days, turn, dusk, small } = heaven;
      heaven.days = Math.floor(at); heaven.set((at % 1) * FULL); real.shine(false);
      Object.assign(heaven, { days, turn, dusk, small });
    }
    heaven.shine = (hurry, broad) => { if (at === null) real.shine(hurry, broad); };
    heaven.pass = (dt, pull, standing) => { real.pass(dt, pull, standing); if (at !== null) { at = wrap(at + speed * dt / 24, 12); show(); } };
    function preview(t) { at = wrap(t, 12); show(); put(); draw(); }
    function back() { at = null; speed = 0; before = undefined; heaven.set(heaven.turn); real.shine(false); put(); draw(); }
    const setHour = h => preview(Math.floor(now()) + wrap(h - 6, 24) / 24);
    const setDay = d => preview(FIRST + d - 1 + wrap((now() % 1) - 0.5, 1));
    function freeze(want = !(at !== null && !speed)) { speed = want ? 0 : rate || 24 / 2160; preview(now()); }
    function work(want = before === undefined) {
      if (want === (before !== undefined)) return;
      if (want) { before = { at, speed }; speed = 0; preview(0.25); } // noon of a day with no eclipse
      else { const was = before; before = undefined; speed = was.speed; if (was.at === null) back(); else preview(was.at); }
      put();
    }

    /* Weather and air. */
    function weather(key, v) {
      air[key] = v;
      if (key === 'mist') uniforms.uMist.value.x = v;
      else if (key === 'rain') rain.setDrawRange(0, Math.round(DROPS * v) * 6);
      else if (bow) bow.visible = v;
      draw();
    }
    const calmAll = () => { for (const k in usual) weather(k, usual[k]); put(); };

    /* The panel. */
    let parts = null, timer = 0, frames = 0, since = 0;
    const clock = h => { const m = Math.floor(wrap(h, 24) * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
    function put() {
      if (!parts) return;
      const t = now(), set = (s, v) => { if (document.activeElement !== s.input) s.put(v); };
      set(parts.hour, hourOf(t)); set(parts.day, dayOf(t)); set(parts.speed, at === null ? rate : speed);
      parts.frozen.put(at !== null && !speed); parts.work.put(before !== undefined);
      set(parts.mist, air.mist); set(parts.rain, air.rain); parts.bow?.put(air.bow);
      parts.state.textContent = at === null ? 'The island’s own time.' : 'Preview, on this screen only.';
    }
    function meter() {
      const t = performance.now(), fps = since ? Math.round(frames * 1000 / (t - since)) : 0, r = renderer.info.render; frames = 0; since = t;
      parts.speedo.textContent = `${fps ? fps + ' fps' : 'Still'} · ${builds.stones.length} pieces · ${r.calls} draw calls · ${r.triangles.toLocaleString()} triangles`;
      put();
    }
    const presets = () => editor.kept('environment.presets', {});
    function listPresets(pick) {
      const names = Object.keys(presets()), s = parts.list.input;
      s.replaceChildren(...names.map(n => { const o = ui.el('option', '', n); o.value = n; return o; }));
      s.value = names.includes(pick) ? pick : names[0] ?? '';
    }
    function save() {
      const name = parts.name.input.value.trim(); if (!name) return hands.say('Give the preset a name first.');
      editor.keep('environment.presets', { ...presets(), [name]: { at, speed, ...air } }); listPresets(name);
    }
    function apply() {
      const p = presets()[parts.list.input.value]; if (!p) return;
      for (const k in usual) weather(k, p[k] ?? usual[k]);
      before = undefined; speed = p.speed ?? 0; if (Number.isFinite(p.at)) preview(p.at); else back();
      put();
    }
    function remove() { const all = presets(); delete all[parts.list.input.value]; editor.keep('environment.presets', all); listPresets(); }

    const panel = editor.panel({ id: 'environment', title: 'Environment', icon: '☀', side: 'right', order: 10,
      build(el) {
        const p = parts = {};
        const weatherLine = (key, label, o) => { p[key] = ui.slider(label, air[key], v => weather(key, v), o); return ui.row(p[key], ui.button('Reset', () => { weather(key, usual[key]); put(); })); };
        p.hour = ui.slider('Hour', hourOf(now()), setHour, { min: 0, max: 23.99, step: 0.01, show: clock });
        p.day = ui.slider('Day', dayOf(now()), setDay, { min: 1, max: 12, step: 1 });
        p.speed = ui.slider('Speed', rate, v => { rate = v; speed = v; preview(now()); }, { min: 0, max: 4, step: 0.01, show: v => (+v).toFixed(2) + ' h/s' });
        p.frozen = ui.toggle('Freeze time', false, v => freeze(v));
        p.work = ui.toggle('Work light', false, v => work(v));
        p.state = ui.note('');
        p.speedo = ui.note('');
        p.name = ui.text('Name', '', () => {});
        p.list = ui.select('Preset', '', [], () => {});
        if (bow) p.bow = ui.toggle('Rainbow', air.bow, v => weather('bow', v));
        el.append(
          ui.group('Time', p.hour, p.day, p.speed,
            ui.row(...[['Dawn', 6 + 0.0684 / FULL * 24], ['Noon', 12], ['Sunset', 18], ['Midnight', 0]].map(([n, h]) => ui.button(n, () => setHour(h)))),
            ui.row(p.frozen, ui.button('Back to island time', back)), ui.toggle('Keep this time', keepTime, v => { keepTime = v; }), p.state),
          ui.group('Weather and air', weatherLine('rain', 'Rain', { min: 0, max: 1, step: 0.01 }), weatherLine('mist', 'Mist', { min: 0, max: 0.06, step: 0.0005, show: v => (+v).toFixed(4) }),
            ...(p.bow ? [p.bow] : []), ui.toggle('Keep for this visit', keepAir, v => { keepAir = v; })),
          ui.group('Light for working', p.work),
          ui.group('Performance', p.speedo),
          ui.group('Presets', p.name, ui.button('Save', save), p.list, ui.row(ui.button('Apply', apply), ui.button('Delete', remove))));
        listPresets();
      },
      refresh: put,
      opened() { clearInterval(timer); frames = 0; since = 0; meter(); timer = setInterval(meter, 500); },
      closed() { clearInterval(timer); } });

    editor.on('frame', () => { frames++; });
    editor.on('shape', on => {
      if (on) return;
      clearInterval(timer);
      if (!keepTime) { work(false); if (at !== null) back(); }
      if (!keepAir) calmAll();
    });
    editor.on('shape', on => { if (on && panel.open) { clearInterval(timer); since = 0; timer = setInterval(meter, 500); } });

    editor.command({ id: 'environment.panel', title: 'Environment panel', group: 'Environment', keys: 'KeyT', enabled: () => editor.tool?.id !== 'place', run: () => panel.toggle() });
    editor.command({ id: 'environment.freeze', title: 'Freeze time', group: 'Environment', keys: 'Shift+KeyT', run: () => freeze() });
    editor.command({ id: 'environment.work', title: 'Work light', group: 'Environment', keys: 'KeyU', run: () => work() });
    return { panel, preview, back };
  })();
