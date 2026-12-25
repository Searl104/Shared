/* The weather: rain and surf as one slow, breathing bed, not as things placed one by one.
   Rain is a long layer to each kind of surface in earshot. The probes say how much of each there is and which way it mostly lies, and that flavours the tone. The layers swell and sink, brighten and dull, and wander about the head, none in step with another.
   Surf rolls in at the water's edge, at the stretch nearest the listener and to either side of it. The farther off, the more it gives way to a wide, even wash. */
const TAU = 2 * Math.PI, sway = (t, seed, slow) => (Math.sin(t / slow * TAU + seed * 2.4) + Math.sin(t / slow * 0.618 * TAU + seed * 5.1) * 0.7 + Math.sin(t / slow * 1.41 * TAU + seed * 3.7) * 0.4) / 2.1; // wanders between -1 and 1 and never quite repeats
const soft = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
/* A stretch of shore, p of the way through a wave of size `big`: how much roll and how much foam, 0 to 1. The wave gathers, breaks, and its foam runs up and drains away. */
export function wave(p, big = 1) { return { roll: big * (0.18 + 0.82 * soft(0, 0.34, p) * (1 - soft(0.36, 0.85, p))), foam: big * (0.06 + 0.94 * soft(0.26, 0.42, p) * (1 - soft(0.45, 1, p)) ** 1.4) }; }
/* Points along the water's edge, about a metre apart, wherever the land goes under. */
export function shore(world, area, step = 1) { const list = []; for (let x = area.west; x <= area.east; x += step) for (let z = area.north; z < area.south; z += step) for (const [u, w] of [[step, 0], [0, step]]) { const a = world.land(x, z) - world.sea, b = world.land(x + u, z + w) - world.sea; if (a > 0 !== b > 0) { const s = a / (a - b); list.push([x + u * s, world.sea, z + w * s]); } } return list; }

const alone = (spot, n, t) => t / (8.5 + 1.7 * n % 3) + n * 0.37;
/* beat(spot, n, t): how many waves have come in at a spot by now, to keep time with foam that is drawn; the fullest of the run-up is at 0.45 of each.
   takes: { kind: [buffer, another] } for the rain, and roll and foam. edge: from shore(). */
