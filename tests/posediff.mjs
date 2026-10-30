// Moving parts from two exports of the same robot (RobotCAD.diffPoses, src/robot_cad.js), on real CAD. The moved pose is
// made from the rest pose by moving chosen parts by known amounts about known hinges; the detector must find each moving
// group, its type of motion, its hinge (pivot within 3 mm, axis within 1 deg) or slide direction, and its travel, and
// leave everything else with the robot.
// - MK5n drive base (raw Onshape GLB, Z up, named parts): one module turned 40 deg about its own vertical axis, another
//   slid 0.12 m forward
// - 5829 (AdvantageScope folder): hood tilted 20 deg, slapdown swung -60 deg about their AdvantageScope pivots, hopper
//   slid 0.25 m forward
// - a hood riding on a turret (9995: the turret component's top pieces in front of the pivot): hood tilted 15 deg, then
//   the whole turret turned 30 deg: the hood is found as the turret's child with its own 15 deg hinge
//                                                                             node tests/posediff.mjs
import path from 'node:path';import { fileURLToPath } from 'node:url';import fs from 'node:fs';
import { mat4 } from 'gl-matrix';
import { io, cfgMatrix } from '../pipeline/robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';
import '../src/robot_cad.js';
await MeshoptDecoder.ready;io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const RC = globalThis.RobotCAD, ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// meshes in the robot frame, in file order, with the node each came from
async function meshes(file, M) {
  const doc = await io.read(file), out = [];
  for (const n of doc.getRoot().listNodes()) { const mesh = n.getMesh(); if (!mesh) continue; const W = mat4.multiply(mat4.create(), M, n.getWorldMatrix());
    for (const p of mesh.listPrimitives()) { const a = p.getAttribute('POSITION'); if (!a) continue; const cnt = a.getCount(), t = [0, 0, 0], V = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) { a.getElement(i, t); V[i * 3] = W[0] * t[0] + W[4] * t[1] + W[8] * t[2] + W[12]; V[i * 3 + 1] = W[1] * t[0] + W[5] * t[1] + W[9] * t[2] + W[13]; V[i * 3 + 2] = W[2] * t[0] + W[6] * t[1] + W[10] * t[2] + W[14]; }
      const ix = p.getIndices(); out.push({ V, ix: ix ? Uint32Array.from(ix.getArray()) : null, node: n, file }); } }
  return out;
}
const rotY = (a, p) => v => { const dx = v[0] - p[0], dz = v[2] - p[2], c = Math.cos(a), s = Math.sin(a); return [p[0] + c * dx + s * dz, v[1], p[2] - s * dx + c * dz]; };
const rotZ = (a, p) => v => { const dx = v[0] - p[0], dy = v[1] - p[1], c = Math.cos(a), s = Math.sin(a); return [p[0] + c * dx - s * dy, p[1] + s * dx + c * dy, v[2]]; };
const slide = d => v => [v[0] + d[0], v[1] + d[1], v[2] + d[2]];
function moved(list, pick, fn) { return list.map((m, i) => { if (!pick(m, i)) return m; const V = new Float32Array(m.V.length); for (let k = 0; k < V.length; k += 3) { const r = fn([m.V[k], m.V[k + 1], m.V[k + 2]]); V[k] = r[0]; V[k + 1] = r[1]; V[k + 2] = r[2]; } return { ...m, V }; }); }
const D = Math.PI / 180, r3 = v => v.map(x => +x.toFixed(4)), out = {}, bad = [];
const ok = (c, m) => { if (!c) bad.push(m); };
const near = (a, b, tol) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < tol;
// distance from point q to the line through p along axis u
const offLine = (q, p, u) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], k = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; return Math.hypot(d[0] - k * u[0], d[1] - k * u[1], d[2] - k * u[2]); };
const axisErr = (u, w) => Math.acos(Math.min(1, Math.abs(u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) / D;
const sum = g => ({ move: g.motion.move, tris: g.tris, parent: g.parent, ...(g.motion.move === 'rot' ? { axis: r3(g.motion.axis), angle: +g.motion.angle.toFixed(2), pivot: r3(g.motion.pivot) } : { dir: r3(g.motion.dir), dist: +g.motion.dist.toFixed(4) }) });

// 1. MK5n Onshape export: modules are 'SDS MK5n' nodes
{ const t0 = performance.now(), A = await meshes(path.join(ROOT, 'cad/drivebase/mk5n_drivebase.glb'), cfgMatrix([], [0, 0, 0]));
  const under = (m, name, k) => { let n = m.node, hits = []; while (n) { if (n.getName() === name) hits.push(n); n = n.getParentNode ? n.getParentNode() : null; } return hits; };
  // the module nodes, and the meshes under each
  const mods = []; A.forEach((m, i) => { let n = m.node; while (n && !/^SDS MK5n <\d+>$/.test(n.getName())) n = n.getParentNode ? n.getParentNode() : null; if (n) { let k = mods.indexOf(n); if (k < 0) { mods.push(n); k = mods.length - 1; } m.mod = k; } });
  const box = k => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const m of A) if (m.mod === k) for (let i = 0; i < m.V.length; i += 3) for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], m.V[i + j]); b[j + 3] = Math.max(b[j + 3], m.V[i + j]); } return b; };
  const b0 = box(0), p0 = [(b0[0] + b0[3]) / 2, 0.1, (b0[2] + b0[5]) / 2];
  let B = moved(A, m => m.mod === 0, rotY(40 * D, p0)); B = moved(B, m => m.mod === 1, slide([0.12, 0, 0]));
  const r = RC.diffPoses(A, B), ms = performance.now() - t0;
  out.mk5n = { modules: mods.length, groups: r.groups.map(sum), fixed: r.fixed, bent: r.bent, ms: Math.round(ms), notes: r.notes, error: r.error };
  const g = r.groups, rot = g.find(x => x.motion.move === 'rot'), lin = g.find(x => x.motion.move === 'lin');
  ok(mods.length === 4 && g.length === 2 && !r.notes.length, 'mk5n: two groups, no moved piece left behind');
  ok(rot && axisErr(rot.motion.axis, [0, 1, 0]) < 1 && Math.abs(Math.abs(rot.motion.angle) - 40) < 0.5 && offLine(rot.motion.pivot, p0, [0, 1, 0]) < 0.003, 'mk5n: module turned 40 deg about its own axis');
  ok(lin && near(lin.motion.dir, [1, 0, 0], 0.02) && Math.abs(lin.motion.dist - 0.12) < 0.002, 'mk5n: module slid 0.12 m'); }

