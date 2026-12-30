"""The people in the stands and round the field: bodies, clothes and hair from MakeHuman's public-domain (CC0) data, shaped, dressed and posed here.
Nothing in the site needs this file; it makes the pictures and models `render.mjs` turns into assets/people/*. See README.md beside it."""
import gzip, json, os, re, functools
import numpy as np

BASE = os.environ['MPFB2']      # the CC0 base mesh, shape targets and rig (the `anny` package's data/mpfb2)
PACKS = os.environ['MHPACKS']   # the CC0 asset packs, unpacked side by side
BODY = 13380                    # the body proper; what follows in the base mesh is helper geometry

def read_obj(path):
    v, vt, f = [], [], []
    for l in open(path, encoding='utf8', errors='replace'):
        if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            c = [(int(a[0]) - 1, int(a[1]) - 1 if len(a) > 1 and a[1] else -1) for a in (p.split('/') for p in l.split()[1:])]
            for i in range(1, len(c) - 1): f.append([c[0], c[i], c[i + 1]])
    return np.array(v), np.array(vt or [[0, 0]]), np.array(f)

@functools.lru_cache(None)
def base():
    v, vt, f = read_obj(BASE + '/3dobjs/base.obj')
    groups, g, n = {}, None, 0          # joint cubes: group name -> vertices
    for l in open(BASE + '/3dobjs/base.obj'):
        if l.startswith('g '): g = l.split()[1]
        elif l.startswith('f ') and g and g.startswith('joint'): groups.setdefault(g, set()).update(int(p.split('/')[0]) - 1 for p in l.split()[1:])
    return v, vt, f, {k: np.array(sorted(s)) for k, s in groups.items()}

@functools.lru_cache(None)
def target(name):
    p = f'{BASE}/targets/{name}.target.gz'
    if not os.path.exists(p): return None
    a = np.array([[float(x) for x in l.split()] for l in gzip.open(p, 'rt') if l.strip() and not l.startswith('#')])
    return (a[:, 0].astype(int), a[:, 1:]) if len(a) else None

def lerp3(x, lo, mid, hi):
    return {lo: 1 - 2 * x, mid: 2 * x} if x < .5 else {mid: 2 - 2 * x, hi: 2 * x - 1}

def shape(gender=1., age=.6, muscle=.5, weight=.5, height=.5, race=(1, 0, 0), extra=()):
    """gender 1 male; age .5 young adult, 1 old, .19 child; race: african, asian, caucasian shares; extra: (target, amount)"""
    v = base()[0].copy()
    def add(name, w):
        t = target(name)
        if t is not None and w: v[t[0]] += t[1] * w
    G = {'male': gender, 'female': 1 - gender}
    A = {'child': (.5 - age) / .3125, 'young': 1 - (.5 - age) / .3125} if age < .5 else {'young': 2 - 2 * age, 'old': 2 * age - 1}
    M, W = lerp3(muscle, 'minmuscle', 'averagemuscle', 'maxmuscle'), lerp3(weight, 'minweight', 'averageweight', 'maxweight')
    H = {'minheight': 1 - 2 * height} if height < .5 else {'maxheight': 2 * height - 1}
    for g, wg in G.items():
        for a, wa in A.items():
            for r, wr in zip(('african', 'asian', 'caucasian'), race): add(f'macrodetails/{r}-{g}-{a}', wg * wa * wr)
            for m, wm in M.items():
                for w, ww in W.items():
                    add(f'macrodetails/universal-{g}-{a}-{m}-{w}', wg * wa * wm * ww)
                    for h, wh in H.items(): add(f'macrodetails/height/{g}-{a}-{m}-{w}-{h}', wg * wa * wm * ww * wh)
    for n, w in extra: add(n, w)
    return v

