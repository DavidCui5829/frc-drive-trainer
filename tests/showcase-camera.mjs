// Whole-field camera keeps every perimeter corner visible without depending on robot size.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const length=16.54,width=8.07;
const context=vm.createContext({console,L:length,W:width});
vm.runInContext(fs.readFileSync('tests/vendor/three.min.js','utf8'),context);
vm.runInContext(fs.readFileSync('src/showcase-camera.js','utf8'),context);
const T=context.THREE,frame=context.frameStableShowcaseCamera;
const camera=new T.PerspectiveCamera();
const snapshot=()=>JSON.stringify({world:camera.matrixWorld.elements,projection:camera.projectionMatrix.elements});
const cases=[[1920,1080],[1440,960],[1100,780],[800,600],[390,844],[844,390],[2560,1080]];
let cornersChecked=0;
for(const [w,h] of cases){
 const result=frame({camera,width:w,height:h});
 assert.ok(Number.isFinite(result.distance)&&result.distance>0,'Finite camera distance');
 assert.equal(camera.aspect,w/h);
 for(const x of [-length/2-.35,length/2+.35])for(const y of [0,3.2])for(const z of [-width/2-.35,width/2+.35]){
  const p=new T.Vector3(x,y,z).project(camera);
  assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1,`Entire field inside ${w}x${h}: ${p.toArray()}`);
  assert.ok(p.z>-1&&p.z<1,'Field is between clipping planes');cornersChecked++;
 }
 const blue=new T.Vector3(-length/2,0,0).project(camera),red=new T.Vector3(length/2,0,0).project(camera);
 assert.ok(blue.x>red.x,'Blue alliance projects to the right');
 assert.ok(blue.y<red.y,'Blue alliance projects to the foreground');
 assert.ok(blue.z<red.z,'Blue alliance is nearer the camera');
 const original=snapshot();frame({camera,width:w,height:h});assert.equal(snapshot(),original,'Repeated framing is stable');
}
const options={camera,width:1440,height:960},small=new T.Box3(new T.Vector3(-.2,0,-.3),new T.Vector3(.2,.5,.3)),giant=new T.Box3(new T.Vector3(-8,0,-9),new T.Vector3(8,12,9));
frame(options);const baseline=snapshot(),input=JSON.stringify([small,giant]),started=performance.now();
for(let i=0;i<100;i++){
 frame({...options,box:i%2?small:giant,position:new T.Vector3(i,0,0)});
 assert.equal(snapshot(),baseline,'Legacy robot bounds and anchors cannot zoom or move the whole-field camera');
}
assert.equal(JSON.stringify([small,giant]),input,'Input model bounds remain immutable');
const hundredFramesMs=performance.now()-started;
frame({...options,width:390,height:844});assert.notEqual(snapshot(),baseline,'Aspect ratio changes reframe the field');
assert.equal(frame({camera,width:0,height:844}),null,'Invalid viewport does not change camera');
console.log('WHOLE FIELD CAMERA VERIFIED '+JSON.stringify({viewports:cases.length,cornersChecked,robotIndependentFrames:100,hundredFramesMs}));
