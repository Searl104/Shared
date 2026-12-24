function buildPebbles(THREE) { // a tile of washed pebbles: which way each spot faces, how high it stands, and its stone's tone
  const N = 512, high = new Float32Array(N * N), data = new Uint8Array(N * N * 4), rand = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  for (let k = 0; k < N * N; k++) { data[k * 4] = data[k * 4 + 1] = 128; data[k * 4 + 2] = 40; data[k * 4 + 3] = 70; }
  for (let n = 0; n < 3600; n++) {
    const cx = rand(n, 1) * N, cy = rand(n, 2) * N, big = 5 + 15 * rand(n, 3) ** 2.4, thin = 0.62 + 0.36 * rand(n, 4), a = rand(n, 5) * 6.28, ca = Math.cos(a), sa = Math.sin(a), tone = 255 * rand(n, 6), sit = rand(n, 7) * 4, r = Math.ceil(big);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const u = (i * ca + j * sa) / big, v = (j * ca - i * sa) / (big * thin), d = Math.abs(u) ** 2.4 + Math.abs(v) ** 2.4; if (d >= 1) continue;
      const k = (((Math.round(cy) + j + N) % N) * N + (Math.round(cx) + i + N) % N), h = sit + Math.sqrt(1 - d) * big * 0.55; if (h <= high[k]) continue;
      high[k] = h; const edge = d * 0.95, l = Math.hypot(i, j) || 1;
      data[k * 4] = 128 + 120 * edge * i / l; data[k * 4 + 1] = 128 + 120 * edge * j / l; data[k * 4 + 2] = 255 * Math.min(0.22 + h / 11, 1) * (1 - 0.45 * d ** 5); data[k * 4 + 3] = tone;
    }
  }
  const map = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}
