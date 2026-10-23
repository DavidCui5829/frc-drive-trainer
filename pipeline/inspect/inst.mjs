import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]); const t=[0,0,0]; const re=new RegExp(process.argv[3]);
for (const n of doc.getRoot().listNodes()) { const m=n.getMesh(); if(!m||!re.test(n.getName())) continue; const w=n.getWorldMatrix(); const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for (const p of m.listPrimitives()) { const a=p.getAttribute('POSITION'); for (let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}}}
  console.log(n.getName().slice(0,40).padEnd(40),'c',lo.map((v,k)=>((v+hi[k])/2).toFixed(3)).join(','),'size',lo.map((v,k)=>(hi[k]-v).toFixed(3)).join(','));}
