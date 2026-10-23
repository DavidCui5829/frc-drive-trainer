// world-space bounds + node/material summary of a GLB (raw export frame)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
for (const f of process.argv.slice(2)) { const doc = await io.read(f); const t=[0,0,0]; const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; let tris=0; const mats=new Map();
  for (const n of doc.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue; const w=n.getWorldMatrix();
    for (const p of m.listPrimitives()) { const a=p.getAttribute('POSITION'); tris+=(p.getIndices()?p.getIndices().getCount():a.getCount())/3; const ma=p.getMaterial(); const key=ma?ma.getName()+' '+ma.getBaseColorFactor().map(v=>v.toFixed(2)).join(',')+' '+ma.getAlphaMode():'-'; mats.set(key,(mats.get(key)||0)+1);
      for (let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}} } }
  console.log(f.split('/').pop(),'tris',tris,'lo',lo.map(v=>v.toFixed(3)).join(','),'hi',hi.map(v=>v.toFixed(3)).join(','),'nodes',doc.getRoot().listNodes().length,'materials',mats.size);
  if(process.env.MATS)console.log([...mats].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([k,v])=>'   '+v+'  '+k).join('\n')); }
