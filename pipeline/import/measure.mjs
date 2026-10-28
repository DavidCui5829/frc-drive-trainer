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
import '../../src/robot_cad.js';   // sets globalThis.RobotCAD: the same measuring code the in-page robot editor runs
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

export function measure({ cfg, M, parts }, opts = {}) {
  const rec = p => tris(p.doc, M).map(({ V, ix }) => ({ V, ix }));
  const m = RobotCAD.measure(parts.filter(p => p.comp < 0).flatMap(rec), parts.filter(p => p.comp >= 0).flatMap(rec), opts);
  // component pivots in the robot frame (AdvantageScope: position - zeroedPosition, mapped (x, z, -y) like build_robot.mjs)
  const comps = (cfg.components || []).map((c, i) => ({ index: i, pivot: RobotCAD.asPivot(cfg, c) }));
  return { name: cfg.name, ...m, comps };
}
