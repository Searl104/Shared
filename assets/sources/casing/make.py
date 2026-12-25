# Makes casing.glb from the parts drawn in 3D Builds (design/), exported there one by one as STL, in mm with Z up: make.py FOLDER
# Export the light copy that light.py writes. Needs numpy.
# Each moving piece is a node that stands on its own pivot, and the file carries the whole opening as an animation, "Wake".
import json, math, struct, sys
import numpy as np
SINK, PINION, WHEEL, HINGE, AXLE = 167.5, 80, 200, 520, 240 # mm: how far the stone sinks, the two gears' radii, and how far out their axles are
#        file            pivot              placed at       bronze  turns with the sinking stone (radians a mm, about the glb's z)
PIECES = {'Cradle':       ('cradle',       (0, 0, 0),         (0, 0, 0), 1, 0),
          'Bar':          ('bar',          (0, 0, 0),         (0, 0, 0), 1, None),
          'Stone':        ('stone',        (0, 0, 0),         (0, 0, -370), 0, None),
          'Wheel left':   ('wheel_left',   (0, 0, 0),         (-AXLE, 404, 20), 1, -1 / WHEEL),
          'Wheel right':  ('wheel_left',   (0, 0, 0),         (AXLE, 404, 20), 1, 1 / WHEEL),
          'Hinge left':   ('hinge_left',   (-HINGE, 0, 20),   (-HINGE, 0, 20), 1, 1 / PINION),
          'Hinge right':  ('hinge_right',  (HINGE, 0, 20),    (HINGE, 0, 20), 1, -1 / PINION),
          'Casing left':  ('casing_left',  (-HINGE, 0, 20),   (-HINGE, 0, 20), 0, 1 / PINION),
          'Casing right': ('casing_right', (HINGE, 0, 20),    (HINGE, 0, 20), 0, -1 / PINION)}
def solid(name):
    b = open(f'{sys.argv[1]}/{name}.stl', 'rb').read(); n = struct.unpack('<I', b[80:84])[0]
    at = np.frombuffer(b, np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('x', '<u2')]), n, 84)['v'].reshape(-1, 3)
    v, i = np.unique(np.round(at, 3), axis=0, return_inverse=True); f = i.reshape(-1, 3); return v, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
turned = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1) / 1000 # metres, Y up
def tone(p): # each column of the casing is a little paler or darker than the next, as the bedrock's are
    k = np.round((p[1] + 290) / 157.62); s = 1 if k % 2 == 0 else -1; c = round((p[0] - 45.5 * s) / 182 - 0.5); luck = math.sin(c * 12.9898 + k * 78.233 + 4) * 43758.5453; return 0.25 + 0.55 * (luck - math.floor(luck))
chunks, views, accessors, meshes, nodes, size = [], [], [], [], [], 0
def put(a, kind, **more):
    global size
    b = a.tobytes(); views.append({'buffer': 0, 'byteOffset': size, 'byteLength': len(b)}); b += b'\0' * (-len(b) % 4); size += len(b); chunks.append(b)
    accessors.append({'bufferView': len(views) - 1, 'componentType': {'<f4': 5126, '|u1': 5121}[a.dtype.str], 'count': len(a), 'type': kind, **more}); return len(accessors) - 1
made = {}; total = 0; moves = []
for name, (file, pivot, stands, bronze, turns) in PIECES.items():
    if file not in made:
        v, f = solid(file)
        face = v[f]; n = np.cross(face[:, 1] - face[:, 0], face[:, 2] - face[:, 0]); long = np.linalg.norm(n, axis=1); face, n = face[long > 1e-3], n[long > 1e-3] / long[long > 1e-3][:, None]
        shade = np.array([tone(t.mean(0) - np.array([0, 0, 0]) - m * 4) if 'casing' in file else 0.5 for t, m in zip(face, n)])
        at = turned(face.reshape(-1, 3) - np.array(pivot, float)).astype('<f4'); nn = turned(np.repeat(n, 3, 0)) * 1000
        colour = np.repeat(np.round(np.stack([shade] * 3 + [np.ones_like(shade)], 1) * 255).astype('u1'), 3, 0)
        meshes.append({'name': file, 'primitives': [{'attributes': {'POSITION': put(at, 'VEC3', min=at.min(0).tolist(), max=at.max(0).tolist()), 'NORMAL': put(nn.astype('<f4'), 'VEC3'), 'COLOR_0': put(colour, 'VEC4', normalized=True)}, 'material': bronze}]}); made[file] = (len(meshes) - 1, len(face))
    k, count = made[file]; total += count; spot = turned(np.array(stands, float)); nodes.append({'name': name, 'mesh': k, 'translation': spot.tolist()}); moves.append((turns, spot)); print(name, count)
T = np.linspace(0, 1, 33); ease = lambda a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((T - a) / (b - a), 0, 1)); sink = SINK * (0.03 * ease(0, 0.10) + 0.97 * ease(0.2, 1)); clock = put((T * 8).astype('<f4'), 'SCALAR', min=[0], max=[8]); samplers, channels = [], []
for k, (turns, spot) in enumerate(moves):
    if turns == 0: continue
    if turns is None: out, path = put(np.stack([np.full(33, spot[0]), spot[1] - sink / 1000, np.full(33, spot[2])], 1).astype('<f4'), 'VEC3'), 'translation'
    else: a = sink * turns / 2; out, path = put(np.stack([a * 0, a * 0, np.sin(a), np.cos(a)], 1).astype('<f4'), 'VEC4'), 'rotation'
    samplers.append({'input': clock, 'output': out}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': k, 'path': path}})
look = lambda name, c, metal, rough: {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*c, 1], 'metallicFactor': metal, 'roughnessFactor': rough}}
g = {'asset': {'version': '2.0', 'generator': 'New island'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes)]}], 'nodes': nodes + [{'name': 'Casing', 'children': list(range(len(nodes)))}], 'meshes': meshes, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': size}],
     'materials': [look('Basalt', (0.24, 0.25, 0.29), 0, 0.9), look('Bronze', (0.42, 0.28, 0.10), 0.85, 0.45)], 'animations': [{'name': 'Wake', 'samplers': samplers, 'channels': channels}]}
j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); body = b''.join(chunks)
open('casing.glb', 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(body), len(j), 0x4E4F534A) + j + struct.pack('<II', len(body), 0x004E4942) + body); print(total, 'triangles')
