# The same columns, but each kept whole: they are stood 6 apart so nothing is joined, and moved back when packed.
import re,subprocess
from concurrent.futures import ThreadPoolExecutor
names=["tower","shed","snapped","twins","worn"]
for n in names:
    L=open(f"rocks/{n}.sculta").read().strip().split("\n"); cols=[l.split(" ",1)[0] for l in L[:-1]]
    assert L[-1].startswith("rock = ") and len(cols)==len(re.findall(r"_a\d+",L[-1])),n
    L[-1]="rock = "+" | add(".join(f"{c}" if k==0 else f"{c} | move({6*k},0,0))" for k,c in enumerate(cols))
    open(f"whole/{n}.sculta","w").write("\n".join(L)+"\n")
def run(n): return subprocess.run(["sculta","eval","--strict","--out",f"whole/{n}.glb",f"whole/{n}.sculta"],capture_output=True,text=True,timeout=55)
with ThreadPoolExecutor(3) as p:
    for n,r in zip(names,p.map(run,names)): print("##",n,r.returncode,(r.stdout+r.stderr)[:200].replace("\n"," "))
