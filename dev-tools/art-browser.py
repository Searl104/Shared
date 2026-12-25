#!/usr/bin/env python3
"""List the project's models and textures for the art browser. Give a folder to also gather a copy that stands alone."""
import base64, json, pathlib, re, shutil, struct, sys
from PIL import Image
root = pathlib.Path(__file__).resolve().parent.parent; art = root / 'assets/sources'; page = root / 'dev-tools/art-browser'
NAMES = {  # path: name, group, what it is for. Anything not listed is still shown, under its file name.
    'parts/long1': ('Long body 1', 'Column kit', 'Stacks under any cap or body'), 'parts/long2': ('Long body 2', 'Column kit', 'Stacks under any cap or body'), 'parts/long3': ('Long body 3', 'Column kit', 'Stacks under any cap or body'), 'parts/long4': ('Long body 4', 'Column kit', 'Stacks under any cap or body'), 'parts/short1': ('Short body 1', 'Column kit', 'Stacks under any cap or body'), 'parts/short2': ('Short body 2', 'Column kit', 'Stacks under any cap or body'), 'parts/short3': ('Short body 3', 'Column kit', 'Stacks under any cap or body'), 'parts/cap01': ('Cap: flat', 'Column kit', 'A broken end; fits any body'), 'parts/cap02': ('Cap: gentle slant', 'Column kit', 'A broken end; fits any body'), 'parts/cap03': ('Cap: steep slant', 'Column kit', 'A broken end; fits any body'), 'parts/cap04': ('Cap: ball joint', 'Column kit', 'A broken end; fits any body'), 'parts/cap05': ('Cap: half gone', 'Column kit', 'A broken end; fits any body'), 'parts/cap06': ('Cap: lost corner', 'Column kit', 'A broken end; fits any body'), 'parts/cap07': ('Cap: ridge', 'Column kit', 'A broken end; fits any body'), 'parts/cap08': ('Cap: jagged point', 'Column kit', 'A broken end; fits any body'), 'parts/cap09': ('Cap: worn round', 'Column kit', 'A broken end; fits any body'), 'parts/cap10': ('Cap: ledge and slant', 'Column kit', 'A broken end; fits any body'), 
    'whole/tower': ('Tower', 'Column groups', 'A ready-made cluster for the placement tool'), 'whole/shed': ('Shed', 'Column groups', 'A ready-made cluster for the placement tool'),
    'whole/snapped': ('Snapped', 'Column groups', 'A ready-made cluster for the placement tool'), 'whole/twins': ('Twins', 'Column groups', 'A ready-made cluster for the placement tool'), 'whole/worn': ('Worn', 'Column groups', 'A ready-made cluster for the placement tool'),
    'rocks/chipped': ('Chipped', 'Single stones', 'One column with a broken edge'), 'rocks/length': ('Length', 'Single stones', 'A fallen length of column'), 'rocks/shard': ('Shard', 'Single stones', 'A small broken piece'), 'rocks/step': ('Step', 'Single stones', "One column of the shore's terraces"),
    'mono/mono1': ('Tall column 1', 'Carved columns', 'For the ring and the columns that rise'), 'mono/mono2': ('Tall column 2', 'Carved columns', 'For the ring and the columns that rise'), 'mono/mono3': ('Tall column 3', 'Carved columns', 'For the ring and the columns that rise'),
    'mono/seat1': ('Seat 1', 'Carved columns', 'A sitting stone by the baskets'), 'mono/seat2': ('Seat 2', 'Carved columns', 'A sitting stone by the baskets'),
    'dais/plinth': ('Lectern', 'Platform', 'Holds the book'), 'sources/casing': ('Casing of the book', 'Platform', 'Opens at sunrise, by the weight of a sinking stone'), 'sources/shelter': ('Shelter', 'Platform', 'The cover over the book, as it stands on the island'), 'shelter/shelter': ('Shelter in pieces', 'Earlier versions', 'Untextured; replaced by the shelter'), 'dais/first-cover': ('First cover', 'Earlier versions', 'Replaced by the shelter'), 'dais/cap1': ('Hollow cap', 'Platform', 'A platform stone that holds rain'), 'dais/cap2': ('Chipped cap', 'Platform', 'A platform stone with broken edges'), 'dais/cap3': ('Tilted cap', 'Platform', 'A platform stone that sheds rain')}
