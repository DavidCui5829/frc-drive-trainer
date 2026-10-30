/* Robot CAD core, shared by the in-page robot editor (src/robot_editor.js, injected by build.py) and the Node importer
   (pipeline/import/measure.mjs, which loads this file for its side effect). Plain functions over triangle lists, no
   three.js and no DOM.
   A mesh record is {V: Float32Array of xyz in the robot frame (three.js axes: x forward, y up, z right; metres),
   ix: Uint32Array of triangle indices or null, color: [r,g,b,a]}. The rules match pipeline/build_robot.mjs. */
(function (G) {
'use strict';
const MOD_HALF = 0.0667;    // swerve module half width past its wheel centre (build_robot.mjs): module centre -> frame edge
const triCount = m => (m.ix ? m.ix.length : m.V.length / 3) / 3;
const corner = (m, t, j) => (m.ix ? m.ix[t * 3 + j] : t * 3 + j) * 3;

// AdvantageScope config rotations/position -> 4x4 column-major matrix from model coordinates to the robot frame
// (same as pipeline/robot_common.mjs cfgMatrix, written without gl-matrix)
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function rot(axis, deg) { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  if (axis === 'x') return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  if (axis === 'y') return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function cfgMatrix(rotations, position) {
  let R = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of rotations || []) R = mul(rot(r.axis, r.degrees), R);
  const p = position || [0, 0, 0], T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
  const toThree = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];   // AdvantageScope (x fwd, y left, z up) -> (x, z, -y)
  return mul(toThree, mul(T, R)); }
// AdvantageScope component pivot in the robot frame: position - zeroedPosition, mapped (x, z, -y)
function asPivot(cfg, c) { const p = cfg.position || [0, 0, 0], z = c.zeroedPosition || [0, 0, 0]; return [p[0] - z[0], p[2] - z[2], -(p[1] - z[1])]; }

/* Measure the fixed part of a robot (meshes) plus its moving parts at rest (extra, only for the overall height):
   wheel floor contacts -> module positions; bounds -> bumper box; module offset -> frame; the lowest point inside the
   frame away from the modules (belly) and outside it (bumper bottom); surface-weighted height as a CG guess. */
function measure(meshes, extra, opts) {
  opts = opts || {}; const notes = [], floorY = opts.floorTol || 0.008;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], q = {};
  for (const m of meshes) { const V = m.V; for (let i = 0; i < V.length; i += 3) {
    for (let k = 0; k < 3; k++) { if (V[i + k] < lo[k]) lo[k] = V[i + k]; if (V[i + k] > hi[k]) hi[k] = V[i + k]; }
    if (V[i + 1] < floorY) { const key = (V[i] > 0 ? 'F' : 'B') + (V[i + 2] < 0 ? 'L' : 'R'); (q[key] || (q[key] = [])).push(V[i], V[i + 2]); } } }
  if (lo[0] > hi[0]) return null;
  const mods = {};
  for (const k of Object.keys(q)) { const pts = q[k]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } mods[k] = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }; }
  const mc = Object.values(mods);
  if (mc.length !== 4) notes.push('found ' + mc.length + ' wheel contact groups on the floor (expected 4): check the orientation so the wheels touch the floor');
  if (lo[1] < -0.01) notes.push('geometry ' + (-lo[1]).toFixed(3) + ' m below the floor: the position offset is probably wrong');
  const modX = mc.length ? Math.max(...mc.map(m => Math.abs(m.x))) : null, modY = mc.length ? Math.max(...mc.map(m => Math.abs(m.z))) : null;
  const fx = modX != null ? modX + MOD_HALF : null, fz = modY != null ? modY + MOD_HALF : null;
  if (mc.length === 4) { const a = (k, c) => mods[k] ? Math.abs(mods[k][c]) : 0, asym = Math.max(Math.abs(a('FL', 'x') - a('BL', 'x')), Math.abs(a('FL', 'z') - a('FR', 'z')));
    if (asym > 0.01) notes.push('modules are not symmetric about the robot centre (' + asym.toFixed(3) + ' m): the sim places them symmetrically'); }
  let belly = 1e9, bumpBot = 1e9, aSum = 0, ayS = 0;
  const RM = opts.modR || 0.078, inMod = (x, z) => mc.some(m => Math.hypot(x - m.x, z - m.z) < RM);
  for (const m of meshes) { const V = m.V, n = triCount(m);
    for (let t = 0; t < n; t++) { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
      const x = (V[a] + V[b] + V[c]) / 3, y = Math.min(V[a + 1], V[b + 1], V[c + 1]), z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
      if (fx != null) { const out = Math.abs(x) > fx + 0.004 || Math.abs(z) > fz + 0.004; if (out) { if (y < bumpBot && y > 0.003) bumpBot = y; } else if (!inMod(x, z) && y > 0.003 && y < belly) belly = y; }
      const ar = area(V, a, b, c); aSum += ar; ayS += ar * (V[a + 1] + V[b + 1] + V[c + 1]) / 3; } }
  let top = hi[1];
  for (const m of extra || []) for (let i = 1; i < m.V.length; i += 3) if (m.V[i] > top) top = m.V[i];
  return { modules: mods, modX, modY, hx: Math.max(-lo[0], hi[0]), hy: Math.max(-lo[2], hi[2]), bumper: { x0: lo[0], x1: hi[0], z0: lo[2], z1: hi[2] },
    frameHX: fx, frameHY: fz, heightCAD: top, belly: belly < 1e8 ? belly : null, bumperBottom: bumpBot < 1e8 ? bumpBot : null,
    // CG height guess: surface-weighted height of the fixed model (0.206 m vs 0.22 estimated for 9995, 0.205 vs 0.203 in the 5829 code)
    cgH: aSum ? ayS / aSum : null, notes };
}
function area(V, a, b, c) { const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }

