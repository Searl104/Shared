# Two seats cut from slices of basalt pillar. 1 unit = the pillar's size across the flats, roughly.
import subprocess
S={
'seat1':'_d = cyl(.590,.62,segs=6,z0=-.10) | bevel(all,.035) | rot(0,0,8) | mat("d",color=(0.50,0.5,0.5))\nrock = _d | cut(sphere(1.15,segs=24,rings=20,at=(.02,-.03,1.595))) | cut(box(.26,.26,.26) | rot(20,38,68) | move(.24,.60,.50)) | cut(box(.05,.03,.5) | rot(6,0,-52) | move(.33,-.42,.30))',
'seat2':'_d = cyl(.590,1.16,segs=6,z0=-.10) | bevel(all,.035) | rot(0,0,-5) | mat("d",color=(0.47,0.5,0.5))\nrock = _d | cut(box(1.6,1.2,.9) | rot(-9,0,3) | move(0,.42,.91)) | cut(sphere(.95,segs=24,rings=20,at=(0,.10,1.345))) | cut(box(.9,.9,.3) | rot(4,-13,0) | move(.10,-.40,1.17)) | cut(box(.24,.24,.24) | rot(20,38,10) | move(.62,.10,.44))'}
for n,t in S.items():
    open(f'mono/{n}.sculta','w').write(t+'\n')
    r=subprocess.run(["sculta","eval","--strict","--out",f"mono/{n}.glb","--render",f"mono/{n}.png","--view","quad",f"mono/{n}.sculta"],capture_output=True,text=True,timeout=40); print(n,r.returncode,(r.stdout+r.stderr)[:350])
t=open('pack-mono.py').read()
t=t.replace("for k in (1,2,3):","for k in (1,2):").replace("mono/mono{k}.glb","mono/seat{k}.glb").replace("P[q][1]<-.05","P[q][1]<-.08").replace("open('mono.js'","open('seat.js'").replace("const MONO = %s; // three tall columns, sculpted in Sculta\\nconst MONO_DATA","const SEATS = %s; // two seats cut from slices of pillar, sculpted in Sculta\\nconst SEAT_DATA")
exec(t)
