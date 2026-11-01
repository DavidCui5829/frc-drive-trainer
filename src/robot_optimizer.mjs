// Bundled for the browser by pipeline/build_optimizer.mjs. All optimization runs locally; no CAD is sent to a service.
import { WebIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer-v1';

globalThis.MeshoptSimplifier = MeshoptSimplifier;

globalThis.RobotOptimize = {
  async compress(glb, encoder) {
    const io = new WebIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({ 'draco3d.encoder': encoder });
    const doc = await io.readBinary(new Uint8Array(glb));
    doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({
      encodeSpeed: 5, decodeSpeed: 7, quantizationBits: { POSITION: 16, NORMAL: 12, TEX_COORD: 14, COLOR: 10, GENERIC: 12 },
    });
    const bytes = await io.writeBinary(doc);
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  },
};
