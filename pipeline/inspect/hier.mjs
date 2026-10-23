import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { getBounds } from '@gltf-transform/core';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]);
const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
function walk(n, depth){
  const name=n.getName(); const m=n.getMesh();
  const wm=n.getWorldMatrix(); const t=[wm[12],wm[13],wm[14]].map(v=>v.toFixed(3));
  let b='';
  try{ if (/Turret|Wheel|MK5n <|Part 1|Box Tube|Kraken|Top Assembly|L Plate/.test(name)) { const bb=getBounds(n); b=' bounds min '+bb.min.map(v=>v.toFixed(3))+' max '+bb.max.map(v=>v.toFixed(3)); } }catch(e){}
  if (depth<=3 && !/SHCS|BHCS|Spacer/.test(name)) console.log('  '.repeat(depth)+name+(m?' [mesh '+m.listPrimitives().length+'p]':'')+' T('+t+')'+b);
  for (const c of n.listChildren()) walk(c, depth+1);
}
for (const n of scene.listChildren()) walk(n,0);
