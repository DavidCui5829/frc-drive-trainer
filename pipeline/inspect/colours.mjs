// Material colours of a GLB, with the triangles and elements ("<element> / <part>" names) that use each:
//   node pipeline/inspect/colours.mjs <glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]), C = new Map();
for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const el = n.getName().split(' / ')[0];
  for (const p of m.listPrimitives()) { const mat = p.getMaterial(), k = mat ? mat.getBaseColorFactor().map(v => v.toFixed(2)).join(',') + (mat.getAlphaMode() !== 'OPAQUE' ? ' ' + mat.getAlphaMode() : '') : 'none';
    const c = C.get(k) || C.set(k, { tris: 0, els: new Map() }).get(k), t = (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
    c.tris += t; c.els.set(el, (c.els.get(el) || 0) + t); } }
for (const [k, c] of [...C].sort((a, b) => b[1].tris - a[1].tris)) console.log(k.padEnd(28), String(c.tris).padStart(9), [...c.els].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([e, t]) => e + ':' + t).join('  '));
