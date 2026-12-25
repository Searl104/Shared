/* What everything sounds like. The physics behind it, and what is still a stand-in, is in SOUNDS.md. No browser parts in here, only numbers, so each sound can be checked by itself. */
/* One raindrop, `mm` across, falling at full speed on a surface: samples at `rate`, all brought to sound as loud as a second of steady sound at 0.12.
   A drop knocks as it lands and throws up droplets. In water it often leaves a bubble, which rings, and that is the plink. */
export const GRAINS = ['stone', 'leaves', 'sand', 'water', 'roof'], RAIN = [...GRAINS, 'air'];
export const speed = mm => 9.65 - 10.3 * Math.exp(-0.6 * mm); // metres a second
export const vigour = mm => (mm / 4.4) ** 3 * (speed(mm) / speed(4.4)) ** 5; // the energy of its sound beside that of a 4.4 mm drop, from how hard and how suddenly it lands
const any = (a, b) => a + Math.random() * (b - a), SLAB = [172, 231, 305, 388, 471, 610, 790]; // the roof's own notes: every drop rings the same slab, only at another spot
/* The landing is made from its force: that rises as the square root of time to a peak a fifth of the way through `touch` (the drop's width over its speed), then dies away, as measured on real drops. What travels to the ear follows how fast the force changes, and a soft or wet surface rounds off its start, which sets the highest pitch.
   sharp: how hard the surface is; spray: how many droplets are thrown up to land again; ring: how much bubble, blade or slab. All 1 as built. */