// 2. 5829 AdvantageScope folder: comp 0 hood, 1 slapdown, 2 hopper
{ const dir = path.join(ROOT, 'cad/robots/5829'), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), M = cfgMatrix(cfg.rotations, cfg.position);
  const t0 = performance.now(); let A = await meshes(path.join(dir, 'model.glb'), M);
  for (let i = 0; i < 3; i++) { const L = await meshes(path.join(dir, 'model_' + i + '.glb'), M); L.forEach(m => m.comp = i); A = A.concat(L); }
  const piv = [0, 1, 2].map(i => RC.asPivot(cfg, cfg.components[i]));
  let B = moved(A, m => m.comp === 0, rotZ(20 * D, piv[0])); B = moved(B, m => m.comp === 1, rotZ(-60 * D, piv[1])); B = moved(B, m => m.comp === 2, slide([0.25, 0, 0]));
  const r = RC.diffPoses(A, B), ms = performance.now() - t0, g = r.groups;
  out.r5829 = { groups: g.map(sum), fixed: r.fixed, bent: r.bent, pieces: r.pieces, ms: Math.round(ms), asPivots: piv.map(r3), notes: r.notes, error: r.error };
  const hood = g.find(x => x.motion.move === 'rot' && Math.abs(x.motion.angle - 20) < 0.5), slap = g.find(x => x.motion.move === 'rot' && Math.abs(x.motion.angle + 60) < 0.5), hop = g.find(x => x.motion.move === 'lin');
  ok(g.length === 3, '5829: three groups');
  ok(hood && axisErr(hood.motion.axis, [0, 0, 1]) < 1 && offLine(hood.motion.pivot, piv[0], [0, 0, 1]) < 0.003, '5829: hood hinge');
  ok(slap && axisErr(slap.motion.axis, [0, 0, 1]) < 1 && offLine(slap.motion.pivot, piv[1], [0, 0, 1]) < 0.003, '5829: slapdown hinge');
  ok(hop && near(hop.motion.dir, [1, 0, 0], 0.02) && Math.abs(hop.motion.dist - 0.25) < 0.002, '5829: hopper slide'); }

