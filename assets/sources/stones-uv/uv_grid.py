# Unwraps a copy of every stone in ../stones and puts a test grid on it. The originals, which the page is packed from, are not touched.
# Needs sculta 0.4.7, numpy and pillow. Run from this folder: python3 uv_grid.py
import glob, io, json, os, struct, subprocess, tempfile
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

image = grid(); image.save('grid.png'); b = io.BytesIO(); image.save(b, 'PNG'); PNG = b.getvalue()

def parse(path):
    data = open(path, 'rb').read(); n = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + n]), bytearray(data[28 + n:])

def share(gltf, binary):
    # A stone with several material sections comes out of sculta with each section filling the whole square.
    # Pack all their islands into one square instead, every island at the same scale.
    prims = gltf['meshes'][0]['primitives']
    if len(prims) == 1: return
    def view(i, fmt, width):
        a = gltf['accessors'][i]; v = gltf['bufferViews'][a['bufferView']]; at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return at, np.frombuffer(bytes(binary), fmt, a['count'] * width, at).reshape(-1, width)
    islands, uvs = [], {}
    for p in prims:
        idx = view(p['indices'], {5121: 'u1', 5123: '<u2', 5125: '<u4'}[gltf['accessors'][p['indices']]['componentType']], 1)[1][:, 0].astype(int)
        pos = view(p['attributes']['POSITION'], '<f4', 3)[1]; at, uv = view(p['attributes']['TEXCOORD_0'], '<f4', 2)
        assert at not in uvs; uvs[at] = uv = uv.astype(float)
        root = list(range(len(uv)))
        def find(i):
            while root[i] != i: root[i] = root[root[i]]; i = root[i]
            return i
        for a, b, c in idx.reshape(-1, 3): root[find(b)] = find(a); root[find(c)] = find(a)
        groups = {}
        for tri in idx.reshape(-1, 3): groups.setdefault(find(tri[0]), []).append(tri)
        for tris in groups.values():
            tris = np.array(tris); P, U = pos[tris], uv[tris]; ids = np.unique(tris); e, h = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
            flat = np.abs(e[:, 0] * h[:, 1] - e[:, 1] * h[:, 0]).sum(); real = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1).sum()
            q = (uv[ids] - uv[ids].min(0)) * np.sqrt(real / flat)
            if q[:, 0].max() < q[:, 1].max(): q = np.stack([q[:, 1], q[:, 0].max() - q[:, 0]], 1)  # lie it down: shelves stay low
            islands.append((at, ids, q, *q.max(0)))
    islands.sort(key=lambda c: -c[4])
    side = max(np.sqrt(sum(c[3] * c[4] for c in islands)), max(c[3] for c in islands))
    while True:
        gap, places = side / 512, []; x = y = gap; row = 0
        for *_, w, h in islands:
            if x + w + gap > side: x, y, row = gap, y + row + gap, 0
            places.append((x, y)); x += w + gap; row = max(row, h)
        if y + row + gap <= side and all(px + c[3] + gap <= side for (px, _), c in zip(places, islands)): break
        side *= 1.02
    for (at, ids, q, *_), place in zip(islands, places): uvs[at][ids] = (q + place) / side
    for at, uv in uvs.items(): binary[at:at + uv.size * 4] = uv.astype('<f4').tobytes()

for src in sorted(glob.glob('../stones/*/*.sculta')):
    group, name = src.split('/')[-2], os.path.basename(src)[:-7]; os.makedirs(group, exist_ok=True); out = f'{group}/{name}.glb'
    with tempfile.NamedTemporaryFile('w', suffix='.sculta') as t:
        t.write(open(src).read().rstrip('\n') + '\nrock = rock | unwrap()\n'); t.flush()
        r = subprocess.run(['sculta', 'eval', '--no-strict', '--scene', '-o', out, t.name], capture_output=True, text=True)
        if r.returncode: raise SystemExit(f'{src}: {r.stdout}{r.stderr}')
    gltf, binary = parse(out)
    share(gltf, binary)
    binary += bytes(-len(binary) % 4)
    gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(PNG)}); binary += PNG; binary += bytes(-len(binary) % 4)
    gltf['images'] = [{'mimeType': 'image/png', 'bufferView': len(gltf['bufferViews']) - 1}]; gltf['textures'] = [{'source': 0}]
    for m in gltf['materials']: m['pbrMetallicRoughness'] = {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}
    gltf['buffers'] = [{'byteLength': len(binary)}]
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(binary)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
    # Check the unwrap: same triangles as the original, UVs inside the square.
    old, _ = parse(src[:-7] + '.glb'); tris = lambda g: sum(g['accessors'][p['indices']]['count'] // 3 for m in g['meshes'] for p in m['primitives'])
    uv = []
    for p in gltf['meshes'][0]['primitives']:
        a = gltf['accessors'][p['attributes']['TEXCOORD_0']]; v = gltf['bufferViews'][a['bufferView']]
        uv += struct.unpack_from(f'<{a["count"] * 2}f', binary, v.get('byteOffset', 0) + a.get('byteOffset', 0))
    print(f'{group}/{name}', tris(gltf), 'tris', '' if tris(gltf) == tris(old) else f'(original {tris(old)})', 'uv %.3f..%.3f' % (min(uv), max(uv)))
