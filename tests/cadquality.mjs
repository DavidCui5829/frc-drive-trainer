// Thin, large plates retain their surfaces and cutouts, and local Draco roundtrips preserve geometry and node names.
// Hopper estimates use real triangle coverage, including a roof opening, rather than triangle bounding rectangles.
import assert from 'node:assert/strict';
import { Document } from '@gltf-transform/core';
import draco from 'draco3dgltf';
import { MeshoptSimplifier } from 'meshoptimizer-v1';
import { io } from '../pipeline/robot_common.mjs';
import '../src/robot_cad.js';
import '../src/robot_optimizer.mjs';
import {encodeRobot} from '../src/robot_processing.mjs';
await MeshoptSimplifier.ready;
const RC = globalThis.RobotCAD;
const duplicate=RC.weld(Float32Array.from([0,0,0,1,0,0,0,1,0]),Uint32Array.from([0,1,2,1,2,0,2,1,0]));
assert.equal(duplicate.ix.length,6,'drop duplicate CAD faces while preserving the back of a two-sided sheet');

const V = [], I = [], nx = 40, ny = 20;
for (const z of [0.3, 0.303]) for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) V.push(x / nx - 0.5, y / ny - 0.5, z);
for (let face = 0; face < 2; face++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
  if (x >= 17 && x < 23 && y >= 8 && y < 12) continue; // a deliberate cutout, not damage to repair
  const a = face * (nx + 1) * (ny + 1) + y * (nx + 1) + x, b = a + 1, c = a + nx + 1, d = c + 1;
  I.push(...(face ? [a, d, b, a, c, d] : [a, b, d, a, d, c]));
}
// Close the plate's outer edge and cutout with thin side walls, as in an actual solid CAD export.
const edgeMap=new Map(),stride=(nx+1)*(ny+1),frontCount=I.length/2;
for(let t=0;t<frontCount;t+=3)for(let k=0;k<3;k++){const a=I[t+k],b=I[t+(k+1)%3],key=Math.min(a,b)+','+Math.max(a,b);if(edgeMap.has(key))edgeMap.delete(key);else edgeMap.set(key,[a,b]);}
for(const [a,b] of edgeMap.values())I.push(a,a+stride,b+stride,a,b+stride,b);
const positions = Float32Array.from(V), indices = Uint32Array.from(I), locks = RC.plateLocks(positions, indices);
assert.ok(locks.filter(Boolean).length >= 16, 'corners on both plate faces and cutout rims must be protected');
const [simplified] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, new Float32Array(0), 0, [], locks, 30, 0.0025, ['ErrorAbsolute']);
assert.ok(simplified.length < indices.length / 2, 'coplanar interiors should still simplify');
let area0=0,area1=0;
for(let t=0;t<simplified.length;t+=3){const a=simplified[t]*3,b=simplified[t+1]*3,c=simplified[t+2]*3;
  if(Math.abs(positions[a+2]-positions[b+2])>1e-6||Math.abs(positions[a+2]-positions[c+2])>1e-6)continue;
  const cross=(positions[b]-positions[a])*(positions[c+1]-positions[a+1])-(positions[b+1]-positions[a+1])*(positions[c]-positions[a]);
  if(positions[a+2]<.3015)area0+=Math.abs(cross)/2;else area1+=Math.abs(cross)/2;
  const signs=[a,b,c].map((v,i,A)=>{const w=A[(i+1)%3];return positions[v]*positions[w+1]-positions[v+1]*positions[w];});
  assert.ok(!(signs.every(v=>v>=0)||signs.every(v=>v<=0)), 'the deliberate central cutout must remain open');
}
assert.ok(Math.abs(area0-.97)<1e-5&&Math.abs(area1-.97)<1e-5, 'both plate faces must keep their original area');
const features=RC.plateFeatures(positions,simplified),frozen=features.locks;
for(let t=0;t<features.faces.length;t++)if(features.faces[t])for(let k=0;k<3;k++)frozen[simplified[t*3+k]]=1;
const [hardwarePass]=MeshoptSimplifier.simplifyWithAttributes(simplified,positions,3,new Float32Array(0),0,[],frozen,30,.010,['ErrorAbsolute']);
const keys=new Set();for(let t=0;t<hardwarePass.length;t+=3)keys.add([...hardwarePass.slice(t,t+3)].sort((a,b)=>a-b).join(','));
for(let t=0;t<features.faces.length;t++)if(features.faces[t])assert.ok(keys.has([...simplified.slice(t*3,t*3+3)].sort((a,b)=>a-b).join(',')),'the hardware pass must leave every protected plate triangle unchanged');
const doc = new Document(), buffer = doc.createBuffer();
const position = doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(positions);
const index = doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(simplified);
const mesh = doc.createMesh('plate').addPrimitive(doc.createPrimitive().setAttribute('POSITION', position).setIndices(index));
doc.createScene().addChild(doc.createNode('chassis').setMesh(mesh)).addChild(doc.createNode('hood').setTranslation([0.2, 0.4, 0]));
const raw = await io.writeBinary(doc), packed = await RobotOptimize.compress(raw, await draco.createEncoderModule());
assert.ok(packed.byteLength < raw.byteLength * 0.6, 'compression must reduce storage without removing plate geometry');
const back = await io.readBinary(new Uint8Array(packed));
assert.deepEqual(back.getRoot().listNodes().map(n => n.getName()), ['chassis', 'hood']);
assert.deepEqual(back.getRoot().listNodes()[1].getTranslation(), [0.2, 0.4, 0]);
const p = back.getRoot().listMeshes()[0].listPrimitives()[0], a = p.getAttribute('POSITION'), ix = p.getIndices();
assert.equal(ix.getCount(), simplified.length);
for (let n = 0; n < a.getCount(); n++) {
  const xyz = a.getElement(n, []);
  assert.ok(Math.min(Math.abs(xyz[2] - 0.3), Math.abs(xyz[2] - 0.303)) < 0.00005, 'compression must not scar the plate faces');
}
// Open CAD sheets need their topology and cutout preserved without freezing every redundant border segment.
const sheet=indices.slice(0,frontCount),[reducedSheet]=MeshoptSimplifier.simplifyWithAttributes(sheet,positions,3,new Float32Array(0),0,[],RC.plateLocks(positions,sheet),30,.0025,['ErrorAbsolute']);
let sheetArea=0;
for(let t=0;t<reducedSheet.length;t+=3){const A=[...reducedSheet.slice(t,t+3)].map(i=>i*3),signs=A.map((v,i)=>{const w=A[(i+1)%3];return positions[v]*positions[w+1]-positions[v+1]*positions[w];});assert.ok(!(signs.every(v=>v>=0)||signs.every(v=>v<=0)),'open sheet cutout stays open');sheetArea+=Math.abs(signs.reduce((a,b)=>a+b))/2;}
assert.ok(Math.abs(sheetArea-.97)<1e-5);assert.ok(reducedSheet.length<sheet.length/4,'redundant sheet boundaries must simplify');
const surface=RC.creaseNormals(positions,reducedSheet,38),color=[.4,.5,.6,1],meshes=['chassis','m0','m1','m2'].map(group=>({...surface,group,key:'sheet',color,twoSided:true}));
const encoded=await encodeRobot({meshes},{mechs:[{pivot:[.2,.4,0]},{pivot:[.3,.5,0]},{pivot:[-.1,.3,0]}],slots:[{name:'comp_0',parent:-1},{name:'hood',parent:0,sign:-1},{name:'comp_1',parent:-1,mirror:true}],clear:[]},await draco.createEncoderModule());
const decoded=await io.readBinary(new Uint8Array(encoded)),nodes=decoded.getRoot().listNodes(),named=n=>nodes.find(x=>x.getName()===n);
assert.equal(named('hood').getParentNode(),named('comp_0'));assert.ok(named('hood').getTranslation().every((v,i)=>Math.abs(v-[.1,.1,0][i])<1e-10));assert.equal(named('hood').getExtras().sign,-1);
assert.deepEqual(named('comp_1_rev').getScale(),[-1,1,1]);
for(const node of nodes.filter(n=>n.getMesh())){const m=node.getWorldMatrix(),P=node.getMesh().listPrimitives()[0].getAttribute('POSITION'),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];for(let i=0;i<P.getCount();i++){const p=P.getElement(i,[]),world=[0,1,2].map(k=>m[k]*p[0]+m[4+k]*p[1]+m[8+k]*p[2]+m[12+k]);assert.ok(Math.abs(world[2]-.3)<.00005,'nested and mirrored pivots preserve the resting plate');for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],world[k]);hi[k]=Math.max(hi[k],world[k]);}}assert.ok(lo.every(v=>Math.abs(v+.5)<.00005)&&hi.every(v=>Math.abs(v-.5)<.00005),'pivots preserve the complete resting plate bounds');}
assert.ok(decoded.getRoot().listMaterials().every(m=>m.getDoubleSided()),'CAD sheet backs remain visible after building');

