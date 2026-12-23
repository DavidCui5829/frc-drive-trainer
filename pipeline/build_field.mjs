import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptSimplifier } from 'meshoptimizer-v1';
import { join, joinPrimitives, meshopt, prune, transformPrimitive, weld, weldPrimitive } from '@gltf-transform/functions';
import { mat4 } from 'gl-matrix';
import { plateNormal, rebuildPlate } from './plates.mjs';
import fs from 'node:fs';

const [fieldPath, perimeterPath, meshPath, dataPath, ratio = '0.01', error = '0.008', minSize = '0.09'] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
});

// CAD is centered on the field with x towards the blue wall and z up.
const toThree = mat4.fromValues(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);
const out = new Document();
const buffer = out.createBuffer();
const scene = out.createScene('field');
const buckets = new Map();
const ordinaryParts = new Map();
const tags = [];
const fuel = [];

const SOLID = /^Shelf\b|Sponsor Panel/;
const CLEAR = /Hub (Front|Rear) Panel, Bottom|Hub Funnel Side|Hub Funnel Base|Tower Upper Plastic(?! Vinyl)|Outpost (Lower|Upper) Panel|Outpost Chute (Side|Top|Bottom)|Outpost Exchange Border/;
const DROP = /Tower Upper Plastic Vinyl/;
const DETAILED_PART = /AprilTag|Bump Plastic|Hub Side Panel|Lever Handle|Tower Rung|Depot, (Front|Side) Tube|^Shelf\b|^Ramp Plate$|^End Station Window$|^End Rail Glass$|Station Overhead Pipe|Extrusion/;
const PERIMETER_DETAIL = /Outrigger|^(Side|Gate) Rail (Top|Bottom) Extrusion|End Station Tread Plate/;
const TRENCH_DETAIL = /Trench (Hinged (Arm|Riser (Top|Outside Body|Inside Body))|Fixed (Arm|Riser)|.*Pin|.*Shaft|.*Skirt|Top Hard Stop|Bottom Hard Stop)/;
const TRENCH_ARM_OR_RISER = /Trench (Hinged|Fixed)/;
const DENSE_HARDWARE = /^REV-|Spur Gear|^42 Hinge Half|CIM Motor|Sensor Reflector/;
const HUB_VINYL = /^GE-26327-Vinyl: Hub Side Panel Vinyl/;
const BATCH_ERROR = 0.001;

// Tape is a batch of its own ('tape_...'): it lies on the carpet, and stays when a camera leaves a structure out of the picture.
function materialBucket(color, clear, tape) {
  const key = (clear ? 'poly' : tape ? 'tape' : 'c') + '_' + color.slice(0, 3).map(value => Math.round(value * 100)).join('_');
  if (!buckets.has(key)) {
    const mat = out.createMaterial(key)
      .setBaseColorFactor(clear ? [0.85, 0.9, 0.95, 0.18] : [...color.slice(0, 3), 1])
      .setMetallicFactor(0)
      .setRoughnessFactor(clear ? 0.1 : 0.7);
    if (clear) mat.setAlphaMode('BLEND').setDoubleSided(true);
    const mesh = out.createMesh(key);
    scene.addChild(out.createNode(key).setMesh(mesh));
    buckets.set(key, { mesh, mat });
  }
  return buckets.get(key);
}

function worldBounds(mesh, matrix) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], point = [0, 0, 0];
  for (const primitive of mesh.listPrimitives()) {
    const pos = primitive.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, point);
      for (let k = 0; k < 3; k++) {
        const value = matrix[k] * point[0] + matrix[4 + k] * point[1] + matrix[8 + k] * point[2] + matrix[12 + k];
        lo[k] = Math.min(lo[k], value);
        hi[k] = Math.max(hi[k], value);
      }
    }
  }
  return { center: lo.map((value, k) => (value + hi[k]) / 2), extent: lo.map((value, k) => hi[k] - value) };
}

function copyPrimitive(source, material, matrix) {
  const primitive = out.createPrimitive().setMode(source.getMode()).setMaterial(material);
  const pos = source.getAttribute('POSITION');
  primitive.setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(pos.getArray())).setBuffer(buffer));
  const indices = source.getIndices();
  if (indices) primitive.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(indices.getArray())).setBuffer(buffer));
  transformPrimitive(primitive, matrix);
  return primitive;
}

