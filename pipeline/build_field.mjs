import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptEncoder } from 'meshoptimizer';
import { MeshoptSimplifier } from 'meshoptimizer-v1';
import { join, joinPrimitives, meshopt, prune, transformPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { mat4 } from 'gl-matrix';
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
const tags = [];
const fuel = [];

const SOLID = /^Shelf\b|Sponsor Panel/;
const CLEAR = /Hub (Front|Rear) Panel, Bottom|Hub Funnel Side|Hub Funnel Base|Tower Upper Plastic(?! Vinyl)|Outpost (Lower|Upper) Panel|Outpost Chute (Side|Top|Bottom)|Outpost Exchange Border/;
const DROP = /Tower Upper Plastic Vinyl/;
const DETAILED_PART = /AprilTag|Bump Plastic|Hub Side Panel/;
const DENSE_HARDWARE = /^REV-|Spur Gear|^42 Hinge Half|CIM Motor|Sensor Reflector/;
const HUB_VINYL = /^GE-26327-Vinyl: Hub Side Panel Vinyl/;

function materialBucket(color, clear) {
  const key = (clear ? 'poly' : 'c') + '_' + color.slice(0, 3).map(value => Math.round(value * 100)).join('_');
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
  if (tape) matrix[13] += 0.004;
  // The vinyl is 0.25 mm thick and sits flush on the metal. Leave room for depth and GLB quantization.
  if (HUB_VINYL.test(name)) matrix[14] += Math.sign(center[1]) * 0.00065;

  const byMaterial = new Map();
  for (const primitive of mesh.listPrimitives()) {
    const color = primitive.getMaterial()?.getBaseColorFactor() ?? [0.7, 0.7, 0.7, 1];
    const bucket = materialBucket(color, clear);
    if (!byMaterial.has(bucket)) byMaterial.set(bucket, []);
    byMaterial.get(bucket).push(copyPrimitive(primitive, bucket.mat, matrix));
  }

  // Onshape exports separate faces as primitives, even when they share a material. Join the faces
  // of this physical part first so the topology-aware simplifier sees the seams and holes.
  const detailed = /Trench/.test(element) || DETAILED_PART.test(name);
  const budget = detailed ? Math.min(+error, 0.0015) : DENSE_HARDWARE.test(name) ? +error * 3 : +error * 1.5;
  for (const [{ mesh: target }, faces] of byMaterial) {
    const part = faces.length === 1 ? faces[0] : joinPrimitives(faces);
    if (faces.length > 1) faces.forEach(face => face.dispose());
    weldPrimitive(part);
    const indices = part.getIndices();
    if (indices.getCount() > 90) {
      const flags = ['ErrorAbsolute'];
      if (byMaterial.size > 1) flags.push('LockBorder');
      if (!detailed && byMaterial.size === 1) flags.push('Prune');
      const src = new Uint32Array(indices.getArray());
      const goal = Math.floor(src.length * +ratio / 3) * 3;
      const [dst] = MeshoptSimplifier.simplify(src, part.getAttribute('POSITION').getArray(), 3, goal, budget, flags);
      if (dst.length >= 3) indices.setArray(dst);
    }
    target.addPrimitive(part);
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

// Batch by material after simplification, with one quantization grid for parts that meet across colors.
await out.transform(join({ keepMeshes: true, keepNamed: false }), prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizationVolume: 'scene' }));
await io.write(meshPath, out);
fs.writeFileSync(dataPath, JSON.stringify({ tags, fuel }));

const triangles = out.getRoot().listMeshes().flatMap(mesh => mesh.listPrimitives())
  .reduce((total, primitive) => total + primitive.getIndices().getCount() / 3, 0);
console.log(triangles, 'triangles,', buckets.size, 'material batches,', fs.statSync(meshPath).size, 'bytes');
console.log('tags', tags.length, 'fuel', fuel.length);
