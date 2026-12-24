# Packs the Sculta GLBs into one short string: per vertex 3 x int16 position (1/8000 unit), tone byte, along-column byte.
import json,struct,base64,math
names=["tower","shed","snapped","twins","worn","length","shard","step","chipped"]; counts=[]; V=b''; I=b''
for name in names:
    whole=names.index(name)<5; b=open(f'{"whole" if whole else "rocks"}/{name}.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
    def acc(k):
        a=j['accessors'][k]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3}[a['type']]; f={5126:'f',5125:'I',5123:'H'}[a['componentType']]
        assert 'byteStride' not in v or v['byteStride']==c*struct.calcsize(f)
        d=struct.unpack_from(f'<{a["count"]*c}{f}',B,v.get('byteOffset',0)+a.get('byteOffset',0)); return [d[i:i+c] for i in range(0,len(d),c)] if c>1 else d
    seen={}; idx=[]
    for pr in j['meshes'][0]['primitives']:
        P=acc(pr['attributes']['POSITION'])
        if whole: k=round((min(p[0] for p in P)+max(p[0] for p in P))/12); shift=6*k; P=[(p[0]-shift,*p[1:]) for p in P]; assert max(p[0] for p in P)-min(p[0] for p in P)<1
        X=acc(pr['indices'])
        lin=j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorFactor'][0]; tone=lin**(1/2.2)
        # the column runs along its longest edge
        best=max(((math.dist(P[X[i+a]],P[X[i+(a+1)%3]]),P[X[i+a]],P[X[i+(a+1)%3]]) for i in range(0,len(X),3) for a in range(3)),key=lambda e:e[0])
        ax=[(q-p)/best[0] for p,q in zip(best[1],best[2])]
        along=[sum(a*b for a,b in zip(p,ax)) for p in P]; lo=min(along)
        for i in range(0,len(X),3):
            t=X[i:i+3]; p,q,r=(P[k] for k in t)
            u=[b-a for a,b in zip(p,q)]; w=[b-a for a,b in zip(p,r)]; nrm=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; L=math.hypot(*nrm)
            if L<1e-7: continue
            if max(p[1],q[1],r[1])<-0.65: continue   # deep below the turf, never seen
            key=[]
            for k in t:
                e=(*(round(c*8000) for c in P[k]),min(255,round(tone*255)),min(255,round((along[k]-lo)*50)))
                key.append(seen.setdefault(e,len(seen)))
            if len(set(key))==3: idx+=key
    for e in seen: V+=struct.pack('<3h2B',*e)
    I+=struct.pack(f'<{len(idx)}H',*idx); counts.append([len(seen),len(idx)])
print(counts,'tris',[c[1]//3 for c in counts],'bytes',len(V)+len(I))
open('rocks-whole.js','w').write('const ROCKS = %s;\nconst ROCK_DATA = "%s";\n'%(json.dumps(counts),base64.b64encode(V+I).decode()))
