"""Writes the placed things from the page's database into the source files, then rebuilds the page.
python3 dev-tools/save-shapes.py FILE     FILE: the documents of the collection "builds", one JSON object a line, { id, data }.
The database is only read. A recipe known only to the source files stays there. Things taken away stay in assets/data/placed-objects.json as "gone", and are left out of assets/world/recipes.js."""
import json, re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
EASE = {'x': 0, 'y': 0, 'z': 0, 'turn': 0, 'size': 1}


def tidy(recipe):
    """Leave out of the hand moves whatever they did not change."""
    if 'shift' not in recipe: return recipe
    moves = {n: {k: round(v, 3) for k, v in one.items() if v != EASE.get(k)} for n, one in sorted(recipe['shift'].items(), key=lambda q: int(q[0]))}
    return {**recipe, 'shift': {n: one for n, one in moves.items() if one}}


found = {}
for line in open(sys.argv[1], encoding='utf-8'):
    try: one = json.loads(line)
    except ValueError: continue
    if isinstance(one, dict) and isinstance(one.get('id'), str) and isinstance(one.get('data'), dict): found[one['id']] = tidy(one['data'])
if not {'plinth', 'book'} <= set(found): sys.exit('That is not the whole collection, so nothing was written.')
write = lambda v: json.dumps(v, ensure_ascii=False)

store = ROOT / 'assets/data/placed-objects.json'; whole = json.loads(store.read_text()); before = whole['builds']
kept = {k: v for k, v in before.items() if k not in found and 'mark' not in v} # known only here, so it stays
whole['builds'] = dict(sorted({**kept, **found}.items()))
store.write_text('{\n' + ',\n'.join(f'{write(name)}: {{\n' + ',\n'.join(f'  {write(k)}: {write(v)}' for k, v in part.items()) + '\n}' for name, part in whole.items()) + '\n}\n')

page = ROOT / 'assets/world/recipes.js'; text = page.read_text(); start = text.index('const RECIPES = [\n') + len('const RECIPES = [\n'); end = text.index('\n];', start)
shown = {k: v for k, v in sorted(found.items()) if not any(v.get(q) for q in ('gone', 'preview', 'mark', 'run'))}
page.write_text(text[:start] + ',\n'.join('  ' + write({'id': k, **v}) for k, v in shown.items()) + ',' + text[end:])
print('changed:', ', '.join(k for k in sorted({*before, *found}) if before.get(k) != whole['builds'].get(k)) or 'nothing')
subprocess.run([sys.executable, str(ROOT / 'dev-tools/build.py')], check=True)
