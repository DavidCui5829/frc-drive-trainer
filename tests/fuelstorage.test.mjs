import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),block=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const H={x0:-.3,x1:.65,y0:-.35,y1:.35,floor:.15,top:.7,feedDepth:.14},RS={hb:[]},F={x0:-.4,z0:.1,st:1,nx:2,nz:2,lo:new Float32Array(4).fill(-.3),hi:new Float32Array(4).fill(.3)};
const ctx=vm.createContext({Math,BALL_R:.075,RP:{hop:H,_interior:true},RS,inShooterPath:()=>true,storageRearCAD:()=>-.2,storageRear:()=>-.225,sideFaces:()=>[{F,c:{q:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]},pose:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}}}],wallGrip(){},hopFloorNear:()=>.3});
vm.runInContext(block('function sideHold(','function hopperCADContact(')+block('function hopPickLane(','/* outtake:'),ctx);
for(const sign of [-1,1]){const o={hx:.4,hy:sign*.28,hz:.3,hvx:0,hvy:sign,hvz:0};ctx.sideHold(o);assert.ok(Math.abs(o.hy)<=.222001,'the low hopper side stays solid inside a shooter lane, away from the feeder');assert.ok(o.hvy*sign<=0);}
const feeder={hx:-.25,hy:.28,hz:.3,hvx:0,hvy:0,hvz:0};ctx.sideHold(feeder);assert.equal(feeder.hy,.28,'the actual feeder channel retains its clearance');
// Outside the feeder channel: a fuel supported by a raised CAD floor still reaches the floor-fed lane.
ctx.inShooterPath=()=>false;const raised={hx:-.2,hy:0,hz:.4};RS.hb=[raised];assert.equal(ctx.hopPickLane(0),raised);RS.hb=[{...raised,hz:.6}];assert.equal(ctx.hopPickLane(0),null,'fuel high above the floor cannot jump into the shooter');
console.log('PASS low side-wall containment, localized feeder clearance and raised-floor shot selection ERRORS []');
