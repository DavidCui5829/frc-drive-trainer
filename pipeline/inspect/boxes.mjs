// Bounding boxes of a GLB's nodes in its own frame (metres): node pipeline/inspect/boxes.mjs <glb> [depth] [name regex]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
const p = [0, 0, 0], depth = +(process.argv[3] || 1), filt = process.argv[4] ? new RegExp(process.argv[4]) : null;
function box(node) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let tris = 0;
  node.traverse(n => { const m = n.getMesh(); if (!m) return; const w = n.getWorldMatrix();
    for (const pr of m.listPrimitives()) { const a = pr.getAttribute('POSITION'); tris += (pr.getIndices()?.getCount() ?? a.getCount()) / 3;
      for (let i = 0; i < a.getCount(); i++) { a.getElement(i, p); for (let k = 0; k < 3; k++) { const v = w[k] * p[0] + w[4 + k] * p[1] + w[8 + k] * p[2] + w[12 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } } } });
  return { lo, hi, tris }; }
const f = v => v.map(x => x.toFixed(3)).join(',');
function walk(n, d) { for (const c of n.listChildren()) { const nm = c.getName();
  if (!filt || filt.test(nm) || d > 1) { const b = box(c); console.log('  '.repeat(d - 1) + nm + '  lo[' + f(b.lo) + '] hi[' + f(b.hi) + '] tris ' + b.tris); }
  if (d < depth && (!filt || filt.test(nm))) walk(c, d + 1); } }
for (const r of scene.listChildren()) walk(r, 1);
