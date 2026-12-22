"""Build the simulator from src/sim_src.html + assets/.

Outputs (all in dist/):
  index.html        one self-contained file (every model embedded as base64). Double-click to run, or share it.
  standalone.html   the same page without the <html>/<head> wrapper (what gets published as a claude.ai artifact).
  vercel/           index.html that loads assets/ as separate cached files, plus vercel.json. Deploy this folder.
  vercel-cf/        the same page for Vercel with /api and /admin forwarded to the Cloudflare Worker (no Vercel storage).
"""
import base64, json, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src', 'sim_src.html')
A = os.path.join(ROOT, 'assets')
DIST = os.environ.get('DIST') or os.path.join(ROOT, 'dist')

# key the page asks for -> (file in assets/, mime type)
FILES = {
    'robot_optimizer': ('robot_optimizer.js', 'application/javascript'),
    'robot_processor': ('robot_processor.js', 'application/javascript'),
    'robot_encoder': ('robot_encoder.js', 'application/javascript'),
    'robot_encoder_wasm': ('robot_encoder.wasm', 'application/wasm'),
    'robot_optimizer_license': ('robot_optimizer.LICENSE.txt', 'text/plain'),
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
    # contact fields of the built-in robots' parts (model + add-on), made by pipeline/robot_contacts.mjs: fuel collides with them
    'r9995_ri':  ('r9995_ri.bin',  'application/octet-stream'),
    'r5829_ri':  ('r5829_ri.bin',  'application/octet-stream'),
    # Draco decoder for compressed community / draft robot models (three r128 copies, identical to the jsdelivr files): served
    # with the site so a slow or filtered CDN cannot stop those models (and their previews) from loading
    'draco_loader':  ('draco/DRACOLoader.js',        'application/javascript'),
    'draco_wrapper': ('draco/draco_wasm_wrapper.js', 'application/javascript'),
    'draco_wasm':    ('draco/draco_decoder.wasm',    'application/wasm'),
    # match audio (FRC field sounds supplied by the team)
    'a_start':   ('audio/start.mp3',        'audio/mpeg'),    # match start
    'a_end':     ('audio/end.mp3',          'audio/mpeg'),    # end of auto, end of match
    'a_resume':  ('audio/resume.mp3',       'audio/mpeg'),    # teleop resumes after auto
    'a_shift':   ('audio/shift_change.mp3', 'audio/mpeg'),    # every hub shift change
    'a_warning': ('audio/warning.mp3',      'audio/mpeg'),    # end game, 30 s left
    'a_result':  ('audio/match_result.mp3', 'audio/mpeg'),    # right before the results screen
}

# every other game's official CAD field (pipeline/build_game_field.mjs, docs/GAME_MODES.md): assets/<id>_field.glb, its
# collision maps <id>_fieldmap.png + <id>_fieldtop.png and <id>_field.json (tags, game-piece spots), found by name, so a new
# game needs no edit here. The page asks for them by the keys its game declares (field:{model:'<id>_field', ...}).
GAME_FIELDS = sorted(f[:-len('_field.json')] for f in os.listdir(A) if f.endswith('_field.json'))
for _g in GAME_FIELDS:
    FILES[_g + '_field'] = (_g + '_field.glb', 'model/gltf-binary')
    FILES[_g + '_fieldmap'] = (_g + '_fieldmap.png', 'image/png')
    if os.path.exists(os.path.join(A, _g + '_fieldtop.png')): FILES[_g + '_fieldtop'] = (_g + '_fieldtop.png', 'image/png')
# optional: team logo (favicon, loader, menu) when assets/logo.png exists
if os.path.exists(os.path.join(A, 'logo.png')):
    # Use the authentic green/gold artwork supplied by AwtyBots.
    FILES['logo'] = ('logo.png', 'image/png')
