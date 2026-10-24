// Measure a robot CAD export: what ROBOTS needs from the geometry (module positions, bumper box, frame, height, belly
// and bumper clearance, a CG height guess, component pivots). Same frame and rules as build_robot.mjs, so the numbers
// match the model the page draws: three.js robot-local axes, x forward, y up, z to the right (sim y = -z).
// Input: an AdvantageScope custom-asset folder (config.json + model.glb + model_N.glb) or a single .glb plus the
// AdvantageScope-style rotations/position that put it in the robot frame.
import fs from 'fs';
import path from 'path';
import { io, cfgMatrix } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';
import { mat4 } from 'gl-matrix';
await MeshoptDecoder.ready; io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

// robot_common.tris() but reading the raw arrays (getElement per vertex takes minutes on a 4 M triangle export);
// results are cached per document so the passes below transform each mesh once
const triCache = new WeakMap();
function tris(doc, M) {
  let list = triCache.get(doc); if (list && list.M === M) return list;
  list = []; list.M = M;
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const W = mat4.multiply(mat4.create(), M, n.getWorldMatrix());
    for (const p of mesh.listPrimitives()) {
      const a = p.getAttribute('POSITION'); if (!a) continue; const ix = p.getIndices();
      let A = a.getArray(); const cnt = a.getCount();
      if (a.getNormalized() || !(A instanceof Float32Array)) { const t = [0, 0, 0], B = new Float32Array(cnt * 3); for (let i = 0; i < cnt; i++) { a.getElement(i, t); B[i * 3] = t[0]; B[i * 3 + 1] = t[1]; B[i * 3 + 2] = t[2]; } A = B; }
      const V = new Float32Array(cnt * 3), s = A.length / cnt;
      for (let i = 0; i < cnt; i++) { const x = A[i * s], y = A[i * s + 1], z = A[i * s + 2]; V[i * 3] = W[0] * x + W[4] * y + W[8] * z + W[12]; V[i * 3 + 1] = W[1] * x + W[5] * y + W[9] * z + W[13]; V[i * 3 + 2] = W[2] * x + W[6] * y + W[10] * z + W[14]; }
      list.push({ V, ix: ix ? ix.getArray() : null });
    }
  }
  triCache.set(doc, list); return list;
}

// load the export: [{name, comp:-1|index, doc}], the config, and the matrix into the robot frame
export async function loadCad(src, opts = {}) {
  let cfg, files;
  if (fs.statSync(src).isDirectory()) {
    cfg = JSON.parse(fs.readFileSync(path.join(src, 'config.json'), 'utf8'));
    files = [{ file: path.join(src, 'model.glb'), comp: -1 }];
    (cfg.components || []).forEach((c, i) => { const f = path.join(src, 'model_' + i + '.glb'); if (fs.existsSync(f)) files.push({ file: f, comp: i }); });
  } else {
    cfg = { name: path.basename(src, path.extname(src)), rotations: opts.rotations || [], position: opts.position || [0, 0, 0], components: [] };
    files = [{ file: src, comp: -1 }];
  }
  const M = cfgMatrix(cfg.rotations || [], cfg.position || [0, 0, 0]);
  const parts = [];
  for (const f of files) parts.push({ ...f, doc: await io.read(f.file) });
  return { cfg, M, parts };
}

const triArea = (V, a, b, c) => { const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };

