# Packs casing.glb for the page: writes casing.js; move it to assets/data/. Each piece keeps its own pivot. Every face is flat, so the page works out which way each one looks.
import base64, json, struct
import numpy as np
b = open('casing.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); raw = b[28 + n:]
def read(k, kind, wide): a = g['accessors'][k]; return np.frombuffer(raw, kind, a['count'] * wide, g['bufferViews'][a['bufferView']]['byteOffset']).reshape(-1, wide)
pieces, shapes, points, orders = [], {}, [], []
for node in g['nodes']:
    if 'mesh' not in node: continue
    k = node['mesh']
    if k not in shapes:
        p = g['meshes'][k]['primitives'][0]; a = p['attributes']; at, tone = read(a['POSITION'], '<f4', 3), read(a['COLOR_0'], 'u1', 4)[:, :1]
        corner, order = np.unique(np.concatenate([np.round(at * 25000), tone], 1).astype(int), axis=0, return_inverse=True); assert np.abs(corner).max() < 32768 and len(corner) < 65536
        shapes[k] = [len(corner), len(order.ravel()), p['material']]; points.append(corner.astype('<i2')); orders.append(order.ravel().astype('<u2'))
    pieces.append([node['name'], list(shapes).index(k), *[round(x, 4) for x in node['translation']]])
data = base64.b64encode(b''.join(p.tobytes() for p in points) + b''.join(o.tobytes() for o in orders)).decode()
open('casing.js', 'w').write('// The casing round the book, from assets/sources/casing/casing.glb. Shapes: corners, places in the order, and 1 for bronze. Pieces: name, shape and pivot, in metres.\n'
    f'const CASING = {{ shapes: {json.dumps(list(shapes.values()))}, pieces: {json.dumps(pieces)},\n  data: "{data}" }};\n'); print(sum(s[1] for s in shapes.values()) // 3, 'triangles of its own, KB', len(data) // 1024)
