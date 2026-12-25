# Unwraps a copy of every stone in ../stones and puts a test grid on it. The originals, which the page is packed from, are not touched.
# Seams are kept short: faces are unfolded flat like a paper model, joined along the longest edges first, and cut only where
# they would land on each other. Gently curved faces may stretch up to 10% to close slits; flat ones are not stretched. Needs numpy and pillow. Run from this folder: python3 uv_grid.py
import glob, io, json, os, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont

def grid(n=1024, cells=8):  # coloured squares named A1…H8, so direction, stretch and seams can be read off a stone
    im = Image.new('RGB', (n, n)); d = ImageDraw.Draw(im); s = n // cells; font = ImageFont.load_default(size=48)
    for y in range(cells):
        for x in range(cells):
            c = Image.new('HSV', (1, 1), (int(x / cells * 255), 170, 235 if (x + y) % 2 else 150)).convert('RGB').getpixel((0, 0))
            d.rectangle([x * s, y * s, (x + 1) * s - 1, (y + 1) * s - 1], fill=c, outline='black', width=3)
            d.line([x * s + s // 2, y * s, x * s + s // 2, (y + 1) * s], fill='white', width=1); d.line([x * s, y * s + s // 2, (x + 1) * s, y * s + s // 2], fill='white', width=1)
            d.text((x * s + s / 2, y * s + s / 2), 'ABCDEFGH'[x] + str(y + 1), fill='black', font=font, anchor='mm', stroke_width=3, stroke_fill='white')
    return im

def overlaps(A, B, itself=False):  # does any triangle of A cover part of any triangle of B? (touching does not count)
    near = (A.min(1)[:, None] < B.max(1)[None] - 1e-5).all(2) & (B.min(1)[None] < A.max(1)[:, None] - 1e-5).all(2)
    if itself: near = np.triu(near, 1)
    i, j = np.nonzero(near)
    if not len(i): return False
    a, b = A[i], B[j]; apart = np.zeros(len(i), bool)
    for t in (a, b):
        for k in range(3):
            e = t[:, (k + 1) % 3] - t[:, k]; n = np.stack([-e[:, 1], e[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            pa, pb = (a * n[:, None]).sum(2), (b * n[:, None]).sum(2)
            apart |= (pa.max(1) <= pb.min(1) + 1e-5) | (pb.max(1) <= pa.min(1) + 1e-5)
    return not apart.all()

def unfold(P):  # triangles (n,3,3) → flat triangles (n,3,2), and which island each is in
    n = len(P); flat = np.zeros((n, 3, 2))
    a, b, c = P[:, 0], P[:, 1], P[:, 2]; x = b - a; L = np.linalg.norm(x, axis=1); x = x / L[:, None]
    normal = np.cross(b - a, c - a); normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    flat[:, 1, 0] = L; flat[:, 2, 0] = ((c - a) * x).sum(1); flat[:, 2, 1] = -((c - a) * np.cross(normal, x)).sum(1)  # negated: v runs down the image, so letters read true
    key = [[tuple(np.round(v, 4)) for v in t] for t in P]; edges = {}
    for f in range(n):
        for i, j in ((0, 1), (1, 2), (2, 0)):
            e = tuple(sorted((key[f][i], key[f][j]))); edges.setdefault(e, []).append((f, i, j))
    joins = []
    for e, s in edges.items():
        if len(s) != 2: continue
        (f, i, j), (g, k, l) = s
        if key[g][k] != key[f][i]: k, l = l, k
        joins.append((normal[f] @ normal[g] > .99999, np.linalg.norm(np.subtract(*e)), f, i, j, g, k, l))
    joins.sort(key=lambda q: (q[0], q[1]), reverse=True)  # flat faces first, then the longest edges
    chart, members = list(range(n)), {f: [f] for f in range(n)}
    for *_, f, i, j, g, k, l in joins:
        A, B = chart[f], chart[g]
        if A == B: continue
        if len(members[A]) < len(members[B]): A, B, f, i, j, g, k, l = B, A, g, k, l, f, i, j
        u, v = flat[f, j] - flat[f, i], flat[g, l] - flat[g, k]; turn = np.arctan2(u[1], u[0]) - np.arctan2(v[1], v[0])
        R = np.array([[np.cos(turn), -np.sin(turn)], [np.sin(turn), np.cos(turn)]])
        moved = (flat[members[B]] - flat[g, k]) @ R.T + flat[f, i]
        if overlaps(flat[members[A]], moved): continue
        flat[members[B]] = moved
        for t in members[B]: chart[t] = A
        members[A] += members.pop(B)
    return flat, list(members.values())

def relax(P, flat, islands, bend=25, most=0.10):
    # A curved face (a seat's dish) cannot unfold without slits. Close the slits between faces that bend less than `bend`
    # degrees and let the island give a little (as-rigid-as-possible); keep that only if nothing stretches more than `most`.
    normal = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    for ids in islands:
        root = list(range(len(ids) * 3))
        def find(i):
            while root[i] != i: root[i] = root[root[i]]; i = root[i]
            return i
        edges, slits = {}, 0
        for t, f in enumerate(ids):
            for i, j in ((0, 1), (1, 2), (2, 0)):
                a, b = tuple(np.round(P[f, i], 4)), tuple(np.round(P[f, j], 4)); c, d = 3 * t + i, 3 * t + j
                if b < a: a, b, c, d = b, a, d, c
                edges.setdefault((a, b), []).append((t, c, d))
        for s in edges.values():
            if len(s) != 2: continue
            (t, a, b), (u, c, d) = s
            here = lambda k: flat[ids[k // 3], k % 3]
            joined = np.allclose(here(a), here(c), atol=1e-6) and np.allclose(here(b), here(d), atol=1e-6)
            if joined or normal[ids[t]] @ normal[ids[u]] > np.cos(np.radians(bend)):
                slits += not joined; root[find(a)] = find(c); root[find(b)] = find(d)
        if not slits: continue
        _, v = np.unique([find(i) for i in range(len(root))], return_inverse=True); tri = v.reshape(-1, 3); n = v.max() + 1
        rest = flat[ids]; now = np.zeros((n, 2)); np.add.at(now, v, rest.reshape(-1, 2)); now /= np.bincount(v)[:, None]
        ends = [(1, 2), (2, 0), (0, 1)]; weights = []; lap = np.zeros((n, n))
        for k, (i, j) in enumerate(ends):
            a, b = rest[:, i] - rest[:, k], rest[:, j] - rest[:, k]
            w = np.clip((a * b).sum(1) / np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] + 1e-12), .05, 20); weights.append(w)
            for x, y, sign in ((i, i, 1), (j, j, 1), (i, j, -1), (j, i, -1)): np.add.at(lap, (tri[:, x], tri[:, y]), sign * w)
        lap[0] = 0; lap[0, 0] = 1; hold = now[0].copy(); inverse = np.linalg.inv(lap + np.eye(n) * 1e-9)
        for _ in range(80):
            cov = sum(w[:, None, None] * (now[tri[:, i]] - now[tri[:, j]])[:, :, None] * (rest[:, i] - rest[:, j])[:, None, :] for w, (i, j) in zip(weights, ends))
            U, _, Vt = np.linalg.svd(cov); U[:, :, 1] *= np.sign(np.linalg.det(U @ Vt))[:, None]; R = U @ Vt
            right = np.zeros((n, 2))
            for w, (i, j) in zip(weights, ends):
                d = w[:, None] * np.einsum('tab,tb->ta', R, rest[:, i] - rest[:, j]); np.add.at(right, tri[:, i], d); np.add.at(right, tri[:, j], -d)
            right[0] = hold; now = inverse @ right
        new = now[tri]
        frame = lambda q: np.stack([q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]], 2)
        stretch = np.linalg.svd(frame(new) @ np.linalg.inv(frame(rest)), compute_uv=False)
        if (np.linalg.det(frame(new)) > 0).all() and stretch.max() <= 1 + most and stretch.min() >= 1 - most and not overlaps(new, new, itself=True):
            flat[ids] = new
    return flat

def pack(flat, islands):  # every island at the same scale, turned to its smallest box, on shelves in one square
    boxes = []
    for ids in islands:
        q = flat[ids].reshape(-1, 2); e = (flat[ids][:, [1, 2, 0]] - flat[ids]).reshape(-1, 2); best = None
        for t in np.unique(np.round(np.arctan2(e[:, 1], e[:, 0]) % (np.pi / 2), 5)):
            r = q @ np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]]); size = np.ptp(r, axis=0)
            if best is None or size.prod() < best[0]: best = size.prod(), r - r.min(0), size
        _, r, size = best
        if size[0] < size[1]: r, size = np.stack([r[:, 1], size[0] - r[:, 0]], 1), size[::-1]
        boxes.append((ids, r, size))
    boxes.sort(key=lambda c: -c[2][1])
    side = max(np.sqrt(sum(s.prod() for *_, s in boxes)), max(s[0] for *_, s in boxes))
    while True:
        gap, shelves, places = side / 256, [], []  # shelves: [top, height, used width]
        for *_, (w, h) in boxes:
            for s in shelves:
                if h <= s[1] and s[2] + w + gap <= side: break
            else:
                s = [shelves[-1][0] + shelves[-1][1] + gap if shelves else gap, h, gap]; shelves.append(s)
            places.append((s[2], s[0])); s[2] += w + gap
        if shelves[-1][0] + shelves[-1][1] + gap <= side and all(x + c[2][0] + gap <= side + 1e-9 for (x, _), c in zip(places, boxes)): break
        side *= 1.015
    uv = np.zeros_like(flat)
    for (ids, r, _), place in zip(boxes, places): uv[ids] = ((r + place) / side).reshape(-1, 3, 2)
    return uv

TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
def parse(path):
    data = open(path, 'rb').read(); n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + n]), data[28 + n:]

