// area-weighted histogram of the horizontal direction of vertical faces (plate normals), above a height
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const [p,zup,ymin]=[process.argv[2],process.argv[3]==='zup',+(process.argv[4]||0.33)];const doc=await io.read(p);const t=[0,0,0];const hist=new Float64Array(180);
for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION');const ix=pr.getIndices();const cnt=ix?ix.getCount():a.getCount();
  const V=i=>{a.getElement(i,t);let v=[w[0]*t[0]+w[4]*t[1]+w[8]*t[2]+w[12],w[1]*t[0]+w[5]*t[1]+w[9]*t[2]+w[13],w[2]*t[0]+w[6]*t[1]+w[10]*t[2]+w[14]];return zup?[v[0],v[2]-0.101,-v[1]]:v;};
  for(let f=0;f<cnt;f+=3){const A=V(ix?ix.getScalar(f):f),B=V(ix?ix.getScalar(f+1):f+1),C=V(ix?ix.getScalar(f+2):f+2);if((A[1]+B[1]+C[1])/3<ymin)continue;
    const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];const ar=Math.hypot(nx,ny,nz)/2;if(ar<1e-9)continue;
    if(Math.abs(ny)/(2*ar)>0.15)continue;let az=Math.atan2(nz,nx)*180/Math.PI;az=((az%180)+180)%180;hist[Math.floor(az)]+=ar;}}}
const tot=hist.reduce((a,b)=>a+b,0);const pk=[...hist.keys()].sort((a,b)=>hist[b]-hist[a]).slice(0,6);console.log(p.split('/').pop(),'peaks (deg:share)',pk.map(k=>k+':'+(hist[k]/tot).toFixed(3)).join(' '));
