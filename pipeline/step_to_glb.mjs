// Official field CAD as STEP (FIRST publishes each season's field as a STEP assembly) -> GLB that build_game_field.mjs and
// raster_game.mjs read, with every part named "<assembly element> / <part>" so a game's field profile can sort them.
//
//   npm install --no-save occt-import-js@0.0.23        (LGPL-2.1, the OpenCascade STEP reader built for wasm; not a
//                                                        dependency of the site, only of this one-off conversion)
//   node --max-old-space-size=8000 step_to_glb.mjs <field.step> <out.glb> [linear deflection m, default 0.003]
//
// Axes: STEP as exported by FIRST (metres, y up). The game's field profile says how they map to field coordinates.
// Reading the 2023 field (47 MB STEP, 12 000 parts) takes about half an hour; it is done once per season.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { Document, NodeIO } from '@gltf-transform/core';

const [stepPath, outPath, deflection = '0.003'] = process.argv.slice(2);
if (!stepPath || !outPath) { console.error('usage: node step_to_glb.mjs <field.step> <out.glb> [deflection]'); process.exit(2); }
const require = createRequire(import.meta.url);
let occtFactory;
try { occtFactory = require('occt-import-js'); }
catch { console.error('occt-import-js is not installed: npm install --no-save occt-import-js@0.0.23'); process.exit(2); }

const occt = await occtFactory();
const t0 = Date.now();
const res = occt.ReadStepFile(new Uint8Array(fs.readFileSync(stepPath)),
  { linearUnit: 'meter', linearDeflectionType: 'absolute_value', linearDeflection: +deflection, angularDeflection: 0.5 });
if (!res.success) { console.error('STEP read failed'); process.exit(1); }
console.log('read', res.meshes.length, 'parts in', ((Date.now() - t0) / 1000).toFixed(0), 's');

const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('field');
const materials = new Map();
function material(rgb) {
  const c = (rgb || [0.7, 0.7, 0.7]).map(v => Math.round(v * 100) / 100), key = c.join(',');
  if (!materials.has(key)) materials.set(key, doc.createMaterial(key).setBaseColorFactor([...c, 1]).setMetallicFactor(0).setRoughnessFactor(0.7));
  return materials.get(key);
}
// occt-import-js gives each part already placed in the assembly (world coordinates); the tree only groups them
function addPart(meshIndex, element) {
  const m = res.meshes[meshIndex], pos = m.attributes.position.array, idx = m.index.array;
  if (!idx.length) return;
  const faceColor = m.brep_faces && m.brep_faces.find(f => f.color);
  const prim = doc.createPrimitive().setMaterial(material(m.color || (faceColor && faceColor.color)))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buffer));
  const name = element + ' / ' + (m.name || 'part');
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
}
// one group per element of the field assembly (its direct children), named after it
const top = res.root.children.length === 1 && !res.root.meshes.length ? res.root.children[0] : res.root;
let parts = 0;
for (const child of top.children) {
  const group = doc.createNode(child.name || 'element');
  scene.addChild(group);
  const walk = n => { for (const i of n.meshes) { const p = addPart(i, child.name || 'element'); if (p) { group.addChild(p); parts++; } } n.children.forEach(walk); };
  walk(child);
}
for (const i of top.meshes) { const p = addPart(i, top.name || 'field'); if (p) { scene.addChild(p); parts++; } }
await new NodeIO().write(outPath, doc);
console.log('wrote', outPath, parts, 'parts,', fs.statSync(outPath).size, 'bytes');
