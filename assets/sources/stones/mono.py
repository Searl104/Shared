# Three tall columns, each a stack of whole basalt drums. 1 unit = the recipe's size (across the flats); 3.6 units tall before stretching.
import subprocess,math
from concurrent.futures import ThreadPoolExecutor
def stack(drums,knocks): # drums: height, radius, turn, shift x, shift y, tone; from the ground up
    L=[];names=[];z=-.1;gap=.045
    L.append('_core = cyl(.485,3.5,segs=6,z0=-.09) | mat("k",color=(0.40,0.5,0.5))')
    for k,(h,r,turn,x,y,tone) in enumerate(drums):
        last=k==len(drums)-1
        L.append(f'_d{k} = cyl({r},{h-(0 if last else gap):.3f},segs=6,z0=0) | bevel(all,.030) | rot(0,0,{turn}) | move({x},{y},{z:.3f}) | mat("d{k}",color=({tone},0.5,0.5))')
        names.append(f'_d{k}'); z+=h
    assert abs(z-3.6)<.002,z
    return '\n'.join(L)+'\nrock = _core'+''.join(f' | add({n})' for n in names)+''.join(f' | cut({c})' for c in knocks)
def knock(ang,z,s,tip): # a corner broken off at a drum's edge, nothing deeper
    a=math.radians(ang); return f'box({s},{s},{s}) | rot({tip},38,{ang}) | move({.66*math.cos(a):.3f},{.66*math.sin(a):.3f},{z})'
S={
'mono1':stack([(1.00,.640,0,0,0,.50),(.86,.600,5,.020,-.015,.44),(.72,.612,-4,-.025,.020,.56),(.62,.580,7,.015,.025,.48),(.50,.604,1,-.010,-.015,.53)],[knock(61,.90,.22,20),knock(182,2.48,.20,-25),knock(300,3.62,.24,12)]),
'mono2':stack([(1.18,.635,0,0,0,.46),(.98,.604,-6,-.022,.018,.55),(.86,.590,3,.026,.010,.49),(.68,.606,-3,-.012,-.022,.52)],[knock(118,1.08,.22,-18),knock(4,2.92,.20,24)]),
'mono3':stack([(.80,.645,0,0,0,.53),(.70,.608,6,.018,.022,.47),(.70,.596,-3,-.026,-.008,.55),(.56,.610,4,.020,-.020,.45),(.52,.584,-7,-.014,.020,.51),(.42,.600,0,.008,0,.48)],[knock(240,.70,.22,20),knock(66,2.10,.20,-20),knock(184,3.61,.22,16)])}
for n,t in S.items(): open(f'mono/{n}.sculta','w').write(t+'\n')
def run(n): return subprocess.run(["sculta","eval","--strict","--out",f"mono/{n}.glb","--render",f"mono/{n}.png","--view","iso",f"mono/{n}.sculta"],capture_output=True,text=True,timeout=50)
with ThreadPoolExecutor(3) as p:
    for n,r in zip(S,p.map(run,S)): print("##",n,r.returncode,(r.stdout+r.stderr)[:300].replace("\n"," "))
