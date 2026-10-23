// ASCII top view of horizontal surfaces in a height band (robot frame): rows = x (front at top), cols = z
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const y0=+process.argv[3],y1=+process.argv[4],re=new RegExp(process.argv[5]||'.'),C=0.025;
const grid=new Map();
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const nm=node.getName()+' '+(pr.getMaterial()?pr.getMaterial().getName():'');if(!re.test(nm))continue;const P=pr.getAttribute('POSITION'),I=pr.getIndices().getArray(),v=[0,0,0];
  const g=i=>{P.getElement(i,v);return [0,1,2].map(k=>W[k]*v[0]+W[4+k]*v[1]+W[8+k]*v[2]+W[12+k]);};
  for(let t=0;t<I.length;t+=3){const a=g(I[t]),b=g(I[t+1]),c=g(I[t+2]);const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;
   if(Math.abs(n[1])/l<0.97)continue;
   for(let s=0;s<=1;s+=0.05)for(let r=0;r<=1-s;r+=0.05){const p=[0,1,2].map(k=>a[k]+u[k]*s+w[k]*r);if(p[1]<y0||p[1]>y1)continue;grid.set(Math.floor(p[0]/C)+','+Math.floor(p[2]/C),1);}}}}
let out='';for(let ix=Math.floor(0.7/C);ix>=Math.floor(-0.45/C);ix--){let row=(ix*C).toFixed(3).padStart(7)+' ';for(let iz=Math.floor(-0.45/C);iz<=Math.floor(0.45/C);iz++)row+=grid.has(ix+','+iz)?'#':'.';out+=row+'\n';}console.log(out);