const SOFT = { stone: 0.065, water: 0.15, leaves: 0.22, sand: 0.4, roof: 0.15 }; // how much of `touch` the start is rounded over: judged
export function drop(kind, mm, rate, { sharp = 1, spray = 1, ring: rings = 1 } = {}) {
  const d = new Float32Array(Math.ceil(rate * 0.12)), touch = mm / 1000 / speed(mm);
  const land = (long, soft, loud, wait = 0, felt = false) => { // felt: heard through the surface, which moves with the force itself
    const FINE = 4, n = Math.ceil(long * 6 * rate) * FINE, step = 1 / rate / FINE, x = 1 - Math.exp(-step / (long * soft / sharp)), y = 1 - Math.exp(-step * 2 * Math.PI * 18000), out = new Float32Array(n / FINE); let a = 0, b = 0, c = 0, was = 0, top = 0;
    for (let k = 0; k < n; k++) { const t = k * step / long, f = t < 0.2 ? Math.sqrt(t / 0.2) : Math.exp(-(t - 0.2) / 0.5); a += (f - a) * x; b += (a - b) * x; c += ((felt ? b : (b - was) / step) - c) * y; was = b; if (k % FINE === 0) { out[k / FINE] = c; top = Math.max(top, Math.abs(c)); } }
    const from = Math.round(wait * rate); for (let k = 0; k < out.length && from + k < d.length; k++) d[from + k] += out[k] / top * loud;
  };
  const ring = (pitch, fall, loud, wait = 0, rise = 0) => { let turn = 0; const from = Math.round(wait * rate); if (pitch < rate * 0.45) for (let k = 0; from + k < d.length && k < 7 / fall * rate; k++) { const t = k / rate; turn += pitch * (1 + rise * fall * t) / rate; d[from + k] += Math.sin(turn * 2 * Math.PI) * loud * rings * Math.exp(-fall * t); } };
  const bubble = (radius, loud, wait) => ring(3.26 / radius, 0.13 / radius + 0.0072 * radius ** -1.5, loud, wait, 0.1); // Minnaert's pitch for a bubble this many metres in radius, how soon it dies, and the slight rise as it nears the surface
  const scatter = (many, loud) => { for (let n = Math.round(many * spray * Math.min(mm / 4.4, 1) ** 2 * any(0.6, 1.4)); n > 0; n--) land(any(0.0002, 0.0005), SOFT[kind] * 1.5, loud * Math.random() ** 2, any(0.002, 0.03)); }; // droplets half a millimetre wide, falling back at a metre or two a second
  land(touch, SOFT[kind], 1, 0, kind === 'roof');
  if (kind === 'stone') { scatter(14, 0.22); if (Math.random() < 0.35) bubble(any(0.0005, 0.0012), 0.15, any(0.004, 0.012)); } // wet stone: a hard tick, a few droplets, now and then a small bubble in the film
  else if (kind === 'water') { // the smallest drops always trap a tiny bubble, the middling ones hardly ever, the big ones often, and a large one
    scatter(6, 0.12); if (mm < 1.2) bubble(any(0.0002, 0.0003), 0.35, 0.002); else if (mm > 2.2) { if (Math.random() < 0.7) bubble(any(0.0006, 0.0022), 0.8, any(0.006, 0.02)); if (Math.random() < 0.4) bubble(any(0.0005, 0.0012), 0.35, any(0.015, 0.04)); } }
  else if (kind === 'leaves') { const f = any(550, 1250); ring(f, f * 2.2, 1.3); ring(f * any(2, 3), f * 5, 0.5); scatter(5, 0.15); } // a limp blade, dead within a wave or two; recordings under trees are strongest at 600 to 1200 Hz
  else if (kind === 'roof') SLAB.forEach((f, k) => ring(f * any(0.995, 1.005), 70 + f * 0.2, any(0.1, 1) * 0.14)); // the slab moves with the push, and rings a little
  return level(d, 0.12, rate, rate);
}
/* How much louder or quieter than its plain power the ear finds each pitch: the usual A-weighting, near enough, sample by sample. */
export function heard(d, rate) {
  const by = f => 1 - Math.exp(-2 * Math.PI * f / rate), low = [20.6, 20.6, 107.7, 737.9].map(by), lows = [0, 0, 0, 0], high = by(12194); let a = 0, b = 0, sum = 0;
  for (let v of d) { for (let k = 0; k < 4; k++) { lows[k] += (v - lows[k]) * low[k]; v -= lows[k]; } a += (v - a) * high; b += (a - b) * high; sum += b * b; } return sum * 1.585;
}
/* What the air takes, in decibels a metre, from ISO 9613-1's formulas, for a damp 15 degrees. */
export function air(f, celsius = 15, damp = 90) {
  const T = celsius + 273.15, t = T / 293.15, h = damp * 10 ** (-6.8346 * (273.16 / T) ** 1.261 + 4.6151), o = 24 + 40400 * h * (0.02 + h) / (0.391 + h), n = t ** -0.5 * (9 + 280 * h * Math.exp(-4.17 * (t ** (-1 / 3) - 1)));
  return 8.686 * f * f * (1.84e-11 * t ** 0.5 + t ** -2.5 * (0.01275 * Math.exp(-2239.1 / T) / (o + f * f / o) + 0.1068 * Math.exp(-3352 / T) / (n + f * f / n)));
}
/* Steady rain on one kind of surface: a loop of `seconds`, whose end meets its beginning. Every drop is one of drop()'s, its size drawn from Marshall and Palmer's law for `rain` mm an hour, landing at its own distance. Biggest near ones are left to the close-up drops, as one that stands out would give the loop away. */
export function wash(kind, rate, { seconds = 9, rain = 10, sharp = 1, spray = 1, ring = 1 } = {}) {
  const near = kind === 'air' ? 4 : 1.7, far = kind === 'air' ? 40 : 16, RINGS = 3, layers = Array.from({ length: RINGS }, () => new Float32Array(Math.round(rate * seconds))), d = new Float32Array(layers[0].length), sizes = [1, 1.4, 1.8, 2.3, 2.8, 3.3, 3.9, 4.6], made = {}, thin = 4.1 * rain ** -0.21, mix = kind === 'air' ? ['stone', 'leaves', 'water'] : [kind];
  for (const of of mix) made[of] = sizes.map(mm => Array.from({ length: 7 }, () => { const x = drop(of, mm, rate, { sharp, spray, ring }); let all = 0, run = 0, n = 0; for (const v of x) all += v * v; while (run < 0.998 * all) run += x[n] * x[n++]; return x.subarray(0, n); }));
  const share = sizes.map((mm, k) => { const low = k ? (mm + sizes[k - 1]) / 2 : 0.8, high = sizes[k + 1] ? (mm + sizes[k + 1]) / 2 : 6; return speed(mm) * (Math.exp(-thin * low) - Math.exp(-thin * high)); }), total = share.reduce((a, b) => a + b); // how many of each size land
  // The small are so many that they only make an even hiss. So each size gets the root of its numbers, and each of its drops stands for the rest.
  const picks = share.map(v => Math.sqrt(v / total)), sum = picks.reduce((a, b) => a + b), many = Math.min(3800 * Math.sqrt(rain / 10), 7000) * seconds;
  sizes.forEach((mm, k) => { const n = Math.round(many * picks[k] / sum), stands = Math.sqrt(vigour(mm) * share[k] / total * many / n), from = Math.max(near, mm * 1.6);
    for (let q = 0; q < n; q++) { const set = made[mix[q % mix.length]][k], x = set[Math.floor(Math.random() * 7)], away = Math.sqrt(from ** 2 + Math.random() * (far ** 2 - from ** 2)), to = layers[Math.min(Math.floor(Math.log(away / near) / Math.log(far / near) * RINGS), RINGS - 1)], loud = stands / away * (Math.random() < 0.5 ? -1 : 1); let at = Math.floor(Math.random() * d.length); for (let j = 0; j < x.length; j++) { to[at] += x[j] * loud; if (++at === d.length) at = 0; } } });
  layers.forEach((l, k) => { const away = near * (far / near) ** ((k + 0.5) / RINGS); let f = 2000; while (f < 20000 && air(f) * away < 3) f *= 1.05; const x = 1 - Math.exp(-2 * Math.PI * f / rate); let a = 0; for (let j = -4000; j < l.length; j++) { a += (l[j < 0 ? j + l.length : j] - a) * x; if (j >= 0) d[j] += a; } }); // the farther ring by ring, the duller; the filter is run in over the end, so the loop still has no seam
  return level(d, 0.12, rate);
}
/* Brings d to a level: by plain power, or as the ear hears it if given the rate. over: how many samples' worth, if not its own length. */
export function level(d, to, rate = 0, over = d.length) { if (rate) { const by = to / Math.sqrt(heard(d, rate) / over); for (let k = 0; k < d.length; k++) d[k] *= by; return d; } let sum = 0; for (const v of d) sum += v * v; const by = to / Math.sqrt(sum / d.length); for (let k = 0; k < d.length; k++) d[k] *= by; return d; }

