# Packs the column kit the way pack-whole.py packs the rocks. Faces hidden inside a joint are left out.
import json,struct,base64,math
from parts import PARTS,LONG,SHORT
counts=[]; V=b''; I=b''; heights=[]
for name in PARTS:
    b=open(f'parts/{name}.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(k):
        a=j['accessors'][k]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3}[a['type']]; f={5126:'f',5125:'I',5123:'H'}[a['componentType']]
        assert 'byteStride' not in v or v['byteStride']==c*struct.calcsize(f)
        d=struct.unpack_from(f'<{a["count"]*c}{f}',B,v.get('byteOffset',0)+a.get('byteOffset',0)); return [d[i:i+c] for i in range(0,len(d),c)] if c>1 else d
    ends=[0] if name.startswith('cap') else [0,-(LONG if name.startswith('long') else SHORT)]; seen={}; idx=[]; low=min(ends)
    for pr in j['meshes'][0]['primitives']:
        P=acc(pr['attributes']['POSITION']); X=acc(pr['indices'])
        for i in range(0,len(X),3):
            t=X[i:i+3]; p,q,r=(P[k] for k in t)
            if any(all(abs(v[1]-e)<1e-4 for v in (p,q,r)) for e in ends): continue
            u=[b-a for a,b in zip(p,q)]; w=[b-a for a,b in zip(p,r)]
            if math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])<1e-7: continue
            key=[seen.setdefault((*(round(c*8000) for c in P[k]),128,min(255,round((P[k][1]-low)*50))),len(seen)) for k in t]
            if len(set(key))==3: idx+=key
    for e in seen: V+=struct.pack('<3h2B',*e)
    I+=struct.pack(f'<{len(idx)}H',*idx); counts.append([len(seen),len(idx)])
print(dict(zip(PARTS,(c[1]//3 for c in counts))),'bytes',len(V)+len(I))
open('parts.js','w').write('const PARTS = %s; // the column kit: 4 long bodies, 3 short, 10 caps, sculpted in Sculta\nconst PART_DATA = "%s";\n'%(json.dumps(counts),base64.b64encode(V+I).decode()))
