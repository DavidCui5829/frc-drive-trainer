// Fuel resting on top of a robot (on the hopper net or the frame) is carried along with it and does not spin: its drawn
// spin comes from its speed over the robot under it, not over the field (it used to spin in place at the robot's speed,
// about 15 rad/s at 1.2 m/s). A ball rolling on the carpet still spins. Turning in place, fuel on top turns with the robot
// instead of sliding off its spot. Fuel dropped onto the robot lands on the hopper net instead of falling through it
// into the hopper. Since the rolling-contact model (Nov 2026) a ball on the domed net rolls off when the robot speeds up
// or brakes hard, as a real ball does, so the carry is checked at a steady speed.      node tests/riding.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
// this test is about fuel on the robot, so it keeps the linear stick response (30% stick = about 1.2 m/s); the default
// squared response would drive it at a quarter of that
const R=await page.evaluate(()=>{const P=player;window.__noDraw=1;piecesOn=false;S.stickCurve='linear';spawnBalls();rebuildBallMesh();S.hpThrow=false;P.x=6;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();
  const mk=(x,y,z,st)=>{const o={x,y,z,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st,sl:0};balls.push(o);return o;};
  const ride=mk(P.x,P.y,1.2,'air'),roll=mk(6,1.5,BALL_R,'floor');rebuildBallMesh();
  const ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w)));
  // step the game, drawing the spin every 1/60 s the way the page does (ballSpin); the old way spun by the speed over the field
  const run=(sec,inp,f)=>{window.__ap=()=>inp;let spin=0,old=0,rs=0;for(let i=0;i<4000*sec;i++){__sim.step();if(f)f();
    if(i%67===66){const a=ride.q.clone(),b=roll.q.clone();ballSpin(ride,1/60);ballSpin(roll,1/60);spin+=ang(a,ride.q);rs+=ang(b,roll.q);old+=Math.hypot(ride.vx,ride.vy)/60/BALL_R;}}
    return {spin:+(spin/sec).toFixed(2),old:+(old/sec).toFixed(2),roll:+(rs/sec).toFixed(2)};};
  const out={};run(2,{lx:0,ly:0,rx:0});
  // dropped from 1.2 m onto the standing robot: it stays on the net, above the hopper (it used to fall through the net)
  out.landed={st:ride.st,z:+ride.z.toFixed(3),off:+Math.hypot(ride.x-P.x,ride.y-P.y).toFixed(3)};
  const putOnTop=(vx,vy)=>{ride.x=P.x;ride.y=P.y;ride.z=out.landed.z;ride.vx=vx;ride.vy=vy;ride.vz=0;ride.st='air';ride.rvx=ride.rvy=ride.rvz=0;};
  // at a steady 30% stick the robot carries the ball: it moves with the robot, and is not drawn spinning at field speed
  ride.x=P.x+3;ride.z=BALL_R;ride.st='floor';run(1.5,{lx:0,ly:-0.3,rx:0});putOnTop(P.vx,P.vy);
  out.drive=run(2.5,{lx:0,ly:-0.3,rx:0},()=>{roll.vx=1.0;roll.vy=0;roll.rvx=1.0;roll.rvy=0;});
  out.driveState={onTop:ride.st==='air'&&ride.z>0.5&&Math.hypot(ride.x-P.x,ride.y-P.y)<0.45,v:+Math.hypot(P.vx,P.vy).toFixed(2)};
  run(1.5,{lx:0,ly:0,rx:0});putOnTop(0,0);run(0.5,{lx:0,ly:0,rx:0});
  const rel=()=>{const dx=ride.x-P.x,dy=ride.y-P.y,c=Math.cos(P.th),s=Math.sin(P.th);return [dx*c+dy*s,-dx*s+dy*c,P.th];};
  const r0=rel();out.turnSpin=run(1.5,{lx:0,ly:0,rx:0.5}).spin;run(1,{lx:0,ly:0,rx:0});const r1=rel();
  out.turn={turned:+Math.abs(r1[2]-r0[2]).toFixed(2),moved:+Math.hypot(r1[0]-r0[0],r1[1]-r0[1]).toFixed(3),onTop:ride.z>0.5};
  window.__ap=null;return out;});
console.log(JSON.stringify(R));
const ok=R.landed.st==='air'&&R.landed.z>0.8&&R.landed.off<0.05&&R.driveState.onTop&&R.driveState.v>0.8&&R.drive.spin<1.5&&R.drive.old>10&&R.drive.roll>10&&R.turn.turned>0.5&&R.turn.moved<0.1&&R.turn.onTop&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