/* Water moving, for the surf: a loop whose end runs into its beginning. roll is the body of a wave, falling by about 5 decibels an octave as breaking waves do; foam is its fizz, thick with small bubbles. */
export function water(kind, rate, seconds = 11) {
  const n = Math.round(rate * seconds), over = Math.round(rate), d = new Float32Array(n + over); let a = 0, b = 0, c = 0, e = 0, f = 0, grain = 1; const by = hz => 1 - Math.exp(-2 * Math.PI * hz / rate), x = by(90), y = by(700), z = by(5200), low = by(kind === 'foam' ? 900 : 45);
  for (let k = 0; k < d.length; k++) { const v = Math.random() * 2 - 1; if (kind === 'foam') { if (k % 48 === 0) grain += ((0.45 + 1.1 * Math.random() ** 2) - grain) * 0.35; a += (v * grain - a) * z; b += (a - b) * low; d[k] = a - b; } else { a += (v - a) * x; b += (v - b) * y; c += (v - c) * z; f = a * 3.2 + b * 1.1 + c * 0.16; e += (f - e) * low; d[k] = f - e; } }
  const out = d.slice(0, n); for (let k = 0; k < over; k++) { const s = k / over; out[k] = d[k] * Math.sqrt(s) + d[n + k] * Math.sqrt(1 - s); } return level(out, 0.12);
}

