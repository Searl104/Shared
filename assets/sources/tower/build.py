# tower.glb: a raised hilltop of basalt columns (our stones) carrying the shelter, with a stair of stones down to the path.
# Metres (5 island units), Y up, origin under the middle of the tower at island height DATUM. Run: python3 build.py  (needs survey.json, numpy, pillow)
import io, json, struct, pathlib, numpy as np
from PIL import Image
here = pathlib.Path(__file__).parent; exec((here / 'sight.py').read_text().split("if __name__")[0])
MAPS = pathlib.Path(__import__('os').environ.get('BASALT', str(here / 'maps')))
FLOOR, DATUM, R, RINGS = 70.0, 54.0, 1.5, 11         # island units: the floor's height, the origin's, a column's corner radius, the tower's rings
# The hill's broad top is taken away: the ground is drawn in to the tower's foot and falls from there. It only ever goes down,
# and eases back into the island's own ground by OUTER, so the patch drops into the island without a step.
FOOT, FALL, INNER, OUTER = 52.0, 0.18, 50.0, 140.0
H0 = H.copy(); gx, gz = np.meshgrid(np.arange(n) * step - half - C[0], np.arange(n) * step - half - C[1]); far = np.hypot(gx, gz)
cone = FOOT - FALL * np.maximum(far - 34, 0); cut = np.maximum(H0 - cone, 0); cut = np.where(cut < 3, cut ** 2 / 6, cut - 1.5)   # rounded where it begins
t_ = np.clip((far - INNER) / (OUTER - INNER), 0, 1); H = H0 - cut * (1 - t_ * t_ * (3 - 2 * t_))
EDGE = 28 / 0.95               # the sight check stands at the floor's rim
RISE = 1.1
K = R / 0.2; TRAIL_HEAD = np.array(S['trail'][0])
ahead = TRAIL_HEAD - C; LONG = np.hypot(*ahead); ahead /= LONG; across = np.array([-ahead[1], ahead[0]])
TURN = -np.arctan2(ahead[1], ahead[0]); rng = np.random.default_rng(7)
ROW, COL = 1.5 * R, 3 ** .5 * R
def spot(q, r): u, v = ROW * q, COL * (r + q / 2); return u, v, C + ahead * u + across * v
g_at = lambda p: float(ground(np.array(p[0]), np.array(p[1])))

# 1. where the columns stand and how high each is
tops, kind = {}, {}
# A large flat on top, and under it a wide base of standing stones rising from the grass to meet it: narrow on the trail's
# side, spreading furthest on the far side. A thin path leaves the trail and climbs through the stones, three quarters round.
TOP, NEAR, TAIL = 28.0, 13.0, 30.0                            # the flat's radius; the base's width toward the trail and away from it
SWEEP, STEP_UP = 1.5 * np.pi, 0.9
def lumps(x, z, size, seed):                                  # smooth noise from -1 to 1
    g = np.random.default_rng(seed).random((64, 64)) * 2 - 1; i, j = int(np.floor(x / size)), int(np.floor(z / size)); u, v = x / size - i, z / size - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return float((g[i % 64, j % 64] * (1 - u) + g[(i + 1) % 64, j % 64] * u) * (1 - v) + (g[i % 64, (j + 1) % 64] * (1 - u) + g[(i + 1) % 64, (j + 1) % 64] * u) * v)
