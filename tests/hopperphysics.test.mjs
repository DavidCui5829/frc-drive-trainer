// Isolate the production hopper integrator/contact solver from powered belts, CAD and intake transport.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
function section(from,to){const a=source.indexOf(from),b=source.indexOf(to,a);assert.ok(a>=0&&b>a);return source.slice(a,b);}
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
function setup(rows,imported=false){
 const H={x0:-1,x1:1,y0:-1,y1:1,floor:0,top:2};
 const RS={hb:rows,intakeQ:[],slide:0,pvx:0,pvy:0,pw:0,ax:0,ay:0},player={th:0,w:0,vx:0,vy:0,pitch:0,roll:0};
 const ctx=vm.createContext({window:{__perfSlow:!!process.env.PERF_SLOW},Math,GRAV:9.81,BALL_R:.075,RS,player,RP:{hop:H,_interior:imported},FMAP:{sdfH:null},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  hasMech:()=>true,stepIntake:()=>{},netZone:()=>null,flopZone:()=>null,netField:()=>[],tentGeo:()=>null,
  hopFront:()=>H.x1,hopFloor:()=>H.floor,hopCeil:()=>H.top-.075,storageRear:()=>H.x0+.075,cadWalls:()=>false,
  slapField:()=>null,slapAngle:()=>0,shooterFuelContact:()=>{},hopperCADContact:()=>{},stationPaths:()=>{},netBagStep:()=>{}});
 vm.runInContext(section('function hopperOutside(','function hopSpill(')+section('const HOP_PAIR={n:0};','function stepHopper(dt)')+section('function stepHopper(dt)','// The net stretches:')+section('function wallGrip(','// Imported mechanism bounds'),ctx);
 return {rows,RS,player,H,step:ctx.stepHopper,walls:ctx.hopWalls,grip:ctx.wallGrip};
}
const fuel=(x,vx=0)=>({hx:x,hy:0,hz:1,hvx:vx,hvy:0,hvz:0});
const energy=rows=>rows.reduce((n,o)=>n+.5*.215*(o.hvx**2+o.hvy**2+o.hvz**2),0);
// Head-on and glancing collisions conserve all three components of momentum, after known gravity/drag.
for(const imported of [false,true])for(const [vy,vz] of [[0,0],[.4,-.3]]){
 const a=fuel(-.07,1),b=fuel(.07,-1);a.hvy=vy;a.hvz=vz;
 const dt=.004,k=Math.exp(-2.2*dt),f=setup([a,b],imported);
 const expected=[(a.hvx+b.hvx)*k,(a.hvy+b.hvy)*k,(a.hvz+b.hvz-2*9.81*dt)*k];
 const freeEnergy=.5*.215*((a.hvx**2+a.hvy**2+(a.hvz-9.81*dt)**2)+(b.hvx**2+b.hvy**2+(b.hvz-9.81*dt)**2))*k*k;
 f.step(dt);near(a.hvx+b.hvx,expected[0]);near(a.hvy+b.hvy,expected[1]);near(a.hvz+b.hvz,expected[2]);
 assert.ok(energy(f.rows)<=freeEnergy+1e-10,'passive fuel contact cannot add energy');
 assert.ok(Math.hypot(a.hx-b.hx,a.hy-b.hy,a.hz-b.hz)>=(imported?.142:.15)-1e-9);
}
// A free ball receives gravity with the robot's tilt; an unpowered hopper cannot invent belt motion.
{const o=fuel(0),f=setup([o]);f.player.pitch=.1;f.player.roll=-.08;f.step(.004);const k=Math.exp(-2.2*.004);
 near(o.hvx,-9.81*Math.sin(.1)*.004*k);near(o.hvy,-9.81*Math.sin(-.08)*.004*k);
 near(o.hvz,-9.81*Math.sqrt(1-Math.sin(.1)**2-Math.sin(-.08)**2)*.004*k);}
// The full ball radius stays within all six configured walls, and a floor/wall bounce dissipates energy.
for(const [axis,value,velocity] of [['hx',-1,-2],['hx',1,2],['hy',-1,-2],['hy',1,2],['hz',0,-2],['hz',2,2]]){
 const o=fuel(0);o[axis]=value;o[{hx:'hvx',hy:'hvy',hz:'hvz'}[axis]]=velocity;
 const f=setup([o]),before=energy([o]);f.walls(o,1);
 assert.ok(o.hx>=-.925&&o.hx<=.925&&o.hy>=-.925&&o.hy<=.925&&o.hz>=.075&&o.hz<=1.925);
 assert.ok(energy([o])<=before);
}
// Wall grip opposes tangential slipping only under sustained normal load. A free bounce does not pin falling fuel.
{const o=fuel(0),f=setup([o]);o.hvy=1;o.hvz=-1;o._fx=-10;f.RS._hdt=.004;const before=energy([o]);f.grip(o,1,0,0,-1);
 assert.ok(o.hvy>0&&o.hvy<1&&o.hvz<0&&o.hvz>-1&&energy([o])<before);near(o.hvx,0);
 o._fx=0;const v=o.hvz;f.grip(o,1,0,0,-1);near(o.hvz,v);}
console.log('PASS hopper 3D momentum/energy, foam packing, tilted gravity, six walls and passive grip ERRORS []');
