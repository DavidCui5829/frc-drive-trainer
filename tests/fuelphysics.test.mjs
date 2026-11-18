// Numerical invariants on the real flight, carpet and robot/fuel collision code, without a renderer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
function section(from,to){const a=source.indexOf(from),b=source.indexOf(to,a);assert.ok(a>=0&&b>a);return source.slice(a,b);}
const context=vm.createContext({console});
vm.runInContext(`
const GRAV=9.81,BALL_R=.075,BALL_M=.215,L=16.54,W=8.07;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sgn=Math.sign;
let simTime=1,SPLIT=null,defOn=false;
const FMAP={top:null,sdfB:null},RB={hubs:[]},RS={intakeQ:[]},RP={cap:48};
const player={x:8,y:4,th:0,vx:0,vy:0,w:0,m:58,I:7,hx:.4,hy:.4,app:null},defender={x:10,y:4,th:0,vx:0,vy:0,w:0,m:58,I:7,hx:.4,hy:.4,tz:.4};
let balls=[],height=1.2;
const bumpAt=()=>0,bodyHeight=()=>height,hasMech=()=>false,refHubRide=()=>{};
${section('function circleVsBot(','function collideBots(')}
${section('function impulsePair(','function polyContainsDepth(')}
${section('const APP_TOP=','/* OUTPOST lower opening')}
${section('function stepAir(','function stepHubBall(')}
${section('const FUEL_E=','const FUEL_WALL_GIVE=')}
${section('function stepBallsRebuilt(','function spawnBalls(')}
globalThis.api={carpet:fuelCarpet,air:stepAir,contact:impulsePair,pair:fuelPair,player,
  airborne(o,h,tz=0){height=h;player.tz=tz;balls=[o];stepBallsRebuilt(.002,false);},
  againstDefender(o){defOn=true;try{balls=[o];stepBallsRebuilt(.002,false);}finally{defOn=false;}},
  overlaps:o=>circleVsBot(player,o.x,o.y,BALL_R)};
`,context);
const {api}=context;
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const fuel=(overrides={})=>({x:8,y:4,z:1,vx:0,vy:0,vz:0,m:.215,w:0,st:'air',...overrides});
const carpetEnergy=o=>.5*.215*(o.vx**2+o.vy**2)+.2*.215*((o.rvx||0)**2+(o.rvy||0)**2);
for(const [vx,vy,rvx,rvy] of [[1,0,1,0],[5,-2,0,0],[0,0,3,1],[-1,2,5,-4]]){
  const o=fuel({vx,vy,rvx,rvy});let e=carpetEnergy(o);
  for(let i=0;i<15000;i++){api.carpet(o,.004);   // 60 s: at the measured 0.128 m/s^2 a 3.9 m/s roll takes ~30 s to stop on open carpet
    const after=carpetEnergy(o);assert.ok(after<=e+1e-10,'passive carpet cannot add energy');e=after;}
  assert.ok(Math.hypot(o.vx,o.vy)<.001,'carpet rolling/sliding settles');
}
// In one flight step, drag and gravity act with the same units and semi-implicit integration as the shot solver.
{const o=fuel({vx:3,vy:4,vz:2}),dt=.002,k=.023*Math.sqrt(29);api.air(o,dt);
 near(o.vx,3*(1-k*dt));near(o.vy,4*(1-k*dt));near(o.vz,2-(9.81+2*k)*dt);
 near(o.z,1+o.vz*dt);assert.equal(o.st,'air');}
