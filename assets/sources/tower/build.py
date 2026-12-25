# tower.glb: a raised hilltop of basalt columns (our stones) carrying the shelter, with a stair of stones down to the path.
# Metres (5 island units), Y up, origin under the middle of the tower at island height DATUM. Run: python3 build.py  (needs survey.json, numpy, pillow)
import io, json, struct, pathlib, numpy as np
from PIL import Image
here = pathlib.Path(__file__).parent; exec((here / 'sight.py').read_text().split("if __name__")[0])
MAPS = pathlib.Path(__import__('os').environ.get('BASALT', str(here / 'maps')))
FLOOR, DATUM, R, RINGS = 70.0, 54.0, 1.5, 8          # island units: the floor's height, the origin's, a column's corner radius, the tower's rings
K = R / 0.2; TRAIL_HEAD = np.array(S['trail'][0])
ahead = TRAIL_HEAD - C; LONG = np.hypot(*ahead); ahead /= LONG; across = np.array([-ahead[1], ahead[0]])
TURN = -np.arctan2(ahead[1], ahead[0]); rng = np.random.default_rng(7)
ROW, COL = 1.5 * R, 3 ** .5 * R
def spot(q, r): u, v = ROW * q, COL * (r + q / 2); return u, v, C + ahead * u + across * v
g_at = lambda p: float(ground(np.array(p[0]), np.array(p[1])))

# 1. where the columns stand and how high each is
tops, kind = {}, {}
front = ROW * RINGS; rows = int((LONG - front) / ROW + .5); foot = g_at(C + ahead * (front + rows * ROW)) + 0.35; rise = (FLOOR - foot) / rows
for q in range(-14, 30):
    for r in range(-30, 22):
        ring = max(abs(q), abs(r), abs(q + r)); u, v, p = spot(q, r)
        if ring <= RINGS: tops[q, r], kind[q, r] = FLOOR, 'floor'
        elif q > RINGS and q <= RINGS + rows and abs(v) <= 5.3:
            tops[q, r], kind[q, r] = max(FLOOR - (q - RINGS) * rise, g_at(p) + 0.35), 'step'
        elif ring <= RINGS + 2 and not (u > 0 and abs(v) < 8.5) and rng.random() < (0.85 if ring == RINGS + 1 else 0.55):
            share = rng.uniform(.3, .8) if ring == RINGS + 1 else rng.uniform(.1, .45)
            tops[q, r], kind[q, r] = g_at(p) + (FLOOR - g_at(p)) * share, 'skirt'

# 2. the stones
def read(path):
    b = path.read_bytes(); n = struct.unpack_from('<I', b, 12)[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def values(g, bin_, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]; w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(bin_, t, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)
def triangles(name):
    g, b = read(here / f'../stones/parts/{name}.glb'); out = []
    for pr in g['meshes'][0]['primitives']:
        P = values(g, b, pr['attributes']['POSITION']); I = values(g, b, pr['indices']).ravel() if 'indices' in pr else np.arange(len(P)); out.append(P[I].reshape(-1, 3, 3))
    return np.concatenate(out).astype(float)
SHAPES = {n: triangles(n) for n in [f'cap{i:02d}' for i in range(1, 11)] + [f'long{i}' for i in range(1, 5)] + [f'short{i}' for i in range(1, 4)]}
TALL = {n: float(np.ptp(t[..., 1])) * K for n, t in SHAPES.items()}

placed = []  # (shape, island x, island height of its origin, island z, turn)
for (q, r), top in tops.items():
    u, v, p = spot(q, r); base = g_at(p) - 1.2
    around = [(q + 1, r), (q - 1, r), (q, r + 1), (q, r - 1), (q + 1, r - 1), (q - 1, r + 1)]
    low = min(tops[n] - 3.4 if n in tops else base for n in around)   # sides reach below the lowest neighbour's cap, slanted ones too
    cap = 'cap01' if kind[q, r] != 'skirt' else f'cap{rng.integers(2, 11):02d}'
    spin = TURN + rng.integers(6) * np.pi / 3
    y = top - TALL[cap]; placed.append((cap, p[0], y, p[1], spin))
    while y > max(low, base) - 0.3:
        need = y - max(low, base)
        name = f'long{rng.integers(1, 5)}' if need > TALL['short1'] else f'short{rng.integers(1, 4)}'
        placed.append((name, p[0], y, p[1], TURN + rng.integers(6) * np.pi / 3)); y -= TALL[name] - 0.2

# 3. the file
data, views, accessors, images, textures, materials, meshes, nodes = bytearray(), [], [], [], [], [], [], []
def view(blob, **more):
    data.extend(bytes(-len(data) % 4)); views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(blob), **more)); data.extend(blob); return len(views) - 1
def attribute(a, kind_, bounds=False):
    a = np.ascontiguousarray(a, '<f4'); acc = {'bufferView': view(a.tobytes(), target=34962), 'componentType': 5126, 'count': len(a), 'type': kind_}
    if bounds: acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    accessors.append(acc); return len(accessors) - 1
def picture(a, name):
    b = io.BytesIO(); Image.fromarray(a).save(b, 'JPEG', quality=90); images.append({'name': name, 'mimeType': 'image/jpeg', 'bufferView': view(b.getvalue())}); textures.append({'source': len(images) - 1, 'sampler': 0}); return len(textures) - 1
