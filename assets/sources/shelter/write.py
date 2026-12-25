# Writes shelter.glb from the baked maps and final.json, and the maps beside it. Called by bake.js.
import io, json, struct, sys, pathlib
import numpy as np
from PIL import Image
tmp, out = sys.argv[1], pathlib.Path(sys.argv[2]); d = json.load(open(f'{tmp}/final.json')); n = d['size']
def spread(a, mask, times=8):  # carry each island's edge outwards, so filtering never picks up the empty ground
    for _ in range(times):
        total = np.zeros_like(a, float); count = np.zeros(mask.shape)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(mask, (dy, dx), (0, 1)); total += np.roll(a, (dy, dx), (0, 1)) * m[..., None]; count += m
        new = ~mask & (count > 0); a[new] = (total[new] / count[new][:, None]).round(); mask = mask | new
    return a
maps = []
for i, name in enumerate(['basecolor', 'normal', 'occlusion']):
    raw = np.fromfile(f'{tmp}/map{i}.raw', np.uint8).reshape(n, n, 4); rgb, mask = raw[..., :3].copy(), raw[..., 3] > 0
    rgb[~mask] = [(70, 70, 82), (128, 128, 255), (255, 255, 255)][i]; rgb = spread(rgb, mask)
    im = Image.fromarray(rgb); b = io.BytesIO(); im.save(b, 'JPEG', quality=90 if i != 1 else 93, subsampling=0); maps.append(b.getvalue())
    (out.parent / f'shelter-{name}.jpg').write_bytes(b.getvalue())
    if i == 0: print('texture filled %.0f%%' % (100 * (raw[..., 3] > 0).mean()))
data, views, accessors = bytearray(), [], []
def view(blob, **more):
    data.extend(bytes(-len(data) % 4)); views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(blob), **more)); data.extend(blob); return len(views) - 1
def attribute(values, kind, width, bounds=False):
    a = np.array(values, '<f4').reshape(-1, width); acc = {'bufferView': view(a.tobytes(), target=34962), 'componentType': 5126, 'count': len(a), 'type': kind}
    if bounds: acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    accessors.append(acc); return len(accessors) - 1
attributes = {'POSITION': attribute(d['position'], 'VEC3', 3, True), 'NORMAL': attribute(d['normal'], 'VEC3', 3), 'TANGENT': attribute(d['tangent'], 'VEC4', 4), 'TEXCOORD_0': attribute(d['uv'], 'VEC2', 2)}
images = [{'name': f'shelter-{k}', 'mimeType': 'image/jpeg', 'bufferView': view(m)} for k, m in zip(['basecolor', 'normal', 'occlusion'], maps)]
data.extend(bytes(-len(data) % 4))
g = {'asset': {'version': '2.0', 'generator': 'assets/sources/shelter/bake.js'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'shelter'}],
     'meshes': [{'name': 'shelter', 'primitives': [{'attributes': attributes, 'material': 0}]}], 'images': images, 'textures': [{'source': i} for i in range(3)],
     'materials': [{'name': 'island_basalt', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 0.85}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}}],
     'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}]}
js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
out.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(data)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(data), b'BIN\0') + data)
print(out.name, len(d['position']) // 9, 'triangles', out.stat().st_size // 1024, 'KB')
