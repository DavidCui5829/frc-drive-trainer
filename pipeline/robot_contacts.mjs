// Contact fields for the built-in robots (2026-11-30). An imported robot carries 1 cm distance fields of its parts (one per
// moving part) so fuel collides with what is really there; the built-in robots used boxes, and fuel went through their
// rollers, frame edges and top bars. This makes the same fields from each built-in model (plus its add-on model, which the
// page adds to the robot), grouped exactly as robot_import.js's riBuildInterior groups an import's meshes, and writes them
// beside the model as assets/<model>_ri.bin (format: src/robot_interior.js unpackBin). Run it again whenever a built-in
// robot's model changes; tests/robotparts.mjs checks that the shipped file matches the model.
//   node pipeline/robot_contacts.mjs [model ...]        (default: r5829 r9995)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
eval(fs.readFileSync(path.join(ROOT, 'src/robot_interior.js'), 'utf8'));
const RI = globalThis.RobotInterior;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const MOVING = /^(comp_\d+|hood|tur_\d+(_hood)?|mech_\d+)$/;
const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
// FNV-1a over the model's bytes: the file says which model it was made from
export function fnv(bytes) { let h = 0x811c9dc5; for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }

async function groupsOf(files) {
  const groups = new Map();
  for (const file of files) {
    const doc = await io.read(file), scene = doc.getRoot().listScenes()[0];
    // the moving part a mesh belongs to: its nearest ancestor named like one (as riBuildInterior), else the chassis
    const walk = (node, parent, owner, ownerM) => {
      const m = mul(parent, node.getMatrix()), name = node.getName(), moving = MOVING.test(name), own = moving ? name : owner, ownM = moving ? m : ownerM, mesh = node.getMesh();
      if (mesh) for (const p of mesh.listPrimitives()) {
        const mat = p.getMaterial(), pos = p.getAttribute('POSITION');
        if (!pos || (mat?.getName() || '') === 'bumper') continue;   // the bumper is its own collision (the box)
        let g = groups.get(own); if (!g) groups.set(own, g = { name: own, rest: ownM, parts: [] });
        const V = new Float32Array(pos.getCount() * 3), e = [0, 0, 0];
        for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, e); V[i * 3] = m[0] * e[0] + m[4] * e[1] + m[8] * e[2] + m[12]; V[i * 3 + 1] = m[1] * e[0] + m[5] * e[1] + m[9] * e[2] + m[13]; V[i * 3 + 2] = m[2] * e[0] + m[6] * e[1] + m[10] * e[2] + m[14]; }
        const ix = p.getIndices();
        g.parts.push({ V, ix: ix ? Uint32Array.from(ix.getArray()) : Uint32Array.from({ length: pos.getCount() }, (_, i) => i) });
      }
      for (const c of node.listChildren()) walk(c, m, own, ownM);
    };
    for (const n of scene.listChildren()) walk(n, IDENTITY, 'chassis', IDENTITY);
  }
  return [...groups.values()];
}

export async function buildContacts(model, dir = path.join(ROOT, 'assets')) {
  const files = [path.join(dir, model + '.glb')], extra = path.join(dir, model + '_x.glb');
  if (fs.existsSync(extra)) files.push(extra);
  const fields = [], blobs = [];
  for (const g of await groupsOf(files)) {
    const F = RI.build(g.parts); if (!F) continue;
    const z = zlib.deflateSync(Buffer.from(F.d), { level: 9 });
    fields.push({ name: g.name, rest: g.rest, origin: F.origin, size: F.size, VS: F.VS, bounds: F.bounds, bytes: z.length });
    blobs.push(z);
  }
  const header = Buffer.from(JSON.stringify({ v: 1, model, from: files.map(f => ({ file: path.basename(f), bytes: fs.statSync(f).size, fnv: fnv(fs.readFileSync(f)) })), fields }));
  const head = Buffer.alloc(8); head.write('RIF1', 0, 'latin1'); head.writeUInt32LE(header.length, 4);
  return Buffer.concat([head, header, ...blobs]);
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const models = process.argv.slice(2).length ? process.argv.slice(2) : ['r5829', 'r9995'];
  for (const model of models) {
    const t = Date.now(), out = await buildContacts(model), file = path.join(ROOT, 'assets', model + '_ri.bin');
    fs.writeFileSync(file, out);
    console.log(model, '->', path.relative(ROOT, file), out.length, 'bytes', Date.now() - t, 'ms');
  }
}