ORDER = ['Column kit', 'Column groups', 'Single stones', 'Carved columns', 'Platform', 'Other', 'Earlier versions']
MAPS = {'albedo_delit': 'Colour', 'normal': 'Bumps', 'ao': 'Crevice shade', 'height': 'Height'}
PACKED = {'BUMP': ('bump', 'Stone and sand bumps', 'Slopes that tilt the light: basalt across and down, then sand across and down'), 'GRAIN': ('grain', 'Stone and sand grain', 'Three greyscale swatches in one: basalt relief, sand relief and basalt face'), 'WRAP': ('lectern-wrap', 'Lectern wrap', 'Painted to fit the lectern'), 'CAPS': ('caps', 'Platform tops', 'Column tops, with their puddles below')}
models = []
for f in [*sorted((art / 'stones').glob('*/*.glb')), art / 'shelter/shelter.glb', art / 'casing/casing.glb']:
    key = f'sources/{f.stem}' if f.parent.parent == art else f'{f.parent.name}/{f.stem}'; b = f.read_bytes(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])
    draft = f.parent.name == 'rocks' and f'whole/{f.stem}' in NAMES
    name, group, use = (NAMES[f'whole/{f.stem}'][0] + ', joined', 'Earlier versions', 'Its columns joined into one shape; the island uses separate ones') if draft else NAMES.get(key, (f.stem.replace('-', ' ').capitalize(), 'Other', ''))
    recipe = f.with_suffix('.sculta')
    models.append(dict(id='model-' + key.replace('/', '-'), name=name, group=group, use=use, spread=f.parent.name == 'whole', file=str(f.relative_to(root)), bytes=len(b), recipe=str(recipe.relative_to(root)) if recipe.exists() else None,
        triangles=sum(j['accessors'][p.get('indices', p['attributes']['POSITION'])]['count'] // 3 for m in j['meshes'] for p in m['primitives'])))
models.sort(key=lambda m: (ORDER.index(m['group']), list(NAMES).index(m['id'][6:].replace('-', '/', 1)) if m['id'][6:].replace('-', '/', 1) in NAMES else 99))
textures = []
for const, (stem, name, use) in PACKED.items():  # as the island carries them
    raw = base64.b64decode(re.search(rf'const {const} = "data:image/webp;base64,([^"]+)"', ''.join((root / 'assets/data' / n).read_text() for n in ('packed-art.js', 'bump.js')))[1])
    f = art / f'textures/packed/{stem}.webp'; f.parent.mkdir(exist_ok=True); f.write_bytes(raw)
    textures.append(dict(id='texture-' + stem, name=name, group='On the island', use=use, tiles=False, maps=[dict(name='Picture', file=str(f.relative_to(root)), bytes=len(raw), size=Image.open(f).size)]))
for d in sorted((art / 'textures/maps').iterdir()):
    maps = [dict(name=MAPS.get(f.stem, f.stem.replace('_', ' ').capitalize()), file=str(f.relative_to(root)), bytes=f.stat().st_size, size=Image.open(f).size, wrap=f.stem == 'albedo_delit') for f in sorted(d.glob('*.png'), key=lambda f: list(MAPS).index(f.stem) if f.stem in MAPS else 9)]
    textures.append(dict(id='texture-' + d.name.replace('_', '-'), name=d.name.replace('_', ' ').capitalize(), group='Source materials', use='Repeats without a seam', tiles=True, maps=maps))
(page / 'catalogue.json').write_text('{"models": [\n' + ',\n'.join(map(json.dumps, models)) + '\n],\n"textures": [\n' + ',\n'.join(map(json.dumps, textures)) + '\n]}\n')
print(len(models), 'models,', sum(len(t['maps']) for t in textures), 'pictures in', len(textures), 'textures')
if sys.argv[1:]:
    out = pathlib.Path(sys.argv[1]); shutil.copytree(page, out, dirs_exist_ok=True); (out / 'index.html').write_text((page / 'index.html').read_text().replace('../../', './'))
    for f in ['island/three/three.module.js', 'island/three/three.core.js', 'fonts/fonts.css', *(str(p.relative_to(root)) for p in (root / 'fonts').glob('*.woff2')), *(m[k] for m in models for k in ('file', 'recipe') if m[k]), *(m['file'] for t in textures for m in t['maps'])]:
        (out / f).parent.mkdir(parents=True, exist_ok=True); shutil.copy(root / f, out / f)
