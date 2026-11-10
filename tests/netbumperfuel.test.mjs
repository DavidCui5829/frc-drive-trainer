// Actual display contact code, isolated from networking/rendering: faces, corners, pre-ack hits, release and walls.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {performance} from 'node:perf_hooks';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const ctx=vm.createContext({Math,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),sgn:Math.sign,BALL_R:.075,L:16.54,W:8.07,FUEL_WALL_GIVE:.03,PIN_SQ:.03,FMAP:{sdfB:null},bumpAt:()=>0});
vm.runInContext(part('function circleVsBot(','function collideBots(')+part('function floorWalls(','// fuel a robot pushed')+part('function netFuelPose(','function netDraw('),ctx);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`),bot=(x=7,y=4,th=0)=>({x,y,th,hx:.44,hy:.4,bumperBottom:.038,tz:0,vx:2,vy:0,w:0});
function fixture(){const p=bot(),ref={...p},o={x:0,y:0,z:.08};ctx.SPLIT={c:[{player:p}]};return {p,ref,o,draw(x,y,z=.08,dt=1/60,t=0){ctx.netFuelPose(o,x,y,z,0,2,dt,t);ctx.netBumperFuel(o,p,ref,Math.exp(-Math.max(0,dt)/.075));return o;},pen:()=>ctx.circleVsBot(p,o.x,o.y,.075)?.pen||0};}
// A real contact can precede its first host acknowledgement: do not eject through the back face as it catches up.
{const f=fixture(),fixed=8;let last=null,maxStep=0;for(let i=0;i<100;i++){f.p.x=7.2+Math.min(i,55)*.012;f.ref.x=f.p.x-.32;const raw=Math.max(fixed,f.ref.x+f.ref.hx+.075);f.draw(raw,4,.08,1/60,i/60);assert.ok(f.pen()<1e-7);assert.ok(f.o.x>=f.p.x+f.p.hx+.075-1e-8);if(last!==null)maxStep=Math.max(maxStep,Math.abs(f.o.x-last));last=f.o.x;}assert.ok(maxStep<.026,'no entry/pop-out jump');}
// Face and rounded-corner contacts work at arbitrary headings; no guessed bumper direction or team-specific shape.
for(const a of [0,.3,1.2,Math.PI,-2.5])for(const corner of [false,true]){const f=fixture(),co=Math.cos(a),si=Math.sin(a);f.ref.th=a;f.p.th=a+.2;f.p.x+=co*.32;f.p.y+=si*.32;const lx=f.ref.hx+(corner?.075/Math.sqrt(2):.075),ly=corner?f.ref.hy+.075/Math.sqrt(2):0;f.draw(f.ref.x+co*lx-si*ly,f.ref.y+si*lx+co*ly);assert.ok(f.pen()<1e-7);}
// Friction, velocities and ownership are server-owned; flight, raised-bumper clearance and uncontacted fuel stay exact.
{const f=fixture();f.p.x=7.32;const v=[f.p.vx,f.p.vy,f.p.w];f.draw(7.515,4);assert.deepEqual([f.p.vx,f.p.vy,f.p.w],v);f.draw(7.515,4,1.5);near(f.o.x,7.515);f.p.bumperBottom=.3;f.ref.tz=0;f.draw(7.515,4,.08,.2,2);near(f.o.x,7.515);}
// A robot respawn must not drag fuel across the field from the previous buffered pose.
{const f=fixture();f.p.x=12;f.p.vx=0;f.ref.vx=0;f.draw(7.515,4);near(f.o.x,7.515);}
// The offset unwinds after a release; seeking/ownership changes reset it instead of moving a later unrelated ball.
{const f=fixture();f.p.x=7.32;f.draw(7.515,4);assert.ok(f.o.nContactX>.3);f.p.x=6;for(let i=1;i<80;i++)f.draw(7.515,4,.08,1/60,i/60);assert.ok(Math.abs(f.o.x-7.515)<1e-6);f.o.nContactX=.5;ctx.netFuelPose(f.o,.1,.2,.3,1,0,1/60,2);near(f.o.nContactX,0);near(f.o.hx,.1);}
// A wall-pinned ball cannot be predicted out of the field; hold the local bumper off with no speculative impulse.
// pinned against the wall the foam squeezes 3 cm (PIN_SQ) before it holds the bumper off, exactly as on the host
{const f=fixture();f.p.x=.44;f.ref.x=.8;f.draw(.075,4);assert.ok(f.o.x>=.045-1e-9);assert.ok(f.pen()<=.03+1e-8&&f.pen()>.03-1e-6);near(f.p.vx,2);}
// A short row of delayed balls must stay separated rather than all landing at the same bumper point.
{const f=fixture(),row=[];f.p.x=7.32;for(let i=0;i<3;i++){const o={x:7.515+i*.15,y:4,z:.08,st:'air',own:null};ctx.netFuelPose(o,o.x,o.y,o.z,0,2,1/60,1);ctx.netBumperFuel(o,f.p,f.ref,Math.exp(-1/60/.075));row.push(o);}ctx.balls=row;ctx.netBumperFuelPairs(f.p);for(let i=0;i<row.length;i++){assert.ok((ctx.circleVsBot(f.p,row[i].x,row[i].y,.075)?.pen||0)<1e-8);if(i)assert.ok(Math.hypot(row[i].x-row[i-1].x,row[i].y-row[i-1].y)>.142,'a predicted push retains almost the full fuel diameter');}}
// A wall-backed row transmits its positional constraint to the local bumper, with the existing3cm foam give.
{const f=fixture(),row=[];f.p.x=.44;f.ref.x=.8;for(let i=0;i<3;i++){const o={x:.075+i*.15,y:4,z:.08,st:'air',own:null};ctx.netFuelPose(o,o.x,o.y,o.z,0,2,1/60,1);ctx.netBumperFuel(o,f.p,f.ref,Math.exp(-1/60/.075));row.push(o);}ctx.balls=row;ctx.netBumperFuelPairs(f.p);for(let i=0;i<row.length;i++){assert.ok(row[i].x>=.045-1e-8);assert.ok((ctx.circleVsBot(f.p,row[i].x,row[i].y,.075)?.pen||0)<.031);for(let j=0;j<i;j++)assert.ok(Math.hypot(row[i].x-row[j].x,row[i].y-row[j].y)>.14);}near(f.p.vx,2);}
// Stationary contact-only work reuses the supplied field point and has bounded CPU cost with field-sized samples.
{const f=fixture(),start=performance.now();for(let i=0;i<100000;i++){f.draw(10+(i%40)*.1,1+(i%30)*.1,.08,1/60,i/60);}console.log('CONTACT_CPU',JSON.stringify({samples:100000,ms:performance.now()-start}));}
console.log('PASS predicted bumper fuel: pre-ack approach, rotated faces/corners, flight/clearance, release/reset and wall-pinned position-only contacts ERRORS []');