// A bump's plastic is a bent sheet, open where the trench and the hub stand against it. When a camera leaves one of those out of the
// picture one looked into the bump at its white core, so both ends are closed, by a plate in the plastic's colour just inside the
// boxes the game leaves out (rbCut in src/games/rebuilt.js): they end 2.449 m and 0.647 m from the middle of the field.
function closeBumpEnd({ center, extent }, color, at, facing) {
  const [x, y] = center, side = Math.sign(y) * facing;
  const xs = [x - extent[0] / 2, x + extent[0] / 2].sort((a, b) => Math.abs(Math.abs(a) - 3.645) - Math.abs(Math.abs(b) - 3.645));
  const low = center[2] - extent[2] / 2 - 0.0015, high = center[2] + extent[2] / 2, corners = [[xs[0], low], [xs[1], low], [xs[0], high]];
  const outward = (xs[1] - xs[0]) * side < 0;   // the triangle's winding faces the trench
  const points = (outward ? corners : [corners[0], corners[2], corners[1]]).flatMap(([px, pz]) => [-px, pz, Math.sign(y) * at]);
  const { mat, mesh } = materialBucket(color, false);
  mesh.addPrimitive(out.createPrimitive().setMaterial(mat)
    .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(points)).setBuffer(buffer))
    .setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array([0, 1, 2])).setBuffer(buffer)));
}

function bakePart(node, mesh, world, element, perimeter) {
  const name = node.getName();
  if (DROP.test(name) || DROP.test(element)) return;

  const { center, extent } = worldBounds(mesh, world);
  const [thickness, span] = extent.slice().sort((a, b) => a - b);
  const tape = /Gaffer Tape/.test(element);
  const tag = /AprilTag.*Vinyl|Vinyl.*AprilTag/.test(name) && name.match(/ID(\d+)/);
  if (tag) tags.push({ id: +tag[1], c: center, ext: extent, thin: extent.indexOf(thickness) });
  if (!tape && Math.hypot(...extent) < +minSize) return;

  const clear = (perimeter && thickness < 0.008 && span > 0.25 && !SOLID.test(name)) || CLEAR.test(name);
  const matrix = mat4.multiply(mat4.create(), toThree, world);
  if (tape) matrix[13] += 0.0027;   // on the carpet, under the lowest sheet metal (3.2 mm): at 4 mm it showed in patches through the tower's base plate
  // The vinyl is 0.25 mm thick and sits flush on the metal. Leave room for depth and GLB quantization.
  if (HUB_VINYL.test(name)) matrix[14] += Math.sign(center[1]) * 0.00065;

  if (/^GE-26101: Bump Plastic/.test(name)) {
    const color = mesh.listPrimitives()[0].getMaterial().getBaseColorFactor();
    closeBumpEnd({ center, extent }, color, 2.4485, 1);
    closeBumpEnd({ center, extent }, color, 0.6475, -1);
  }

  const byMaterial = new Map();
  for (const primitive of mesh.listPrimitives()) {
    const color = primitive.getMaterial()?.getBaseColorFactor() ?? [0.7, 0.7, 0.7, 1];
    const bucket = materialBucket(color, clear, tape);
    if (!byMaterial.has(bucket)) byMaterial.set(bucket, []);
    byMaterial.get(bucket).push(copyPrimitive(primitive, bucket.mat, matrix));
  }

  // Onshape exports separate faces as primitives, even when they share a material. Join the faces
  // of this physical part first so the topology-aware simplifier sees the seams and holes.
  const protectedPart = DETAILED_PART.test(name) || TRENCH_DETAIL.test(name) || PERIMETER_DETAIL.test(name);
  for (const [{ mesh: target }, faces] of byMaterial) {
    const part = faces.length === 1 ? faces[0] : joinPrimitives(faces);
    if (faces.length > 1) faces.forEach(face => face.dispose());
    weldPrimitive(part);
    const indices = part.getIndices();
    // A flat plate keeps its true outline and openings (plates.mjs), and stays out of the batch simplification below.
    const positions = part.getAttribute('POSITION').getArray();
    const facing = byMaterial.size === 1 && !tape ? plateNormal(positions, indices.getArray()) : null;
    const outline = clear ? 0.001 : 0.003;   // openings show most in the clear ones
    const plate = facing && rebuildPlate(positions, indices.getArray(), facing, { tolerance: outline });
    if (plate) {
      part.getAttribute('POSITION').setArray(plate.positions);
      indices.setArray(plate.index);
      target.addPrimitive(part);
      continue;
    }
    const detailed = protectedPart || !!facing;
    const budget = !detailed ? +error * (DENSE_HARDWARE.test(name) ? 6 : 2.5)
      : Math.min(+error, TRENCH_ARM_OR_RISER.test(name) ? 0.0015 : 0.003, facing ? outline : Infinity);
    if (indices.getCount() > 90) {
      const flags = ['ErrorAbsolute'];
      if (byMaterial.size > 1) flags.push('LockBorder');
      if (!detailed && byMaterial.size === 1) flags.push('Prune');
      const src = new Uint32Array(indices.getArray());
      const goal = Math.floor(src.length * +ratio / 3) * 3;
      const [dst] = MeshoptSimplifier.simplify(src, positions, 3, goal, budget, flags);
      if (dst.length >= 3) indices.setArray(dst);
    }
    if (detailed) target.addPrimitive(part);
    else {
      if (!ordinaryParts.has(target)) ordinaryParts.set(target, []);
      ordinaryParts.get(target).push(part);
    }
  }
}