@functools.lru_cache(None)
def rig():
    R = json.load(open(BASE + '/rigs/standard/rig.default_no_toes.json')); B = R.get('bones', R)
    W = json.load(open(BASE + '/rigs/standard/weights.default.json'))['weights']
    names, seen = [], set()
    def put(n):
        if n in seen: return
        p = B[n]['parent']
        if p: put(p)
        seen.add(n); names.append(n)
    for n in B: put(n)
    nv = len(base()[0]); w = np.zeros((nv, len(names)))
    def owner(n):                       # toes and the like without a bone here follow the foot
        if n in seen: return names.index(n)
        return names.index('foot' + n[-2:]) if n.startswith('toe') else names.index('head')
    for n, L in W.items():
        for i, x in L:
            if i < nv: w[i, owner(n)] += x
    s = w.sum(1); w[s > 0] /= s[s > 0, None]
    return B, names, w

def joints(v):
    B, names, _ = rig(); cubes = base()[3]
    def at(e):
        if e['strategy'] == 'CUBE': return v[cubes[e['cube_name']]].mean(0)
        return v[e['vertex_indices'] if 'vertex_indices' in e else [e['vertex_index']]].mean(0)
    return {n: (at(B[n]['head']), at(B[n]['tail'])) for n in names}

def unit(a): return a / (np.linalg.norm(a) or 1)
def rot_between(a, b):
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); c = a @ b; x = np.cross(a, b)
    if c < -.9999: k = unit(np.cross(a, [1, 0, 0]) if abs(a[0]) < .9 else np.cross(a, [0, 1, 0])); return 2 * np.outer(k, k) - np.eye(3)
    K = np.array([[0, -x[2], x[1]], [x[2], 0, -x[0]], [-x[1], x[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rot(axis, deg):
    k = unit(np.asarray(axis, float)); a = np.radians(deg); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def pose(v, P):
    """P: bone -> direction it should point (3 numbers, world), or ('turn', axis, degrees) on top of its parent. y up, facing +z, .L at +x.
    A chain's second bone (upperarm02 ...) follows its first. Returns one 3x4 matrix a bone."""
    B, names, _ = rig(); J = joints(v); R, T = {}, {}
    for n in names:
        p = B[n]['parent']; Rp = R[p] if p else np.eye(3); h, t = J[n]; r = Rp
        q = P.get(n)
        if q is not None: r = rot(q[1], q[2]) @ Rp if q[0] == 'turn' else rot_between(Rp @ (t - h), q) @ Rp
        R[n] = r; T[n] = (R[p] @ (h - J[p][0]) + T[p]) if p else h
    return np.stack([np.column_stack([R[n], T[n] - R[n] @ J[n][0]]) for n in names])

def skin(x, w, M): return np.einsum('ij,jkl,il->ik', w, M, np.column_stack([x, np.ones(len(x))]))

@functools.lru_cache(None)
def garment(path):
    """a .mhclo: every vertex is held by three of the base mesh's, with an offset"""
    d = os.path.dirname(path); C = {'dir': d, 'scale': {}, 'del': set()}; sect = None; I, U, D = [], [], []
    for l in open(path, encoding='utf8', errors='replace'):
        s = l.split()
        if not s or s[0].startswith('#'): continue
        if s[0] == 'verts': sect = 'v'; continue
        if s[0] == 'delete_verts': sect = 'd'; continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): C['scale'][s[0][0]] = (int(s[1]), int(s[2]), float(s[3])); continue
        if s[0] == 'obj_file': C['obj'] = s[1]; continue
        if s[0] == 'material': C['mat'] = s[1]; continue
        if sect == 'v' and re.match(r'^-?\d', s[0]):
            if len(s) >= 9: I.append([int(x) for x in s[:3]]); U.append([float(x) for x in s[3:6]]); D.append([float(x) for x in s[6:9]])
            elif len(s) == 1: I.append([int(s[0])] * 3); U.append([1, 0, 0]); D.append([0, 0, 0])
        elif sect == 'd' and re.match(r'^\d', s[0]):
            t = l.replace('-', ' - ').split(); k = 0
            while k < len(t):
                if k + 2 < len(t) and t[k + 1] == '-': C['del'].update(range(int(t[k]), int(t[k + 2]) + 1)); k += 3
                else: C['del'].add(int(t[k])); k += 1
        elif not re.match(r'^-?\d', s[0]): sect = None
    C['I'], C['U'], C['D'] = np.array(I), np.array(U), np.array(D); C['v'], C['vt'], C['f'] = read_obj(os.path.join(d, C['obj']))
    m = os.path.join(d, C.get('mat', '')); C['tex'] = None; C['alpha'] = False
    if os.path.isfile(m):
        for l in open(m, errors='replace'):
            s = l.split()
            if s and s[0] == 'diffuseTexture': C['tex'] = os.path.join(os.path.dirname(m), ' '.join(s[1:]))
            if s and s[0] in ('transparent',): C['alpha'] = s[1].lower() == 'true'
    return C

def fit(C, v):
    s = np.ones(3)
    for k, a in enumerate('xyz'):
        if a in C['scale']: i, j, d = C['scale'][a]; s[k] = abs(v[i, k] - v[j, k]) / d
    return np.einsum('ijk,ij->ik', v[C['I']], C['U']) + C['D'] * s

def rings(f, n, k):
    """vertices more than k edges from a garment's open edge"""
    e = {}
    for a, b, c in f:
        for p, q in ((a, b), (b, c), (c, a)): e[(min(p, q), max(p, q))] = e.get((min(p, q), max(p, q)), 0) + 1
    out = np.zeros(n, bool)
    for (p, q), c in e.items():
        if c == 1: out[[p, q]] = True
    E = np.array(list(e))
    for _ in range(k): m = out[E[:, 0]] | out[E[:, 1]]; out[E[m].ravel()] = True
    return ~out

def person(sh, wear, P, grow=()):
    """parts of a dressed, posed person: name, xyz (metres, feet at 0), triangles, uv, texture. wear: (kind, .mhclo, width added in dm)"""
    v = shape(**sh); w = rig()[2]; M = pose(v, P); parts = []; hide = np.zeros(BODY, bool); floor = None
    for kind, path, out in wear:
        C = garment(path); x = fit(C, v); cw = np.einsum('ijk,ij->ik', w[C['I']], np.clip(C['U'], 0, None)); cw /= np.maximum(cw.sum(1, keepdims=True), 1e-9); f = C['f']
        if out: n = normals(x, f[:, :, 0]); x = x + n * out
        if kind in ('shirt', 'pants', 'shoes'):
            inside = rings(f[:, :, 0], len(x), 2)
            for i in range(0, BODY, 1500):
                d = ((v[i:min(BODY, i + 1500), None] - x[None]) ** 2).sum(2); k = d.argmin(1); hide[i:i + 1500] |= (d[np.arange(len(k)), k] < .30) & inside[k]
        hide[[i for i in C['del'] if i < BODY]] = True
        parts.append((kind, skin(x, cw, M), f, C['vt'], C['tex']))
    _, vt, f, _ = base(); xb = skin(v, w, M); fb = f[(f[:, :, 0] < BODY).all(1)]; fb = fb[~hide[fb[:, :, 0]].all(1)]
    parts.insert(0, ('skin', xb, fb, vt, None))
    for kind, x, *_ in parts:
        if kind in ('skin', 'shoes'): floor = min(floor if floor is not None else 9e9, x[np.unique(_[0][:, :, 0])][:, 1].min())
    return [dict(kind=k, xyz=(x - [0, floor, 0]) / 10, f=f, vt=vt, tex=t) for k, x, f, vt, t in parts], joints_posed(v, M)

def joints_posed(v, M):
    names = rig()[1]; J = joints(v); return {n: (M[i, :, :3] @ J[n][0] + M[i, :, 3]) for i, n in enumerate(names)}

def normals(x, f):
    n = np.zeros_like(x); a, b, c = x[f[:, 0]], x[f[:, 1]], x[f[:, 2]]; k = np.cross(b - a, c - a)
    for i in range(3): np.add.at(n, f[:, i], k)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def welded(p):
    """one vertex per (place, uv) pair, with smooth normals"""
    n = normals(p['xyz'], p['f'][:, :, 0]); q, inv = np.unique(p['f'].reshape(-1, 2), axis=0, return_inverse=True)
    return p['xyz'][q[:, 0]].astype('f4'), n[q[:, 0]].astype('f4'), p['vt'][np.maximum(q[:, 1], 0)].astype('f4'), inv.reshape(-1).astype('u4')
