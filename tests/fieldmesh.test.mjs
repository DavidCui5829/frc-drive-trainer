// Compare the exported trench surfaces with the official CAD. A single triangle can
// cross the arm's opening or cut through the thin side of the riser after simplification.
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
const baked = await io.read(process.argv[2] || new URL('../assets/field_m.glb', import.meta.url).pathname);

const trenchNodes = new Set();
for (const root of raw.getRoot().listScenes()[0].listChildren()) {
  for (const assembly of root.listChildren()) {
    if (/GE-26200: Trench/.test(assembly.getName())) assembly.traverse(node => trenchNodes.add(node));
  }
}

function trenchFaces(doc, source, sign) {
  const faces = [];
  for (const node of source ? trenchNodes : doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity];
    const part = [];
    for (const p of mesh.listPrimitives()) {
      if (p.getMaterial()?.getAlphaMode() === 'BLEND') continue;
      const pos = p.getAttribute('POSITION'), ix = p.getIndices().getArray();
      const points = [], v = [0,0,0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const world = m.slice(12,15).map((offset, k) => offset + m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2]);
        if (source) for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], world[k]);
          hi[k] = Math.max(hi[k], world[k]);
        }
        points.push(source ? [-world[0], world[2], world[1]] : world);
      }
      for (let i = 0; i < ix.length; i += 3) {
        const a = points[ix[i]], b = points[ix[i + 1]], c = points[ix[i + 2]];
        if (Math.min(a[0]*sign,b[0]*sign,c[0]*sign) > 3.87 ||
            Math.max(a[0]*sign,b[0]*sign,c[0]*sign) < 3.49 ||
            Math.min(a[2],b[2],c[2]) > -2.47 || Math.max(a[2],b[2],c[2]) < -2.95 ||
            Math.max(a[1],b[1],c[1]) < 0.56) continue;
        const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
        const area = ux * vz - uz * vx;
        if (Math.abs(area) < 1e-12) continue;
        part.push({a, b, c, ux, uz, vx, vz, area});
      }
    }
    if (!source || Math.hypot(...hi.map((n, k) => n - lo[k])) >= 0.09) faces.push(...part);
  }
  return faces;
}

function surfaceAt(faces, x, z) {
  let height = -Infinity;
  for (const {a, b, c, ux, uz, vx, vz, area} of faces) {
    const dx = x - a[0], dz = z - a[2];
    const u = (dx * vz - dz * vx) / area, v = (ux * dz - uz * dx) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) height = Math.max(height, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return height;
}

for (const sign of [1, -1]) {
  const original = trenchFaces(raw, true, sign), output = trenchFaces(baked, false, sign);
  let sampled = 0, bad = 0;
  for (let x = 3.493; x < 3.87; x += 0.006) for (let z = -2.947; z < -2.47; z += 0.006) {
    const h = surfaceAt(original, sign*x, z);
    if (h < 0.56 || h > 0.76) continue;
    // Skip samples on the edges of actual CAD openings, where a submillimetre change
    // in sample position can land on the part below.
    if (Math.abs(surfaceAt(original, sign*x + 0.001, z) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, sign*x - 0.001, z) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, sign*x, z + 0.001) - h) > 0.0015 ||
        Math.abs(surfaceAt(original, sign*x, z - 0.001) - h) > 0.0015) continue;
    sampled++;
    if (Math.abs(surfaceAt(output, sign*x, z) - h) > 0.0025) bad++;
  }
  assert.ok(sampled > 2500, 'sampled the original trench arm and riser');
  assert.ok(bad < sampled * 0.01, `trench ${sign}: ${bad}/${sampled} surface samples differ by over 2.5 mm`);
  console.log(`trench ${sign}: ${sampled - bad}/${sampled} surface samples within 2.5 mm of CAD`);
}
const meshes = baked.getRoot().listMeshes();
const triangles = meshes.flatMap(mesh => mesh.listPrimitives())
  .reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0);
assert.equal(meshes.length, 26, 'batch field meshes by material');
assert.ok(triangles < 160000, `field geometry budget: ${triangles} triangles`);
console.log(`PASS REBUILT trench surfaces match field CAD, ${meshes.length} batches, ${triangles} triangles`);
