// The arena must not zoom or drift when a different-sized robot appears.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({console});
vm.runInContext(fs.readFileSync('tests/vendor/three.min.js','utf8'),context);
vm.runInContext(fs.readFileSync('src/showcase-camera.js','utf8'),context);
const T=context.THREE,frame=context.frameStableShowcaseCamera;
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,100),position=new T.Vector3(2.1-16.54/2,.002,-(2.4-8.07/2));
const box=(w,h,d)=>new T.Box3(new T.Vector3(-w/2,0,-d/2),new T.Vector3(w/2,h,d/2));
const approved=box(.823,.570,.95),small=box(.4,.2,.5),tall=box(.9,2.8,1),giant=box(8,12,9);
const snapshot=()=>JSON.stringify({world:camera.matrixWorld.elements,projection:camera.projectionMatrix.elements,bounds:[camera.left,camera.right,camera.top,camera.bottom]});
const options={camera,width:1440,height:960,compact:false,position,box:approved};
const originalBox=JSON.stringify(approved),approvedFraction=frame(options),baseline=snapshot();
assert.ok(approvedFraction.width>.2&&approvedFraction.width<.4,'Approved robot retains closeup framing');
let measurements=[];const started=performance.now();
for(let i=0;i<100;i++){
  measurements.push(frame({...options,box:[small,tall,giant,approved][i%4]}));
  assert.equal(snapshot(),baseline,'Robot size must not change camera matrices or frustum');
}
const switchMs=performance.now()-started;
assert.ok(measurements[0].width<approvedFraction.width,'Small models remain truly smaller');
assert.ok(measurements[2].width>approvedFraction.width*5,'Outlier models never force a zoom out');
assert.equal(JSON.stringify(approved),originalBox,'Input bounds remain unchanged');
frame({...options,width:390,height:400,compact:true});const compact=snapshot();
assert.notEqual(compact,baseline,'Viewport changes still reframe');
for(const model of [giant,small,tall,approved]){frame({...options,width:390,height:400,compact:true,box:model});assert.equal(snapshot(),compact,'Compact framing is also independent of model');}
frame({...options,width:390,height:400,compact:true,position:position.clone().add(new T.Vector3(1,0,0))});
assert.notEqual(snapshot(),compact,'Positive control: deliberate field anchor change moves camera');
console.log('SHOWCASE CAMERA VERIFIED '+JSON.stringify({robotSwitches:104,desktopAndCompact:true,hundredSwitchMs:switchMs}));
