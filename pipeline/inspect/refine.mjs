// local refinement of yaw (about the turret axis) + translation for a part registered onto a component export
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [partPath, compPath, cxS, czS, floorS, yawS] = process.argv.slice(2);const cx=+cxS,cz=+czS,floor=+floorS;
async function cents(p,zup){const doc=await io.read(p);const out=[];const t=[0,0,0];for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');const ix=pr.getIndices();const cnt=ix?ix.getCount():a.getCount();
  const V=i=>{a.getElement(i,t);let v=[w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]];return zup?[v[0],v[2]-floor,-v[1]]:v;};
  for(let f=0;f<cnt;f+=3){const A=V(ix?ix.getScalar(f):f),B=V(ix?ix.getScalar(f+1):f+1),C=V(ix?ix.getScalar(f+2):f+2);out.push([(A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3,(A[2]+B[2]+C[2])/3],A,B,C);}}}return out;}
const Pp=await cents(partPath,true),C=await cents(compPath,false);
const H=0.0015,grid=new Set();const kf=(x,y,z)=>Math.floor(x/H)+','+Math.floor(y/H)+','+Math.floor(z/H);for(const p of C){for(const dx of [-1,0,1])for(const dy of [-1,0,1])for(const dz of [-1,0,1])grid.add((Math.floor(p[0]/H)+dx)+','+(Math.floor(p[1]/H)+dy)+','+(Math.floor(p[2]/H)+dz));}
const step=Math.max(1,Math.floor(Pp.length/12000));const S=[];for(let i=0;i<Pp.length;i+=step)S.push(Pp[i]);
const sc=(d,tx,ty,tz)=>{const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);let n=0;for(const p of S){const x=p[0]-cx,z=p[2]-cz;if(grid.has(kf(cx+x*c+z*s+tx,p[1]+ty,cz-x*s+z*c+tz)))n++;}return n/S.length;};
let best={d:+yawS,tx:0,ty:0,tz:0};best.s=sc(best.d,0,0,0);
for(const st of [[0.5,0.004],[0.25,0.002],[0.1,0.001],[0.05,0.0005]])for(let it=0;it<3;it++)for(const [k,dv] of [['d',st[0]],['tx',st[1]],['ty',st[1]],['tz',st[1]]])for(const sg of [1,-1]){const c2={...best};c2[k]+=sg*dv;c2.s=sc(c2.d,c2.tx,c2.ty,c2.tz);if(c2.s>best.s)best=c2;}
console.log(JSON.stringify(best));
