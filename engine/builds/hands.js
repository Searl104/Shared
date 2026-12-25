  /* Hands: choose something that was placed, and move, turn, resize, raise or take it away. Click or tap it, or aim the laser and press A.
     Nothing here rewrites a recipe's plan. Each stone keeps its own `shift` from where the plan put it, so one of a ring can go its own way. */
  const hands = (() => {
    const NAMES = { plinth: 'Lectern', book: 'Lectern', shelter: 'Shelter', basket: 'Basket', seat: 'Sitting stone', column: 'Column', cap: 'Platform stone', stick: 'Measuring stick', boulder: 'Stone', menhir: 'Standing stone', slab: 'Slab', block: 'Block' };
    const RAD = Math.PI / 180, centre = new THREE.Vector3(), look = new THREE.Vector3(), still = () => ({ x: 0, y: 0, z: 0, fall: 0, turn: 0, size: 1 }), r = v => +v.toFixed(3);
    let on = false, chosen = null, change = null, pivot = null, base = null, carry = null, hold = null, seen = null, over = '', note = '', mouse = null, press = null, was = 0;
    // chosen: { mark: id } or { lead: { id, n }, refs: [{ id, n }], whole }.   carry: what the thing hangs from: { by: 'laser' | 'mouse' | a finger's id, x, y, from }

    /* A line drawn round a shape: the same shape a little larger, seen from inside. Its corners move out as one, so the line never splits. */
    const soft = new Map(), rims = [];
    const softened = g => {
      if (soft.has(g)) return soft.get(g);
      const p = g.attributes.position, n = g.attributes.normal, at = new Map(), out = new Float32Array(p.count * 3), key = k => [p.getX(k), p.getY(k), p.getZ(k)].map(v => Math.round(v * 2000)).join();
      for (let k = 0; k < p.count; k++) { const sum = at.get(key(k)) ?? at.set(key(k), [0, 0, 0]).get(key(k)); sum[0] += n.getX(k); sum[1] += n.getY(k); sum[2] += n.getZ(k); }
      for (let k = 0; k < p.count; k++) { const s = at.get(key(k)), long = Math.hypot(...s) || 1; for (let i = 0; i < 3; i++) out[k * 3 + i] = s[i] / long; }
      const made = new THREE.BufferGeometry(); made.setAttribute('position', p); if (g.index) made.setIndex(g.index); if (g.attributes.aColumn) made.setAttribute('aColumn', g.attributes.aColumn); made.setAttribute('aSoft', new THREE.BufferAttribute(out, 3));
      soft.set(g, made); return made;
    };
    const rimLook = tint => material(`attribute vec3 aSoft; uniform vec2 uSize; ${GROW}
      void main() {
        vec4 w = instanceMatrix * vec4(position.x, position.y + grow(instanceMatrix[3].xyz), position.z, 1.0), at = projectionMatrix * viewMatrix * w;
        mat3 M = mat3(instanceMatrix); vec3 n = M * (aSoft / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])));
        vec2 out_ = (projectionMatrix * viewMatrix * vec4(n, 0.0)).xy * uSize;
        at.xy += out_ / max(length(out_), 1e-5) * max(uSize.y / 260.0, 2.5) / uSize * 2.0 * at.w;
        vec4 deep = projectionMatrix * (viewMatrix * w - vec4(0.0, 0.0, 0.1, 0.0)); at.z = deep.z / deep.w * at.w; // a little behind, so it never shows through a thin wall
        gl_Position = at;
      }`, `precision highp float; void main() { gl_FragColor = vec4(${tint}, 1.0); }`, { side: THREE.BackSide });
    const GOLD = rimLook('1.0, 0.74, 0.22'), PALE = rimLook('0.86, 0.93, 1.0');
    function rim(stones, paint) {
      for (const mesh of rims.splice(0)) { scene.remove(mesh); mesh.dispose(); }
      const by = {}; for (const s of stones) (by[s.name] ??= []).push(s);
      for (const name in by) { const mesh = add(scene, new THREE.InstancedMesh(softened(by[name][0].geo), paint, by[name].length), 5); mesh.frustumCulled = false; mesh.of = by[name]; rims.push(mesh); }
    }
    const trim = () => { for (const mesh of rims) { mesh.of.forEach((s, k) => mesh.setMatrixAt(k, s.place)); mesh.instanceMatrix.needsUpdate = true; } };

    /* Choosing. */
    const stones = () => !chosen || chosen.mark ? [] : builds.stones.filter(s => chosen.refs.some(({ id, n }) => s.id === id && s.item === n));
    const partsOf = (lead, whole) => {
      const s = builds.stones.find(s => s.id === lead.id && s.item === lead.n); if (!s) return [];
      const list = whole ? builds.stones.filter(o => o.id === s.id) : [s]; // the book, its casing and the lectern go together
      if (list.some(s => s.shape === 'plinth' || s.shape === 'book')) for (const o of builds.stones) if (!list.includes(o) && (o.shape === 'plinth' || o.shape === 'book') && list.some(s => (s.shape === 'plinth' || s.shape === 'book') && Math.hypot(s.m.x - o.m.x, s.m.z - o.m.z) < 3)) list.push(o);
      return list.map(o => ({ id: o.id, n: o.item }));
    };
    const words = () => {
      if (!chosen) return null;
      if (chosen.mark) return `Mark “${chosen.mark}”`;
      const lead = builds.stones.find(s => s.id === chosen.lead.id && s.item === chosen.lead.n), name = NAMES[lead?.shape] ?? (lead ? lead.shape[0].toUpperCase() + lead.shape.slice(1) : 'Gone'), kin = builds.stones.filter(s => s.id === chosen.lead.id && s.shape === lead?.shape);
      return chosen.whole ? `Whole set “${chosen.lead.id}”, ${chosen.refs.length} pieces` : kin.length > 1 ? `${name} ${kin.indexOf(lead) + 1} of ${kin.length}` : name;
    };
    const hint = () => pad.id ? 'Aim the laser at something and press A.' : mouse ? 'Click something you have placed.' : 'Tap something you have placed.';
    const tellBar = text => { if (text) note = text; $('shapesays').textContent = note || (chosen ? words() + (carry ? '. ' + (carry.by === 'laser' ? 'It follows the laser.' : 'It follows the pointer.') : '') : hint()); };
    function bar() {
      const none = !chosen, set = chosen && !chosen.mark && builds.stones.filter(s => s.id === chosen.lead.id).length > 1;
      for (const b of $('shaper').querySelectorAll('[data-do]')) b.disabled = none;
      $('shapemove').disabled = none; $('shapemove').setAttribute('aria-pressed', String(Boolean(carry))); $('shapemove').lastElementChild.textContent = carry ? 'Drop' : 'Move';
      $('shapeset').disabled = !set; $('shapeset').setAttribute('aria-pressed', String(Boolean(chosen?.whole))); $('shapedelete').disabled = none; tellBar();
    }
    function choose(next) {
      if (next) note = '';
      if (change) settle();
      chosen = next; if (chosen && !chosen.mark) chosen.refs = partsOf(chosen.lead, chosen.whole);
      if (chosen && !chosen.mark && !chosen.refs.length) chosen = null;
      over = ''; rim(stones(), GOLD); trim(); bar(); draw();
    }
    const sight = at => { // what lies there: the middle of the view, or a point on the screen
      const met = at ? laser.cast({ view: at }) : headset.through(() => laser.cast({ view: [0, 0] }));
      if (at) { camera.updateMatrixWorld(); look.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position).normalize(); } else camera.getWorldDirection(look);
      return { ...met, mark: marks.under(met.away ?? Infinity, look) };
    };
    const view = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; };
    function take(met) { // choose what was met. False if it can't be
      note = '';
      if (met.mark) { choose({ mark: met.mark }); return true; }
      if (met.on !== 'build') { choose(null); if (met.on === 'basalt') tellBar('That stone grew here. For now only what you have placed can be moved.'); return false; }
      if (met.id === 'risers') { choose(null); tellBar('That column rises with the sky, so it stays where it is.'); return false; }
      choose({ lead: { id: met.id, n: met.item }, whole: false }); return true;
    }
    const isChosen = met => Boolean(chosen) && (chosen.mark ? met.mark === chosen.mark : !met.mark && chosen.refs.some(q => q.id === met.id && q.n === met.item));

    /* Changing. `change` is how far it has come since it was last put down: seen at once, saved when let go. */
    function begin() {
      if (change || !chosen) return;
      change = still(); base = chosen.mark ? null : new Map(stones().map(s => [s, { ...s.said }]));
      if (chosen.mark) {
        const recipe = JSON.parse(JSON.stringify(builds.recipes.get(chosen.mark))), at = recipe.points ? recipe.points.map(readPoint) : [[...readPoint(recipe.at ?? [0, 0])]], mean = k => at.reduce((sum, p) => sum + (p[k] ?? 0), 0) / at.length;
        base = recipe; pivot = { x: mean(0), z: mean(2), y: at.some(p => p[1] === null) ? Math.max(island.height(mean(0), mean(2)), 0) : mean(1) };
      } else { const list = [...base.values()], lead = !chosen.whole && list.length > 1 ? [...base].find(([s]) => s.shape === 'plinth')?.[1] : null, mean = k => list.reduce((sum, s) => sum + s[k], 0) / list.length; pivot = { x: lead?.x ?? mean('x'), z: lead?.z ?? mean('z'), y: Math.min(...list.map(s => s.y)) }; }
    }
    const turned = (x, z) => { const { turn, size } = change, c = Math.cos(turn), s = Math.sin(turn), dx = (x - pivot.x) * size, dz = (z - pivot.z) * size; return [pivot.x + dx * c + dz * s + change.x, pivot.z - dx * s + dz * c + change.z]; };
    function changed(s) { // where one stone now stands
      const [x, z] = turned(s.x, s.z), k = change.size, to = { ...s, x, z, y: pivot.y + (s.y - pivot.y) * k + change.y + change.fall, turn: s.turn + change.turn, size: s.size * k };
      for (const side of ['tall', 'deep', 'thick']) if (s[side]) to[side] = s[side] * k; return to;
    }
    function changedMark(recipe) {
      const to = { ...recipe }, k = change.size, up = change.y + change.fall, spot = ([x, y, z]) => { const [a, b] = turned(x, z); return [r(a), y === null ? null : r(y + up), r(b)]; };
      if (recipe.points) { const flat = recipe.points.map(readPoint); to.points = flat.map(p => pointText(spot(p))); if (change.y && flat.some(p => p[1] === null)) to.lift = r((recipe.lift ?? 0) + change.y); } else { const p = readPoint(recipe.at); to.at = spot(p).filter((v, i) => i !== 1); if (change.y) to.lift = r((recipe.lift ?? 0) + change.y); if (change.turn) to.face = r((+recipe.face || 0) - change.turn / RAD); }
      if (k !== 1) { if (recipe.mark === 'ring' || recipe.radius) to.radius = r((recipe.radius ?? 10) * k); if (recipe.mark === 'orb' || recipe.size) to.size = r((recipe.size ?? 3) * k); }
      return to;
    }
    function show() {
      if (chosen.mark) { builds.recipes.set(chosen.mark, changedMark(base)); marks.redraw(); }
      else { for (const [s, from] of base) builds.nudge(s, changed(from)); nearAt = ''; }
      draw();
    }
    const moved = () => change && (Math.abs(change.x) + Math.abs(change.y) + Math.abs(change.z) + Math.abs(change.fall) + Math.abs(change.turn) + Math.abs(change.size - 1) > 1e-4);
    const clean = recipe => JSON.parse(JSON.stringify(recipe)); // a database takes no undefined
    async function keep(entries) { const kept = await marks.change(entries); if (!kept) tellBar('It is only on this screen, not saved.'); }
    function settle() { // let go: save it where it is
      if (!change) return;
      if (!moved()) { change = null; if (carry) { carry = null; bar(); } return; }
      let entries;
      if (chosen.mark) { const to = clean(changedMark(base)); builds.recipes.set(chosen.mark, base); entries = [[chosen.mark, to]]; }
      else {
        const all = new Map();
        for (const [s, from] of base) {
          const to = changed(from), raw = s.raw, recipe = all.get(s.id) ?? all.set(s.id, clean(builds.recipes.get(s.id))).get(s.id);
          (recipe.shift ??= {})[s.item] = { x: r(to.x - raw.x), y: r(to.y - raw.y), z: r(to.z - raw.z), turn: r(-(to.turn - raw.turn) / RAD), size: r(to.size / raw.size) };
        }
        entries = [...all];
      }
      change = null; carry = null; keep(entries); renew();
    }
    function drop() { // put it back where it was
      if (!change) return; Object.assign(change, still()); show(); change = null; carry = null; if (chosen.mark) builds.recipes.set(chosen.mark, base); bar();
    }
    const renew = () => { seen = builds.stones; choose(chosen?.mark && !builds.recipes.has(chosen.mark) ? null : chosen); };

    /* Carrying. It keeps its distance from the point it was taken at, and its height above whatever lies beneath. */
    const past = act => laser.past(new Set(stones()), act);
    const landAt = (x, z, y) => past(() => { const met = laser.cast({ down: [x, Math.max(y, island.height(x, z)) + 1.2, z] }); return met.on === 'sea' || !met.point ? island.height(x, z) : met.point[1]; });
    const screen = (x, y, z) => { camera.updateMatrixWorld(); centre.set(x, y, z).project(camera); return [centre.x, centre.y]; };
    const pointAt = c => { const met = past(() => c.by === 'laser' ? headset.through(() => laser.cast({ view: [0, 0] })) : laser.cast({ view: [c.at[0] - c.off[0], c.at[1] - c.off[1]] })); return met.point && met.away < 320 ? met.point : null; };
    function grab(by, at, held) { // `held`: the very point taken hold of, which then stays under the pointer. Without one, the pointer takes the middle
      if (!chosen) return; begin();
      const c = { by, at, off: [0, 0] }; let p;
      if (by === 'laser') p = pointAt(c); else { const [x, y, z] = Array.isArray(held) ? held : [pivot.x, pivot.y, pivot.z]; p = [x, landAt(x, z, pivot.y), z]; if (held) { const foot = screen(...p); c.off = [at[0] - foot[0], at[1] - foot[1]]; } } if (!p) { change = null; tellBar('Aim at the ground first.'); return; }
      note = ''; carry = c; c.from = p; c.floor = landAt(pivot.x, pivot.z, pivot.y); c.last = c.by === 'laser' || held ? p.join() : ''; bar(); draw();
    }
    function follow() {
      const p = pointAt(carry); if (!p) return; const mark = p.join(); if (mark === carry.last) return; carry.last = mark;
      change.x = p[0] - carry.from[0]; change.z = p[2] - carry.from[2];
      change.fall = change.x || change.z ? landAt(pivot.x + change.x, pivot.z + change.z, p[1]) - carry.floor : 0; show();
    }
    const grip = () => { if (carry) settle(); else grab(mouse && !pad.id ? 'mouse' : 'laser', mouse); };

    /* The turning, sizing and raising keys: a tap is a small step, holding runs on. */
    function step(what, way, much) {
      if (!chosen) return; begin();
      if (what === 'turn') change.turn -= way * much * 5 * RAD; else if (what === 'lift') change.y += way * much * 0.25;
      else { const sizes = chosen.mark ? [base.size ?? base.radius ?? 3] : [...base.values()].map(s => s.size), to = change.size * Math.exp(way * much * 0.05); change.size = clamp(to, 0.3 / Math.min(...sizes), Math.max(60 / Math.max(...sizes), 1)); }
      show();
    }
    function held(what, way) { if (!chosen || hold) return; hold = { what, way, since: performance.now() }; step(what, way, 1); draw(); }
    function rest() { if (!hold) return; hold = null; if (!carry) settle(); }

    async function remove() {
      if (!chosen) return; if (change) drop(); let entries;
      if (chosen.mark) entries = [[chosen.mark, null]];
      else {
        const all = new Map(); for (const { id, n } of chosen.refs) (all.get(id) ?? all.set(id, new Set()).get(id)).add(n);
        entries = [...all].map(([id, gone]) => { const recipe = clean(builds.recipes.get(id)); return [id, builds.stones.some(s => s.id === id && !gone.has(s.item)) ? { ...recipe, without: [...new Set([...(recipe.without ?? []), ...gone])] } : { ...recipe, gone: true }]; });
      }
      const name = words(); choose(null); tellBar(`${name} removed. Undo brings it back.`); await keep(entries);
    }
    async function undo() {
      if (moved()) { drop(); return; }
      try { note = ''; await marks.back(); renew(); if (!chosen) tellBar('Undone.'); } catch (error) { tellBar(error.message); }
    }
    function open(want) {
      if (want === on) return; if (want && $('shape').hidden) return;
      if (!want) { hold = null; if (change) settle(); choose(null); rim([], GOLD); }
      on = want; note = ''; mouse = matchMedia('(pointer: fine)').matches ? mouse ?? [0, 0] : null; seen = builds.stones; over = '';
      if (want) { if ($('laser').getAttribute('aria-pressed') === 'false') $('laser').click(); markBar(false); }
      $('shaper').open = want; $('shape').setAttribute('aria-pressed', String(want)); if (want) bar(); else if ($('shaper').contains(document.activeElement)) document.activeElement.blur(); draw();
    }

    /* The mouse and the fingers. These come before the view's own, and keep from it any press that takes hold of something. */
    let busy = 0; // when the pointer last moved: until it does, the laser chooses
    canvas.addEventListener('pointerdown', e => {
      if (!on || e.button) return; const at = view(e), byMouse = e.pointerType === 'mouse'; if (byMouse) { mouse = at; busy = performance.now(); }
      if (carry) { if (carry.by === 'mouse') { e.stopImmediatePropagation(); settle(); } return; }
      const met = sight(at); press = { id: e.pointerId, x: e.clientX, y: e.clientY, met, at, holds: false };
      if (isChosen(met) || (byMouse && met.on === 'build' && !met.mark && met.id !== 'risers') || (byMouse && met.mark)) { press.holds = true; e.stopImmediatePropagation(); window.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } }
    }, true);
    canvas.addEventListener('pointermove', e => {
      if (!on) return; if (e.pointerType === 'mouse') { mouse = view(e); busy = performance.now(); if (carry?.by === 'mouse') carry.at = mouse; draw(); }
      if (press?.id !== e.pointerId || !press.holds) return; e.stopImmediatePropagation();
      if (carry?.by === press.id) { carry.at = view(e); draw(); return; }
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6) return;
      if (!isChosen(press.met) && !take(press.met)) return;
      grab(press.id, press.at, press.met.mark ? 'middle' : press.met.point); if (carry) carry.at = view(e);
    }, true);
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => {
      if (!on || press?.id !== e.pointerId) return; const p = press; press = null;
      if (carry?.by === p.id) { e.stopImmediatePropagation(); if (type === 'pointerup') settle(); else drop(); bar(); return; }
      if (type === 'pointerup' && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8 && !isChosen(p.met)) take(p.met);
    }, true);

    /* The toolbar and the keys. */
    for (const b of document.querySelectorAll('#shaper [data-do]')) {
      const [what, way] = b.dataset.do.split(' ');
      b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } held(what, +way); });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, rest);
      b.addEventListener('click', e => { if (!e.detail) { step(what, +way, 1); settle(); } }); // from the keyboard
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
    $('shape').onclick = () => open(!on); $('shapeshut').onclick = () => open(false); $('shapemove').onclick = grip; $('shapedelete').onclick = remove; $('shapeundo').onclick = undo;
    $('shapeset').onclick = () => { if (chosen?.lead) choose({ ...chosen, whole: !chosen.whole }); };
    $('shaper').addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }); // so the keys go on steering
    const KEYS = { KeyQ: ['turn', -1], KeyE: ['turn', 1], Minus: ['size', -1], Equal: ['size', 1], NumpadSubtract: ['size', -1], NumpadAdd: ['size', 1], PageDown: ['lift', -1], PageUp: ['lift', 1] };
    addEventListener('keydown', e => {
      if (e.target.matches?.('input') || elsewhere()) return;
      if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) return open(!on);
      if (!on) return;
      if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) held(...KEYS[e.code]); }
      else if (e.code === 'KeyM' && !e.repeat) grip();
      else if (e.code === 'Delete' || e.code === 'Backspace') { e.preventDefault(); if (!e.repeat) remove(); }
      else if (e.code === 'Escape' && !e.target.closest?.('#controls')) back();
    });
    addEventListener('keyup', e => { if (KEYS[e.code]) rest(); });
    addEventListener('blur', () => { rest(); if (carry && carry.by !== 'laser') settle(); });
    const back = () => { if (carry) drop(); else if (chosen) choose(null); else open(false); };
    return {
      get on() { return on; }, toggle() { open(!on); }, close() { open(false); }, back, held, rest,
      press() { if (carry) return settle(); const met = sight(null); if (isChosen(met)) grab('laser'); else take(met); },
      frame() { // before each drawing
        if (!on) return; const now = performance.now(), dt = Math.min(now - was, 100) / 1000; was = now;
        if (builds.stones !== seen) { if (change) { change = null; carry = null; hold = null; } renew(); } // someone else has changed the island meanwhile
        if (hold && now - hold.since > 350) step(hold.what, hold.way, dt * 10);
        if (carry) follow();
        if (!chosen) { // what a click would choose
          const met = sight(mouse && now - busy < 4000 && !pad.id ? mouse : null), name = met.on === 'build' && !met.mark && met.id !== 'risers' ? met.id + '/' + met.item : '';
          if (name !== over) { over = name; const refs = name ? partsOf({ id: met.id, n: met.item }, false) : []; rim(builds.stones.filter(s => refs.some(q => q.id === s.id && q.n === s.item)), PALE); }
        }
        trim(); if (hold || carry) draw();
      } };
  })();