async function bakeAssembly(path, skip, perimeter) {
  const doc = await io.read(path);
  for (const node of doc.getRoot().listNodes()) {
    if (node.getName() !== 'GE-26900: Fuel' || !node.getMesh()) continue;
    const [x, y, z] = worldBounds(node.getMesh(), node.getWorldMatrix()).center;
    fuel.push([-x, y, z].map(value => +value.toFixed(3)));
  }

  for (const root of doc.getRoot().listScenes()[0].listChildren()) {
    for (const node of root.listChildren()) {
      const element = node.getName().replace(/^occurrence of /, '');
      if (skip.test(element)) continue;
      node.traverse(part => {
        const mesh = part.getMesh();
        if (mesh) bakePart(part, mesh, part.getWorldMatrix(), element, perimeter);
      });
    }
  }
}

await bakeAssembly(fieldPath, /Fuel|Carpet|Seaming|SCORING TABLE|Welded Perimeter/, false);
await bakeAssembly(perimeterPath, /^$/, true);

// Welding the ordinary parts in material groups removes seams that were split across CAD parts.
// Keep the shapes with tight clearances or visible layers out of the batch simplification.
for (const [target, parts] of ordinaryParts) {
  const batch = parts.length === 1 ? parts[0] : joinPrimitives(parts);
  if (parts.length > 1) parts.forEach(part => part.dispose());
  weldPrimitive(batch);

  const indices = batch.getIndices();
  const positions = batch.getAttribute('POSITION').getArray();
  const source = new Uint32Array(indices.getArray());
  const [simplified] = MeshoptSimplifier.simplify(source, positions, 3, 0, BATCH_ERROR, ['ErrorAbsolute']);
  if (simplified.length >= 3) indices.setArray(simplified);
  if (simplified.length > 1200) {
    const goal = Math.floor(simplified.length * 0.35 / 3) * 3;
    const scale = MeshoptSimplifier.getScale(positions, 3);
    const [clustered] = MeshoptSimplifier.simplifySloppy(simplified, positions, 3, null, goal, BATCH_ERROR / scale);
    if (clustered.length >= 3) indices.setArray(clustered);
  }
  target.addPrimitive(batch);
}

// Share identical vertices within each final material and use one quantization grid across colors.
await out.transform(join({ keepMeshes: true, keepNamed: false }), weld(), prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizationVolume: 'scene' }));
await io.write(meshPath, out);
fs.writeFileSync(dataPath, JSON.stringify({ tags, fuel }));

const triangles = out.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives())
  .reduce((total, primitive) => total + primitive.getIndices().getCount() / 3, 0);
console.log(triangles, 'triangles,', buckets.size, 'material batches,', fs.statSync(meshPath).size, 'bytes');
console.log('tags', tags.length, 'fuel', fuel.length);
