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
# The five clusters: three to five whole columns, as wide as the shore's own, grown side by side as they cooled and broken off at their own heights.
# Each is (across, along, top, how far its broken end tilts, how wide). Some have lost a corner to the weather: (which, turn, height, bite).
def cluster(name,seed,cols,chips=()):
    out=[]
    for n,(q,r,top,snap,wide) in enumerate(cols):
        i=seed+n; x=DX*q*1.02; y=DY*(r+q/2)*1.02; tone=round(max(rnd(i,9),.02),3)
        s=f"_a{i} = cyl({R*wide:.4f}, {top+0.95:.3f}, segs=6, z0=-0.95)"
        if snap: s+=f" | cut(box(2,2,2,at=(0,0,1)) | rot({snap:.1f},{snap*0.5:.1f},{rnd(i,4)*360:.0f}) | move(0,0,{top-0.05:.3f}))"
        else: s+=" | bevel(top_rim, 0.022)"
        for who,turn,high,bite in chips:
            if who==n: s+=f" | cut(box(0.5,0.5,0.5) | rot(0,34,{turn}) | move({(0.20+0.36-bite)*__import__('math').cos(__import__('math').radians(turn)):.3f},{(0.20+0.36-bite)*__import__('math').sin(__import__('math').radians(turn)):.3f},{high}))"
        out.append(s+f' | move({x:.3f},{y:.3f},0) | mat("c{i}", color=({tone},0.5,0.5))')
    build(name,out)
cluster("tower",110,[(0,0,1.50,0,1.0),(1,0,1.18,14,.98),(0,1,.92,0,1.0),(-1,1,1.26,9,1.01),(0,-1,.62,17,.97)],[(0,60,1.42,.13),(3,180,.95,.10)])
cluster("shed",210,[(0,0,1.22,8,1.0),(1,-1,.80,20,.99),(0,-1,.96,0,1.0),(1,0,.46,12,1.01)],[(0,120,1.05,.12)])
cluster("snapped",310,[(0,0,.88,24,1.01),(1,0,.52,15,.98),(0,1,.66,0,1.0)],[(2,90,.60,.12)])
cluster("twins",410,[(0,0,1.32,0,1.0),(1,0,1.10,10,.99),(-1,0,.56,18,1.0),(-1,1,.74,0,1.01)],[(0,300,1.18,.14),(3,180,.66,.11)])
cluster("worn",510,[(0,0,.60,0,1.02),(1,-1,.44,6,1.0),(1,0,.52,0,.99)],[(0,180,.55,.15),(2,0,.46,.13)])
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
