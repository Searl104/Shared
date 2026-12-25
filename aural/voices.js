/* Stand-in voices, only good enough to hear where things are: a loop of plain noise to each volume, coloured by its kind. Stage two replaces these with sounds made from the physics of each.
   One that reached us by a bounce goes through a second filter, set by what it bounced from.
   A volume already knows how loud it is where we stand, so distance is not counted again here. */
import { BOUNCE, KINDS } from './listening.js';
import { dulling } from './bending.js';
import { DIRS, FIELD } from './probes.js';
const LOOK = { stone: ['highpass', 2600, 0.7, 260], leaves: ['bandpass', 1700, 0.8, 420], sand: ['lowpass', 900, 0.5, 900], water: ['bandpass', 1100, 1.6, 150], surf: ['lowpass', 520, 0.4, 0], roof: ['bandpass', 420, 1.2, 120], air: ['highpass', 3800, 0.5, 1200] }; // filter, its pitch, its sharpness, drops a second (0: a steady wash)
const SEATS = 24, SOUND = 343; // metres a second
// The sources' own stand-ins: each fills d, a loop of T seconds, by adding notes: hum(start, length, pitch at a share of the way through, loudness likewise).
const TUNES = {
  fire: [6, (d, rate, hum, T) => { for (let k = 0, low = 0; k < d.length; k++) { low += ((Math.random() * 2 - 1) - low) * 0.02; d[k] = low * 0.5; } for (let n = 0; n < 9 * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.1 + Math.random() ** 4; for (; a > 0.004; a *= 0.985, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; } }],
  chime: [11, (d, rate, hum, T) => { for (let n = 0; n < 13; n++) { const f = [784, 880, 1047, 1175, 1397][n * 3 % 5], t = Math.random() * T, a = 0.3 + Math.random() * 0.5; for (const [m, b] of [[1, 1], [2.76, 0.5], [5.4, 0.2]]) hum(t, 2.6 / m ** 0.5, () => f * m, s => a * b * Math.exp(-s * 6)); } }],
  frog: [5, (d, rate, hum) => { for (const t of [0.2, 0.75, 2.9]) for (let k = 0; k < 9; k++) hum(t + k * 0.034, 0.03, s => 520 - 60 * s, s => Math.sin(s * Math.PI) * (0.4 + k * 0.07)); }],
  bird: [7, (d, rate, hum) => { for (const [t, m] of [[0.3, 4], [2.1, 6], [4.6, 3]]) for (let k = 0; k < m; k++) hum(t + k * 0.17, 0.11, s => 2700 + 1300 * Math.sin(s * 3 + k), s => Math.sin(s * Math.PI) * 0.7); }] };
/* Who gets a voice, as [{ v, loud }]: each source seen straight, then its two loudest ways round a corner and its loudest reflections, three in all, then the loudest of each other kind straight and round a corner, and the loudest of the rest in what is left. The rain would otherwise drown out every faint reflection by taking all the seats.
   Whatever goes without lends its loudness to the loudest of its own kind that has one, so nothing goes missing. */
export function choose(volumes, seats = SEATS) {
  const list = [...volumes].sort((a, b) => (b.via === 'bend') - (a.via === 'bend') || b.loud - a.loud), own = new Map(), first = [], next = [], rest = [], kinds = new Set();
  for (const v of list) { if (v.from && !v.via) first.push(v); else if (v.from) { const n = own.get(v.from) ?? 0; own.set(v.from, n + 1); (n < (v.via === 'bend' ? 2 : 3) ? first : rest).push(v); } else { const plain = v.via ? v.of + '~' + (v.via === 'bend') : v.of; (kinds.has(plain) || v.via && v.via !== 'bend' ? rest : next).push(v); kinds.add(plain); } }
  next.sort((a, b) => b.loud - a.loud); rest.sort((a, b) => b.loud - a.loud); const all = [...first, ...next, ...rest], best = all.slice(0, seats).map(v => ({ v, loud: v.loud }));
  for (const v of all.slice(seats)) { const kin = best.filter(b => b.v.of === v.of && b.v.from === v.from), to = kin.find(b => b.v.via === v.via) ?? kin[0]; if (to) to.loud += v.loud; }
  return best;
}
export function makeVoices() {
  let ctx = null, out = null, seats = []; const loops = {};
  function even(b, level) { const d = b.getChannelData(0); let sum = 0; for (const v of d) sum += v * v; level /= Math.sqrt(sum / d.length); for (let k = 0; k < d.length; k++) d[k] *= level; return b; }
  function tune(kind) {
    const rate = ctx.sampleRate, [T, fill] = TUNES[kind], b = ctx.createBuffer(1, rate * T, rate), d = b.getChannelData(0);
    fill(d, rate, (t, long, pitch, loud) => { const n = Math.floor(long * rate), from = Math.floor(t * rate); for (let k = 0, turn = 0; k < n; k++) { turn += pitch(k / n) / rate; d[(from + k) % d.length] += Math.sin(turn * 2 * Math.PI) * loud(k / n) * Math.min(k / 60, 1); } }, T); return even(b, 0.12);
  }
  function loop(kind) { // a few seconds of drops, or of wash that swells and sinks
    const rate = ctx.sampleRate, T = kind === 'surf' ? 8 : 3, b = ctx.createBuffer(1, rate * T, rate), d = b.getChannelData(0), many = LOOK[kind][3];
    if (!many) for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.sin(k / d.length * Math.PI) ** 4);
    else for (let n = 0; n < many * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.15 + Math.random() ** 3; const fall = Math.exp(-1 / (rate * (kind === 'roof' ? 0.012 : 0.0035))); for (; a > 0.004; a *= fall, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; }
    return even(b, 0.12);
  }
  /* A baked field plays through twelve speakers standing about the head, fixed to the world, so a turn of the head is left to the browser's own ear model. Each has a loop of every kind, begun at its own moment. */
  let ring = null, halls = null; const sends = new Map();
  async function filtered(kind) { const b = loops[kind], [type, pitch, q] = LOOK[kind], off = new (window.OfflineAudioContext ?? window.webkitOfflineAudioContext)(1, b.length * 2, b.sampleRate), s = off.createBufferSource(), f = off.createBiquadFilter(); f.type = type; f.frequency.value = pitch; f.Q.value = q; s.buffer = b; s.loop = true; s.connect(f).connect(off.destination); s.start(); const twice = (await off.startRendering()).getChannelData(0), out = ctx.createBuffer(1, b.length, b.sampleRate); out.getChannelData(0).set(twice.subarray(b.length)); return out; } // the second time round, so the ends meet
  async function build() {
    const ready = await Promise.all(FIELD.map(filtered)); ring = DIRS.map((d, n) => { const pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.rolloffFactor = 0; pan.connect(out); return { d, pan, gains: ready.map((b, k) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(pan); s.start(0, (n * 0.37 + k * 0.11) % 1 * b.duration); return g; }) }; });
    halls = [0.15, 1.2].map(last => { const rate = ctx.sampleRate, b = ctx.createBuffer(2, Math.ceil(rate * last * 1.1), rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0, sum = 0; for (let k = 0; k < d.length; k++) { const t = k / rate; low += (Math.random() * 2 - 1 - low) * (0.75 * Math.exp(-t / last * 1.5) + 0.12); d[k] = low * Math.exp(-6.9 * t / last) * Math.min(t / 0.015, 1); sum += d[k] * d[k]; } const even = 1 / Math.sqrt(sum); for (let k = 0; k < d.length; k++) d[k] *= even; } const hall = ctx.createConvolver(); hall.normalize = false; hall.buffer = b; const late = ctx.createDelay(0.1); late.delayTime.value = 0.02; late.connect(hall).connect(out); return { last, in: late }; }); // two echoing halls, one short and one long, each duller as it dies
  }
  function linger(tails, stretch) {
    for (const [s, o] of sends) if (!tails.some(t => t.from === s)) o.gains.forEach(g => set(g.gain, 0));
    for (const t of tails) { let o = sends.get(t.from); if (!o) { const s = ctx.createBufferSource(), at = ctx.currentTime + 0.05; s.buffer = loops[t.from.of]; s.loop = true; s.start(at, at % s.buffer.duration); sends.set(t.from, o = { gains: halls.map(h => { const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(h.in); return g; }) }); }
      const long = Math.min(Math.max(Math.log(t.last * Math.max(stretch, 1) / halls[0].last) / Math.log(halls[1].last / halls[0].last), 0), 1); [1 - long, long].forEach((share, k) => set(o.gains[k].gain, Math.min(Math.sqrt(t.loud * share) * 2.4, 2))); }
  }
  const seat = () => { const filter = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter(), gain = ctx.createGain(), wide = ctx.createGain(), aimed = ctx.createGain(), pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; gain.gain.value = 0; dull.type = 'lowpass'; dull.Q.value = 0.3; filter.connect(dull).connect(gain); gain.connect(wide).connect(out); gain.connect(aimed).connect(pan).connect(out); return { filter, dull, gain, wide, aimed, pan, id: 0, source: null, quiet: 0 }; };
  const set = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.06);
  const api = { get on() { return ctx?.state === 'running'; }, get playing() { return seats.filter(s => s.id).length; },
    async start() { // must be called from a tap
      if (!ctx) { try { navigator.audioSession.type = 'playback'; } catch { /* only some phones have it: heard even when set to silent */ } ctx = new (window.AudioContext ?? window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); for (const k in LOOK) loops[k] = loop(k); for (const k in TUNES) loops[k] = tune(k); seats = Array.from({ length: SEATS }, seat); build().catch(e => console.warn('No probes to hear.', e)); }
      await ctx.resume();
    }, stop: () => ctx?.suspend(),
    /* A source's reflections come later than its straight sound by as much farther as they have come; stretch: how many times over, to make a small room sound large (0 for no delay).
       A delay never slides, as that would bend the pitch, and the paths are averages that waver. It is held until it is plainly out of date, and then the sound fades over to a second copy at the new one. */
    get lines() { return seats.filter(s => s.id).map(s => ({ of: s.of, via: s.via, late: s.late, gain: s.gain.gain.value })); },
    get field() { return ring ? ring.reduce((a, o) => a + o.gains.reduce((x, g) => x + g.gain.value ** 2, 0), 0) : 0; }, get tails() { return [...sends].map(([s, o]) => s.of + ' ' + o.gains.map(g => g.gain.value.toFixed(3)).join('+')); },
    /* field, tails: a probe ear's, if there is one */
    play(volumes, head, yaw, stretch = 1, field = null, tails = []) { // yaw: which way we face, 0 toward -z
      if (!api.on) return;
      const L = ctx.listener, now = ctx.currentTime, f = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      if (L.positionX) { [L.positionX, L.positionY, L.positionZ].forEach((p, k) => set(p, head[k])); [L.forwardX, L.forwardY, L.forwardZ].forEach((p, k) => set(p, f[k])); } else { L.setPosition(...head); L.setOrientation(...f, 0, 1, 0); }
      if (ring) { ring.forEach((o, n) => { [o.pan.positionX, o.pan.positionY, o.pan.positionZ].forEach((p, k) => set(p, head[k] + o.d[k] * 2)); o.gains.forEach((g, k) => set(g.gain, field ? Math.min(Math.sqrt(field[k * DIRS.length + n]) * 2.4, 2) : 0)); }); linger(tails, stretch); }
      const best = choose(volumes.filter(v => v.layer !== 'field'));
      for (const s of seats) if (s.id && !best.some(b => b.v.id === s.id)) { set(s.gain.gain, 0); s.id = 0; s.quiet = now + 0.35; }
      for (const { v, loud } of best) {
        let s = seats.find(s => s.id === v.id); const late = v.from && v.via ? Math.min(Math.max(v.path - Math.hypot(...v.from.at.map((x, k) => x - head[k])), 0) * stretch / SOUND, 1.9) : 0;
        if (!s) { s = seats.find(s => !s.id && s.quiet < now); if (!s) continue; s.id = v.id; s.source?.stop(); const [type, pitch, q] = LOOK[v.of] ?? ['lowpass', 18000, 0.3]; s.filter.type = type; s.filter.frequency.value = pitch; s.filter.Q.value = q; s.dull.type = v.via === 'bend' ? 'highshelf' : 'lowpass'; s.dull.frequency.value = v.via === 'bend' ? KINDS[v.of].pitch * 2 : v.via ? BOUNCE[v.via].above : 20000; s.dull.gain.value = v.via === 'bend' ? dulling(v.extra, KINDS[v.of].pitch) : 0; s.source = ctx.createBufferSource(); s.source.buffer = loops[v.of]; s.source.loop = true; s.taps?.forEach(t => t.fade.disconnect()); s.taps = [1, 0].map(open => { const line = ctx.createDelay(2), fade = ctx.createGain(); line.delayTime.value = late; fade.gain.value = open; s.source.connect(line).connect(fade).connect(s.filter); return { line, fade }; }); s.late = late; s.held = now; s.of = v.of; s.via = v.via; const at = now + 0.05; s.source.start(at, (v.from ? at : v.id * 0.77) % loops[v.of].duration); s.fresh = true; } // a source and its reflections keep time with one another
        if (Math.abs(late - s.late) > 0.003 + s.late * 0.1 && now - s.held > 0.35) { // the silent copy takes the new delay, and they trade places
          s.late = late; s.held = now; s.taps.reverse(); s.taps[0].line.delayTime.setValueAtTime(late, now); s.taps[0].fade.gain.setTargetAtTime(1, now + 0.01, 0.04); s.taps[1].fade.gain.setTargetAtTime(0, now + 0.01, 0.04);
        }
        if (v.via === 'bend' && !s.fresh) set(s.dull.gain, dulling(v.extra, KINDS[v.of].pitch)); // the longer the way round, the duller
        const d = v.at.map((x, k) => x - head[k]), far = Math.hypot(...d), round = Math.min((v.span ?? Math.hypot(...v.wide)) / Math.max(far, 0.1), 1) * 0.7; // one that is all about us comes from no one side
        [s.pan.positionX, s.pan.positionY, s.pan.positionZ].forEach((p, k) => s.fresh ? p.value = v.at[k] : set(p, v.at[k])); s.fresh = false;
        set(s.gain.gain, Math.min(Math.sqrt(loud) * 2.4, 2)); set(s.wide.gain, round * 0.7); set(s.aimed.gain, 1 - round);
      }
    } };
  return api;
}
