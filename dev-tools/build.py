#!/usr/bin/env python3
"""Join the files in manifest.txt into island/index.html. With --check, only compare.
With --live FILE, write the copy that runs on Claude: placed objects come from its database, three.js from a CDN."""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
names = (root / 'dev-tools/manifest.txt').read_text().split()

def part(name):
    if not name.startswith('kit:'):
        return (root / name).read_bytes()
    # Modules shared with the test room, wrapped in one function that hands back what they export.
    text = ''.join((root / n).read_text() for n in name[4:].split('+'))
    text = re.sub(r"^import .*\n", '', text, flags=re.M)
    out = re.findall(r"^export (?:const|function) (\w+)", text, flags=re.M)
    text = re.sub(r"^export ", '', text, flags=re.M)
    return f"/* Made by dev-tools/build.py from {name[4:]} */\nfunction soundKit() {{\n{text}\nreturn {{ {', '.join(out)} }};\n}}\n".encode()

page = b''.join(part(n) for n in names)
target = root / 'island/index.html'
if '--live' in sys.argv:
    text = page.decode()
    text, a = re.subn(r"const RECIPES = \[\n.*?\n\];", "const RECIPES = [];", text, flags=re.S)
    text, b = re.subn(r"\./three/three\.module\.js", "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js", text)
    assert a == b == 1
    pathlib.Path(sys.argv[sys.argv.index('--live') + 1]).write_text(text)
elif '--check' in sys.argv:
    if target.read_bytes() != page:
        sys.exit('island/index.html does not match its sources: run python3 dev-tools/build.py')
    print('island/index.html matches its sources')
else:
    target.write_bytes(page)
    print(f'wrote island/index.html from {len(names)} files')
