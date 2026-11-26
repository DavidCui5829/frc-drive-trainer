// REEFSCAPE (2025) robot model from a team's whole-robot Onshape GLB export: the robot's own chassis, swerve modules and
// bumpers, and its superstructure split into the moving parts the sim drives (src/games/reefscape/model.js).
//
//   node pipeline/build_reef_robot.mjs cad/robots/2910/model.json [--report]
//
// The raw exports are 150-400 MB (git-ignored, work/cad/...). They are read without loading the binary chunk: the JSON
// is parsed, and each unique mesh is read from the file when it is first used, simplified in its own frame, and cached,
// so memory stays at the size of the output. Steps:
//   1. every mesh node: its path, world matrix and robot-frame box; dropped by name (fasteners, reference cubes, the
//      field CAGE an export may carry) or size;
//   2. each kept node goes to one group: a swerve module (fixed / steer / wheel by its part name and place), the bumper
//      fabric or lettering (by path and name, own material so the page can recolour them), a moving joint (by path; when
//      a rule allows several joints, the one whose motion puts the part where the check export has it), or the chassis;
//   3. geometry: unique meshes welded and simplified to an absolute error (ABS, metres), then per group and colour merged,
//      welded and simplified again, normals with creases, quantized and meshopt-compressed like the other robot GLBs.
// Frames: Onshape "Y up" GLB -> robot (x forward, y left, z up) = GLB (z, x, y) -> page mesh frame (x, z, -y), the frame
// the other robot GLBs use (origin on the floor at the frame centre). Joint pivots and axes in model.json are in the robot
// frame; the output nodes are pivot-centred (node translation = pivot), nested as the joints are.
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptSimplifier } from 'meshoptimizer-v1';
import { prune, quantize, meshopt } from '@gltf-transform/functions';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;

const argv = process.argv.slice(2), REPORT = argv.includes('--report'), cfgPath = argv.find(a => !a.startsWith('--'));
if (!cfgPath) { console.error('usage: node pipeline/build_reef_robot.mjs cad/robots/<team>/model.json [--report]'); process.exit(2); }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')), at = p => path.isAbsolute(p) ? p : path.join(ROOT, p);
const ABS = +(process.env.ABS || cfg.abs || 0.0025), ABS2 = +(cfg.abs2 || ABS * 1.2), FINE = 0.0003;   // FINE: bumper lettering keeps its outline

