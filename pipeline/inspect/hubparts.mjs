// list the parts of one hub with world bounds, materials and textures
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]); const re = new RegExp(process.argv[3]||'Hub','i');
const root = doc.getRoot(); console.log('textures', root.listTextures().length, root.listTextures().slice(0,10).map(t=>t.getName()+':'+t.getMimeType()+':'+(t.getImage()?t.getImage().byteLength:0)));
const t=[0,0,0];
for (const g of root.listScenes()[0].listChildren()) for (const el of g.listChildren()) { const nm=el.getName(); if(!re.test(nm)) continue;
  const parts=new Map();
  el.traverse(c=>{const m=c.getMesh();if(!m)return;const w=c.getWorldMatrix();const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of m.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}}}
    const mats=m.listPrimitives().map(p=>{const ma=p.getMaterial();return ma?(ma.getName()+'['+ma.getBaseColorFactor().slice(0,3).map(v=>v.toFixed(2))+(ma.getBaseColorTexture()?' TEX':'')+']'):'-';});
    const key=c.getName().replace(/ <\d+>$/,'');const e=parts.get(key)||{n:0,lo,hi,mats:new Set()};e.n++;mats.forEach(x=>e.mats.add(x));for(let k=0;k<3;k++){e.lo[k]=Math.min(e.lo[k],lo[k]);e.hi[k]=Math.max(e.hi[k],hi[k]);}parts.set(key,e);});
  console.log('== '+nm);for(const [k,e] of parts)console.log('  '+k.slice(0,60).padEnd(60),e.n,'x['+e.lo[0].toFixed(2)+','+e.hi[0].toFixed(2)+'] y['+e.lo[1].toFixed(2)+','+e.hi[1].toFixed(2)+'] z['+e.lo[2].toFixed(2)+','+e.hi[2].toFixed(2)+']',[...e.mats].slice(0,3).join(' '));
  break; }
