// Exercise the actual authoring scene assembly without a renderer or gameplay loop.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({console,L:16.54,W:8.07});
vm.runInContext(fs.readFileSync('tests/vendor/three.min.js','utf8'),context);
for(const file of ['menu-field.js','menu-net-holders.js','menu-tag-caps.js','showcase-camera.js'])vm.runInContext(fs.readFileSync('src/'+file,'utf8'),context);
const T=context.THREE,source=new T.Group();
for(const [x,color] of [[-3.65,0x194fcb],[3.65,0xd12b3a]]){
 const material=new T.MeshStandardMaterial({color});material.name=x<0?'c_0_0_100':'c_100_0_0';
 const mesh=new T.Mesh(new T.BoxGeometry(1,1.4,1),material);mesh.position.set(x,.7,0);source.add(mesh);
}
source.updateMatrixWorld(true);
const original=source.children.map(mesh=>({position:[...mesh.geometry.attributes.position.array],index:[...mesh.geometry.index.array],color:mesh.material.color.getHex(),transform:[...mesh.matrixWorld.elements]}));
const arena=new T.Group();arena.name='Crowd and venue';arena.add(new T.Mesh(new T.BoxGeometry(40,10,30),new T.MeshBasicMaterial()));
arena.clone=()=>{throw Error('Venue clone must never be requested');};
assert.throws(()=>arena.clone(),/Venue clone/,'Positive control: forbidden venue fixture is nonempty and observable');
Object.assign(context,{FIELD3D:source,arena,window:{CARPET:new T.Mesh(new T.PlaneGeometry(16.54,8.07),new T.MeshStandardMaterial())},showcase:{field:null,scene:new T.Scene(),camera:new T.PerspectiveCamera(),stats:{}},scene:{getObjectByName:name=>name==='aprilTags'?new T.Mesh(new T.PlaneGeometry(.1651,.1651),new T.MeshBasicMaterial()):null},addMenuHubLights:()=>{context.showcase.stats.hubLightPanels=8;}});
const authoring=fs.readFileSync('src/home-showcase.js','utf8');
vm.runInContext(authoring.slice(authoring.indexOf('function addShowcaseField()'),authoring.indexOf('function resizeShowcase()')),context);
context.addShowcaseField();
assert.equal(context.showcase.stats.venueObjects,0);assert.equal(context.showcase.scene.children.length,3,'Only the clean field, the carpet and the AprilTag stickers added before hub lights');
assert.equal(context.showcase.stats.blankTagCaps,32);assert.equal(context.showcase.stats.trenchPanelsAdded,8,'Existing presentation cleanup remains applied');
for(let i=0;i<source.children.length;i++){
 const mesh=source.children[i];assert.deepEqual({position:[...mesh.geometry.attributes.position.array],index:[...mesh.geometry.index.array],color:mesh.material.color.getHex(),transform:[...mesh.matrixWorld.elements]},original[i],'Source field stays immutable');
}
for(const [width,height] of [[1920,1080],[1440,960],[390,844]]){
 context.frameAuthoringField(width,height);
 const point=new T.Vector3();let count=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 context.showcase.field.traverse(mesh=>{
  if(!mesh.isMesh)return;const p=mesh.geometry.attributes.position,index=mesh.geometry.index;
  for(let i=0;i<(index?index.count:p.count);i++){
   const at=index?index.getX(i):i;point.fromBufferAttribute(p,at).applyMatrix4(mesh.matrixWorld).project(context.showcase.camera);
   assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1,'All prepared field geometry stays in frame');count++;
   minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
  }
 });
 assert.ok(count>1000);assert.ok(context.showcase.stats.framingVertices>1000);
 assert.ok(Math.abs(minX+maxX)<.00001&&Math.abs(minY+maxY)<.00001,'Actual geometry is centered in both axes');
 assert.ok(Math.abs(Math.max(maxX-minX,maxY-minY)-2/1.045)<.00001,'Field fills the available frame with the intended margin');
}
console.log('FIELD-ONLY AUTHORING VERIFIED: venue sentinel excluded, source immutable, cleanup retained, all prepared geometry framed.');