/* Sort the fixed model's triangles the way build_robot.mjs does: the CAD's own swerve modules are cut out (the sim
   draws MK5n modules at the measured positions), everything low and outside the frame is bumper, the rest is kept.
   Returns per mesh {keep, bumper} index arrays, and the bumper colour (the colour with the most area in that band). */
function sortChassis(meshes, M, opts) {
  opts = opts || {};
  const mc = Object.values(M.modules || {}), RM = opts.modR || 0.078, HM = opts.modH || 0.23, top = opts.bumperTop || 0.19;
  const fx = M.frameHX, fz = M.frameHY, can = fx != null && fz != null;
  const inMod = (x, y, z) => y < HM && mc.some(m => Math.hypot(x - m.x, z - m.z) < RM);
  const isBump = (x, y, z) => can && y < top && (Math.abs(x) > fx + 0.004 || Math.abs(z) > fz + 0.004);
  const byCol = new Map(), out = [];
  let cut = 0;
  for (const m of meshes) { const V = m.V, n = triCount(m), keep = [], bump = [], col = m.color || [0.5, 0.5, 0.5, 1];
    for (let t = 0; t < n; t++) { const a = corner(m, t, 0), b = corner(m, t, 1), c = corner(m, t, 2);
      const x = (V[a] + V[b] + V[c]) / 3, y = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3, id = [a / 3, b / 3, c / 3];
      if (inMod(x, y, z)) { cut++; continue; }
      if (isBump(x, y, z)) { bump.push(...id); const k = col.slice(0, 3).map(v => v.toFixed(3)).join(','); byCol.set(k, (byCol.get(k) || 0) + area(V, a, b, c)); }
      else keep.push(...id); }
    out.push({ keep: new Uint32Array(keep), bumper: new Uint32Array(bump) }); }
  let best = null, ba = -1; for (const [k, a] of byCol) if (a > ba) { ba = a; best = k; }
  return { parts: out, cut, bumperColor: best ? best.split(',').map(Number) : null };
}

