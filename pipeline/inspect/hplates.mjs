// horizontal plates (thin in Y, wide in X/Z) above a height, in a built robot GLB (robot frame; comps offset by their node translation)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const ymin=+(process.argv[3]||0.4);
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const P=pr.getAttribute('POSITION'),I=pr.getIndices().getArray();const n=P.getCount(),v=[0,0,0],pos=new Float64Array(n*3);
  for(let i=0;i<n;i++){P.getElement(i,v);for(let k=0;k<3;k++)pos[i*3+k]=W[k]*v[0]+W[4+k]*v[1]+W[8+k]*v[2]+W[12+k];}
  const key=new Map(),rep=new Int32Array(n);for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*2e3)+','+Math.round(pos[i*3+1]*2e3)+','+Math.round(pos[i*3+2]*2e3);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(n).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};
  for(let t=0;t<I.length;t+=3){par[f(rep[I[t]])]=f(rep[I[t+1]]);par[f(rep[I[t+1]])]=f(rep[I[t+2]]);}
  const bx=new Map();for(let t=0;t<I.length;t+=3){const r=f(rep[I[t]]);let b=bx.get(r);if(!b){b=[1e9,1e9,1e9,-1e9,-1e9,-1e9,0];bx.set(r,b);}b[6]++;for(let j=0;j<3;j++){const q=I[t+j]*3;for(let k=0;k<3;k++){b[k]=Math.min(b[k],pos[q+k]);b[k+3]=Math.max(b[k+3],pos[q+k]);}}}
  for(const b of bx.values()){const ex=b[3]-b[0],ey=b[4]-b[1],ez=b[5]-b[2];if(ey<+(process.env.EY||0.012)&&ex>+(process.env.EX||0.08)&&ez>+(process.env.EZ||0.15)&&b[1]>ymin)console.log(node.getName().padEnd(26),(pr.getMaterial()?pr.getMaterial().getName():'').padEnd(12),'x',b[0].toFixed(3),b[3].toFixed(3),'y',b[1].toFixed(3),b[4].toFixed(3),'z',b[2].toFixed(3),b[5].toFixed(3),'tris',b[6]);}}}
