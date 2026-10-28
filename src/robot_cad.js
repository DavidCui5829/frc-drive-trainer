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

G.RobotCAD = { cfgMatrix, asPivot, measure, sortChassis, weld, creaseNormals, pieces, sameBox, MOD_HALF };
})(typeof window !== 'undefined' ? window : globalThis);
