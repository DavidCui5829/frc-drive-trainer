// Compare thin field parts with the official CAD. Simplification can cut across
// openings or remove faces even when the overall bounds stay the same.
import assert from 'node:assert/strict';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
});
const raw = await io.read(new URL('../cad/field/rebuilt_2026_field_elements.glb', import.meta.url).pathname);
const perimeter = await io.read(new URL('../cad/field/andymark_perimeter.glb', import.meta.url).pathname);
const baked = await io.read(process.argv[2] || new URL('../assets/field_m.glb', import.meta.url).pathname);

const trenchNodes = new Set();
for (const root of raw.getRoot().listScenes()[0].listChildren()) {
  for (const assembly of root.listChildren()) {
    if (/GE-26200: Trench/.test(assembly.getName())) assembly.traverse(node => trenchNodes.add(node));
  }
}

// Project each region to two sample coordinates, with depth in the middle slot.
function sectionFaces(doc, sourceNodes, project, bounds, includeTranslucent = false) {
  const faces = [];
  for (const node of sourceNodes ?? doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity];
    const part = [];
    for (const p of mesh.listPrimitives()) {
      if (!includeTranslucent && p.getMaterial()?.getAlphaMode() === 'BLEND') continue;
      const pos = p.getAttribute('POSITION'), ix = p.getIndices().getArray();
      const points = [], v = [0,0,0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const world = m.slice(12,15).map((offset, k) => offset + m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2]);
        if (sourceNodes) for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], world[k]);
          hi[k] = Math.max(hi[k], world[k]);
        }
        points.push(project(sourceNodes ? [-world[0], world[2], world[1]] : world));
      }
      for (let i = 0; i < ix.length; i += 3) {
        const a = points[ix[i]], b = points[ix[i + 1]], c = points[ix[i + 2]];
        if (bounds.some(([min,max],k) => Math.min(a[k],b[k],c[k]) > max || Math.max(a[k],b[k],c[k]) < min)) continue;
        const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
        const area = ux * vz - uz * vx;
        if (Math.abs(area) < 1e-12) continue;
        part.push({a, b, c, ux, uz, vx, vz, area});
      }
    }
    if (!sourceNodes || Math.hypot(...hi.map((n, k) => n - lo[k])) >= 0.09) faces.push(...part);
  }
  return faces;
}

function surfaceAt(faces, x, z, [minDepth,maxDepth]) {
  let height = -Infinity;
  for (const {a, b, c, ux, uz, vx, vz, area} of faces) {
    const dx = x - a[0], dz = z - a[2];
    const u = (dx * vz - dz * vx) / area, v = (ux * dz - uz * dx) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const depth = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
    if (depth >= minDepth && depth <= maxDepth) height = Math.max(height, depth);
  }
  return height;
}

for (const sign of [1, -1]) {
  const bounds = [[3.49,3.87],[0.56,Infinity],[-2.95,-2.47]];
  const project = ([x,y,z]) => [sign*x,y,z];
  const original = sectionFaces(raw, trenchNodes, project, bounds);
  const output = sectionFaces(baked, null, project, bounds);
  const depth = [-Infinity,Infinity];
  let sampled = 0, bad = 0;
  for (let x = 3.493; x < 3.87; x += 0.006) for (let z = -2.947; z < -2.47; z += 0.006) {
    const h = surfaceAt(original, x, z, depth);
    if (h < 0.56 || h > 0.76) continue;
    // Skip samples on the edges of actual CAD openings, where a submillimetre change
    // in sample position can land on the part below.
    if (Math.abs(surfaceAt(original, x + 0.001, z, depth) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, x - 0.001, z, depth) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, x, z + 0.001, depth) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, x, z - 0.001, depth) - h) > 0.0015) continue;
    sampled++;
    if (Math.abs(surfaceAt(output, x, z, depth) - h) > 0.0025) bad++;
  }
  assert.ok(sampled > 2500, 'sampled the original trench arm and riser');
  assert.ok(bad < sampled * 0.01, `trench ${sign}: ${bad}/${sampled} surface samples differ by over 2.5 mm`);
  console.log(`trench ${sign}: ${sampled - bad}/${sampled} surface samples within 2.5 mm of CAD`);
}

