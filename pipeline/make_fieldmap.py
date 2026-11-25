"""Pack the raster.mjs output into assets/fieldmap.png (NX x NY px, 2 cm per px, field coords; REBUILT: 840 x 420).

R,G = lowest obstacle surface in that cell, millimetres, 16 bit (65535 = nothing). The sim compares it with the robot's
      height, so a 22.25 in trench blocks a tall robot but not a short one.
B   = height of drivable terrain (bumps) in millimetres, used by the bump support-plane solver.

usage: python3 make_fieldmap.py <folder with minz.bin + bump.bin [+ maxz.bin]> <out.png> [<top.png>] [--nx N --ny N]

Grid size: --nx/--ny if given, else the grid.json that raster.mjs writes into the folder, else 840 x 420 (REBUILT).

top.png (optional) = highest obstacle surface per cell in centimetres (8 bit, 0 = nothing), for fuel in the air.
"""
import sys, os
import numpy as np
from PIL import Image
import json
args, opt = [], {}
_a = sys.argv[1:]
while _a:
    k = _a.pop(0)
    if k.startswith('--'): opt[k[2:]] = _a.pop(0)
    else: args.append(k)
d, out = args[0], args[1]
NX, NY = 840, 420
_g = os.path.join(d, 'grid.json')
if os.path.exists(_g):
    _j = json.load(open(_g)); NX, NY = int(_j['nx']), int(_j['ny'])
NX, NY = int(opt.get('nx', NX)), int(opt.get('ny', NY))
minz = np.fromfile(os.path.join(d, 'minz.bin'), dtype=np.float32).reshape(NY, NX)
bump = np.fromfile(os.path.join(d, 'bump.bin'), dtype=np.float32).reshape(NY, NX)
mm = np.clip(np.round(minz * 1000), 0, 65535).astype(np.uint32); mm[minz >= 8.9] = 65535
bm = np.clip(np.round(bump * 1000), 0, 255).astype(np.uint8)
rgb = np.zeros((NY, NX, 3), np.uint8); rgb[..., 0] = (mm >> 8) & 255; rgb[..., 1] = mm & 255; rgb[..., 2] = bm
Image.fromarray(rgb).save(out, optimize=True)
print(out, os.path.getsize(out), 'bytes; cells blocked below 0.25 m:', int((minz < 0.25).sum()), 'below 0.57 m:', int((minz < 0.57).sum()))
if len(args) > 2 and os.path.exists(os.path.join(d, 'maxz.bin')):
    maxz = np.fromfile(os.path.join(d, 'maxz.bin'), dtype=np.float32).reshape(NY, NX)
    top = np.clip(np.ceil(maxz * 100), 0, 255).astype(np.uint8); top[maxz < 0] = 0
    Image.fromarray(top, 'L').save(args[2], optimize=True); print(args[2], os.path.getsize(args[2]), 'bytes')
