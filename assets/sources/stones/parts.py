# The kit for natural columns: long and short bodies, and the broken ends that cap them. Any cap sits on any body, and bodies on each other,
# because every joint is the same true hexagon (as wide as the shore's columns). No line shows where they meet: the rock's texture runs straight across, so nothing here may mark a joint. A body hangs down from z=0; a cap stands up from it.
import math, subprocess
from concurrent.futures import ThreadPoolExecutor
R=0.205; A=R*math.cos(math.pi/6)
def at(turn,far): a=math.radians(turn); return f"{far*math.cos(a):.4f},{far*math.sin(a):.4f}"
def flake(face,z,tall,wide=.16,deep=.012):
    tip=-math.degrees(math.atan(2.1*deep/tall)) # deepest at the top and fading out below, so there is no ledge for moss to draw a line on
    return f" | cut(box(0.1,{wide},{tall}) | rot(0,{tip},0) | move({A+.05-deep:.4f},0,{z}) | rot(0,0,{30+60*face}))" # a skin of stone gone from one face
def knock(corner,z,bite,tip=34,s=.22): return f" | cut(box({s},{s},{s}) | rot(0,{tip},0) | move({R+s*.62-bite:.4f},0,{z}) | rot(0,0,{60*corner}))"                   # an edge chipped
def slant(tilt,turn,z): return f" | cut(box(2,2,1,at=(0,0,0.5)) | rot(0,{tilt},0) | rot(0,0,{turn}) | move(0,0,{z}))"
body=lambda L,*c: f"cyl({R},{L},segs=6,z0={-L})"+"".join(c)
cap=lambda h,*c: f"cyl({R},{h},segs=6,z0=0)"+"".join(c)
LONG,SHORT=.95,.42
PARTS={
'long1':body(LONG),
'long2':body(LONG,knock(1,-.30,.050),flake(3,-.62,.30)),
'long3':body(LONG,flake(0,-.40,.52,.15,.014)),
'long4':body(LONG,knock(4,-.345,.055,28),knock(2,-.72,.040)),
'short1':body(SHORT),
'short2':body(SHORT,knock(0,-.21,.050)),
'short3':body(SHORT,flake(2,-.20,.24)),
'cap01':cap(.16," | bevel(top_rim,0.014)"),                               # broken flat
'cap02':cap(.34,slant(13,20,.24)),                                        # a gentle slant
'cap03':cap(.52,slant(31,75,.30)),                                        # a steep one
'cap04':cap(.24,*[slant(13,30+60*k,.222) for k in range(6)]),             # the ball of an old joint
'cap05':cap(.36," | cut(box(0.5,0.6,0.5,at=(0.27,0,0.42)) | rot(0,4,30))",slant(5,200,.34)),  # half of it gone, a step down
'cap06':cap(.30,knock(2,.30,.17,40,.34),slant(4,10,.28)),                 # one corner lost
'cap07':cap(.38,slant(24,0,.31),slant(19,170,.30)),                       # a ridge
'cap08':cap(.46,slant(27,40,.30),slant(22,165,.32),slant(30,285,.33)),    # a jagged point
'cap09':cap(.13," | bevel(top_rim,0.045)"),                               # worn round
'cap10':cap(.42," | cut(box(0.5,0.6,0.5,at=(0.33,0,0.36)) | rot(0,6,90))",slant(17,250,.33)), # a ledge and a slant
}
if __name__=='__main__':
    for n,t in PARTS.items(): open(f'parts/{n}.sculta','w').write('rock = '+t+' | mat("c1", color=(0.5,0.5,0.5))\n')
    def run(n): return subprocess.run(["sculta","eval","--strict","--out",f"parts/{n}.glb",f"parts/{n}.sculta"],capture_output=True,text=True,timeout=50)
    with ThreadPoolExecutor(4) as p:
        for n,r in zip(PARTS,p.map(run,PARTS)): print("##",n,r.returncode,(r.stdout+r.stderr)[:260].replace("\n"," "))