export function measure({ cfg, M, parts }, opts = {}) {
  const fixed = parts.filter(p => p.comp < 0), notes = [];
  // pass 1: bounds and wheel floor contacts on the fixed model (as build_robot.mjs)
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], q = {}, floorY = opts.floorTol || 0.008;
  for (const p of fixed) for (const { V } of tris(p.doc, M)) for (let i = 0; i < V.length; i += 3) {
    for (let k = 0; k < 3; k++) { if (V[i + k] < lo[k]) lo[k] = V[i + k]; if (V[i + k] > hi[k]) hi[k] = V[i + k]; }
    if (V[i + 1] < floorY) { const key = (V[i] > 0 ? 'F' : 'B') + (V[i + 2] < 0 ? 'L' : 'R'); (q[key] ??= []).push(V[i], V[i + 2]); }
  }
  const mods = {};
  for (const [k, pts] of Object.entries(q)) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); } mods[k] = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 }; }
  const mc = Object.values(mods);
  if (mc.length !== 4) notes.push('found ' + mc.length + ' wheel contact groups on the floor (expected 4): check the frame rotations/position so the wheels touch y = 0');
  if (lo[1] < -0.01) notes.push('geometry ' + (-lo[1]).toFixed(3) + ' m below the floor: the position offset is probably wrong');
  const modX = mc.length ? Math.max(...mc.map(m => Math.abs(m.x))) : null, modY = mc.length ? Math.max(...mc.map(m => Math.abs(m.z))) : null;
  // frame edge: module centre + the MK-style module half width (build_robot.mjs uses the same 0.0667 m)
  const fx = modX != null ? modX + 0.0667 : null, fz = modY != null ? modY + 0.0667 : null;
  if (mc.length === 4) { const asym = Math.max(Math.abs(Math.abs(mods.FL?.x ?? 0) - Math.abs(mods.BL?.x ?? 0)), Math.abs(Math.abs(mods.FL?.z ?? 0) - Math.abs(mods.FR?.z ?? 0))); if (asym > 0.01) notes.push('modules are not symmetric about the robot centre (' + asym.toFixed(3) + ' m): the sim places them symmetrically'); }
  // pass 2: belly (lowest point inside the frame away from the modules), bumper bottom (lowest point outside the
  // frame), and a surface-area weighted height for a CG guess
  let belly = 1e9, bumpBot = 1e9, aSum = 0, ayS = 0;
  const RM = opts.modR || 0.078, inMod = (x, z) => mc.some(m => Math.hypot(x - m.x, z - m.z) < RM);
  for (const p of fixed) for (const { V, ix } of tris(p.doc, M)) {
    const n = ix ? ix.length : V.length / 3;
    for (let f = 0; f < n; f += 3) {
      const a = (ix ? ix[f] : f) * 3, b = (ix ? ix[f + 1] : f + 1) * 3, c = (ix ? ix[f + 2] : f + 2) * 3;
      const x = (V[a] + V[b] + V[c]) / 3, y = Math.min(V[a + 1], V[b + 1], V[c + 1]), z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
      if (fx != null) { const out = Math.abs(x) > fx + 0.004 || Math.abs(z) > fz + 0.004; if (out) { if (y < bumpBot && y > 0.003) bumpBot = y; } else if (!inMod(x, z) && y > 0.003 && y < belly) belly = y; }
      const ar = triArea(V, a, b, c); aSum += ar; ayS += ar * (V[a + 1] + V[b + 1] + V[c + 1]) / 3;
    }
  }
  // height over everything (components at their zero pose included)
  let top = hi[1];
  for (const p of parts.filter(p => p.comp >= 0)) for (const { V } of tris(p.doc, M)) for (let i = 1; i < V.length; i += 3) if (V[i] > top) top = V[i];
  // component pivots in the robot frame (AdvantageScope: position - zeroedPosition, mapped (x, z, -y) like build_robot.mjs)
  const comps = (cfg.components || []).map((c, i) => { const pAS = [cfg.position[0] - c.zeroedPosition[0], cfg.position[1] - c.zeroedPosition[1], cfg.position[2] - c.zeroedPosition[2]]; return { index: i, pivot: [pAS[0], pAS[2], -pAS[1]] }; });
  // CG height guess: surface-area weighted height of the fixed model (0.206 m vs 0.22 estimated for 9995, 0.205 vs 0.203 from the 5829 code)
  const surfY = aSum ? ayS / aSum : null;
  return {
    name: cfg.name, modules: mods, modX, modY, hx: Math.max(-lo[0], hi[0]), hy: Math.max(-lo[2], hi[2]), bumper: { x0: lo[0], x1: hi[0], z0: lo[2], z1: hi[2] },
    frameHX: fx, frameHY: fz, heightCAD: top, belly: belly < 1e8 ? belly : null, bumperBottom: bumpBot < 1e8 ? bumpBot : null,
    cgH: surfY, comps, notes };
}
