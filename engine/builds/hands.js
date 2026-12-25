  /* Hands: choose something that was placed, and move, turn, resize, raise or take it away. Click or tap it, or aim the laser and press A. Shift, or Add in the toolbar, chooses several.
     Nothing here rewrites a recipe's plan. Each stone keeps its own `shift` from where the plan put it, so one of a ring can go its own way. */
  const hands = (() => {
    const NAMES = { plinth: 'Lectern', book: 'Lectern', shelter: 'Shelter', basket: 'Basket', seat: 'Sitting stone', column: 'Column', cap: 'Platform stone', stick: 'Measuring stick', boulder: 'Stone', menhir: 'Standing stone', slab: 'Slab', block: 'Block' };
    const RAD = Math.PI / 180, centre = new THREE.Vector3(), look = new THREE.Vector3(), still = () => ({ x: 0, y: 0, z: 0, fall: 0, turn: 0, size: 1 }), r = v => +v.toFixed(3);
    let on = false, chosen = null, change = null, pivot = null, base = null, carry = null, hold = null, seen = null, over = '', note = '', mouse = null, press = null, was = 0, adding = false, pull = null, hot = 0;
    // chosen: { mark: id } or { leads: [{ id, n }], refs: [{ id, n }], whole }: what was clicked, and all that goes with it.   carry: what the thing hangs from: { by: 'laser' | 'mouse' | a finger's id, x, y, from }

    const { GOLD, PALE, rim, trim, ghost } = outline; // hands/outline.js
    const heeds = [], heed = () => { for (const f of heeds) f(); }; // the inspector listens here

    /* Choosing. */
    const stones = () => !chosen || chosen.mark ? [] : builds.stones.filter(s => chosen.keys.has(s.id + '/' + s.item));
    const partsOf = (lead, whole) => {
      const s = builds.stones.find(s => s.id === lead.id && s.item === lead.n); if (!s) return [];
      const list = whole ? builds.stones.filter(o => o.id === s.id) : [s]; // the book, its casing and the lectern go together
      if (list.some(s => s.shape === 'plinth' || s.shape === 'book')) for (const o of builds.stones) if (!list.includes(o) && (o.shape === 'plinth' || o.shape === 'book') && list.some(s => (s.shape === 'plinth' || s.shape === 'book') && Math.hypot(s.m.x - o.m.x, s.m.z - o.m.z) < 3)) list.push(o);
      return list.map(o => ({ id: o.id, n: o.item }));
    };
    const titled = id => builds.recipes.get(id)?.name || id;
    const words = () => {
      if (!chosen) return null;
      if (chosen.mark) return `Mark “${chosen.mark}”`;
      const [first] = chosen.leads, sets = [...new Set(chosen.leads.map(q => q.id))]; if (chosen.leads.length > 1) return chosen.whole ? `${sets.length > 1 ? sets.length + ' whole sets' : `Whole set “${titled(first.id)}”`}, ${chosen.refs.length} pieces` : `${chosen.leads.length} chosen`;
      const lead = builds.stones.find(s => s.id === first.id && s.item === first.n), name = NAMES[lead?.shape] ?? (lead ? lead.shape[0].toUpperCase() + lead.shape.slice(1) : 'Gone'), kin = builds.stones.filter(s => s.id === first.id && s.shape === lead?.shape), own = !chosen.whole && builds.recipes.get(first.id)?.names?.[first.n]; if (own) return own;
      return chosen.whole ? `Whole set “${titled(first.id)}”, ${chosen.refs.length} pieces` : kin.length > 1 ? `${name} ${kin.indexOf(lead) + 1} of ${kin.length}` : name;
    };
    const hint = () => pad.id ? 'Aim the laser at something and press A.' : mouse ? gaze ? 'Look at something and click it. Tab frees the pointer.' : 'Click the view to look around with the mouse.' : 'Tap something you have placed.';
    const tellBar = text => { if (typeof text === 'string') note = text; $('shapesays').textContent = note || (chosen ? words() + (carry ? '. ' + (carry.by === 'laser' ? 'It follows the laser.' : gaze ? 'It follows your view.' : 'It follows the pointer.') : gaze ? ' · Tab for the buttons' : '') : hint()); };
    function bar() {
      const none = !chosen, set = chosen && !chosen.mark && builds.stones.filter(s => s.id === chosen.leads[0].id).length > 1;
      for (const b of $('shaper').querySelectorAll('[data-do]')) b.disabled = none;
      $('shapemove').disabled = none; $('shapemove').setAttribute('aria-pressed', String(Boolean(carry))); $('shapemove').lastElementChild.textContent = carry ? 'Drop' : 'Move';
      $('shapeset').disabled = !set; $('shapecopy').disabled = none; $('shapeset').setAttribute('aria-pressed', String(Boolean(chosen?.whole))); $('shapedelete').disabled = none; $('shapeadd').setAttribute('aria-pressed', String(adding)); tellBar();
    }
    function choose(next) {
      if (next) note = '';
      if (change) settle();
      chosen = next; if (chosen && !chosen.mark) {
        const all = new Map(); chosen.leads = chosen.leads.filter(({ id, n }) => builds.stones.some(s => s.id === id && s.item === n));
        for (const lead of chosen.leads) if (!chosen.whole || !all.has(lead.id + '/' + lead.n)) for (const q of partsOf(lead, chosen.whole)) all.set(q.id + '/' + q.n, q);
        chosen.refs = [...all.values()]; chosen.keys = new Set(all.keys());
      }
      if (chosen && !chosen.mark && !chosen.refs.length) chosen = null;
      over = ''; rim(stones(), GOLD); trim(); bar(); api.told?.(); heed(); draw();
    }
    const sight = at => { // what lies there: the middle of the view, or a point on the screen
      const met = at ? laser.cast({ view: at }) : headset.through(() => laser.cast({ view: [0, 0] }));
      if (at) { camera.updateMatrixWorld(); look.set(at[0], at[1], 0.5).unproject(camera).sub(camera.position).normalize(); } else camera.getWorldDirection(look);
      return { ...met, mark: marks.under(met.away ?? Infinity, look) };
    };
    /* Mouse look: with Shape open the mouse turns the view and what lies in the middle, under the laser, is what a click takes. The pointer is caught if the browser allows it;
       if not, it turns the view as it crosses it, and runs on at the edges. Tab lets the pointer go to the buttons, and a click on the view takes it back. Holding a handle holds the view still. */
    let gaze = null, refused = 0, edge = null, roam = [0, 0], went = 0; // gaze: null, 'lock' or 'free'
    const fine = () => matchMedia('(pointer: fine)').matches && !headset.on;
    function look_(on_) {
      if (on_ && !fine()) return; const had = gaze; gaze = on_ ? 'free' : null; shown.looking = Boolean(gaze); ui.toggle('looking', shown.looking); edge = null; hot = 0; canvas.style.cursor = ''; mouse = on_ ? [0, 0] : mouse;
      if (on_ && refused < 2) { try { Promise.resolve(canvas.requestPointerLock?.()).catch(() => { refused++; }); } catch { refused++; } } else if (had === 'lock') document.exitPointerLock?.();
      if (on) tellBar();
    }
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { if (!on || !gaze) document.exitPointerLock(); else { gaze = 'lock'; edge = null; refused = 0; } } else if (gaze === 'lock') look_(false); if (on) tellBar(); });
    function turnBy(x, y) { // in pixels
      if (orbit || !(x || y)) return; const k = camera.fov * RAD / camera.zoom / canvas.clientHeight; facing.y -= x * k;
      gimbal.spin = 0; gimbal.toPitch = gimbal.pitch = clamp(gimbal.pitch - y * k, DOWN, UP); gimbal.busy = true; draw();
    }
    const view = e => { if (gaze && e.pointerType === 'mouse') return [0, 0]; const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; };
    function take(met, more = adding) { // choose what was met, alone or with the rest. False if it can't be
      note = ''; more &&= Boolean(chosen?.leads);
      if (more && (met.mark || met.on !== 'build' || met.id === 'risers')) return false; // a stray click loses nothing
      if (met.mark) { choose({ mark: met.mark }); return true; }
      if (met.on !== 'build') { choose(null); if (met.on === 'basalt') tellBar('That stone grew here. For now only what you have placed can be moved.'); return false; }
      if (met.id === 'risers') { choose(null); tellBar('That column rises with the sky, so it stays where it is.'); return false; }
      const it = { id: met.id, n: met.item }; choose(more ? { leads: [...chosen.leads, it], whole: chosen.whole } : { leads: [it], whole: false }); return true;
    }
    function leave(met) { // one of several, let go
      const gone = new Set(chosen.whole ? builds.stones.filter(s => s.id === met.id).map(s => s.id + '/' + s.item) : partsOf({ id: met.id, n: met.item }, false).map(q => q.id + '/' + q.n)), leads = chosen.leads.filter(q => !gone.has(q.id + '/' + q.n));
      choose(leads.length ? { leads, whole: chosen.whole } : null);
    }
    const isChosen = met => Boolean(chosen) && (chosen.mark ? met.mark === chosen.mark : !met.mark && chosen.keys.has(met.id + '/' + met.item));

    /* Changing. `change` is how far it has come since it was last put down: seen at once, saved when let go. */
    const isLocked = (id, n) => { const lock = builds.recipes.get(id)?.lock; return lock === true || Boolean(lock?.includes?.(n)); }, fixed = () => Boolean(chosen) && (chosen.mark ? isLocked(chosen.mark) : chosen.refs.some(q => isLocked(q.id, q.n)));
    const free = () => { if (!fixed()) return true; tellBar('That is locked. Unlock it in the tree or the details.'); return false; };
    function begin() {
      if (change || !chosen) return;
      change = still(); base = chosen.mark ? null : new Map(stones().map(s => [s, { ...s.said }]));
      if (chosen.mark) {
        const recipe = JSON.parse(JSON.stringify(builds.recipes.get(chosen.mark))), at = recipe.points ? recipe.points.map(readPoint) : [[...readPoint(recipe.at ?? [0, 0])]], mean = k => at.reduce((sum, p) => sum + (p[k] ?? 0), 0) / at.length;
        base = recipe; pivot = { x: mean(0), z: mean(2), y: at.some(p => p[1] === null) ? Math.max(island.height(mean(0), mean(2)), 0) : mean(1) };
      } else { const list = [...base.values()], lead = !chosen.whole && chosen.leads.length === 1 && list.length > 1 ? [...base].find(([s]) => s.shape === 'plinth')?.[1] : null, mean = k => list.reduce((sum, s) => sum + s[k], 0) / list.length; pivot = { x: lead?.x ?? mean('x'), z: lead?.z ?? mean('z'), y: Math.min(...list.map(s => s.y)) }; }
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
      heed(); draw();
    }
    const moved = () => change && (Math.abs(change.x) + Math.abs(change.y) + Math.abs(change.z) + Math.abs(change.fall) + Math.abs(change.turn) + Math.abs(change.size - 1) > 1e-4);
    const clean = recipe => JSON.parse(JSON.stringify(recipe)); // a database takes no undefined
    async function keep(entries, title = 'Change') { const kept = await marks.change(entries, title); if (!kept) tellBar('It is only on this screen, not saved.'); }
    function settle() { // let go: save it where it is
      if (!change) return;
      if (!moved()) { change = null; if (carry) { carry = null; bar(); } return; }
      let entries;
      if (chosen.mark) { const to = clean(changedMark(base)); builds.recipes.set(chosen.mark, base); entries = [[chosen.mark, to]]; }
      else {
        const all = new Map();
        for (const [s, from] of base) {
          const to = changed(from), raw = s.raw, recipe = all.get(s.id) ?? all.set(s.id, clean(builds.recipes.get(s.id))).get(s.id);
          (recipe.shift ??= {})[s.item] = { x: r(to.x - raw.x), y: r(to.y - raw.y), z: r(to.z - raw.z), turn: r(-(to.turn - raw.turn) / RAD), size: +(to.size / raw.size).toFixed(6) };
        }
        entries = [...all];
      }
      const title = 'Move ' + words(); change = null; carry = null; keep(entries, title); renew();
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
      if (!chosen || !free()) return; begin();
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

    /* The gizmo stands on what is chosen (hands/gizmo.js). */
    const { PARTS, ARROWS, heart, along, level, mesh: handles } = gizmo, handleAt = (at, reach) => { if (!handles.visible) return 0; seat(); return gizmo.handleAt(at, reach); };
    function seat() { // stand the handles on what is chosen
      handles.visible = Boolean(chosen) && !carry && !hold && !fixed(); if (!handles.visible) return;
      if (chosen.mark) { const recipe = builds.recipes.get(chosen.mark), at = recipe?.points ? recipe.points.map(readPoint) : [readPoint(recipe?.at ?? [0, 0])], mean = k => at.reduce((sum, p) => sum + (p[k] ?? Math.max(island.height(p[0], p[2]), 0)), 0) / at.length; heart.set(mean(0), mean(1) + (recipe?.lift ?? 0) + (recipe?.mark === 'orb' ? (recipe.size ?? 3) / 2 : 0.5), mean(2)); }
      else { const list = stones(); heart.set(0, -Infinity, 0); for (const s of list) { heart.x += s.m.x / list.length; heart.z += s.m.z / list.length; heart.y = Math.max(heart.y, s.box.max.y); } }
      const lead = gizmo.space === 'own' && !chosen.mark && chosen.leads.length === 1 && !chosen.whole ? builds.stones.find(s => s.id === chosen.leads[0].id && s.item === chosen.leads[0].n) : null; // turned with the piece
      gizmo.stand(lead?.said.turn ?? 0, pull ? PARTS.indexOf(pull.what) : hot);
    }
    function pullOn(part, id, at) {
      begin(); const what = PARTS[part], from = heart.clone(); pull = { what, id, at, from, turned: 0, yaw: handles.rotation.y };
      if (ARROWS[what]) { pull.axis = ARROWS[what].clone().applyAxisAngle(ARROWS.y, pull.yaw); pull.start = along(pull.axis, at, from); } else if (what === 'flat' || what === 'turn') { pull.start = level(at, from.y); if (pull.start && what === 'turn') pull.last = Math.atan2(from.z - pull.start[1], pull.start[0] - from.x); }
      draw();
    }
    function pulled(at, neat) { // `neat`, with Shift: whole steps
      const { what, from } = pull, even = (v, by) => neat !== snap.on && by > 0 ? Math.round(v / by) * by : v;
      if (ARROWS[what]) { const t = along(pull.axis, at, from); if (t === null) return; pull.start ??= t; const far = even(clamp(t - pull.start, -400, 400), snap.move); if (what === 'y') change.y = far; else { change.x = far * pull.axis.x; change.z = far * pull.axis.z; } }
      else if (what === 'size') { const far = (at[0] - pull.at[0]) * canvas.clientWidth / 2 + (at[1] - pull.at[1]) * canvas.clientHeight / 2; change.size = 1; sizeBy(far * 0.005); if (neat !== snap.on) { const size = even(change.size, snap.size); if (size > 0) change.size = size; } }
      else {
        const p = level(at, from.y); if (!p) return;
        if (what === 'flat') { pull.start ??= p; const c = Math.cos(pull.yaw), s = Math.sin(pull.yaw), dx = clamp(p[0] - pull.start[0], -400, 400), dz = clamp(p[1] - pull.start[1], -400, 400), u = even(dx * c - dz * s, snap.move), v = even(dx * s + dz * c, snap.move); change.x = u * c + v * s; change.z = v * c - u * s; }
        else { const a = Math.atan2(from.z - p[1], p[0] - from.x); pull.last ??= a; pull.turned += Math.atan2(Math.sin(a - pull.last), Math.cos(a - pull.last)); pull.last = a; change.turn = even(pull.turned, snap.turn * RAD); }
      }
      show(); $('shapesays').textContent = readout(what);
    }
    const metres = v => (v / METER).toFixed(2) + ' m';
    function readout(what) { // what the drag has done so far
      if (what === 'turn') return `Turned ${+(-change.turn / RAD).toFixed(1)}°`;
      if (what === 'size') { const one = !chosen.mark && chosen.leads.length === 1 && !chosen.whole ? [...base.values()][0] : null; return `${one ? 'Size ' + metres(one.size * change.size) + ', ' : 'Size '}×${change.size.toFixed(2)}`; }
      if (what === 'y') return `${change.y < 0 ? 'Lowered' : 'Raised'} ${metres(Math.abs(change.y))}`;
      return `Moved ${metres(Math.hypot(change.x, change.z))} (x ${metres(change.x)}, z ${metres(change.z)})`;
    }
    const sizeBy = power => { const sizes = chosen.mark ? [base.size ?? base.radius ?? 3] : [...base.values()].map(s => s.size); change.size = clamp(change.size * Math.exp(power), 0.3 / Math.min(...sizes), Math.max(60 / Math.max(...sizes), 1)); };

    /* The turning, sizing and raising keys: a tap is a small step, holding runs on. */
    function step(what, way, much) {
      if (!chosen || fixed()) return; begin();
      if (what === 'turn') change.turn -= way * much * 5 * RAD; else if (what === 'lift') change.y += way * much * 0.25;
      else sizeBy(way * much * 0.05);
      show();
    }
    function held(what, way) { if (!chosen || hold || pull || !free()) return; hold = { what, way, since: performance.now() }; step(what, way, 1); draw(); }
    function rest() { if (!hold) return; hold = null; if (!carry) settle(); }

    async function remove() {
      if (!chosen || !free()) return; if (change) drop(); let entries;
      if (chosen.mark) entries = [[chosen.mark, null]];
      else {
        const all = new Map(); for (const { id, n } of chosen.refs) (all.get(id) ?? all.set(id, new Set()).get(id)).add(n);
        entries = [...all].map(([id, gone]) => { const recipe = clean(builds.recipes.get(id)); return [id, [...builds.stones, ...builds.hidden].some(s => s.id === id && !gone.has(s.item)) ? { ...recipe, without: [...new Set([...(recipe.without ?? []), ...gone])] } : { ...recipe, gone: true }]; });
      }
      const name = words(); choose(null); tellBar(`${name} removed. Undo brings it back.`); await keep(entries, 'Delete ' + name);
    }
    async function undo() {
      if (moved()) { drop(); return; }
      try { note = ''; await marks.back(); renew(); if (!chosen) tellBar('Undone.'); } catch (error) { tellBar(error.message); }
    }
    async function redo() { if (change) return; try { note = ''; await marks.again(); renew(); if (!chosen) tellBar('Done again.'); } catch (error) { tellBar(error.message); } }

    /* What the tree and the inspector work with. */
    const snap = { on: false, move: 1, turn: 15, size: 0.1 }, single = () => chosen.leads?.length === 1 && !chosen.whole, leadOf = () => single() ? builds.stones.find(s => s.id === chosen.leads[0].id && s.item === chosen.leads[0].n) : null;
    const around = v => ((v % 360) + 360) % 360;
    function values() {
      if (!chosen) return null; const mid = change, held_ = [change, pivot, base]; if (!change) { begin(); } const c = change, p = pivot, lead = leadOf()?.said; if (!mid) { [change, pivot, base] = held_; }
      const x = p.x + c.x, z = p.z + c.z, y = p.y + c.y + c.fall;
      return { name: words(), kind: chosen.mark ? 'Mark' : lead ? NAMES[lead.shape] ?? lead.shape : 'Several', count: chosen.refs?.length ?? 1, x: r(x), y: r(y), z: r(z), turn: r(around(-((lead?.turn ?? 0) + c.turn) / RAD)), size: r((lead?.size ?? 1) * c.size), locked: fixed(), hidden: false, ground: r(y - Math.max(island.height(x, z), 0)) };
    }
    function set(to) { // exact values, as one step
      if (!chosen || !free()) return; if (carry || hold || pull) return; begin(); const lead = leadOf()?.said, ok = Number.isFinite;
      for (const k of ['x', 'y', 'z']) if (ok(to[k])) change[k] = clamp(to[k], -900, 900) - pivot[k];
      if (ok(to.turn)) change.turn = -to.turn * RAD - (lead?.turn ?? 0); if (ok(to.size) && to.size > 0) { change.size = 1; sizeBy(Math.log(to.size / (lead?.size ?? 1))); }
      show(); settle();
    }
    function dropDown() { if (!chosen || !free() || carry) return; begin(); change.y = landAt(pivot.x, pivot.z, pivot.y) - pivot.y; show(); settle(); }
    const target = () => !chosen ? null : chosen.mark ? { mark: chosen.mark } : chosen.whole ? { id: chosen.leads[0].id } : single() ? { ...chosen.leads[0] } : null;
    /* For the tools in engine/builds/editor. */
    const pieceOf = s => ({ id: s.id, n: s.item, shape: s.shape, x: s.said.x, y: s.said.y, z: s.said.z, turn: around(-s.said.turn / RAD), size: s.said.size, box: s.box, locked: isLocked(s.id, s.item) });
    const aim = () => sight(gaze || pad.id || !mouse ? null : mouse); let using = null; // the pointer an editor's tool has hold of

    function focus() { if (!chosen) return; seat(); let wide = 5; const list = stones(); if (list.length) { const box = list[0].box.clone(); for (const s of list) box.union(s.box); wide = box.getSize(new THREE.Vector3()).length() / 2; } tree.goTo({ x: heart.x, y: heart.y, z: heart.z, wide: Math.max(wide, 3) }); }

    function open(want) {
      if (want === on) return; if (want && $('shape').hidden) return;
      if (!want) { editor.use(null); ghost(null); using = null; hold = pull = null; adding = false; if (change) settle(); choose(null); rim([], GOLD); }
      look_(false); hot = 0; on = want; note = ''; mouse = matchMedia('(pointer: fine)').matches ? mouse ?? [0, 0] : null; seen = builds.stones; over = '';
      if (want) { if ($('laser').getAttribute('aria-pressed') === 'false') $('laser').click(); markBar(false); }
      $('shaper').open = want; $('shape').setAttribute('aria-pressed', String(want)); if (want) look_(true); api.opened?.(want); heed(); if (want) bar(); else if ($('shaper').contains(document.activeElement)) document.activeElement.blur(); draw();
    }

    /* The mouse and the fingers. These come before the view's own, and keep from it any press that takes hold of something. */
    let busy = 0; // when the pointer last moved: until it does, the laser chooses
    canvas.addEventListener('pointerdown', e => {
      if (!on || e.button) return; const byMouse = e.pointerType === 'mouse'; if (byMouse && !gaze && fine()) { e.stopImmediatePropagation(); window.focus(); look_(true); return; }
      const at = view(e); if (gaze && byMouse) { e.stopImmediatePropagation(); if (gaze === 'free' && refused < 2) look_(true); } went = 0; roam = [0, 0]; if (byMouse) { mouse = at; busy = performance.now(); }
      if (carry) { if (carry.by === 'mouse') { e.stopImmediatePropagation(); settle(); } return; }
      if (editor.tool) { if (editor.tool.down?.(sight(at), e) !== false) { using = e.pointerId; e.stopImmediatePropagation(); window.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } return; } if (!editor.tool) return; }
      const part = pull || press ? 0 : handleAt(at, byMouse ? 14 : 24);
      if (part) { e.stopImmediatePropagation(); window.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } const tap = sight(at); pullOn(part, e.pointerId, at); Object.assign(pull, { tap, x: e.clientX, y: e.clientY, more: e.shiftKey || adding }); return; }
      const met = sight(at); press = { id: e.pointerId, x: e.clientX, y: e.clientY, met, at, holds: false, more: e.shiftKey || adding };
      if (isChosen(met) || (byMouse && met.on === 'build' && !met.mark && met.id !== 'risers') || (byMouse && met.mark)) { press.holds = true; e.stopImmediatePropagation(); window.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* it may already be gone */ } }
    }, true);
    canvas.addEventListener('pointermove', e => {
      if (!on) return; const turning = gaze && e.pointerType === 'mouse';
      if (turning) {
        e.stopImmediatePropagation(); const x = e.movementX || 0, y = e.movementY || 0; went += Math.hypot(x, y);
        if (pull) { roam = [roam[0] + x * 2 / canvas.clientWidth, roam[1] - y * 2 / canvas.clientHeight]; pulled(roam, e.shiftKey); return; }
        turnBy(x, y); if (gaze === 'free') { const u = e.clientX / innerWidth * 2 - 1, v = e.clientY / innerHeight * 2 - 1, over_ = q => Math.sign(q) * Math.max(Math.abs(q) - 0.86, 0) / 0.14; edge = over_(u) || over_(v) ? [over_(u), over_(v)] : null; }
      }
      if (e.pointerType === 'mouse') { mouse = view(e); busy = performance.now(); if (carry?.by === 'mouse') carry.at = mouse; draw(); }
      if (using === e.pointerId) { e.stopImmediatePropagation(); editor.tool?.drag?.(sight(view(e)), e); draw(); return; }
      if (pull?.id === e.pointerId) { e.stopImmediatePropagation(); pulled(view(e), e.shiftKey); return; }
      if (!turning && e.pointerType === 'mouse' && !e.buttons) { hot = handleAt(mouse, 11); canvas.style.cursor = hot ? 'grab' : ''; }
      if (press?.id !== e.pointerId || !press.holds) return; e.stopImmediatePropagation();
      if (carry?.by === press.id) { carry.at = view(e); draw(); return; }
      if ((turning ? went : Math.hypot(e.clientX - press.x, e.clientY - press.y)) < 6) return;
      if (!isChosen(press.met) && !take(press.met, press.more)) return;
      grab(press.id, press.at, press.met.mark ? 'middle' : press.met.point); if (carry) carry.at = view(e);
    }, true);
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => {
      if (using === e.pointerId) { using = null; e.stopImmediatePropagation(); editor.tool?.up?.(sight(view(e)), e); draw(); return; }
      if (pull?.id === e.pointerId) { // a tap that only brushed a handle still chooses what lies under it
        e.stopImmediatePropagation(); const q = pull, t = q.tap; pull = null;
        if (type === 'pointerup' && t && (t.mark || t.on === 'build' && t.id !== 'risers') && !isChosen(t) && (gaze && e.pointerType === 'mouse' ? went : Math.hypot(e.clientX - q.x, e.clientY - q.y)) < 6) { drop(); take(t, q.more); }
        else if (type === 'pointerup') settle(); else drop(); tellBar(); draw(); return; }
      if (!on || press?.id !== e.pointerId) return; const p = press; press = null;
      if (carry?.by === p.id) { e.stopImmediatePropagation(); if (type === 'pointerup') settle(); else drop(); bar(); return; }
      if (type === 'pointerup' && (gaze && e.pointerType === 'mouse' ? went : Math.hypot(e.clientX - p.x, e.clientY - p.y)) < 8) { if (!isChosen(p.met)) take(p.met, p.more); else if (p.more && chosen.leads) leave(p.met); else if (chosen.leads?.length > 1 && !chosen.whole) take(p.met, false); }
    }, true);

    canvas.addEventListener('pointerleave', () => { edge = null; });

    addEventListener('blur', () => { rest(); if (pull || carry && carry.by !== 'laser') { pull = null; settle(); } });
    const back = () => { if (editor.tool) editor.use(null); else if (pull) { pull = null; drop(); } else if (carry) drop(); else if (chosen) choose(null); else open(false); };
    const api = {
      names: NAMES, told: null, opened: null, get chosen() { return chosen; }, // for the tree
      get mode() { return gizmo.mode; }, set mode(v) { gizmo.mode = v; hot = 0; heed(); draw(); },
      get space() { return gizmo.space; }, set space(v) { gizmo.space = v; heed(); draw(); },
      snap, values, set, isLocked, target, remove, focus, drop: dropDown, ghost, aim, ray: sight, undo, redo, choose, titled, grip, told_: heed, // hands/changes.js adds the rest
      tap(what, way) { step(what, way, 1); settle(); }, get adding() { return adding; }, set adding(v) { adding = Boolean(v); bar(); },
      inner: { finish() { if (carry || change) { pull = null; settle(); } }, keep, clean, renew, stones, titled, pieceOf, say: tellBar, choose(next) { seen = builds.stones; choose(next); } }, // for hands/changes.js and hands/export.js
      pieces: () => stones().map(pieceOf), all: () => builds.stones.map(pieceOf),
      say: tellBar, look: look_, get looking() { return gaze; }, landAt, handles, watch(f) { heeds.push(f); },
      pick(next, more) { if (carry) settle(); note = ''; choose(more && next.leads && chosen?.leads && !chosen.whole ? { leads: next.leads.every(q => chosen.keys.has(q.id + '/' + q.n)) ? chosen.leads.filter(q => !next.leads.some(o => o.id === q.id && o.n === q.n)) : [...chosen.leads, ...next.leads], whole: false } : next); },
      get on() { return on; }, toggle() { open(!on); }, close() { open(false); }, back, held, rest,
      press() { if (carry) return settle(); const met = sight(null); if (!isChosen(met)) take(met); else if (adding && chosen.leads) leave(met); else grab('laser'); },
      frame() { // before each drawing
        if (!on) { handles.visible = false; return; } const now = performance.now(), dt = Math.min(now - was, 100) / 1000; was = now;
        if (builds.stones !== seen) { if (change) { change = null; carry = null; hold = null; pull = null; } renew(); } // someone else has changed the island meanwhile
        if (gaze && edge && !pull) turnBy(edge[0] * 900 * dt, edge[1] * 600 * dt); if (gaze && !pull && !press) hot = handleAt([0, 0], 14);
        if (hold && now - hold.since > 350) step(hold.what, hold.way, dt * 10);
        if (carry) follow(); editor.frame(now, dt);
        if (!chosen && !editor.tool) { // what a click would choose
          const met = sight(mouse && now - busy < 4000 && !pad.id ? mouse : null), name = met.on === 'build' && !met.mark && met.id !== 'risers' ? met.id + '/' + met.item : '';
          if (name !== over) { over = name; const refs = name ? partsOf({ id: met.id, n: met.item }, false) : []; rim(builds.stones.filter(s => refs.some(q => q.id === s.id && q.n === s.item)), PALE); }
        }
        trim(); seat(); if (hold || carry || pull) draw();
      } };
    return api;
  })();

