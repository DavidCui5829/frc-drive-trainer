// A game's official field CAD -> what the sim loads for it (docs/GAME_MODES.md, "The field from the official CAD").
//
//   node build_game_field.mjs fields/<id>.mjs <field.glb from step_to_glb.mjs> <out dir>
//   python3 make_fieldmap.py <out dir>/grid <assets>/<id>_fieldmap.png <assets>/<id>_fieldtop.png
//
// Writes into <out dir>:
//   <id>_field.glb   the field to look at: parts simplified, batched by colour, meshopt-compressed; the profile's moving
//                    parts (a tilting platform) stay separate nodes named after their group, with their pivot as origin
//   <id>_field.json  AprilTags {id, c, ext, thin} and game-piece spots {t, c} (CAD frame, as the 2026 field_m.json)
//   grid/            minz/bump/maxz/occ grids (2 cm, the same 840 x 420 frame as the 2026 field) for make_fieldmap.py
//
// The profile (pipeline/fields/<id>.mjs) says what each part is from its name and box (part(name, {lo, hi, c, ext}) in
// the CAD frame); see fields/cu23.mjs. Its `toCad` maps a CAD point to
// the CAD frame the sim uses for every field: metres, origin at the field centre, x toward the blue alliance wall,
// y = 4.035 - (field y), z up. Field x = 8.27 - x, field y = 4.035 - y.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { join, joinPrimitives, meshopt, prune, weld, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptSimplifier } from 'meshoptimizer-v1';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [profilePath, inPath, outDir] = process.argv.slice(2);
if (!profilePath || !inPath || !outDir) { console.error('usage: node build_game_field.mjs fields/<id>.mjs <field.glb> <out dir>'); process.exit(2); }
const P = (await import(pathToFileURL(path.resolve(profilePath)).href)).default;
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
fs.mkdirSync(path.join(outDir, 'grid'), { recursive: true });

// ---- collision grids (as raster.mjs for 2026: lowest obstacle surface, drivable terrain, highest surface) ----
const RES = 0.02, X0 = -8.40, Y0 = -4.20, NX = Math.round(16.8 / RES), NY = Math.round(8.4 / RES), ZLO = 0.006, ZHI = 0.25;
const occ = new Uint8Array(NX * NY), bump = new Float32Array(NX * NY), minz = new Float32Array(NX * NY).fill(9), maxz = new Float32Array(NX * NY).fill(-1);
function rasterTri(a, b, c, fn) {
  const minx = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - X0) / RES)), maxx = Math.min(NX - 1, Math.floor((Math.max(a[0], b[0], c[0]) - X0) / RES));
  const miny = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - Y0) / RES)), maxy = Math.min(NY - 1, Math.floor((Math.max(a[1], b[1], c[1]) - Y0) / RES));
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(d) < 1e-12) {   /* a vertical face: mark the cells along its footprint */
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (RES * 0.5)) + 1;
      for (let k = 0; k <= n; k++) { const s = k / n, i = Math.floor((p[0] + (q[0] - p[0]) * s - X0) / RES), j = Math.floor((p[1] + (q[1] - p[1]) * s - Y0) / RES); if (i >= 0 && i < NX && j >= 0 && j < NY) fn(j * NX + i, Math.max(p[2], q[2])); }
    }
    return;
  }
  for (let j = miny; j <= maxy; j++) for (let i = minx; i <= maxx; i++) {
    const x = X0 + (i + 0.5) * RES, y = Y0 + (j + 0.5) * RES;
    const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, l3 = 1 - l1 - l2;
    if (l1 >= -0.02 && l2 >= -0.02 && l3 >= -0.02) fn(j * NX + i, l1 * a[2] + l2 * b[2] + l3 * c[2]);
  }
  for (const p of [a, b, c]) { const i = Math.floor((p[0] - X0) / RES), j = Math.floor((p[1] - Y0) / RES); if (i >= 0 && i < NX && j >= 0 && j < NY) fn(j * NX + i, p[2]); }   /* thin triangles */
}
function rasterPart(V, idx, kind) {
  for (let f = 0; f < idx.length; f += 3) {
    const a = [V[idx[f] * 3], V[idx[f] * 3 + 1], V[idx[f] * 3 + 2]], b = [V[idx[f + 1] * 3], V[idx[f + 1] * 3 + 1], V[idx[f + 1] * 3 + 2]], c = [V[idx[f + 2] * 3], V[idx[f + 2] * 3 + 1], V[idx[f + 2] * 3 + 2]];
    const zmin = Math.min(a[2], b[2], c[2]), zmax = Math.max(a[2], b[2], c[2]);
    if (kind === 'bump') { if (zmax < 0.4) rasterTri(a, b, c, (k, z) => { if (z > bump[k]) bump[k] = z; }); }
    else if (zmax >= ZLO && zmin <= 2.0) { const zl = Math.max(ZLO, zmin); rasterTri(a, b, c, (k, z) => { const zz = Math.max(zl, Math.min(z, zmax)); if (zz < minz[k]) minz[k] = zz; if (zz > maxz[k]) maxz[k] = zz; if (zmin <= ZHI) occ[k] = 1; }); }
  }
}

