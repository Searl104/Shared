import json,struct,base64
counts=[];V=b'';I=b''
for k in (1,2,3):
    b=open(f'mono/mono{k}.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(q):
        a=j['accessors'][q]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3}[a['type']]; f={5126:'f',5125:'I',5123:'H'}[a['componentType']]
        d=struct.unpack_from(f'<{a["count"]*c}{f}',B,v.get('byteOffset',0)+a.get('byteOffset',0)); return [d[i:i+c] for i in range(0,len(d),c)] if c>1 else d
    seen={};idx=[];lo=9;hi=-9
    for pr in j['meshes'][0]['primitives']:
        P=acc(pr['attributes']['POSITION']);X=acc(pr['indices']);tone=j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorFactor'][0]**(1/2.2)
        for i in range(0,len(X),3):
            t=X[i:i+3]
            if all(P[q][1]<-.05 for q in t): continue
            key=[seen.setdefault((*(round(c*8000) for c in P[q]),min(255,round(tone*255)),22),len(seen)) for q in t]
            if len(set(key))==3: idx+=key
    ys=[e[1]/8000 for e in seen]; print(min(ys),max(ys),len(seen),len(idx)//3)
    for e in seen: V+=struct.pack('<3h2B',*e)
    I+=struct.pack(f'<{len(idx)}H',*idx);counts.append([len(seen),len(idx)])
open('mono.js','w').write('const MONO = %s; // three tall columns, sculpted in Sculta\nconst MONO_DATA = "%s";\n'%(json.dumps(counts),base64.b64encode(V+I).decode())); print('KB',len(V+I)*4/3/1024)
