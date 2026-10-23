// highest geometry per (x,z) cell inside a box, robot frame: shows where the hopper walls top out
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(process.argv[2]);const C=0.04,top=new Map();
for(const node of doc.getRoot().listNodes()){const m=node.getMesh();if(!m)continue;if(!/chassis|comp_/.test(node.getName()))continue;const W=node.getWorldMatrix();
 for(const pr of m.listPrimitives()){const P=pr.getAttribute('POSITION'),v=[0,0,0];for(let i=0;i<P.getCount();i++){P.getElement(i,v);const p=[0,1,2].map(k=>W[k]*v[0]+W[4+k]*v[1]+W[8+k]*v[2]+W[12+k]);const k=Math.floor(p[0]/C)+','+Math.floor(p[2]/C);top.set(k,Math.max(top.get(k)||0,p[1]));}}}
for(let ix=Math.floor(0.45/C);ix>=Math.floor(-0.45/C);ix--){let r=(ix*C).toFixed(2).padStart(6)+' ';for(let iz=Math.floor(-0.45/C);iz<=Math.floor(0.45/C);iz++){const t=top.get(ix+','+iz)||0;r+=String(Math.round(t*100)).padStart(3);}console.log(r);}
