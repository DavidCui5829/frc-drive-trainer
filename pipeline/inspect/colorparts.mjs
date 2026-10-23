// list source-CAD meshes whose material color is near a given rgb (0-1), with bbox in source coords
import { io } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const tgt=process.argv[3].split(',').map(Number);const tol=+(process.argv[4]||0.04);
const rows=[];
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const mat=pr.getMaterial();if(!mat)continue;const c=mat.getBaseColorFactor();
  if(Math.max(...tgt.map((v,i)=>Math.abs(v-c[i])))>tol)continue;
  const P=pr.getAttribute('POSITION');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];const v=[0,0,0];
  for(let i=0;i<P.getCount();i++){P.getElement(i,v);const x=W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12],y=W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13],z=W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14];[x,y,z].forEach((q,k)=>{lo[k]=Math.min(lo[k],q);hi[k]=Math.max(hi[k],q);});}
  const ext=hi.map((h,k)=>h-lo[k]);rows.push([Math.max(...ext)*Math.min(...ext.filter(e=>e>0.002).concat([1])),node.getName(),mat.getName(),c.map(x=>x.toFixed(2)).join(','),ext.map(e=>e.toFixed(3)).join('x'),lo.map(e=>e.toFixed(3)).join(',')]);}}
rows.sort((a,b)=>b[0]-a[0]);for(const r of rows.slice(0,+(process.argv[5]||25)))console.log(r.slice(1).join('  '));console.log('total',rows.length);