image = grid(); image.save('grid.png'); b = io.BytesIO(); image.save(b, 'PNG'); PNG = b.getvalue()
for src in sorted(glob.glob('../stones/*/*.glb')):
    group, name = src.split('/')[-2], os.path.basename(src)[:-4]; os.makedirs(group, exist_ok=True)
    gltf, binary = parse(src)
    def get(i, width):
        a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]
        return np.frombuffer(binary, TYPES[a['componentType']], a['count'] * width, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, width)
    parts = []
    for p in gltf['meshes'][0]['primitives']:
        idx = get(p['indices'], 1)[:, 0].astype(int)
        parts.append((p, get(p['attributes']['POSITION'], 3)[idx], get(p['attributes']['NORMAL'], 3)[idx]))
    P = np.concatenate([q for _, q, _ in parts]).reshape(-1, 3, 3).astype(float)
    flat, islands = unfold(P); uv = pack(relax(P, flat, islands), islands).reshape(-1, 2)
    out, views, accessors = bytearray(), [], []
    def put(data, kind, bounds=False):
        data = np.asarray(data, '<f4')
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': data.nbytes, 'target': 34962}); out.extend(data.tobytes())
        a = {'bufferView': len(views) - 1, 'componentType': 5126, 'count': len(data), 'type': kind}
        if bounds: a.update(min=data.min(0).tolist(), max=data.max(0).tolist())
        accessors.append(a); return len(accessors) - 1
    at = 0
    for p, pos, normal in parts:
        p['attributes'] = {'POSITION': put(pos, 'VEC3', True), 'NORMAL': put(normal, 'VEC3'), 'TEXCOORD_0': put(uv[at:at + len(pos)], 'VEC2')}
        del p['indices']; at += len(pos)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(PNG)}); out.extend(PNG); out.extend(bytes(-len(out) % 4))
    for m in gltf['materials']: m['pbrMetallicRoughness'] = {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}
    gltf.update(accessors=accessors, bufferViews=views, buffers=[{'byteLength': len(out)}], images=[{'mimeType': 'image/png', 'bufferView': len(views) - 1}], textures=[{'source': 0}])
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(f'{group}/{name}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + out)
    print(f'{group}/{name}', len(P), 'tris', len(islands), 'islands')
