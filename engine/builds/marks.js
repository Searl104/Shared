  /* Marks: orbs, lines, paths, rings and previews. They glow, show faintly through whatever hides them, cast nothing and block nothing. */
  const marks = (() => {
    const MOST = 6000, ORBS = 1200, UP = 0.35, v = new THREE.Vector3(), one = new THREE.Matrix4();
    const strip = new THREE.InstancedBufferGeometry(), parts = { aFrom: 3, aTo: 3, aTint: 4, aRun: 2 };
    strip.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    for (const name in parts) strip.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MOST * parts[name]), parts[name]).setUsage(THREE.DynamicDrawUsage));
    const lineVertex = `attribute vec3 aFrom, aTo; attribute vec4 aTint; attribute vec2 aRun; // colour and kind; distance so far, width
      uniform vec2 uSize; varying vec4 vTint; varying vec2 vAt;
      void main() {
        vec4 a = viewMatrix * vec4(aFrom, 1.0), b = viewMatrix * vec4(aTo, 1.0);
        if (a.z > -0.5 && b.z > -0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (a.z > -0.5) a = mix(b, a, (-0.5 - b.z) / (a.z - b.z)); else if (b.z > -0.5) b = mix(a, b, (-0.5 - a.z) / (b.z - a.z));
        a = projectionMatrix * a; b = projectionMatrix * b;
        vec4 at = mix(a, b, position.x);
        vec2 run = normalize((b.xy / b.w - a.xy / a.w) * uSize + vec2(1e-3, 0.0));
        float wide = max(aRun.y * projectionMatrix[1][1] * uSize.y * 0.25 / at.w, uSize.y / 560.0);
        at.xy += (vec2(-run.y, run.x) * position.y + run * (position.x - 0.5)) * wide / uSize * 2.0 * at.w;
        vTint = aTint; vAt = vec2(aRun.x + position.x * distance(aFrom, aTo), position.y);
        gl_Position = at;
      }`, lineFragment = `precision highp float; uniform float uTime; varying vec4 vTint; varying vec2 vAt;
      void main() {
        float bright = 1.0;
        if (vTint.w > 1.5) { if (fract(vAt.x / 1.6) > 0.55) discard; }                                   // still being drawn: dashes
        else if (vTint.w > 0.5) bright = 0.72 + 0.55 * pow(1.0 - fract(uTime * 0.5 - vAt.x / 12.0), 5.0); // a path: a pulse runs from its start to its end
        vec3 c = sqrt(vTint.rgb) * bright; c = mix(c, vec3(1.0), 0.45 * pow(1.0 - abs(vAt.y), 2.0) * bright);
        #ifdef HIDDEN
          gl_FragColor = vec4(c, 0.26);
        #else
          gl_FragColor = vec4(c, 1.0);
        #endif
      }`, orbVertex = 'varying vec3 vN, vWorld, vTint; void main() { vN = normalize(position); vTint = vec3(instanceMatrix[0].w, instanceMatrix[1].w, instanceMatrix[2].w); vWorld = (instanceMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
      orbFragment = `precision highp float; varying vec3 vN, vWorld, vTint; ${LIGHT} void main() {
        #ifdef HIDDEN
          gl_FragColor = vec4(sqrt(vTint), 0.26);
        #else
          vec3 n = normalize(vN), look = normalize(vWorld - cameraPosition), c = develop(vTint * (SUNLIGHT * max(dot(n, SUN), 0.0) * 0.5 + skylight(n) * 0.7 + 0.45));
          gl_FragColor = vec4(haze(c + sheen(look, n, 1.0) * 0.8, vWorld - cameraPosition), 1.0);
        #endif
      }`, hidden = { defines: { HIDDEN: 1 }, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.FrontSide };
    const lines = [material(lineVertex, lineFragment), material(lineVertex, lineFragment, { ...hidden, side: THREE.DoubleSide })].map(look => add(scene, new THREE.Mesh(strip, look), 5));
    const orbs = [material(orbVertex, orbFragment, { side: THREE.FrontSide }), material(orbVertex, orbFragment, hidden)].map(look => add(scene, new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 3), look, ORBS), 5));
    orbs[1].instanceMatrix = orbs[0].instanceMatrix; orbs[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    strip.instanceCount = 0; for (const o of [...lines, ...orbs]) o.visible = false;

    // The ground as you would walk it: over low steps and the platform's stones, but not up a standing one.
    let caps = [];
    const floor = (x, z) => {
      let y = Math.max(island.height(x, z), 0); const top = island.surface(x, z); if (top > y && top < y + 4) y = top;
      for (const c of caps) if (Math.abs(c.x - x) < c.r && Math.abs(c.z - z) < c.r && Math.hypot(c.x - x, c.z - z) < c.r) y = Math.max(y, c.y);
      return y;
    };
    const settle = ([x, y, z], up = 0) => [x, (y ?? floor(x, z)) + up, z];
    let bag = null; // what is being gathered: segs [from, to, colour, kind, distance, width], balls [x, y, z, size, colour]
    const seg = (a, b, tint, kind, run, wide) => { bag.segs.push([a, b, tint, kind, run, wide]); return run + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); };
    const ball = (p, size, tint) => bag.balls.push([p[0], p[1], p[2], size, tint]);
    function walk(points, tint, kind, wide, up) { // along the ground from point to point
      let run = 0, last = null;
      for (let k = 0; k < points.length; k++) {
        const a = settle(points[k]), b = points[k + 1] && settle(points[k + 1]), n = b ? Math.min(Math.max(Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5), 1), 400) : 1;
        for (let i = 0; i < n; i++) { const t = i / n, x = b ? a[0] + (b[0] - a[0]) * t : a[0], z = b ? a[2] + (b[2] - a[2]) * t : a[2], p = [x, (i ? floor(x, z) : a[1]) + up, z]; if (last) run = seg(last, p, tint, kind, run, wide); last = p; }
      }
      return run;
    }
    const RED = TINTS.red, num = (n, or, lo, hi) => Number.isFinite(+n) && n !== null && n !== undefined ? Math.min(Math.max(+n, lo), hi) : or;
    function gather(id, r, kind) {
      bag = { id, segs: [], balls: [], long: 0 };
      const tint = Array.isArray(r.color) && r.color.length === 3 ? r.color.map(c => num(c, 0, 0, 1)) : r.preview ? TINTS.cyan : RED, lift = num(r.lift, 0, -50, 200), wide = num(r.width, 0.5, 0.05, 20);
      if (r.preview || !r.mark) {
        const list = layOut({ ...r, id }, island.height), plain = list.length > 150;
        for (const s of list) {
          if (s.shape === 'orb') { ball([s.x, s.y + s.size / 2, s.z], s.size, s.color ?? tint); continue; }
          if (s.shape === 'clearing') { hoop([s.x, null, s.z], s.size / 2, tint, 0, 0.3, UP); continue; }
          const stone = builds.stand(s, id); if (!stone) continue;
          const { min, max } = stone.hull, c = [0, 1, 2, 3, 4, 5, 6, 7].map(k => v.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(stone.place).toArray());
          for (const [a, b] of plain ? [[2, 3], [3, 7], [7, 6], [6, 2]] : [[0, 1], [1, 5], [5, 4], [4, 0], [2, 3], [3, 7], [7, 6], [6, 2], [0, 2], [1, 3], [5, 7], [4, 6]]) seg(c[a], c[b], tint, 0, 0, 0.1);
          if (!plain) ball([s.x, s.y + 0.3, s.z], num(s.size * 0.12, 0.6, 0.5, 1.5), tint);
        }
        bag.count = list.length; return bag;
      }
      const points = (Array.isArray(r.points) ? r.points : r.at ? [r.at] : []).map(readPoint);
      if (!points.length) return bag;
      if (r.mark === 'orb') { const size = num(r.size, 3, 0.2, 60); for (const p of points) { const [x, y, z] = settle(p, lift); ball([x, y + size / 2, z], size, tint); } }
      else if (r.mark === 'ring') bag.long = hoop(points[0], num(r.radius, 10, 0.3, 400), tint, kind, wide, UP + lift);
      else if (r.mark === 'line') { // straight through the air
        const at = points.map(p => settle(p, UP + lift)); for (let k = 1; k < at.length; k++) bag.long = seg(at[k - 1], at[k], tint, kind, bag.long, wide);
        for (const p of at) ball(p, wide * 2.4, tint);
      } else if (r.mark === 'path') { bag.long = walk(points, tint, kind || 1, wide, UP + lift); for (const p of points) ball(settle(p, UP + lift), wide * 2.4, tint); }
      return bag;
    }
    function hoop(at, radius, tint, kind, wide, up) {
      const n = Math.min(Math.max(Math.round(radius * 4), 24), 400);
      return walk(Array.from({ length: n + 1 }, (_, k) => [at[0] + Math.sin(k / n * Math.PI * 2) * radius, null, at[2] - Math.cos(k / n * Math.PI * 2) * radius]), tint, kind, wide, up);
    }
    let kept = [], draft = null, shownAt = '';
    function pour() {
      let n = 0, m = 0; const { aFrom, aTo, aTint, aRun } = strip.attributes, balls = orbs[0].instanceMatrix.array;
      for (const { segs, balls: round } of draft ? [draft, ...kept] : kept) {
        for (const [a, b, tint, kind, run, wide] of segs) { if (n >= MOST) break; aFrom.array.set(a, n * 3); aTo.array.set(b, n * 3); aTint.array.set(tint, n * 4); aTint.array[n * 4 + 3] = kind; aRun.array[n * 2] = run; aRun.array[n * 2 + 1] = wide; n++; }
        for (const [x, y, z, size, tint] of round) { if (m >= ORBS) break; one.makeScale(size, size, size).setPosition(x, y, z).toArray(balls, m * 16); balls[m * 16 + 3] = tint[0]; balls[m * 16 + 7] = tint[1]; balls[m * 16 + 11] = tint[2]; m++; }
      }
      for (const name in parts) { const at = strip.attributes[name]; at.clearUpdateRanges(); at.addUpdateRange(0, n * parts[name]); at.needsUpdate = n > 0; }
      orbs[0].instanceMatrix.clearUpdateRanges(); orbs[0].instanceMatrix.addUpdateRange(0, m * 16); orbs[0].instanceMatrix.needsUpdate = m > 0;
      strip.instanceCount = n; for (const o of lines) o.visible = n > 0; for (const o of orbs) { o.count = m; o.visible = m > 0; }
    }
    const api = { pending: null, get kept() { return kept; } };
    api.redraw = () => {
      caps = builds.stones.filter(s => s.shape === 'cap').map(s => ({ x: s.m.x, z: s.m.z, r: s.m.size * 0.19, y: s.box.max.y }));
      kept = [];
      for (const [id, r] of builds.recipes) if (isMark(r) && !r.hide) try { kept.push(gather(id, r, 0)); } catch (error) { console.warn('That mark could not be drawn:', id, error.message); }
      shownAt = ''; pour();
    };
    // While a line, path or ring is being made, its loose end follows the laser.
    api.follow = here => {
      const p = api.pending, now = p && here ? here.join() + p.points.length + p.verb : '';
      if (now === shownAt) return;
      shownAt = now; draft = null;
      if (p && (here || p.points.length > 1)) try { draft = gather('', { ...recipeOf({ ...p, points: here ? [...p.points, here] : p.points }) }, 2); } catch { /* nothing to show yet */ }
      pour();
    };
    // The mark the view points at, if one lies in the way or within a finger's width.
    api.under = (far = Infinity, look = camera.getWorldDirection(new THREE.Vector3())) => {
      let best = null, least = 1;
      const near = (x, y, z, size) => { v.set(x, y, z).sub(camera.position); const t = v.dot(look); if (t < 0.5 || t > far + size + 2) return 9; return Math.sqrt(Math.max(v.lengthSq() - t * t, 0)) / (size / 2 + 0.3 + t * 0.012); };
      for (const { id, segs, balls } of kept) {
        for (const [x, y, z, size] of balls) { const d = near(x, y, z, size); if (d < least) { least = d; best = id; } }
        for (const [a, b, , , , wide] of segs) { const n = Math.min(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.8), 120); for (let k = 0; k <= n; k++) { const t = n ? k / n : 0, d = near(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, wide); if (d < least) { least = d; best = id; } } }
      }
      return best;
    };
    /* Running a command. It answers in a few words, and throws a plain sentence if it can't. */
    const undone = [], redone = [], said = { orb: 'Orb', line: 'Line', path: 'Path', ring: 'Ring' };
    const saveAll = async entries => { const all = await Promise.all(entries.map(([id, recipe]) => builds.save(api.db?.(), id, recipe))); draw(); return all.every(Boolean); };
    const asIs = entries => entries.map(([id]) => [id, builds.recipes.has(id) ? JSON.parse(JSON.stringify(builds.recipes.get(id))) : null]);
    api.past = undone; api.future = redone; // each step: [[id, recipe before]], with a title and a time
    const step = (entries, from) => Object.assign(asIs(entries), { title: from?.title ?? 'Change', time: from?.time ?? Date.now() });
    api.change = (entries, title) => { redone.length = 0; undone.push(step(entries, { title })); if (undone.length > 200) undone.shift(); return saveAll(entries); }; // several at once count as one step back
    api.back = async () => { const last = undone.pop(); if (!last) throw new Error('Nothing to undo.'); redone.push(step(last, last)); return { ids: last.map(([id]) => id).join(', '), kept: await saveAll(last) }; };
    api.again = async () => { const next = redone.pop(); if (!next) throw new Error('Nothing to redo.'); undone.push(step(next, next)); return saveAll(next); };
    const put = async (id, recipe) => { const kept = await api.change([[id, recipe]]); return kept ? '' : ' It is only on this screen, not saved.'; };
    const fresh = kind => { let n = 1; while (builds.recipes.has(`${kind}-${n}`)) n++; return `${kind}-${n}`; };
    const previews = () => [...builds.recipes].filter(([, r]) => r.preview).map(([id]) => id);
    api.previews = previews;
    async function finish(c) {
      const recipe = recipeOf(c), id = c.name ?? fresh(c.verb === 'preview' ? 'plan' : c.verb === 'build' ? recipe.how === 'one' ? recipe.shape : recipe.how : c.verb);
      if (builds.recipes.has(id) && !isMark(builds.recipes.get(id))) throw new Error(`Something built is already called “${id}”. Choose another name.`);
      api.pending = null; api.follow(null);
      const note = await put(id, recipe), made = kept.find(k => k.id === id), many = c.verb === 'build' ? builds.stones.filter(s => s.id === id).length : made?.count;
      if (c.verb === 'build') return `Built ${id}: ${many} ${many === 1 ? 'piece' : 'pieces'}.${note}`;
      if (c.verb === 'preview') return `${id}: ${many} ${many === 1 ? 'place' : 'places'} outlined. “build” makes it real.${note}`;
      return `${id} added${c.verb === 'ring' ? `, radius ${+recipe.radius.toFixed(1)}` : made?.long ? `, ${made.long.toFixed(1)} long` : ''}.${note}`;
    }
    api.run = async text => {
      const found = laser.trace(), here = found.point ?? null, c = readCommand(text, here), p = api.pending, need = () => { if (!here) throw new Error('Aim the laser at something first.'); return here; };
      if (c.verb === 'help') return 'orb · line · path · ring · preview ring of 12 menhirs radius 13 · build · clear this / last / all · undo · observe / observe off. Add a color, size, name, or points like 10,20.';
      if (c.verb === 'cancel') { api.pending = null; api.follow(null); draw(); return p ? 'Canceled.' : 'Nothing to cancel.'; }
      if (c.verb === 'done') { if (!p) throw new Error('No path is being drawn.'); return finish(p); }
      if (c.verb === 'undo') {
        if (p) { p.points.pop(); if (!p.points.length) api.pending = null; shownAt = '-'; api.follow(here); draw(); return api.pending ? 'Last point taken back.' : 'Canceled.'; }
        const { ids, kept } = await api.back(); return `Undone: ${ids}.${kept ? '' : ' It is only on this screen, not saved.'}`;
      }
      if (c.verb === 'clear') {
        const ids = [...builds.recipes].filter(([, r]) => isMark(r)).map(([id]) => id), which = c.name ?? c.target ?? 'this';
        if (which === 'all' || which === 'marks') { if (!ids.length) return 'There are no marks.'; let note = ''; for (const id of ids) note = await put(id, null) || note; return `${ids.length} ${ids.length === 1 ? 'mark' : 'marks'} cleared.${note}`; }
        const id = which === 'this' ? api.under(found.away) : which === 'last' ? ids.at(-1) : which;
        if (!id) throw new Error(ids.length ? 'No mark under the laser. Aim at one, or type “clear last” or “clear all”.' : 'There are no marks.');
        if (!ids.includes(id)) throw new Error(builds.recipes.has(id) ? `“${id}” is built, not a mark. Ask Claude to remove it.` : `There is no mark called “${id}”.`);
        return `${id} cleared.${await put(id, null)}`;
      }
      if (c.verb === 'build' && !c.how && !c.shape) { // make a preview real
        const id = c.name ?? c.target ?? previews().at(-1), r = builds.recipes.get(id);
        if (!r?.preview) throw new Error(id ? `There is no preview called “${id}”.` : 'There is no preview yet. Try “preview ring of 12 menhirs radius 13”.');
        const { preview, color, run, ...solid } = r, note = await put(id, solid); return `Built ${id}: ${builds.stones.filter(s => s.id === id).length} pieces.${note}`;
      }
      if (c.target) throw new Error(`I don’t know “${c.target}”.`);
      if (c.verb === 'orb' || c.verb === 'preview' || c.verb === 'build') { if (!c.points.length) c.points.push(need()); return finish(c); }
      if (p && p.verb === c.verb && c.points.length < 2) { // the next point of what is being drawn
        p.points.push(c.points[0] ?? need()); Object.assign(p.fields, c.fields); p.color = c.color ?? p.color; p.name = c.name ?? p.name;
        if (p.verb !== 'path') return finish(p);
        shownAt = '-'; api.follow(here); draw(); return `Point ${p.points.length}. Add more, or Done.`;
      }
      if (c.verb === 'ring' && c.fields.radius) { if (!c.points.length) c.points.push(need()); return finish(c); }
      if (c.points.length > 1) return finish(c);
      if (!c.points.length) c.points.push(need());
      api.pending = c; shownAt = '-'; api.follow(here); draw();
      return c.verb === 'ring' ? 'Center set. Aim at the edge.' : c.verb === 'line' ? 'Started. Aim at the other end.' : 'Started. Aim at the next point.';
    };
    builds.marks = () => { api.redraw(); draw(); };
    return api;
  })();
  marks.redraw();

