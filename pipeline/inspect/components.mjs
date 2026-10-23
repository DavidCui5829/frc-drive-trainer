// split a material's triangles into connected pieces (welded by position) and list the largest, in robot-frame metres
import { io, cfgMatrix } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
import fs from 'fs';import path from 'path';
const doc=await io.read(process.argv[2]);const want=process.argv[3];const N=+(process.argv[4]||15);const near=process.argv[5]?JSON.parse(process.argv[5]):null;
const cfg=JSON.parse(fs.readFileSync(path.dirname(process.argv[2])+'/config.json'));const CM=cfgMatrix(cfg.rotations,cfg.position);
const mul=(A,B)=>{const R=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)R[j*4+i]+=A[k*4+i]*B[j*4+k];return R;};
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=mul(CM,node.getWorldMatrix());
 for(const pr of m.listPrimitives()){const mat=pr.getMaterial();if(!mat||mat.getName()!==want)continue;
  const P=pr.getAttribute('POSITION'),I=pr.getIndices();const n=P.getCount();const v=[0,0,0];const pos=new Float64Array(n*3);
  for(let i=0;i<n;i++){P.getElement(i,v);pos[i*3]=W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12];pos[i*3+1]=W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13];pos[i*3+2]=W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14];}
  const key=new Map(),rep=new Int32Array(n);for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*1e4)+','+Math.round(pos[i*3+1]*1e4)+','+Math.round(pos[i*3+2]*1e4);if(!key.has(k))key.set(k,i);rep[i]=key.get(k);}
  const par=new Int32Array(n).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;};
  const ia=I?I.getArray():null;const nt=(ia?ia.length:n)/3;for(let t=0;t<nt;t++){const a=rep[ia?ia[t*3]:t*3],b=rep[ia?ia[t*3+1]:t*3+1],c=rep[ia?ia[t*3+2]:t*3+2];par[f(a)]=f(b);par[f(b)]=f(c);}
  const comp=new Map();for(let t=0;t<nt;t++){const r=f(rep[ia?ia[t*3]:t*3]);let c=comp.get(r);if(!c){c={n:0,lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]};comp.set(r,c);}c.n++;for(let j=0;j<3;j++){const vi=ia?ia[t*3+j]:t*3+j;for(let k=0;k<3;k++){c.lo[k]=Math.min(c.lo[k],pos[vi*3+k]);c.hi[k]=Math.max(c.hi[k],pos[vi*3+k]);}}}
  let L=[...comp.values()].map(c=>({...c,ext:c.hi.map((h,k)=>h-c.lo[k])})).sort((a,b)=>Math.max(...b.ext)-Math.max(...a.ext));if(near)L=L.filter(c=>c.lo.every((l,k)=>near[k]>=l-0.01&&near[k]<=c.hi[k]+0.01));
  console.log(node.getName(),want,'pieces',L.length);
  for(const c of L.slice(0,N))console.log(String(c.n).padStart(5),'ext',c.ext.map(e=>e.toFixed(3)).join('x'),'lo',c.lo.map(e=>e.toFixed(3)).join(','));}}