const rect = (x0, x1, y0, y1, h) => ({ V: Float32Array.from([x0,h,-y0, x1,h,-y0, x1,h,-y1, x0,h,-y1]), ix: Uint32Array.from([0,1,2,0,2,3]) });
const bounds = { frameHX: 0.38, frameHY: 0.38, heightCAD: 0.6 };
const floor = rect(-0.38, 0.38, -0.38, 0.38, 0.14);
const closed = RC.hopperRegion([floor, rect(-0.38,0.38,-0.38,0.38,0.6)], bounds);
assert.equal(closed.cover, 1); assert.equal(closed.opening, null); assert.ok(closed.floorDetected);
assert.ok(Math.abs(closed.floor - 0.145) < 1e-5);
const open = RC.hopperRegion([floor,
  rect(-0.38,-0.15,-0.38,0.38,0.6),rect(0.15,0.38,-0.38,0.38,0.6),
  rect(-0.15,0.15,-0.38,-0.2,0.6),rect(-0.15,0.15,0.2,0.38,0.6)], bounds);
assert.ok(open.cover < 0.85 && open.cover > 0.7);
assert.ok(Math.abs(open.opening.x1 - open.opening.x0 - 0.3) < 0.04);
assert.ok(Math.abs(open.opening.y1 - open.opening.y0 - 0.4) < 0.04);
assert.ok((closed.x1-closed.x0)*(closed.y1-closed.y0)*(closed.top-closed.floor)*0.6/(4/3*Math.PI*0.075**3) > 55, 'use the measured interior instead of a smaller robot template');
const skin = { V: Float32Array.from([0.375,0.05,0.25, 0.375,0.15,0.25, 0.375,0.15,0.33, 0.375,0.05,0.33]), ix: Uint32Array.from([0,1,2,0,2,3]), color: [0.8,0.1,0.1,1] };
const wheel = { ...skin, V: Float32Array.from([0.3,0.05,0.28, 0.3,0.15,0.28, 0.3,0.15,0.32]), ix: Uint32Array.from([0,1,2]), color: [0.05,0.05,0.05,1] };
const sorted = RC.sortChassis([skin,wheel], { frameHX:0.36, frameHY:0.36, modules:{ FL:{x:0.3,z:0.3} } });
assert.equal(sorted.parts[0].bumper.length, skin.ix.length, 'wheel removal must not punch holes in adjacent bumper material');
assert.equal(sorted.parts[1].keep.length + sorted.parts[1].bumper.length, 0, 'the CAD wheel is still removed');
console.log(JSON.stringify({ rawBytes: raw.byteLength, compressedBytes: packed.byteLength, plateTriangles: indices.length / 3, roofCoverage: open.cover }));
console.log('PASS CAD: plate surfaces/cutouts, Draco, hopper roof opening ERRORS []');
