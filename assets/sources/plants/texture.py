# Puts hypbr maps on the plant models: one column per kind in each plant's UV square, as laid out by atlas.js.
# Needs hypbr (github.com/wrong-nebula/hypbr at 83a0cb8, `pip install -e .`), numpy and pillow.
# Run after sculta and atlas.js: python3 texture.py
import io, json, re, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image
PLANTS = 'thorn bracken reed rush marram eelgrass'.split()
N = 512

def material(plant, kind):  # → (hypbr material, quarter turns) — turned so the grain runs along the piece
    if kind == 'stalk': return ('furrowed_oak_bark', 0) if plant == 'thorn' else ('reed_thatch_roof', 1)
    if kind == 'blade': return ('palm_frond_thatch', 1)
    if kind == 'head' and plant != 'thorn': return ('corkboard_pin_surface', 0)
    return ('cushion_moss', 0)  # leaves, and the leaf pads of the thorn

tmp, done = tempfile.mkdtemp(), {}
def maps(name, turns):
    if (name, turns) not in done:
        subprocess.run(['hypbr', 'synth', name, '--size', str(N), '--out', f'{tmp}/{name}'], check=True, stdout=subprocess.DEVNULL)
        load = lambda m: np.rot90(np.asarray(Image.open(f'{tmp}/{name}/{name}/{m}.png').convert('RGB'), float) / 255, turns).copy()
        # Grey, and light, so the model's own colour still shows.
        a = load('albedo_delit') @ [.3, .59, .11]
        a = np.clip(.9 + (a - a.mean()) / (a.std() + 1e-6) * .07, 0, 1)
        n = load('normal') * 2 - 1
        for _ in range(turns): n = np.stack([-n[..., 1], n[..., 0], n[..., 2]], -1)
        done[name, turns] = {'albedo': np.dstack([a] * 3), 'normal': n * .5 + .5, 'orm': load('orm')}
    return done[name, turns]

def jpeg(x):
    b = io.BytesIO(); Image.fromarray((x * 255).round().astype('uint8')).save(b, 'JPEG', quality=85); return b.getvalue()

for plant in PLANTS:
    kinds = re.findall(r'<path id="(\w+)"', open(f'{plant}-uv.svg').read())
    kinds.sort(key=['stalk', 'blade', 'leaf', 'head'].index)
    data = open(f'{plant}.glb', 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    gltf, binary = json.loads(data[20:20 + jlen]), bytearray(data[28 + jlen:])
    if gltf.get('images'): sys.exit(f'{plant}.glb already has textures: export it again first')
    edges = [round(i * N / len(kinds)) for i in range(len(kinds) + 1)]
    for slot in ('albedo', 'normal', 'orm'):
        sheet = np.zeros((N, N, 3))
        for i, kind in enumerate(kinds):
            tile = (maps(*material(plant, kind))[slot] * 255).round().astype('uint8')
            sheet[:, edges[i]:edges[i + 1]] = np.asarray(Image.fromarray(tile).resize((edges[i + 1] - edges[i], N), Image.LANCZOS)) / 255
        blob = jpeg(sheet)
        binary += bytes(-len(binary) % 4)
        gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(blob)})
        binary += blob
        gltf.setdefault('images', []).append({'name': f'{plant}-{slot}', 'mimeType': 'image/jpeg', 'bufferView': len(gltf['bufferViews']) - 1})
    gltf['textures'] = [{'source': i} for i in range(3)]
    for m in gltf['materials']:
        pbr = m.setdefault('pbrMetallicRoughness', {})
        pbr.update(baseColorTexture={'index': 0}, metallicRoughnessTexture={'index': 2}, metallicFactor=0, roughnessFactor=1)
        m['normalTexture'] = {'index': 1, 'scale': 0.6}
    binary += bytes(-len(binary) % 4)
    gltf['buffers'] = [{'byteLength': len(binary)}]
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(f'{plant}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(binary)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
    print(plant, kinds, len(binary) // 1024, 'KB')
