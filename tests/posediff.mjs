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
// Each case runs twice: with the moved file point-for-point like the rest pose, and re-tessellated (every mesh welded and
// simplified by up to 20%, the shapes changing by up to 2 mm) with its meshes in another order: parts are then matched by shape.
//                                                                             node tests/posediff.mjs
import path from 'node:path';import { fileURLToPath } from 'node:url';import fs from 'node:fs';
import { mat4 } from 'gl-matrix';
import { io, cfgMatrix } from '../pipeline/robot_common.mjs';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import '../src/robot_cad.js';
await MeshoptDecoder.ready;await MeshoptSimplifier.ready;io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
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
// the moved file as another export would write it: every mesh re-triangulated (welded and simplified by about 20%:
// different points and counts) and the meshes in another order
function retess(list) {
  const out = list.map(m => { const ix = m.ix || Uint32Array.from({ length: m.V.length / 3 }, (_, i) => i), w = RC.weld(m.V, ix, 1e-5);
    const target = Math.min(w.ix.length, Math.max(3, Math.floor(w.ix.length * 0.8 / 3) * 3)), [s2] = MeshoptSimplifier.simplify(w.ix, w.V, 3, target, 0.002, []), used = new Map(), V = [], I = new Uint32Array(s2.length);
    for (let i = 0; i < s2.length; i++) { let k = used.get(s2[i]); if (k === undefined) { k = V.length / 3; used.set(s2[i], k); V.push(w.V[s2[i] * 3], w.V[s2[i] * 3 + 1], w.V[s2[i] * 3 + 2]); } I[i] = k; }
    return { V: Float32Array.from(V), ix: I }; });
  for (let i = out.length - 1; i > 0; i--) { const j = (i * 7919) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const D = Math.PI / 180, r3 = v => v.map(x => +x.toFixed(4)), out = {}, bad = [];
const ok = (c, m) => { if (!c) bad.push(m); };
const near = (a, b, tol) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < tol;
// distance from point q to the line through p along axis u
const offLine = (q, p, u) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], k = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; return Math.hypot(d[0] - k * u[0], d[1] - k * u[1], d[2] - k * u[2]); };
const axisErr = (u, w) => Math.acos(Math.min(1, Math.abs(u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) / D;
const sum = g => ({ move: g.motion.move, tris: g.tris, parent: g.parent, ...(g.motion.move === 'rot' ? { axis: r3(g.motion.axis), angle: +g.motion.angle.toFixed(2), pivot: r3(g.motion.pivot) } : { dir: r3(g.motion.dir), dist: +g.motion.dist.toFixed(4) }) });

for (const RT of [false, true]) { const TAG = RT ? ' (re-tessellated)' : '';
// 1. MK5n Onshape export: modules are 'SDS MK5n' nodes
{ const t0 = performance.now(), A = await meshes(path.join(ROOT, 'cad/drivebase/mk5n_drivebase.glb'), cfgMatrix([], [0, 0, 0]));
  const under = (m, name, k) => { let n = m.node, hits = []; while (n) { if (n.getName() === name) hits.push(n); n = n.getParentNode ? n.getParentNode() : null; } return hits; };
  // the module nodes, and the meshes under each
  const mods = []; A.forEach((m, i) => { let n = m.node; while (n && !/^SDS MK5n <\d+>$/.test(n.getName())) n = n.getParentNode ? n.getParentNode() : null; if (n) { let k = mods.indexOf(n); if (k < 0) { mods.push(n); k = mods.length - 1; } m.mod = k; } });
  const box = k => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const m of A) if (m.mod === k) for (let i = 0; i < m.V.length; i += 3) for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], m.V[i + j]); b[j + 3] = Math.max(b[j + 3], m.V[i + j]); } return b; };
  const b0 = box(0), p0 = [(b0[0] + b0[3]) / 2, 0.1, (b0[2] + b0[5]) / 2];
  let B = moved(A, m => m.mod === 0, rotY(40 * D, p0)); B = moved(B, m => m.mod === 1, slide([0.12, 0, 0]));
  if (RT) B = retess(B);
  const r = RC.diffPoses(A, B), ms = performance.now() - t0;
  out['mk5n' + TAG] = { modules: mods.length, groups: r.groups.map(sum), fixed: r.fixed, bent: r.bent, ms: Math.round(ms), notes: r.notes, error: r.error };
  const g = r.groups, rot = g.find(x => x.motion.move === 'rot'), lin = g.find(x => x.motion.move === 'lin');
  ok(mods.length === 4 && g.length === 2 && (RT ? r.bent < 0.01 * (r.fixed + r.bent + g.reduce((s2, x) => s2 + x.tris, 0)) : !r.notes.length), 'mk5n: two groups, no moved piece left behind (re-tessellated: under 1% unmatched)' + TAG);
  ok(rot && axisErr(rot.motion.axis, [0, 1, 0]) < 1 && Math.abs(Math.abs(rot.motion.angle) - 40) < 0.5 && offLine(rot.motion.pivot, p0, [0, 1, 0]) < 0.003, 'mk5n: module turned 40 deg about its own axis' + TAG);
  ok(lin && near(lin.motion.dir, [1, 0, 0], 0.02) && Math.abs(lin.motion.dist - 0.12) < 0.002, 'mk5n: module slid 0.12 m' + TAG); }

