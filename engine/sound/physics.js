/* The island's sounds, worked out from physics as they are heard. There are no recordings here and no loops: every bubble, drop, blade and pebble is struck, rings and dies
   on its own, once. This function is handed whole to the browser's audio thread, so it uses nothing from outside itself.
   Lengths are in metres, speeds in metres a second. The formulas and where they come from are in documents/sound.md. */
function islandPhysics(rate) {
  const TAU = Math.PI * 2, AIR = 343, WAYS = 90, BLOCK = 128, { sin, cos, exp, sqrt, log, abs, min, max, floor } = Math;
  let seed = 0x2f6e2b1; const chance = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const bell = () => sqrt(-2 * log(chance() + 1e-9)) * cos(TAU * chance()), some = mean => { if (mean > 30) return max(Math.round(mean + sqrt(mean) * bell()), 0); let n = 0, p = chance(), low = exp(-mean); while (p > low) { p *= chance(); n++; } return n; }; // how many of a chance thing happen
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // Sound arrives along ninety compass ways, four degrees apart. They stay put while the head turns among them; what lies between two is shared by both.
  const ways = Array.from({ length: WAYS }, () => new Float32Array(BLOCK)), wayOf = a => ((Math.round(a / TAU * WAYS) % WAYS) + WAYS) % WAYS;
  // What each source gives each way, for the balance tool. The last place in a row is sound with no direction.
  const NAMES = ['surf', 'rain', 'wind', 'plants', 'gaps', 'stone', 'feet', 'drips'], ROW = WAYS + 1, heat = new Float32Array(NAMES.length * ROW); let who = 0, watching = false, heatFor = 0;
  const thin = (f, d) => 10 ** (-(0.0019 + 0.00155 * f * f / 1e6) * d / 20); // what a stretch of moist air takes, in decibels a metre

  /* ---- things struck once: a ring that dies away ---- */
  const MOST = 700, y1 = new Float32Array(MOST), y2 = new Float32Array(MOST), c1 = new Float32Array(MOST), c2 = new Float32Array(MOST), rise = new Float32Array(MOST), left = new Int32Array(MOST), wait = new Int32Array(MOST), to = new Uint8Array(MOST); let live = 0, lost = 0, cap = MOST;
  function ring(way, f, damp, loud, late = 0, glide = 0) { // sin(2πft)·exp(-damp·t); with a glide the note climbs as it dies, as a bubble's does on its way up
    if (f > rate * 0.42 || abs(loud) < 2e-6) return; if (live >= cap) { lost++; return; }
    heat[who * ROW + way] += loud * loud / (4 * damp); const w = TAU * f / rate, d = exp(-damp / rate), k = live++; c1[k] = 2 * d * cos(w); c2[k] = d * d; rise[k] = -2 * d * sin(w) * w * glide * damp / rate; y1[k] = 0; y2[k] = -loud * sin(w) / (d * d); left[k] = min(log(max(abs(loud) / 3e-6, 2)) / damp * rate, rate * 1.5) | 0; wait[k] = (late * rate + chance() * BLOCK) | 0; to[k] = way;
  }
  function ringing(n) {
    for (let k = 0; k < live; k++) {
      let i = 0; if (wait[k]) { if (wait[k] >= n) { wait[k] -= n; continue; } i = wait[k]; wait[k] = 0; }
      const out = ways[to[k]], b = c2[k], g = rise[k]; let a = c1[k], p = y1[k], q = y2[k];
      if (g) { for (; i < n; i++) { const y = a * p - b * q; a += g; q = p; p = y; out[i] += y; } c1[k] = a; } else for (; i < n; i++) { const y = a * p - b * q; q = p; p = y; out[i] += y; }
      y1[k] = p; y2[k] = q; left[k] -= n;
      if (left[k] <= 0) { live--; if (k < live) { y1[k] = y1[live]; y2[k] = y2[live]; c1[k] = c1[live]; c2[k] = c2[live]; rise[k] = rise[live]; left[k] = left[live]; wait[k] = wait[live]; to[k] = to[live]; k--; } }
    }
  }
  // An air bubble in water, r across the half: Minnaert's note, and the losses that still it.
  const bubble = (way, r, loud, late, glide) => { const f = 3.26 / r; ring(way, f, 0.13 / r + 0.0072 * r ** -1.5, loud * (r / 0.001) ** 1.5, late, glide); };
  // A hard round stone knocked: it is too stiff to ring in our hearing; what we hear is the air it shoves as it jumps.
  const pebble = (way, a, loud, late) => ring(way, AIR / a / TAU, AIR / a * 0.55, loud * (a / 0.01) ** 1.5, late);

  /* ---- things too many to count: the sum of countless rings is noise in the shape of their notes ---- */
  function band(f, Q) { // `level` is how loud it is, whatever its width
    let b0 = 0, a1 = 0, a2 = 0, s1 = 0, s2 = 0, was = 0, at = 0;
    const tune = g => { if (abs(g - at) < at * 0.004) return; at = g; const w = TAU * min(g, rate * 0.45) / rate, al = sin(w) / (2 * Q), a0 = 1 + al; b0 = al / a0 / (0.577 * sqrt(Math.PI * min(g, rate * 0.45) / Q / rate)); a1 = -2 * cos(w) / a0; a2 = (1 - al) / a0; };
    const pour = (noise, out, level, n, second, share) => { // `second` takes a share, for a source that lies between two ways
      if (level < 1e-6 && was < 1e-6) { was = 0; return; } let g = was; const up = (level - was) / n;
      if (second) for (let i = 0; i < n; i++) { const x = noise[i] * b0, y = x + s1; s1 = s2 - a1 * y; s2 = -x - a2 * y; g += up; out[i] += y * g * (1 - share); second[i] += y * g * share; }
      else for (let i = 0; i < n; i++) { const x = noise[i] * b0, y = x + s1; s1 = s2 - a1 * y; s2 = -x - a2 * y; g += up; out[i] += y * g; }
      was = level;
    };
    tune(f); return { tune, put: (noise, out, level, n) => pour(noise, out, level, n), add(noise, angle, level, n) { const t = ((angle / TAU * WAYS) % WAYS + WAYS) % WAYS, a = floor(t) % WAYS; heat[who * ROW + a] += level * level * n / rate; pour(noise, ways[a], level, n, ways[(a + 1) % WAYS], t - floor(t)); },
      into(noise, out, level, n) { heat[who * ROW + WAYS] += level * level * n / rate; pour(noise, out, level, n); } }; // straight into one ear
  }
  const spare = new Float32Array(BLOCK), atEar = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
  const stir = b => { let s = seed; for (let i = 0; i < b.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; b[i] = s / 2147483648; } seed = s; };
  function wander(slow) { let v = 0, to = 0; return dt => { to += -to * dt / slow + bell() * sqrt(2 * dt / slow); v += (to - v) * min(dt * 3 / slow, 1); return v; }; } // drifts about nought, by about one

  /* ---- where we are, as the page last said ---- */
  const here = { yaw: 0, high: 2, air: 0, under: 0, wet: 1, shore: [], rocks: [], plants: [], gaps: [], columns: [], spots: [], deep: 0 }, mix = { surf: 1, rain: 1, wind: 1, plants: 1, gaps: 1, stone: 1, feet: 1, drips: 1 }, want = { ...mix };
  /* A source keeps its own voice for as long as it is near. Its direction and distance glide, and a voice falls silent before it is lent to something else, so nothing leaps across the ears. */
  const voice = more => ({ who: null, gate: 0, far: 9, at: 0, is: null, ...more });
  function follow(voices, list, dt, glide) {
    for (const v of voices) {
      let t = v.who === null ? null : list.find(t => t.who === v.who);
      if (!t) { v.gate = max(v.gate - dt / 0.12, 0); if (v.gate > 0) continue; v.who = null; t = list.find(t => !voices.some(o => o.who === t.who)); if (!t) { v.is = null; continue; } v.who = t.who; v.at = t.at; v.far = t.far; }
      v.is = t; v.gate = min(v.gate + dt / 0.2, 1); const u = min(dt / glide, 1); v.at += (((t.at - v.at) % TAU + TAU * 1.5) % TAU - Math.PI) * u; v.far += (t.far - v.far) * u;
    }
  }

  /* ---- the bed: everything wide ----
     Surf along a shore, rain on a hillside and wind in a meadow have no edges, so they are not voices. Each only says how much power it gives to each octave, and round which way, over a soft spread.
     Eighteen overlapping stretches of the horizon, each with its own noise, carry the sum. Nothing here begins, ends or changes hands, so there is no seam to hear. */
  const NOTES = [70, 140, 280, 560, 1120, 2240, 4480, 9000], BED = 18, bed = Array.from({ length: BED }, (_, k) => ({ at: k / BED * TAU, noise: new Float32Array(BLOCK), bands: NOTES.map(f => band(f, 1.1)), now: new Float64Array(8), goal: new Float64Array(8) })), part = new Float64Array(BED);
  function spread(at, wide, power, scale = 1) { // power: how much in each octave; wide: how far it reaches to either side, in radians
    if (!asks) return;     let sum = 0, all = 0; for (let k = 0; k < BED; k++) { let d = at - bed[k].at; d -= Math.round(d / TAU) * TAU; sum += part[k] = exp(-d * d / (2 * wide * wide)); } for (let j = 0; j < 8; j++) all += power[j];
    for (let k = 0; k < BED; k++) { const u = part[k] / sum * scale; if (u < 1e-9) continue; for (let j = 0; j < 8; j++) bed[k].goal[j] += power[j] * u; if (watching) for (let w = -2; w <= 2; w++) heat[who * ROW + (k * 5 + w + WAYS) % WAYS] += all * u * now * EVERY / 5; }
  }
  const EVERY = 6; let now = 0, beat = 0, asks = true; // the bed is asked again every sixth block, about sixty times a second, and glides between
  const octaves = new Float64Array(8);
  const hump = (f, wide, power) => { let sum = 0; for (let j = 0; j < 8; j++) { const d = Math.log2(NOTES[j] / f) / wide; sum += octaves[j] = exp(-d * d); } for (let j = 0; j < 8; j++) octaves[j] *= power / sum; return octaves; };
  function pourBed(n, dt) { const u = min(dt / 0.03, 1); bed.forEach((b, k) => { stir(b.noise); for (let j = 0; j < 8; j++) { b.now[j] += (b.goal[j] - b.now[j]) * u; b.bands[j].put(b.noise, ways[k * WAYS / BED], sqrt(b.now[j]), n); } }); }

  /* ---- surf ----
     A wave falls over and drives air under. Large bubbles sound low and leave the water at once; small ones hang in the foam and hiss on. So a breaker booms, roars, then fizzes,
     and nobody has to draw that curve. As the water draws back it drags the pebbles with it. */
  const SHARE = [-9, -6, -3, 0, -2, -5, -8, -12].map(d => 10 ** (d / 20)), STAY = [0.22, 0.3, 0.45, 0.7, 1.0, 1.5, 2.1, 2.6]; // the spectrum of a gentle breaker; seconds that each size stays under
  // The shore is cut into pieces that never move and are never handed over. Each keeps its own waves; the page says how much of our hearing each fills from where we stand.
  const swell = wander(38), shores = Array.from({ length: 36 }, () => ({ p: -1, big: 0.7, soon: 0.7, foam: new Float64Array(8), gives: new Float64Array(8) })), QUICK = STAY.map(v => 1.5 / v ** 0.4);
  function surf(n, dt) {
    const set = swell(dt), all = here.shore.length ? mix.surf : 0; who = 0;
    if (asks) here.shore.forEach((h, k) => {
      const s = shores[k], step = dt * EVERY; if (!s) return;
      s.p += step / h.lasts; if (s.p >= 1) { s.p -= 1; s.big = s.soon; s.soon = clamp(0.72 + 0.2 * set + 0.24 * bell(), 0.28, 1.35); } // seas come in sets, no two waves alike
      const p = s.p, near = all * sqrt(h.fills), big = s.big ** 1.6;
      // How fast air goes under: the fall itself, then the torn front running up the beach.
      const fall = soft(0, 0.035, p) * (1 - soft(0.05, 0.16, p)), front = soft(0.06, 0.14, p) * (1 - soft(0.24, 0.46, p)) * 0.42, drain = soft(0.46, 0.62, p) * (1 - soft(0.78, 0.99, p)), roll = soft(0.86, 1, p) * 0.10;
      for (let j = 0; j < 8; j++) {
        const enter = (fall * (j < 3 ? 1.5 : 1) + front * (j < 2 ? 0.25 : 1) + roll * (j < 4 ? 1 : 0.2)) * big; s.foam[j] += (enter * QUICK[j] - s.foam[j] / STAY[j]) * step * 2.2;
        s.gives[j] = (0.043 * near * SHARE[j] * thin(NOTES[j], h.far * 1.6)) ** 2 * max(s.foam[j], 0);
      }
      const quick = drain * (0.5 + 0.7 * s.soon), stones = 0.016 * near * quick ** 1.5 * thin(4200, h.far * 1.6); s.gives[5] += stones * stones * 0.3; s.gives[6] += stones * stones * 0.5; s.gives[7] += stones * stones * 0.2; spread(h.at, h.wide, s.gives);
      // Close by, bubbles and pebbles are heard one at a time; farther off fewer and fainter, until only the wash is left.
      const full = min(sqrt(h.fills / 0.6), 1), lone = step * max(full - 0.09, 0) * min(all, 1) * 1.6; if (lone <= 0) return;
      const about = () => wayOf(h.at + h.wide * bell()), when = () => step * chance(), loud = all * sqrt(full);
      for (let m = some(lone * (fall * 1500 + front * 2200 + s.foam[6] * 500) * big); m > 0; m--) { const r = 0.0004 * (1 - chance() * 0.985) ** -0.55; bubble(about(), min(r, 0.006), 0.0016 * loud * (0.3 + chance()), when()); }
      for (let m = some(lone * fall * 60 * big); m > 0; m--) { const r = 0.012 + 0.03 * chance() ** 2; ring(about(), 3.26 / r, 3.26 / r * 1.3, 0.0085 * loud * (0.4 + chance()) * big, when()); } // hollows of air, slapped shut
      for (let m = some(lone * 900 * quick ** 3); m > 0; m--) pebble(about(), 0.009 * exp(0.45 * bell()), 0.005 * loud * quick * chance() ** 2, when());
    });
    // Rocks out in the water: a slap, then the sea gulping in the hollows of the stone.
    follow(lapping, here.rocks, dt, 0.1); lapping.forEach(s => { if (!s.is) return; s.p += dt / s.lasts; if (s.p > 1) { s.p = 0; s.lasts = 3.4 + 4 * chance(); s.big = 0.3 + 0.7 * chance(); } const slap = exp(-s.p * s.lasts * 5) * s.big, gulp = soft(0.08, 0.2, s.p) * (1 - soft(0.3, 0.7, s.p)) * s.big, near = mix.surf * s.gate * s.is.edge / max(s.far, 2), way = wayOf(s.at); stir(spare); s.band.add(spare, s.at, 0.05 * near * slap, n);
      for (let m = some(dt * (slap * 260 + gulp * 26) * clamp(1.5 - s.far / 30, 0, 1)); m > 0; m--) bubble(way, m & 1 ? 0.0008 + 0.0015 * chance() : 0.002 + 0.007 * chance() ** 2, 0.016 * near * (0.3 + chance())); });
  }
  const lapping = Array.from({ length: 3 }, (_, k) => voice({ p: k / 3, lasts: 4 + k, big: 0.5, band: band(480, 0.8) }));

  /* ---- rain ----
     Drops of every size, fast ones large. The page says what lies under ninety spots, one to each way, around us. The near ones land one by one, the rest are the even hush behind. */
  const SURE = { stone: 0, leaves: 1, sand: 2, water: 3 }, curtains = Array.from({ length: BED }, (_, k) => wander(6 + k % 4 * 2.3)),
    HUSH = [[0, 0, 0.06, 0.25, 0.55, 0.95, 0.85, 0.45], [0, 0.05, 0.30, 0.80, 0.75, 0.42, 0.20, 0.08], [0, 0.05, 0.30, 0.50, 0.35, 0.16, 0.07, 0.03], [0, 0, 0.03, 0.10, 0.22, 0.50, 0.90, 0.80]].map(h => h.map(v => v * v)), shower = wander(27), heard = Array.from({ length: 90 }, () => new Float64Array(4)), sways = new Float64Array(BED); let sum = 0; // three as they are, three as they should be
  function drop(kind, way, far, D, loud = 1, late = 0) { // D millimetres across
    const U = 9.65 - 10.3 * exp(-0.6 * D), T = D / 1000 / U, hit = loud * D * U * U * U * 1.0e-6 / max(far, 0.7), v = 0.5 + chance();
    if (kind === 0) { const f = 0.95 / T * (0.8 + 0.4 * chance()); ring(way, f, f * 3.4, hit * 2.2 * v, late); if (chance() < 0.4) bubble(way, 0.00035 + 0.0007 * chance() ** 1.5, hit * 0.5, late + T); } // wet stone: a tick, and often a bubble in the film of water on it
    else if (kind === 1) { const f = 190 + 520 * chance(); ring(way, f, f * 1.5, hit * 1.2 * v, late); ring(way, 0.45 / T, 2.4 / T, hit * 0.8, late); } // a leaf gives, like a little drum
    else if (kind === 2) { const f = 0.22 / T; ring(way, f, f * 4.5, hit * 0.9 * v, late); } // sand swallows it
    else { ring(way, 1.1 / T, 5 / T, hit * 0.6, late); if (D < 1.15 ? D > 0.8 : chance() < 0.55) bubble(way, D < 1.15 ? 0.00021 + 0.00004 * chance() : 0.0004 + 0.0016 * chance() ** 1.6, hit * (D < 1.15 ? 3 : 1.5), late + 0.012); } // water closes over it and keeps some air
  }
  function rain(n, dt) {
    const wet = 1.35 * here.wet * mix.rain * (1 + 0.16 * clamp(shower(dt), -2, 2) + 0.4 * (blow - 1)); who = 1; if (asks) { sum = 0; for (let k = 0; k < BED; k++) sways[k] = (1 + 0.16 * clamp(curtains[k](dt * EVERY), -2, 2)) ** 2;
    here.spots.forEach((s, i) => { const h = heard[i]; sum += s.loud; for (let k = 0; k < 4; k++) { h[k] += ((k === s.kind ? s.loud * s.loud : 0) - h[k]) * min(dt * EVERY / 0.6, 1); if (h[k] > 1e-5) spread(s.way / WAYS * TAU, 0.24, HUSH[k], h[k] * (0.0018 * wet) ** 2 * sways[s.way * BED / WAYS | 0]); } }); } // ground changes under a spot over half a second
    for (let m = some(dt * 4200 * wet * min(sum, 10.7) / 10.7); m > 0 && here.spots.length; m--) {
      const s = here.spots[chance() * here.spots.length | 0]; if (chance() > s.loud * 2.7) continue; const D = 0.9 - log(chance() + 1e-4) / 1.9; if (D < 5.5) drop(s.kind, s.way, sqrt(s.r * s.r + s.high * s.high) * 0.8, D, 3);
    }
  }

  /* ---- wind ----
     Air sheds whirls from whatever stands in it, a note of 0.2 × speed ÷ width: a grass blade whistles faintly, a twig lower. A thousand of them, each its own width, is the sigh of a field.
     It is a steady sea wind that breathes over many seconds and never on a beat. Everything it touches takes its loudness from the one speed, so they swell and ease together.
     The notes themselves stay put: a filter that slides is what makes a wind sound like a machine. */
  const breaths = [[0.45, 4], [0.6, 13], [0.65, 40]].map(([much, slow]) => { const go = wander(slow); return dt => much * clamp(go(dt), -2, 2); }), local = Array.from({ length: 12 }, () => wander(3.5)), FROM = -2.02, ear = [0, 1].map(() => [band(95, 0.6), band(260, 0.6), band(330, 0.5), band(1400, 0.5)]);
  const fields = Array.from({ length: 12 }, () => voice({ many: 0 })), cracks = Array.from({ length: 4 }, () => voice({ pipe: band(150, 15), third: band(450, 22), loud: 0 })); let blow = 1, U = 3; const EVEN = 3; // the speed at which each plant's note is set
  const stirs = u => { for (let j = 0; j < 8; j++) octaves[j] *= (u / 3.7) ** (2.4 + 0.3 * j); }; // small things answer a stronger wind more than large ones
  function wind(n, dt) {
    blow = 1; for (const b of breaths) blow += 0.085 * b(dt); const lift = clamp(log(max(here.high, 0.3) / 0.03) / log(1.7 / 0.03), 0.6, 1.5); // wind is slower near the ground
    U = max(3.7 * lift * blow, 0.4) * (1 - 0.45 * here.under);
    who = 2; const W = mix.wind, k = U / 5, V = here.air / 10; // Round our own ears, each its own turmoil, the ear to windward the louder. Flying or falling, we make more.
    ear.forEach((e, i) => { stir(spare); atEar[i].fill(0); const lean = 1 + 0.35 * sin(FROM - yaw) * (i ? 1 : -1); e[2].tune(170 + 22 * here.air); e[3].tune(500 + 75 * here.air);
      e[0].into(spare, atEar[i], 0.0125 * W * lean * k ** 2, n); e[1].into(spare, atEar[i], 0.006 * W * lean * k ** 2.2, n); e[2].into(spare, atEar[i], 0.006 * W * min(V * V, 4), n); e[3].into(spare, atEar[i], 0.0022 * W * min(V * V * V, 5), n); });
    who = 3; follow(fields, here.plants, dt, 0.25); if (asks) { hump(0.2 * EVEN / 0.0017, 1.1, 1); stirs(U); for (const s of here.spots) if (s.kind === 1) spread(s.way / WAYS * TAU, 0.3, octaves, (0.0028 * mix.plants * s.loud) ** 2); } // the turf itself, all round
    fields.forEach((f, i) => { const p = f.is; if (!p) return; const u = U * 0.8 * (1 + 0.05 * clamp(local[i](dt), -2, 2)), loud = mix.plants * f.gate * (f.many += (p.many - f.many) * min(dt / 0.25, 1)) * (u / 3.7) ** 1.5, a = wayOf(f.at);
      if (asks) { const each = 0.0145 * mix.plants * f.gate * f.many; hump(0.2 * EVEN / p.stem, 0.8, each * each); stirs(u); spread(f.at, 0.3, octaves); hump(0.2 * EVEN / p.leaf, 0.9, each * each * 0.42); stirs(u); spread(f.at, 0.3, octaves); }
      // Blades touch. Reeds are dry canes, and knock.
      for (let m = some(dt * 160 * loud); m > 0; m--) { const g = 1800 + 5200 * chance(); ring(wayOf(f.at + 0.3 * (chance() - 0.5)), g, g * 1.6, 0.009 * mix.plants * min(p.many, 1) * chance() ** 2); }
      if (p.reeds && chance() < dt * 5 * loud * p.reeds) { const g = 420 + 900 * chance(); ring(a, g, g * 0.28, 0.02 * mix.plants * min(p.many, 1) * chance()); ring(a, g * 2.7, g * 0.9, 0.01 * mix.plants * min(p.many, 1) * chance()); } });
    // Cracks between the columns are stopped pipes. Wind across the mouth is a rush of air, and the pipe keeps the part of it that fits: a breathy note set by the depth, there as long as it blows.
    who = 4; follow(cracks, here.gaps, dt, 0.1); cracks.forEach(c => { const g = c.is; if (!g) return; const f = AIR / 4 / (g.deep + 0.02), fit = 0.35 + 0.65 * exp(-((log(0.42 * U / g.wide / f) / 1.1) ** 2));
      c.loud += (k ** 2 * fit - c.loud) * min(dt / 0.8, 1); const loud = mix.gaps * c.gate * g.edge / max(c.far, 2.5) * c.loud; c.pipe.tune(f); c.third.tune(f * 3.02); stir(spare); c.pipe.add(spare, c.at, 0.17 * loud, n); c.third.add(spare, c.at, 0.035 * loud, n); });
  }

  /* ---- stone on stone ----
     A column climbing out of the sand sticks, strains and slips, over and over. Each slip strikes the whole column, and it answers with the notes of a bar of basalt. */
  const BAR = [1, 2.76, 5.40, 8.93, 13.3], pillars = Array.from({ length: 2 }, () => voice({ strain: 0, limit: 0.003, bars: BAR.map(() => ({ a: 0, b: 0 })), grind: band(420, 0.5), blow: new Float32Array(BLOCK) }));
  function stone(n) {
    who = 5; follow(pillars, here.columns, n / rate, 0.1);
    pillars.forEach(p => { const c = p.is, going = c ? min(c.fast, 0.6) : 0, near = 3.4 * mix.stone * p.gate / max(p.far, 3); p.blow.fill(0);
      if (going > 1e-4) for (let k = 0; k < n; k++) { p.strain += going / rate; if (p.strain > p.limit) { const hard = p.limit / 0.003; p.strain = 0; p.limit = 0.0014 + 0.005 * chance() ** 2; for (let j = 0; j < 24 && k + j < n; j++) p.blow[k + j] += hard * sin(Math.PI * j / 24) * 0.5; } }
      const f0 = 0.9 / ((c?.tall ?? 5) ** 2) * 1.03 * 4800 * 0.55, out = ways[wayOf(p.at)]; let told = 0;
      p.bars.forEach((m, j) => { const f = max(f0 * BAR[j], 34 * (j + 1)), d = exp(-(9 + f * 0.045) / rate), w = TAU * f / rate, x1 = 2 * d * cos(w), x2 = d * d, g = 0.030 * sin(w) / (1 + j * 0.5); let a = m.a, b = m.b; if (going <= 1e-4 && abs(a) + abs(b) < 1e-7) { m.a = m.b = 0; return; } for (let k = 0; k < n; k++) { const y = x1 * a - x2 * b + p.blow[k] * g; b = a; a = y; out[k] += y * near * 0.6; told += y * y; } m.a = a; m.b = b; }); heat[who * ROW + wayOf(p.at)] += told * (near * 0.6) ** 2 / rate;
      stir(spare); p.grind.add(spare, p.at, going > 1e-4 ? 0.05 * near * sqrt(going / 0.1) * (0.7 + 0.3 * chance()) : 0, n); // sand running off it
      for (let m = some(n / rate * going * 1800); m > 0; m--) pebble(wayOf(p.at), 0.003 + 0.009 * chance() ** 2, 0.05 * near * chance() ** 2);
    });
  }

  /* ---- once only: a drip off the eaves, a step, a landing ---- */
  function hear(what) {
    if (what.mix) return Object.assign(want, what.mix); if (what.watch !== undefined) { watching = what.watch; return; } if (!what.of) return arrange(what);
    const { of, at = 0, far = 1.6, on = 'stone', hard = 0.3 } = what, way = wayOf(at), kind = SURE[on] ?? 0; who = of === 'drip' ? 7 : 6;
    if (of === 'drip') {
      /* A heavy drop at six metres a second does not ring, it bursts: a crack of noise as long as the drop takes to flatten. Up goes a crown, which patters down over the next half second.
         And the water may close over a pocket of air, or two, or none. Only that air has a note, and the note climbs. */
      const D = 4.4 + 1.4 * chance(), top = 9.65 - 10.3 * exp(-0.6 * D), U = top * sqrt(1 - exp(-19.62 * what.fell / (top * top))), T = D / 1000 / U, late = what.late ?? 0, hit = mix.drips * 0.11 * D / 5 * (U / 6.2) ** 3 * 10 ** (0.15 * bell()) / max(far, 1.2), pool = what.pool ?? 0, wall = wayOf(at + 1.2 + 3.6 * chance()), back = 0.005 + 0.006 * chance();
      for (let k = 0; k < 7; k++) { const f = 700 * 14 ** chance(), damp = f * (3 + 2 * chance()), loud = hit * 0.9 * (1500 / f) ** 0.35 * (chance() < 0.5 ? -1 : 1), when = late + chance() * 0.6 * T; ring(way, f, damp, loud, when); if (k < 3) ring(wall, f, damp, loud * 0.22, when + back); } // and once more off the stone
      for (let k = (8 + 32 * chance() ** 2) * clamp(2 / far, 0.1, 1) + chance() | 0; k > 0; k--) { const v = 0.4 + 1.8 * chance() ** 1.5, d = 0.3 + 0.9 * chance() ** 2, f = min(1500 * v / d * (0.7 + 0.8 * chance()), 14000); ring(wayOf(at + 0.25 * bell() / max(far, 1)), f, f * 2.5, hit * 0.16 * d * (v / 1.5) ** 2 * chance(), late + T + 2 * v / 9.81 * (0.8 + 0.4 * chance())); }
      let odds = 0.15 + 0.8 * pool, when = late + T; for (let k = 0; k < 3 && chance() < odds; k++) { odds *= 0.45; const r = clamp(0.0011 * exp(0.45 * bell()), 0.0004, 0.0035), loud = hit * 0.24 * 10 ** (0.3 * bell()) * (r / 0.001) ** 0.8, glide = 0.06 + 0.08 * chance(), damp = 0.13 / r + 0.0072 * r ** -1.5 + 60; when += 0.006 + 0.35 * sqrt(r / 9.81) * (1 + 2 * chance()); ring(way, 3.26 / r, damp, loud, when, glide); ring(wall, 3.26 / r, damp, loud * 0.2, when + back, glide); }
    } else if (of === 'step') {
      /* A foot is a weight set down, rolled and pushed off: the heel's thud, the sole meeting the ground, then the toe, all within `roll` seconds. The faster we go the shorter and heavier it is. */
      const roll = what.roll ?? 0.45, g = mix.feet * hard * 10 ** (0.1 * bell()), foot = here.yaw + (what.left ? -0.3 : 0.3), under = () => wayOf(foot + 0.7 * bell()), soft = [1, 0.75, 0.8, 0.7][kind], tone = (what.left ? 0.97 : 1.03) * (1 + 0.05 * bell()), toe = roll * (0.55 + 0.1 * chance());
      // Four notes of the weight coming down; the upper two are what a small speaker can still say.
      for (const [f, loud] of [[60, 0.060], [95, 0.054], [160, 0.050], [240, 0.041]]) for (const side of [-1.5, 1.5]) { const q = f * tone * (0.96 + 0.08 * chance()); ring(wayOf(here.yaw + side), q, q * 1.6, loud * g * soft, 0.004 * chance()); ring(wayOf(here.yaw + side), q * 1.1, q * 1.8, loud * g * soft * 0.4, toe); }
      if (kind === 0 || kind === 2) for (let k = some(34 * hard); k > 0; k--) { const f = 1500 * 5.3 ** chance(); ring(under(), f, f * 1.8, 0.030 * g * chance(), roll * (0.6 + 0.4 * sqrt(chance()))); } // the sole dragging as it leaves
      // Grains let go as the weight comes on, and again under the toe.
      const grain = (many, f, wide, loud, damp = 1.6) => { for (let k = some(many * (0.5 + hard)); k > 0; k--) { const q = f * exp(wide * bell()), last = chance() < 0.4; ring(under(), q, q * damp, loud * g * chance() ** 2, last ? roll * (0.55 + 0.35 * chance()) : roll * 0.32 * chance() ** 1.4); } };
      if (kind === 0) { grain(22, 420, 0.45, 0.10, 2.6); grain(26, 2300, 0.55, 0.12, 2); for (let k = some(4); k > 0; k--) bubble(under(), 0.0006 + 0.0012 * chance(), 0.02 * g, 0.03 + roll * chance()); } // a sole on wet stone, and its grit
      else if (kind === 1) { grain(70, 1700, 0.6, 0.12); grain(24, 480, 0.4, 0.13, 1.9); } // blades bent down and let go
      else if (kind === 2) { grain(120, 1900, 0.55, 0.13, 2.4); grain(26, 380, 0.4, 0.12, 2.4); } // sand giving way
      else { grain(26, 520, 0.5, 0.13, 2); for (let k = some(46 * (0.5 + hard)); k > 0; k--) bubble(under(), 0.0009 + 0.006 * chance() ** 2, 0.0028 * g, 0.02 + roll * 0.9 * chance()); }
    }
  }
  function arrange(s) {
    Object.assign(here, s);
    (s.shore ?? []).forEach((h, k) => { const q = shores[k]; if (!q) return; const off = ((h.p - q.p) % 1 + 1.5) % 1 - 0.5; if (q.p < 0 || abs(off) > 0.12) q.p = h.p; else q.p = max(q.p + off * 0.2, 0); }); // kept in step with the foam that is drawn
  }

  /* ---- the head ----
     Each way reaches the two ears a little apart, and the farther ear is in the shadow of the skull. Behind us, the ears' own shells dull it. */
  const LONG = 256, lines = ways.map(() => new Float32Array(LONG)), ears = [-1, 1].map(side => ways.map(() => ({ side, z: 0, x: 0, late: 20, al: 1 }))), ACROSS = 0.0875; let at = 0, yaw = 0, begun = false;
  const four = [557, 709, 887, 1021].map(n => ({ b: new Float32Array(Math.round(n * rate / 48000)), i: 0, z: 0 })), dry = [new Float32Array(BLOCK), new Float32Array(BLOCK)], room = new Float32Array(BLOCK), rest = new Int16Array(WAYS); let under = 0, still = 0, water = 0, lo = 0, ro = 0;
  function head(L, R, n) {
    let off = ((here.yaw - yaw) % TAU + TAU * 1.5) % TAU - Math.PI; if (!begun) { yaw = here.yaw; off = 0; begun = true; } yaw += off * min(n / rate * 25, 1);
    dry[0].set(atEar[0]); dry[1].set(atEar[1]); room.fill(0); const B = 2 * AIR / ACROSS, k = 2 * rate, a1 = (B - k) / (B + k), over = 1 / (B + k);
    for (let w = 0; w < WAYS; w++) {
      const line = lines[w], src = ways[w], angle = w / WAYS * TAU - yaw, back = max(-cos(angle), 0); let any = 0; for (let i = 0; i < n; i++) any += abs(src[i]); if (any) rest[w] = 512; else if (rest[w] > 0) rest[w] -= n; else { ears[0][w].cold = ears[1][w].cold = true; continue; } // a silent way costs nothing
      for (let i = 0; i < n; i++) { line[at + i & LONG - 1] = src[i]; room[i] += src[i]; }
      for (let e = 0; e < 2; e++) {
        const q = ears[e][w], out = dry[e], c = clamp(sin(angle) * q.side, -1, 1), th = Math.acos(c), late = ACROSS / AIR * (th < Math.PI / 2 ? 1 - c : 1 + th - Math.PI / 2) * rate + 2, al = (1.05 + 0.95 * cos(min(th / 2.618, 1) * Math.PI)) * (1 - 0.32 * back);
        if (q.cold) { q.cold = false; q.late = late; q.al = al; q.z = q.x = 0; } const step = (late - q.late) / n, turn = (al - q.al) / n; let d = at + LONG - q.late, g = q.al * k, z = q.z, x0 = q.x;
        for (let i = 0; i < n; i++) { d += 1 - step; g += turn * k; const p = d - 1, j = p | 0, u = p - j, x = line[j & LONG - 1] * (1 - u) + line[j + 1 & LONG - 1] * u, y = ((B + g) * x + (B - g) * x0) * over - a1 * z; x0 = x; z = y; out[i] += y; }
        q.late = late; q.al = al; q.z = z; q.x = x0;
      }
    }
    at = at + n & LONG - 1;
    // Under the stone roof the sound comes back off it and the pillars for a moment.
    under += (here.under - under) * 0.006; const sunk = here.deep > 0 ? 0.045 : 1, [A, B4, C, E] = four;
    for (let i = 0; i < n; i++) {
      const a0 = A.b[A.i], b0 = B4.b[B4.i], c0 = C.b[C.i], d0 = E.b[E.i], h = (a0 + b0 + c0 + d0) / 2, x = room[i] * 0.16;
      A.b[A.i] = (A.z += ((a0 - h) * 0.74 - A.z) * 0.42) + x; B4.b[B4.i] = (B4.z += ((b0 - h) * 0.74 - B4.z) * 0.42) + x; C.b[C.i] = (C.z += ((c0 - h) * 0.74 - C.z) * 0.42) + x; E.b[E.i] = (E.z += ((d0 - h) * 0.74 - E.z) * 0.42) + x;
      if (++A.i === A.b.length) A.i = 0; if (++B4.i === B4.b.length) B4.i = 0; if (++C.i === C.b.length) C.i = 0; if (++E.i === E.b.length) E.i = 0;
      let l = (dry[0][i] + (a0 - c0) * under * 0.8) * 1.5, r = (dry[1][i] + (b0 - d0) * under * 0.8) * 1.5; if (sunk < 1 || water > 0.001) { water += ((sunk < 1 ? 1 : 0) - water) * 0.0004; lo += (l - lo) * 0.045; ro += (r - ro) * 0.045; l += (lo * 1.4 - l) * water; r += (ro * 1.4 - r) * water; }
      still += (1 - still) * 0.00003; L[i] = l * still; R[i] = r * still; // comes in gently
    }
  }
  return { hear, mix, here, get live() { return live; }, get lost() { return lost; }, get most() { return cap; }, set most(n) { cap = clamp(n | 0, 60, MOST); }, get speed() { return U; },
    heard() { if (!watching || heatFor < 0.06) return null; const out = heat.map(v => v / heatFor); heat.fill(0); heatFor = 0; return out; }, // power, a row to each source
    run(L, R, n = L.length) {
    for (let from = 0; from < n; from += BLOCK) { const m = min(BLOCK, n - from), dt = m / rate; for (const w of ways) w.fill(0); for (const k of NAMES) mix[k] += (want[k] - mix[k]) * min(dt / 0.05, 1); heatFor += dt; now = dt; asks = beat++ % EVERY === 0; if (asks) for (const b of bed) b.goal.fill(0); if (heatFor > 1) { heat.fill(0); heatFor = dt; } wind(m, dt); rain(m, dt); surf(m, dt); pourBed(m, dt); stone(m); ringing(m); head(L.subarray(from, from + m), R.subarray(from, from + m), m); }
  } };
}
