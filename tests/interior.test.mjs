import assert from 'node:assert/strict';
import '../src/robot_interior.js';
const V=Float32Array.from([-.3,0,.3,.3,0,.3,.3,.6,.3,-.3,.6,.3]),ix=Uint32Array.from([0,1,2,0,2,3]),F=RobotInterior.build([{V,ix}]);
assert.ok(RobotInterior.distance(F,0,.3,.3)<.01,'a CAD shooter plate is solid');
assert.ok(Math.abs(RobotInterior.distance(F,0,.3,.4)-.1)<.012,'distance follows the CAD wall');
assert.ok(RobotInterior.distance(F,0,.3,.2)>.08,'both sides have a contact distance');
const rest=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],packed=await RobotInterior.pack({...F,name:'chassis',rest}),back=await RobotInterior.unpack(packed);
assert.deepEqual(back.d,F.d);assert.ok(packed.d.length<F.d.length/4,'distance fields compress before sharing');
await assert.rejects(RobotInterior.unpack({...packed,size:[100000,100000,100000]}));
await assert.rejects(RobotInterior.unpack({...packed,size:[2,2,2]}));
// Fixed shooter face blocks storage while a horizontal floor does not become a fake rear wall.
const plate={V:Float32Array.from([-.15,.1,-.5,-.15,.6,-.5,-.15,.6,.5,-.15,.1,.5]),ix},floor={V:Float32Array.from([-.4,.15,-.5,.4,.15,-.5,.4,.15,.5,-.4,.15,.5]),ix},SF=RobotInterior.build([plate,floor]);
const H={x0:-.35,x1:.35,y0:-.32,y1:.32,floor:.15,top:.55},G=RobotInterior.storageRear(SF,H);
for(const y of [-.2,0,.2])for(const z of [.23,.35,.46]){const x=RobotInterior.rearAt(G,y,z);assert.ok(x>=-.075&&x<-.025,'a complete fuel radius stays in front of the shooter');}
const onlyFloor=RobotInterior.storageRear(RobotInterior.build([floor]),H);assert.ok(Math.abs(RobotInterior.rearAt(onlyFloor,0,.23)-(H.x0+.075))<1e-7,'the configured floor stays authoritative');
const shallow=RobotInterior.storageRear(SF,{...H,top:H.floor+.15});assert.ok(Number.isFinite(RobotInterior.rearAt(shallow,0,.23)));
console.log('PASS CAD fuel contacts and bounded compressed fields ERRORS []');