export function makeAmbience(ctx, out, takes, edge, beat = alone) {
  const all = ctx.createGain(); all.gain.value = 0; all.connect(out); let time = 0;
  const set = (p, v, slow = 0.25) => p.setTargetAtTime(v, ctx.currentTime, slow);
  const run = (b, into, from) => { const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = b; s.loop = true; g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 9000; s.connect(f).connect(g).connect(into); s.start(0, from * b.duration); return { gain: g.gain, tone: f.frequency }; };
  const seat = () => { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; p.connect(all); return p; };
  const face = (p, head, angle, up, slow = 0.25) => { set(p.positionX, head[0] + Math.sin(angle) * 3, slow); set(p.positionY, head[1] + up, slow); set(p.positionZ, head[2] - Math.cos(angle) * 3, slow); };
  const rain = ['stone', 'leaves', 'sand', 'water', 'roof', 'air'].map((of, n) => ({ of, n, sides: [0, 1].map(k => { const at = seat(); return { at, ...run(takes[of][k] ?? takes[of][0], at, k * 0.47 + n * 0.13) }; }) }));
  const stretches = [0, 1, 2].map(n => { const at = seat(); return { at, n, spot: null, roll: run(takes.roll[0], at, n * 0.31), foam: run(takes.foam[0], at, n * 0.29 + 0.1) }; });
  const wash = [0, 1].map(k => { const at = seat(); return { at, roll: run(takes.roll[0], at, k * 0.5 + 0.15), foam: run(takes.foam[0], at, k * 0.5 + 0.2) }; });
  const api = { spots: [], level: {},
    /* heard: [{ of, loud, way }], how loud each kind is here and which way it lies, a short `way` meaning all round; or null for silence. */
    play(heard, head, dt) {
      set(all.gain, heard ? 1 : 0, 0.15); if (!heard) { api.spots = []; return; } time += dt;
      const of = k => heard.find(v => v.of === k), wet = heard.reduce((a, v) => a + (v.of === 'surf' ? 0 : v.loud), 0), gust = sway(time, 1, 21);
      for (const l of rain) { // a gust passes over the layers one after another, so the rain seems to turn about you
        const v = of(l.of), loud = l.of === 'air' ? wet * 0.12 : v?.loud ?? 0, way = v?.way ?? [0, 0, 0], sure = Math.min(Math.hypot(way[0], way[2]) * 1.6, 1), breath = 0.6 * sway(time - l.n * 1.3, 1, 21) + 0.4 * sway(time, l.n + 2, 11 + l.n * 1.7);
        const aim = (sure > 0.03 ? Math.atan2(way[0], -way[2]) : 0) + sway(time, l.n + 9, 47 + l.n * 5) * (0.35 + 1.4 * (1 - sure)), wide = 1.75 - 1.1 * sure; api.level[l.of] = Math.min(Math.sqrt(loud / 2) * 1.2, 0.8) * 10 ** ((breath * 4.5 + gust * 3.5) / 20);
        l.sides.forEach((s, k) => { set(s.gain, api.level[l.of] * (1 + (k ? 0.2 : -0.2) * sway(time, l.n + 20, 17)), 0.4); set(s.tone, 6500 * 2 ** (breath * 0.7 + gust * 0.25), 0.6); face(s.at, head, aim + (k ? wide : -wide), l.of === 'roof' ? 2.5 : l.of === 'air' ? 1.5 : -0.4, 0.5); });
      }
      const loud = of('surf')?.loud ?? 0, full = Math.min(Math.sqrt(loud) * 2.4, 2); api.spots = []; if (!edge.length) return;
      const dist = edge.map(p => Math.hypot(p[0] - head[0], p[2] - head[2])), near = dist.indexOf(Math.min(...dist)), far = dist[near], close = 1 / (1 + (far / 7) ** 2), to = Math.atan2(edge[near][0] - head[0], head[2] - edge[near][2]);
      const goals = [[...edge[near], 1], [0, 0, 0, 0], [0, 0, 0, 0]]; edge.forEach((p, k) => { const off = Math.sin(Math.atan2(p[0] - head[0], head[2] - p[2]) - to), w = Math.abs(off) / dist[k], g = goals[off < 0 ? 1 : 2]; if (dist[k] > far + 0.5) { g[0] += p[0] * w; g[1] += p[1] * w; g[2] += p[2] * w; g[3] += w; } });
      for (const s of stretches) { // each stretch slides along the shore as you walk, never jumps
        const g = goals[s.n], goal = g[3] ? g.slice(0, 3).map(v => v / g[3]) : edge[near]; s.spot ??= goal; s.spot = s.spot.map((v, k) => v + (goal[k] - v) * (1 - Math.exp(-dt * 1.5))); const at = beat(s.spot, s.n, time), which = Math.floor(at), w = wave(at - which, 0.6 + 0.4 * Math.abs(Math.sin(which * 12.9898 + s.n * 4.1))), part = full * Math.sqrt(close) * (s.n ? 0.5 : 0.75);
        set(s.roll.gain, part * w.roll, 0.12); set(s.foam.gain, part * w.foam * 0.8, 0.12); set(s.roll.tone, 350 + 2600 * w.roll ** 2 * close, 0.15); set(s.foam.tone, 2500 + 7000 * close, 0.4); face(s.at, head, Math.atan2(s.spot[0] - head[0], head[2] - s.spot[2]), -Math.min(3 / Math.max(far, 0.5), 1.5), 0.15); api.spots.push({ at: s.spot, foam: w.foam });
      }
      wash.forEach((s, k) => { const slow = sway(time, 30 + k, 19), part = full * Math.sqrt((1 - close * 0.75) / 2); set(s.roll.gain, part * 0.5 * (1 + 0.25 * slow), 0.6); set(s.foam.gain, part * 0.22 * (1 + 0.3 * sway(time, 40 + k, 13)), 0.6); set(s.roll.tone, 420 + 120 * slow, 0.6); set(s.foam.tone, 2200 + 500 * slow, 0.6); face(s.at, head, to + (k ? 1 : -1) * (0.9 + 0.3 * slow), 0, 0.5); });
      api.level.edge = full * Math.sqrt(close); api.level.wash = full * Math.sqrt(1 - close * 0.75);
    } };
  return api;
}
