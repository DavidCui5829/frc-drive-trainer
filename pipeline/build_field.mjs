import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { weld, simplify, join, prune, dedup, transformPrimitive, quantize, meshopt, weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions';
import { mat4, vec3 } from 'gl-matrix';
import fs from 'fs';
import { MeshoptSimplifier as MS2 } from 'meshoptimizer-v1';
await MS2.ready;
const [fieldPath,perimPath,outPath,jsonPath,RATIO,ERR,MINDIAG]=process.argv.slice(2);
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule(),'meshopt.encoder':MeshoptEncoder});
// CAD (x toward blue wall, y, z up; origin = field center) -> three (x=-cadX, y=cadZ, z=cadY)
const toThree=mat4.fromValues(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);
const out=new Document();const buf=out.createBuffer();const outScene=out.createScene('field');
const buckets=new Map();const tags=[];const fuel=[];
function bucket(key,col,panel){if(!buckets.has(key)){const m=out.createMaterial(key).setBaseColorFactor(panel?[0.85,0.9,0.95,0.18]:[col[0],col[1],col[2],1]).setMetallicFactor(0).setRoughnessFactor(panel?0.1:0.7);if(panel)m.setAlphaMode('BLEND').setDoubleSided(true);const mesh=out.createMesh(key);const node=out.createNode(key).setMesh(mesh);outScene.addChild(node);buckets.set(key,{mesh,mat:m});}return buckets.get(key);}
const t=[0,0,0];
function worldBBox(mesh,w){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const p of mesh.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v;}}}return {mn,mx};}
// clear polycarbonate parts of the field elements (rendered transparent): the hub's lower front/rear panels and funnel,
// and the tower's upper plastic. Its vinyl sits 6 mm in front of it and turns to jagged z-fighting once simplified: dropped.
// the outpost's upper and lower panels, its chute and the corral walls (game manual 5.9.2: polycarbonate) too
// thin perimeter sheets that are not polycarbonate: the driver station shelf (aluminium) and the white sponsor panel
const SOLID=/^Shelf\b|Sponsor Panel/;
const CLEAR=/Hub (Front|Rear) Panel, Bottom|Hub Funnel Side|Hub Funnel Base|Tower Upper Plastic(?! Vinyl)|Outpost (Lower|Upper) Panel|Outpost Chute (Side|Top|Bottom)|Outpost Exchange Border/;
const DROP=/Tower Upper Plastic Vinyl/;
let kept=0,dropped=0;const stat=new Map();
async function proc(path,skipRe,isPerim){
  const doc=await io.read(path);for(const e of doc.getRoot().listExtensionsUsed())if(e.extensionName==='KHR_draco_mesh_compression')e.dispose();
  // fuel positions first (before simplification)
  for(const n of doc.getRoot().listNodes()){if(/^GE-26900: Fuel$/.test(n.getName())&&n.getMesh()){const w=n.getWorldMatrix();const b=worldBBox(n.getMesh(),w);fuel.push([+(-(b.mn[0]+b.mx[0])/2).toFixed(3),+((b.mn[1]+b.mx[1])/2).toFixed(3),+((b.mn[2]+b.mx[2])/2).toFixed(3)]);}}
  await doc.transform(weld({tolerance:0.0002}),simplify({simplifier:MeshoptSimplifier,ratio:+RATIO,error:+ERR,lockBorder:false}));
  const top=doc.getRoot().listScenes()[0].listChildren();
  for(const g of top)for(const el of g.listChildren()){const elName=el.getName().replace(/^occurrence of /,'');if(skipRe.test(elName))continue;
    el.traverse(c=>{const mesh=c.getMesh();if(!mesh)return;let nm=c.getName();const w=c.getWorldMatrix();const bb=worldBBox(mesh,w);const ext=[0,1,2].map(k=>bb.mx[k]-bb.mn[k]);const diag=Math.hypot(...ext);
      const isTape=/Gaffer Tape/.test(elName);if(DROP.test(nm)||DROP.test(elName)){dropped++;return;}
      if(/AprilTag/.test(nm)&&/Vinyl/.test(nm)){const id=(nm.match(/ID(\d+)/)||[])[1];const ctr=[(bb.mn[0]+bb.mx[0])/2,(bb.mn[1]+bb.mx[1])/2,(bb.mn[2]+bb.mx[2])/2];const thin=ext.indexOf(Math.min(...ext));tags.push({id:+id,c:ctr,ext,thin});}
      if(!isTape&&diag<+MINDIAG){dropped++;return;}
      const sorted=ext.slice().sort((a,b)=>a-b);const panel=(isPerim&&sorted[0]<0.008&&sorted[1]>0.25&&!SOLID.test(nm))||CLEAR.test(nm);
      const M=mat4.create();mat4.multiply(M,toThree,w);if(isTape){const T=mat4.fromTranslation(mat4.create(),[0,0.004,0]);mat4.multiply(M,T,M);}
      for(const p of mesh.listPrimitives()){const mat=p.getMaterial();const col=mat?mat.getBaseColorFactor():[0.7,0.7,0.7,1];const key=(panel?'poly':'c')+'_'+col.slice(0,3).map(v=>Math.round(v*100)).join('_');const B=bucket(key,col,panel);
        const np=out.createPrimitive().setMode(p.getMode()).setMaterial(B.mat);
        for(const sem of ['POSITION']){const a=p.getAttribute(sem);if(!a)continue;np.setAttribute(sem,out.createAccessor().setType(a.getType()).setArray(new Float32Array(a.getArray())).setBuffer(buf));}
        const ix=p.getIndices();if(ix)np.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(ix.getArray())).setBuffer(buf));
        transformPrimitive(np,M);
        const eAbs=(/Hub/.test(elName)?0.010:/Bump/.test(elName)?0.02:/Guardrail|Driver Station|Upright|Trench|Tower|Outpost/.test(elName)?0.008:0.005)*(+process.env.EMUL||1);
        if(np.getIndices()&&np.getIndices().getCount()>90){weldPrimitive(np,{tolerance:0.001});const pa=np.getAttribute('POSITION');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[k]);hi[k]=Math.max(hi[k],t[k]);}}
          const rad=Math.max(1e-3,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2);simplifyPrimitive(np,{simplifier:MeshoptSimplifier,ratio:0.01,error:Math.min(1,eAbs/rad),lockBorder:false});
          const ixA=np.getIndices();if(ixA&&ixA.getCount()>600){const idx=new Uint32Array(ixA.getArray());const pos=new Float32Array(np.getAttribute('POSITION').getArray());const tgt=Math.max(180,Math.floor(idx.length*0.04/3)*3);
            const r=MeshoptSimplifier.simplifySloppy(idx,pos,3,tgt,Math.min(1,eAbs/rad));const ni=Array.isArray(r)?r[0]:r;if(ni&&ni.length>=3)ixA.setArray(new Uint32Array(ni));}}
        B.mesh.addPrimitive(np);const k2=elName.replace(/ <\d+>$/,'');stat.set(k2,(stat.get(k2)||0)+(np.getIndices()?np.getIndices().getCount()/3:0));}
      kept++;});}
}
await proc(fieldPath,/Fuel|Carpet|Seaming|SCORING TABLE|Welded Perimeter/,false);
await proc(perimPath,/^$/,true);
console.log([...stat].sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,v])=>k.slice(0,40)+': '+v).join('\n'));console.log('parts kept',kept,'dropped(small)',dropped,'buckets',buckets.size);
await out.transform(join({keepMeshes:true,keepNamed:false}),prune());
const ABS=+(process.env.ABS||0.008);
for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives()){if(!p.getIndices())continue;const c0=p.getIndices().getCount()/3;
  weldPrimitive(p,{tolerance:0.0008});const pa=p.getAttribute('POSITION');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[k]);hi[k]=Math.max(hi[k],t[k]);}}
  const rad=Math.max(0.01,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2);
  simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:0.02,error:Math.min(1,ABS*0.6/rad),lockBorder:false});
  const ix=p.getIndices();const c1=ix.getCount()/3;
  if(c1>2000){const r=MS2.simplifySloppy(new Uint32Array(ix.getArray()),new Float32Array(p.getAttribute('POSITION').getArray()),3,null,Math.floor(c1*(+process.env.SLOPPY||0.3)/3)*3,Math.min(1,ABS/rad));const ni=Array.isArray(r)?r[0]:r;if(ni&&ni.length>=3)ix.setArray(new Uint32Array(ni));}
  console.log(m.getName().padEnd(16),c0,'->',c1,'->',p.getIndices().getCount()/3);}
await out.transform(prune());
let tris=0;for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives())tris+=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;
console.log('output tris',tris);
await out.transform(quantize({quantizePosition:14}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(outPath,out);
console.log('size',fs.statSync(outPath).size);
fs.writeFileSync(jsonPath,JSON.stringify({tags,fuel}));
console.log('tags',tags.length,'fuel',fuel.length);
