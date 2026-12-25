const PLANTS = [
  { id: 'thorn', skins: { ball: LEAF }, build({ dice, V, ball, leaf, tube }) {
    const bark = [0.135, 0.105, 0.085], pads = [];
    const limb = (a, b, thick, deep) => {
      const mid = a.clone().lerp(b, 0.5).add(V(dice(-0.2, 0.2), dice(0.1, 0.4), dice(-0.2, 0.2)));
      tube({ a, b: mid, thick, thin: thick * 0.8, tint: bark }); tube({ a: mid, b, thick: thick * 0.8, thin: thick * 0.5, tint: bark, swayB: 0.05 });
      if (!deep) return pads.push(b);
      for (let k = 0; k < 3; k++) limb(b, b.clone().add(V(dice(0.2, 2.3) , dice(0.25, 0.95), dice(-1.5, 1.2))), thick * 0.5, deep - 1);
    };
    limb(V(-2.0, -0.2, 0.7), V(-1.3, 1.9, 0.5), 0.27, 1); limb(V(-1.9, -0.2, 0.6), V(0.0, 1.6, -0.6), 0.22, 1); limb(V(0.0, 1.6, -0.6), V(1.5, 2.2, -1.1), 0.13, 1);
    for (const p of pads) {
      const w = dice(0.8, 1.15), h = w * 0.45;
      ball({ at: p.clone().add(V(0.25, 0.05, 0)), size: V(w * 0.95, h * 0.76, w * 0.8), detail: 0, tint: [0.026, 0.058, 0.024], rough: 0.15 });
      for (let k = 0; k < 74; k++) {
        const y = dice(-0.35, 1), a = dice(0, 6.283), r = Math.sqrt(1 - y * y), n = V(Math.cos(a) * r, y, Math.sin(a) * r), at = p.clone().add(V(0.25 + n.x * w, 0.05 + n.y * h, n.z * w * 0.85)), light = 0.55 + 0.45 * Math.max(y, 0), warm = dice();
        leaf({ at, way: n.add(V(1.0, dice(-0.1, 0.5), dice(-0.6, 0.3))).normalize(), size: dice(0.38, 0.62), wide: 0.34, tint: [(0.085 + 0.06 * warm) * light, (0.185 + 0.03 * warm) * light, 0.050 * light], sway: 0.12, tip: 1.4 });
      }
    }
  } },
  { id: 'bracken', understudies: true, skins: { blade: (long, wide, rank) => rank < 0 ? LEAF : STALK }, build({ dice, V, mix, around, blade, leaf, LEE }) {
    const N = 18, HALVES = [0, 8, 4, 10, 2, 12, 6, 13, 1, 9, 5, 11, 3, 7]; // every other leaflet goes first, then every other of those
    for (let f = 0; f < N; f++) {
      const turn = around(f, N, 0.35), inner = f % 3 === 0, long = dice(3.2, 4.8), lean = inner ? dice(0.08, 0.25) : dice(0.4, 0.75), bow = dice(1.1, 1.6), rust = dice() ** 5, PAIRS = 13, p = V(Math.cos(turn) * 0.25, 0, Math.sin(turn) * 0.25);
      const green = mix([0.105, 0.215, 0.050], [0.34, 0.155, 0.045], rust);
      blade({ from: p, turn, lean, bow, long, wide: 0.055, steps: 6, low: [0.13, 0.10, 0.05], high: green, lee: 0.2 });
      // Its understudy: the whole frond as one toothed blade.
      blade({ from: p, turn, lean, bow, long, wide: long * 0.27, steps: 5, low: green.map(v => v * 0.7), high: mix(green, [0.30, 0.17, 0.05], rust * 0.6).map(v => v * 1.15), lee: 0.2, rank: -0.02 - (f * 7 % N) / N, shape: t => t < 0.12 ? 0.05 : Math.pow(1 - (t - 0.12) / 0.88, 0.75) * (Math.round(t * 5) % 2 ? 1.12 : 0.82) });
      const out = V(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(LEE, 0.2);
      for (let k = 0; k <= 60; k++) {
        const t = k / 60, tilt = lean + bow * t * t, way = V(out.x * Math.sin(tilt), Math.cos(tilt), out.z * Math.sin(tilt)).normalize();
        if (k > 7 && k % 4 === 0) for (const side of [-1, 1]) {
          const flat = V(-Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(side), n = way.clone().cross(flat).multiplyScalar(-side), u = Math.max(t - 0.12, 0) / 0.88, size = long * 0.36 * Math.pow(1 - u, 0.75) + 0.12;
          leaf({ at: p, way: flat.addScaledVector(way, 0.45).add(V(0, -0.12, 0)).normalize(), size, wide: 0.17, tint: mix(green, [0.30, 0.17, 0.05], u * rust), up: n.y < 0 ? n.negate() : n, sway: 0.10 * long * t * t, tip: 1.3, rank: STAY + 0.59 * ((HALVES[k / 4 - 2] + f / N * 0.9) / 14) });
        }
        p.addScaledVector(way, long / 60);
      }
    }
  } },
  { id: 'reed', understudies: true, skins: { blade: long => long > 5.5 ? STALK : BLADE }, build({ dice, V, blade, LEE }) {
    for (let k = 0; k < 17; k++) {
      const a = k * 2.4, r = 0.32 * Math.sqrt(k) * 1.15, from = V(Math.cos(a) * r, 0, Math.sin(a) * r), long = dice(6.2, 9.0), turn = dice(0, 6.283), lean = dice(0.02, 0.10), bow = dice(0.10, 0.24);
      const straw = [0.30, 0.25, 0.115], green = [0.165, 0.235, 0.080], out = V(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(LEE, 0.6), p = from.clone();
      const second = -0.02 - (k * 5 % 17) / 17;
      for (const face of [0, 1.57, 2.7]) blade({ from, turn, lean, bow, long, wide: face > 2 ? 0.13 : 0.075, steps: face > 2 ? 2 : 5, rank: face > 2 ? second : undefined, low: straw, high: green, face, lee: 0.6, shape: t => 1 - t * 0.6 });
      for (let j = 1; j <= 20; j++) {
        const t = j / 20, tilt = lean + bow * t * t; p.addScaledVector(V(out.x * Math.sin(tilt), Math.cos(tilt), out.z * Math.sin(tilt)).normalize(), long / 20);
        if (j > 4 && j < 18 && j % 3 === k % 3) blade({ from: p.clone(), turn: -0.45 + dice(-0.9, 0.9) + (j % 2 ? 0 : 2.6), lean: 0.55, bow: 1.25, long: dice(1.7, 2.7), wide: 0.13, steps: 4, low: green, high: [0.27, 0.32, 0.12], dark: 0.8, base: t * t * long * 0.1, shape: u => Math.sin(Math.min(u * 1.1 + 0.25, 1) * Math.PI * 0.9 + 0.2) });
      }
      blade({ from: p.clone().add(V(0, -1.2, 0)), turn: -0.45, lean: 0.10, bow: 0.55, long: 2.3, wide: 0.36, steps: 4, low: [0.25, 0.155, 0.125], high: [0.50, 0.38, 0.30], dark: 0.9, base: long * 0.09, face: k * 0.9, rank: second, shape: t => 0.25 + 0.75 * Math.sin(Math.PI * Math.pow(t, 0.8)) });
      for (let j = 0; j < 13; j++) blade({ from: p.clone().add(V(0, -1.3 + j * 0.11, 0)), turn: -0.45 + dice(-1.5, 1.5), lean: 0.12 + j * 0.02, bow: dice(0.7, 1.3), long: dice(0.8, 1.35), wide: 0.10, steps: 3, low: [0.25, 0.155, 0.125], high: [0.50, 0.38, 0.30], dark: 0.9, base: long * 0.09 });
    }
  } },
  { id: 'rush', understudies: true, skins: { blade: () => STALK }, build({ last, dice, V, blade, ball }) {
    for (let k = 0; k < 92; k++) {
      const a = k * 2.4, r = 0.085 * Math.sqrt(k), t = k / 92, from = V(Math.cos(a) * r, 0, Math.sin(a) * r), dry = dice() < 0.14, long = dice(3.0, 4.7) * (1 - t * 0.15);
      const p = blade({ from, turn: a + dice(-0.4, 0.4), lean: 0.03 + t * 0.42, bow: dice(0.10, 0.38), long, wide: 0.062, steps: 4, low: [0.075, 0.115, 0.035], high: dry ? [0.42, 0.33, 0.14] : [0.150, 0.275, 0.075], face: dice(0, 3.14), shape: u => 1 - u * 0.55 });
      if (k % 4 === 0) ball({ at: p, size: V(0.12, 0.15, 0.12), tint: [0.27, 0.155, 0.065], sway: long * 0.1, rough: 0.2, rank: last() });
    }
    for (let k = 0; k < 16; k++) blade({ from: V(0, 0, 0), turn: k * 2.4, lean: 0.05 + k * 0.026, bow: 0.25, long: 4.0 - k * 0.05, wide: 0.17, steps: 2, low: [0.075, 0.115, 0.035], high: k % 6 ? [0.150, 0.265, 0.075] : [0.32, 0.22, 0.09], face: k * 1.3, rank: -0.02 - (k * 7 % 16) / 16, shape: u => 1 - u * 0.4 });
  } },
  { id: 'marram', understudies: true, skins: { blade: (long, wide) => wide < 0.06 ? STALK : BLADE }, build({ last, dice, V, blade, LEE }) {
    for (let k = 0; k < 110; k++) {
      const a = k * 2.4, r = 0.10 * Math.sqrt(k), t = k / 110, dry = dice() < 0.3;
      blade({ from: V(Math.cos(a) * r, 0, Math.sin(a) * r), turn: a + dice(-0.5, 0.5), lean: 0.05 + t * 0.5, bow: dice(0.5, 1.35), long: dice(2.6, 4.4), wide: 0.075, steps: 5, low: [0.135, 0.150, 0.060], high: dry ? [0.56, 0.45, 0.21] : [0.275, 0.345, 0.135], lee: 0.75 });
    }
    for (let k = 0; k < 16; k++) blade({ from: V(0, 0, 0), turn: k * 2.4, lean: 0.06 + k * 0.03, bow: 0.8, long: k % 5 ? 3.5 : 4.4, wide: 0.21, steps: 2, low: [0.135, 0.150, 0.060], high: k % 5 ? [0.310, 0.350, 0.145] : [0.52, 0.42, 0.21], lee: 0.75, rank: -0.02 - (k * 7 % 16) / 16, shape: u => 1 - u * 0.4 });
    for (let k = 0; k < 7; k++) { const from = V(dice(-0.4, 0.4), 0, dice(-0.4, 0.4)), o = { from, turn: dice(0, 6.28), lean: 0.08, bow: 0.28, lee: 0.7 }, tall = dice(3.6, 4.6), p = blade({ ...o, long: tall, wide: 0.05, steps: 5, low: [0.25, 0.22, 0.10], high: [0.46, 0.37, 0.18], shape: () => 1 }); blade({ rank: last(), from: p, turn: o.turn, lean: 0.36, bow: 0.25, lee: 0.7, long: 1.0, wide: 0.12, steps: 4, low: [0.50, 0.39, 0.20], high: [0.62, 0.49, 0.27], dark: 1, base: tall * 0.1, shape: t => Math.sin(Math.min(t + 0.15, 1) * 3.0) }); }
  } },
  { id: 'eelgrass', understudies: true, build({ dice, V, blade }) {
    for (let k = 0; k < 12; k++) blade({ from: V(Math.cos(k * 2.4) * k * 0.11, 0, Math.sin(k * 2.4) * k * 0.11), turn: -0.2 + (k % 5) * 0.15 - 0.3, lean: 0.18, bow: 0.9, long: 3.2, wide: 0.34, steps: 2, low: [0.085, 0.180, 0.065], high: [0.255, 0.480, 0.150], lee: 0.5, sway: 2.6, rank: -0.02 - (k * 5 % 12) / 12, shape: () => 1 });
    for (let k = 0; k < 64; k++) { const a = k * 2.4, r = 0.19 * Math.sqrt(k); blade({ from: V(Math.cos(a) * r, 0, Math.sin(a) * r), turn: dice(-0.9, 0.5), lean: dice(0.05, 0.30), bow: dice(0.5, 1.25), long: dice(2.0, 3.9), wide: 0.115, steps: 7, low: [0.085, 0.180, 0.065], high: [0.255, 0.480, 0.150], lee: 0.5, twist: dice(-1.4, 1.4), sway: 2.6, shape: t => t > 0.92 ? 0.6 : 1 }); }
  } },
];