// merge vertices on the same tol grid point (CAD exports repeat them per face) so the simplifier can collapse across
// faces; drops triangles that become degenerate. An open-addressing hash on the integer grid keeps it fast for
// millions of vertices.
function weld(V, ix, tol) {
  const inv = 1 / (tol || 1e-4), nv = V.length / 3;
  let cap = 1; while (cap < nv * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), Q = new Int32Array(nv * 3), rem = new Uint32Array(nv), out = new Float32Array(nv * 3);
  let n = 0;
  for (let i = 0; i < nv; i++) {
    const x = Math.round(V[i * 3] * inv), y = Math.round(V[i * 3 + 1] * inv), z = Math.round(V[i * 3 + 2] * inv);
    let hsh = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), j;
    for (;;) { j = table[hsh]; if (j < 0) { j = n++; table[hsh] = j; Q[j * 3] = x; Q[j * 3 + 1] = y; Q[j * 3 + 2] = z; out[j * 3] = V[i * 3]; out[j * 3 + 1] = V[i * 3 + 1]; out[j * 3 + 2] = V[i * 3 + 2]; break; }
      if (Q[j * 3] === x && Q[j * 3 + 1] === y && Q[j * 3 + 2] === z) break; hsh = (hsh + 1) & (cap - 1); }
    rem[i] = j; }
  const I = new Uint32Array(ix.length); let m = 0;
  for (let t = 0; t < ix.length; t += 3) { const a = rem[ix[t]], b = rem[ix[t + 1]], c = rem[ix[t + 2]]; if (a === b || b === c || a === c) continue; I[m++] = a; I[m++] = b; I[m++] = c; }
  return { V: out.slice(0, n * 3), ix: I.slice(0, m) };
}

// smooth normals that do not smooth across edges sharper than `deg` (build_robot.mjs CREASE, 38 by default): returns
// new positions, normals and indices with vertices split where faces meet at a crease
function creaseNormals(V, ix, deg) {
  const cosT = Math.cos((deg || 38) * Math.PI / 180), nt = ix.length / 3, nv = V.length / 3;
  const fa = new Float32Array(nt * 3), fu = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) { const a = ix[3 * t] * 3, b = ix[3 * t + 1] * 3, c = ix[3 * t + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1e-12;
    fa[3 * t] = nx; fa[3 * t + 1] = ny; fa[3 * t + 2] = nz; fu[3 * t] = nx / l; fu[3 * t + 1] = ny / l; fu[3 * t + 2] = nz / l; }
  const cnt = new Uint32Array(nv + 1); for (let i = 0; i < ix.length; i++) cnt[ix[i] + 1]++; for (let i = 0; i < nv; i++) cnt[i + 1] += cnt[i];
  const adj = new Uint32Array(ix.length), fill = cnt.slice(); for (let i = 0; i < ix.length; i++) adj[fill[ix[i]]++] = (i / 3) | 0;
  const P = [], N = [], I = new Uint32Array(ix.length), key = new Map();
  for (let i = 0; i < ix.length; i++) { const v = ix[i], t = (i / 3) | 0; let nx = 0, ny = 0, nz = 0;
    for (let k = cnt[v]; k < cnt[v + 1]; k++) { const f = adj[k]; if (fu[3 * f] * fu[3 * t] + fu[3 * f + 1] * fu[3 * t + 1] + fu[3 * f + 2] * fu[3 * t + 2] >= cosT) { nx += fa[3 * f]; ny += fa[3 * f + 1]; nz += fa[3 * f + 2]; } }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const kk = v * 1e6 + (Math.round(nx * 40) + 50) * 1e4 + (Math.round(ny * 40) + 50) * 100 + (Math.round(nz * 40) + 50);
    let id = key.get(kk); if (id === undefined) { id = P.length / 3; key.set(kk, id); P.push(V[3 * v], V[3 * v + 1], V[3 * v + 2]); N.push(nx, ny, nz); } I[i] = id; }
  return { V: new Float32Array(P), N: new Float32Array(N), ix: I };
}