load = lambda n: np.array(Image.open(MAPS / n).convert('RGB').resize((1024, 1024), Image.LANCZOS))
albedo = load('albedo_delit.png').astype(float); grey = albedo.mean(2, keepdims=True)
stone = np.clip(np.array([96, 99, 110]) * (1 + (grey / grey.mean() - 1) * 0.9), 0, 255)   # the shelter's blue-grey
def clouds(n, seed):
    r = np.random.default_rng(seed); return np.array(Image.fromarray((r.random((n, n)) * 255).astype(np.uint8)).resize((1024, 1024), Image.BICUBIC), float) / 255
moss = np.clip((clouds(12, 1) * .6 + clouds(48, 2) * .4 - .47) * 5, 0, 1)[..., None]
top = np.clip(stone * 1.18 * (1 - moss) + np.array([132, 146, 86]) * (grey / grey.mean()) ** .7 * moss, 0, 255)
normal = picture(load('normal.png'), 'basalt-normal'); rough = picture(load('orm.png'), 'basalt-orm')
for name, colour in (('basalt', stone), ('basalt_mossy', top)):
    materials.append({'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': picture(colour.astype(np.uint8), name)}, 'metallicFactor': 0, 'roughnessFactor': 1, 'metallicRoughnessTexture': {'index': rough}},
                      'normalTexture': {'index': normal}, 'occlusionTexture': {'index': rough}})

mesh_of = {}
for name in sorted({p[0] for p in placed}):
    t = SHAPES[name]; normals = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    main = np.abs(normals).argmax(1); flat = t * K / 5 / 1.5   # a box's six ways of laying the texture; it repeats every 1.5 m
    uv = np.where(main[:, None, None] == 0, flat[..., [2, 1]], np.where(main[:, None, None] == 1, flat[..., [0, 2]], flat[..., [0, 1]])) + rng.random(2)
    prims = []
    mossed = name.startswith("cap")
    for mat, which in ((0, (normals[:, 1] < 0.8) | (not mossed)), (1, (normals[:, 1] >= 0.8) & mossed)):
        if which.any(): prims.append({'attributes': {'POSITION': attribute(t[which].reshape(-1, 3), 'VEC3', True), 'NORMAL': attribute(np.repeat(normals[which], 3, 0), 'VEC3'), 'TEXCOORD_0': attribute(uv[which].reshape(-1, 2), 'VEC2')}, 'material': mat})
    mesh_of[name] = len(meshes); meshes.append({'name': name, 'primitives': prims})
metres = lambda x, y, z: [(x - C[0]) / 5, (y - DATUM) / 5, (z - C[1]) / 5]
turned = lambda a: [0, float(np.sin(a / 2)), 0, float(np.cos(a / 2))]
groups = {'tower': [], 'stair': [], 'skirt': []}
for i, (name, x, y, z, spin) in enumerate(placed):
    q = int(round(((np.array([x, z]) - C) @ ahead) / ROW)); r = int(round(((np.array([x, z]) - C) @ across) / COL - q / 2))
    groups[{'floor': 'tower', 'step': 'stair', 'skirt': 'skirt'}[kind[q, r]]].append(len(nodes))
    nodes.append({'mesh': mesh_of[name], 'name': f'{name}.{i}', 'translation': metres(x, y, z), 'rotation': turned(spin), 'scale': [K / 5 * 1.006, K / 5, K / 5 * 1.006]})

# the shelter, as it was baked
sg, sb = read(here / '../shelter/shelter.glb'); pr = sg['meshes'][0]['primitives'][0]
attrs = {k: attribute(values(sg, sb, i), {'POSITION': 'VEC3', 'NORMAL': 'VEC3', 'TANGENT': 'VEC4', 'TEXCOORD_0': 'VEC2'}[k], k == 'POSITION') for k, i in pr['attributes'].items()}
first = len(textures)
for im in sg['images']:
    v = sg['bufferViews'][im['bufferView']]; images.append({**im, 'bufferView': view(sb[v.get('byteOffset', 0):][:v['byteLength']])}); textures.append({'source': len(images) - 1, 'sampler': 0})
m = sg['materials'][0]; m['pbrMetallicRoughness']['baseColorTexture']['index'] += first; m['normalTexture']['index'] += first; m['occlusionTexture']['index'] += first; materials.append(m)
meshes.append({'name': 'shelter', 'primitives': [{'attributes': attrs, 'material': len(materials) - 1}]})
shelter = len(nodes); nodes.append({'mesh': len(meshes) - 1, 'name': 'shelter', 'translation': metres(C[0], FLOOR, C[1]), 'rotation': turned(np.pi / 6)})
roots = [shelter]
for name, children in groups.items(): roots.append(len(nodes)); nodes.append({'name': name, 'children': children})
extras = {'island_origin': [float(C[0]), DATUM, float(C[1])], 'units_per_metre': 5, 'floor_m': (FLOOR - DATUM) / 5, 'stair_steps': rows, 'step_rise_m': rise / 5, 'step_run_m': ROW / 5}
data.extend(bytes(-len(data) % 4))
doc = {'asset': {'version': '2.0', 'generator': 'assets/sources/tower/build.py'}, 'scene': 0, 'scenes': [{'nodes': roots, 'extras': extras}], 'nodes': nodes, 'meshes': meshes, 'materials': materials, 'images': images, 'textures': textures,
       'samplers': [{'wrapS': 10497, 'wrapT': 10497}], 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}]}
js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
(here / 'tower.glb').write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(data)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(data), b'BIN\0') + data)
print('tower.glb', (here / 'tower.glb').stat().st_size // 1024, 'KB;', len(placed), 'stones; steps', rows, 'rise %.2f m run %.2f m' % (rise / 5, ROW / 5), '; floor %.1f m over origin' % extras['floor_m'])
print('sites seen from the floor:', sum(seen(FLOOR)), 'of', len(S['sites']))
