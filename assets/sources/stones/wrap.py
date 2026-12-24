# Unwraps the lectern face by face and bakes its own stone. All pattern is made in 3D, so it carries on round every corner.
import json,struct,math,base64,io,numpy as np
from PIL import Image
W,H=1024,768; rng=np.random.default_rng(5)
b=open('dais/plinth.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(k):
    a=j['accessors'][k]; v=j['bufferViews'][a['bufferView']]; c={'SCALAR':1,'VEC3':3}[a['type']]; t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
    return np.frombuffer(B,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
T=[]
for pr in j['meshes'][0]['primitives']:
    P=np.round(acc(pr['attributes']['POSITION'])*8000)/8000; X=acc(pr['indices']).ravel().reshape(-1,3)
    for t in X:
        if len({tuple(P[k]) for k in t})==3: T.append(P[t])   # same order and same filter as the packed model
T=np.array(T,float); N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); L=np.linalg.norm(N,axis=1); N/=np.maximum(L,1e-12)[:,None]; area=L/2
groups=[]
for i in np.argsort(-area):
    for g in groups:
        if N[i]@g['n']>.995 and abs(N[i]@T[i].mean(0)-g['d'])<.004 or area[i]<1e-7: g['t'].append(i); break
    else: groups.append({'n':N[i],'d':N[i]@T[i].mean(0),'t':[i]})
isl=[]
for g in groups:
    m=g['n']; up=np.array([0,1.,0]) if abs(m[1])<.95 else np.array([0,0,-1.]); u=np.cross(up,m); u/=np.linalg.norm(u); v=np.cross(m,u)
    q=T[g['t']].reshape(-1,3); a=q@u; c=q@v; g.update(u=u,v=v,a0=a.min(),c0=c.min(),w=np.ptp(a),h=np.ptp(c),k=.12 if m[1]<-.9 and g['d']>-.05+0 and q[:,1].max()<.05 else .55 if m[1]<-.5 else 1.)
def pack(S):
    x=y=row=0
    for g in sorted(groups,key=lambda g:-min(g['h'],g['w'])*g['k']):
        a,c=g['w']*g['k']*S,g['h']*g['k']*S; g['turn']=c>a; a,c=(c,a) if c>a else (a,c); a,c=math.ceil(a)+5,math.ceil(c)+5
        if x+a>W: x=0; y+=row; row=0
        if y+c>H or a>W: return False
        g['at']=(x,y,a,c); x+=a; row=max(row,c)
    return True
lo,hi=50,3000
for _ in range(24):
    mid=(lo+hi)/2
    if pack(mid): lo=mid
    else: hi=mid
S=lo; pack(S)
def plane(g,p):  # atlas position of a point on this face
    a=(p@g['u']-g['a0'])*g['k']*S; c=(p@g['v']-g['c0'])*g['k']*S
    return (g['at'][0]+2.5+(c if g['turn'] else a),g['at'][1]+2.5+(a if g['turn'] else c))
pos=np.zeros((H,W,3)); nor=np.zeros((H,W,3)); nor[...,1]=1; edge=np.full((H,W),9.); use=np.zeros((H,W),bool)
def inside(tri,p):
    r=np.zeros(len(p),bool)
    for A,Bq,C in tri:
        s=lambda o,q:(q[0]-o[0])*(p[:,1]-o[1])-(q[1]-o[1])*(p[:,0]-o[0]); x,y,z=s(A,Bq),s(Bq,C),s(C,A); r|=((x>=-1e-9)&(y>=-1e-9)&(z>=-1e-9))|((x<=1e-9)&(y<=1e-9)&(z<=1e-9))
    return r
for g in groups:
    x,y,a,c=g['at']; yy,xx=np.mgrid[y:y+c,x:x+a]; s=(xx+.5-x-2.5)/(g['k']*S); t=(yy+.5-y-2.5)/(g['k']*S)
    if g['turn']: s,t=t,s
    s=s+g['a0']; t=t+g['c0']; pos[y:y+c,x:x+a]=s[...,None]*g['u']+t[...,None]*g['v']+g['n']*g['d']; nor[y:y+c,x:x+a]=g['n']; use[y:y+c,x:x+a]=True
    tri=np.stack([T[g['t']]@g['u'],T[g['t']]@g['v']],-1); q=np.stack([s.ravel(),t.ravel()],-1); D=np.full(len(q),9.)
    for t3 in tri:
        for e in range(3):
            A,C=t3[e],t3[(e+1)%3]; d=C-A; l=np.hypot(*d)
            if l<1e-6: continue
            o=np.array([-d[1],d[0]])/l*2e-4; mid=(A+C)/2; ins=inside(tri,np.array([mid+o,mid-o]))
            if ins.all(): continue
            h=np.clip(((q-A)@d)/l**2,0,1); D=np.minimum(D,np.hypot(*(q-A-h[:,None]*d).T))
    edge[y:y+c,x:x+a]=D.reshape(c,a)
# 3D noise
G=rng.random((32,32,32))
def noise(p,f,o=0):
    q=p*f+o; i=np.floor(q).astype(int); f_=q-i; f_=f_*f_*(3-2*f_); r=0
    for k in range(8):
        d=np.array([k&1,k>>1&1,k>>2&1]); w=np.prod(np.where(d,f_,1-f_),-1); a=(i+d)%32; r=r+w*G[a[...,0],a[...,1],a[...,2]]
    return r
fb=lambda p,f,o=0:sum(noise(p,f*2**k,o+k*7.3)*.5**k for k in range(4))/1.875
P=pos
# light that finds its way in: rays from a coarse grid of points
pts=[];where=[]
st=6
gy,gx=np.mgrid[st//2:H:st,st//2:W:st]; ok=use[gy,gx]; O=(P[gy,gx]+nor[gy,gx]*.004)[ok]; Nn=nor[gy,gx][ok]
dirs=rng.normal(size=(40,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]; occ=np.zeros(len(O)); wt=np.zeros(len(O))
e1=T[:,1]-T[:,0]; e2=T[:,2]-T[:,0]
for d in dirs:
    s=np.sign(Nn@d); s[s==0]=1; Dv=d*s[:,None]; cosw=np.abs(Nn@d); hit=np.zeros(len(O),bool)
    for sg in (1,-1):
        m=s==sg; dd=d*sg; pv=np.cross(dd,e2); det=(e1*pv).sum(1); good=np.abs(det)>1e-12; inv=np.where(good,1/np.where(good,det,1),0); o=O[m]
        tv=o[:,None]-T[None,:,0]; uu=(tv*pv).sum(-1)*inv; qv=np.cross(tv,e1[None]); vv=(qv@dd)*inv; tt=(qv*e2).sum(-1)*inv
        hit[m]=((uu>=0)&(vv>=0)&(uu+vv<=1)&(tt>1e-4)&(tt<.30)&good).any(1)
    fl=(Dv[:,1]<0)&(O[:,1]/np.maximum(-Dv[:,1],1e-6)<.30); occ+=(hit|fl)*cosw; wt+=cosw
A=np.ones(gy.shape); A[ok]=1-occ/wt
ao=np.ones((H,W))
for g in groups:   # stretched back over each face alone, so nothing leaks from its neighbour
    x,y,a,c=g['at']; ys=np.clip(np.arange(y,y+c)//st,0,A.shape[0]-1); xs=np.clip(np.arange(x,x+a)//st,0,A.shape[1]-1)
    r0,r1,c0,c1=ys[0],ys[-1]+1,xs[0],xs[-1]+1; same=(np.abs(nor[gy,gx]-g['n']).sum(-1)<1e-6)[r0:r1,c0:c1]&(gy[r0:r1,c0:c1]>=y)&(gy[r0:r1,c0:c1]<y+c)&(gx[r0:r1,c0:c1]>=x)&(gx[r0:r1,c0:c1]<x+a)
    if not same.any(): ao[y:y+c,x:x+a]=.85; continue
    yy,xx=np.mgrid[y:y+c,x:x+a]; sy,sx=gy[r0:r1,c0:c1][same],gx[r0:r1,c0:c1][same]; val=A[r0:r1,c0:c1][same]; num=den=0
    for a_,b_,v_ in zip(sy,sx,val): w=np.exp(-((yy-a_)**2+(xx-b_)**2)/(2*5.**2))+1e-9; num=num+w*v_; den=den+w
    ao[y:y+c,x:x+a]=num/den
# the stone
big=fb(P,5,3.); mid=fb(P,17,9.); fine=fb(P,60,1.); speck=noise(P,150,4.)
t=.40+.26*(big-.5)+.24*(mid-.5)+.30*(fine-.5)
t-=.22*np.clip((speck-.86)/.1,0,1)*(noise(P,24,2.)>.45)                       # vesicles
wall=np.abs(nor[...,1])<.6; stroke=np.sin((P[...,1]*150+(P[...,0]+P[...,2])*60)+fb(P,20,6.)*9)*np.clip(fb(P,12,8.)*2.4-.75,0,1)
t+=np.where(wall,.055,.018)*stroke                                                # the mason's chisel, slanting down each side
warp=np.stack([fb(P,7,k*5.1)-.5 for k in range(3)],-1)*.075+np.stack([fb(P,34,k*3.7)-.5 for k in range(3)],-1)*.016
for k,(nx,d) in enumerate([((.8,.45,.35),.115),((-.35,.75,.62),.215),((.55,.1,-.8),.17)]):
    m=np.array(nx); m/=np.linalg.norm(m); s=np.abs((P+warp)@m-d); live=np.clip((fb(P,4,20.+k*3)-.44)*9,0,1)  # whole fractures, showing only here and there
    t-=.30*live*np.exp(-(s/.0021)**2); t+=.07*live*np.exp(-((s-.0052)/.0026)**2)
chip=fb(P,26,12.); wear=np.exp(-(edge/(.003+.009*chip))**2)*np.clip(chip*2.6-.55,0.25,1)
t+=.36*wear*np.clip(ao*1.5-.35,0,1)
t-=.20*np.clip((fb(P,40,15.)-.60)*7,0,1)*np.exp(-(edge/.014)**2)            # little bites out of the arris
rec=(P[...,1]<.401)&(P[...,1]>.385)&(nor[...,1]>.9); t=np.where(rec,.36+(t-.40)*.55+.05*(big-.5),t)  # the book's bed, smoothed by use
t*=.30+.70*np.clip(ao*1.12,0,1)
t-=.10*np.clip(1-P[...,1]/.07,0,1)*mid                                            # grime at the foot
img=Image.fromarray((np.clip(t,0,1)*255).astype('uint8')); img.save('dais/wrap.png')
w=io.BytesIO(); img.save(w,'WEBP',quality=62,method=6)
uv=np.zeros((len(T),3,2))
for g in groups:
    for i in g['t']:
        for c in range(3): uv[i,c]=plane(g,T[i,c])
uv/=[W,H]; raw=(np.clip(uv,0,1)*65535).round().astype('<u2').tobytes()
open('wrap.js','w').write('const WRAP_AT = "%s"; // where each corner of the lectern lies on its texture\nconst WRAP = "data:image/webp;base64,%s";\n'%(base64.b64encode(raw).decode(),base64.b64encode(w.getvalue()).decode()))
print('tris',len(T),'faces',len(groups),'texels per unit',round(S/12,1),'KB',len(w.getvalue())/1024)
