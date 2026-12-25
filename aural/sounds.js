/* What everything sounds like. The physics behind it, and what is still a stand-in, is in SOUNDS.md. No browser parts in here, only numbers, so each sound can be checked by itself. */
/* One raindrop, `mm` across, falling at full speed on a surface: samples at `rate`, all brought to the same energy, that of a second of steady sound at 0.12.
   A drop makes a knock as it lands, about as long as it takes to fall through its own width, and a hiss of splash. In water it often leaves a bubble, which rings, and that is the plink. */
export const GRAINS = ['stone', 'leaves', 'sand', 'water', 'roof'], RAIN = [...GRAINS, 'air'];
export const speed = mm => 9.65 - 10.3 * Math.exp(-0.6 * mm); // metres a second
export const vigour = mm => (mm / 4.4) ** 3 * (speed(mm) / speed(4.4)) ** 5; // the energy of its sound beside that of a 4.4 mm drop, from how hard and how suddenly it lands
const any = (a, b) => a + Math.random() * (b - a), SLAB = [172, 231, 305, 388, 471, 610, 790]; // the roof's own notes: every drop rings the same slab, only at another spot
/* bright: how much spray and hiss; ring: how much bubble, blade or slab. Both 1 as built. */
export function drop(kind, mm, rate, { bright = 1, ring: rings = 1 } = {}) {
  const d = new Float32Array(Math.ceil(rate * 0.12)), touch = mm / 1000 / speed(mm), small = Math.sqrt(4.4 / mm); // a smaller drop is quicker and higher
  const knock = (long, loud) => { const n = Math.max(Math.round(long * rate), 2); for (let k = 0; k < n; k++) d[k] += loud * Math.sin(k / n * 2 * Math.PI) * (1 - k / n); };
  const hiss = (long, loud, low, high, wait = 0) => { let a = 0, b = 0; loud *= bright; long /= small; const x = 1 - Math.exp(-2 * Math.PI * Math.min(high * small, 16000) / rate), y = 1 - Math.exp(-2 * Math.PI * low * small / rate), from = Math.round(wait * rate); for (let k = 0; from + k < d.length && k < long * 8 * rate; k++) { a += (any(-1, 1) - a) * x; b += (a - b) * y; d[from + k] += (a - b) * loud * Math.exp(-k / rate / long) * Math.min(k / rate / 0.0002, 1); } };
  const ring = (pitch, fall, loud, wait = 0, rise = 0) => { let turn = 0; const from = Math.round(wait * rate); if (pitch < rate * 0.45) for (let k = 0; from + k < d.length && k < 7 / fall * rate; k++) { const t = k / rate; turn += pitch * (1 + rise * fall * t) / rate; d[from + k] += Math.sin(turn * 2 * Math.PI) * loud * rings * Math.exp(-fall * t); } };
  const bubble = (radius, loud, wait) => ring(3.26 / radius, 0.13 / radius + 0.0072 * radius ** -1.5, loud, wait, 0.1); // Minnaert's pitch for a bubble this many metres in radius, how soon it dies, and the slight rise as it nears the surface
  if (kind === 'stone') { knock(touch, 0.5); hiss(any(0.002, 0.004), 1.2, 1800, 9000); hiss(any(0.006, 0.012), 0.25, 3000, 11000, 0.002); if (Math.random() < 0.35) bubble(any(0.0004, 0.0008), 0.18, any(0.004, 0.012)); } // wet stone: a hard tick, a crown of spray, now and then a tiny bubble in the film
  else if (kind === 'water') { // the smallest drops always trap a tiny bubble, the middling ones hardly ever, the big ones often, and a large one
    knock(touch, 0.25); hiss(0.004, 0.3, 1200, 7000); if (mm < 1.2) bubble(any(0.0002, 0.0003), 0.7, 0.002); else if (mm > 2.2) { if (Math.random() < 0.7) bubble(any(0.0006, 0.0022), 0.9, any(0.006, 0.02)); if (Math.random() < 0.4) bubble(any(0.0004, 0.001), 0.4, any(0.015, 0.04)); } }
  else if (kind === 'leaves') { const f = any(180, 520); knock(touch * 2, 0.5); ring(f, f * 1.3, 0.55); ring(f * any(2.2, 3), f * 3, 0.3); hiss(any(0.004, 0.008), 0.9, 500, 3200); } // a limp blade: a soft slap that hardly rings
  else if (kind === 'sand') { knock(touch * 3, 0.9); hiss(0.004, 0.8, 150, 1100); }
  else { knock(touch, 0.2); SLAB.forEach((f, k) => ring(f * any(0.995, 1.005), 45 + f * 0.13, any(0.1, 1) * 0.6 / (1 + k * 0.45))); hiss(0.004, 0.25, 300, 1600); } // the roof from beneath: the slab's own dull notes
  let sum = 0; for (const v of d) sum += v * v; const even = 0.12 * Math.sqrt(rate / sum); for (let k = 0; k < d.length; k++) d[k] *= even; return d;
}
/* Steady rain on one kind of surface: a loop of `seconds`, whose end meets its beginning. Every drop is one of drop()'s, its size drawn from Marshall and Palmer's law for `rain` mm an hour, landing at its own distance. Biggest near ones are left to the close-up drops, as one that stands out would give the loop away. */
export function wash(kind, rate, { seconds = 9, rain = 10, bright = 1, ring = 1 } = {}) {
  const d = new Float32Array(Math.round(rate * seconds)), sizes = [1, 1.4, 1.8, 2.3, 2.8, 3.3, 3.9, 4.6], made = {}, thin = 4.1 * rain ** -0.21, mix = kind === 'air' ? ['stone', 'leaves', 'water'] : [kind];
  for (const of of mix) made[of] = sizes.map(mm => Array.from({ length: 7 }, () => { const x = drop(of, mm, rate, { bright, ring }); let all = 0, run = 0, n = 0; for (const v of x) all += v * v; while (run < 0.998 * all) run += x[n] * x[n++]; return x.subarray(0, n); }));
  const share = sizes.map((mm, k) => { const low = k ? (mm + sizes[k - 1]) / 2 : 0.8, high = sizes[k + 1] ? (mm + sizes[k + 1]) / 2 : 6; return speed(mm) * (Math.exp(-thin * low) - Math.exp(-thin * high)); }), total = share.reduce((a, b) => a + b); // how many of each size land
  // The small are so many that they only make an even hiss. So each size gets the root of its numbers, and each of its drops stands for the rest.
  const picks = share.map(v => Math.sqrt(v / total)), sum = picks.reduce((a, b) => a + b), many = Math.min(3800 * Math.sqrt(rain / 10), 7000) * seconds;
  sizes.forEach((mm, k) => { const n = Math.round(many * picks[k] / sum), stands = Math.sqrt(vigour(mm) * share[k] / total * many / n), near = mm > 3 || kind === 'air' ? 4 : 1.7, far = kind === 'air' ? 40 : 16;
    for (let q = 0; q < n; q++) { const set = made[mix[q % mix.length]][k], x = set[Math.floor(Math.random() * 7)], away = Math.sqrt(near ** 2 + Math.random() * (far ** 2 - near ** 2)), loud = stands / away * (Math.random() < 0.5 ? -1 : 1); let at = Math.floor(Math.random() * d.length); for (let j = 0; j < x.length; j++) { d[at] += x[j] * loud; if (++at === d.length) at = 0; } } });
  return level(d, 0.12);
}
export function level(d, to) { let sum = 0; for (const v of d) sum += v * v; const by = to / Math.sqrt(sum / d.length); for (let k = 0; k < d.length; k++) d[k] *= by; return d; }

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
