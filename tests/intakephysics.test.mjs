// The real intake integrator must use the same accelerating robot frame as the hopper, without recovery teleports.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../src/robot_intake.js';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const start=source.indexOf('function stepIntake('),end=source.indexOf('// a captured ball enters',start);
assert.ok(start>=0&&end>start);
const T=RobotIntake.channel({ax:1,az:0,bx:0,bz:0,y0:-.3,y1:.3});
function fixture(options={}){
 const o={st:'intake',hx:.5,hy:.01,hz:.08,hvx:.5,hvy:-.2,hvz:0,...options.fuel};
 const player={th:0,w:0,tz:0,pitch:0,roll:0,...options.player};
 const RS={intakeQ:[o],hb:[],rollersOn:true,deploy:1,held:0,capTok:0,ax:0,ay:0,pw:0,...options.RS};
 const ctx=vm.createContext({RobotIntake,Math,GRAV:9.81,BALL_R:.075,player,RS,RP:{cap:60},simTime:1,
  clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),intakeThroat:()=>T,intakeWithinHopper:()=>false,hopFront:()=>9,
  intakeSurfaceSpeed:()=>10.6,shooterFuelContact:()=>{},intakeStorageClear:()=>true,
  hopSpot:()=>[-.4,0,.3],heldSync:()=>{RS.held=RS.hb.length;},onIntake:()=>{},
  intakeRelease:()=>{throw Error('unexpected release');}});
 vm.runInContext(source.slice(start,end),ctx);return {o,player,RS,step:ctx.stepIntake};
}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,`${actual} != ${expected}`);
if(!process.argv.includes('--recovery-only')){
 // No roller contact here: h=.08 exceeds the grip height but remains inside the opening. Test inertial forces alone.
 for(const test of [
  {player:{th:0},RS:{ax:0,ay:4}},
  {player:{th:Math.PI/2},RS:{ax:3,ay:-2}},
  {player:{w:2},RS:{pw:1.98}},
  {player:{pitch:.1,roll:-.12},RS:{}}
 ]){
  const f=fixture(test),expected={...f.o},p=f.player,s=f.RS,dt=.004,alpha=(p.w-s.pw)/dt;
  // Newton's law in a rotating frame: g - a - 2 omega x v - alpha x r - omega x (omega x r).
  const c=Math.cos(p.th),sn=Math.sin(p.th),ax=s.ax*c+s.ay*sn,ay=-s.ax*sn+s.ay*c;
  const gx=-9.81*Math.sin(p.pitch),gy=-9.81*Math.sin(p.roll),gz=-9.81*Math.sqrt(1-Math.sin(p.pitch)**2-Math.sin(p.roll)**2);
  for(let i=0;i<2;i++){
   const fx=gx-ax+2*p.w*expected.hvy+alpha*expected.hy+p.w*p.w*expected.hx;
   const fy=gy-ay-2*p.w*expected.hvx-alpha*expected.hx+p.w*p.w*expected.hy;
   expected.hvx+=fx*.002;expected.hvy+=fy*.002;expected.hvz+=gz*.002;
   expected.hx+=expected.hvx*.002;expected.hy+=expected.hvy*.002;expected.hz+=expected.hvz*.002;
  }
  f.step(dt,false);for(const k of ['hx','hy','hz','hvx','hvy','hvz'])near(f.o[k],expected[k]);
 }
 console.log('PASS intake acceleration, side loads, Coriolis/Euler forces and tilted gravity');
}
// Free space behind a blocked entrance cannot justify moving a ball through the pile or a solid mechanism.
for(const handoff of [false,true]){
 const f=fixture({fuel:{hx:0,hy:0,hvx:0,hvy:0,stuckT:.7,prBest:1},RS:{capTok:1}}),before=[f.o.hx,f.o.hy,f.o.hz];
 f.step(.002,handoff);
 assert.equal(f.o.st,'intake','a blocked inlet cannot hand fuel into remote free space');
 assert.equal(f.RS.hb.length,0);assert.equal(f.RS.capTok,1);
 assert.ok(Math.hypot(f.o.hx-before[0],f.o.hy-before[1],f.o.hz-before[2])<.01,'recovery must not teleport');
}
// A short stall at a partial pile must not turn movable fuel into a fixed obstruction.
{
 const pile={hx:.36,hy:.01,hz:.08,hvx:0,hvy:0,hvz:0};
 const f=fixture({fuel:{hvx:-.5,stuckT:.4,prBest:1},RS:{hb:[pile],held:1}});
 f.step(.002,false);assert.ok(pile.hvx<-.1,'intake pressure must move a partial pile');
 near(f.o.hvx+pile.hvx,-.5);
}
console.log('PASS blocked-inlet continuity and substep ownership ERRORS []');
