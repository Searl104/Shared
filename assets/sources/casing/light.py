# The same design with straight-cut teeth and rounds of few sides, for the page: light.py FROM TO (two folders of parts). Export the result as STL for make.py.
import math, pathlib, re, sys
src, to = map(pathlib.Path, sys.argv[1:3]); to.mkdir(parents=True, exist_ok=True)
def poly(points): return 'polygon([' + ', '.join(f'[{x:.2f} mm, {y:.2f} mm]' for x, y in points) + '])'
def round_(m): # as many sides as its size deserves
    unit, size = m[1], float(m[2]); r = size / 2 if unit == 'd' else size; cx, cy = (float(m[3] or 0), float(m[4] or 0)); n = 8 if r < 11 else 10 if r < 30 else 12 if r < 45 else 16 if r < 80 else 30
    out = r / math.cos(math.pi / n) ** 0.5; return poly([(cx + out * math.cos((k + 0.5) * 2 * math.pi / n), cy + out * math.sin((k + 0.5) * 2 * math.pi / n)) for k in range(n)])
def teeth(n, first): # straight flanks between the root and the tip
    r = n * 5; foot = min(13, math.pi * (r - 12.5) / n - 2); pts = []
    for k in range(n):
        a = first + 2 * math.pi * k / n
        for off, rad in ((-foot, r - 12.5), (-2.8, r + 9.6), (2.8, r + 9.6), (foot, r - 12.5)): pts.append((rad * math.cos(a + off / rad), rad * math.sin(a + off / rad)))
    return poly(pts)
for f in src.glob('*.txt'):
    s = f.read_text(); s = re.sub(r'gear\(teeth,[^)]*\)', lambda m: teeth(40, 0), s); s = re.sub(r'gear\(pinion_teeth,[^)]*\)', lambda m: teeth(16, math.radians(11.25)), s)
    s = re.sub(r'circle\((d|r): ([\d.]+) mm(?:, center: \[(-?[\d.]+)(?: mm)?, (-?[\d.]+)(?: mm)?\])?\)', round_, s); s = re.sub(r', corner: [\d.]+ mm', '', s)
    s = re.sub(r'^  (shaft_ends|rivet_rims|groove|groove_b) = .*$', '', s, flags=re.M); s = re.sub(r'^  sketch groove(_b)?_plan .*$', '', s, flags=re.M); (to / f.name).write_text(s)
