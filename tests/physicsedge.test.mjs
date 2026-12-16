// Edge cases and randomized invariants for the base physics, on the real code (sections of src/sim_src.html and
// src/robot_contacts.js run in a sandbox, no renderer). Each check states the physical law it holds the code to:
// momentum is conserved and passive contacts never add energy, for any geometry (random fuzz, fixed seed);
// degenerate inputs (balls exactly on top of each other, a ball at a robot's dead centre) still resolve, finitely;
// the flight integrator converges with the step and reaches the right terminal speed; roll-out distances match
// the documented carpet model.   node tests/physicsedge.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../src/robot_contacts.js';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
function section(from,to){const a=source.indexOf(from),b=source.indexOf(to,a);assert.ok(a>=0&&b>a,`section ${from}`);return source.slice(a,b);}
const context=vm.createContext({console});
vm.runInContext(`
const GRAV=9.81,BALL_R=.075,BALL_M=.215,L=16.54,W=8.07;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sgn=Math.sign;
let simTime=1,SPLIT=null,defOn=false;
const FMAP={top:null,sdfB:null},FL={hubs:[]},RS={intakeQ:[]},RP={cap:48};
const player={x:8,y:4,th:0,vx:0,vy:0,w:0,m:58,I:7,hx:.4,hy:.4,app:null},defender={x:10,y:4,th:0,vx:0,vy:0,w:0,m:58,I:7,hx:.4,hy:.4,tz:.4};
let balls=[],height=1.2;
const bumpAt=()=>0,bodyHeight=()=>height,hasMech=()=>false,refHubRide=()=>{};
${section('function circleVsBot(','function collideBots(')}
${section('function impulsePair(','function polyContainsDepth(')}
${section('const APP_TOP=','/* OUTPOST lower opening')}
${section('function stepAir(','function stepHubBall(')}
${section('const FUEL_E=','const FUEL_WALL_GIVE=')}
${section('function stepFuel(','function spawnBalls(')}
globalThis.api={carpet:fuelCarpet,air:stepAir,contact:impulsePair,pair:fuelPair,circle:circleVsBot,player,
  // the floor contact passes as stepFuel runs them (three passes over every pair, then carpet and motion)
  floor(list,sec,dt=.004){for(let t=0;t<sec;t+=dt){for(let pass=0;pass<3;pass++)for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)fuelPair(list[i],list[j],pass,4*BALL_R*BALL_R);
    for(const o of list){fuelCarpet(o,dt);o.x+=o.vx*dt;o.y+=o.vy*dt;}}}};
`,context);
const {api}=context,C=globalThis.RobotContacts,R=.075,M=.215;
let seed=12345;const rnd=()=>((seed=Math.imul(seed^seed>>>15,2246822507)+0x6d2b79f5|0)>>>0)/4294967296,uni=(a,b)=>a+(b-a)*rnd();
const finite=(...v)=>v.every(Number.isFinite);
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg||''} ${a} != ${b} (tol ${tol})`);
const fuel=(o={})=>({x:8,y:4,z:R,vx:0,vy:0,vz:0,m:M,w:0,st:'floor',sl:0,...o});
const counts={};const note=k=>counts[k]=(counts[k]||0)+1;

// 1. Ball-ball contact, random overlapping pairs on every pass: momentum exact, kinetic energy never grows, the overlap is
//    resolved to touching, everything finite.
for(let i=0;i<4000;i++){const pass=i%3,ang=uni(0,2*Math.PI),d=uni(.01,2*R),a=fuel({x:5,y:5,vx:uni(-8,8),vy:uni(-8,8)}),b=fuel({x:5+d*Math.cos(ang),y:5+d*Math.sin(ang),vx:uni(-8,8),vy:uni(-8,8)});
 const px=a.vx+b.vx,py=a.vy+b.vy,e=a.vx**2+a.vy**2+b.vx**2+b.vy**2;api.pair(a,b,pass,4*R*R);
 assert.ok(finite(a.x,a.y,a.vx,a.vy,b.x,b.y,b.vx,b.vy),'finite pair result');near(a.vx+b.vx,px,1e-9,'pair x momentum');near(a.vy+b.vy,py,1e-9,'pair y momentum');
 assert.ok(a.vx**2+a.vy**2+b.vx**2+b.vy**2<=e*(1+1e-12)+1e-12,'pair cannot add kinetic energy');near(Math.hypot(a.x-b.x,a.y-b.y),2*R,1e-9,'overlap resolved to touching');note('pairs');}
// 2. Two balls exactly on top of each other (a spawn or a snapshot can put them there) must still come apart, the same
//    way every time (no randomness: rollback rooms replay it), and without throwing either one across the field.
{const runs=[0,1].map(()=>{const a=fuel({x:6,y:3}),b=fuel({x:6,y:3});api.floor([a,b],.5);return [a,b];});
 const [[a,b],[a2,b2]]=runs,d=Math.hypot(a.x-b.x,a.y-b.y);
 assert.ok(d>=2*R-1e-3,`coincident balls separate (distance ${d.toFixed(4)} m)`);assert.ok(Math.hypot(a.vx,a.vy)<1&&Math.hypot(b.vx,b.vy)<1,'gently');
 assert.equal(a.x,a2.x);assert.equal(b.y,b2.y,'deterministically');note('coincident');}
// Three or more stacked on one spot, and a pair a hair apart (below the old 1e-5 m threshold).
for(const n of [3,6]){const list=Array.from({length:n},()=>fuel({x:7,y:2}));api.floor(list,1);
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const d=Math.hypot(list[i].x-list[j].x,list[i].y-list[j].y);assert.ok(d>=2*R-2e-3,`${n} coincident balls separate (${i},${j}: ${d.toFixed(4)})`);}
 assert.ok(list.every(o=>finite(o.x,o.y,o.vx,o.vy)));note('stacks');}
{const a=fuel({x:6,y:3}),b=fuel({x:6+3e-6,y:3});api.floor([a,b],.5);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=2*R-1e-3,'nearly coincident balls separate');}

// 3. Ball-robot impulse, random contacts on a spinning robot: linear and angular momentum conserved exactly, energy
//    (including spin) never grows, and afterwards the contact point is no longer closing.
for(let i=0;i<4000;i++){const ang=uni(0,2*Math.PI),nx=Math.cos(ang),ny=Math.sin(ang),bot={x:uni(1,15),y:uni(1,7),vx:uni(-5,5),vy:uni(-5,5),w:uni(-8,8),m:uni(30,70),I:uni(3,9)};
 const o={x:bot.x+nx*uni(.2,.6),y:bot.y+ny*uni(.2,.6),vx:uni(-15,15),vy:uni(-15,15),m:M},px=o.x-nx*R,py=o.y-ny*R,e=uni(0,1),mu=uni(0,1.2);
 const P=[o.m*o.vx+bot.m*bot.vx,o.m*o.vy+bot.m*bot.vy],Lz=(b,w)=>b.m*(b.x*b.vy-b.y*b.vx)+(w?b.I*b.w:0),L0=Lz(o)+Lz(bot,1);
 const E=()=>.5*o.m*(o.vx**2+o.vy**2)+.5*bot.m*(bot.vx**2+bot.vy**2)+.5*bot.I*bot.w**2,E0=E(),v0=[o.vx,o.vy];
 api.contact(o,bot,px,py,nx,ny,0,e,mu);   // (no overlap to push out: that moves both bodies, which is not an impulse)
 assert.ok(finite(o.vx,o.vy,bot.vx,bot.vy,bot.w),'finite impulse');near(o.m*o.vx+bot.m*bot.vx,P[0],1e-8,'x momentum');near(o.m*o.vy+bot.m*bot.vy,P[1],1e-8,'y momentum');
 {const Jx=o.m*(o.vx-v0[0]),Jy=o.m*(o.vy-v0[1]);   // the ball is a point mass here (its spin about the vertical does not matter): all the
   // angular momentum change is the impulse's moment about the ball's centre; the robot's spin takes exactly its share
   near(Lz(o)+Lz(bot,1)-L0,(o.x-px)*Jy-(o.y-py)*Jx,1e-6*Math.max(1,Math.abs(L0)),'angular momentum');}assert.ok(E()<=E0*(1+1e-10)+1e-9,`impulse added energy ${E()-E0}`);
 const rx=px-o.x,ry=py-o.y,rbx=px-bot.x,rby=py-bot.y,vn=(o.vx-0*ry-(bot.vx-bot.w*rby))*nx+(o.vy+0*rx-(bot.vy+bot.w*rbx))*ny;
 assert.ok(vn>=-1e-9,`contact still closing after the impulse (${vn})`);note('impulses');}

// Pushing the overlap out moves both by inverse mass: their centre of mass stays put.
for(let i=0;i<500;i++){const a={x:uni(0,9),y:uni(0,9),vx:0,vy:0,m:M},b={x:uni(0,9),y:uni(0,9),vx:0,vy:0,w:0,m:uni(30,70),I:5},ang=uni(0,6.28),cx=(a.m*a.x+b.m*b.x)/(a.m+b.m),cy=(a.m*a.y+b.m*b.y)/(a.m+b.m);
 api.contact(a,b,a.x,a.y,Math.cos(ang),Math.sin(ang),uni(0,.05),.3,.5);near((a.m*a.x+b.m*b.x)/(a.m+b.m),cx,1e-9,'centre of mass x');near((a.m*a.y+b.m*b.y)/(a.m+b.m),cy,1e-9,'centre of mass y');}
// 4. A ball anywhere in or on a robot (dead centre, on a face, on a corner, rotated robots) gets a finite unit normal and
//    a depth that, applied, leaves it just touching.
for(let i=0;i<3000;i++){const b={x:8,y:4,th:uni(-Math.PI,Math.PI),hx:uni(.25,.5),hy:uni(.25,.5)},c=Math.cos(b.th),s=Math.sin(b.th);
 const k=i%4,lx=k===0?0:k===1?b.hx*(rnd()<.5?-1:1):uni(-b.hx-R*.9,b.hx+R*.9),ly=k===0?0:k===2?b.hy*(rnd()<.5?-1:1):uni(-b.hy-R*.9,b.hy+R*.9);
 const x=b.x+lx*c-ly*s,y=b.y+lx*s+ly*c,r=api.circle(b,x,y,R);if(!r)continue;
 assert.ok(finite(r.nx,r.ny,r.pen,r.px,r.py)&&r.pen>0,'finite contact');near(Math.hypot(r.nx,r.ny),1,1e-9,'unit normal');
 const after=api.circle(b,x-r.nx*r.pen*(1+1e-9),y-r.ny*r.pen*(1+1e-9),R);assert.ok(!after||after.pen<1e-7,`pushing out by pen leaves it touching (${after&&after.pen})`);note('robot-overlaps');}

// 5. Flight. The landing point converges as the step shrinks (first order: halving the step halves the error); a ball
//    dropped faster than terminal speed slows to sqrt(g/k) without overshooting; drag and Magnus lift never add
//    mechanical energy at any speed the game produces; a bounce off the carpet never comes back faster.
const land=(dt,lift)=>{const o=fuel({x:2,y:4,z:.6,vx:8*Math.cos(.9),vy:0,vz:8*Math.sin(.9),st:'air',kd:.023,lift});let t=0;while(o.vz>0||o.z>R+1e-9){const z=o.z,x=o.x;api.air(o,dt);t+=dt;if(o.z<=R+1e-6&&o.vz>=0){return x+(o.x-x)*(z-R)/Math.max(1e-9,z-o.z);}if(t>5)break;}return o.x;};
for(const lift of [0,.15,.3]){const xs=[.004,.002,.001,.0005].map(dt=>land(dt,lift)),ref=xs[3];
 assert.ok(Math.abs(xs[1]-ref)<.03,`landing point at 2 ms within 3 cm of 0.5 ms (lift ${lift}: ${xs.map(x=>x.toFixed(4))})`);
 assert.ok(Math.abs(xs[2]-ref)<=Math.abs(xs[1]-ref)+1e-4,'and converging');note('flights');}
{const o=fuel({z:1000,vz:-35,st:'air',kd:.023}),vt=Math.sqrt(9.81/.023);let prev=-35;for(let i=0;i<20000;i++){api.air(o,.002);assert.ok(o.vz>=prev-1e-12&&o.vz<=-vt+1e-6,'monotonic approach to terminal speed');prev=o.vz;}
 near(o.vz,-vt,.01,'terminal speed sqrt(g/k)');}
{const o=fuel({z:1000,vz:0,st:'air',kd:.023}),vt=Math.sqrt(9.81/.023);for(let i=0;i<20000;i++){api.air(o,.002);assert.ok(o.vz>=-vt-1e-6,'never falls faster than terminal speed');}near(o.vz,-vt,.01);}
for(let i=0;i<400;i++){const sp=uni(1,30),el=uni(-1.4,1.4),az=uni(0,6.28),lift=uni(0,.35),o=fuel({z:500,vx:sp*Math.cos(el)*Math.cos(az),vy:sp*Math.cos(el)*Math.sin(az),vz:sp*Math.sin(el),st:'air',kd:uni(.015,.03),lift});
 const En=()=>.5*(o.vx**2+o.vy**2+o.vz**2)+9.81*o.z;let e=En();for(let k=0;k<500;k++){api.air(o,.002);const e2=En();assert.ok(e2<=e+1e-9,`flight gained energy (${sp.toFixed(1)} m/s, lift ${lift.toFixed(2)})`);e=e2;}note('energy-flights');}
for(const vz of [-.5,-2,-6,-12,-25]){const o=fuel({z:R+.001,vz,st:'air',kd:.023});api.air(o,.002);assert.ok(o.z>=R-1e-9,'never below the carpet');assert.ok(Math.abs(o.vz)<=Math.abs(vz)+1e-9,`carpet bounce at ${vz} m/s came back faster (${o.vz})`);}

// 6. Carpet. The documented roll-outs (a 1 m/s roll stops after about 1 m, a 3.6 m/s roll after about 11 m); a knock
//    that leaves with no spin slides until it rolls at about 5/7 of its speed (solid sphere), so it goes less far; the
//    same at every step size, along a straight line, down to the 0.1 mm/s below which the fuel step puts it to sleep.
const rollout=(v,rolling,dt=.002)=>{const o=fuel({vx:v*.6,vy:v*.8,rvx:rolling?v*.6:0,rvy:rolling?v*.8:0});let s=0,t=0,vr=null;
 while(Math.hypot(o.vx,o.vy)>1e-4&&t<60){const x=o.vx,y=o.vy;api.carpet(o,dt);s+=Math.hypot(o.vx,o.vy)*dt;t+=dt;if(vr==null&&Math.hypot(o.vx-o.rvx,o.vy-o.rvy)<1e-3)vr=Math.hypot(o.vx,o.vy);
  assert.ok(o.vx*x+o.vy*y>=0,'never reverses');near(o.vx*.8-o.vy*.6,0,1e-9,'stays on its line');}
 assert.ok(t<60,'comes to rest');return {s,t,vr};};
{const r1=rollout(1,true),r3=rollout(3.6,true),k3=rollout(3.6,false);
 assert.ok(r1.s>.85&&r1.s<1.2,`1 m/s roll-out ${r1.s.toFixed(2)} m`);assert.ok(r3.s>9.5&&r3.s<12.5,`3.6 m/s roll-out ${r3.s.toFixed(2)} m`);
 assert.ok(k3.vr>.6*3.6&&k3.vr<5/7*3.6+1e-6,`a sliding knock rolls at under 5/7 of its speed (${k3.vr.toFixed(2)})`);assert.ok(k3.s<r3.s,'and goes less far than a roll');
 for(const dt of [.001,.004])for(const [v,rl,ref] of [[3.6,true,r3],[3.6,false,k3]]){const r=rollout(v,rl,dt);near(r.s,ref.s,.02*ref.s,`roll-out at ${dt*1000} ms step`);}
 const rest=fuel({vx:0,vy:0,rvx:0,rvy:0});api.carpet(rest,.002);assert.equal(rest.vx,0);assert.equal(rest.vy,0);note('carpet');}

// 7. Robot against robot, random poses and speeds: momentum conserved, energy (with spin) never grows, the overlap gone,
//    and the result the same whichever robot is passed first.
const box=(hx,hy)=>C.rect('bumper',-hx,hx,-hy,hy,.03,.16);
const mk=(x,y,th,hx,hy)=>({x,y,th,hx,hy,m:uni(40,70),I:uni(4,9),vx:uni(-5,5),vy:uni(-5,5),w:uni(-6,6),tz:0,parts:[box(hx,hy)]});
const clone=b=>({...b,parts:b.parts});
for(let i=0;i<1500;i++){const ha=[uni(.3,.5),uni(.3,.5)],hb=[uni(.3,.5),uni(.3,.5)],ang=uni(0,6.28),d=uni(.3,1.2);
 const A=mk(8,4,uni(-3.2,3.2),...ha),B=mk(8+d*Math.cos(ang),4+d*Math.sin(ang),uni(-3.2,3.2),...hb);
 if(!C.contact(A,A.parts[0],B,B.parts[0]))continue;
 const P0=[A.m*A.vx+B.m*B.vx,A.m*A.vy+B.m*B.vy],E=(a,b)=>.5*(a.m*(a.vx**2+a.vy**2)+a.I*a.w**2+b.m*(b.vx**2+b.vy**2)+b.I*b.w**2),E0=E(A,B);
 const A2=clone(A),B2=clone(B);C.collide(A,B);C.collide(B2,A2);
 assert.ok(finite(A.x,A.y,A.vx,A.vy,A.w,B.x,B.y,B.vx,B.vy,B.w),'finite robot contact');
 near(A.m*A.vx+B.m*B.vx,P0[0],1e-6,'robot x momentum');near(A.m*A.vy+B.m*B.vy,P0[1],1e-6,'robot y momentum');
 assert.ok(E(A,B)<=E0*(1+1e-9)+1e-9,`robot contact added energy ${(E(A,B)-E0).toFixed(6)} J`);
 const left=C.contact(A,A.parts[0],B,B.parts[0]);assert.ok(!left||left.pen<1e-4,`robots still overlap by ${left&&left.pen}`);
 for(const [p,q] of [[A,A2],[B,B2]])for(const k of ['x','y','vx','vy','w'])near(p[k],q[k],1e-6*Math.max(1,Math.abs(p[k])),`order-independent ${k}`);
 note('robot-pairs');}
console.log('counts',JSON.stringify(counts));
console.log('PASS physics edge cases: pair/impulse/robot contacts conserve momentum and never add energy, coincident balls separate, dead-centre contacts, flight convergence and terminal speed, carpet roll-outs ERRORS []');