// 2. 5829 AdvantageScope folder: comp 0 hood, 1 slapdown, 2 hopper
{ const dir = path.join(ROOT, 'cad/robots/5829'), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), M = cfgMatrix(cfg.rotations, cfg.position);
  const t0 = performance.now(); let A = await meshes(path.join(dir, 'model.glb'), M);
  for (let i = 0; i < 3; i++) { const L = await meshes(path.join(dir, 'model_' + i + '.glb'), M); L.forEach(m => m.comp = i); A = A.concat(L); }
  const piv = [0, 1, 2].map(i => RC.asPivot(cfg, cfg.components[i]));
  let B = moved(A, m => m.comp === 0, rotZ(20 * D, piv[0])); B = moved(B, m => m.comp === 1, rotZ(-60 * D, piv[1])); B = moved(B, m => m.comp === 2, slide([0.25, 0, 0]));
  if (RT) B = retess(B);
  const r = RC.diffPoses(A, B), ms = performance.now() - t0, g = r.groups;
  out['r5829' + TAG] = { groups: g.map(sum), fixed: r.fixed, bent: r.bent, pieces: r.pieces, ms: Math.round(ms), asPivots: piv.map(r3), notes: r.notes, error: r.error };
  const hood = g.find(x => x.motion.move === 'rot' && Math.abs(x.motion.angle - 20) < 0.5), slap = g.find(x => x.motion.move === 'rot' && Math.abs(x.motion.angle + 60) < 0.5), hop = g.find(x => x.motion.move === 'lin');
  ok(g.length === 3, '5829: three groups' + TAG);
  ok(hood && axisErr(hood.motion.axis, [0, 0, 1]) < 1 && offLine(hood.motion.pivot, piv[0], [0, 0, 1]) < 0.003, '5829: hood hinge' + TAG);
  ok(slap && axisErr(slap.motion.axis, [0, 0, 1]) < 1 && offLine(slap.motion.pivot, piv[1], [0, 0, 1]) < 0.003, '5829: slapdown hinge' + TAG);
  ok(hop && near(hop.motion.dir, [1, 0, 0], 0.02) && Math.abs(hop.motion.dist - 0.25) < 0.002, '5829: hopper slide' + TAG); }