# fonts as WOFF2: the TTFs losslessly compressed (tools/web-assets.py; the same glyphs, about a third of the bytes). Every
# browser that runs the site reads WOFF2. The TTF masters stay in assets/ for the tools and tests that embed them.
FILES['menu_font'] = ('poppins-regular.woff2', 'font/woff2')
FILES['menu_font_medium'] = ('poppins-medium.woff2', 'font/woff2')
FILES['menu_font_semibold'] = ('poppins-semibold.woff2', 'font/woff2')
FILES['menu_font_bold'] = ('poppins-bold.woff2', 'font/woff2')
FILES['menu_font_license'] = ('poppins-OFL.txt', 'text/plain')
FILES['third_party_notices'] = ('THIRD-PARTY-NOTICES.txt', 'text/plain')   # every open-source library and font the site ships, with its license (What's new -> Licenses)
FILES['setup_font'] = ('inter.woff2', 'font/woff2')
FILES['itkan_logo'] = ('itkan.svg', 'image/svg+xml')
FILES['menu_field'] = ('menu-field.png', 'image/png')
FILES['home_robot_5829'] = ('home-robot-5829.png', 'image/png')
FILES['home_robot_9128'] = ('home-robot-9128.png', 'image/png')
# the same three pictures as lossless WebP (tools/web-assets.py; pixel for pixel the PNGs, 1.8 MB -> 0.66 MB): the page
# offers them first and the PNG to browsers without WebP (Safari before macOS 11)
FILES['menu_field_webp'] = ('menu-field.webp', 'image/webp')
FILES['home_robot_5829_webp'] = ('home-robot-5829.webp', 'image/webp')
FILES['home_robot_9128_webp'] = ('home-robot-9128.webp', 'image/webp')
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
src = src.replace('/*__NET_ROLLBACK_ROOM__*/', open(os.path.join(ROOT, 'src', 'net_rollback_room.js'), encoding='utf-8').read())
# game modes (docs/GAME_MODES.md): every src/games/*.js registers itself with registerGame(); files starting with _ are templates
GAMES_DIR = os.path.join(ROOT, 'src', 'games')
game_files = sorted(f for f in os.listdir(GAMES_DIR) if f.endswith('.js') and not f.startswith('_'))
src = src.replace('/*__GAMES__*/', '\n'.join(open(os.path.join(GAMES_DIR, f), encoding='utf-8').read() for f in game_files))
menu_styles = ['menu.css', 'panels.css', 'screen-replays.css', 'screen-leaderboard.css', 'screen-autos.css', 'screen-settings.css', 'screen-import.css', 'screen-update.css', 'card-refine.css', 'prematch-fit.css', 'fit-single.css', 'fit-split.css', 'fit-online.css', 'online-sections.css', 'loading.css']
menu_styles += ['screen-drills.css', 'screen-plan.css', 'itkan-brand.css', 'robot-builder-gate.css', 'workspace-ui.css', 'screen-news.css', 'home-input.css', 'builder-layout.css', 'static-home.css']
menu_styles += ['multiplayer-menu.css', 'room-browser.css', 'online-card.css', 'lan-card.css']
menu_styles += ['connection-controls.css', 'panel-motion.css', 'menu-spacing.css', 'motion-controls.css', 'account-ui.css']
menu_styles += ['broadcast-hud.css']
menu_styles += ['team-theme.css']
menu_styles += ['broadcast-home.css']
menu_styles += ['space-fill.css']   # one part of each screen takes the room the others leave
menu_styles += ['touch-pad.css']
menu_styles += ['fit-short.css']   # last: a phone held sideways
src = src.replace('/* __MENU_STYLES__ */', '\n'.join(open(os.path.join(ROOT, 'src', name), encoding='utf-8').read() for name in menu_styles))
# Bundle the menu-only presentation separately; simulation scripts remain untouched.
menu_js = open(os.path.join(ROOT, 'src', 'menu-ui.js'), encoding='utf-8').read()
# the moving 3D home scene is only for the screenshot build that makes the home page's still pictures (MENU_FIELD_CAPTURE=1); players
# get the stills (static-home.js), so its parts are not sent to them
if os.environ.get('MENU_FIELD_CAPTURE') == '1':
    for name in ['menu-carpet.js', 'menu-field.js', 'menu-net-holders.js', 'menu-tag-caps.js', 'showcase-camera.js']:
        menu_js += '\n' + open(os.path.join(ROOT, 'src', name), encoding='utf-8').read()
