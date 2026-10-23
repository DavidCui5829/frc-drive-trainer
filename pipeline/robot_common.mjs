import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { mat4 } from 'gl-matrix';
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
// AdvantageScope config -> matrix taking model coords to three robot-local coords (x fwd, y up, z = right)
export function cfgMatrix(rotations,position){
  let R=mat4.create();
  for(const r of rotations){const a=r.degrees*Math.PI/180;const m=r.axis==='x'?mat4.fromXRotation(mat4.create(),a):r.axis==='y'?mat4.fromYRotation(mat4.create(),a):mat4.fromZRotation(mat4.create(),a);mat4.multiply(R,m,R);}
  const T=mat4.fromTranslation(mat4.create(),position);const AS=mat4.multiply(mat4.create(),T,R);
  const toThree=mat4.fromValues(1,0,0,0, 0,0,-1,0, 0,1,0,0, 0,0,0,1); // AS (x fwd,y left,z up) -> three (x, z, -y)
  return mat4.multiply(mat4.create(),toThree,AS);}
export function* tris(doc,M){const t=[0,0,0];for(const n of doc.getRoot().listNodes()){const mesh=n.getMesh();if(!mesh)continue;const W=mat4.multiply(mat4.create(),M,n.getWorldMatrix());
  for(const p of mesh.listPrimitives()){const a=p.getAttribute('POSITION');const ix=p.getIndices();const V=new Float32Array(a.getCount()*3);for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let k=0;k<3;k++)V[i*3+k]=W[k]*t[0]+W[4+k]*t[1]+W[8+k]*t[2]+W[12+k];}
    yield {node:n,prim:p,V,ix:ix?ix.getArray():null,mat:p.getMaterial(),W};}}}
