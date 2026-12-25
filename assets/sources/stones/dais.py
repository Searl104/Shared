# The platform's column tops (same cross-section as the shore's "step"), the plinth, and the first cover over it (the island's own is shelter/shelter.glb).
import subprocess
from concurrent.futures import ThreadPoolExecutor
S={}
col='cyl(0.205, 1.35, segs=6, z0=-1.35)'
S['cap1']=f'''_c = {col} | bevel(top_rim, 0.022, segs=2) | cut(sphere(1.6, segs=24, rings=48, at=(0,0,1.590))) | mat("c", color=(0.55,0.5,0.5))
rock = _c | move(0,0,0)'''
S['cap2']=f'''_c = {col} | bevel(top_rim, 0.030) | cut(box(0.3,0.3,0.3) | rot(0,41,28) | move(0.255,0.11,0.10)) | cut(box(0.2,0.2,0.2) | rot(28,20,70) | move(-0.10,-0.225,0.09)) | mat("c", color=(0.42,0.5,0.5))
rock = _c | move(0,0,0)'''
S['cap3']=f'''_c = {col} | cut(box(2,2,2,at=(0,0,1)) | rot(2.2,-1.6,0)) | cut(box(0.4,0.4,0.4) | rot(0,52,-34) | move(0.27,-0.19,0.12)) | mat("c", color=(0.68,0.5,0.5))
rock = _c | move(0,0,0)'''
# One unit is the size given in the recipe. Everything six-sided, like the basalt it is cut from.
S['plinth']='''_foot = cyl(0.300, 0.060, segs=6, z0=-0.02) | bevel(top_rim, 0.012) | mat("a", color=(0.40,0.5,0.5))
_foot2 = cyl(0.235, 0.050, segs=6, z0=0.035) | bevel(top_rim, 0.012) | mat("b", color=(0.62,0.5,0.5))
_shaft = cone(0.185, 0.135, 0.245, segs=6) | move(0,0,0.1975) | mat("c", color=(0.50,0.5,0.5))
_neck = cone(0.140, 0.215, 0.050, segs=6) | move(0,0,0.335) | mat("d", color=(0.40,0.5,0.5))
_desk = box(0.540, 0.410, 0.050, at=(0,0,0.380)) | bevel(all, 0.008) | cut(box(0.440, 0.310, 0.05, at=(0,0,0.420))) | mat("e", color=(0.70,0.5,0.5))
rock = _foot | add(_foot2) | add(_shaft) | add(_neck) | add(_desk)'''
parts=[]
import math
for k in range(6):
    a=math.radians(60*k+30); x,y=.63*math.cos(a),.63*math.sin(a)
    parts.append(f'_p{k} = cyl(0.072, {0.98:.2f}, segs=6, z0=-0.03) | move({x:.4f},{y:.4f},0) | mat("p{k}", color=({.36+.07*(k*4%6):.2f},0.5,0.5))')
    parts.append(f'_b{k} = cyl(0.105, 0.075, segs=6, z0=-0.03) | bevel(top_rim, 0.012) | move({x:.4f},{y:.4f},0) | mat("q{k}", color=(0.45,0.5,0.5))')
    parts.append(f'_h{k} = cone(0.074, 0.115, 0.065, segs=6) | move({x:.4f},{y:.4f},0.9225) | mat("r{k}", color=(0.55,0.5,0.5))')
S['first-cover']='\n'.join(parts)+'''
_r1 = cyl(0.860, 0.080, segs=6, z0=0.950) | bevel(top_rim, 0.018) | mat("s", color=(0.48,0.5,0.5))
_r2 = cyl(0.640, 0.070, segs=6, z0=1.020) | bevel(top_rim, 0.018) | mat("t", color=(0.62,0.5,0.5))
_r3 = cone(0.520, 0.110, 0.170, segs=6) | move(0,0,1.165) | mat("u", color=(0.42,0.5,0.5))
_r4 = cyl(0.100, 0.070, segs=6, z0=1.225) | bevel(top_rim, 0.015) | mat("v", color=(0.70,0.5,0.5))
rock = _r1 | add(_r2) | add(_r3) | add(_r4)'''+''.join(f' | add(_p{k}) | add(_b{k}) | add(_h{k})' for k in range(6))
for n,t in S.items(): open(f'dais/{n}.sculta','w').write(t+'\n')
def run(n): return subprocess.run(["sculta","eval","--strict","--out",f"dais/{n}.glb","--render",f"dais/{n}.png","--view","iso",f"dais/{n}.sculta"],capture_output=True,text=True,timeout=50)
with ThreadPoolExecutor(3) as p:
    for n,r in zip(S,p.map(run,S)): print("##",n,r.returncode,(r.stdout+r.stderr)[:300].replace("\n"," "))