home_module = 'home-showcase.js' if os.environ.get('MENU_FIELD_CAPTURE') == '1' else 'static-home.js'
menu_js += '\n' + open(os.path.join(ROOT, 'src', home_module), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'prematch-ui.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'panel-ui.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'screen-import.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'prematch-fit.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'screen-drills.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'screen-plan.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'update-defer.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'itkan-brand.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'workspace-ui.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'screen-news.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'home-input.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'builder-layout.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'multiplayer-menu.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'room-browser.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'online-card.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'lan-card.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'connection-controls.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'panel-motion.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'motion-controls.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'account-ui.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'broadcast-hud.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'match-controls.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'match-crowd.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'touch-pad.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'keep-awake.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'back-button.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'singleplayer-labels.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'home-overlay-fix.js'), encoding='utf-8').read()
menu_js += '\n' + open(os.path.join(ROOT, 'src', 'broadcast-home.js'), encoding='utf-8').read()
src += '\n<script>\n(()=>{\n' + menu_js + '\n})();\n</script>\n'
assert src.count('window.ASSETS=__ASSETS__;') == 1

# syntax check every inline script (node --check) before building anything: a broken edit (e.g. a // comment that cuts
# off the rest of a line) stops the build here instead of shipping a page that never finishes loading
import re, subprocess, tempfile
for m in re.finditer(r'<script>(.*?)</script>', src, re.S):
    line0 = src.count('\n', 0, m.start(1))
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as f:
        f.write('\n' * line0 + m.group(1))   # padded so error line numbers match src/sim_src.html
    r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True)
    os.unlink(f.name)
    if r.returncode:
        raise SystemExit('build stopped: script error in src/sim_src.html\n' + r.stderr.replace(f.name, 'src/sim_src.html'))
