// triangle count per material (colour, alpha, metal/rough) across the whole model; reads meshopt-compressed GLBs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const root=doc.getRoot();
const stats=new Map();
for(const node of root.listNodes()){const m=node.getMesh();if(!m)continue;
 let path=[];let p=node;while(p){path.unshift(p.getName());p=p.listParents().find(x=>x.propertyType==='Node');}
 for(const pr of m.listPrimitives()){const mat=pr.getMaterial();const k=mat?mat.getName()+' '+mat.getBaseColorFactor().map(v=>v.toFixed(2)).join(',')+' a='+mat.getAlphaMode()+' m='+mat.getMetallicFactor().toFixed(2)+' r='+mat.getRoughnessFactor().toFixed(2):'none';
  const idx=pr.getIndices();const n=idx?idx.getCount()/3:pr.getAttribute('POSITION').getCount()/3;
  const s=stats.get(k)||{n:0,nodes:new Set()};s.n+=n;s.nodes.add(node.getName());stats.set(k,s);}}
for(const [k,s] of [...stats].sort((a,b)=>b[1].n-a[1].n))console.log(Math.round(s.n),k,[...s.nodes].slice(0,6).join('|'));
