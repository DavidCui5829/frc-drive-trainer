// upward/downward-facing triangles above a height, grouped by node+material: where the horizontal surfaces are (robot frame)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const ymin=+(process.argv[3]||0.45),re=new RegExp(process.argv[4]||'.');
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const nm=node.getName()+' '+(pr.getMaterial()?pr.getMaterial().getName():'');if(!re.test(nm))continue;const P=pr.getAttribute('POSITION'),I=pr.getIndices().getArray(),v=[0,0,0];
  const g=i=>{P.getElement(i,v);return [0,1,2].map(k=>W[k]*v[0]+W[4+k]*v[1]+W[8+k]*v[2]+W[12+k]);};
  const bins=new Map();let area=0;
  for(let t=0;t<I.length;t+=3){const a=g(I[t]),b=g(I[t+1]),c=g(I[t+2]);const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;
   if(Math.abs(n[1])/l<0.97)continue;const y=(a[1]+b[1]+c[1])/3;if(y<ymin)continue;const k=(Math.round(y*100)/100).toFixed(2);let B=bins.get(k);if(!B){B={a:0,x0:9,x1:-9,z0:9,z1:-9};bins.set(k,B);}B.a+=l/2;for(const p of [a,b,c]){B.x0=Math.min(B.x0,p[0]);B.x1=Math.max(B.x1,p[0]);B.z0=Math.min(B.z0,p[2]);B.z1=Math.max(B.z1,p[2]);}}
  for(const [k,B] of [...bins].sort()){if(B.a<0.004)continue;console.log(nm.padEnd(30),'y',k,'area',B.a.toFixed(3),'x',B.x0.toFixed(3),B.x1.toFixed(3),'z',B.z0.toFixed(3),B.z1.toFixed(3));}}}
