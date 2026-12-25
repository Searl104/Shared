# Packs shelter.glb for the page: its shape, its colours and how much sky each spot sees. Writes shelter.js; move it to assets/data/.
# In the page a build is 1 across; the shelter stands 4 metres to that, and 2.8 up. Every face is flat, so the page works out which way each one looks.
# The normal map is not packed: it is all but flat, and the page has the stone's own bumps, finer and live.
import base64, io, json, struct
import numpy as np
from PIL import Image
SIZE, FINE, KIND = np.array([4, 2.8, 4]), 25000, {5123: '<u2', 5125: '<u4', 5126: '<f4'}
b = open('shelter.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); raw = b[28 + n:]
def view(k): v = g['bufferViews'][k]; at = v.get('byteOffset', 0); return raw[at:at + v['byteLength']], v.get('byteStride')
def read(k, wide):
    a = g['accessors'][k]; data, step = view(a['bufferView']); kind = np.dtype(KIND[a['componentType']]); assert step in (None, kind.itemsize * wide), 'interleaved'
    return np.frombuffer(data, kind, a['count'] * wide, a.get('byteOffset', 0)).reshape(-1, wide)
places, wraps = [], []
for mesh in g['meshes']:
    for p in mesh['primitives']:
        at, uv = read(p['attributes']['POSITION'], 3), read(p['attributes']['TEXCOORD_0'], 2)
        order = read(p['indices'], 1)[:, 0] if 'indices' in p else np.arange(len(at)); places.append(at[order]); wraps.append(uv[order])
at, uv = np.round(np.concatenate(places) / SIZE * FINE).astype(int), np.round(np.clip(np.concatenate(wraps), 0, 1) * 65535).astype(int)
assert np.abs(at).max() < 32768, 'The model is too large to pack'
flat = np.linalg.norm(np.cross(at[1::3] - at[::3], at[2::3] - at[::3]), axis=1) > 0; keep = np.repeat(flat, 3)
corners, index = np.unique(np.concatenate([at, uv], 1)[keep], axis=0, return_inverse=True); assert len(corners) < 65536, 'Too many corners to pack'
data = corners.astype('<i8').astype('<u2').tobytes() + index.ravel().astype('<u2').tobytes()
look = g['materials'][0]; picture = lambda t: Image.open(io.BytesIO(view(g['images'][g['textures'][t['index']]['source']]['bufferView'])[0])).convert('RGB')
def webp(im, q): f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()
colour, sky = webp(picture(look['pbrMetallicRoughness']['baseColorTexture']), 75), webp(picture(look['occlusionTexture']).getchannel('R').resize((1024, 1024), Image.LANCZOS), 60)
open('shelter.js', 'w').write(f'// The cover over the lectern, from assets/sources/shelter/shelter.glb\nconst SHELTER = {{ corners: {len(corners)}, data: "{base64.b64encode(data).decode()}",\n  colour: "{colour}",\n  sky: "{sky}" }};\n')
print(len(index.ravel()) // 3, 'triangles,', len(corners), 'corners, KB', sum(map(len, (base64.b64encode(data), colour, sky))) // 1024)
