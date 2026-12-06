import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { weld, simplify, join, prune, dedup, transformPrimitive, quantize, meshopt, weldPrimitive, simplifyPrimitive } from '@gltf-transform/functions';
import { mat4, vec3 } from 'gl-matrix';
import fs from 'fs';
import { MeshoptSimplifier as MS2 } from 'meshoptimizer-v1';
import { parseArgs, game } from './field_games.mjs';
await MS2.ready;
// usage: node build_field.mjs <field.glb> <perimeter.glb | -> <out.glb> <out.json> RATIO ERR MINDIAG [--game rebuilt|...] [--cage <cage.glb>]
// --cage (games with a `cage` rule, REEFSCAPE): the cage assemblies are left out of the field and one reference assembly is
// written to <cage.glb> about its pivot (field_games.mjs REEF_CAGE); without it they are still left out.
const {pos:ARGS,opt:OPT}=parseArgs(process.argv.slice(2));const GB=game(OPT.game).build;
const [fieldPath,perimPath,outPath,jsonPath,RATIO,ERR,MINDIAG]=ARGS;
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule(),'meshopt.encoder':MeshoptEncoder});
// CAD (x toward blue wall, y, z up; origin = field center) -> three (x=-cadX, y=cadZ, z=cadY)
const toThree=mat4.fromValues(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);
const out=new Document();const buf=out.createBuffer();const outScene=out.createScene('field');
const buckets=new Map();const tags=[];const pieces={};for(const k in GB.pieces)pieces[k]=[];
function bucket(key,col,panel){if(!buckets.has(key)){const m=out.createMaterial(key).setBaseColorFactor(panel?[0.85,0.9,0.95,0.18]:[col[0],col[1],col[2],1]).setMetallicFactor(0).setRoughnessFactor(panel?0.1:0.7);if(panel)m.setAlphaMode('BLEND').setDoubleSided(true);const mesh=out.createMesh(key);const node=out.createNode(key).setMesh(mesh);outScene.addChild(node);buckets.set(key,{mesh,mat:m});}return buckets.get(key);}
const t=[0,0,0];
function worldBBox(mesh,w){const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(const p of mesh.listPrimitives()){const a=p.getAttribute('POSITION');for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++){const v=w[k]*t[0]+w[4+k]*t[1]+w[8+k]*t[2]+w[12+k];if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v;}}}return {mn,mx};}
// clear / solid / dropped part rules per game: see field_games.mjs
const {SOLID,CLEAR,DROP}=GB;
let kept=0,dropped=0;const stat=new Map();const cageParts=[],cageCol={};let cageSeen=0;
async function proc(path,skipRe,isPerim){
  const doc=await io.read(path);for(const e of doc.getRoot().listExtensionsUsed())if(e.extensionName==='KHR_draco_mesh_compression')e.dispose();
  // game piece positions first (before simplification)
  for(const n of doc.getRoot().listNodes())for(const pk in GB.pieces){if(GB.pieces[pk].test(n.getName())&&n.getMesh()){const w=n.getWorldMatrix();const b=worldBBox(n.getMesh(),w);pieces[pk].push([+(-(b.mn[0]+b.mx[0])/2).toFixed(3),+((b.mn[1]+b.mx[1])/2).toFixed(3),+((b.mn[2]+b.mx[2])/2).toFixed(3)]);}}
  await doc.transform(weld({tolerance:0.0002}),simplify({simplifier:MeshoptSimplifier,ratio:+RATIO,error:+ERR,lockBorder:false}));
  const top=doc.getRoot().listScenes()[0].listChildren();
  for(const g of top)for(const el of g.listChildren()){const elName=el.getName().replace(/^occurrence of /,'');if(skipRe.test(elName))continue;
    el.traverse(c=>{const mesh=c.getMesh();if(!mesh)return;let nm=c.getName();const w=c.getWorldMatrix();const bb=worldBBox(mesh,w);const ext=[0,1,2].map(k=>bb.mx[k]-bb.mn[k]);const diag=Math.hypot(...ext);
      // the swinging cages (GB.cage): not in the field; the reference one is kept for the cage model (before the small-part drop: its chain links are small)
      if(GB.cage&&!isPerim&&GB.cage.el.test(elName)&&GB.cage.part(bb)){cageSeen++;const f=nm.match(GB.cage.frame);if(f){const m=mesh.listPrimitives()[0].getMaterial();if(m)cageCol[GB.cage.frameAl[f[1]]]=m.getBaseColorFactor().slice(0,3);}
        if(GB.cage.ref(bb))cageParts.push({nm,mesh,w,bb});return;}
      const isTape=GB.tape(elName);if(DROP.test(nm)||DROP.test(elName)){dropped++;return;}
      const id=GB.tagId(nm);if(id!=null){const ctr=[(bb.mn[0]+bb.mx[0])/2,(bb.mn[1]+bb.mx[1])/2,(bb.mn[2]+bb.mx[2])/2];const thin=ext.indexOf(Math.min(...ext));tags.push({id:GB.tagFix?GB.tagFix(+id,ctr):+id,c:ctr,ext,thin});}
      if(!isTape&&diag<+MINDIAG){dropped++;return;}
      const sorted=ext.slice().sort((a,b)=>a-b);const panel=((isPerim||GB.perimEl(elName))&&sorted[0]<0.008&&sorted[1]>0.25&&!SOLID.test(nm))||CLEAR.test(nm);
      const M=mat4.create();mat4.multiply(M,toThree,w);if(isTape){const T=mat4.fromTranslation(mat4.create(),[0,0.004,0]);mat4.multiply(M,T,M);}
      for(const p of mesh.listPrimitives()){const mat=p.getMaterial();const cad=mat?mat.getBaseColorFactor():[0.7,0.7,0.7,1];const col=(!panel&&GB.paint&&GB.paint(nm,elName,cad))||cad;const key=(panel?'poly':'c')+'_'+col.slice(0,3).map(v=>Math.round(v*100)).join('_');const B=bucket(key,col,panel);
        const np=out.createPrimitive().setMode(p.getMode()).setMaterial(B.mat);
        for(const sem of ['POSITION']){const a=p.getAttribute(sem);if(!a)continue;np.setAttribute(sem,out.createAccessor().setType(a.getType()).setArray(new Float32Array(a.getArray())).setBuffer(buf));}
        const ix=p.getIndices();if(ix)np.setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(ix.getArray())).setBuffer(buf));
        transformPrimitive(np,M);
        const eAbs=GB.eAbs(elName)*(+process.env.EMUL||1);
        if(np.getIndices()&&np.getIndices().getCount()>90){weldPrimitive(np,{tolerance:0.001});const pa=np.getAttribute('POSITION');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[k]);hi[k]=Math.max(hi[k],t[k]);}}
          const rad=Math.max(1e-3,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2);simplifyPrimitive(np,{simplifier:MeshoptSimplifier,ratio:0.01,error:Math.min(1,eAbs/rad),lockBorder:false});
          const ixA=np.getIndices();if(ixA&&ixA.getCount()>600){const idx=new Uint32Array(ixA.getArray());const pos=new Float32Array(np.getAttribute('POSITION').getArray());const tgt=Math.max(180,Math.floor(idx.length*0.04/3)*3);
            // (meshoptimizer 0.22 has no simplifySloppy: v1's is used; REBUILT parts never reach this branch)
            const r=MS2.simplifySloppy(idx,pos,3,null,tgt,Math.min(1,eAbs/rad));const ni=Array.isArray(r)?r[0]:r;if(ni&&ni.length>=3)ixA.setArray(new Uint32Array(ni));}}
        B.mesh.addPrimitive(np);const k2=elName.replace(/ <\d+>$/,'');stat.set(k2,(stat.get(k2)||0)+(np.getIndices()?np.getIndices().getCount()/3:0));}
      kept++;});}
}
await proc(fieldPath,GB.skipField,false);
if(perimPath&&perimPath!=='-')await proc(perimPath,GB.skipPerim,true);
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
// primitives simplified away entirely (none for REBUILT) would break the meshopt encoder
for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives())if(p.getIndices()&&p.getIndices().getCount()===0)p.dispose();
await out.transform(prune());
let tris=0;for(const m of out.getRoot().listMeshes())for(const p of m.listPrimitives())tris+=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;
console.log('output tris',tris);
await out.transform(quantize({quantizePosition:14}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(outPath,out);
console.log('size',fs.statSync(outPath).size);
fs.writeFileSync(jsonPath,JSON.stringify({tags,...pieces}));
console.log('tags',tags.length,Object.entries(pieces).map(([k,v])=>k+' '+v.length).join(' '));
if(GB.cage)console.log('cage parts left out of the field',cageSeen,'(reference assembly',cageParts.length+')');
if(GB.cage&&OPT.cage)await writeCage(OPT.cage);
/* the cage model (REEFSCAPE, CG2): the reference assembly in three.js axes about its pivot (origin = where the top carabiner
   hangs in the barge's eye nut, +y up), two meshes so six instanced copies cost two draw calls: 'frame' (plates and pipes,
   drawn in the alliance colour: scene extras.cage.colors, sRGB from the CAD) and 'hw' (chain, carabiners, eyebolt, washers,
   one grey). Simplified to about 1.5 mm. */
async function writeCage(path){const G=GB.cage,cab=cageParts.filter(p=>G.carabiner.test(p.nm));if(!cab.length||!cageParts.some(p=>G.frame.test(p.nm)))throw new Error('cage: reference assembly not found');
  const top=cab.reduce((a,p)=>p.bb.mx[2]>a.bb.mx[2]?p:a),pv=[(top.bb.mn[0]+top.bb.mx[0])/2,(top.bb.mn[1]+top.bb.mx[1])/2,top.bb.mx[2]-G.pivotDrop];
  const fr=cageParts.filter(p=>G.frame.test(p.nm)).map(p=>p.bb);pv[0]=(Math.min(...fr.map(b=>b.mn[0]))+Math.max(...fr.map(b=>b.mx[0])))/2;pv[1]=(Math.min(...fr.map(b=>b.mn[1]))+Math.max(...fr.map(b=>b.mx[1])))/2;   // over the cage's middle
  const cd=new Document(),cb=cd.createBuffer(),sc=cd.createScene('cage'),B={};
  const mk=(k,col)=>{const m=cd.createMaterial(k).setBaseColorFactor([col[0],col[1],col[2],1]).setMetallicFactor(0).setRoughnessFactor(0.6);const mesh=cd.createMesh(k);sc.addChild(cd.createNode(k).setMesh(mesh));return B[k]={mesh,mat:m};};
  mk('frame',[1,1,1]);mk('hw',[0.70,0.70,0.70]);
  const M=mat4.create(),T=mat4.fromTranslation(mat4.create(),[pv[0],-pv[2],-pv[1]]);   // three.js pivot (-x, z, y) to the origin
  let n0=0,n1=0;for(const p of cageParts){const b=G.frame.test(p.nm)?B.frame:B.hw;mat4.multiply(M,toThree,p.w);mat4.multiply(M,T,M);
    for(const q of p.mesh.listPrimitives()){const a=q.getAttribute('POSITION'),ix=q.getIndices();if(!a||!ix)continue;
      const np=cd.createPrimitive().setMode(q.getMode()).setMaterial(b.mat).setAttribute('POSITION',cd.createAccessor().setType('VEC3').setArray(new Float32Array(a.getArray())).setBuffer(cb)).setIndices(cd.createAccessor().setType('SCALAR').setArray(new Uint32Array(ix.getArray())).setBuffer(cb));
      transformPrimitive(np,M);n0+=np.getIndices().getCount()/3;weldPrimitive(np,{tolerance:0.0003});
      const pa=np.getAttribute('POSITION'),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pa.getCount();i++){pa.getElement(i,t);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t[k]);hi[k]=Math.max(hi[k],t[k]);}}
      const rad=Math.max(1e-3,Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2);simplifyPrimitive(np,{simplifier:MeshoptSimplifier,ratio:0.02,error:Math.min(1,0.0015/rad),lockBorder:false});
      if(np.getIndices().getCount()===0){np.dispose();continue;}n1+=np.getIndices().getCount()/3;b.mesh.addPrimitive(np);}}
  await cd.transform(join({keepMeshes:true,keepNamed:false}),prune());
  sc.setExtras({cage:{pivot:pv.map(v=>+v.toFixed(4)),colors:Object.fromEntries(Object.entries(cageCol).map(([k,v])=>[k,v.map(x=>+x.toFixed(4))])),source:'FIRST 2025 field CAD, GE-25200 cage assembly'}});
  await cd.transform(quantize({quantizePosition:14}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
  await io.write(path,cd);console.log('cage model',path,'pivot',pv.map(v=>v.toFixed(4)).join(','),'tris',n0,'->',n1,'size',fs.statSync(path).size,'colours',JSON.stringify(cageCol));}
