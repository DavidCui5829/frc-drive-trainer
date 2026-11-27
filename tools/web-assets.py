#!/usr/bin/env python3
"""Web copies of the site's fonts and menu pictures (2026-11-27), made from the masters in assets/ and committed beside them:

  assets/*.ttf (Poppins, Inter)                  -> assets/*.woff2  lossless font compression (the same glyphs; WOFF2
                                                                    drops only the digital signature table, which
                                                                    browsers ignore)
  assets/menu-field.png, home-robot-{5829,9128}.png -> *.webp       lossless WebP, pixel for pixel the PNG

build.py ships the WOFF2 fonts and both picture formats (the page offers the WebP first, the PNG to browsers without WebP).
The site's build machines (Cloudflare, Vercel) need neither tool: run this after changing a master, then commit the outputs.
Needs: pip install fonttools brotli pillow                                   python3 tools/web-assets.py [--check]
--check: report outputs that are missing or older than their master, change nothing (exit 1 if any)."""
import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'assets')
FONTS = ['poppins-regular.ttf', 'poppins-medium.ttf', 'poppins-semibold.ttf', 'poppins-bold.ttf', 'inter.ttf']
PICTURES = ['menu-field.png', 'home-robot-5829.png', 'home-robot-9128.png']


def out_of(name):
    return os.path.join(A, os.path.splitext(name)[0] + ('.woff2' if name.endswith('.ttf') else '.webp'))


def stale(name):
    src, dst = os.path.join(A, name), out_of(name)
    return not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src)


if '--check' in sys.argv:
    bad = [n for n in FONTS + PICTURES if stale(n)]
    print('stale or missing:', ', '.join(os.path.basename(out_of(n)) for n in bad) if bad else 'none')
    sys.exit(1 if bad else 0)

from fontTools.ttLib import TTFont
from PIL import Image, ImageChops

for name in FONTS:
    font = TTFont(os.path.join(A, name))
    font.flavor = 'woff2'
    font.save(out_of(name))
    print(f'{name}: {os.path.getsize(os.path.join(A, name)) // 1024} KB -> {os.path.getsize(out_of(name)) // 1024} KB')
for name in PICTURES:
    im = Image.open(os.path.join(A, name)).convert('RGBA')
    im.save(out_of(name), 'WEBP', lossless=True, quality=100, method=6)
    back = Image.open(out_of(name)).convert('RGBA')
    assert ImageChops.difference(im, back).getbbox() is None, name + ': the WebP is not pixel for pixel the PNG'
    print(f'{name}: {os.path.getsize(os.path.join(A, name)) // 1024} KB -> {os.path.getsize(out_of(name)) // 1024} KB (lossless)')
