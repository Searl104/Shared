/* Project Aural, stage one: how the world is heard. No drawing and no sound in here, only the listening, so it can move to the island as it is.

   A world is { land(x, z) height, matter(x, z) what the ground is made of, sea: height of the water, things: [...] }, in metres.
   A thing is { box: [x0, y0, z0, x1, y1, z1], of } or { post: [x, z, radius, low, top], of }, and may be a `roof`. The island's walking shapes are posts already.

   Each frame a few rays leave the head, spread evenly. What a ray meets tells us whether something sounds there: rain on anything open to the sky, surf in the shallows, rain drumming on a roof above us.
   Rays thin out with distance just as loudness does, so counting them measures how loud each surface is where we stand, and whatever is behind a wall goes unheard by itself.
   Nearby sounding spots of one kind are gathered into volumes: a place, a width and a loudness. Those are what a voice will be given to. */
export const KINDS = {
  stone: { name: 'Rain on stone', color: 0x9db4f2, loud: 1 }, leaves: { name: 'Rain on leaves', color: 0x86d06a, loud: 0.7 }, sand: { name: 'Rain on sand', color: 0xf0c987, loud: 0.35 },
  water: { name: 'Rain on water', color: 0x4cc3df, loud: 0.8 }, surf: { name: 'Surf', color: 0xffffff, loud: 2.2 }, roof: { name: 'Rain on the roof', color: 0xd59bf0, loud: 0.45 } };
const SHALLOW = 0.45, CELL = 0.8, MEMORY = 1.4, MOST = 24; // metres deep; metres; seconds; volumes

export function makeEar(world) {
  const cells = new Map(), volumes = [], ear = { volumes, open: 1, walls: null, rays: 0 };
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
    if (hit.normal[1] < -0.5) return hit.thing?.roof ? 'roof' : null;
    if (hit.of === 'water' && hit.deep < SHALLOW) return 'surf';
    if (hit.normal[1] < 0.5) return null; // rain runs past a wall
    return cast([hit.at[0], hit.at[1] + 0.02, hit.at[2]], UP, 40, hit.thing) ? null : hit.of; // something overhead keeps it dry
  }
  const part = v => v - Math.floor(v);
  /* Listen from `head` for dt seconds with `many` rays. tell(hit or null, direction, kind) hears of each one. */
  ear.listen = (head, dt, many, tell) => {
    const fade = Math.exp(-dt / MEMORY); for (const [key, c] of cells) { c.w *= fade; c.x *= fade; c.y *= fade; c.z *= fade; if (c.w < 0.02) cells.delete(key); }
    counted *= fade; up *= fade; clear *= fade; near *= fade; far_ *= fade;
    for (let k = 0; k < many; k++) {
      n = (n + 1) % 1e6; const y = 1 - 2 * part(n * 0.7548776662), a = 2 * Math.PI * part(n * 0.5698402910), r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], hit = cast(head, d), kind = hit && sounds(hit);
      counted++; if (y > 0.1) { up++; if (!hit) clear++; } if (hit && Math.abs(hit.normal[1]) < 0.5) { near++; far_ += hit.far; }
      if (kind) {
        const w = KINDS[kind].loud / Math.max(Math.abs(d[0] * hit.normal[0] + d[1] * hit.normal[1] + d[2] * hit.normal[2]), 0.12), p = hit.at, key = kind + Math.floor(p[0] / CELL) + ',' + Math.floor(p[1] / CELL) + ',' + Math.floor(p[2] / CELL);
        let c = cells.get(key); if (!c) cells.set(key, c = { of: kind, w: 0, x: 0, y: 0, z: 0 }); c.w += w; c.x += p[0] * w; c.y += p[1] * w; c.z += p[2] * w;
      }
      tell?.(hit, d, kind);
    }
    ear.rays = many; ear.open = up ? clear / up : 1; ear.walls = near > 3 ? far_ / near : null;
    since += dt; if (since > 0.1) { since = 0; gather(head); }
    const k = 1 - Math.exp(-dt * 5);
    for (let i = volumes.length - 1; i >= 0; i--) { const v = volumes[i]; v.loud += (v.goal - v.loud) * k; for (let j = 0; j < 3; j++) { v.at[j] += (v.to[j] - v.at[j]) * k; v.wide[j] += (v.spread[j] - v.wide[j]) * k; } if (!v.goal && v.loud < 2e-4) volumes.splice(i, 1); }
  };
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function gather(head) { // every spot joins the volume of its kind close by; the farther off, the wider a volume may be, as the ear can't tell them apart
    const list = [...cells.values()].sort((a, b) => b.w - a.w), reach = p => 2 + 0.55 * apart(p, head);
    for (const v of volumes) v.sum = [0, 0, 0, 0, 0, 0, 0];
    for (const c of list) {
      const p = [c.x / c.w, c.y / c.w, c.z / c.w]; let best = null, d = Infinity; for (const v of volumes) if (v.of === c.of) { const e = apart(v.to, p); if (e < d) { d = e; best = v; } }
      if (d > reach(p) && volumes.length < MOST) volumes.push(best = { id: ++born, of: c.of, at: p.slice(), to: p.slice(), wide: [0.2, 0.2, 0.2], spread: [0.2, 0.2, 0.2], loud: 0, goal: 0, sum: [0, 0, 0, 0, 0, 0, 0] });
      if (best) { const s = best.sum; s[0] += c.w; for (let j = 0; j < 3; j++) { s[1 + j] += p[j] * c.w; s[4 + j] += p[j] * p[j] * c.w; } }
    }
    for (const v of volumes) for (const o of volumes) if (o !== v && o.of === v.of && v.sum[0] >= o.sum[0] && o.sum[0] && apart(v.to, o.to) < reach(v.to) * 0.55) { v.sum = v.sum.map((x, j) => x + o.sum[j]); o.sum = [0, 0, 0, 0, 0, 0, 0]; }
    for (const v of volumes) { const s = v.sum; v.goal = s[0] / Math.max(counted, 1); if (s[0]) for (let j = 0; j < 3; j++) { v.to[j] = s[1 + j] / s[0]; v.spread[j] = Math.sqrt(Math.max(s[4 + j] / s[0] - v.to[j] ** 2, 0.01)); } }
  }
  ear.cast = cast; ear.forget = () => { cells.clear(); counted = up = clear = near = far_ = 0; };
  return ear;
}