// ---- the visual field ----
const out = new Document(), buffer = out.createBuffer(), scene = out.createScene('field'), buckets = new Map(), groups = new Map();
const toThree = ([x, y, z]) => [-x, z, y];   /* CAD frame -> three.js scene (the page's frame for the 2026 field too) */
function bucket(rgb, clear) {
  const key = (clear ? 'poly' : 'c') + '_' + rgb.slice(0, 3).map(v => Math.round(v * 100)).join('_');
  if (!buckets.has(key)) {
    const mat = out.createMaterial(key).setBaseColorFactor(clear ? [0.85, 0.9, 0.95, 0.18] : [...rgb.slice(0, 3), 1]).setMetallicFactor(0).setRoughnessFactor(clear ? 0.1 : 0.7);
    if (clear) mat.setAlphaMode('BLEND').setDoubleSided(true);
    buckets.set(key, { mat, parts: [] });
  }
  return buckets.get(key);
}
function primitiveOf(V, idx, mat, origin) {
  const pos = new Float32Array(V.length);
  for (let i = 0; i < V.length; i += 3) { const t = toThree([V[i] - origin[0], V[i + 1] - origin[1], V[i + 2] - origin[2]]); pos[i] = t[0]; pos[i + 1] = t[1]; pos[i + 2] = t[2]; }
  return out.createPrimitive().setMaterial(mat).setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(pos).setBuffer(buffer))
    .setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buffer));
}
const perElement = new Map();   /* triangles drawn per element, for the report */
function simplify(prim, error, el) {
  weldPrimitive(prim);
  const ix = prim.getIndices(), src = new Uint32Array(ix.getArray());
  if (src.length > 90) { const [dst] = MeshoptSimplifier.simplify(src, prim.getAttribute('POSITION').getArray(), 3, Math.floor(src.length * 0.02 / 3) * 3, error, ['ErrorAbsolute']); if (dst.length >= 3) ix.setArray(dst); }
  perElement.set(el, (perElement.get(el) || 0) + ix.getCount() / 3);
  return prim;
}