start = TOP + 11.0
foot = g_at(C + ahead * start) + 0.35; rows = int((FLOOR - foot) / STEP_UP + .5); rise = (FLOOR - foot) / rows
way_s = np.linspace(0, 1, 600); way_a = way_s * SWEEP; way_r = start + (TOP + 0.5 - start) * way_s
way_uv = np.stack([way_r * np.cos(way_a), way_r * np.sin(way_a)], 1)
MID = float(way_r.mean())
for q in range(-30, 31):
    for r in range(-42, 43):
        u, v, p = spot(q, r); d = float(np.hypot(u, v)); angle = float(np.arctan2(v, u)); here_ = g_at(p)
        flat_r = TOP + 1.8 * lumps(u, v, 9, 11)
        width = NEAR + (TAIL - NEAR) * ((1 - np.cos(angle)) / 2) ** 1.5 + 5 * lumps(u, v, 13, 12)
        gap = np.hypot(*(way_uv - (u, v)).T); j = int(gap.argmin())
        if gap[j] <= 2.3 and d > flat_r - 0.5:                # the path
            level_ = foot + rise * min(int(way_s[j] * (rows + 1)), rows)
            tops[q, r], kind[q, r] = max(level_, here_ + 0.35), 'step'
        elif d <= flat_r: tops[q, r], kind[q, r] = FLOOR, 'floor'
        elif u > 0 and abs(v) < 2.4 and start - 1 < d and u <= np.hypot(*(TRAIL_HEAD - C)) + 1:
            tops[q, r], kind[q, r] = here_ + 0.35, 'step'    # across the grass to the trail
        else:
            t = (d - flat_r) / max(width, 4)
            if t < 1:
                h = here_ + (FLOOR - here_) * (1 - t) ** 1.25 + 2.8 * lumps(u, v, 6, 13) + rng.uniform(-1.2, 1.2)
                if gap[j] < 5.5: h = min(h, foot + (FLOOR - foot) * way_s[j] + (3.0 if d < way_r[j] else -0.5))   # leave the path open
                h = min(h, FLOOR - 0.5)
                if h > here_ + 0.7: tops[q, r], kind[q, r] = h, 'skirt'
            elif t < 1.35 and rng.random() < 0.12: tops[q, r], kind[q, r] = here_ + rng.uniform(.8, 2.5), 'skirt'   # strays in the grass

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
# the ground: rings out to where it meets the island's own, the path painted on
radii = np.r_[0, np.arange(3, 60, 1.5), np.arange(60, OUTER + 1, 4)]; spokes = 240; a_ = np.arange(spokes) / spokes * 2 * np.pi
xz = C + radii[:, None, None] * np.stack([np.cos(a_), np.sin(a_)], 1)[None]; y_ = ground(xz[..., 0], xz[..., 1])
gp = np.stack([(xz[..., 0] - C[0]) / 5, (y_ - DATUM) / 5, (xz[..., 1] - C[1]) / 5], -1)
way = np.array(S['trail']); off = np.min(np.hypot(xz[..., 0, None] - way[:, 0], xz[..., 1, None] - way[:, 1]), axis=-1)
worn = np.clip((4.5 - off) / 1.5, 0, 1)[..., None]
colour = np.array([0.13, 0.19, 0.055]) * (1 - worn) + np.array([0.19, 0.12, 0.065]) * worn
colour = colour * (0.85 + 0.3 * clouds(64, 5)[(xz[..., 1] * 7).astype(int) % 1024, (xz[..., 0] * 7).astype(int) % 1024])[..., None]
at_ = lambda i, k: i * spokes + k % spokes
idx = np.array([t for i in range(len(radii) - 1) for k in range(spokes) for t in ((at_(i, k), at_(i + 1, k + 1), at_(i + 1, k)), (at_(i, k), at_(i, k + 1), at_(i + 1, k + 1)))])
flatp = gp.reshape(-1, 3); fn = np.cross(flatp[idx[:, 1]] - flatp[idx[:, 0]], flatp[idx[:, 2]] - flatp[idx[:, 0]])
if fn[:, 1].sum() < 0: idx = idx[:, ::-1]; fn = -fn
vn = np.zeros_like(flatp)
for c_ in range(3): np.add.at(vn, idx[:, c_], fn)
vn[np.linalg.norm(vn, axis=1) < 1e-9] = (0, 1, 0); vn /= np.linalg.norm(vn, axis=1, keepdims=True)
accessors.append({'bufferView': view(idx.astype('<u4').tobytes(), target=34963), 'componentType': 5125, 'count': idx.size, 'type': 'SCALAR'}); gi = len(accessors) - 1
materials.append({'name': 'turf', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}})
meshes.append({'name': 'ground', 'primitives': [{'attributes': {'POSITION': attribute(flatp, 'VEC3', True), 'NORMAL': attribute(vn, 'VEC3'), 'COLOR_0': attribute(colour.reshape(-1, 3), 'VEC3')}, 'indices': gi, 'material': len(materials) - 1}]})
roots.append(len(nodes)); nodes.append({'mesh': len(meshes) - 1, 'name': 'ground'})
for name, children in groups.items(): roots.append(len(nodes)); nodes.append({'name': name, 'children': children})
extras = {'island_origin': [float(C[0]), DATUM, float(C[1])], 'units_per_metre': 5, 'floor_m': (FLOOR - DATUM) / 5, 'stair_steps': rows, 'ground_radius_m': OUTER / 5, 'step_rise_m': round(float(rise) / 5, 2), 'step_run_m': round(float(MID * SWEEP / (rows + 1)) / 5, 2), 'stair_turn_degrees': 270, 'flat_radius_m': TOP / 5}
data.extend(bytes(-len(data) % 4))
doc = {'asset': {'version': '2.0', 'generator': 'assets/sources/tower/build.py'}, 'scene': 0, 'scenes': [{'nodes': roots, 'extras': extras}], 'nodes': nodes, 'meshes': meshes, 'materials': materials, 'images': images, 'textures': textures,
       'samplers': [{'wrapS': 10497, 'wrapT': 10497}], 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(data)}]}
js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
(here / 'tower.glb').write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(data)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(data), b'BIN\0') + data)
print('tower.glb', (here / 'tower.glb').stat().st_size // 1024, 'KB;', len(placed), 'stones; steps', rows, 'rise %.2f m run %.2f m' % (extras['step_rise_m'], extras['step_run_m']), '; floor %.1f m over origin' % extras['floor_m'])
print('sites seen from the floor:', sum(seen(FLOOR)), 'of', len(S['sites']))
