import { io } from '../robot_common.mjs';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;io.registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;for(const pr of m.listPrimitives()){const mat=pr.getMaterial();const I=pr.getIndices();
 console.log(node.getName().padEnd(22),(mat?mat.getName():'-').padEnd(16),mat?mat.getBaseColorFactor().map(x=>x.toFixed(2)).join(','):'',String(I?I.getCount()/3:0).padStart(7));}}