/* ---------- streaming GLB reader ---------- */
function openGLB(p) {
  const fd = fs.openSync(p, 'r'), h = Buffer.alloc(20); fs.readSync(fd, h, 0, 20, 0);
  if (h.readUInt32LE(0) !== 0x46546C67) throw new Error('not a GLB: ' + p);
  const jl = h.readUInt32LE(12), jb = Buffer.alloc(jl); fs.readSync(fd, jb, 0, jl, 20); const J = JSON.parse(jb.toString('utf8')), bin = 20 + jl + 8;
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = i => {
    const a = J.accessors[i], bv = J.bufferViews[a.bufferView], T = CT[a.componentType], nc = NC[a.type], n = a.count * nc, es = T.BYTES_PER_ELEMENT * nc;
    const off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0), st = bv.byteStride || es, b = Buffer.alloc(st * (a.count - 1) + es); fs.readSync(fd, b, 0, b.length, off);
    if (st === es) return new T(b.buffer.slice(b.byteOffset, b.byteOffset + n * T.BYTES_PER_ELEMENT));
    const out = new T(n), dv = new DataView(b.buffer, b.byteOffset, b.length), get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < nc; c++) out[k * nc + c] = dv[get](k * st + c * T.BYTES_PER_ELEMENT, true);
    return out;
  };
  return { J, acc, close: () => fs.closeSync(fd) };
}
const mul = (a, b) => { const o = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const localM = n => {
  if (n.matrix) return Float64Array.from(n.matrix); const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return Float64Array.from([(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]);
};
// GLB (Y up) -> page mesh frame: X = GLB z (robot x), Y = GLB y (up), Z = -GLB x (-robot y)
const F = Float64Array.from([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1]);
const r2m = p => [p[0], p[2], -p[1]], m2r = p => [p[0], -p[2], p[1]];   // robot frame <-> mesh frame
const xf = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
function nodeList(G) {
  const J = G.J, out = [], I = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const go = (i, P, pth) => {
    const n = J.nodes[i], W = mul(P, localM(n)), pp = pth.concat(n.name || ''); if (n.mesh != null) {
      const M = mul(F, W), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let tri = 0;
      for (const p of J.meshes[n.mesh].primitives) {
        const a = J.accessors[p.attributes.POSITION]; tri += p.indices != null ? J.accessors[p.indices].count / 3 : a.count / 3;
        for (let c = 0; c < 8; c++) { const v = xf(M, c & 1 ? a.max[0] : a.min[0], c & 2 ? a.max[1] : a.min[1], c & 4 ? a.max[2] : a.min[2]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
      }
      out.push({ i, path: pp, ps: pp.join('/'), name: pp[pp.length - 1], M, lo, hi, tri, mesh: n.mesh, key: pp.join('/') });
    }
    for (const c of n.children || []) go(c, W, pp);
  };
  for (const r of J.scenes[J.scene || 0].nodes) go(r, I, []);
  const seen = new Map(); for (const n of out) { const k = n.key, c = seen.get(k) || 0; seen.set(k, c + 1); n.key = k + '#' + c; }   // same path twice: by order
  return out;
}

/* ---------- joints: rest frame = the export; each joint's motion is a rotation about its pivot or a slide ---------- */
const J0 = cfg.joints || {};
const jointMat = (name, v) => {  // mesh-frame matrix of one joint (relative to its parent) at value v (deg or m)
  const j = J0[name], M = Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  if (j.type === 'lin') { const d = r2m(j.dir); M[12] = d[0] * v; M[13] = d[1] * v; M[14] = d[2] * v; return M; }
  const a = v * Math.PI / 180, ax = r2m(j.axis), p = r2m(j.pivot), c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = ax;
  const R = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c];
  M[0] = R[0]; M[1] = R[1]; M[2] = R[2]; M[4] = R[3]; M[5] = R[4]; M[6] = R[5]; M[8] = R[6]; M[9] = R[7]; M[10] = R[8];
  const q = [R[0] * p[0] + R[3] * p[1] + R[6] * p[2], R[1] * p[0] + R[4] * p[1] + R[7] * p[2], R[2] * p[0] + R[5] * p[1] + R[8] * p[2]];
  M[12] = p[0] - q[0]; M[13] = p[1] - q[1]; M[14] = p[2] - q[2]; return M;
};
const chain = name => { const c = []; for (let n = name; n; n = J0[n].parent) c.unshift(n); return c; };
const poseMat = (name, vals) => chain(name).reduce((M, n) => mul(M, jointMat(n, vals[n] || 0)), Float64Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));

/* ---------- 1-2: nodes and groups ---------- */
const src = openGLB(at(cfg.source)), nodes = nodeList(src);
const re = s => s ? new RegExp(s, 'i') : null, D = cfg.drop || {}, dropName = re(D.names), dropPath = re(D.paths), keepName = re(D.keep);
const checks = (cfg.checks || []).map(c => { const G = openGLB(at(c.file)), L = nodeList(G); G.close(); return { ...c, map: new Map(L.map(n => [n.key, n])) }; });
const stat = { nodes: nodes.length, dropped: 0, droppedTri: 0, small: 0, groups: {}, ambiguous: [], badFit: [] };
const C = n => [(n.lo[0] + n.hi[0]) / 2, (n.lo[1] + n.hi[1]) / 2, (n.lo[2] + n.hi[2]) / 2];
const diag = n => Math.hypot(n.hi[0] - n.lo[0], n.hi[1] - n.lo[1], n.hi[2] - n.lo[2]);
const MOD = cfg.modules, modRe = MOD && re(MOD.path), wheelRe = MOD && re(MOD.wheel), steerRe = MOD && re(MOD.steer), fixRe = MOD && re(MOD.fixed);
const BUMP = cfg.bumper || {}, bPath = re(BUMP.path), bName = re(BUMP.name), lName = re(BUMP.letters), bDrop = re(BUMP.drop);
const rules = (cfg.assign || []).map(r => ({ ...r, re: re(r.path), not: re(r.not) }));
const modules = new Map();   // module index -> { nodes, wheel centre }
for (const n of nodes) {
  const box = diag(n);
  if ((dropPath && dropPath.test(n.ps)) || (dropName && dropName.test(n.name) && !(keepName && keepName.test(n.name)))) { n.group = null; stat.dropped++; stat.droppedTri += n.tri; continue; }
  if (box < (D.minDiag || 0.01)) { n.group = null; stat.small++; stat.droppedTri += n.tri; continue; }
  const mm = modRe && n.ps.match(modRe);
  if (mm) { const k = +mm[1]; if (!modules.has(k)) modules.set(k, { nodes: [] }); modules.get(k).nodes.push(n); n.mod = k; continue; }
  if (bPath && bPath.test(n.ps)) {
    if (bName && bName.test(n.name)) { n.group = 'chassis'; n.mat = 'bumper'; continue; }
    // lettering: one material in a node of its own (the page keeps it apart, bumperLayout finds it by name)
    if (lName && lName.test(n.name)) { n.group = 'letters'; n.mat = 'letter_' + (BUMP.letterName || 'team'); continue; }
    if (bDrop && bDrop.test(n.name)) { n.group = null; stat.dropped++; stat.droppedTri += n.tri; continue; }
  }
  const r = rules.find(r => r.re.test(n.ps) && !(r.not && r.not.test(n.ps)));
  if (!r) { n.group = 'chassis'; continue; }
  if (r.to.length === 1 && !checks.length) { n.group = r.to[0]; continue; }
  // the joint whose motion in each check export puts this part where that export has it (box centre; round parts that
  // spun on their own axis keep their centre)
  let best = null, bd = 1e9; const c0 = C(n);
  for (const g of r.to) {
    let e = 0, used = 0; for (const ck of checks) {
      const m = ck.map.get(n.key); if (!m) continue; used++;
      const P = g === 'chassis' ? null : poseMat(g, ck.values), p = P ? xf(P, ...c0) : c0, q = C(m); e = Math.max(e, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
    if (!used) e = r.to.indexOf(g) * 1e-6;
    if (e < bd) { bd = e; best = g; }
  }
  n.group = best; if (bd > (cfg.fitTol || 0.004)) stat.badFit.push({ part: n.ps.split('/').slice(-3).join(' / '), group: best, err: +bd.toFixed(4) });
}
// modules: the wheel centre (axle) from the wheel parts; each part fixed, steering or spinning
const modOut = [];
for (const [k, M] of [...modules].sort((a, b) => a[0] - b[0])) {
  const W = M.nodes.filter(n => wheelRe.test(n.name)); if (!W.length) throw new Error('module ' + k + ': no wheel part');
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const n of W) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], n.lo[q]); hi[q] = Math.max(hi[q], n.hi[q]); }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], rc = m2r(c);
  for (const n of M.nodes) {
    const cc = C(n), rr = Math.hypot(cc[0] - c[0], cc[2] - c[2]);
    n.group = wheelRe.test(n.name) ? 'wheel_' + k : (fixRe && fixRe.test(n.name)) ? 'mod_' + k : (steerRe && steerRe.test(n.name)) || (n.hi[1] < (MOD.steerTop || 0.11) && rr < (MOD.steerR || 0.06)) ? 'steer_' + k : 'mod_' + k;
  }
  modOut.push({ k, x: +rc[0].toFixed(4), y: +rc[1].toFixed(4), z: +rc[2].toFixed(4), c });
}
for (const n of nodes) if (n.group) { const g = stat.groups[n.group] || (stat.groups[n.group] = { parts: 0, tri: 0 }); g.parts++; g.tri += n.tri; }
console.log('nodes', stat.nodes, 'dropped by name', stat.dropped, 'too small', stat.small, 'dropped tris', stat.droppedTri);
for (const [g, s] of Object.entries(stat.groups)) console.log('  group', g.padEnd(10), 'parts', s.parts, 'source tris', s.tri);
if (stat.badFit.length) { console.log('parts whose best joint misses the check export by more than', cfg.fitTol || 0.004, 'm:', stat.badFit.length); for (const b of stat.badFit.slice(0, 30)) console.log('   ', JSON.stringify(b)); }
console.log('modules', JSON.stringify(modOut.map(m => [m.k, m.x, m.y, m.z])));
if (REPORT) process.exit(0);

