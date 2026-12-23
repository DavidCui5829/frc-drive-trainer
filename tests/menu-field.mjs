// Offline checks against the real, decoded field asset. No browser, renderer or simulation startup.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';

const started=performance.now(),assetPath='assets/field_m.glb',metadataPath='assets/field_m.json';
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const protectedFiles=new Map([assetPath,metadataPath,'src/sim_src.html'].map(file=>[file,digest(fs.readFileSync(file))]));
const L=16.54,W=8.07,clamp=(x,a,b)=>x<a?a:x>b?b:x,sandbox={console,L,W,clamp};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('tests/vendor/three.min.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync('src/menu-field.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync('src/menu-net-holders.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync('src/menu-tag-caps.js','utf8'),sandbox);
const T=sandbox.THREE;
await MeshoptDecoder.ready;
const document=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read(assetPath);
const source=new T.Group(),sourceShader=()=>{};
for(const node of document.getRoot().listNodes()){
  const mesh=node.getMesh();if(!mesh)continue;
  for(const primitive of mesh.listPrimitives()){
    const geometry=new T.BufferGeometry();
    for(const semantic of ['POSITION','NORMAL','TEXCOORD_0']){
      const accessor=primitive.getAttribute(semantic);if(!accessor)continue;
      geometry.setAttribute({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv'}[semantic],new T.BufferAttribute(accessor.getArray(),accessor.getElementSize(),accessor.getNormalized()));
    }
    geometry.setIndex(new T.BufferAttribute(primitive.getIndices().getArray(),1));
    const rgba=primitive.getMaterial().getBaseColorFactor();
    const material=new T.MeshStandardMaterial({color:new T.Color().setRGB(...rgba.slice(0,3)),transparent:rgba[3]<1,opacity:rgba[3]});
    material.name=primitive.getMaterial().getName();material.onBeforeCompile=sourceShader;
    const object=new T.Mesh(geometry,material);object.name=mesh.getName();
    object.matrix.fromArray(node.getWorldMatrix());object.matrixAutoUpdate=false;source.add(object);
  }
}
source.updateMatrixWorld(true);
const arrayDigest=array=>digest(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
const snapshot=mesh=>({index:arrayDigest(mesh.geometry.index.array),attributes:Object.fromEntries(Object.entries(mesh.geometry.attributes).map(([name,a])=>[name,arrayDigest(a.array)])),matrix:[...mesh.matrix.elements],world:[...mesh.matrixWorld.elements],material:mesh.material,color:mesh.material.color.getHex(),shader:mesh.material.onBeforeCompile});
const snapshots=source.children.map(snapshot),sourceRoot=[...source.matrix.elements];
const triangles=mesh=>{
  const geometry=mesh.geometry,position=geometry.attributes.position,index=geometry.index,faces=[];
  const divisors={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
  const q=position.normalized?divisors[position.array.constructor.name]||1:1;
  const count=index?index.count:position.count;
  for(let at=0;at<count;at+=3){
    const ids=[0,1,2].map(j=>index?index.getX(at+j):at+j);
    const points=ids.map(id=>new T.Vector3(position.getX(id)/q,position.getY(id)/q,position.getZ(id)/q).applyMatrix4(mesh.matrixWorld));
    faces.push({ids,key:ids.slice().sort((a,b)=>a-b).join(','),points,center:points.reduce((sum,p)=>sum.add(p),new T.Vector3()).multiplyScalar(1/3)});
  }
  return faces;
};
// These probe volumes derive from the source metadata/CAD dimensions, not helper statistics.
const tags=JSON.parse(fs.readFileSync(metadataPath,'utf8')).tags;
const tagFace=face=>tags.some(tag=>face.points.every(p=>Math.abs(p.x-tag.c[0])<(tag.thin===0?.015:.137)&&Math.abs(p.y-tag.c[2])<.137&&Math.abs(p.z+tag.c[1])<(tag.thin===1?.015:.137)));
const upperNetFace=face=>{
  const c=face.center;return Math.abs(c.x)>2.45&&Math.abs(c.x)<4.85&&Math.abs(c.z)<1.15&&c.y>1.62;
};
const rimFace=face=>{
  const c=face.center;return Math.abs(c.x)>2.9&&Math.abs(c.x)<4.4&&Math.abs(c.z)<.9&&c.y>1.4&&c.y<1.53;
};
const before=new Map(source.children.map(mesh=>[mesh.name,triangles(mesh)]));
const originalTagWitnesses=[...before.values()].flat().filter(tagFace);
const blackNetFaces=faces=>[...faces].filter(([name])=>name==='c_0_0_0').flatMap(([,rows])=>rows).filter(upperNetFace);
/* the tape around the driver stations lies outside the carpet, where the picture has no floor */
const looseTape=faces=>[...faces].filter(([name])=>/^tape_/.test(name)).flatMap(([,rows])=>rows).filter(face=>face.points.some(p=>Math.abs(p.x)>L/2+.001||Math.abs(p.z)>W/2+.001)),originalLooseTape=looseTape(before);
const protrusionFaces=faces=>[...faces].filter(([name])=>/^poly_(92|65)_/.test(name)).flatMap(([,triangles])=>triangles).filter(face=>{
  const c=face.center;return Math.abs(c.x)>2.45&&Math.abs(c.x)<4.85&&Math.abs(c.z)<1.15&&c.y>1.4;
});
const originalProtrusionWitnesses=protrusionFaces(before);
assert.ok(originalTagWitnesses.length>100,'Source asset must contain real tag faces for the absence oracle');
assert.ok(originalLooseTape.length>30,'Source asset must contain tape beyond the carpet for the absence oracle');
assert.ok(originalProtrusionWitnesses.length>500,'Source asset must contain the real projecting hub funnel');
const repairStarted=performance.now(),{field,stats}=sandbox.makeMenuField(source),repairMs=performance.now()-repairStarted;
field.updateMatrixWorld(true);
const outputMeshes=field.children.filter(object=>object.isMesh),after=new Map(outputMeshes.map(mesh=>[mesh.name,triangles(mesh)]));
const assertClean=faces=>{
  const all=[...faces.values()].flat();assert.equal(blackNetFaces(faces).length,0,'Black net panel geometry remains');assert.equal(all.filter(tagFace).length,0,'AprilTag geometry remains');assert.equal(looseTape(faces).length,0,'Tape hangs beyond the carpet');assert.equal(protrusionFaces(faces).length,0,'Projecting hub funnel remains');
};
assert.throws(()=>assertClean(before),/Black net panel geometry remains/,'Positive control: the original dirty asset must fail the cleanup oracle');
assertClean(after);
for(const name of ['c_100_0_0','c_0_0_100']){
  const witnesses=before.get(name).filter(rimFace),kept=new Set(after.get(name).map(face=>face.key));
  assert.ok(witnesses.length>20,'Source must contain enough colored hub-rim faces');
  for(const face of witnesses)assert.ok(kept.has(face.key),name+': original goal rim face was removed');
}
assert.equal(stats.sourceTriangles,[...before.values()].reduce((sum,faces)=>sum+faces.length,0));
assert.equal(stats.resultTriangles,outputMeshes.reduce((sum,mesh)=>sum+triangles(mesh).length,0));
assert.ok(stats.tapeTrianglesRemoved>10);assert.ok([...after].filter(([name])=>/^tape_/.test(name)).reduce((n,[,f])=>n+f.length,0)>10,'The tape on the carpet stays');assert.ok(stats.tagTrianglesRemoved>100);assert.ok(stats.protrusionTrianglesRemoved>500);assert.ok(stats.trenchTrianglesReplaced>500);
assert.equal(stats.trenchPlates,8);
const plates=outputMeshes.filter(mesh=>mesh.name==='menu-trench-sideplate');assert.equal(plates.length,8);
const edgeCounts=faces=>{
  const edges=new Map(),pointKey=p=>[p.x,p.y,p.z].map(value=>value.toFixed(5)).join(',');
  for(const face of faces)for(let j=0;j<3;j++){
    const key=[pointKey(face.points[j]),pointKey(face.points[(j+1)%3])].sort().join('|');edges.set(key,(edges.get(key)||0)+1);
  }
  return [...edges.values()];
};
for(const plate of plates){
  const size=new T.Box3().setFromObject(plate).getSize(new T.Vector3()),faces=triangles(plate);
  assert.ok(Math.abs(size.z-.008)<.00001&&size.x>1.18&&size.x<1.2&&size.y<.52,'Repair must remain a thin side sheet, not block the trench');
  assert.ok(edgeCounts(faces).every(count=>count===2),'Trench sheet must be watertight with no open/non-manifold edges');
  assert.ok(edgeCounts(faces.slice(1)).some(count=>count!==2),'Positive control: removing a triangle must expose an open edge');
}
// Structural holders now remain: every original metal rod/bracket triangle is
// retained, while the independent black cloth and funnel absence checks still pass.
const holderTriangles=faces=>faces.filter(face=>{
  const points=face.points;
  return points.every(p=>Math.abs(p.x)>3.30&&Math.abs(p.x)<3.72&&Math.abs(p.z)>.66&&Math.abs(p.z)<.80&&p.y>1.275&&p.y<1.70)||
    points.some(p=>p.y>1.53)&&points.every(p=>Math.abs(Math.abs(p.x)-3.645)<1.3&&Math.abs(p.z)<1.25&&p.y>1.275);
});
const HOLDERS=541;   /* triangles of the two nets' frames and mounts in this model (1,720 in November's) */
const holderNames=['c_60_60_60','c_70_70_70','c_90_90_90'];
const holderWitnesses=holderNames.flatMap(name=>holderTriangles(before.get(name)));
assert.equal(holderWitnesses.length,HOLDERS,'Real source contains complete support-frame and lower-mount witnesses');
const holderStats=sandbox.repairMenuNetHolders(field);field.updateMatrixWorld(true);
assert.equal(holderStats.netHolderTrianglesRemoved,0,'Structural holder audit must never remove source support geometry');
assert.equal(holderStats.netHolderTrianglesRetained,HOLDERS,'Retain the complete original support frame and mounts');
for(const name of holderNames){
  const mesh=field.children.find(object=>object.name===name);
  const kept=new Set(triangles(mesh).map(face=>face.key));
  for(const witness of holderTriangles(before.get(name)))assert.ok(kept.has(witness.key),name+': original support triangle missing');
}
const assertSupportPresence=faces=>{
  const metal=holderNames.flatMap(name=>faces.get(name)||[]).filter(upperNetFace);
  for(const sign of [-1,1])assert.ok(metal.filter(face=>Math.sign(face.center.x)===sign).length>200,'Both hubs need their full structural upper holder frame');
};
assertSupportPresence(after);
const missingFrames=new Map([...after].map(([name,faces])=>[name,holderNames.includes(name)?faces.filter(face=>!upperNetFace(face)):faces]));
assert.throws(()=>assertSupportPresence(missingFrames),/Both hubs/,'Positive control: removing metal frames must fail presence oracle');
const holderIndices=field.children.filter(object=>holderNames.includes(object.name)).map(mesh=>arrayDigest(mesh.geometry.index.array));
const repeatedHolderStats=sandbox.repairMenuNetHolders(field);
assert.equal(repeatedHolderStats.netHolderTrianglesRemoved,0,'Net-holder pass must be idempotent');
assert.equal(repeatedHolderStats.netHolderTrianglesRetained,HOLDERS,'Repeated audit sees the same complete frames');
assert.deepEqual(field.children.filter(object=>holderNames.includes(object.name)).map(mesh=>arrayDigest(mesh.geometry.index.array)),holderIndices,'Repeated holder repair changed clean geometry');
for(const name of ['c_100_0_0','c_0_0_100']){
  const witnesses=before.get(name).filter(rimFace),mesh=field.children.find(object=>object.name===name),kept=new Set(triangles(mesh).map(face=>face.key));
  for(const face of witnesses)assert.ok(kept.has(face.key),'Net-holder removal damaged colored goal rim');
}
const capsStats=sandbox.fillMenuTagHolders(field);field.updateMatrixWorld(true);
const caps=[];field.traverse(object=>{if(object.name==='menu-blank-tag-mount')caps.push(object);});
assert.equal(capsStats.blankTagCaps,32);assert.equal(caps.length,32,'Each former paired tag region gets one blank cap');
const repeatedCapsStats=sandbox.fillMenuTagHolders(field),repeatedCaps=[];
field.traverse(object=>{if(object.name==='menu-blank-tag-mount')repeatedCaps.push(object);});
assert.equal(repeatedCapsStats.blankTagCaps,32,'Repeated infill reports the existing complete set');
assert.equal(repeatedCaps.length,32,'Tag infill pass must not duplicate caps or materials');
assert.deepEqual(repeatedCaps,caps,'Repeated infill must reuse the existing cap objects');
for(const cap of caps){
  const faces=triangles(cap),size=new T.Box3().setFromObject(cap).getSize(new T.Vector3());
  assert.equal(faces.length,12,'Tag infill must be a closed box rather than an empty frame');
  assert.ok(edgeCounts(faces).every(count=>count===2),'Tag infill must be watertight');
  assert.ok(edgeCounts(faces.slice(1)).some(count=>count!==2),'Positive control: an opened cap must fail closure');
  const dimensions=[size.x,size.y,size.z].sort((a,b)=>a-b);
  assert.ok(Math.abs(dimensions[0]-.006)<.00001&&Math.abs(dimensions[1]-.258)<.00001&&Math.abs(dimensions[2]-.258)<.00001,'Tag infill uses the intended thin plain plate dimensions');
  assert.equal(cap.material.map,null,'Blank holders must not contain AprilTag image textures');
  assert.equal(cap.material.alphaMap,null,'Blank holders must not contain cut-out tag markings');
  assert.equal(cap.material.transparent,false,'Blank holders must fill the former opening');
  assert.equal(cap.material.color.getHex(),0xc8cbce,'Blank holders use unmarked neutral metal');
}
assert.deepEqual([...source.matrix.elements],sourceRoot);
for(let i=0;i<source.children.length;i++){
  const original=source.children[i],current=snapshot(original),saved=snapshots[i];
  assert.deepEqual(current,saved,'Repair modified protected source geometry, transforms or materials');
  const copy=field.children.find(mesh=>mesh.name===original.name);assert.notEqual(copy.material,original.material,'Menu materials must be isolated');
  assert.deepEqual([...copy.matrixWorld.elements],saved.world,'Metre transforms must remain unchanged');
}
const damagedIndex=source.children[0].geometry.index.array.slice();damagedIndex[0]++;
assert.notEqual(arrayDigest(damagedIndex),snapshots[0].index,'Positive control: source mutation digest must detect a changed index');
for(const [file,hash] of protectedFiles)assert.equal(digest(fs.readFileSync(file)),hash,'Protected source file changed: '+file);
console.log(JSON.stringify({stats,holderStats,capsStats,tagWitnesses:originalTagWitnesses.length,tapeWitnesses:originalLooseTape.length,protrusionWitnesses:originalProtrusionWitnesses.length,repairMs:+repairMs.toFixed(2),totalMs:+(performance.now()-started).toFixed(2)}));
console.log('MENU FIELD VERIFIED');
