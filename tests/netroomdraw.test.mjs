// Rollback room presentation and clock (src/net_rollback_room.js), with the real functions and a small fake room:
// a replay that moves a robot is drawn from where it was shown and eases onto the corrected path (never touching the
// simulation), and a joiner's room clock follows the host's estimated clock at a bounded rate.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const g=vm.createContext({performance,console,ONL:{role:'client'},NETROOM:null,SPLIT:{c:[{netId:1}]},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  wrapPi:a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI;}});
for(const f of ['net_rollback.js','net_clock.js','net_rollback_room.js'])vm.runInContext(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),g);
const pose=(x,y,th)=>({x,y,th});
// Frames 8 and 9 of the corrected history; the previous picture showed robot 2 at frame 8.5 on the old (mispredicted) path.
const states=new Map([[8,{r:{'player:1':pose(0,0,0),'player:2':pose(4,2,.5)}}],[9,{r:{'player:1':pose(0,0,0),'player:2':pose(4.1,2,.6)}}]]);
const frozen=JSON.stringify([...states]);
const R={session:{stats:{rewinds:3},head:9,states},recoveries:0,draw:{at:8.5,rewinds:2,recoveries:0,ctx:new Map([[1,{player:pose(0,0,0)}],[2,{player:pose(4.25,1.9,.75)}]])}};
g.netRoomRobotRevisions(R);
const o=R.robotOffsets.get(2);
assert.ok(Math.abs(o.x-.2)<1e-9&&Math.abs(o.y+.1)<1e-9&&Math.abs(o.th-.2)<1e-9,'offset = shown pose - corrected pose at the shown moment: '+JSON.stringify(o));
assert.ok(!R.robotOffsets.has(1)||Math.hypot(R.robotOffsets.get(1).x,R.robotOffsets.get(1).y)<1e-12,'an unchanged robot gets no offset');
// The offset fades with a 0.12 s time constant for a robot far from this page's robot.
const p={x:4.3,y:2,th:.8};g.netRoomRobotOffset(R,2,p,.016);const k=Math.exp(-.016/.12);
assert.ok(Math.abs(p.x-(4.3+.2*k))<1e-9&&Math.abs(p.th-(.8+.2*k))<1e-9,'drawn = sample + faded offset');
assert.equal(JSON.stringify([...states]),frozen,'the simulation states are never changed by drawing');
// Within 0.8 m of this page's robot (contacts must look right) it fades with 30 ms.
R.robotOffsets.set(2,{x:.2,y:0,th:0});R.draw.ctx.set(1,{player:pose(4,1.5,0)});const q={x:4.3,y:2,th:0};g.netRoomRobotOffset(R,2,q,.016);
assert.ok(Math.abs(q.x-(4.3+.2*Math.exp(-.016/.03)))<1e-9,'near this page robot: 30 ms');
// No new replay: the offsets only fade, they are not measured again.
R.session.stats.rewinds=R.draw.rewinds=3;R.robotOffsets.set(2,{x:.05,y:0,th:0});g.netRoomRobotRevisions(R);assert.equal(R.robotOffsets.get(2).x,.05);
// A large heading revision (late turning controls) still eases; a jump over 1 m (a recovery after a desync) is shown as it is.
R.session.stats.rewinds=4;R.draw.ctx.set(2,{player:pose(4.05,2,2.4)});g.netRoomRobotRevisions(R);assert.ok(Math.abs(R.robotOffsets.get(2).th-(2.4-.55))<1e-9,'heading revisions over 90 degrees ease');
R.session.stats.rewinds=5;R.draw.ctx.set(2,{player:pose(5.6,2,.55)});g.netRoomRobotRevisions(R);assert.ok(!R.robotOffsets.has(2),'over 1 m: no offset');
// A missing corrected frame (outside the kept history) gives no offset instead of a wrong one.
R.session.stats.rewinds=6;R.draw.at=3.2;R.draw.ctx.set(2,{player:pose(4.1,2,.5)});g.netRoomRobotRevisions(R);assert.ok(!R.robotOffsets.has(2));
// Room clock: the host started at 1000 on its clock; the estimate puts this page 50 ms behind the host's clock.
const C=new g.NetClock.Clock();C.add(0,50+20,40);g.ONL.clock=C;
const room={hostStart:1000,startAt:900};// should be 950
g.netRoomClockFollow(room,.02);assert.ok(Math.abs(room.startAt-900.4)<1e-9,'50 ms off: 2 % of real time ('+room.startAt+')');assert.ok(Math.abs(room.clockErr-50)<1e-9);
room.startAt=700;g.netRoomClockFollow(room,.02);assert.ok(Math.abs(room.startAt-702)<1e-9,'over 50 ms off: 10 % of real time');
room.startAt=949.9;g.netRoomClockFollow(room,.02);assert.ok(Math.abs(room.startAt-950)<1e-9,'never past the estimate');
const none={hostStart:null,startAt:5};g.netRoomClockFollow(none,.02);assert.equal(none.startAt,5,'no start message yet: unchanged');
g.ONL.clock=null;const noClock={hostStart:1000,startAt:5};g.netRoomClockFollow(noClock,.02);assert.equal(noClock.startAt,5,'no stamped answer yet: unchanged');
console.log('PASS rollback room drawing offsets (shown - corrected, fade, near contacts, caps, states untouched) and room clock follow ERRORS []');
