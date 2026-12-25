/* Project Aural, stage one: how the world is heard. No drawing and no sound in here, only the listening, so it can move to the island as it is.

   A world is { land(x, z) height, matter(x, z) what the ground is made of, sea: height of the water, things: [...], dry: true if it isn't raining }, in metres.
   A thing is { box: [x0, y0, z0, x1, y1, z1], of } or { post: [x, z, radius, low, top], of }, and may be a `roof`. The island's walking shapes are posts already.

   Each frame a few rays leave the head, spread evenly. What a ray meets tells us whether something sounds there: rain on anything open to the sky, surf in the shallows, rain drumming on a roof above us.
   Rays thin out with distance just as loudness does, so counting them measures how loud each surface is where we stand, and whatever is behind a wall goes unheard by itself.
   A ray is thrown back once by whatever it meets first. If it then finds something sounding, we hear that from the place it bounced, less what the bounce took: each material keeps its own share and dulls it in its own way.
   Some things sound by themselves, from one point: a world's sources, [{ of, at, size, power, on }]. Stray rays would hardly ever find those, so we look straight at each one. Their reflections are traced from both ends. Each source throws rays about the room, and wherever one lands, and lands again, it looks back at the head; and wherever a ray from the head lands, it looks at a source. Both can find the same single bounce, so each is trusted by how likely it was to: the source's rays where it lies close to a surface, the head's where the head does.
   Where something stands in the way, sound bends round its edges (bending.js) and is heard from the edge. For the sources that is worked out outright. For rain and surf, a few spots of ground are picked by chance each frame, and those the head cannot see are heard by their bends.
   How far a source's sound has come, by whatever way, is kept as its volume's `path`: the farther, the later it arrives.
   Nearby sounding spots of one kind are gathered into volumes: a place, a width and a loudness. Those are what a voice will be given to. */
import { detours } from './bending.js';
// pitch: about where each sound mostly lies; low ones bend round corners best
export const KINDS = {
  stone: { name: 'Rain on stone', color: 0x9db4f2, pitch: 2500, loud: 1 }, leaves: { name: 'Rain on leaves', color: 0x86d06a, pitch: 1100, loud: 0.7 }, sand: { name: 'Rain on sand', color: 0xf0c987, pitch: 1000, loud: 0.35 },
  water: { name: 'Rain on water', color: 0x4cc3df, pitch: 2200, loud: 0.8 }, surf: { name: 'Surf', color: 0xffffff, pitch: 300, loud: 2.2 }, roof: { name: 'Rain on the roof', color: 0xd59bf0, pitch: 420, loud: 0.45 },
  fire: { name: 'Fire', color: 0xff8a4c, pitch: 600 }, chime: { name: 'Chimes', color: 0xffe9a0, pitch: 1000 }, frog: { name: 'Frog', color: 0x2fe0a0, pitch: 500 }, bird: { name: 'Bird', color: 0xff9ecb, pitch: 3000 },
  air: { name: 'Rain in the air', color: 0x9fb4bb, pitch: 2200 } }; // these four are sources: how loud each is stands with it, as its power
// What a bounce does: the share of loudness it keeps, the pitch above which it swallows the rest, and how much it scatters (0 a mirror, 1 every way).
export const BOUNCE = { stone: { name: 'stone', keeps: 0.8, above: 6000, rough: 0.12 }, water: { name: 'water', keeps: 0.95, above: 12000, rough: 0.04 }, sand: { name: 'sand', keeps: 0.35, above: 1500, rough: 0.5 }, leaves: { name: 'leaves', keeps: 0.18, above: 900, rough: 0.9 } };
const SHALLOW = 0.45, CELL = 0.8, MEMORY = 1.4, MOST = 24, ECHOES = 22, BENDS = 10; // metres deep; metres; seconds; volumes heard straight, by a bounce, and round a corner