// A descending ball bounces off the carpet and settles; perimeter restitution cannot accelerate it.
{const o=fuel({z:.08,vz:-2});api.air(o,.01);near(o.z,.075);assert.ok(o.vz>0&&o.vz<2);
 for(let i=0;i<3000&&o.st==='air';i++)api.air(o,.002);assert.equal(o.st,'floor');near(o.vz,0);}
{const o=fuel({x:.076,vx:-3});api.air(o,.002);near(o.x,.075);assert.ok(o.vx>0&&o.vx<3);}
// Equal/opposite robot/fuel impulses conserve linear momentum and dissipate energy at a head-on bumper hit.
{const a=fuel({x:.45,vx:-3}),b={x:0,y:4,vx:1,vy:0,w:0,m:58,I:7};
 const momentum=a.m*a.vx+b.m*b.vx,energy=.5*(a.m*a.vx**2+b.m*b.vx**2);
 api.contact(a,b,.4,4,1,0,.025,.12,.2);near(a.m*a.vx+b.m*b.vx,momentum);
 assert.ok(.5*(a.m*a.vx**2+b.m*b.vx**2)<=energy);assert.ok(a.vx>b.vx);}
// Every contact iteration conserves equal-ball momentum and cannot create kinetic energy. Later passes must
// remove newly introduced closing velocity without bouncing again, including a shallow hit on sleeping fuel.
for(const pass of [0,1,2]){
 const a=fuel({x:1,z:.075,vx:0,vy:.2,sl:1}),b=fuel({x:1.149,z:.075,vx:-1,vy:-.3,sl:0});
 const px=a.vx+b.vx,py=a.vy+b.vy,energy=a.vx**2+a.vy**2+b.vx**2+b.vy**2;
 api.pair(a,b,pass,4*.075**2);
 near(a.vx+b.vx,px);near(a.vy+b.vy,py);assert.ok(a.vx**2+a.vy**2+b.vx**2+b.vy**2<=energy+1e-12,'passive ball pair cannot add kinetic energy');
 assert.equal(a.sl,0,'a normal impulse wakes a sleeping ball even below the 4 mm position-wake threshold');
 if(pass>0)near(a.vx,b.vx);else near(b.vx-a.vx,.4);
}
// The longer horizontal wake radius still applies when the balls do not physically touch.
for(const [x,wakes] of [[1.16,true],[1.171,false]]){
 const upper=fuel({x:1,z:.175,sl:1}),lower=fuel({x,z:.075,vx:1,sl:0});
 assert.equal(api.pair(upper,lower,0,4*.075**2),false);
 assert.equal(upper.sl,wakes?0:1);
 assert.equal(upper.x,1);
}
// No fixed world-height cutoff may discard a collision with a tall or terrain-raised imported robot.
for(const [h,tz,z] of [[1.2,0,1.05],[.6,.5,1.0],[.52,0,.4]]){
 Object.assign(api.player,{x:8,y:4,vx:0,vy:0,w:0});const o=fuel({x:8.45,z,vx:-2});api.airborne(o,h,tz);
 assert.ok(o.vx>0,`airborne fuel must hit body at z=${z}, height=${h}, terrain=${tz}`);
 assert.ok((api.overlaps(o)?.pen||0)<1e-6,'robot and fuel separate by inverse mass');
}
Object.assign(api.player,{x:8,y:4,vx:0,vy:0,w:0});
{const o=fuel({x:8.45,z:1.5,vx:-2});api.airborne(o,1.2);assert.ok(o.vx<0,'fuel above the body passes overhead');}
// Elevated sliding walls can be higher than the body, and must also survive the broadphase.
Object.assign(api.player,{x:8,y:4,vx:0,vy:0,w:0,parts:[
 {kind:'hopperFront',x0:.64,x1:.65,y0:-.3,y1:.3,z0:.3,z1:1.2},
 {kind:'hopperLeft',x0:.4,x1:.65,y0:-.3,y1:-.29,z0:.3,z1:1.2}]});
{const o=fuel({x:8.7,z:1.05,vx:-2});api.airborne(o,.52);assert.ok(o.vx>0,'tall extended hopper wall stays solid');}
{const o=fuel({x:10.45,z:.75,vx:-2});api.againstDefender(o);assert.ok(o.vx>0,'defender body height includes its terrain elevation');}
console.log('PASS fuel friction energy, gravity/drag, bounces, pair-pass momentum/passivity/waking and tall/raised robot contacts ERRORS []');
