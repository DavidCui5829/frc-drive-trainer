"""Build the simulator from src/sim_src.html + assets/.

Outputs (all in dist/):
  index.html        one self-contained file (every model embedded as base64). Double-click to run, or share it.
  standalone.html   the same page without the <html>/<head> wrapper (what gets published as a claude.ai artifact).
  vercel/           index.html that loads assets/ as separate cached files, plus vercel.json. Deploy this folder.
"""
import base64, json, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src', 'sim_src.html')
A = os.path.join(ROOT, 'assets')
DIST = os.path.join(ROOT, 'dist')

# key the page asks for -> (file in assets/, mime type)
FILES = {
    'field':     ('field_m.glb',   'model/gltf-binary'),  # field elements + perimeter, visual only
    'fieldmap':  ('fieldmap.png',  'image/png'),          # 2 cm collision grid: R,G = lowest obstacle (mm), B = bump height (mm)
    'mk5n_base': ('mk5n_base.glb', 'model/gltf-binary'),  # bare MK5n drive base
    'mk5n_mods': ('mk5n_mods.glb', 'model/gltf-binary'),  # MK5n modules with Krakens (steer parts are separate nodes)
    'r9995':     ('r9995.glb',     'model/gltf-binary'),  # team 9995 robot (comp_0 turret, comp_1 slide intake)
    'r5829':     ('r5829.glb',     'model/gltf-binary'),  # team 5829 robot (comp_0 hood, comp_1 slapdown, comp_2 hopper)
}

src = open(SRC, encoding='utf-8').read()
assert src.count('window.ASSETS=__ASSETS__;') == 1

# fuel layout + AprilTags come from the field build (field_m.json); convert CAD (centre origin) to field coords
fj = json.load(open(os.path.join(A, 'field_m.json')))
fuel = [[round(8.27 + p[0], 3), round(4.035 - p[1], 3)] for p in fj['fuel']]
tags = [{'id': t['id'], 'c': [round(v, 4) for v in t['c']], 'ext': [round(v, 4) for v in t['ext']], 'thin': t['thin']} for t in fj['tags']]
fielddata = 'window.FIELDDATA=' + json.dumps({'fuel': fuel, 'tags': tags}, separators=(',', ':')) + ';'

def wrap(page):
    i = page.index('</style>') + len('</style>')
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
            + page[:i] + '\n</head><body>\n' + page[i:] + '\n</body></html>\n')

os.makedirs(DIST, exist_ok=True)
emb = {k: 'data:' + mt + ';base64,' + base64.b64encode(open(os.path.join(A, f), 'rb').read()).decode() for k, (f, mt) in FILES.items()}
art = src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(emb) + ';' + fielddata)
open(os.path.join(DIST, 'standalone.html'), 'w', encoding='utf-8').write(art)
open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(wrap(art))

vd = os.path.join(DIST, 'vercel')
os.makedirs(os.path.join(vd, 'assets'), exist_ok=True)
for k, (f, mt) in FILES.items():
    shutil.copy(os.path.join(A, f), os.path.join(vd, 'assets', f))
shutil.copy(os.path.join(ROOT, 'deploy', 'vercel.json'), os.path.join(vd, 'vercel.json'))
urls = {k: 'assets/' + f for k, (f, mt) in FILES.items()}
open(os.path.join(vd, 'index.html'), 'w', encoding='utf-8').write(wrap(src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(urls) + ';' + fielddata)))
print('dist/index.html', os.path.getsize(os.path.join(DIST, 'index.html')), 'bytes; dist/vercel/index.html', os.path.getsize(os.path.join(vd, 'index.html')), 'bytes')
