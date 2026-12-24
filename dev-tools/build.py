#!/usr/bin/env python3
"""Join the files in manifest.txt into island/index.html. With --check, only compare."""
import pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
names = (root / 'dev-tools/manifest.txt').read_text().split()
page = b''.join((root / n).read_bytes() for n in names)
target = root / 'island/index.html'
if '--check' in sys.argv:
    if target.read_bytes() != page:
        sys.exit('island/index.html does not match its sources: run python3 dev-tools/build.py')
    print('island/index.html matches its sources')
else:
    target.write_bytes(page)
    print(f'wrote island/index.html from {len(names)} files')
