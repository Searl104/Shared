/* The twelve days are counted from the sunset when the two moons meet: that is where day one begins, and each day runs from sunset to sunset. The sky itself reckons from a sunrise, FIRST days earlier, and so do the times below. */
const FIRST = 1.5;
/* What comes round every twelve days, in days: when its sign on the ring wakes, when it begins and when it ends.
   In order: the Twin Lanterns, the Meeting, the Crown, the Starwatch, the Long Shadow, the Lesser's Reign. */
const COMING = [[1, 1.577, 1.635], [4, 4.369, 4.432], [4.50, 4.675, 4.91], [7, 7.17, 7.231], [7.42, 7.51, 7.908], [10, 10.369, 10.432]], AWAY = 0.08, STAND = 0.25, CLIMB = 0.08; // how long a sign takes to die down after; how long its column stands at full height, and how long it takes to climb or sink
/* Where the six rise, a hollow is kept clear for each: no stones in it, and the sand scooped away. Part of the land, like HEAPS: if those columns are moved, move these too. */
const WELLS = [[-54.9, -345.4], [203.2, -159.4], [274.2, 179.6], [-54.9, 284.6], [-221.2, 85.6], [-235, -114.4]], WELL = { wide: 13, deep: 1.7, clear: 12.9 };
function wellAt(x, z) { // 0 on open ground to 1 in the bottom of one
  for (const [i, j] of WELLS) {
    const dx = x - i, dz = z - j, far = Math.hypot(dx, dz); if (far > WELL.wide) continue;
    const a = Math.atan2(dz, dx), t = Math.min(Math.max((WELL.wide * (0.90 + 0.06 * Math.sin(a * 2 + i) + 0.04 * Math.sin(a * 5 + j)) - far) / 6.5, 0), 1);
    return t * t * (3 - 2 * t);
  }
  return 0;
}
/* Earth heaped by hand about the feet of the six columns by the shore. It is part of the land, not something the recipes know of:
   if those columns are moved, these places have to be moved with them. */
