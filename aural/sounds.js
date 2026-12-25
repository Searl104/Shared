/* What everything sounds like. The physics behind it, and what is still a stand-in, is in SOUNDS.md. No browser parts in here, only numbers, so each sound can be checked by itself. */
/* One raindrop, `mm` across, falling at full speed on a surface: samples at `rate`, all brought to the same energy, that of a second of steady sound at 0.12.
   A drop makes a knock as it lands, about as long as it takes to fall through its own width, and a hiss of splash. In water it often leaves a bubble, which rings, and that is the plink. */
export const GRAINS = ['stone', 'leaves', 'sand', 'water', 'roof'];
export const speed = mm => 9.65 - 10.3 * Math.exp(-0.6 * mm); // metres a second
export function drop(kind, mm, rate) {
  const d = new Float32Array(Math.ceil(rate * 0.12)), any = (a, b) => a + Math.random() * (b - a), touch = mm / 1000 / speed(mm);
  const knock = (long, loud) => { const n = Math.max(Math.round(long * rate), 2); for (let k = 0; k < n; k++) d[k] += loud * Math.sin(k / n * 2 * Math.PI) * (1 - k / n); };
  const hiss = (long, loud, low, high, wait = 0) => { let a = 0, b = 0; const x = 1 - Math.exp(-2 * Math.PI * high / rate), y = 1 - Math.exp(-2 * Math.PI * low / rate), from = Math.round(wait * rate); for (let k = 0; from + k < d.length; k++) { a += (any(-1, 1) - a) * x; b += (a - b) * y; d[from + k] += (a - b) * loud * Math.exp(-k / rate / long) * Math.min(k / rate / 0.0002, 1); } };
  const ring = (pitch, fall, loud, wait = 0, rise = 0) => { let turn = 0; const from = Math.round(wait * rate); for (let k = 0; from + k < d.length; k++) { const t = k / rate; turn += pitch * (1 + rise * fall * t) / rate; d[from + k] += Math.sin(turn * 2 * Math.PI) * loud * Math.exp(-fall * t); } };
  const bubble = (radius, loud, wait) => ring(3.26 / radius, 0.13 / radius + 0.0072 * radius ** -1.5, loud, wait, 0.1); // Minnaert's pitch for a bubble this many metres in radius, how soon it dies, and the slight rise as it nears the surface
  if (kind === 'stone') { knock(touch, 0.5); hiss(any(0.002, 0.004), 1.2, 1800, 9000); hiss(any(0.006, 0.012), 0.25, 3000, 11000, 0.002); if (Math.random() < 0.35) bubble(any(0.0004, 0.0008), 0.18, any(0.004, 0.012)); } // wet stone: a hard tick, a crown of spray, now and then a tiny bubble in the film
  else if (kind === 'water') { knock(touch, 0.25); hiss(0.004, 0.3, 1200, 7000); if (Math.random() < 0.7) bubble(any(0.0006, 0.0022), 0.9, any(0.006, 0.02)); if (Math.random() < 0.4) bubble(any(0.0004, 0.001), 0.4, any(0.015, 0.04)); }
  else if (kind === 'leaves') { const f = any(180, 520); knock(touch * 2, 0.5); ring(f, f * 1.3, 0.55); ring(f * any(2.2, 3), f * 3, 0.3); hiss(any(0.004, 0.008), 0.9, 500, 3200); } // a limp blade: a soft slap that hardly rings
  else if (kind === 'sand') { knock(touch * 3, 0.9); hiss(0.004, 0.8, 150, 1100); }
  else { const f = any(170, 330); knock(touch, 0.2); ring(f, 60, 0.6); ring(f * any(1.6, 1.9), 95, 0.35); ring(f * any(2.7, 3.2), 160, 0.2); hiss(0.004, 0.25, 300, 1600); } // the roof from beneath: the slab's own dull note
  let sum = 0; for (const v of d) sum += v * v; const even = 0.12 * Math.sqrt(rate / sum); for (let k = 0; k < d.length; k++) d[k] *= even; return d;
}

/* ---- stand-ins, for stage two to replace ---- */
export const LOOK = { stone: ['highpass', 2600, 0.7, 260], leaves: ['bandpass', 1700, 0.8, 420], sand: ['lowpass', 900, 0.5, 900], water: ['bandpass', 1100, 1.6, 150], surf: ['lowpass', 520, 0.4, 0], roof: ['bandpass', 420, 1.2, 120], air: ['highpass', 3800, 0.5, 1200] }; // filter, its pitch, its sharpness, drops a second (0: a steady wash)
// The sources' own stand-ins: each fills d, a loop of T seconds, by adding notes: hum(start, length, pitch at a share of the way through, loudness likewise).
export const TUNES = {
  fire: [6, (d, rate, hum, T) => { for (let k = 0, low = 0; k < d.length; k++) { low += ((Math.random() * 2 - 1) - low) * 0.02; d[k] = low * 0.5; } for (let n = 0; n < 9 * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.1 + Math.random() ** 4; for (; a > 0.004; a *= 0.985, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; } }],
  chime: [11, (d, rate, hum, T) => { for (let n = 0; n < 13; n++) { const f = [784, 880, 1047, 1175, 1397][n * 3 % 5], t = Math.random() * T, a = 0.3 + Math.random() * 0.5; for (const [m, b] of [[1, 1], [2.76, 0.5], [5.4, 0.2]]) hum(t, 2.6 / m ** 0.5, () => f * m, s => a * b * Math.exp(-s * 6)); } }],
  frog: [5, (d, rate, hum) => { for (const t of [0.2, 0.75, 2.9]) for (let k = 0; k < 9; k++) hum(t + k * 0.034, 0.03, s => 520 - 60 * s, s => Math.sin(s * Math.PI) * (0.4 + k * 0.07)); }],
  bird: [7, (d, rate, hum) => { for (const [t, m] of [[0.3, 4], [2.1, 6], [4.6, 3]]) for (let k = 0; k < m; k++) hum(t + k * 0.17, 0.11, s => 2700 + 1300 * Math.sin(s * 3 + k), s => Math.sin(s * Math.PI) * 0.7); }] };
