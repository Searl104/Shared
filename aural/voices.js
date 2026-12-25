/* Stand-in voices, only good enough to hear where things are: a loop of plain noise to each volume, coloured by its kind. Stage two replaces these with sounds made from the physics of each.
   One that reached us by a bounce goes through a second filter, set by what it bounced from.
   A volume already knows how loud it is where we stand, so distance is not counted again here. */
import { BOUNCE } from './listening.js';
const LOOK = { stone: ['highpass', 2600, 0.7, 260], leaves: ['bandpass', 1700, 0.8, 420], sand: ['lowpass', 900, 0.5, 900], water: ['bandpass', 1100, 1.6, 150], surf: ['lowpass', 520, 0.4, 0], roof: ['bandpass', 420, 1.2, 120] }; // filter, its pitch, its sharpness, drops a second (0: a steady wash)
const SEATS = 16;
export function makeVoices() {
  let ctx = null, out = null, seats = []; const loops = {};
  function loop(kind) { // a few seconds of drops, or of wash that swells and sinks
    const rate = ctx.sampleRate, T = kind === 'surf' ? 8 : 3, b = ctx.createBuffer(1, rate * T, rate), d = b.getChannelData(0), many = LOOK[kind][3];
    if (!many) for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.sin(k / d.length * Math.PI) ** 4);
    else for (let n = 0; n < many * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.15 + Math.random() ** 3; const fall = Math.exp(-1 / (rate * (kind === 'roof' ? 0.012 : 0.0035))); for (; a > 0.004; a *= fall, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; }
    let sum = 0; for (const v of d) sum += v * v; const even = 0.12 / Math.sqrt(sum / d.length); for (let k = 0; k < d.length; k++) d[k] *= even; return b;
  }
  const seat = () => { const filter = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter(), gain = ctx.createGain(), wide = ctx.createGain(), aimed = ctx.createGain(), pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; gain.gain.value = 0; dull.type = 'lowpass'; dull.Q.value = 0.3; filter.connect(dull).connect(gain); gain.connect(wide).connect(out); gain.connect(aimed).connect(pan).connect(out); return { filter, dull, gain, wide, aimed, pan, id: 0, source: null, quiet: 0 }; };
  const set = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.06);
  const api = { get on() { return ctx?.state === 'running'; }, get playing() { return seats.filter(s => s.id).length; },
    async start() { // must be called from a tap
      if (!ctx) { try { navigator.audioSession.type = 'playback'; } catch { /* only some phones have it: heard even when set to silent */ } ctx = new (window.AudioContext ?? window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); for (const k in LOOK) loops[k] = loop(k); seats = Array.from({ length: SEATS }, seat); }
      await ctx.resume();
    }, stop: () => ctx?.suspend(),
    play(volumes, head, yaw) { // yaw: which way we face, 0 toward -z
      if (!api.on) return;
      const L = ctx.listener, now = ctx.currentTime, f = [-Math.sin(yaw), 0, -Math.cos(yaw)];
      if (L.positionX) { [L.positionX, L.positionY, L.positionZ].forEach((p, k) => set(p, head[k])); [L.forwardX, L.forwardY, L.forwardZ].forEach((p, k) => set(p, f[k])); } else { L.setPosition(...head); L.setOrientation(...f, 0, 1, 0); }
      const best = [...volumes].sort((a, b) => b.loud - a.loud).slice(0, SEATS);
      for (const s of seats) if (s.id && !best.some(v => v.id === s.id)) { set(s.gain.gain, 0); s.id = 0; s.quiet = now + 0.35; }
      for (const v of best) {
        let s = seats.find(s => s.id === v.id);
        if (!s) { s = seats.find(s => !s.id && s.quiet < now); if (!s) continue; s.id = v.id; s.source?.stop(); const [type, pitch, q] = LOOK[v.of]; s.filter.type = type; s.filter.frequency.value = pitch; s.filter.Q.value = q; s.dull.frequency.value = v.via ? BOUNCE[v.via].above : 20000; s.source = ctx.createBufferSource(); s.source.buffer = loops[v.of]; s.source.loop = true; s.source.connect(s.filter); s.source.start(0, v.id * 0.77 % loops[v.of].duration); s.fresh = true; }
        const d = v.at.map((x, k) => x - head[k]), far = Math.hypot(...d), round = Math.min(Math.hypot(...v.wide) / Math.max(far, 0.1), 1) * 0.7; // one that is all about us comes from no one side
        [s.pan.positionX, s.pan.positionY, s.pan.positionZ].forEach((p, k) => s.fresh ? p.value = v.at[k] : set(p, v.at[k])); s.fresh = false;
        set(s.gain.gain, Math.min(Math.sqrt(v.loud) * 2.4, 2)); set(s.wide.gain, round * 0.7); set(s.aimed.gain, 1 - round);
      }
    } };
  return api;
}
