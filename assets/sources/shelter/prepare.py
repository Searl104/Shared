# Takes the shelter's corners from the island page (mesh.json), turns every face outward, unfolds it with the stones'
# low-seam unwrap (../stones-uv/uv_grid.py) and writes each corner's place on the texture and its tangent (layout.json).
import json, sys, pathlib
import numpy as np
here = pathlib.Path(__file__).parent
kit = (here / '../stones-uv/uv_grid.py').read_text(); exec(kit[:kit.index('TYPES = ')])
data = json.load(open(sys.argv[1])); P = np.array(data['position'], float).reshape(-1, 3, 3)

def open_sides(P):  # for each triangle and each of its sides, how many of a spread of rays get clear away
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True)
    mid = P.mean(1)
    # The footings have no undersides (they stand in the ground): close them for this test, or rays leak out through them.
    spot = lambda k, m: [np.cos(np.pi / 3 * (k + .5)) * 12.68 + np.cos(np.pi / 3 * (k + .5 + m)) * 2.3, -0.7, np.sin(np.pi / 3 * (k + .5)) * 12.68 + np.sin(np.pi / 3 * (k + .5 + m)) * 2.3]
    under = np.array([[spot(k, 0), spot(k, m), spot(k, m + 1)] for k in range(6) for m in range(1, 5)])
    every = np.concatenate([P, under]); a, e1, e2 = every[:, 0], every[:, 1] - every[:, 0], every[:, 2] - every[:, 0]
    i = np.arange(48) + .5; y = 1 - i / 24; t = i * 2.39996; dirs = np.stack([np.cos(t) * np.sqrt(1 - y * y), y, np.sin(t) * np.sqrt(1 - y * y)], 1)
    score = np.zeros((len(P), 2))
    # Triangles are boxed in small neighbouring groups; a ray only tries the groups whose box it passes through.
    def split(i):
        if len(i) <= 24: return [i]
        c = every[i].mean(1); i = i[np.argsort(c[:, np.ptp(c, 0).argmax()], kind='stable')]
        return split(i[:len(i) // 2]) + split(i[len(i) // 2:])
    groups = split(np.arange(len(every)))
    low = np.array([every[g].min((0, 1)) for g in groups]) - 1e-4; high = np.array([every[g].max((0, 1)) for g in groups]) + 1e-4
    for d in dirs:
        side = np.sign(n @ d); weight = np.abs(n @ d); o = mid + n * (side[:, None] * 2e-3); clear = np.ones(len(P), bool)
        pv = np.cross(d, e2); det = (e1 * pv).sum(1); inv = np.where(np.abs(det) > 1e-12, 1 / np.where(np.abs(det) > 1e-12, det, 1), 0)
        for g, lo, hi in zip(groups, low, high):
            left = np.flatnonzero(clear)
            t0 = (lo - o[left]) / d; t1 = (hi - o[left]) / d; near = np.minimum(t0, t1).max(1); far = np.maximum(t0, t1).min(1)
            left = left[(far >= near) & (far > 1e-3)]
            if not len(left): continue
            tv = o[left][:, None] - a[g][None]; u = (tv * pv[g][None]).sum(-1) * inv[g]; q = np.cross(tv, e1[g][None]); v = (q @ d) * inv[g]; t = (q * e2[g][None]).sum(-1) * inv[g]
            clear[left[((u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-3) & (inv[g] != 0)).any(1)]] = False
        score[:, 0] += weight * clear * (side > 0); score[:, 1] += weight * clear * (side < 0)
    return score

score = open_sides(P)
# The flat rim left above the honeycomb, inside the beams, is seen only from below.
rim = (np.abs(P[:, :, 1] - 13.62) < 1e-3).all(1); up = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])[:, 1]
score[rim] = np.where(up[rim, None] < 0, [1, 0], [0, 1])
# The column heads' tops and undersides (caps and the narrow bevels round them): tops face up, undersides down.
near = (np.abs(np.hypot(P[:, :, 0], P[:, :, 2]) - 12.68) < 2.3).all(1); ys = P[:, :, 1]
for low, high, way in ((12.219, 12.241, 1), (10.999, 11.021, -1)):
    flat_ = near & (ys >= low).all(1) & (ys <= high).all(1) & (ys.max(1) > low + .012 if way > 0 else True)
    score[flat_] = np.where((up[flat_, None] * way) > 0, [1, 0], [0, 1])
order = np.tile(np.arange(3), (len(P), 1)); order[score[:, 1] > score[:, 0]] = [0, 2, 1]
Q = np.take_along_axis(P, order[:, :, None], 1)
flat, islands = unfold(Q); uv = pack(flat, islands)
N = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); N /= np.linalg.norm(N, axis=1, keepdims=True)
e1, e2, d1, d2 = Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0], uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; T = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det[:, None]; V = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det[:, None]
T -= N * (T * N).sum(1, keepdims=True); T /= np.linalg.norm(T, axis=1, keepdims=True)
w = np.sign((np.cross(N, T) * -V).sum(1))  # glTF's normal maps point green up the image, against v
corner = lambda x: np.repeat(x[:, None], 3, 1)
json.dump({'order': (order + np.arange(len(P))[:, None] * 3).ravel().tolist(), 'uv': uv.ravel().tolist(), 'normal': corner(N).ravel().tolist(),
           'tangent': np.concatenate([corner(T), corner(w[:, None])], 2).ravel().tolist()}, open(sys.argv[2], 'w'))
print(len(P), 'triangles,', int((score[:, 1] > score[:, 0]).sum()), 'turned outward,', int((score.max(1) == 0).sum()), 'wholly hidden,', len(islands), 'islands')
