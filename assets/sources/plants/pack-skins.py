# The skins of the plant models, for the island's living plants: bark, stalk, blade, leaf and seed head, cut from the textures inside the .glb files.
# Each is three grey sheets, one above another: tone, then the bump's slope across and along. Writes skins.js; move it to assets/data/.
import base64, io, json, re, struct
import numpy as np
from PIL import Image
N = 256
FROM = [('thorn', 'stalk'), ('reed', 'stalk'), ('eelgrass', 'blade'), ('bracken', 'leaf'), ('rush', 'head')] # the order plant-maker.js counts them in
def pictures(plant):
    data = open(f'{plant}.glb', 'rb').read(); size = struct.unpack_from('<I', data, 12)[0]; gltf = json.loads(data[20:20 + size])
    for image in gltf['images'][:2]:
        v = gltf['bufferViews'][image['bufferView']]; at = 28 + size + v.get('byteOffset', 0)
        yield Image.open(io.BytesIO(data[at:at + v['byteLength']])).convert('RGB')
sheets = []
for plant, kind in FROM:
    kinds = sorted(re.findall(r'<path id="(\w+)"', open(f'{plant}-uv.svg').read()), key=['stalk', 'blade', 'leaf', 'head'].index) # the columns, as texture.py laid them
    k = kinds.index(kind); tone, bump = (np.asarray(im.crop((round(k * 512 / len(kinds)), 0, round((k + 1) * 512 / len(kinds)), 512)).resize((N, N), Image.LANCZOS), float) / 255 for im in pictures(plant))
    g = tone[..., 0]; sheets += [np.clip(.5 + (g - g.mean()) / g.std() * .17, 0, 1), bump[..., 0], bump[..., 1]]
im = Image.fromarray((np.concatenate(sheets) * 255).round().astype('uint8')); b = io.BytesIO(); im.save(b, 'WEBP', quality=45, method=6); print('KB', len(b.getvalue()) // 1024)
open('skins.js', 'w').write('const SKINS = "data:image/webp;base64,%s"; // the plants\' skins, from assets/sources/plants/pack-skins.py\n' % base64.b64encode(b.getvalue()).decode())
