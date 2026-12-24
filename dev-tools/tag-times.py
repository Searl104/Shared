#!/usr/bin/env python3
"""Write each album picture's time, as listed in show.html, into the picture as its date taken. The image data is untouched."""
import io, json, pathlib, re, struct
from PIL import Image
album = pathlib.Path(__file__).resolve().parent.parent / 'pictures/album'
times = json.loads(re.search(r'const T=(\[\[.*?\]\]);', (album / 'show.html').read_text())[1])
done = 0
for n, stage in enumerate(times, 1):
    names = json.loads((album / f'stage-{n}.json').read_text())
    assert len(names) == len(stage), f'stage {n}: {len(names)} pictures, {len(stage)} times'
    for name, when in zip(names, stage):
        f = album / name; raw = f.read_bytes(); w, h = Image.open(io.BytesIO(raw)).size
        stamp = when[:10].replace('-', ':') + ' ' + when[11:19]
        tags = Image.Exif(); tags[0x0132] = stamp
        tags.get_ifd(0x8769).update({0x9003: stamp, 0x9004: stamp, 0x9010: '+00:00', 0x9011: '+00:00', 0x9012: '+00:00'})  # times are UTC
        exif = tags.tobytes().removeprefix(b'Exif\0\0')
        chunks, at = [], 12
        while at < len(raw):
            size = struct.unpack('<I', raw[at + 4:at + 8])[0]; chunks.append((raw[at:at + 4], raw[at + 8:at + 8 + size])); at += 8 + size + size % 2
        flags = next((c[1][0] for c in chunks if c[0] == b'VP8X'), 0) | 8
        head = bytes([flags, 0, 0, 0]) + (w - 1).to_bytes(3, 'little') + (h - 1).to_bytes(3, 'little')
        chunks = [(b'VP8X', head)] + [c for c in chunks if c[0] not in (b'VP8X', b'EXIF')] + [(b'EXIF', exif)]
        body = b'WEBP' + b''.join(k + struct.pack('<I', len(d)) + d + b'\0' * (len(d) % 2) for k, d in chunks)
        f.write_bytes(b'RIFF' + struct.pack('<I', len(body)) + body); done += 1
print(done, 'pictures tagged')
