# Models and the cap texture -> dais.js
import json,struct,base64,math,io
import numpy as np
from PIL import Image,ImageFilter
names=["cap1","cap2","cap3","plinth","shelter"]; counts=[]; V=b''; I=b''
for name in names:
    b=open(f'dais/{name}.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]; cap=name.startswith('cap')
    def acc(k):
        a=j['accessors'][k]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3}[a['type']]; f={5126:'f',5125:'I',5123:'H'}[a['componentType']]
        d=struct.unpack_from(f'<{a["count"]*c}{f}',B,v.get('byteOffset',0)+a.get('byteOffset',0)); return [d[i:i+c] for i in range(0,len(d),c)] if c>1 else d
    seen={}; idx=[]
    for pr in j['meshes'][0]['primitives']:
        P=acc(pr['attributes']['POSITION']); X=acc(pr['indices'])
        tone=j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorFactor'][0]**(1/2.2)
        for i in range(0,len(X),3):
            t=X[i:i+3]
            if cap and max(P[k][1] for k in t)<-1.3: continue
            key=[seen.setdefault((*(round(c*8000) for c in P[k]),min(255,round(tone*255)),min(255,round((P[k][1]+1.35)*50)) if cap else 22),len(seen)) for k in t]
            if len(set(key))==3: idx+=key
    for e in seen: V+=struct.pack('<3h2B',*e)
    I+=struct.pack(f'<{len(idx)}H',*idx); counts.append([len(seen),len(idx)])
# The texture: hypbr's cooled lava, honed basalt and columnar basalt, worked onto a six-sided top.
H='../textures/maps/'; N=256; g=lambda m,f:np.asarray(Image.open(f'{H}{m}/{f}.png').convert('RGB'),float)/255
lum=lambda a:a@[.3,.59,.11]; sun=np.array([.74,.46,-.46]); sun/=np.linalg.norm(sun)
def relief(m,bump):
    n=g(m,'normal')*2-1; w=np.stack([n[...,0]*bump,n[...,2],-n[...,1]*bump],-1); w/=np.linalg.norm(w,axis=-1,keepdims=True); return (w@sun)/sun[1]
def norm(x): return (x-x.mean())/(x.std()+1e-6)
lava=norm(relief('cooled_lava_flow',.8)); rock=norm(relief('volcanic_basalt_rock',.8)); pits=norm(lum(g('honed_basalt_slab','albedo_delit')))
low=lambda x,r:norm(np.asarray(Image.fromarray((np.clip(.5+x*.15,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)),float))
yy,xx=np.mgrid[0:N,0:N]; u=(xx+.5)/N*2-1; v=(yy+.5)/N*2-1; u/=.97; v/=.97
tops=[]; pools=[]
for s in range(2):
    rng=np.random.default_rng(11+s); o=rng.integers(0,256,2)
    cut=lambda m:m[o[0]:o[0]+N,o[1]:o[1]+N]
    soft=low(cut(lava).astype('float32'),14); wob=soft*.045
    hexd=np.max([np.abs(u*math.sin(math.radians(60*k))+v*math.cos(math.radians(60*k))) for k in range(3)],0)/.866+wob*.3   # 1 at the edge
    r=np.hypot(u-.08*rng.normal(),v-.08*rng.normal())+wob
    t=.13*cut(lava)*.55+.13*cut(rock)*.55+.07*cut(pits)
    for at,w,d in [(.36,.018,.10),(.62,.022,.13)]: t+=-d*np.exp(-((r-at)/w)**2)+d*.8*np.exp(-((r-at-.045)/w)**2)      # the shallow rings a cooling column leaves
    t+=.30*np.exp(-((hexd-.90)/.045)**2)-.42*np.clip((hexd-.955)/.05,0,1)                                              # worn pale rim, dark joint
    for k in range(3+s):                                                                                              # hairline cracks, running in from the edge
        a=rng.uniform(0,6.28); x,y=1.0*math.cos(a),1.0*math.sin(a); h=a+math.pi+rng.normal()*.35; line=np.full((N,N),9.)
        for q in range(int(rng.uniform(60,125))):
            line=np.minimum(line,np.hypot(u-x,v-y)); x+=.0105*math.cos(h); y+=.0105*math.sin(h); h+=rng.normal()*.13
        t+=-.38*np.exp(-(line/.013)**2)
    tops.append(np.clip(.5+t*.62,0,1)); pools.append(np.clip((.55-r)*2.2+soft*.28,0,1)*np.clip(1-hexd,0,.3)/.3)
sheet=np.concatenate([np.concatenate(tops,1),np.concatenate(pools,1)],0); im=Image.fromarray((sheet*255).astype('uint8')); im.save('dais/caps.png')
w=io.BytesIO(); im.convert('RGB').save(w,'WEBP',quality=50,method=6)
open('dais.js','w').write('const DAIS = %s;\nconst DAIS_DATA = "%s";\nconst CAPS = "data:image/webp;base64,%s";\n'%(json.dumps(counts),base64.b64encode(V+I).decode(),base64.b64encode(w.getvalue()).decode()))
print(counts,'model KB',(len(V)+len(I))/1024,'texture KB',len(w.getvalue())/1024)