// connected pieces of a mesh (vertices merged on a 0.1 mm grid, so faces that only share positions still join): a
// piece id per triangle and each piece's bounding box. A CAD export merged into one mesh per colour comes apart into
// its plates, tubes and rollers this way.
function pieces(V, ix, tol) {
  const nt = ix ? ix.length / 3 : V.length / 9, w = weldMap(V, tol || 1e-4), par = new Int32Array(w.n).map((_, i) => i);
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const cv = (t, j) => w.rem[ix ? ix[t * 3 + j] : t * 3 + j];
  for (let t = 0; t < nt; t++) { const a = find(cv(t, 0)), b = find(cv(t, 1)), c = find(cv(t, 2)); par[a] = b; par[find(c)] = find(b); }
  const id = new Int32Array(nt), map = new Map(), box = [];
  for (let t = 0; t < nt; t++) { const r = find(cv(t, 0)); let k = map.get(r); if (k === undefined) { k = box.length; map.set(r, k); box.push([1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); } id[t] = k;
    const b = box[k]; for (let j = 0; j < 3; j++) { const v = (ix ? ix[t * 3 + j] : t * 3 + j) * 3; for (let q = 0; q < 3; q++) { if (V[v + q] < b[q]) b[q] = V[v + q]; if (V[v + q] > b[q + 3]) b[q + 3] = V[v + q]; } } }
  return { id, count: box.length, box };
}
// vertex -> merged vertex on the tol grid (the hash in weld())
function weldMap(V, tol) {
  const inv = 1 / tol, nv = V.length / 3; let cap = 1; while (cap < nv * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), Q = new Int32Array(nv * 3), rem = new Uint32Array(nv); let n = 0;
  for (let i = 0; i < nv; i++) { const x = Math.round(V[i * 3] * inv), y = Math.round(V[i * 3 + 1] * inv), z = Math.round(V[i * 3 + 2] * inv);
    let hsh = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1), j;
    for (;;) { j = table[hsh]; if (j < 0) { j = n++; table[hsh] = j; Q[j * 3] = x; Q[j * 3 + 1] = y; Q[j * 3 + 2] = z; break; } if (Q[j * 3] === x && Q[j * 3 + 1] === y && Q[j * 3 + 2] === z) break; hsh = (hsh + 1) & (cap - 1); }
    rem[i] = j; }
  return { rem, n };
}
// the same piece of CAD in two exports: bounding boxes with the same centre (6 mm) and size (4 mm or 10 %), the rule
// build_robot.mjs uses to drop the baked-in copy of a separately exported part
function sameBox(a, b) { for (let k = 0; k < 3; k++) { const ca = (a[k] + a[k + 3]) / 2, cb = (b[k] + b[k + 3]) / 2, da = a[k + 3] - a[k], db = b[k + 3] - b[k];
  if (Math.abs(ca - cb) > 0.006 || Math.abs(da - db) > Math.max(0.004, 0.1 * db)) return false; } return true; }

/* ---------------- moving parts from two exports of the same robot ----------------
   The team exports the robot twice from the same assembly: once at rest, once with its mechanisms moved (intake
   deployed, turret turned, hood up). The two files have the same meshes in the same order (an export only changes
   where each part sits), so every piece of the rest pose has its own vertices in the moved pose. Per piece:
   - every sampled vertex within 1.5 mm of where it was: fixed (part of the robot);
   - otherwise the rigid motion that takes it there (Horn's quaternion fit, residual under 2 mm) - a piece that bent
     instead is reported, not used.
   Pieces whose motions agree (rotation within 1.5 deg, and 4 mm at the piece) move together: one mechanism each. A
   mechanism's motion gives its hinge axis and pivot (the line the rotation turns about, the point on it nearest the
   mechanism) or its slide direction, and how far it went. A motion that is another mechanism's motion followed by a
   hinge of its own (a hood on a turret that turned too) is split into the parent and its own hinge.
   meshesA / meshesB: [{V, ix}] in the robot frame (x forward, y up, z right), same order and vertex counts.
   Returns {groups: [{parts: [{mesh, tris}], tris, box, motion, parent}], fixed, bent, notes} */
// 4x4 symmetric eigen (Jacobi): the largest eigenvalue's vector
function eig4max(A) {
  const a = A.map(r => r.slice()), v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0; for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-22) break;
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-30) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 4; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 4; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
  }
  let b = 0; for (let i = 1; i < 4; i++) if (a[i][i] > a[b][b]) b = i;
  return [v[0][b], v[1][b], v[2][b], v[3][b]];
}
const qRot = (q, p) => { const [w, x, y, z] = q, [px, py, pz] = p, tx = 2 * (y * pz - z * py), ty = 2 * (z * px - x * pz), tz = 2 * (x * py - y * px);
  return [px + w * tx + (y * tz - z * ty), py + w * ty + (z * tx - x * tz), pz + w * tz + (x * ty - y * tx)]; };
