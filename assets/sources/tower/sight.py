# Which of the small stone sites can be seen from a platform of a given height over the hill.  Run: python3 sight.py
import json, numpy as np, pathlib
S = json.load(open(pathlib.Path(__file__).parent / 'survey.json')); half, step = S['half'], S['step']; n = half * 2 // step + 1
H = np.array(S['height']).reshape(n, n); C = np.array([-54.9, -10.4]); EYE = 8.0; EDGE = 19.0  # 1.6 m; the platform's corner radius
def ground(x, z):
    i = np.clip((x + half) / step, 0, n - 1.001); j = np.clip((z + half) / step, 0, n - 1.001); a, b = i.astype(int), j.astype(int); u, v = i - a, j - b
    return (H[b, a] * (1 - u) + H[b, a + 1] * u) * (1 - v) + (H[b + 1, a] * (1 - u) + H[b + 1, a + 1] * u) * v
def seen(floor):  # from anywhere round the edge of the floor, to the stones' tops, taken as 4 units above their ground
    out = []
    for s in S['sites']:
        ok = False
        for a in np.arange(0, 2 * np.pi, np.pi / 12):
            e = C + EDGE * 0.95 * np.array([np.cos(a), np.sin(a)]); t = np.linspace(0, 1, 600)[1:-3]
            x = e[0] + (s['x'] - e[0]) * t; z = e[1] + (s['z'] - e[1]) * t; top = ground(np.array(s['x']), np.array(s['z'])) + 4
            y = floor + EYE + (top - floor - EYE) * t
            if np.all(ground(x, z) < y): ok = True; break
        out.append(ok)
    return out
if __name__ == '__main__':
    d = np.hypot(*np.meshgrid(np.arange(n) * step - half - C[0], np.arange(n) * step - half - C[1]))
    print('ground under tower: max within 19 = %.1f, min %.1f; island highest %.1f' % (H[d < 19].max(), H[d < 19].min(), H.max()))
    for f in range(52, 112, 4): print('floor %d: %d/%d' % (f, sum(seen(f)), len(S['sites'])))
