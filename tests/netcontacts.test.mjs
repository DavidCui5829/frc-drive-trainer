import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import '../src/robot_contacts.js';
const C=RobotContacts,bot=(x,vx=0)=>({x,y:0,th:0,vx,vy:0,w:0,hx:.4,hy:.4,m:50,I:5,parts:[C.rect('bumper',-.4,.4,-.4,.4,.03,.16)]});
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,`${x} != ${y}`);
const a=bot(0,4),b=bot(.79999,1),original={...b};C.collide(a,b,{kinematicB:true,positionOnly:true});near(a.vx,4);near(a.w,0);near(b.x,original.x);near(b.vx,original.vx);assert.ok(!C.contact(a,a.parts[0],b,b.parts[0])||C.contact(a,a.parts[0],b,b.parts[0]).pen<.00001);
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),start=src.indexOf('const NET_CONTACT_OPTIONS='),end=src.indexOf('/* ---------------- game pieces',start);
const local=bot(0,2),remote=bot(.2,0);const c={player:remote},SPLIT={client:true,c:[{player:local},c]},ctx=vm.createContext({SPLIT,S:{},RobotContacts:C,wrapPi:x=>Math.atan2(Math.sin(x),Math.cos(x)),clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});vm.runInContext(src.slice(start,end),ctx);
const row=new Array(27).fill(0);row[4]=2;row[5]=1;row[6]=.2;row[24]=2;row[25]=1;row[26]=.4;
const proxy=ctx.netContactPose(c,row,.1);near(proxy.x,2.2);near(proxy.y,1.1);near(proxy.th,.24);assert.notEqual(Object.getPrototypeOf(proxy),remote);assert.equal(proxy.parts,remote.parts);near(proxy.m,remote.m);assert.notEqual(proxy,remote);near(remote.x,.2);
ctx.netPredictContacts(.001);near(local.vx,2);near(local.w,0);near(local.x,0);near(remote.x,.2,'a delayed rendered overlap cannot kick local physics');
const cached=ctx.netContactPose(c,row,.2);assert.equal(cached,proxy,'contact proxy is reused every frame');near(cached.x,2.4);ctx.netContactPose(c,row,.8);near(proxy.x,2.5);near(proxy.vx,0);near(proxy.w,0,'stalled packets cannot extrapolate/spin indefinitely');
// Cache storage must belong to the proxy, never to the displayed remote's prepared world shapes.
const other=bot(.7);C.collide(remote,other);const world=remote._contactWorld;local.x=proxy.x-.79;local.y=proxy.y;C.collide(local,proxy,{kinematicB:true,positionOnly:true});assert.notEqual(proxy._contactWorld,world);assert.equal(remote._contactWorld,world);
// A stop reverses a little extrapolation; it must not jump a contact surface at the next packet.
ctx.netContactPose(c,row,0);const x0=proxy.x;row[4]-=.12;ctx.netContactPose(c,row,0,1/60);assert.ok(proxy.x<x0&&proxy.x>x0-.06,'impact extrapolation corrections are continuous');
remote.m=80;remote.parts=[C.rect('hopperFront',.4,.7,-.3,.3,.2,.5)];row[4]=20;ctx.netContactPose(c,row,0,1/60);near(proxy.m,80);assert.equal(proxy.parts,remote.parts);near(proxy.x,20,'respawns are discontinuities, not moving walls');
console.log('PASS host-only collision momentum, fresh contact timeline, bounded extrapolation and allocation/cache isolation ERRORS []');