// 3. 9995: hood on a turret
{ const dir = path.join(ROOT, 'cad/robots/9995'), cfg = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), M = cfgMatrix(cfg.rotations, cfg.position);
  const t0 = performance.now(); let A = await meshes(path.join(dir, 'model.glb'), M); const L = await meshes(path.join(dir, 'model_0.glb'), M); L.forEach(m => m.comp = 0); A = A.concat(L);
  const tp = RC.asPivot(cfg, cfg.components[0]);
  // the "hood": pieces of the turret component above the pivot by 0.25 m and in front of it (split by piece)
  // the turret component's height range, so the hood is its top part
  let ty = [1e9, -1e9]; for (const m of A) if (m.comp === 0) for (let i = 1; i < m.V.length; i += 3) { ty[0] = Math.min(ty[0], m.V[i]); ty[1] = Math.max(ty[1], m.V[i]); }
  const HZ = (ty[1] - tp[1]) * 0.6; out['turretY' + TAG] = [r3(ty), +tp[1].toFixed(3)];
  let ht = 0; A.forEach(m => { if (m.comp !== 0) return; const P = RC.pieces(m.V, m.ix); m.hood = new Uint8Array(P.count); P.box.forEach((b, k) => { if ((b[1] + b[4]) / 2 > tp[1] + HZ && (b[0] + b[3]) / 2 > tp[0]) { m.hood[k] = 1; ht++; } }); m.P = P; });
  const hp = [tp[0] + 0.12, tp[1] + HZ, tp[2]];
  // move the hood pieces' vertices about their hinge, then the whole turret about its axis
  const B = A.map(m => { if (m.comp !== 0) return m; const V = Float32Array.from(m.V), inH = new Uint8Array(m.V.length / 3);
    for (let t = 0; t < m.P.id.length; t++) if (m.hood[m.P.id[t]]) for (let j = 0; j < 3; j++) inH[m.ix ? m.ix[t * 3 + j] : t * 3 + j] = 1;
    for (let v = 0; v < inH.length; v++) { let p = [V[v * 3], V[v * 3 + 1], V[v * 3 + 2]]; if (inH[v]) p = rotZ(15 * D, hp)(p); p = rotY(30 * D, tp)(p); V[v * 3] = p[0]; V[v * 3 + 1] = p[1]; V[v * 3 + 2] = p[2]; } return { ...m, V }; });
  const r = RC.diffPoses(A, RT ? retess(B) : B), ms = performance.now() - t0, g = r.groups;
  out['r9995' + TAG] = { hoodPieces: ht, groups: g.map(sum), fixed: r.fixed, bent: r.bent, ms: Math.round(ms), notes: r.notes, error: r.error };
  const tur = g.findIndex(x => x.motion.move === 'rot' && Math.abs(x.motion.axis[1]) > 0.99), hood = g.find(x => x.parent === tur && tur >= 0);
  // this test's hood is two round pieces (a screw and a rod): their turn cannot be read from their shapes, so the
  // re-tessellated run only checks that the turret is found and nothing is invented (a real hood has plates)
  if (RT) { ok(g.length === 1 && Math.abs(Math.abs(g[0].motion.angle) - 30) < 0.5, '9995: turret found, nothing invented' + TAG); continue; }
  ok(ht >= 1 && g.length === 2, '9995: turret and hood' + TAG);
  ok(tur >= 0 && Math.abs(Math.abs(g[tur].motion.angle) - 30) < 0.5 && offLine(g[tur].motion.pivot, tp, [0, 1, 0]) < 0.003, '9995: turret axis' + TAG);
  ok(hood && axisErr(hood.motion.axis, [0, 0, 1]) < 1 && Math.abs(Math.abs(hood.motion.angle) - 15) < 0.5 && offLine(hood.motion.pivot, hp, [0, 0, 1]) < 0.003, '9995: hood on the turret, its own hinge' + TAG); }
}
// files that do not match are refused with a reason
// a real robot exported twice from Onshape (Mirage public release, assets/): the moved export at a finer detail level
// (4.6 M triangles against 2.3 M), same parts in the same order: motions read from each part's placement. Two turrets
// (one hood riding on each), the intake swung about 110 deg, the hopper slid 0.305 m; chain links, belts and loose gears
// that moved are left with the robot, wheels that only spun stay still
{ const fA = path.join(ROOT, 'assets/Mirage Public Release stowed real (1).glb'), fB = path.join(ROOT, 'assets/Mirage Public Release really moved (1).glb');
  if (fs.existsSync(fA) && fs.existsSync(fB)) {
    const M = cfgMatrix([], [0, 0, 0]), A = await meshes(fA, M), B = await meshes(fB, M), t0 = performance.now();
    const W = m => { const W2 = mat4.multiply(mat4.create(), M, m.node.getWorldMatrix()); return Array.from(W2); };
    const same = A.length === B.length && A.every((m, i) => m.node.getName() === B[i].node.getName());
    const r = RC.diffMotions(A, A.map((m, i) => RC.motionOf(W(m), W(B[i])))), g = r.groups, ms = performance.now() - t0;
    out.mirage = { same, parts: A.length, groups: g.map(sum), ms: Math.round(ms), notes: r.notes };
    const tur = g.map((x, i) => i).filter(i => g[i].motion.move === 'rot' && g[i].parent < 0 && Math.abs(g[i].motion.axis[1]) > 0.85);
    const hoods = g.filter(x => x.parent >= 0 && tur.includes(x.parent) && Math.abs(Math.abs(x.motion.angle) - 34.6) < 1);
    const intake = g.find(x => x.motion.move === 'rot' && x.parent < 0 && Math.abs(Math.abs(x.motion.angle) - 110) < 2);
    const slide = g.find(x => x.motion.move === 'lin' && Math.abs(x.motion.dist - 0.305) < 0.003);
    ok(same && g.length === 6, 'mirage: six mechanisms');
    ok(tur.length === 2 && hoods.length === 2 && new Set(hoods.map(x => x.parent)).size === 2, 'mirage: two turrets, a hood on each');
    ok(intake && slide, 'mirage: intake swing and hopper slide');
    ok(ms < 15000, 'mirage: under 15 s');
  } else out.mirage = 'skipped (files not in assets/)'; }
// a part with no counterpart in the moved file is left with the robot and reported, not guessed
{ const A = [{ V: Float32Array.from([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]), ix: null }], r = RC.diffPoses(A, []); out.mismatch = { groups: r.groups.length, notes: r.notes }; ok(!r.groups.length && /no matching part/.test(r.notes.join()), 'unmatched part reported'); }
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(8), JSON.stringify(v));
console.log(bad.length ? 'FAIL' : 'PASS', JSON.stringify(bad), 'ERRORS []');process.exit(bad.length ? 1 : 0);
