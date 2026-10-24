// Add-on parts for a team robot that the AdvantageScope export is missing (e.g. 9995 hopper rollers, 5829 indexer belts).
// A separate Onshape export is registered onto the built robot (inspect/dumppts.mjs + Python ICP, see README 6.4) and the
// chosen sub-assemblies are written in the robot's chassis frame as one black mesh, simplified and meshopt-compressed.
// usage: node build_extra.mjs in.glb out.glb '{"R":[[..],[..],[..]],"t":[x,y,z],"groups":[i,...],"color":[r,g,b],"err":0.0015}'
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { weld, simplify, meshopt, prune } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'draco3d.decoder':await draco3d.createDecoderModule()});
const [inp,out,cfgS]=process.argv.slice(2);const cfg=JSON.parse(cfgS);const R=cfg.R,t=cfg.t;
const src=await io.read(inp);const scene=src.getRoot().listScenes()[0];
// same grouping as inspect/dumppts.mjs: children of the top node
const groups=[];for(const top of scene.listChildren()){const kids=top.listChildren();if(kids.length&&!top.getMesh())groups.push(...kids);else groups.push(top);}
const pos=[],idx=[];const v=[0,0,0];
function walk(n){const m=n.getMesh();if(m){const w=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION'),ix=pr.getIndices(),base=pos.length/3;
    for(let i=0;i<a.getCount();i++){a.getElement(i,v);const x=w[0]*v[0]+w[4]*v[1]+w[8]*v[2]+w[12],y=w[1]*v[0]+w[5]*v[1]+w[9]*v[2]+w[13],z=w[2]*v[0]+w[6]*v[1]+w[10]*v[2]+w[14];
      pos.push(R[0][0]*x+R[0][1]*y+R[0][2]*z+t[0],R[1][0]*x+R[1][1]*y+R[1][2]*z+t[1],R[2][0]*x+R[2][1]*y+R[2][2]*z+t[2]);}
    const n2=ix?ix.getCount():a.getCount();for(let f=0;f<n2;f++)idx.push(base+(ix?ix.getScalar(f):f));}}
  for(const c of n.listChildren())walk(c);}
for(const g of cfg.groups)walk(groups[g]);
const doc=new Document();const buf=doc.createBuffer();
const mat=doc.createMaterial('extra_black').setBaseColorFactor([...(cfg.color||[0.02,0.02,0.022]),1]).setMetallicFactor(0).setRoughnessFactor(0.7);
const prim=doc.createPrimitive().setMaterial(mat).setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf)).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf));
const node=doc.createNode('extra').setMesh(doc.createMesh('extra').addPrimitive(prim));doc.createScene('s').addChild(node);
console.log('tris in',idx.length/3);
await doc.transform(weld({tolerance:0.0001}),simplify({simplifier:MeshoptSimplifier,ratio:0,error:cfg.err||0.0015,lockBorder:false}),prune(),meshopt({encoder:MeshoptEncoder,level:'high'}));
const p2=doc.getRoot().listMeshes()[0].listPrimitives()[0];console.log('tris out',p2.getIndices().getCount()/3);
await io.write(out,doc);