const qMul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const qInv = q => [q[0], -q[1], -q[2], -q[3]];
const qAngle = q => 2 * Math.acos(Math.min(1, Math.abs(q[0])));
// rigid fit (Horn 1987) of point pairs P -> Q: rotation quaternion q, translation t (Q = q P + t), RMS residual
function rigidFit(P, Q) {
  const n = P.length / 3; let pc = [0, 0, 0], qc = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pc[k] += P[i * 3 + k] / n; qc[k] += Q[i * 3 + k] / n; }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S[a][b] += (P[i * 3 + a] - pc[a]) * (Q[i * 3 + b] - qc[b]);
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, -xx + yy - zz, yz + zy], [xy - yx, zx + xz, yz + zy, -xx - yy + zz]];
  let q = eig4max(N); const l = Math.hypot(...q); q = q.map(x => x / l); if (q[0] < 0) q = q.map(x => -x);
  const rp = qRot(q, pc), t = [qc[0] - rp[0], qc[1] - rp[1], qc[2] - rp[2]];
  let e = 0; for (let i = 0; i < n; i++) { const r = qRot(q, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); e += (r[0] + t[0] - Q[i * 3]) ** 2 + (r[1] + t[1] - Q[i * 3 + 1]) ** 2 + (r[2] + t[2] - Q[i * 3 + 2]) ** 2; }
  return { q, t, rms: Math.sqrt(e / n), c: pc };
}
const apply = (T, p) => { const r = qRot(T.q, p); return [r[0] + T.t[0], r[1] + T.t[1], r[2] + T.t[2]]; };
// a motion as a hinge (axis, pivot nearest c, signed angle) or a slide (direction, distance)
function describe(T, c) {
  const ang = qAngle(T.q);
  if (ang < 0.5 * Math.PI / 180) { const d = Math.hypot(...T.t) || 1; return { move: 'lin', dir: T.t.map(x => x / d), dist: d }; }
  const s = Math.sin(ang / 2) || 1; let u = [T.q[1] / s, T.q[2] / s, T.q[3] / s], angle = ang; if (T.q[0] < 0) angle = -angle;
  // (I - R) p = t on the plane through c across the axis: least squares with u.p = u.c
  const R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(e => qRot(T.q, e)), A = [], b = [];
  for (let r = 0; r < 3; r++) { A.push([(r === 0) - R[0][r], (r === 1) - R[1][r], (r === 2) - R[2][r]]); b.push(T.t[r]); }
  A.push(u); b.push(u[0] * c[0] + u[1] * c[1] + u[2] * c[2]);
  const AtA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], Atb = [0, 0, 0];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { Atb[i] += A[r][i] * b[r]; for (let j = 0; j < 3; j++) AtA[i][j] += A[r][i] * A[r][j]; }
  const pivot = solve3(AtA, Atb), slide = u[0] * T.t[0] + u[1] * T.t[1] + u[2] * T.t[2];
  // one way to write each hinge: the axis points along +x, +y or +z (whichever it is closest to), the angle carries the sign
  let big = 0; for (let k = 1; k < 3; k++) if (Math.abs(u[k]) > Math.abs(u[big])) big = k;
  const flip = u[big] < 0 ? -1 : 1;
  return { move: 'rot', axis: u.map(x => x * flip), angle: flip * angle * 180 / Math.PI, pivot, slide: flip * slide };
}
function solve3(A, b) { const d = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = d(A) || 1e-12; return [0, 1, 2].map(k => d(A.map((r, i) => r.map((x, j) => j === k ? b[i] : x))) / D); }
function diffPoses(meshesA, meshesB, opts) {
  opts = opts || {}; const still = opts.still || 0.0015, bentTol = opts.bent || 0.002, notes = [];
  if (meshesA.length !== meshesB.length) return { error: 'the two files have different parts (' + meshesA.length + ' and ' + meshesB.length + ' meshes): export both from the same assembly' };
  const moved = [];   // {mesh, tris, T, c, box, n}
  let fixed = 0, bent = 0, nPieces = 0;
  for (let mi = 0; mi < meshesA.length; mi++) {
    const A = meshesA[mi], B = meshesB[mi];
    if (A.V.length !== B.V.length) return { error: 'part ' + (mi + 1) + ' has a different number of points in the two files: export both from the same assembly, with the same detail' };
    const P = A.pieces || pieces(A.V, A.ix), nt = P.id.length, byP = Array.from({ length: P.count }, () => []);
    for (let t = 0; t < nt; t++) byP[P.id[t]].push(t);
    for (let k = 0; k < P.count; k++) {
      nPieces++;
      const T = byP[k], vs = new Set(); for (const t of T) for (let j = 0; j < 3; j++) vs.add(A.ix ? A.ix[t * 3 + j] : t * 3 + j);
      const all = [...vs], step = Math.max(1, Math.floor(all.length / 96)), pick = []; for (let i = 0; i < all.length; i += step) pick.push(all[i]);
      let mx = 0; for (const v of pick) mx = Math.max(mx, Math.hypot(A.V[v * 3] - B.V[v * 3], A.V[v * 3 + 1] - B.V[v * 3 + 1], A.V[v * 3 + 2] - B.V[v * 3 + 2]));
      if (mx < still) { fixed += T.length; continue; }
      const Pp = new Float64Array(pick.length * 3), Qq = new Float64Array(pick.length * 3);
      pick.forEach((v, i) => { for (let j = 0; j < 3; j++) { Pp[i * 3 + j] = A.V[v * 3 + j]; Qq[i * 3 + j] = B.V[v * 3 + j]; } });
      const f = rigidFit(Pp, Qq);
      if (f.rms > bentTol) { bent += T.length; continue; }
      moved.push({ mesh: mi, tris: T, T: f, c: f.c, box: P.box[k], n: T.length, P: Pp, Q: Qq });
    }
  }
  // pieces moving the same way: one group per motion (largest pieces first, so a group's motion is a well-fitted one)
  moved.sort((a, b) => b.n - a.n);
  const groups = [];
  for (const p of moved) {
    // a piece goes with a group when the group's motion puts its own points where they went (a thin rod or a screw has
    // no well-defined turn of its own, but the group's motion still carries it)
    const fits = G => { let e = 0; for (let i = 0; i < p.P.length; i += 3) { const r = apply(G.T, [p.P[i], p.P[i + 1], p.P[i + 2]]); e = Math.max(e, Math.hypot(r[0] - p.Q[i], r[1] - p.Q[i + 1], r[2] - p.Q[i + 2])); } return e < 0.003; };
    let g = groups.find(fits);
    if (!g) groups.push(g = { T: p.T, parts: [], tris: 0, box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
    g.parts.push({ mesh: p.mesh, tris: p.tris }); g.tris += p.n; for (let k = 0; k < 3; k++) { g.box[k] = Math.min(g.box[k], p.box[k]); g.box[k + 3] = Math.max(g.box[k + 3], p.box[k + 3]); }
  }
  // tiny groups are usually loose hardware (a screw that moved between exports): left with the robot, reported
  const keep = groups.filter(g => g.tris >= (opts.minTris || 60));
  if (keep.length < groups.length) notes.push((groups.length - keep.length) + ' small moved pieces left with the robot');
  for (const g of keep) {
    const c = [(g.box[0] + g.box[3]) / 2, (g.box[1] + g.box[4]) / 2, (g.box[2] + g.box[5]) / 2];
    g.motion = describe(g.T, c); g.parent = -1;
  }
  // a group whose motion is another group's followed by a hinge of its own (a hood that rode on a turret)
  keep.forEach((g, i) => {
    if (g.motion.move !== 'rot') return;
    keep.forEach((P, j) => {
      // P turns about a vertical axis (a turret); g's own motion is judged after taking P's out
      if (i === j || g.parent >= 0 || P.parent >= 0 || P.motion.move !== 'rot' || Math.abs(P.motion.axis[1]) < 0.85) return;
      // relative motion in the rest pose: P^-1 o g
      const qi = qInv(P.T.q), rel = { q: qMul(qi, g.T.q) }, tt = [g.T.t[0] - P.T.t[0], g.T.t[1] - P.T.t[1], g.T.t[2] - P.T.t[2]]; rel.t = qRot(qi, tt);
      const c = [(g.box[0] + g.box[3]) / 2, (g.box[1] + g.box[4]) / 2, (g.box[2] + g.box[5]) / 2], d = describe(rel, c);
      // it sits on P (inside its footprint) and its own hinge is level
      const onP = c[0] > P.box[0] - 0.05 && c[0] < P.box[3] + 0.05 && c[2] > P.box[2] - 0.05 && c[2] < P.box[5] + 0.05;
      if (onP && d.move === 'rot' && Math.abs(d.axis[1]) < 0.3) { g.parent = j; g.motion = d; g.T = rel; }
    });
  });
  return { groups: keep, fixed, bent, pieces: nPieces, notes };
}

G.RobotCAD = { cfgMatrix, asPivot, measure, sortChassis, weld, creaseNormals, pieces, sameBox, MOD_HALF, diffPoses, rigidFit, describe };
})(typeof window !== 'undefined' ? window : globalThis);
