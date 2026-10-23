import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptSimplifier } from 'meshoptimizer';
import { weld, simplify, join, prune, dedup, transformPrimitive, quantize } from '@gltf-transform/functions';
import { mat4 } from 'gl-matrix';
const [inp,out,ratioStr]=process.argv.slice(2); const RATIO=parseFloat(ratioStr||'0.3');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const src = await io.read(inp);
const root = src.getRoot();
for (const e of root.listExtensionsUsed()) if (e.extensionName==='KHR_draco_mesh_compression') e.dispose();
const scene = root.listScenes()[0];
// classify mesh nodes
const items=[];
function walk(n, ctx){
  const nm=n.getName();
  const c={...ctx};
  const mk=nm.match(/^SDS MK5n <(\d)>/); if(mk) c.mod=+mk[1];
  if(/Turret Assembly/.test(nm)) c.part='turret';
  if(/Molded Wheel/.test(nm)) c.part='wheel';
  if(/^Part 1$/.test(nm)&&!c.mod) c.part='pan';
  if(n.getMesh()) items.push({node:n, mesh:n.getMesh(), world:n.getWorldMatrix(), mod:c.mod, part:c.part||'chassis'});
  for(const ch of n.listChildren()) walk(ch,c);
}
for(const n of scene.listChildren()) walk(n,{});
// overall bounds in CAD world
const bmin=[1e9,1e9,1e9], bmax=[-1e9,-1e9,-1e9];
const tmp=[0,0,0];
function forPos(it, fn){for(const p of it.mesh.listPrimitives()){const a=p.getAttribute('POSITION');const n=a.getCount();for(let i=0;i<n;i++){a.getElement(i,tmp);const x=it.world[0]*tmp[0]+it.world[4]*tmp[1]+it.world[8]*tmp[2]+it.world[12],y=it.world[1]*tmp[0]+it.world[5]*tmp[1]+it.world[9]*tmp[2]+it.world[13],z=it.world[2]*tmp[0]+it.world[6]*tmp[1]+it.world[10]*tmp[2]+it.world[14];fn(x,y,z);}}}
for(const it of items) forPos(it,(x,y,z)=>{bmin[0]=Math.min(bmin[0],x);bmin[1]=Math.min(bmin[1],y);bmin[2]=Math.min(bmin[2],z);bmax[0]=Math.max(bmax[0],x);bmax[1]=Math.max(bmax[1],y);bmax[2]=Math.max(bmax[2],z);});
const cx=(bmin[0]+bmax[0])/2, cy=(bmin[1]+bmax[1])/2, floor=bmin[2];
console.log('bounds',bmin,bmax,'center',cx,cy,'floor',floor);
// per-module wheel center + rolling yaw (PCA in xy)
const mods={};
for(const it of items.filter(i=>i.part==='wheel')){
  let n=0,sx=0,sy=0,sz=0;const pts=[];forPos(it,(x,y,z)=>{pts.push([x,y,z]);sx+=x;sy+=y;sz+=z;n++;});
  let zmin=1e9,zmax=-1e9,x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of pts){zmin=Math.min(zmin,p[2]);zmax=Math.max(zmax,p[2]);x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  const mx=(x0+x1)/2,my=(y0+y1)/2;
  // axle = horizontal direction with the smallest extent (wheel width < diameter); rolling dir is 90 deg from it
  let best=1e9,axle=0;for(let d=0;d<180;d+=0.5){const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);let lo=1e9,hi=-1e9;for(const p of pts){const v=p[0]*c+p[1]*s;if(v<lo)lo=v;if(v>hi)hi=v;}if(hi-lo<best){best=hi-lo;axle=a;}}
  const yaw=axle+Math.PI/2;
  mods[it.mod]={x:mx,y:my,zc:(zmin+zmax)/2,r:(zmax-zmin)/2,yaw};
}
console.log('modules',JSON.stringify(Object.fromEntries(Object.entries(mods).map(([k,v])=>[k,{x:+(v.x-cx).toFixed(4),y:+(v.y-cy).toFixed(4),r:+v.r.toFixed(4),yawDeg:+(v.yaw*180/Math.PI).toFixed(1)}]))));
// build output doc
const doc=new Document(); const buf=doc.createBuffer();
const outScene=doc.createScene('robot');
const matMap=new Map();
function mat(m){if(!m)return null;if(!matMap.has(m)){const nm=doc.createMaterial(m.getName()).setBaseColorFactor(m.getBaseColorFactor()).setMetallicFactor(Math.min(0.6,m.getMetallicFactor())).setRoughnessFactor(Math.max(0.35,m.getRoughnessFactor()));matMap.set(m,nm);}return matMap.get(m);}
function copyPrim(p,M){
  const np=doc.createPrimitive().setMode(p.getMode()).setMaterial(mat(p.getMaterial()));
  for(const sem of ['POSITION','NORMAL']){const a=p.getAttribute(sem);if(!a)continue;const na=doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buf);np.setAttribute(sem,na);}
  const ix=p.getIndices();if(ix)np.setIndices(doc.createAccessor().setType('SCALAR').setArray(ix.getArray().slice()).setBuffer(buf));
  transformPrimitive(np,M);
  return np;
}
// CAD (X fwd, Y left, Z up) -> three (x fwd, y up, z = -left)
const toThree=mat4.fromValues(1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1);
function makeNode(name,prims,translation){const mesh=doc.createMesh(name);for(const p of prims)mesh.addPrimitive(p);const n=doc.createNode(name).setMesh(mesh);if(translation)n.setTranslation(translation);return n;}
const chassisPrims=[], panPrims=[];
const modBounds={};const modStatic={};
const modParts={};
for(const it of items){
  if(it.part==='pan'){
    const M=mat4.create();mat4.multiply(M,toThree,mat4.fromTranslation(mat4.create(),[-cx,-cy,-floor]));mat4.multiply(M,M,it.world);
    for(const p of it.mesh.listPrimitives()){const np=copyPrim(p,M);np.setMaterial(doc.createMaterial('plywood').setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(0.85));
      const pos=np.getAttribute('POSITION').getArray();const uv=new Float32Array(pos.length/3*2);
      for(let i=0;i<pos.length/3;i++){uv[2*i]=Math.min(1,Math.max(0,(pos[3*i]+0.35)/0.7));uv[2*i+1]=Math.min(1,Math.max(0,(pos[3*i+2]+0.35)/0.7));}
      np.setAttribute('TEXCOORD_0',doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(buf));panPrims.push(np);}
  }else if(it.part==='chassis'&&it.mod&&process.env.MODS_OUT){
    const m=mods[it.mod];const M=mat4.create();mat4.multiply(M,toThree,mat4.fromTranslation(mat4.create(),[-m.x,-m.y,-floor]));mat4.multiply(M,M,it.world);
    (modStatic[it.mod]??=[]).push(...it.mesh.listPrimitives().map(p=>copyPrim(p,M)));
  }else if(it.part==='chassis'){
    if(it.mod){forPos(it,(x,y,z)=>{const b=(modBounds[it.mod]??={x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z1:-1e9});b.x0=Math.min(b.x0,x-cx);b.x1=Math.max(b.x1,x-cx);b.y0=Math.min(b.y0,y-cy);b.y1=Math.max(b.y1,y-cy);b.z1=Math.max(b.z1,z-floor);});}
    const M=mat4.create();mat4.multiply(M,toThree,mat4.fromTranslation(mat4.create(),[-cx,-cy,-floor]));mat4.multiply(M,M,it.world);
    for(const p of it.mesh.listPrimitives())chassisPrims.push(copyPrim(p,M));
  }else{
    const m=mods[it.mod];
    const pivot=it.part==='wheel'?[m.x,m.y,m.zc]:[m.x,m.y,floor];
    const M=mat4.create();mat4.multiply(M,toThree,mat4.fromZRotation(mat4.create(),-m.yaw));mat4.multiply(M,M,mat4.fromTranslation(mat4.create(),[-pivot[0],-pivot[1],-pivot[2]]));mat4.multiply(M,M,it.world);
    (modParts[it.mod]??={turret:[],wheel:[]})[it.part].push(...it.mesh.listPrimitives().map(p=>copyPrim(p,M)));
  }
}
if(!process.env.MODS_OUT)outScene.addChild(makeNode('chassis',chassisPrims));
outScene.addChild(makeNode('pan',panPrims));
console.log('module static bounds',JSON.stringify(Object.fromEntries(Object.entries(modBounds).map(([k,b])=>[k,Object.fromEntries(Object.entries(b).map(([a,v])=>[a,+v.toFixed(3)]))]))));
for(const [k,parts] of Object.entries(modParts)){
  const m=mods[k];
  const steer=doc.createNode('steer_'+k).setTranslation([m.x-cx,0,-(m.y-cy)]);
  steer.addChild(makeNode('turret_'+k,parts.turret));
  steer.addChild(makeNode('wheel_'+k,parts.wheel,[0,m.zc-floor,0]));
  steer.setExtras({wheelR:m.r,cadX:m.x-cx,cadY:m.y-cy});
  if(process.env.MODS_OUT){const mod=doc.createNode('mod_'+k).setTranslation([m.x-cx,0,-(m.y-cy)]);steer.setTranslation([0,0,0]);mod.addChild(steer);if(modStatic[k])mod.addChild(makeNode('mstatic_'+k,modStatic[k]));mod.setExtras({cadX:m.x-cx,cadY:m.y-cy});outScene.addChild(mod);}
  else outScene.addChild(steer);
}
doc.getRoot().setDefaultScene(outScene);
await doc.transform(dedup(), join({keepMeshes:true,keepNamed:false}), weld({tolerance:0.0001}), simplify({simplifier:MeshoptSimplifier,ratio:RATIO,error:parseFloat(process.argv[5]||'0.004')}), prune(), ...(process.argv[6]==='q'?[quantize({quantizePosition:14,quantizeNormal:8})]:[]));
let tris=0;for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives())tris+=(p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3;
const nprims=doc.getRoot().listMeshes().reduce((a,m)=>a+m.listPrimitives().length,0);
await new NodeIO().write(out,doc);
console.log('out tris',tris,'primitives',nprims,'meshes',doc.getRoot().listMeshes().map(m=>m.getName()+':'+m.listPrimitives().length).join(' '));