const HEAPS = [[-129.44, 167.94], [-88.7, 178.17], [-77.2, 218.56], [-106.42, 248.72], [-147.16, 238.49], [-158.66, 198.1]], HEAP = { wide: 10.5, rise: 2.0 };
function heapAt(x, z) { // 0 on open ground to 1 against the stone
  let most = 0;
  for (const [i, j] of HEAPS) {
    const dx = x - i, dz = z - j, far = Math.hypot(dx, dz); if (far > HEAP.wide) continue;
    const a = Math.atan2(dz, dx), wide = HEAP.wide * (0.84 + 0.09 * Math.sin(a * 2 + i) + 0.06 * Math.sin(a * 5 + j)), t = Math.min(Math.max((wide - far) / (wide - 2.6), 0), 1);
    most = Math.max(most, t * t * (3 - 2 * t) * 0.65 + t * 0.35 * t);
  }
  return most;
}
/* The trail: worn earth from the foot of the platform's stair down through the ring to the beach. TRAIL is its middle line, smoothed, a point every unit or so. */
const smoothed = p => {
  const line = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]));
    for (let k = 0; k < n; k++) { const t = k / n, at = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); line.push([at(0), at(1)]); }
  }
  line.push(p[p.length - 1]);
  return line;
};
const TRAIL = smoothed([[-7.2, 5], [-5.6, 10.5], [-3.6, 17], [-3.9, 24], [-6.6, 31.1], [-7.6, 38], [-7.8, 45], [-10, 52], [-15, 58], [-22, 64.5], [-30, 70], [-45, 82], [-57, 95], [-66, 108], [-73, 120], [-79.5, 132.5], [-88, 144.5], [-98.5, 155.5], [-107, 167.6], [-112, 180.5], [-114.4, 193.5], [-113.6, 206.5], [-108.4, 218.5], [-99.2, 228.6], [-88.6, 237.2], [-82.6, 245], [-79.6, 254], [-76.21, 265.95]]);
const SPUR = smoothed([[-84.4, 242.2], [-81, 245], [-77.4, 246.6], [-73, 246.6]]); // the side path to the pebbles, a little narrower
const PEBBLES = smoothed([[-52.0, 245.6], [-50.6, 248.4], [-51.0, 251.5], [-53.2, 253.6], [-56.3, 254.3], [-57.6, 256.7], [-59.8, 258.0], [-62.4, 257.7], [-66.3, 259.4], [-70.6, 258.6], [-73.3, 255.2], [-73.6, 250.8], [-75.5, 249.4], [-76.7, 247.4], [-76.5, 245.2], [-75.4, 243.1], [-75.6, 239.6], [-74.1, 236.5], [-71.1, 234.8], [-67.6, 234.7], [-65.9, 233.2], [-63.7, 232.9], [-61.6, 233.9], [-58.6, 233.1], [-55.7, 233.8], [-54.1, 236.4], [-54.0, 239.5], [-51.8, 241.0], [-51.1, 243.2], [-52.0, 245.6]]); // the rim of the pebbled ground
const TRACK = { x: -136, z: -6, wide: 144, long: 300, reach: 10, half: 3.5 }; // the ground its map covers, how far from the line it measures, half the path's width
let trailField = null;
function trailMap() { // red: distance from the nearest path's middle; green: how far inside the pebbles, 0.5 at their rim. Half a unit to a cell
  if (trailField) return trailField;
  const W = TRACK.wide * 2, H = TRACK.long * 2, far = new Uint8Array(W * H * 2).fill(255), R = TRACK.reach;
  for (let k = 1; k < far.length; k += 2) far[k] = 0;
  const each = (line, put) => {
    for (let n = 0; n < line.length - 1; n++) {
      const [ax, az] = line[n], [bx, bz] = line[n + 1], ux = bx - ax, uz = bz - az, ll = ux * ux + uz * uz || 1;
      const i0 = Math.max(Math.floor((Math.min(ax, bx) - R - TRACK.x) * 2), 0), i1 = Math.min(Math.ceil((Math.max(ax, bx) + R - TRACK.x) * 2), W - 1), j0 = Math.max(Math.floor((Math.min(az, bz) - R - TRACK.z) * 2), 0), j1 = Math.min(Math.ceil((Math.max(az, bz) + R - TRACK.z) * 2), H - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = TRACK.x + (i + 0.5) / 2, z = TRACK.z + (j + 0.5) / 2, t = Math.min(Math.max(((x - ax) * ux + (z - az) * uz) / ll, 0), 1); put((j * W + i) * 2, Math.hypot(x - ax - ux * t, z - az - uz * t), x, z);
      }
    }
  };
  each(TRAIL, (k, d) => { far[k] = Math.min(far[k], d / R * 255); });
  each(SPUR, (k, d) => { far[k] = Math.min(far[k], (d + 0.9) / R * 255); });
  const rim = new Map(); each(PEBBLES, (k, d, x, z) => { if (d < (rim.get(k)?.[0] ?? 99)) rim.set(k, [d, x, z]); });
  for (const [k, [d, x, z]] of rim) { let inside = false; for (let n = 0; n < PEBBLES.length - 1; n++) { const [ax, az] = PEBBLES[n], [bx, bz] = PEBBLES[n + 1]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside; } far[k + 1] = Math.min(Math.max(0.5 + (inside ? d : -d) / (2 * R), 0), 1) * 255; }
  for (let j = 0; j < H; j++) { let last = 0; for (let i = 0; i < W; i++) { const k = (j * W + i) * 2; if (rim.has(k)) last = far[k + 1]; else if (last > 230) far[k + 1] = 255; } } // the middle, farther in than we measured
  return trailField = { W, H, far };
}
function trailOff(x, z) { // how far from the middle of the nearest path, up to TRACK.reach
  const { W, H, far } = trailMap(), i = Math.floor((x - TRACK.x) * 2), j = Math.floor((z - TRACK.z) * 2);
  return i < 0 || j < 0 || i >= W || j >= H ? TRACK.reach : far[(j * W + i) * 2] / 255 * TRACK.reach;
}
function pebbled(x, z) { // how far inside the pebbled ground; less than nothing outside it
  const { W, H, far } = trailMap(), i = Math.floor((x - TRACK.x) * 2), j = Math.floor((z - TRACK.z) * 2);
  return i < 0 || j < 0 || i >= W || j >= H ? -TRACK.reach : (far[(j * W + i) * 2 + 1] / 255 - 0.5) * 2 * TRACK.reach;
}
