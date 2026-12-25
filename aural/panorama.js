/* What each ear hears, as a picture: all the way round from left to right, and from overhead to underfoot, with straight ahead in the middle. Every sound is painted in its own colour in the direction it reaches the head from, brighter the louder.
   Sounds are gathered once, by compass direction, so turning the head only slides the picture. The two ears then differ by the head between them: it shades high, crisp sounds from the far ear, while low ones wrap around it. */
import { KINDS } from './listening.js';
const W = 120, H = 60, SPREAD = 1.5, MEMORY = 1.4, WRAPS = { surf: 0.75, roof: 0.75, sand: 0.6, fire: 0.45 }; // cells; how far each sound is smeared; seconds; the share of a sound the head does not shade
const part = v => v - Math.floor(v);
export function makePanorama(canvases) { // [left, right]
  const crisp = new Float32Array(W * H * 4), low = new Float32Array(W * H * 4), small = document.createElement('canvas'); small.width = W; small.height = H; // red, green, blue and loudness in each cell
  const pen = small.getContext('2d'), image = pen.createImageData(W, H), tint = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, [v.color >> 16, v.color >> 8 & 255, v.color & 255]])); let count = 0, since = 1;
  return {
    forget() { crisp.fill(0); low.fill(0); count = 0; },
    age(dt, rays) { const f = Math.exp(-dt / MEMORY); for (let k = 0; k < crisp.length; k++) { crisp[k] *= f; low[k] *= f; } count = count * f + rays; },
    heard(d, kind, w) { // a sound of this kind and strength came from direction d
      if (!(w > 0)) return; const y = Math.acos(Math.min(Math.max(d[1], -1), 1)) / Math.PI * H, x = part(Math.atan2(d[0], -d[2]) / (2 * Math.PI)) * W, thin = Math.max(Math.sin(y / H * Math.PI), 0.12), wide = Math.min(SPREAD / thin, 12), c = tint[kind], wrap = WRAPS[kind] ?? 0.2, rx = Math.ceil(wide * 2), ry = Math.ceil(SPREAD * 2);
      const share = w / (thin * 2 * Math.PI * wide * SPREAD); // the rows near the top and bottom of the picture are stretched
      for (let j = Math.max(Math.floor(y) - ry, 0); j <= Math.min(Math.floor(y) + ry, H - 1); j++) for (let i = Math.floor(x) - rx; i <= Math.floor(x) + rx; i++) {
        const v = share * Math.exp(-0.5 * (((i + 0.5 - x) / wide) ** 2 + ((j + 0.5 - y) / SPREAD) ** 2)), at = (j * W + (i + W) % W) * 4;
        for (let k = 0; k < 4; k++) { const e = v * (k < 3 ? c[k] : 1); low[at + k] += e * wrap; crisp[at + k] += e * (1 - wrap); }
      }
    },
    draw(yaw, dt) { // yaw: which way we face, 0 toward -z
      if ((since += dt) < 0.05) return; since = 0; const scale = W * H * 2 / Math.PI / Math.max(count, 1), out = image.data; // as loud as the average ray in that direction
      canvases.forEach((canvas, ear) => {
        for (let j = 0; j < H; j++) { const level = Math.sin((j + 0.5) / H * Math.PI); for (let i = 0; i < W; i++) {
          const turn = (i + 0.5) / W * 2 * Math.PI - Math.PI, side = Math.sin(turn) * level * (ear ? 1 : -1), shade = 0.06 + 0.94 * ((1 + side) / 2) ** 1.5, x = part((turn - yaw) / (2 * Math.PI)) * W - 0.5, a = (Math.floor(x) + W) % W, b = (a + 1) % W, f = part(x), A = (j * W + a) * 4, B = (j * W + b) * 4, at = (j * W + i) * 4;
          const get = k => (crisp[A + k] * (1 - f) + crisp[B + k] * f) * shade + low[A + k] * (1 - f) + low[B + k] * f, loud = get(3), bright = 1 - Math.exp(-0.95 * Math.sqrt(loud * scale)), m = loud > 0 ? bright / loud : 0;
          out[at] = 7 + get(0) * m; out[at + 1] = 20 + get(1) * m; out[at + 2] = 23 + get(2) * m; out[at + 3] = 255; } }
        pen.putImageData(image, 0, 0); const r = Math.min(devicePixelRatio, 2), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const g = canvas.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, w, h);
        g.fillStyle = '#ffffff30'; g.fillRect(0, h / 2, w, r); for (const x of [0.25, 0.5, 0.75]) g.fillRect(w * x, h / 2 - 5 * r, r, 10 * r); // the horizon, and left, ahead and right along it
        g.font = `500 ${13 * r}px 'Alegreya Sans',sans-serif`; g.textAlign = 'center'; g.fillStyle = '#f1f5ee'; g.shadowColor = '#000'; g.shadowBlur = 4 * r; for (const [t, x] of [['left', 0.25], ['ahead', 0.5], ['right', 0.75]]) g.fillText(t, w * x, h - 6 * r); g.shadowBlur = 0;
      });
    } };
}
