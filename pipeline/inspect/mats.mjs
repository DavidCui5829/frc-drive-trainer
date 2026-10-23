import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const doc=await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2]);
for(const mesh of doc.getRoot().listMeshes()){const m=new Map();for(const p of mesh.listPrimitives()){const mt=p.getMaterial();const k=mt?mt.getBaseColorFactor().map(v=>(v*255)|0).join(','):'none';m.set(k,(m.get(k)||0)+(p.getIndices()?.getCount()/3|0));}console.log(mesh.getName(),[...m].map(([k,v])=>k+':'+v).join(' | '));}
for(const n of doc.getRoot().listNodes())console.log('node',n.getName(),'T',n.getTranslation().map(v=>+v.toFixed(4)),'S',n.getScale().map(v=>+v.toFixed(4)));
