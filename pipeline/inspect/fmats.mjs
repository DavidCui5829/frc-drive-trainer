import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]);
const top=doc.getRoot().listScenes()[0].listChildren();const t=[0,0,0];
for(const g of top)for(const n of g.listChildren()){const nm=n.getName().replace(/^occurrence of /,'');if(!/Hub|Tower|Trench|Bump|Outpost|Depot|Guardrail|Driver Station <|Configurable Driver Station/.test(nm))continue;
  const cols=new Map();let cx=0,cnt=0;
  n.traverse(c=>{if(!c.getMesh())return;const w=c.getWorldMatrix();cx+=w[12];cnt++;for(const p of c.getMesh().listPrimitives()){const m=p.getMaterial();const k=m?m.getBaseColorFactor().map(v=>Math.round(v*255)).join(','):'none';const tr=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;cols.set(k,(cols.get(k)||0)+tr);}});
  const topc=[...cols].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+':'+v).join(' | ');console.log(nm.padEnd(40),'meanX',(cx/cnt).toFixed(2),topc);}
