// STEP -> GLB for the field pipeline (used for FIRST's 2025 REEFSCAPE field, which is published as STEP only).
// Tessellates with occt-import-js (OpenCascade compiled to WASM), keeps the assembly tree, part names and colours, maps the
// STEP axes to the pipeline's CAD convention (x toward the blue wall, y, z up, metres, origin at field centre) and writes a
// Draco-compressed GLB that build_field.mjs / raster.mjs read like the Onshape exports.
//
// occt-import-js is not a project dependency: install it anywhere (e.g. a scratch folder) and pass that folder.
//   npm i --prefix <dir> occt-import-js@0.0.23
//   node step_to_glb.mjs <in.step> <out.glb> --occt <dir> [--axes "-x,z,y"] [--offset "dx,dy,dz"] [--defl 0.001] [--ang 0.35]
// --axes: output x,y,z as signed STEP axes (after conversion to metres); --offset is added afterwards (metres).
// --defl: absolute chordal deflection (m); --ang: angular deflection (rad).
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { parseArgs } from './field_games.mjs';

const {pos,opt}=parseArgs(process.argv.slice(2));
const [inPath,outPath]=pos;
if(!inPath||!outPath||(!opt.occt&&!/\.glb$/i.test(inPath||''))){console.error('usage: node step_to_glb.mjs <in.step> <out.glb> --occt <dir with node_modules/occt-import-js> [--axes -x,z,y] [--offset dx,dy,dz] [--defl m] [--ang rad]');process.exit(1);}
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.encoder':await draco3d.createEncoderModule(),'draco3d.decoder':await draco3d.createDecoderModule()});
const dracoOpts={method:KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,quantizePosition:16,encodeSpeed:5,decodeSpeed:5};
const axes=(opt.axes||'x,y,z').split(',').map(s=>{s=s.trim();return {sgn:s[0]==='-'?-1:1,k:'xyz'.indexOf(s.replace(/^[-+]/,''))};});
const off=(opt.offset||'0,0,0').split(',').map(Number);
// the scene's top node must be the field assembly (its children = field elements, as in the Onshape exports): occt wraps the
// STEP's top assembly in an unnamed root, which is dropped here
function topNodes(doc){const sc=doc.getRoot().listScenes()[0];for(;;){const ch=sc.listChildren();if(ch.length!==1||ch[0].getName()||ch[0].getMesh())return;const r=ch[0];for(const c of r.listChildren()){r.removeChild(c);sc.addChild(c);}sc.removeChild(r);r.dispose();}}
// a .glb input (an earlier output of this script) is only re-mapped with --axes/--offset: the STEP tessellation is slow
if(/\.glb$/i.test(inPath)){const doc=await io.read(inPath);const seen=new Set();const t=[0,0,0],u=[0,0,0];
  for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives()){const a=p.getAttribute('POSITION');if(seen.has(a))continue;seen.add(a);
    for(let i=0;i<a.getCount();i++){a.getElement(i,t);for(let d=0;d<3;d++)u[d]=axes[d].sgn*t[axes[d].k]+off[d];a.setElement(i,u);}}
  topNodes(doc);
  doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions(dracoOpts);await io.write(outPath,doc);console.log(outPath,fs.statSync(outPath).size,'bytes');process.exit(0);}
const require=createRequire(path.resolve(opt.occt)+'/');
const occt=await require('occt-import-js')();
const t0=Date.now();
const r=occt.ReadStepFile(new Uint8Array(fs.readFileSync(inPath)),{linearUnit:'meter',linearDeflectionType:'absolute_value',linearDeflection:+(opt.defl||0.001),angularDeflection:+(opt.ang||0.35)});
if(!r.success)throw new Error('occt failed to read '+inPath);
console.log('read',r.meshes.length,'meshes in',((Date.now()-t0)/1000).toFixed(1),'s');

const doc=new Document();const buf=doc.createBuffer();const scene=doc.createScene('field');
const mats=new Map();
function mat(c){c=c||[0.7,0.7,0.7];const key=c.map(v=>Math.round(v*255)).join(',');if(!mats.has(key))mats.set(key,doc.createMaterial('c_'+key.replace(/,/g,'_')).setBaseColorFactor([c[0],c[1],c[2],1]).setMetallicFactor(0).setRoughnessFactor(0.7));return mats.get(key);}
let tris=0;const meshCache=new Map();
function meshFor(i){if(meshCache.has(i))return meshCache.get(i);const m=r.meshes[i];const P=m.attributes.position.array,I=m.index.array;
  const V=new Float32Array(P.length);for(let v=0;v<P.length;v+=3)for(let d=0;d<3;d++)V[v+d]=axes[d].sgn*P[v+axes[d].k]+off[d];
  // one primitive per face colour (brep_faces carry per-face colours when the STEP has them)
  const groups=new Map();const faces=m.brep_faces&&m.brep_faces.length?m.brep_faces:[{first:0,last:I.length/3-1,color:null}];
  for(const f of faces){const c=f.color||m.color||null;const key=c?c.join(','):'-';if(!groups.has(key))groups.set(key,{c,ix:[]});const g=groups.get(key);for(let t=f.first;t<=f.last;t++)g.ix.push(I[t*3],I[t*3+1],I[t*3+2]);}
  const pos=doc.createAccessor().setType('VEC3').setArray(V).setBuffer(buf);const mesh=doc.createMesh(m.name);
  for(const {c,ix} of groups.values()){if(!ix.length)continue;tris+=ix.length/3;mesh.addPrimitive(doc.createPrimitive().setAttribute('POSITION',pos).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(ix)).setBuffer(buf)).setMaterial(mat(c)));}
  meshCache.set(i,mesh);return mesh;}
function build(n){const node=doc.createNode(n.name||'');for(const i of n.meshes)node.addChild(doc.createNode(r.meshes[i].name||'').setMesh(meshFor(i)));for(const c of n.children)node.addChild(build(c));return node;}
scene.addChild(build(r.root));
topNodes(doc);
console.log('triangles',tris,'materials',mats.size);
doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions(dracoOpts);
await io.write(outPath,doc);
console.log(outPath,fs.statSync(outPath).size,'bytes');