# the same for the server functions and the tests (a broken test or API file fails here, not halfway through a run)
import glob
for js in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js')) + glob.glob(os.path.join(ROOT, 'src', '*.mjs')) + glob.glob(os.path.join(ROOT, 'deploy', 'api', '*.js')) + glob.glob(os.path.join(ROOT, 'cf', '*.js')) + glob.glob(os.path.join(ROOT, 'tests', '*.mjs')) + glob.glob(os.path.join(ROOT, 'tests', 'api', '*.cjs'))):
    r = subprocess.run(['node', '--check', js], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit('build stopped: script error in ' + os.path.relpath(js, ROOT) + '\n' + r.stderr)

# the robot editor (CAD import, test drive, submit for approval; docs/CAD_IMPORT.md) runs after the sim's own script and
# uses its globals: src/robot_cad.js (CAD maths, shared with pipeline/import/measure.mjs) + src/robot_editor.js
_end = src.rindex('</script>') + len('</script>')
EDITOR_JS = ''.join(open(os.path.join(ROOT, 'src', f), encoding='utf-8').read() for f in ('robot_cad.js', 'robot_editor.js', 'robot_room_browser.js'))
BUILDER_GATE_JS = open(os.path.join(ROOT, 'src', 'robot-builder-gate.js'), encoding='utf-8').read()
ROOM_ACCESS_JS = open(os.path.join(ROOT, 'src', 'room-access.js'), encoding='utf-8').read()
src = src[:_end] + '\n<script>\n' + EDITOR_JS + '\n</script>\n<script>\n(()=>{\n' + ROOM_ACCESS_JS + '\n})();\n</script>\n<script>\n(()=>{\n' + BUILDER_GATE_JS + '\n})();\n</script>' + src[_end:]
# fuel layout + AprilTags come from the field build (field_m.json); convert CAD (centre origin) to field coords
fj = json.load(open(os.path.join(A, 'field_m.json')))
fuel = [[round(8.27 + p[0], 3), round(4.035 - p[1], 3)] for p in fj['fuel']]
tags = [{'id': t['id'], 'c': [round(v, 4) for v in t['c']], 'ext': [round(v, 4) for v in t['ext']], 'thin': t['thin']} for t in fj['tags']]
# version shown on the home screen: the date of the commit this page is built from (UTC), as 2026.11.25; the build id shown
# next to it tells two builds of one day apart. The old 1.<number of commits> depended on how much history the build
# machine had downloaded: Cloudflare builds from a one-commit checkout (v1.1), a cloud session from about a hundred (v1.95).
# Built from the same commit, both sites now serve the same page (the same build id too). No git: no version ('dev').
import subprocess as _sp, datetime as _dt
try: _ct = int(_sp.run(['git', 'log', '-1', '--format=%ct'], cwd=ROOT, capture_output=True, text=True).stdout.strip())
except Exception: _ct = 0
_day = _dt.datetime.fromtimestamp(_ct, _dt.timezone.utc) if _ct else None
VERSION = {'v': _day.strftime('%Y.%m.%d') if _day else '', 'date': (_day or _dt.datetime.now(_dt.timezone.utc)).strftime('%Y-%m-%d')}
# the What's new page: src/changelog.json, newest first (add an entry with every deployed change)
CHANGELOG = json.load(open(os.path.join(ROOT, 'src', 'changelog.json'), encoding='utf-8'))
fielddata = 'window.VERSION=' + json.dumps(VERSION) + ';window.CHANGELOG=' + json.dumps(CHANGELOG, separators=(',', ':')) + ';window.FIELDDATA=' + json.dumps({'fuel': fuel, 'tags': tags}, separators=(',', ':')) + ';' + ''.join(
    ';window.FIELDDATA_' + g.upper() + '=' + json.dumps(json.load(open(os.path.join(A, g + '_field.json'))), separators=(',', ':')) for g in GAME_FIELDS) + ';'
# first: deterministic Math.sin/Math.cos for the simulation (rollback pages on different Chrome versions compute the same bits)
fielddata += open(os.path.join(ROOT, 'src', 'sim_math.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'robot_intake.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'fuel_contacts.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'robot_interior.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'robot_contacts.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'robot_coordinates.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'net_inputs.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'net_snapshot.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'net_rollback.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'net_clock.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'net_state.js'), encoding='utf-8').read()
fielddata += open(os.path.join(ROOT, 'src', 'robot_room.js'), encoding='utf-8').read()
fielddata += 'window.ROBOTS_EXTRA=' + json.dumps(extra, separators=(',', ':')) + ';' + open(os.path.join(ROOT, 'src', 'robot_import.js'), encoding='utf-8').read()
# simulation code id: rollback only runs between pages with the same code (a tab opened before a deploy keeps the old physics).
# Leaves out the version stamp, which differs between the Vercel and Cloudflare builds of the same commit.
import hashlib
SIMCODE = hashlib.sha1((src + fielddata.replace(json.dumps(VERSION), '')).encode('utf-8')).hexdigest()[:12]
fielddata = 'window.SIMCODE=' + json.dumps(SIMCODE) + ';' + fielddata

# what a search result, a shared link (Discord, Messages) and the browser tab show. The icon is inline (1.7 KB): browsers ask
# for /favicon.ico otherwise, which was a 404 on both sites. Link previews need a full address, so the picture's is the
# main site's.
SITE = 'https://drive-trainer-5829.vercel.app'
ABOUT = ('Practice driving an FRC robot in your browser: the 2026 REBUILT field, swerve driving, shooting, drills, '
         'splitscreen and online rooms. Free, nothing to install. Unofficial: not affiliated with or endorsed by FIRST.')
ICON = base64.b64encode(open(os.path.join(A, 'favicon.png'), 'rb').read()).decode()
META = ('<meta name="description" content="' + ABOUT + '">\n<meta name="theme-color" content="#060b08">\n'
        '<link rel="icon" type="image/png" href="data:image/png;base64,' + ICON + '">\n'
        '<meta property="og:type" content="website"><meta property="og:title" content="5829 Drive Trainer">'
        '<meta property="og:description" content="' + ABOUT + '"><meta property="og:url" content="' + SITE + '/">'
        '<meta property="og:image" content="' + SITE + '/assets/menu-field.png"><meta property="og:image:width" content="1920">'
        '<meta property="og:image:height" content="1080"><meta name="twitter:card" content="summary_large_image">\n')

def wrap(page):
    i = page.index('</style>') + len('</style>')
    return ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n' + META
            + page[:i] + '\n</head><body>\n' + page[i:] + '\n</body></html>\n')

os.makedirs(DIST, exist_ok=True)
emb = {k: 'data:' + mt + ';base64,' + base64.b64encode(open(src_of(f), 'rb').read()).decode() for k, (f, mt) in FILES.items()}
art = src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(emb) + ';' + fielddata)
open(os.path.join(DIST, 'standalone.html'), 'w', encoding='utf-8').write(art)
open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(wrap(art))

vd = os.path.join(DIST, 'vercel')
shutil.rmtree(os.path.join(vd, 'assets'), ignore_errors=True)   # only the files listed above (a file dropped from the list is not deployed again)
os.makedirs(os.path.join(vd, 'assets'), exist_ok=True)
for k, (f, mt) in FILES.items():
    os.makedirs(os.path.dirname(os.path.join(vd, 'assets', f)), exist_ok=True)
    shutil.copy(src_of(f), os.path.join(vd, 'assets', f))
