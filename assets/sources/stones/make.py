# Writes one Sculta script per rock. z=0 is ground level; everything runs a little below it so slopes never show a gap.
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
HEX=[(q,r) for q in range(-3,4) for r in range(-3,4)]
R=0.205; DX=0.345; DY=0.3984
def ring(q,r): return max(abs(q),abs(r),abs(q+r))
def rnd(i,s):
    import math; n=math.sin(i*127.1+s*311.7)*43758.5453; return n-math.floor(n)
def column(n,i,x,y,z0,z1,lean=(0,0),snap=0,post=""):
    # snap: tilt in degrees of the broken end
    tone=round(rnd(i,9),3)
    s=f"{n} = cyl({R}, {z1-z0:.3f}, segs=6, z0={z0:.3f})"
    if snap: s+=f" | cut(box(2,2,2,at=(0,0,1)) | rot({snap:.1f},{snap*0.6:.1f},{rnd(i,4)*360:.0f}) | move(0,0,{z1-0.16:.3f}))"
    else: s+=" | bevel(top_rim, 0.035)"
    s+=f" | rot({lean[0]:.2f},{lean[1]:.2f},0) | move({x:.3f},{y:.3f},0){post}"
    return s+f' | mat("c{i}", color=({max(tone,.01)},0.5,0.5))'
def build(name,cols):
    L=[c for c in cols]; names=[c.split(" ",1)[0] for c in cols]
    L.append("rock = "+names[0]+("".join(f" | add({n})" for n in names[1:]) or " | move(0,0,0)"))
    open(f"rocks/{name}.sculta","w").write("\n".join(L)+"\n")
def bundle(seed,cells,top,z0=-0.95,**k):
    out=[]
    for n,(q,r) in enumerate(cells):
        i=seed+n; x=DX*q; y=DY*(r+q/2)
        out.append(column(f"_a{i}",i,x,y,z0,top(q,r,i),(rnd(i,5)*3-1.5,rnd(i,6)*3-1.5),snap=(12+22*rnd(i,7)) if rnd(i,8)<0.4 else 0,**k))
    return out
c2=[c for c in HEX if ring(*c)<=2]
# Every group stands upright. Fallen lengths are their own pieces, so the page can lay each one on the slope beside its group.
def without(*gone): return [c for c in c2 if c not in gone]
# tower: tallest off-centre, one length at its foot
build("tower",bundle(100,c2,lambda q,r,i:2.9-0.55*ring(q-1,r)+0.7*rnd(i,1)-0.35))
# shed: one side has come away; its columns lie where they dropped
build("shed",bundle(200,without((2,0),(2,-1),(2,-2),(1,1)),lambda q,r,i:2.3-0.62*max(q,0)-0.2*ring(q,r)+0.5*rnd(i,1)))
# snapped: a broken stump ringed by short lengths
build("snapped",bundle(300,without((2,0),(0,2),(-2,0)),lambda q,r,i:0.55+0.75*rnd(i,1)+(0.9 if (q,r) in[(-1,0),(-1,1)] else 0)))
# twins: two upright clumps with a gap, one column fallen from each
build("twins",bundle(400,[(-2,0),(-2,1),(-2,2),(-1,-1),(-1,0),(-1,1),(-3,1),(-3,2),(1,-1),(1,0),(2,-2),(2,-1),(2,0)],lambda q,r,i:(2.35 if q<0 else 1.35)-0.25*abs(abs(q)-1.6)+0.65*rnd(i,1)))
# worn: a low pavement of upright stubs, one old length beside it
build("worn",bundle(500,c2+[(3,0),(3,-1),(3,-2),(-3,1),(-3,2)],lambda q,r,i:max(.12,.72-.17*ring(q+1,r)+.28*rnd(i,1))))
for name,i,long,snap in [("length",601,1.9,0),("shard",604,1.35,24)]:
    build(name,[column(f"_a{i}",i,0,0,-long/2,long/2,snap=snap,post=" | rot(0,90,0)")])
# step columns for the great shelves: tops at zero, long enough to stay rooted behind the riser
build("step",[column("_a701",701,0,0,-0.95,0,snap=0)])
open("rocks/chipped.sculta","w").write(f"""_a = cyl({R}, 0.97, segs=6, z0=-0.95) | cut(box(2,2,2,at=(0,0,1)) | rot(7,4,0)) | cut(box(1,1,1) | rot(0,38,20) | move(0.60,0.2,0.33)) | mat("c702", color=(0.5,0.5,0.5))
rock = _a | move(0,0,0)
""")
names=["tower","shed","snapped","twins","worn","length","shard","step","chipped"]
def run(n): return subprocess.run(["sculta","eval","--strict","--out",f"rocks/{n}.glb","--render",f"rocks/{n}.png",f"rocks/{n}.sculta"],capture_output=True,text=True,timeout=50)
with ThreadPoolExecutor(4) as p:
    for n,r in zip(names,p.map(run,names)): print("##",n,r.returncode,(r.stdout+r.stderr)[:420])
