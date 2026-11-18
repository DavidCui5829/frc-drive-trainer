import assert from 'node:assert/strict';
import '../src/robot_contacts.js';
const C=globalThis.RobotContacts,box=(hx=.4,hy=.4,z0=.03,z1=.55)=>C.rect('box',-hx,hx,-hy,hy,z0,z1),bot=(x,y,th=0)=>({x,y,th,hx:.4,hy:.4,m:50,I:5,vx:0,vy:0,w:0,tz:0});
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
assert.equal(C.contact(bot(0,0),box(),bot(2,0),box()),null);
assert.equal(C.outlinePoints(bot(0,0)).length,4,'a robot without appendage descriptors still has its bumper outline');
let a=bot(0,0),b=bot(.7,0),c=C.contact(a,box(),b,box());near(c.pen,.1);near(c.nx,-1);near(c.ny,0);near(c.py,0);
const inverse=C.contact(b,box(),a,box());near(inverse.pen,c.pen);near(inverse.nx,-c.nx);near(inverse.px,c.px);
// Thin rectangles can cross with no corner inside the other: all four separating axes must still find a contact.
a=bot(0,0);b=bot(0,0,Math.PI/2);c=C.contact(a,box(.6,.003),b,box(.6,.003));assert.ok(c&&c.pen>.6);
// A completely contained shape must move to an outside face, not merely by the intersection interval's width.
c=C.contact(bot(0,0),box(.1,.1),bot(0,0),box(.5,.5));near(c.pen,.6);
assert.equal(C.contact(bot(0,0),box(.4,.4,.02,.15),bot(0,0),box(.4,.4,.30,.55)),null);
// Translation/rotation invariance, including corner-to-side contact and non-square frames.
for(let i=0;i<80;i++){const angle=i*.071,A=bot(0,0,.21),B=bot(.64,.12,-.31),first=C.contact(A,box(.4,.3),B,box(.35,.45));assert.ok(first);const co=Math.cos(angle),si=Math.sin(angle),rot=p=>bot(2+p.x*co-p.y*si,-3+p.x*si+p.y*co,p.th+angle),second=C.contact(rot(A),box(.4,.3),rot(B),box(.35,.45));near(first.pen,second.pen);near(second.nx,first.nx*co-first.ny*si);near(second.ny,first.nx*si+first.ny*co);near(second.px,2+first.px*co-first.py*si);near(second.py,-3+first.px*si+first.py*co);}
// Head-on equal masses conserve momentum and have no spurious spin from flat parallel faces.
a=bot(0,0);b=bot(.79,0);a.vx=3;b.vx=-3;a.parts=[box()];b.parts=[box()];C.collide(a,b);near(a.vx+b.vx,0);near(a.w,0);near(b.w,0);assert.ok(a.vx<0&&b.vx>0);assert.ok(!C.contact(a,box(),b,box())||C.contact(a,box(),b,box()).pen<.00001);
// Client prediction stops against a moving remote and never applies an impulse to that remote.
a=bot(0,0);b=bot(.79,0);a.vx=4;b.netVx=1;b.parts=[box()];a.parts=[box()];const untouched={...b};C.collide(a,b,{kinematicB:true,restitution:0});near(a.vx,1);near(b.x,untouched.x);near(b.vx,untouched.vx);near(b.w,untouched.w);
// Sustained pushing and rotated sides cannot accumulate penetration.
a=bot(0,0,.3);b=bot(.76,.03,-.2);a.parts=[box()];b.parts=[box()];for(let i=0;i<500;i++){a.vx=2;a.x+=.002;C.collide(a,b,{kinematicB:true,restitution:0});const overlap=C.contact(a,box(),b,box());assert.ok(!overlap||overlap.pen<.00002);}
// The sliding hopper's U-shaped walls remain deployed while the slapdown is retracted.
const P={height:.55,frameHX:.34,frameHY:.34,hop:{x1:.34,y0:-.31,y1:.31,floor:.2,top:.53,ext:{len:.30,floor:.3}},hopper:{z1:.53}};
a=bot(0,0);a.hx=a.hy=.44;a.frameHX=a.frameHY=.34;a.app=null;C.update(a,P,{deploy:0,slide:1});assert.ok(a.parts.some(p=>p.kind==='hopperFront'&&p.x1>.64));assert.equal(a.parts.filter(p=>p.kind.startsWith('hopper')).length,3);const retained=a.parts;assert.equal(C.update(a,P,{deploy:0,slide:1}),retained,'unchanged contacts reuse shape arrays');
const walls=C.wallPoints(a),outline=C.outlinePoints(a);assert.equal(C.wallPoints(a),walls);assert.equal(C.outlinePoints(a),outline);assert.ok(outline.some(([x])=>x>.64));assert.ok(walls.length>30&&walls.every(p=>p[0]>.63||Math.abs(p[1])>.30),'only physical U-walls get SDF samples');assert.ok(walls.every(p=>p[2]===.3&&p[3]===.53));
b=bot(.82,0);b.parts=[box(.2,.2,.32,.5)];assert.ok(C.contact(a,a.parts.find(p=>p.kind==='hopperFront'),b,b.parts[0]));C.update(a,P,{deploy:0,slide:0});assert.ok(!a.parts.some(p=>p.kind.startsWith('hopper')));
// Only the chassis attached to a weaker appendage moves during a rigid-to-intake contact.
const intake=C.rect('intake',.37,.63,-.32,.32,.03,.30),bumper=C.rect('bumper',-.40,.40,-.40,.40,.03,.16);
for(const swap of [false,true]){
  const driver=Object.assign(bot(0,0),{vx:3,parts:[bumper,intake]}), parked=Object.assign(bot(1.02,0),{parts:[bumper]});
  if(swap)C.collide(parked,driver);else C.collide(driver,parked);
  near(parked.x,1.02);near(parked.vx,0);near(parked.w,0);near(driver.vx,0);
  assert.ok(driver.x<-.0099);
}
const rigid=Object.assign(bot(0,0),{vx:3,parts:[bumper]}),flex=Object.assign(bot(1.02,0,Math.PI),{parts:[bumper,intake]});
C.collide(rigid,flex);near(rigid.x,0);near(rigid.vx,3);assert.ok(flex.x>1.0299&&flex.vx>2.99,'a chassis drives the intake owner back');
const local=Object.assign(bot(0,0),{vx:3,parts:[bumper,intake]}),remote=Object.assign(bot(1.02,0),{parts:[bumper]});
C.collide(local,remote,{positionOnly:true});near(remote.x,1.02);near(local.vx,3);assert.ok(local.x<-.0099,'snapshot prediction cannot move the other robot with an intake');
const opposed=Object.assign(bot(1.25,0,Math.PI),{parts:[bumper,intake],contactReach:.72});local.x=0;local.contactReach=.72;C.collide(local,opposed);
near(opposed.x,1.25);near(opposed.vx,0);assert.ok(local.x<-.0099,'an advancing intake also yields to a stationary intake');
C.update(a,P,{deploy:1,slide:1});
assert.ok(a.parts.filter(p=>p.kind.startsWith('hopper')).every(p=>p.weak),'protruding sliding hopper panels yield with the intake');
// Seeded varied masses, rotations and contact offsets: contacts must be symmetric, remove overlap, conserve linear
// momentum, and never add kinetic energy through the friction/restitution solver.
let seed=5829;const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296,energy=p=>p.m*(p.vx*p.vx+p.vy*p.vy)/2+p.I*p.w*p.w/2;
for(let i=0;i<1000;i++){
  const A={...bot(0,0,random()*6.28),m:20+random()*60,I:3+random()*10,vx:random()*8-4,vy:random()*8-4,w:random()*5-2.5,hx:.2+random()*.4,hy:.2+random()*.4};
  const B={...bot(random()*.8-.4,random()*.8-.4,random()*6.28),m:20+random()*60,I:3+random()*10,vx:random()*8-4,vy:random()*8-4,w:random()*5-2.5,hx:.2+random()*.4,hy:.2+random()*.4};
  const pa=box(A.hx,A.hy),pb=box(B.hx,B.hy),ab=C.contact(A,pa,B,pb),ba=C.contact(B,pb,A,pa);if(!ab)continue;assert.ok(ba);near(ab.pen,ba.pen);near(ab.nx,-ba.nx);near(ab.ny,-ba.ny);near(ab.px,ba.px);near(ab.py,ba.py);
  const start=energy(A)+energy(B),mx=A.m*A.vx+B.m*B.vx,my=A.m*A.vy+B.m*B.vy;A.parts=[pa];B.parts=[pb];C.collide(A,B);const after=C.contact(A,pa,B,pb);assert.ok(!after||after.pen<.00001);near(mx,A.m*A.vx+B.m*B.vx);near(my,A.m*A.vy+B.m*B.vy);assert.ok(energy(A)+energy(B)<=start+1e-8);
}
console.log('PASS SAT robot contacts, containment, thin walls, hopper extension, momentum and kinematic prediction ERRORS []');