const profiles = [
  {name:'guardrail support', doc:perimeter, part:/^Outrigger/, project:([x,y,z]) => [x,-z,y],
   bounds:[[0.915,1.021],[4.022,4.345],[0.04,0.49]], step:0.003, minimum:0.93},
  {name:'upper side rail', doc:perimeter, part:/^Side Rail Top Extrusion/, project:([x,y,z]) => [x,z,y],
   bounds:[[6.55,8.18],[-4.066,-4.020],[0.451,0.512]], step:0.006, minimum:0.93},
  {name:'lower side rail', doc:perimeter, part:/^Side Rail Bottom Extrusion/, project:([x,y,z]) => [x,z,y],
   bounds:[[6.55,8.18],[-4.085,-4.020],[0.004,0.063]], step:0.006, minimum:0.93},
  {name:'red tower upper rung', doc:raw, part:/Tower Rung/, project:([x,y,z]) => [y,-x,z],
   bounds:[[1.579,1.622],[-7.232,-7.185],[0.09,0.308]], step:0.002, minimum:0.99},
  {name:'blue tower lower rung', doc:raw, part:/Tower Rung/, project:([x,y,z]) => [y,x,z],
   bounds:[[0.664,0.708],[-7.232,-7.185],[-0.308,-0.09]], step:0.002, minimum:0.99},
  {name:'depot front tube', doc:raw, part:/Depot, Front Tube/, project:([x,y,z]) => [y,-x,z],
   bounds:[[0.006,0.026],[-7.666,-7.580],[1.405,2.454]], step:0.003, minimum:0.99},
  // The GLB groups tread plates with the other thin sheets. The game renders them as metal.
  {name:'driver-station plate edge', doc:perimeter, part:/End Station Tread Plate/, project:([x,y,z]) => [y,-x,z],
   bounds:[[0.055,0.40],[-8.278,-8.253],[2.06,2.142]], step:0.004, minimum:0.99, includeTranslucent:true},
];
for (const {name,doc,part,project,bounds,step,minimum,includeTranslucent} of profiles) {
  const nodes = doc.getRoot().listNodes().filter(node => part.test(node.getName()));
  const original = sectionFaces(doc, nodes, project, bounds, includeTranslucent);
  const output = sectionFaces(baked, null, project, bounds, includeTranslucent);
  const [[x0,x1],depth,[z0,z1]] = bounds;
  let sampled = 0, good = 0;
  for (let x = x0 + step/2; x < x1; x += step) for (let z = z0 + step/2; z < z1; z += step) {
    const h = surfaceAt(original, x, z, depth);
    if (!Number.isFinite(h)) continue;
    // Exclude the ends of faces where the reference surface changes abruptly.
    const interior = [[0.001,0],[-0.001,0],[0,0.001],[0,-0.001]]
      .every(([dx,dz]) => Math.abs(surfaceAt(original, x + dx, z + dz, depth) - h) < 0.0025);
    if (!interior) continue;
    sampled++;
    if (Math.abs(surfaceAt(output, x, z, depth) - h) < 0.004) good++;
  }
  assert.ok(sampled > 1500 && good >= sampled * minimum, `${name}: ${good}/${sampled} surface samples within 4 mm of CAD`);
  console.log(`${name}: ${good}/${sampled} surface samples within 4 mm of CAD`);
}

const meshes = baked.getRoot().listMeshes();
const triangles = meshes.flatMap(mesh => mesh.listPrimitives())
  .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
assert.equal(meshes.length, 30, 'batch field meshes by material, tape apart (2026-12-23: it stays when the chase camera leaves a structure out)');
// 2026-12-18: 92k -> 105k. The shelves, extrusions, windows and ramp plates kept whole (they had holes: fieldcoverage.test.mjs)
// are 101k, still 26 draw calls; a robot alone is ~300k.
assert.ok(triangles < 105000, `field geometry budget: ${triangles} triangles`);
console.log(`PASS REBUILT field profiles match CAD, ${meshes.length} batches, ${triangles} triangles`);
