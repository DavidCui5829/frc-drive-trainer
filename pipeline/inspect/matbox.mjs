// bounding box + triangle count of each material per node (robot frame, metres)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const want=new RegExp(process.argv[3]||'.');
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const mat=pr.getMaterial();const nm=mat?mat.getName():'none';if(!want.test(nm))continue;
  const P=pr.getAttribute('POSITION');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];const v=[0,0,0];
  for(let i=0;i<P.getCount();i++){P.getElement(i,v);const x=W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12],y=W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13],z=W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14];
   [x,y,z].forEach((c,k)=>{lo[k]=Math.min(lo[k],c);hi[k]=Math.max(hi[k],c);});}
  const idx=pr.getIndices();console.log(node.getName().padEnd(14),nm.padEnd(14),String(idx?idx.getCount()/3:0).padStart(6),'x',lo[0].toFixed(3),hi[0].toFixed(3),'y',lo[1].toFixed(3),hi[1].toFixed(3),'z',lo[2].toFixed(3),hi[2].toFixed(3));}}
