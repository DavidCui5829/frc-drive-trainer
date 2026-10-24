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
DIST = os.environ.get('DIST') or os.path.join(ROOT, 'dist')

# key the page asks for -> (file in assets/, mime type)
FILES = {
    'field':     ('field_m.glb',   'model/gltf-binary'),  # field elements + perimeter, visual only
    'fieldmap':  ('fieldmap.png',  'image/png'),          # 2 cm collision grid: R,G = lowest obstacle (mm), B = bump height (mm)
    'fieldtop':  ('fieldtop.png',  'image/png'),          # same grid: highest obstacle surface (cm), for fuel in the air
    'carpet':    ('carpet.jpg',    'image/jpeg'),         # loop-pile field carpet, seamless 512 px tile (~16 cm), from a photo
    'carpet_n':  ('carpet_n.jpg',  'image/jpeg'),         # its normal map
    'mk5n_base': ('mk5n_base.glb', 'model/gltf-binary'),  # bare MK5n drive base
    'mk5n_mods': ('mk5n_mods.glb', 'model/gltf-binary'),  # MK5n modules with Krakens (steer parts are separate nodes)
    'r9995':     ('r9995.glb',     'model/gltf-binary'),  # team 9995 robot (comp_0 turret, comp_1 slide intake)
    'r5829':     ('r5829.glb',     'model/gltf-binary'),  # team 5829 robot (comp_0 hood, comp_1 slapdown, comp_2 hopper)
    'r9995_x':   ('r9995_x.glb',   'model/gltf-binary'),  # 9995 add-on: hopper floor rollers + belts (black), robot frame
    'r5829_x':   ('r5829_x.glb',   'model/gltf-binary'),  # 5829 add-on: indexer belts + pulleys toward the shooter (black)
    # match audio (FRC field sounds supplied by the team)
    'a_start':   ('audio/start.mp3',        'audio/mpeg'),    # match start
    'a_end':     ('audio/end.mp3',          'audio/mpeg'),    # end of auto, end of match
    'a_resume':  ('audio/resume.mp3',       'audio/mpeg'),    # teleop resumes after auto
    'a_shift':   ('audio/shift_change.mp3', 'audio/mpeg'),    # every hub shift change
    'a_warning': ('audio/warning.mp3',      'audio/mpeg'),    # end game, 30 s left
    'a_result':  ('audio/match_result.mp3', 'audio/mpeg'),    # right before the results screen
}

# optional: team logo (favicon, loader, menu) when assets/logo.png exists
if os.path.exists(os.path.join(A, 'logo.png')):
    FILES['logo'] = ('logo.png', 'image/png')
# optional: head textures for the teammates on the sidelines (pipeline/make_faces.py)
if os.path.exists(os.path.join(A, 'faces.jpg')):
    FILES['faces'] = ('faces.jpg', 'image/jpeg')

# imported robots (pipeline/import_robot.mjs): robots/<key>/profile.json, plus robots/<key>/model.glb when it was built.
# They join the robot menu through src/robot_import.js; ROBOTS_DIR points somewhere else (the tests use a temp folder).
RD = os.environ.get('ROBOTS_DIR') or os.path.join(ROOT, 'robots')
SRC_OF = {}  # asset file -> where it really is, for files outside assets/
extra = {}
for d in sorted(os.listdir(RD)) if os.path.isdir(RD) else []:
    pf = os.path.join(RD, d, 'profile.json')
    if not os.path.exists(pf):
        continue
    j = json.load(open(pf, encoding='utf-8'))
    extra[j['key']] = dict(j['profile'], _info=j['info'])
    if j.get('model'):
        f = 'robots/' + j['key'] + '.glb'
        FILES[j['profile']['model']] = (f, 'model/gltf-binary')
        SRC_OF[f] = os.path.join(RD, d, j['model']['file'])
src_of = lambda f: SRC_OF.get(f) or os.path.join(A, f)

src = open(SRC, encoding='utf-8').read()
assert src.count('window.ASSETS=__ASSETS__;') == 1

# fuel layout + AprilTags come from the field build (field_m.json); convert CAD (centre origin) to field coords
fj = json.load(open(os.path.join(A, 'field_m.json')))
fuel = [[round(8.27 + p[0], 3), round(4.035 - p[1], 3)] for p in fj['fuel']]
tags = [{'id': t['id'], 'c': [round(v, 4) for v in t['c']], 'ext': [round(v, 4) for v in t['ext']], 'thin': t['thin']} for t in fj['tags']]
fielddata = 'window.FIELDDATA=' + json.dumps({'fuel': fuel, 'tags': tags}, separators=(',', ':')) + ';'
fielddata += 'window.ROBOTS_EXTRA=' + json.dumps(extra, separators=(',', ':')) + ';' + open(os.path.join(ROOT, 'src', 'robot_import.js'), encoding='utf-8').read()

def wrap(page):
    i = page.index('</style>') + len('</style>')
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
            + page[:i] + '\n</head><body>\n' + page[i:] + '\n</body></html>\n')

os.makedirs(DIST, exist_ok=True)
emb = {k: 'data:' + mt + ';base64,' + base64.b64encode(open(src_of(f), 'rb').read()).decode() for k, (f, mt) in FILES.items()}
art = src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(emb) + ';' + fielddata)
open(os.path.join(DIST, 'standalone.html'), 'w', encoding='utf-8').write(art)
open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(wrap(art))

vd = os.path.join(DIST, 'vercel')
os.makedirs(os.path.join(vd, 'assets'), exist_ok=True)
for k, (f, mt) in FILES.items():
    os.makedirs(os.path.dirname(os.path.join(vd, 'assets', f)), exist_ok=True)
    shutil.copy(src_of(f), os.path.join(vd, 'assets', f))
shutil.copy(os.path.join(ROOT, 'deploy', 'vercel.json'), os.path.join(vd, 'vercel.json'))
# leaderboard API (Vercel function + Blob store) next to the static page
shutil.copy(os.path.join(ROOT, 'deploy', 'package.json'), os.path.join(vd, 'package.json'))
os.makedirs(os.path.join(vd, 'api'), exist_ok=True)
shutil.copy(os.path.join(ROOT, 'deploy', 'api', 'lb.js'), os.path.join(vd, 'api', 'lb.js'))
urls = {k: 'assets/' + f for k, (f, mt) in FILES.items()}
open(os.path.join(vd, 'index.html'), 'w', encoding='utf-8').write(wrap(src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(urls) + ';' + fielddata)))
print('imported robots:', ', '.join(extra) or 'none')
print('dist/index.html', os.path.getsize(os.path.join(DIST, 'index.html')), 'bytes; dist/vercel/index.html', os.path.getsize(os.path.join(vd, 'index.html')), 'bytes')
