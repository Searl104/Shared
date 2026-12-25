/* Playing it all: a voice to each volume, a ring of speakers for a baked field, the echoing halls, and single drops close by. What each thing sounds like is in sounds.js.
   One that reached us by a bounce goes through a second filter, set by what it bounced from.
   A volume already knows how loud it is where we stand, so distance is not counted again here. */
import { BOUNCE, KINDS } from './listening.js';
import { GRAINS, LOOK, RAIN, TUNES, drop, standIn, wash, water } from './sounds.js';
import { dulling } from './bending.js';
import { makeAmbience, shore } from './ambience.js';
import { DIRS, FIELD } from './probes.js';
const SEATS = 24, SOUND = 343; // metres a second
/* Who gets a voice, as [{ v, loud }]: each source seen straight, then its two loudest ways round a corner and its loudest reflections, three in all, then the loudest of each other kind straight and round a corner, and the loudest of the rest in what is left. The rain would otherwise drown out every faint reflection by taking all the seats.
   Whatever goes without lends its loudness to the loudest of its own kind that has one, so nothing goes missing. */
export function choose(volumes, seats = SEATS) {
  const list = [...volumes].sort((a, b) => (b.via === 'bend') - (a.via === 'bend') || b.loud - a.loud), own = new Map(), first = [], next = [], rest = [], kinds = new Set();
  for (const v of list) { if (v.from && !v.via) first.push(v); else if (v.from) { const n = own.get(v.from) ?? 0; own.set(v.from, n + 1); (n < (v.via === 'bend' ? 2 : 3) ? first : rest).push(v); } else { const plain = v.via ? v.of + '~' + (v.via === 'bend') : v.of; (kinds.has(plain) || v.via && v.via !== 'bend' ? rest : next).push(v); kinds.add(plain); } }
  next.sort((a, b) => b.loud - a.loud); rest.sort((a, b) => b.loud - a.loud); const all = [...first, ...next, ...rest], best = all.slice(0, seats).map(v => ({ v, loud: v.loud }));
  for (const v of all.slice(seats)) { const kin = best.filter(b => b.v.of === v.of && b.v.from === v.from), to = kin.find(b => b.v.via === v.via) ?? kin[0]; if (to) to.loud += v.loud; }
  return best;
}
export function makeVoices(world = null, area = null) { // these two only to find the water's edge
  let ctx = null, out = null, ready = false, seats = []; const loops = {}, again = {}; // again: a second take of each surface, so the speakers of a field do not all share one
  const buffer = d => { const b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); return b; }, filterOf = kind => RAIN.includes(kind) ? null : LOOK[kind]; // the rain is made whole; what is left of the stand-ins still wants its filter
  const breath = () => new Promise(r => setTimeout(r)); // lets the page draw between one sound and the next
  async function make() {
    for (const k of RAIN) { loops[k] = buffer(wash(k, ctx.sampleRate)); await breath(); if (FIELD.includes(k)) { again[k] = buffer(wash(k, ctx.sampleRate)); await breath(); } }
    loops.surf = buffer(standIn('surf', ctx.sampleRate).data); for (const k in TUNES) loops[k] = buffer(standIn(k, ctx.sampleRate).data); await breath();
    for (const k of GRAINS) { drops[k] = Array.from({ length: 18 }, (_, n) => { const b = buffer(drop(k, 4.2 + Math.floor(n / 6) * 0.7, ctx.sampleRate)); b.peak = b.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0); return b; }); await breath(); }
  }
  /* A baked field plays through twelve speakers standing about the head, fixed to the world, so a turn of the head is left to the browser's own ear model. Each has a loop of every kind, begun at its own moment. */
  let ring = null, halls = null; const sends = new Map();
  async function filtered(kind) { if (!filterOf(kind)) return loops[kind]; const b = loops[kind], [type, pitch, q] = LOOK[kind], off = new (window.OfflineAudioContext ?? window.webkitOfflineAudioContext)(1, b.length * 2, b.sampleRate), s = off.createBufferSource(), f = off.createBiquadFilter(); f.type = type; f.frequency.value = pitch; f.Q.value = q; s.buffer = b; s.loop = true; s.connect(f).connect(off.destination); s.start(); const twice = (await off.startRendering()).getChannelData(0), out = ctx.createBuffer(1, b.length, b.sampleRate); out.getChannelData(0).set(twice.subarray(b.length)); return out; } // the second time round, so the ends meet
  function echoes() {
    halls = [0.15, 1.2].map(last => { const rate = ctx.sampleRate, b = ctx.createBuffer(2, Math.ceil(rate * last * 1.1), rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0, sum = 0; for (let k = 0; k < d.length; k++) { const t = k / rate; low += (Math.random() * 2 - 1 - low) * (0.75 * Math.exp(-t / last * 1.5) + 0.12); d[k] = low * Math.exp(-6.9 * t / last) * Math.min(t / 0.015, 1); sum += d[k] * d[k]; } const even = 1 / Math.sqrt(sum); for (let k = 0; k < d.length; k++) d[k] *= even; } const hall = ctx.createConvolver(); hall.normalize = false; hall.buffer = b; const late = ctx.createDelay(0.1); late.delayTime.value = 0.02; late.connect(hall).connect(out); return { last, in: late }; }); // two echoing halls, one short and one long, each duller as it dies
  }
  let bed = null, building = false;
  async function build() { building = true;
    const ready = await Promise.all(FIELD.map(filtered)); ring = DIRS.map((d, n) => { const pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.rolloffFactor = 0; pan.connect(out); return { d, pan, gains: ready.map((one, k) => { const b = n % 2 && again[FIELD[k]] || one; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(pan); s.start(0, (n * 0.382 + k * 0.11) % 1 * b.duration); return g; }) }; });
  }
  function linger(tails, stretch) {
    for (const [s, o] of sends) if (!tails.some(t => t.from === s)) o.gains.forEach(g => set(g.gain, 0));
    for (const t of tails) { let o = sends.get(t.from); if (!o) { const s = ctx.createBufferSource(), at = ctx.currentTime + 0.05; s.buffer = loops[t.from.of]; s.loop = true; s.start(at, at % s.buffer.duration); sends.set(t.from, o = { gains: halls.map(h => { const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(h.in); return g; }) }); }
      const long = Math.min(Math.max(Math.log(t.last * Math.max(stretch, 1) / halls[0].last) / Math.log(halls[1].last / halls[0].last), 0), 1); [1 - long, long].forEach((share, k) => set(o.gains[k].gain, Math.min(Math.sqrt(t.loud * share) * 2.4, 2))); }
  }
  /* Single drops. Each kind has a set of them made beforehand, and a few speakers take turns, as a drop is over in a few hundredths of a second. */
  let posts = null, turn = 0; const drops = {};
  function rainOne({ kind, at, size, loud, wait, far }) {
    if (!api.on || !drops[kind]) return; const o = posts[turn = (turn + 1) % posts.length], set = drops[kind], s = ctx.createBufferSource(), g = ctx.createGain(), when = ctx.currentTime + 0.01 + wait + far / SOUND; s.buffer = set[Math.min(Math.floor((size - 4) / 2 * 3 + Math.random() * 0.999) * 6, set.length - 6) + Math.floor(Math.random() * 6)];
    [o.positionX, o.positionY, o.positionZ].forEach((p, k) => p.setValueAtTime(at[k], when)); g.gain.value = Math.min(Math.sqrt(loud) * 2.4, 0.5 / s.buffer.peak); s.connect(g).connect(o); s.start(when); s.onended = () => g.disconnect(); api.fallen++;
  }
  const seat = () => { const filter = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter(), gain = ctx.createGain(), wide = ctx.createGain(), aimed = ctx.createGain(), pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; gain.gain.value = 0; dull.type = 'lowpass'; dull.Q.value = 0.3; filter.connect(dull).connect(gain); gain.connect(wide).connect(out); gain.connect(aimed).connect(pan).connect(out); return { filter, dull, gain, wide, aimed, pan, id: 0, source: null, quiet: 0 }; };
  const set = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.06);
  const api = { fallen: 0, drop: rainOne, get on() { return ready && ctx?.state === 'running'; }, get playing() { return seats.filter(s => s.id).length; },
    async start() { // must be called from a tap
      if (!ctx) { try { navigator.audioSession.type = 'playback'; } catch { /* only some phones have it: heard even when set to silent */ } ctx = new (window.AudioContext ?? window.webkitAudioContext)(); const guard = ctx.createDynamicsCompressor(); guard.threshold && Object.entries({ threshold: -9, knee: 6, ratio: 14, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { guard[k].value = v; }); guard.connect(ctx.destination); out = ctx.createGain(); out.gain.value = 0.6; out.connect(guard); /* only catches peaks: set any lower it would iron out the swells */ ctx.resume(); await make(); // begun within the tap, as phones insist
        seats = Array.from({ length: SEATS }, seat); ready = true;
        const beside = ctx.createGain(); beside.gain.value = 0.65; beside.connect(ctx.destination); // past the limiter, or every tick would make the rain duck
        posts = Array.from({ length: 14 }, () => { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; p.connect(beside); return p; }); echoes(); bed = makeAmbience(ctx, out, { ...Object.fromEntries(RAIN.map(k => [k, [loops[k], again[k]].filter(Boolean)])), roll: [buffer(water('roll', ctx.sampleRate))], foam: [buffer(water('foam', ctx.sampleRate))] }, world ? shore(world, area) : []); }
      await ctx.resume();
    }, stop: () => ctx?.suspend(),
    /* A source's reflections come later than its straight sound by as much farther as they have come; stretch: how many times over, to make a small room sound large (0 for no delay).
       A delay never slides, as that would bend the pitch, and the paths are averages that waver. It is held until it is plainly out of date, and then the sound fades over to a second copy at the new one. */
    get lines() { return seats.filter(s => s.id).map(s => ({ of: s.of, via: s.via, late: s.late, gain: s.gain.gain.value })); },
    get bed() { return bed; }, get field() { return ring ? ring.reduce((a, o) => a + o.gains.reduce((x, g) => x + g.gain.value ** 2, 0), 0) : 0; }, get tails() { return [...sends].map(([s, o]) => s.of + ' ' + o.gains.map(g => g.gain.value.toFixed(3)).join('+')); },
    /* field, tails: a probe ear's, if there is one. ambient: how loud each kind of rain and surf is here, [{ of, loud, way }], to be played as one bed and not from its places. */
    play(volumes, head, yaw, stretch = 1, field = null, tails = [], ambient = null, dt = 0) { // yaw: which way we face, 0 toward -z
      if (!api.on) return;
      const L = ctx.listener, now = ctx.currentTime, f = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      if (L.positionX) { [L.positionX, L.positionY, L.positionZ].forEach((p, k) => set(p, head[k])); [L.forwardX, L.forwardY, L.forwardZ].forEach((p, k) => set(p, f[k])); } else { L.setPosition(...head); L.setOrientation(...f, 0, 1, 0); }
      bed?.play(ambient, head, dt); if (field && !building) build().catch(e => console.warn('No probes to hear.', e)); // seventy loops, so only once asked for
      if (ring) { ring.forEach((o, n) => { [o.pan.positionX, o.pan.positionY, o.pan.positionZ].forEach((p, k) => set(p, head[k] + o.d[k] * 2)); o.gains.forEach((g, k) => set(g.gain, field ? Math.min(Math.sqrt(field[k * DIRS.length + n]) * 2.4, 2) : 0)); }); }
      linger(tails, stretch);
      const best = choose(volumes.filter(v => v.layer !== 'field'));
      for (const s of seats) if (s.id && !best.some(b => b.v.id === s.id)) { set(s.gain.gain, 0); s.id = 0; s.quiet = now + 0.35; }
      for (const { v, loud } of best) {
        let s = seats.find(s => s.id === v.id); const late = v.from && v.via ? Math.min(Math.max(v.path - Math.hypot(...v.from.at.map((x, k) => x - head[k])), 0) * stretch / SOUND, 1.9) : 0;
        if (!s) { s = seats.find(s => !s.id && s.quiet < now); if (!s) continue; s.id = v.id; s.source?.stop(); const [type, pitch, q] = filterOf(v.of) ?? ['lowpass', 18000, 0.3]; s.filter.type = type; s.filter.frequency.value = pitch; s.filter.Q.value = q; s.dull.type = v.via === 'bend' ? 'highshelf' : 'lowpass'; s.dull.frequency.value = v.via === 'bend' ? KINDS[v.of].pitch * 2 : v.via ? BOUNCE[v.via].above : 20000; s.dull.gain.value = v.via === 'bend' ? dulling(v.extra, KINDS[v.of].pitch) : 0; s.source = ctx.createBufferSource(); s.source.buffer = loops[v.of]; s.source.loop = true; s.taps?.forEach(t => t.fade.disconnect()); s.taps = [1, 0].map(open => { const line = ctx.createDelay(2), fade = ctx.createGain(); line.delayTime.value = late; fade.gain.value = open; s.source.connect(line).connect(fade).connect(s.filter); return { line, fade }; }); s.late = late; s.held = now; s.of = v.of; s.via = v.via; const at = now + 0.05; s.source.start(at, (v.from ? at : v.id * 0.77) % loops[v.of].duration); s.fresh = true; } // a source and its reflections keep time with one another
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
