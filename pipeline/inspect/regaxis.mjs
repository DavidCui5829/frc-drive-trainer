// yaw of a part about a known vertical axis (turret) that best overlays a (simplified) component export
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [partPath, compPath, cxS, czS, floorS] = process.argv.slice(2);const cx=+cxS,cz=+czS,floor=+floorS;
async function verts(p,zup){const doc=await io.read(p);const out=[];const t=[0,0,0];for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');const ix=pr.getIndices();
  // sample triangle centroids so big flat faces count, not just vertices
  const cnt=ix?ix.getCount():a.getCount();const V=i=>{a.getElement(i,t);let v=[w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]];return zup?[v[0],v[2]-floor,-v[1]]:v;};
  for(let f=0;f<cnt;f+=3){const A=V(ix?ix.getScalar(f):f),B=V(ix?ix.getScalar(f+1):f+1),C=V(ix?ix.getScalar(f+2):f+2);out.push([(A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3,(A[2]+B[2]+C[2])/3]);}}}return out;}
const Pp=await verts(partPath,true),C=await verts(compPath,false);
const H=0.006,grid=new Set();const kf=(x,y,z)=>Math.floor(x/H)+','+Math.floor(y/H)+','+Math.floor(z/H);for(const p of C){for(const dx of [-1,0,1])for(const dy of [-1,0,1])for(const dz of [-1,0,1])grid.add((Math.floor(p[0]/H)+dx)+','+(Math.floor(p[1]/H)+dy)+','+(Math.floor(p[2]/H)+dz));}
const step=Math.max(1,Math.floor(Pp.length/8000));const S=[];for(let i=0;i<Pp.length;i+=step)S.push(Pp[i]);
const res=[];for(let d=-90;d<=90;d+=0.5){const a=d*Math.PI/180,c=Math.cos(a),s=Math.sin(a);let n=0;for(const p of S){const x=p[0]-cx,z=p[2]-cz;const q=[cx+x*c+z*s,p[1],cz-x*s+z*c];if(grid.has(kf(...q)))n++;}res.push([d,n/S.length]);}
res.sort((a,b)=>b[1]-a[1]);console.log('best',res.slice(0,8).map(r=>r[0]+':'+r[1].toFixed(3)).join('  '));
const z0=res.find(r=>r[0]===0);console.log('at 0 deg',z0[1].toFixed(3));