export function makeEar(world) {
  const cells = new Map(), volumes = [], ear = { get volumes() { return [...points.filter(v => v.loud > 2e-4), ...volumes]; }, sights: [], open: 1, walls: null, rays: 0, bounces: true, bends: true, area: true, back: true, deep: 2 };
  const points = [];
  let n = 0, born = 0, counted = 0, up = 0, clear = 0, near = 0, far_ = 0, since = 0;

  // What a ray from o along the unit vector d meets first within `far`: { far, at, normal, of, thing }, or null for the sky.
  function cast(o, d, far = 40, skip = null) {
    let best = far, normal = null, thing = null;
    for (const t of world.things) {
      if (t === skip) continue;
      if (t.box) {
        let lo = 0, hi = best, axis = -1, away = 0; const b = t.box;
        for (let k = 0; k < 3; k++) {
          if (Math.abs(d[k]) < 1e-9) { if (o[k] < b[k] || o[k] > b[k + 3]) { hi = -1; break; } continue; }
          let a = (b[k] - o[k]) / d[k], z = (b[k + 3] - o[k]) / d[k], s = -1; if (a > z) { [a, z] = [z, a]; s = 1; }
          if (a > lo) { lo = a; axis = k; away = s; } hi = Math.min(hi, z); if (lo > hi) break;
        }
        if (axis >= 0 && lo <= hi && lo < best) { best = lo; thing = t; normal = [0, 0, 0]; normal[axis] = away; }
      } else {
        const [x, z, r, low, top] = t.post, X = o[0] - x, Z = o[2] - z, a = d[0] * d[0] + d[2] * d[2], b = X * d[0] + Z * d[2], c = X * X + Z * Z - r * r;
        if (a > 1e-9 && b * b > a * c) { const s = (-b - Math.sqrt(b * b - a * c)) / a, y = o[1] + d[1] * s; if (s > 0 && s < best && y > low && y < top) { best = s; thing = t; normal = [(X + d[0] * s) / r, 0, (Z + d[2] * s) / r]; } }
        for (const [y, s] of [[top, 1], [low, -1]]) if (d[1] * s < 0) { const at = (y - o[1]) / d[1]; if (at > 0 && at < best && Math.hypot(X + d[0] * at, Z + d[2] * at) < r) { best = at; thing = t; normal = [0, s, 0]; } }
      }
    }
    // The land and the water: walk along the ray, then close in.
    let of = thing?.of, deep = 0; const over = s => { const x = o[0] + d[0] * s, z = o[2] + d[2] * s; return o[1] + d[1] * s - Math.max(world.land(x, z), world.sea); };
    if (d[1] < 0.35) for (let s = 0, step; s < best; s += step) {
      step = Math.max(0.2, s * 0.05); if (over(s + step) > 0) continue;
      let lo = s, hi = s + step; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (over(m) > 0) lo = m; else hi = m; }
      if (hi < best) { best = hi; thing = null; normal = [0, 1, 0]; const x = o[0] + d[0] * hi, z = o[2] + d[2] * hi; deep = world.sea - world.land(x, z); of = deep > 0 ? 'water' : world.matter(x, z); }
      break;
    }
    return normal && { far: best, at: [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best], normal, of, thing, deep };
  }
  const UP = [0, 1, 0];
  function sounds(hit) { // the kind of sound that starts where a ray landed, if any
    if (hit.normal[1] < -0.5) return hit.thing?.roof && !world.dry ? 'roof' : null;
    if (hit.of === 'water' && hit.deep < SHALLOW) return 'surf';
    if (hit.normal[1] < 0.5 || world.dry) return null; // rain runs past a wall
    return cast([hit.at[0], hit.at[1] + 0.02, hit.at[2]], UP, 40, hit.thing) ? null : hit.of; // something overhead keeps it dry
  }
  function thrown(hit, d) { // the way a ray leaves what it met
    const s = 2 * (d[0] * hit.normal[0] + d[1] * hit.normal[1] + d[2] * hit.normal[2]), y = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, r = Math.sqrt(1 - y * y), rough = BOUNCE[hit.of].rough, stray = [Math.cos(a) * r, y, Math.sin(a) * r];
    const e = d.map((v, k) => v - s * hit.normal[k] + stray[k] * rough), off = e[0] * hit.normal[0] + e[1] * hit.normal[1] + e[2] * hit.normal[2]; if (off < 0.02) for (let k = 0; k < 3; k++) e[k] += hit.normal[k] * (0.04 - off * 2); const l = Math.hypot(...e); return e.map(v => v / l);
  }
  const strength = (kind, hit, d) => KINDS[kind].loud / Math.max(Math.abs(d[0] * hit.normal[0] + d[1] * hit.normal[1] + d[2] * hit.normal[2]), 0.12); // by its loudness, and the slant we meet it at
  // Note that something of this kind sounds at p, with weight w. via: what threw it to us, if it did not come straight. from: the source it began at, if it was one.
  function note(kind, p, w, via, from = null, path = 0) { // path: metres from the source to the head
    const key = kind + '~' + via + (from ? sources.indexOf(from) + '/' + Math.floor(path / 4) : '') + '~' + Math.floor(p[0] / CELL) + ',' + Math.floor(p[1] / CELL) + ',' + Math.floor(p[2] / CELL);
    let c = cells.get(key); if (!c) cells.set(key, c = { of: kind, via, from, w: 0, x: 0, y: 0, z: 0, l: 0 }); c.w += w; c.x += p[0] * w; c.y += p[1] * w; c.z += p[2] * w; c.l += path * w;
  }
  const sources = world.sources ?? [];
  // ear.area: whether surfaces are listened for. ear.paths(source), if set: 'off', 'none' (heard through anything), 'sight', 'bend' (that and round corners) or 'all' (those and by reflection)
  const RANK = { off: -1, none: 0, sight: 1, bend: 2, all: 3 }, goes = s => RANK[ear.paths?.(s) ?? 'all'], alive = s => s.on && goes(s) >= 0, thrower = () => ear.sights.map(g => g.source).filter(s => goes(s) === 3);
  function sight(p, s) { // can p see the source? Aimed anywhere within its size, so one half hidden is half heard
    const to = s.at.map((v, k) => v + (Math.random() * 2 - 1) * s.size * 0.8 - p[k]), far = Math.hypot(...to), d = to.map(v => v / far), hit = far > s.size ? cast(p, d, far - s.size) : null; return { far, d, hit };
  }
  function face(head, dt) { // look at every source from the head. Its loudness falls with the square of the distance, on the same scale the rays count in
    ear.sights = sources.filter(alive).map(s => {
      let v = points.find(v => v.from === s && !v.via); if (!v) points.push(v = { id: ++born, of: s.of, from: s, via: '', at: s.at.slice(), wide: [s.size, s.size, s.size], loud: 0, clear: 0 });
      const looks = goes(s) ? [sight(head, s), sight(head, s)] : [{}, {}], seen = looks.filter(l => !l.hit).length / 2; v.clear += (seen - v.clear) * (1 - Math.exp(-dt * 8)); return { source: s, clear: v.clear, stop: looks.find(l => l.hit)?.hit.at, thing: looks.find(l => l.hit)?.hit.thing, ways: ways.get(s) ?? [] };
    });
    for (const v of points) { if (v.via) continue; const s = v.from; v.at = s.at.slice(); v.span = s.span; v.path = Math.hypot(...s.at.map((x, k) => x - head[k])); const far = Math.max(v.path, 0.7), goal = alive(s) ? s.power * v.clear / (4 * Math.PI * far * far) : 0; v.loud += (goal - v.loud) * (1 - Math.exp(-dt * 12)); }
  }
  const ways = new Map(); let looking = 0;
  function round(head, dt) { // the sources by their bends, one source looked into each frame
    const g = ear.sights[looking = (looking + 1) % (ear.sights.length || 1)]; if (g) ways.set(g.source, goes(g.source) < 2 ? [] : ear.bends && g.clear < 0.98 && g.thing ? detours(cast, head, g.source.at, g.thing, g.source.size, KINDS[g.source.of].pitch) : g.clear < 0.98 && ear.bends ? ways.get(g.source) ?? [] : []);
    for (const s of sources) { const mine = ways.get(s) ?? [], clear = ear.sights.find(g => g.source === s)?.clear ?? 1; for (let k = 0; k < 4; k++) {
      let v = points.find(v => v.from === s && v.route === k); const w = mine[k]; if (!v) { if (!w) continue; points.push(v = { id: ++born, of: s.of, from: s, via: 'bend', route: k, at: w.places[0].slice(), wide: [0.15, 0.15, 0.15], loud: 0, path: w.long, extra: w.extra }); }
      const goal = w && alive(s) ? s.power * (1 - clear) * w.share / (4 * Math.PI * Math.max(w.long, 0.7) ** 2) : 0; if (w) { const ease = v.loud < 1e-4 ? 1 : 1 - Math.exp(-dt * 10); w.places[0].forEach((x, j) => { v.at[j] += (x - v.at[j]) * ease; }); v.path = w.long; v.extra = w.extra; } v.loud += (goal - v.loud) * (1 - Math.exp(-dt * 10)); } }
  }
  const AROUND = 20, SPOTS = 3; // metres; spots a frame
  function beyond(head, many) { // rain and surf from ground the head cannot see. Picking evenly by distance puts most spots near, and each is weighed for that
    if (many) for (let k = 0; k < SPOTS; k++) {
      const r = Math.random() * AROUND, a = Math.random() * 2 * Math.PI, hit = cast([head[0] + Math.cos(a) * r, 30, head[2] + Math.sin(a) * r], [0, -1, 0]), kind = hit && sounds(hit); if (!kind) continue;
      const p = [hit.at[0], hit.at[1] + 0.05, hit.at[2]], to = p.map((v, j) => v - head[j]), far = Math.hypot(...to), stop = cast(head, to.map(v => v / far), far - 0.03); if (!stop?.thing) continue;
      for (const w of detours(cast, head, p, stop.thing, 0.02, KINDS[kind].pitch)) { const q = w.places[0], d = q.map((v, j) => v - head[j]), l = Math.hypot(...d) || 1, loud = KINDS[kind].loud * w.share * AROUND * r * many / (2 * SPOTS * Math.max(w.long, 0.7) ** 2); note(kind, q, loud, 'bend', null, w.extra); ear.heard?.(d.map(v => v / l), kind, loud, 'bend'); }
    }
  }
  let sent = [0, 0]; // rays this frame from the head, and from the sources
  const trust = (mine, other) => mine / (mine + other || 1), odds = (rays, slant, far) => rays * Math.max(slant, 0) / Math.max(far, 0.5) ** 2; // how likely rays from an end are to land on a spot
  function lit(hit, from) { // what a landed ray hears of one source, picked by chance: { from, w }, or null
    const live = thrower(); if (!live.length) return null; const s = live[Math.floor(Math.random() * live.length)], p = hit.at.map((v, j) => v + hit.normal[j] * 0.01), { far, d, hit: stop } = sight(p, s);
    const slant = d[0] * hit.normal[0] + d[1] * hit.normal[1] + d[2] * hit.normal[2]; const seen = -(from[0] * hit.normal[0] + from[1] * hit.normal[1] + from[2] * hit.normal[2]), fair = ear.back ? trust(odds(sent[0], seen, hit.far), odds(sent[1], slant, far)) : 1; return stop || slant <= 0 ? null : { from: s, path: hit.far + far, w: fair * live.length * BOUNCE[hit.of].keeps * s.power * slant / (Math.PI * Math.max(far, 0.5) ** 2) };
  }
  /* Rays from the sources, `count` this frame, on the scale of `many` rays from the head. Each keeps its share of the source's power, less what every bounce takes, for `ear.deep` landings.
     It is as dull as the dullest thing it met. ear.traced(source, places, seen), if set, is shown each path; seen: whether each place could see the head. */
  let turn = 0;
  function emit(head, many, count) {
    const live = thrower(); if (!live.length || !many) return; const each = live.length / count;
    for (let k = 0; k < count; k++) {
      let fair = 1, gone = 0; const s = live[turn = (turn + 1) % live.length], y = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, r = Math.sqrt(1 - y * y), places = [], seen = []; let d = [Math.cos(a) * r, y, Math.sin(a) * r], p = s.at, power = s.power * each * many, via = null;
      for (let n = 0; n < ear.deep; n++) {
        const hit = cast(p, d); if (!hit) { places.push(p.map((v, j) => v + d[j] * 3)); seen.push(false); break; }
        gone += hit.far; power *= BOUNCE[hit.of].keeps; if (!via || BOUNCE[hit.of].above < BOUNCE[via].above) via = hit.of; p = hit.at.map((v, j) => v + hit.normal[j] * 0.01);
        const to = head.map((v, j) => v - p[j]), far = Math.hypot(...to), e = to.map(v => v / far), slant = e[0] * hit.normal[0] + e[1] * hit.normal[1] + e[2] * hit.normal[2], sees = slant > 0 && !cast(p, e, far); if (ear.back !== 'only') fair = n ? 1 : trust(odds(count, -(d[0] * hit.normal[0] + d[1] * hit.normal[1] + d[2] * hit.normal[2]), hit.far), odds(many, slant, far));
        if (sees) { const w = fair * power * slant / (Math.PI * Math.max(far, 0.5) ** 2); note(s.of, hit.at, w, via, s, gone + far); ear.heard?.(e.map(v => -v), s.of, w, via); }
        places.push(hit.at); seen.push(sees); d = thrown(hit, d);
      }
      ear.traced?.(s, places, seen);
    }
  }
  const part = v => v - Math.floor(v);
  /* ear.heard(direction, kind, strength, what threw it), if set, is told of every sound with the direction it reaches the head from.
     Listen from `head` for dt seconds with `many` rays. tell(hit or null, direction, kind, second, source) hears of each one; second: { hit or null, d, kind } after the bounce; source: the one heard by way of where it landed, if any. */
  ear.listen = (head, dt, many, tell) => {
    const fade = Math.exp(-dt / MEMORY); for (const [key, c] of cells) { c.w *= fade; c.x *= fade; c.y *= fade; c.z *= fade; c.l *= fade; if (c.w < 0.02) cells.delete(key); }
    counted *= fade; up *= fade; clear *= fade; near *= fade; far_ *= fade;
    face(head, dt); round(head, dt); if (ear.bends && ear.area) beyond(head, many); if (ear.heard) for (const v of points) if (v.loud > 1e-4) { const d = v.at.map((x, k) => x - head[k]), l = Math.hypot(...d) || 1; if (!v.span || v.via) ear.heard(d.map(x => x / l), v.of, v.loud * many, v.via); else for (let k = 0; k < 6; k++) { const e = d.map(x => x / l + (Math.random() * 2 - 1) * Math.min(v.span / l, 1) * 0.8), m = Math.hypot(...e) || 1; ear.heard(e.map(x => x / m), v.of, v.loud * many / 6, ''); } }
    sent = [many, Math.ceil(many / 2)]; if (ear.bounces && ear.back) emit(head, ...sent); // back: true for both ends, false for the head alone, 'only' for the sources alone
    for (let k = 0; k < many; k++) {
      n = (n + 1) % 1e6; const y = 1 - 2 * part(n * 0.7548776662), a = 2 * Math.PI * part(n * 0.5698402910), r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], hit = cast(head, d), kind = hit && ear.area ? sounds(hit) : null;
      counted++; if (y > 0.1) { up++; if (!hit) clear++; } if (hit && Math.abs(hit.normal[1]) < 0.5) { near++; far_ += hit.far; }
      const say = (of, w, ...how) => { note(of, hit.at, w, ...how); ear.heard?.(d, of, w, how[0]); }; if (kind) say(kind, strength(kind, hit, d), '');
      let second = null, by = null;
      if (hit && ear.bounces) {
        const e = ear.area && thrown(hit, d), next = e && cast(hit.at.map((v, j) => v + hit.normal[j] * 0.01), e), found = next && sounds(next); if (e) second = { hit: next, d: e, kind: found };
        if (found) say(found, strength(found, next, e) * BOUNCE[hit.of].keeps, hit.of);
        by = ear.back === 'only' ? null : lit(hit, d); if (by) say(by.from.of, by.w, hit.of, by.from, by.path);
      }
      tell?.(hit, d, kind, second, by?.from);
    }
    ear.rays = many; ear.open = up ? clear / up : 1; ear.walls = near > 3 ? far_ / near : null;
    since += dt; if (since > 0.1) { since = 0; gather(head); }
    const k = 1 - Math.exp(-dt * 5);
    for (let i = volumes.length - 1; i >= 0; i--) { const v = volumes[i]; v.loud += (v.goal - v.loud) * k; v.path += (v.pathTo - v.path) * k; v.extra = v.path; for (let j = 0; j < 3; j++) { v.at[j] += (v.to[j] - v.at[j]) * k; v.wide[j] += (v.spread[j] - v.wide[j]) * k; } if (!v.goal && v.loud < 2e-4) volumes.splice(i, 1); }
  };
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function gather(head) { // every spot joins the volume of its kind close by; the farther off, the wider a volume may be, as the ear can't tell them apart
    const list = [...cells.values()].sort((a, b) => b.w - a.w), reach = p => 2 + 0.55 * apart(p, head); const gap = (v, p, path) => Math.hypot(apart(v.to, p), v.from ? (v.pathTo - path) * 0.6 : 0); let echoes = volumes.filter(v => v.via && v.via !== 'bend').length, bent = volumes.filter(v => v.via === 'bend').length;
    for (const v of volumes) v.sum = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const c of list) {
      const p = [c.x / c.w, c.y / c.w, c.z / c.w], path = c.l / c.w; let best = null, d = Infinity; for (const v of volumes) if (v.of === c.of && v.via === c.via && v.from === c.from) { const e = gap(v, p, path); if (e < d) { d = e; best = v; } }
      if (d > reach(p) && (c.via === 'bend' ? bent < BENDS : c.via ? echoes < ECHOES : volumes.length - echoes - bent < MOST)) { if (c.via === 'bend') bent++; else if (c.via) echoes++; volumes.push(best = { id: ++born, of: c.of, via: c.via, from: c.from, path, pathTo: path, at: p.slice(), to: p.slice(), wide: [0.2, 0.2, 0.2], spread: [0.2, 0.2, 0.2], loud: 0, goal: 0, sum: [0, 0, 0, 0, 0, 0, 0, 0] }); }
      if (best) { const s = best.sum; s[0] += c.w; s[7] += c.l; for (let j = 0; j < 3; j++) { s[1 + j] += p[j] * c.w; s[4 + j] += p[j] * p[j] * c.w; } }
    }
    for (const v of volumes) for (const o of volumes) if (o !== v && o.of === v.of && o.via === v.via && o.from === v.from && v.sum[0] >= o.sum[0] && o.sum[0] && gap(v, o.to, o.pathTo) < reach(v.to) * 0.55) { v.sum = v.sum.map((x, j) => x + o.sum[j]); o.sum = [0, 0, 0, 0, 0, 0, 0, 0]; }
    for (const v of volumes) { const s = v.sum; v.goal = s[0] / Math.max(counted, 1); if (s[0]) v.pathTo = s[7] / s[0]; if (s[0]) for (let j = 0; j < 3; j++) { v.to[j] = s[1 + j] / s[0]; v.spread[j] = Math.sqrt(Math.max(s[4 + j] / s[0] - v.to[j] ** 2, 0.01)); } }
  }
  ear.tools = { sounds, thrown, strength, beyond }; // for baking
  ear.cast = cast; ear.forget = () => { cells.clear(); counted = up = clear = near = far_ = 0; };
  return ear;
}