shutil.copy(os.path.join(ROOT, 'deploy', 'vercel.json'), os.path.join(vd, 'vercel.json'))
# leaderboard API (Vercel function + Blob store) next to the static page
shutil.copy(os.path.join(ROOT, 'deploy', 'package.json'), os.path.join(vd, 'package.json'))
os.makedirs(os.path.join(vd, 'api'), exist_ok=True)
for f in sorted(os.listdir(os.path.join(ROOT, 'deploy', 'api'))):   # the serverless functions (leaderboard, room list)
    if f.endswith('.js'):
        shutil.copy(os.path.join(ROOT, 'deploy', 'api', f), os.path.join(vd, 'api', f))
urls = {k: 'assets/' + f for k, (f, mt) in FILES.items()}
# build id: the hosted page carries it and compares it with version.json, so an open tab knows when a newer one is deployed
import hashlib
page = src.replace('window.ASSETS=__ASSETS__;', 'window.ASSETS=' + json.dumps(urls) + ';' + fielddata)
build = hashlib.sha1((page + ''.join(sorted(os.listdir(os.path.join(ROOT, 'deploy', 'api'))))).encode('utf-8')).hexdigest()[:12]
open(os.path.join(vd, 'index.html'), 'w', encoding='utf-8').write(wrap(page.replace('window.ASSETS=', 'window.BUILD=' + json.dumps(build) + ';window.ASSETS=', 1)))
open(os.path.join(vd, 'version.json'), 'w', encoding='utf-8').write(json.dumps({'build': build}))
# Cloudflare copy (served by cf/worker.js, see cf/wrangler.jsonc): the hosted page, version.json, the assets, cache
# headers and the seed data (scores and recordings saved from the Vercel store)
cfd = os.path.join(DIST, 'cf')
shutil.rmtree(cfd, ignore_errors=True)
shutil.copytree(os.path.join(vd, 'assets'), os.path.join(cfd, 'assets'))
for f in ('index.html', 'version.json'):
    shutil.copy(os.path.join(vd, f), os.path.join(cfd, f))
shutil.copytree(os.path.join(ROOT, 'cf', 'seed'), os.path.join(cfd, 'seed'))
# Vercel copy for school networks that block workers.dev: the same page and assets as static files, and vercel.json
# forwards /api/* and /admin to the Worker, so the browser only talks to vercel.app (no Vercel functions or storage)
vcd = os.path.join(DIST, 'vercel-cf')
# keep the folder's Vercel project link (.vercel/, made by `vercel link`) across rebuilds: without it `vercel deploy`
# makes a new project named after the folder ("vercel-cf") instead of deploying drive-trainer-5829
link = os.path.join(vcd, '.vercel', 'project.json')
link_json = open(link, encoding='utf-8').read() if os.path.isfile(link) else None
shutil.rmtree(vcd, ignore_errors=True)
if link_json:
    os.makedirs(os.path.dirname(link))
    open(link, 'w', encoding='utf-8').write(link_json)
shutil.copytree(os.path.join(vd, 'assets'), os.path.join(vcd, 'assets'))
for f in ('index.html', 'version.json'):
    shutil.copy(os.path.join(vd, f), os.path.join(vcd, f))
shutil.copy(os.path.join(ROOT, 'deploy', 'vercel-cf.json'), os.path.join(vcd, 'vercel.json'))
open(os.path.join(cfd, '_headers'), 'w').write('/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n/seed/*\n  Cache-Control: no-cache\n/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/version.json\n  Cache-Control: no-store\n/assets/*\n  Cache-Control: public, max-age=300\n')
print('imported robots:', ', '.join(extra) or 'none')
if not link_json or '"drive-trainer-5829"' not in link_json:
    print('note: dist/vercel-cf is not linked to the Vercel project drive-trainer-5829; before deploying, run there:\n'
          '  npx vercel link --yes --project drive-trainer-5829   (then delete the .env.local it writes)')
print('version', VERSION['v'], '·', end=' ')
print('dist/index.html', os.path.getsize(os.path.join(DIST, 'index.html')), 'bytes; dist/vercel/index.html', os.path.getsize(os.path.join(vd, 'index.html')), 'bytes')