// 3. 9995: hood on a turret
{ const dir = path.join(ROOT, 'cad/robots/9995'), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), M = cfgMatrix(cfg.rotations, cfg.position);
  const t0 = performance.now(); let A = await meshes(path.join(dir, 'model.glb'), M); const L = await meshes(path.join(dir, 'model_0.glb'), M); L.forEach(m => m.comp = 0); A = A.concat(L);
  const tp = RC.asPivot(cfg, cfg.components[0]);
  // the "hood": pieces of the turret component above the pivot by 0.25 m and in front of it (split by piece)
  // the turret component's height range, so the hood is its top part
  let ty = [1e9, -1e9]; for (const m of A) if (m.comp === 0) for (let i = 1; i < m.V.length; i += 3) { ty[0] = Math.min(ty[0], m.V[i]); ty[1] = Math.max(ty[1], m.V[i]); }
  const HZ = (ty[1] - tp[1]) * 0.6; out.turretY = [r3(ty), +tp[1].toFixed(3)];
  let ht = 0; A.forEach(m => { if (m.comp !== 0) return; const P = RC.pieces(m.V, m.ix); m.hood = new Uint8Array(P.count); P.box.forEach((b, k) => { if ((b[1] + b[4]) / 2 > tp[1] + HZ && (b[0] + b[3]) / 2 > tp[0]) { m.hood[k] = 1; ht++; } }); m.P = P; });
  const hp = [tp[0] + 0.12, tp[1] + HZ, tp[2]];
  // move the hood pieces' vertices about their hinge, then the whole turret about its axis
  const B = A.map(m => { if (m.comp !== 0) return m; const V = Float32Array.from(m.V), inH = new Uint8Array(m.V.length / 3);
    for (let t = 0; t < m.P.id.length; t++) if (m.hood[m.P.id[t]]) for (let j = 0; j < 3; j++) inH[m.ix ? m.ix[t * 3 + j] : t * 3 + j] = 1;
    for (let v = 0; v < inH.length; v++) { let p = [V[v * 3], V[v * 3 + 1], V[v * 3 + 2]]; if (inH[v]) p = rotZ(15 * D, hp)(p); p = rotY(30 * D, tp)(p); V[v * 3] = p[0]; V[v * 3 + 1] = p[1]; V[v * 3 + 2] = p[2]; } return { ...m, V }; });
  const r = RC.diffPoses(A, B), ms = performance.now() - t0, g = r.groups;
  out.r9995 = { hoodPieces: ht, groups: g.map(sum), fixed: r.fixed, bent: r.bent, ms: Math.round(ms), notes: r.notes, error: r.error };
  const tur = g.findIndex(x => x.motion.move === 'rot' && Math.abs(x.motion.axis[1]) > 0.99), hood = g.find(x => x.parent === tur && tur >= 0);
  ok(ht >= 1 && g.length === 2, '9995: turret and hood');
  ok(tur >= 0 && Math.abs(Math.abs(g[tur].motion.angle) - 30) < 0.5 && offLine(g[tur].motion.pivot, tp, [0, 1, 0]) < 0.003, '9995: turret axis');
  ok(hood && axisErr(hood.motion.axis, [0, 0, 1]) < 1 && Math.abs(Math.abs(hood.motion.angle) - 15) < 0.5 && offLine(hood.motion.pivot, hp, [0, 0, 1]) < 0.003, '9995: hood on the turret, its own hinge'); }
// files that do not match are refused with a reason
{ const A = [{ V: new Float32Array(9), ix: null }], r = RC.diffPoses(A, []); out.mismatch = r.error; ok(/different parts/.test(r.error || ''), 'mismatch refused'); }
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(8), JSON.stringify(v));
console.log(bad.length ? 'FAIL' : 'PASS', JSON.stringify(bad), 'ERRORS []');process.exit(bad.length ? 1 : 0);
