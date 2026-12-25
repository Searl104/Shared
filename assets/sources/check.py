#!/usr/bin/env python3
"""Pack the models and textures again, in a temporary copy, and confirm they are what the page carries.
Name scripts to check only those: check.py pack-dais.py grain.py"""
import pathlib, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
here = pathlib.Path(__file__).resolve().parent
page = ''.join((here.parent / 'data' / n).read_text() for n in ('packed-art.js', 'column-parts.js', 'bump.js', 'skins.js', 'plant-models.js', 'seats.js', 'shelter.js', 'casing.js'))
jobs = (('stones', 'pack-whole.py', 'rocks-whole.js'), ('stones', 'pack-parts.py', 'parts.js'), ('stones', 'pack-mono.py', 'mono.js'), ('stones', 'pack-seat.py', 'seat.js'),
        ('stones', 'pack-dais.py', 'dais.js'), ('shelter', 'pack.py', 'shelter.js'), ('casing', 'pack.py', 'casing.js'), ('stones', 'wrap.py', 'wrap.js'), ('textures', 'grain.py', 'grain.js'), ('textures', 'bump.py', 'bump.js'), ('plants', 'pack-skins.py', 'skins.js'), ('plants', 'pack-plants.js', 'plant-models.js'))
jobs = [j for j in jobs if not sys.argv[1:] or j[1] in sys.argv[1:]]
with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t) / 'assets/sources'; shutil.copytree(here, t)
    for need in ('engine/foliage/plant-maker.js', 'assets/plants/plants.js'): # pack-plants.js reads these from the project
        (t.parent.parent / need).parent.mkdir(parents=True, exist_ok=True); shutil.copy(here.parents[1] / need, t.parent.parent / need)
    # seat.py also sculpts, so its packing step is repeated here on the saved models
    seat = (t / 'stones/pack-mono.py').read_text().replace('for k in (1,2,3):', 'for k in (1,2):').replace('mono/mono{k}.glb', 'mono/seat{k}.glb').replace('P[q][1]<-.05', 'P[q][1]<-.08').replace("open('mono.js'", "open('seat.js'")
    (t / 'stones/pack-seat.py').write_text(seat)
    def pack(job):
        folder, script, made = job
        run = subprocess.run(['node' if script.endswith('.js') else sys.executable, script], cwd=t / folder, capture_output=True, text=True)
        if run.returncode: return [(script, 'failed: ' + run.stderr.strip()[-300:], False)]
        blobs = re.findall(r'"([^"]{400,})"', (t / folder / made).read_text())
        return [(script, f'{len(b)} characters', b in page) for b in blobs] or [(script, 'packed nothing', False)]
    with ThreadPoolExecutor(3) as pool: results = [r for part in pool.map(pack, jobs) for r in part]
for script, what, same in results: print(f'{script}: {what}', 'match' if same else 'DIFFER')
sys.exit(0 if results and all(r[2] for r in results) else 1)