/* ---- stand-ins, for stage two to replace. The rain's are kept only for the bench to compare with ---- */
export const LOOK = { stone: ['highpass', 2600, 0.7, 260], leaves: ['bandpass', 1700, 0.8, 420], sand: ['lowpass', 900, 0.5, 900], water: ['bandpass', 1100, 1.6, 150], surf: ['lowpass', 520, 0.4, 0], roof: ['bandpass', 420, 1.2, 120], air: ['highpass', 3800, 0.5, 1200] }; // filter, its pitch, its sharpness, drops a second (0: a steady wash)
// The sources' own stand-ins: each fills d, a loop of T seconds, by adding notes: hum(start, length, pitch at a share of the way through, loudness likewise).
export const TUNES = {
  fire: [6, (d, rate, hum, T) => { for (let k = 0, low = 0; k < d.length; k++) { low += ((Math.random() * 2 - 1) - low) * 0.02; d[k] = low * 0.5; } for (let n = 0; n < 9 * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.1 + Math.random() ** 4; for (; a > 0.004; a *= 0.985, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; } }],
  chime: [11, (d, rate, hum, T) => { for (let n = 0; n < 13; n++) { const f = [784, 880, 1047, 1175, 1397][n * 3 % 5], t = Math.random() * T, a = 0.3 + Math.random() * 0.5; for (const [m, b] of [[1, 1], [2.76, 0.5], [5.4, 0.2]]) hum(t, 2.6 / m ** 0.5, () => f * m, s => a * b * Math.exp(-s * 6)); } }],
  frog: [5, (d, rate, hum) => { for (const t of [0.2, 0.75, 2.9]) for (let k = 0; k < 9; k++) hum(t + k * 0.034, 0.03, s => 520 - 60 * s, s => Math.sin(s * Math.PI) * (0.4 + k * 0.07)); }],
  bird: [7, (d, rate, hum) => { for (const [t, m] of [[0.3, 4], [2.1, 6], [4.6, 3]]) for (let k = 0; k < m; k++) hum(t + k * 0.17, 0.11, s => 2700 + 1300 * Math.sin(s * 3 + k), s => Math.sin(s * Math.PI) * 0.7); }] };

/* A stand-in as samples: { data, filter } for a surface, with the filter still to be applied, or { data } for a source. */
export function standIn(kind, rate) {
  if (TUNES[kind]) { const [T, fill] = TUNES[kind], d = new Float32Array(rate * T); fill(d, rate, (t, long, pitch, loud) => { const n = Math.floor(long * rate), from = Math.floor(t * rate); for (let k = 0, turn = 0; k < n; k++) { turn += pitch(k / n) / rate; d[(from + k) % d.length] += Math.sin(turn * 2 * Math.PI) * loud(k / n) * Math.min(k / 60, 1); } }, T); return { data: level(d, 0.12) }; }
  const T = kind === 'surf' ? 8 : 3, d = new Float32Array(rate * T), many = LOOK[kind][3]; // a few seconds of drops, or of wash that swells and sinks
  if (!many) for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.sin(k / d.length * Math.PI) ** 4);
  else for (let n = 0; n < many * T; n++) { let k = Math.floor(Math.random() * d.length), a = 0.15 + Math.random() ** 3; const fall = Math.exp(-1 / (rate * (kind === 'roof' ? 0.012 : 0.0035))); for (; a > 0.004; a *= fall, k++) d[k % d.length] += (Math.random() * 2 - 1) * a; }
  return { data: level(d, 0.12), filter: LOOK[kind] };
}
