import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import '../src/robot_interior.js';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),block=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const plane=RobotInterior.build([{V:new Float32Array([.25,0,-.4,.25,.8,-.4,.25,0,.4,.25,.8,.4]),ix:new Uint32Array([0,1,2,1,3,2])}]);plane.name='comp_1';plane.rest=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const b={x:2,y:3,th:0,pitch:0,roll:0,vx:0,vy:0,w:0,hx:.4,hy:.4,frameHX:.3,frameHY:.3},state={cadContacts:[{F:plane,q:{elements:plane.rest}}],pushV:1},it={P:b,state,profile:{intake:{type:'slide'},noNet:true}};
const ctx=vm.createContext({Math,RobotInterior,GRAV:9.81,BALL_R:.075,FUEL_E:.12,simTime:1,CUR:null,window:{},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),sgn:Math.sign,refHubRide(){},impulsePair(){},extBoxVsBall:()=>null});vm.runInContext(block('const CAD_VELOCITY=','function cadFuelPose(')+block('function circleVsBot(','function collideBots(')+block('function shooterFuelDistance(','function shooterFuelClear(')+block('const APP_TOP=','/* OUTPOST lower opening'),ctx);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
for(const th of [0,.7,2])for(const pitch of [0,.12])for(const roll of [0,-.15]){Object.assign(b,{th,pitch,roll});const p={},q={};ctx.fuelBodyVector(b,.2,-.1,.4,p);ctx.fuelBodyLocal(b,{x:b.x+p.x,y:b.y+p.y,z:p.z},q);near(q.x,.2);near(q.y,-.1);near(q.z,.4);}
Object.assign(b,{th:0,pitch:0,roll:0});
const moving={x:2.32,y:3,z:.4,vx:0,vy:0,vz:0};ctx.airVsCAD(moving,it,.002);assert.ok(moving.vx>.8,'a powered moving intake transfers its surface motion');assert.ok(moving.x>=2.324);
state.pushV=0;const falling={x:2.32,y:3,z:.4,vx:0,vy:0,vz:-.1};ctx.airVsCAD(falling,it,.002);near(falling.vz,-.1,'a vertical unpowered plate cannot glue falling fuel');
const cavity={x:2.05,y:3,z:.4,vx:0,vy:0,vz:-.1};ctx.airVsBots(cavity,.401,[b],[.565],[it],.002);near(cavity.x,2.05);near(cavity.vz,-.1,'an imported open frame is not a phantom flat roof');
const outside={x:2.18,y:3,z:.3,vx:0,vy:0,vz:0};it.profile.intake.type='slapdown';state.armW=1;ctx.airVsCAD(outside,it,.002);assert.ok(outside.vx<-.2);
// Imported arm samples are not cropped to the built-in 84 cm grid.
vm.runInContext(block('function slapDist(','// one fuel against'),ctx);const F={px:.1,pz:.2,VS:.01,cad:plane};near(ctx.slapDist(F,.15,0,.5),RobotInterior.distance(plane,.25,.7,0));
const joint={ax:0,ay:0,az:1,px:.2,py:.3,pz:0,m:{move:'rot',travel:2,sign:1}},velocity={};
ctx.cadIntakeVelocity({intakeJoints:[joint]},.2,0,.7,{armW:-1},{kind:'dumper',intake:{angle:2}},velocity);near(velocity.x,-.4);near(velocity.z,0);joint.az=-1;ctx.cadIntakeVelocity({intakeJoints:[joint]},.2,0,.7,{armW:-1},{kind:'dumper',intake:{angle:2}},velocity);near(velocity.x,.4,'reversed intake axes reverse the surface motion');
console.log('PASS CAD contact geometry, complete arm fields, moving-surface force, passive vertical sliding and tilted transforms ERRORS []');
