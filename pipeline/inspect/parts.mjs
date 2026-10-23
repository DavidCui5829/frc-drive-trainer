// per-part (node name) bounds of a GLB in its own frame, biggest first
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]); const t=[0,0,0]; const parts=new Map();
for (const n of doc.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue; const w=n.getWorldMatrix(); const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; let tri=0;
  for (const p of m.listPrimitives()) { const a=p.getAttribute('POSITION'); tri+=(p.getIndices()?p.getIndices().getCount():a.getCount())/3; for (let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}}}
  const ma=m.listPrimitives()[0].getMaterial();const key=n.getName().replace(/ <\d+>$/,'').replace(/ \(\d+\)$/,'');const e=parts.get(key)||{n:0,tri:0,lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9],col:ma?ma.getBaseColorFactor().slice(0,4).map(v=>v.toFixed(2)).join(','):''};
  e.n++;e.tri+=tri;for(let k=0;k<3;k++){e.lo[k]=Math.min(e.lo[k],lo[k]);e.hi[k]=Math.max(e.hi[k],hi[k]);}parts.set(key,e);}
const L=[...parts].sort((a,b)=>Math.hypot(...b[1].hi.map((v,k)=>v-b[1].lo[k]))-Math.hypot(...a[1].hi.map((v,k)=>v-a[1].lo[k])));
for(const [k,e] of L.slice(0,+(process.argv[3]||60)))console.log(k.slice(0,48).padEnd(48),String(e.n).padStart(3),String(e.tri).padStart(7),'x['+e.lo[0].toFixed(3)+','+e.hi[0].toFixed(3)+'] y['+e.lo[1].toFixed(3)+','+e.hi[1].toFixed(3)+'] z['+e.lo[2].toFixed(3)+','+e.hi[2].toFixed(3)+']',e.col);