const tags = [], pieces = [], doc = await io.read(inPath);
let parts = 0, skipped = 0, rasterized = 0;
const point = [0, 0, 0];
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const name = node.getName(), world = node.getWorldMatrix();
  for (const prim of mesh.listPrimitives()) {
    const pa = prim.getAttribute('POSITION'), V = new Float32Array(pa.getCount() * 3);
    for (let i = 0; i < pa.getCount(); i++) { pa.getElement(i, point); const w = [0, 1, 2].map(k => world[k] * point[0] + world[4 + k] * point[1] + world[8 + k] * point[2] + world[12 + k]); const c = P.toCad(w); V[i * 3] = c[0]; V[i * 3 + 1] = c[1]; V[i * 3 + 2] = c[2]; }
    const idx = prim.getIndices() ? Array.from(prim.getIndices().getArray()) : [...Array(pa.getCount()).keys()];
    const lo = [0, 1, 2].map(k => { let m = Infinity; for (let i = k; i < V.length; i += 3) m = Math.min(m, V[i]); return m; });
    const hi = [0, 1, 2].map(k => { let m = -Infinity; for (let i = k; i < V.length; i += 3) m = Math.max(m, V[i]); return m; });
    const centre = lo.map((v, k) => +((v + hi[k]) / 2).toFixed(4)), ext = lo.map((v, k) => +(hi[k] - v).toFixed(4));
    const what = P.part(name, { lo, hi, c: centre, ext });   /* the profile sees the part's name and its box (CAD frame) */
    if (what.tag && !tags.some(t => t.id === what.tag)) { const thin = ext.indexOf(Math.min(...ext)); tags.push({ id: what.tag, c: centre, ext, thin }); }   /* a tag drawn on both faces: once */
    if (what.piece) pieces.push({ t: what.piece, c: centre });
    if (what.collide) { rasterPart(V, idx, what.collide); rasterized++; }
    if (!what.visual || Math.hypot(...ext) < (what.minSize ?? 0.02)) { skipped++; continue; }
    const rgb = prim.getMaterial()?.getBaseColorFactor() ?? [0.7, 0.7, 0.7, 1];
    const b = bucket(P.colour ? P.colour(name, rgb) : rgb, !!what.clear);
    if (what.group) {   /* a moving part: in its group's node, origin at the group's pivot, merged by colour there too */
      if (!groups.has(what.group)) { const g = out.createNode(what.group); const pv = P.pivot(what.group); g.setTranslation(toThree(pv)); scene.addChild(g); groups.set(what.group, { node: g, pivot: pv, buckets: new Map() }); }
      const G = groups.get(what.group);
      if (!G.buckets.has(b.mat)) G.buckets.set(b.mat, []);
      G.buckets.get(b.mat).push(simplify(primitiveOf(V, idx, b.mat, G.pivot), what.error ?? 0.004, name.split(' / ')[0]));
    } else b.parts.push(simplify(primitiveOf(V, idx, b.mat, [0, 0, 0]), what.error ?? P.error ?? 0.006, name.split(' / ')[0]));
    parts++;
  }
}
// one mesh per colour (few draw calls): the fixed parts, and each moving group's own
function joined(parts) { const j = parts.length === 1 ? parts[0] : joinPrimitives(parts); if (parts.length > 1) parts.forEach(p => p.dispose()); weldPrimitive(j); return j; }
for (const [key, b] of buckets) if (b.parts.length) scene.addChild(out.createNode(key).setMesh(out.createMesh(key).addPrimitive(joined(b.parts))));
for (const [g, G] of groups) for (const [mat, parts] of G.buckets) G.node.addChild(out.createNode(g + '_' + mat.getName()).setMesh(out.createMesh(g + '_' + mat.getName()).addPrimitive(joined(parts))));
out.getRoot().setDefaultScene(scene);
await out.transform(join({ keepMeshes: true, keepNamed: true }), weld(), prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizationVolume: 'scene' }));
const glb = path.join(outDir, P.id + '_field.glb');
await io.write(glb, out);
tags.sort((a, b) => a.id - b.id);
fs.writeFileSync(path.join(outDir, P.id + '_field.json'), JSON.stringify({ tags, pieces }));
const G = path.join(outDir, 'grid');
fs.writeFileSync(G + '/occ.bin', occ); fs.writeFileSync(G + '/minz.bin', Buffer.from(minz.buffer)); fs.writeFileSync(G + '/bump.bin', Buffer.from(bump.buffer)); fs.writeFileSync(G + '/maxz.bin', Buffer.from(maxz.buffer));
const tris = out.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((t, p) => t + p.getIndices().getCount() / 3, 0);
console.log(`${glb}: ${parts} parts (${skipped} not drawn), ${tris} triangles, ${buckets.size} colours, moving groups [${[...groups.keys()]}], ${fs.statSync(glb).size} bytes`);
console.log(`tags ${tags.length}, piece spots ${pieces.length}, collision parts ${rasterized}, blocked cells ${occ.reduce((a, b) => a + b, 0)}`);
console.log('triangles by element:', [...perElement].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([e, t]) => e + ' ' + t).join(', '));
