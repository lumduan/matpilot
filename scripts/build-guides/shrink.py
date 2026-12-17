#!/usr/bin/env python3
"""Makes BrickLink Studio's exported building guide small enough for the site: Studio's PDF export holds
one JPEG per page (2x: 3368 x 2384 px for A4 landscape, about 290 dpi). This keeps the pages and their
order and re-encodes each at WIDTH px (about 205 dpi on A4 at 2400) with JPEG QUALITY, into a new PDF of
the same page size. Uses only Pillow.

    shrink.py STUDIO.pdf OUT.pdf [--width 2400] [--quality 82]
"""
import argparse
import io
import re
import sys
import zlib

from PIL import Image

OBJ = re.compile(rb'(\d+)\s+0\s+obj\b(.*?)\bendobj', re.S)


def objects(data):
    out = {}
    for m in OBJ.finditer(data):
        out[int(m.group(1))] = m.group(2)
    return out


def ref(d, key):
    m = re.search(rb'/' + key + rb'\s+(\d+)\s+0\s+R', d)
    return int(m.group(1)) if m else None


def stream_of(body):
    m = re.search(rb'stream\r?\n(.*)\r?\nendstream', body, re.S)
    data = m.group(1)
    if b'/FlateDecode' in body.split(b'stream', 1)[0]:
        data = zlib.decompress(data)
    return data


def pages_in_order(objs):
    root = next(n for n, b in objs.items() if re.search(rb'/Type\s*/Catalog', b))
    out = []

    def walk(n):
        b = objs[n]
        if re.search(rb'/Type\s*/Pages', b):
            kids = re.search(rb'/Kids\s*\[(.*?)\]', b, re.S).group(1)
            for k in re.findall(rb'(\d+)\s+0\s+R', kids):
                walk(int(k))
        else:
            out.append(n)

    walk(ref(objs[root], b'Pages'))
    return out


def page_image(objs, page):
    body = objs[page]
    res = re.search(rb'/Resources\s*(\d+)\s+0\s+R', body)
    res_body = objs[int(res.group(1))] if res else body
    xo = re.search(rb'/XObject\s*(\d+)\s+0\s+R', res_body)
    xo_body = objs[int(xo.group(1))] if xo else res_body.split(b'/XObject', 1)[1]
    refs = [int(n) for n in re.findall(rb'/\w+\s+(\d+)\s+0\s+R', xo_body)]
    images = [n for n in refs if re.search(rb'/Subtype\s*/Image', objs[n].split(b'stream', 1)[0])]
    if len(images) != 1:
        raise SystemExit(f'page object {page}: {len(images)} images, expected 1')
    return stream_of(objs[images[0]])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--width', type=int, default=2400)
    ap.add_argument('--quality', type=int, default=82)
    a = ap.parse_args()
    data = open(a.src, 'rb').read()
    objs = objects(data)
    pages = pages_in_order(objs)
    box = re.search(rb'/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]', data)
    width_pt = float(box.group(1))
    shots = []
    for p in pages:
        im = Image.open(io.BytesIO(page_image(objs, p))).convert('RGB')
        h = round(im.height * a.width / im.width)
        shots.append(im.resize((a.width, h), Image.LANCZOS))
    dpi = a.width / width_pt * 72
    shots[0].save(a.out, save_all=True, append_images=shots[1:], resolution=dpi, quality=a.quality,
                  title='MatPilot claw robot: building guide', author='MatPilot')
    print(f'{len(shots)} pages, {a.width} px wide ({dpi:.0f} dpi), quality {a.quality}')


if __name__ == '__main__':
    sys.exit(main())
