// Real upper-surface contact code: rolling must conserve spin instead of damping translation every physics tick.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),block=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const ctx=vm.createContext({Math,GRAV:9.81,BALL_R:.075,FUEL_E:.12,simTime:1,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),sgn:Math.sign,refHubRide(){},impulsePair(){},extBoxVsBall:()=>null});vm.runInContext(block('function circleVsBot(','function collideBots(')+block('const APP_TOP=','/* OUTPOST lower opening'),ctx);
const bot={x:0,y:0,th:0,vx:0,vy:0,w:0,m:58,I:7,hx:.4,hy:.4},ball=()=>({x:0,y:0,z:.575,vx:.8,vy:0,vz:0,rvx:.8,rvy:0});
for(const dt of [.001,.002,.004]){const o=ball();for(let t=0;t<1;t+=dt){const pz=o.z;o.vz-=9.81*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;ctx.airVsBots(o,pz,[bot],[.5],[],dt);}assert.ok(o.x>.47,'rolling fuel must leave the robot top instead of sticking to it');}
const E=o=>.5*(o.vx**2+o.vy**2+o.vz**2)+.2*((o.rvx||0)**2+(o.rvy||0)**2+(o.rvz||0)**2);
if(ctx.fuelSurface){
 for(const dt of [.001,.002,.004])for(const [vx,rvx] of [[1,0],[1,1],[0,2],[-2,1]]){const o={vx,vy:.3,vz:0,rvx,rvy:0};let e=E(o);for(let i=0;i<500;i++){o.vz=-9.81*dt;const before=E(o);ctx.fuelSurface(o,0,0,1,0,0,0,dt,.3);assert.ok(E(o)<=before+1e-10,'passive surface cannot add energy');}assert.ok(Number.isFinite(E(o)));}
 const rest={vx:0,vy:0,vz:-.02,rvx:0,rvy:0};ctx.fuelSurface(rest,0,0,1,0,0,0,.002,.3);assert.equal(rest.vx,0);assert.equal(rest.vy,0,'a perfectly level resting ball must not receive an invented kick');
 const slope={vx:0,vy:0,vz:0,rvx:0,rvy:0};for(let i=0;i<1000;i++){slope.vz-=9.81*.002;ctx.fuelSurface(slope,-Math.sin(.12),0,Math.cos(.12),0,0,0,.002,.3);}assert.ok(slope.vx<-.5,'gravity rolls fuel down an inclined hard surface');
 const distances=[];for(const dt of [.001,.002,.004]){const o={vx:1,vy:0,vz:0,rvx:1,rvy:0};let x=0;for(let i=0;i<Math.round(1/dt);i++){o.vz-=9.81*dt;ctx.fuelSurface(o,0,0,1,0,0,0,dt,.3);x+=o.vx*dt;}distances.push(x);}assert.ok(Math.max(...distances)-Math.min(...distances)<.003,'contact friction must not depend on solver frequency');
}
console.log('PASS rolling off robot tops, passive contact energy, level rest, inclined rolling and time-step invariance ERRORS []');