/* ---------- 3: geometry ---------- */
// group frames: a joint group is drawn relative to its pivot; module groups relative to the wheel centre on the floor
const groupOrigin = g => {
  if (J0[g]) return r2m(J0[g].pivot || J0[g].origin || [0, 0, 0]);
  const m = g.match(/^(mod|steer|wheel)_(\d+)$/); if (m) { const M = modOut.find(q => q.k === +m[2]); return [M.c[0], 0, M.c[2]]; }
  return [0, 0, 0];
};
// steering: the CAD module may sit at any steering angle; its steer and wheel parts are turned about the steering axis so
// that at rest the wheel rolls along +x (the page's az = 0); the turn is measured from the wheel's axle (thinnest axis)
const out = new Document(), buf = out.createBuffer(), scene = out.createScene('robot'), buckets = new Map();
const cache = new Map();
const colOf = m => { const mt = m != null ? src.J.materials[m] : null, f = mt && mt.pbrMetallicRoughness && mt.pbrMetallicRoughness.baseColorFactor || [0.6, 0.6, 0.6, 1]; return f; };
// unique mesh -> simplified primitives in its own frame: [{V, I, col}]
function meshGeo(mi, fine) {
  const ck = mi + (fine ? 'f' : ''); if (cache.has(ck)) return cache.get(ck); const res = [];
  // Onshape writes every CAD face as its own primitive: join a mesh's primitives of one material first, so the welded
  // surface can be simplified across face boundaries (a Kraken: 2,435 primitives of ~80 triangles)
  const byMat = new Map(); for (const p of src.J.meshes[mi].primitives) { const k = p.material ?? -1; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(p); }
  for (const [matI, list] of byMat) {
    const Vs = [], Is = []; let nv0 = 0, ni0 = 0;
    for (const p of list) { const v = src.acc(p.attributes.POSITION), ix = p.indices != null ? src.acc(p.indices) : Uint32Array.from({ length: v.length / 3 }, (_, i) => i); Vs.push(v); Is.push([ix, nv0]); nv0 += v.length / 3; ni0 += ix.length; }
    const V = new Float32Array(nv0 * 3), I0 = new Uint32Array(ni0); { let o = 0, q = 0; for (const v of Vs) { V.set(v, o); o += v.length; } for (const [ix, b] of Is) { for (let i = 0; i < ix.length; i++) I0[q + i] = ix[i] + b; q += ix.length; } }
    const p = { material: matI < 0 ? null : matI };
    const remap = MeshoptSimplifier.generatePositionRemap(V, 3), I = new Uint32Array(I0.length); for (let i = 0; i < I.length; i++) I[i] = remap[I0[i]];
    let S = I; if (I.length > 36) { const [r] = MeshoptSimplifier.simplify(I, V, 3, 0, fine ? FINE : ABS, fine ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Prune']); if (r.length >= 3) S = r; }
    const ci = Uint32Array.from(S), [, nv] = MeshoptSimplifier.compactMesh(ci), V2 = new Float32Array(nv * 3);   // compactMesh renumbers ci in place
    for (let i = 0; i < S.length; i++) { const o = S[i], n2 = ci[i]; V2[n2 * 3] = V[o * 3]; V2[n2 * 3 + 1] = V[o * 3 + 1]; V2[n2 * 3 + 2] = V[o * 3 + 2]; }
    res.push({ V: V2, I: ci, col: colOf(p.material), tri0: I0.length / 3 });
  }
  cache.set(ck, res); return res;
}
const colKey = (c, mat) => mat || ((c[3] < 0.99 ? 't_' : 'c_') + c.slice(0, 3).map(v => Math.round(v * 50) * 2).join('_'));
function addTo(group, mat, col, V, I) {
  const key = colKey(col, mat), k = group + '|' + key; let B = buckets.get(k);
  if (!B) { B = { group, key, col: mat === 'bumper' && cfg.bumper.color ? cfg.bumper.color.concat(1) : col, P: [], I: [], nv: 0 }; buckets.set(k, B); }
  for (let i = 0; i < V.length; i++) B.P.push(V[i]); for (let i = 0; i < I.length; i++) B.I.push(I[i] + B.nv); B.nv += V.length / 3;
}
let srcTri = 0, stage1 = 0;   // source triangles of the kept parts (each instance), and after the per-mesh pass
// cfg.texture (9128: its white SRPP plates): faces of that CAD colour on parts not named by exclude get their own material
// (named cfg.texture.name, one per group); the page gives it the texture and box-projected UVs (model.js reefSrppMat)
const TX = cfg.texture || null, txEx = TX && re(TX.exclude), txParts = new Map();
const txHit = (n, col) => TX && Math.abs(col[0] - TX.color[0]) < 0.004 && Math.abs(col[1] - TX.color[1]) < 0.004 && Math.abs(col[2] - TX.color[2]) < 0.004 && !(txEx && txEx.test(n.name));
for (const n of nodes) {
  if (!n.group) continue; const o = groupOrigin(n.group), g = n.group, M = n.M;
  for (const P of meshGeo(n.mesh, !!(n.mat && n.mat.startsWith('letter_')))) {
    srcTri += P.tri0; stage1 += P.I.length / 3; const V = new Float32Array(P.V.length);
    for (let i = 0; i < V.length; i += 3) { const p = xf(M, P.V[i], P.V[i + 1], P.V[i + 2]); V[i] = p[0] - o[0]; V[i + 1] = p[1] - o[1]; V[i + 2] = p[2] - o[2]; }
    const tx = !n.mat && txHit(n, P.col); if (tx) txParts.set(n.name, (txParts.get(n.name) || 0) + 1);
    addTo(g, tx ? TX.name : n.mat, P.col, V, P.I);
  }
}
if (TX) console.log('textured (' + TX.name + ') parts', JSON.stringify(Object.fromEntries([...txParts].sort())));
// the wheel's axle: the direction its vertices spread least (in the floor plane); turn steer + wheel so it lies along z
for (const m of modOut) {
  const W = [...buckets.values()].filter(B => B.group === 'wheel_' + m.k); let sxx = 0, szz = 0, sxz = 0, n = 0;
  for (const B of W) for (let i = 0; i < B.P.length; i += 3) { sxx += B.P[i] * B.P[i]; szz += B.P[i + 2] * B.P[i + 2]; sxz += B.P[i] * B.P[i + 2]; n++; }
  // principal directions of the x-z spread; the axle is the minor one
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), ax = [Math.cos(th), Math.sin(th)], l1 = sxx * ax[0] * ax[0] + 2 * sxz * ax[0] * ax[1] + szz * ax[1] * ax[1], l2 = sxx + szz - l1;
  const axle = l1 < l2 ? ax : [-ax[1], ax[0]];   // unit (x, z) of the axle
  // turn so the axle is along z: angle about y
  let a = Math.atan2(axle[0], axle[1]); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
  m.turn = +(a * 180 / Math.PI).toFixed(2);
  if (Math.abs(a) > 0.01) for (const B of buckets.values()) if (B.group === 'wheel_' + m.k || B.group === 'steer_' + m.k) {
    const c = Math.cos(-a), s = Math.sin(-a); for (let i = 0; i < B.P.length; i += 3) { const x = B.P[i], z = B.P[i + 2]; B.P[i] = x * c + z * s; B.P[i + 2] = -x * s + z * c; }
  }
}
console.log('source tris', srcTri, 'after per-part simplification', stage1, 'module turns', JSON.stringify(modOut.map(m => m.turn)));

/* ---------- merge, simplify again, normals ---------- */
const CREASE = +(cfg.crease || 38), cosT = Math.cos(CREASE * Math.PI / 180);
function finish(P0, I0, err) {
  const V = Float32Array.from(P0); let I = Uint32Array.from(I0);
  const remap = MeshoptSimplifier.generatePositionRemap(V, 3); for (let i = 0; i < I.length; i++) I[i] = remap[I[i]];
  if (I.length > 36) { const [r] = MeshoptSimplifier.simplify(I, V, 3, 0, err, ['ErrorAbsolute']); if (r.length >= 3) I = r; }
  // drop degenerate triangles
  const keep = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (a !== b && b !== c && a !== c) keep.push(a, b, c); } I = Uint32Array.from(keep);
  const nt = I.length / 3, nv = V.length / 3, fa = new Float32Array(nt * 3), fu = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1e-12; fa[3 * t] = nx; fa[3 * t + 1] = ny; fa[3 * t + 2] = nz; fu[3 * t] = nx / l; fu[3 * t + 1] = ny / l; fu[3 * t + 2] = nz / l;
  }
  const cnt = new Uint32Array(nv + 1); for (let i = 0; i < I.length; i++) cnt[I[i] + 1]++; for (let i = 0; i < nv; i++) cnt[i + 1] += cnt[i];
  const adj = new Uint32Array(I.length), fill = cnt.slice(); for (let i = 0; i < I.length; i++) adj[fill[I[i]]++] = (i / 3) | 0;
  const pos = [], nor = [], idx = new Uint32Array(I.length), key = new Map();
  for (let i = 0; i < I.length; i++) {
    const v = I[i], t = (i / 3) | 0; let nx = 0, ny = 0, nz = 0;
    for (let k = cnt[v]; k < cnt[v + 1]; k++) { const f = adj[k]; if (fu[3 * f] * fu[3 * t] + fu[3 * f + 1] * fu[3 * t + 1] + fu[3 * f + 2] * fu[3 * t + 2] >= cosT) { nx += fa[3 * f]; ny += fa[3 * f + 1]; nz += fa[3 * f + 2]; } }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const kk = v * 1e6 + (Math.round(nx * 40) + 50) * 1e4 + (Math.round(ny * 40) + 50) * 100 + (Math.round(nz * 40) + 50);
    let id = key.get(kk); if (id === undefined) { id = pos.length / 3; key.set(kk, id); pos.push(V[3 * v], V[3 * v + 1], V[3 * v + 2]); nor.push(nx, ny, nz); } idx[i] = id;
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx };
}
const groupNodes = new Map(), grpTri = {};
const nodeOf = g => {
  if (groupNodes.has(g)) return groupNodes.get(g); const N = out.createNode(g); groupNodes.set(g, N);
  let parent = null, o = groupOrigin(g), po = [0, 0, 0];
  if (J0[g] && J0[g].parent) { parent = nodeOf(J0[g].parent); po = groupOrigin(J0[g].parent); }
  const mm = g.match(/^(steer|wheel)_(\d+)$/); if (mm) { parent = nodeOf((mm[1] === 'wheel' ? 'steer_' : 'mod_') + mm[2]); po = o; }
  N.setTranslation([o[0] - po[0], o[1] - po[1], o[2] - po[2]]); if (parent) parent.addChild(N); else scene.addChild(N);
  return N;
};
let total = 0;
for (const B of [...buckets.values()].sort((a, b) => a.group < b.group ? -1 : a.group > b.group ? 1 : a.key < b.key ? -1 : 1)) {
  const r = finish(B.P, B.I, B.key.startsWith('letter_') ? FINE : ABS2); if (r.idx.length < 3) continue; const tr = B.col[3] < 0.99;
  const mat = out.createMaterial(B.key).setBaseColorFactor([B.col[0], B.col[1], B.col[2], tr ? 0.32 : 1]).setMetallicFactor(0).setRoughnessFactor(tr ? 0.15 : 0.6);
  if (tr) mat.setAlphaMode('BLEND').setDoubleSided(true);
  const prim = out.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(r.pos).setBuffer(buf))
    .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(r.nor).setBuffer(buf))
    .setIndices(out.createAccessor().setType('SCALAR').setArray(r.idx).setBuffer(buf));
  const mesh = out.createMesh(B.group + '|' + B.key).addPrimitive(prim); nodeOf(B.group).addChild(out.createNode(B.group + '|' + B.key).setMesh(mesh));
  const t = r.idx.length / 3; total += t; grpTri[B.group] = (grpTri[B.group] || 0) + t;
}
// frame, bumper box, height (rest pose), from the output geometry
const ext = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }, bump = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
for (const B of buckets.values()) {
  const o = groupOrigin(B.group); for (let i = 0; i < B.P.length; i += 3) {
    const p = [B.P[i] + o[0], B.P[i + 1] + o[1], B.P[i + 2] + o[2]]; for (let k = 0; k < 3; k++) { ext.lo[k] = Math.min(ext.lo[k], p[k]); ext.hi[k] = Math.max(ext.hi[k], p[k]); }
    if (B.key === 'bumper') for (let k = 0; k < 3; k++) { bump.lo[k] = Math.min(bump.lo[k], p[k]); bump.hi[k] = Math.max(bump.hi[k], p[k]); }
  }
}
const r4 = v => +v.toFixed(4);
const extras = {
  name: cfg.name, source: cfg.credit, abs: ABS,
  joints: Object.fromEntries(Object.entries(J0).map(([k, j]) => [k, { ...j }])),
  modules: modOut.map(m => ({ k: m.k, x: m.x, y: m.y, turn: m.turn })),
  bumper: bump.lo[0] < 1e8 ? { x0: r4(bump.lo[0]), x1: r4(bump.hi[0]), y0: r4(-bump.hi[2]), y1: r4(-bump.lo[2]), z0: r4(bump.lo[1]), z1: r4(bump.hi[1]) } : null,
  height: r4(ext.hi[1]), extent: { x0: r4(ext.lo[0]), x1: r4(ext.hi[0]), y0: r4(-ext.hi[2]), y1: r4(-ext.lo[2]) }, tris: grpTri,
};
scene.setExtras(extras);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await out.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
const outPath = at(cfg.out); await io.write(outPath, out); src.close();
console.log('tris', total, 'meshes', buckets.size, 'size', fs.statSync(outPath).size, '->', path.relative(ROOT, outPath));
console.log('per group', JSON.stringify(grpTri));
console.log('extras', JSON.stringify(extras));
