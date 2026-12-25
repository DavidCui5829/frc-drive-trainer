// Fuel resting on top of a robot (on the hopper net or the frame) is carried along with it and does not spin: its drawn
// spin comes from its speed over the robot under it, not over the field (it used to spin in place at the robot's speed,
// about 15 rad/s at 1.2 m/s). A ball rolling on the carpet still spins. Turning in place, fuel on top turns with the robot
// instead of sliding off its spot. Fuel dropped onto the robot lands on the hopper net instead of falling through it
// into the hopper. Since the rolling-contact model (Nov 2026) a ball on the domed net rolls off when the robot speeds up
// or brakes hard, as a real ball does, so the carry is checked at a steady speed.
// 2026-12-24: the fuel lies on the net as it is drawn (it lay up to 31 cm over it, on the highest dome the stored fuel can push the net into), and
// fuel dropped on 5829's hood, which has no net, does not get into the hopper by rolling in under the net's edge.      node tests/riding.mjs <dist>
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
  const MID=netCover().x0/2+netCover().x1/2,netX=()=>P.x+MID*Math.cos(P.th),netY=()=>P.y+MID*Math.sin(P.th);   // the middle of the net
  const ride=mk(netX(),netY(),1.2,'air'),roll=mk(6,1.5,BALL_R,'floor');rebuildBallMesh();
  const ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w)));
  // step the game, drawing the spin every 1/60 s the way the page does (ballSpin); the old way spun by the speed over the field
  const run=(sec,inp,f)=>{window.__ap=()=>inp;let spin=0,old=0,rs=0;for(let i=0;i<4000*sec;i++){__sim.step();if(f)f();
    if(i%67===66){const a=ride.q.clone(),b=roll.q.clone();ballSpin(ride,1/60);ballSpin(roll,1/60);spin+=ang(a,ride.q);rs+=ang(b,roll.q);old+=Math.hypot(ride.vx,ride.vy)/60/BALL_R;}}
    return {spin:+(spin/sec).toFixed(2),old:+(old/sec).toFixed(2),roll:+(rs/sec).toFixed(2)};};
  const out={};run(2,{lx:0,ly:0,rx:0});
  // dropped from 1.2 m onto the standing robot: it stays on the net, above the hopper (it used to fall through the net)
  out.landed={st:ride.st,z:+ride.z.toFixed(3),off:+Math.hypot(ride.x-netX(),ride.y-netY()).toFixed(3)};
  {updateNet(playerMesh);const g=playerMesh.userData.net.geo.attributes.position,y=[];for(let i=0;i<g.count;i++)y.push(g.getY(i));out.landed.drawn=+Math.max(...y).toFixed(3);}   // the drawn net's own height
  const putOnTop=(vx,vy)=>{ride.x=netX();ride.y=netY();ride.z=out.landed.z;ride.vx=vx;ride.vy=vy;ride.vz=0;ride.st='air';ride.rvx=ride.rvy=ride.rvz=0;};
  // at a steady 30% stick the robot carries the ball: it moves with the robot, and is not drawn spinning at field speed
  ride.x=P.x+3;ride.z=BALL_R;ride.st='floor';run(1.5,{lx:0,ly:-0.3,rx:0});putOnTop(P.vx,P.vy);
  out.drive=run(2.5,{lx:0,ly:-0.3,rx:0},()=>{roll.vx=1.0;roll.vy=0;roll.rvx=1.0;roll.rvy=0;});
  out.driveState={onTop:ride.st==='air'&&ride.z>0.5&&Math.hypot(ride.x-netX(),ride.y-netY())<0.3,v:+Math.hypot(P.vx,P.vy).toFixed(2)};
  run(1.5,{lx:0,ly:0,rx:0});putOnTop(0,0);run(0.5,{lx:0,ly:0,rx:0});
  const rel=()=>{const dx=ride.x-P.x,dy=ride.y-P.y,c=Math.cos(P.th),s=Math.sin(P.th);return [dx*c+dy*s,-dx*s+dy*c,P.th];};
  const r0=rel();out.turnSpin=run(1.5,{lx:0,ly:0,rx:0.15}).spin;   /* 0.6 rad/s: the middle of the net is 17 cm off the turning centre, and at 5.7 rad/s a rolling ball leaves it, on any net */ run(1,{lx:0,ly:0,rx:0});const r1=rel();
  out.turn={turned:+Math.abs(r1[2]-r0[2]).toFixed(2),moved:+Math.hypot(r1[0]-r0[0],r1[1]-r0[1]).toFixed(3),onTop:ride.z>0.5};
  /* the hood: dropped on it at five places from its back to its front edge, and beside the net's edge, with an empty hopper: it may stay on the robot or
     roll off, but not end up in the hopper */
  ride.x=P.x+3;ride.z=BALL_R;ride.st='floor';out.hood=[];for(const dx of [-0.2,-0.12,-0.06,-0.03,0,0.02])for(const dy of [0,0.15]){hopClear();P.x=6;P.y=4;P.th=0;P.vx=P.vy=P.w=0;
    const o=mk(P.x+dx,P.y+dy,1.1,'air');let min=9;run(1.2,{lx:0,ly:0,rx:0},()=>{if(o.st==='air'&&Math.hypot(o.x-P.x,o.y-P.y)<0.3)min=Math.min(min,o.z);});out.hood.push([dx,dy,o.st,+min.toFixed(3)]);balls.splice(balls.indexOf(o),1);}
  /* a heaped hopper: fuel dropped on it lies on the fuel that lifts the net, never inside it, and is not counted in */
  hopClear();P.x=6;P.y=4;P.th=0;P.vx=P.vy=P.w=0;run(1,{lx:0,ly:0,rx:0});window.__ap=()=>{RS.want=true;return{lx:0,ly:0,rx:0};};for(let i=0;i<3000;i++)__sim.step();
  for(let k=0,t=0;k<45&&t<200;t++){const o=mk(0,0,-5,'held');if(hopAdd(o,((t*7)%9-4)*0.05))k++;else balls.splice(balls.indexOf(o),1);for(let i=0;i<100;i++)__sim.step();}
  {const held=RS.held,L=[];for(const [dx,dy] of [[0,0],[0.1,0.1],[-0.1,-0.12]])L.push(mk(netX()+dx,netY()+dy,1.4,'air'));let gap=9,low=9;
    for(let i=0;i<6000;i++){__sim.step();if(i%20)continue;for(const o of L){if(o.st!=='air'||Math.hypot(o.x-netX(),o.y-netY())>0.25)continue;low=Math.min(low,o.z);const c=Math.cos(P.th),s=Math.sin(P.th),X=o.x-P.x,Y=o.y-P.y,x=X*c+Y*s,y=-X*s+Y*c;
      for(const q of RS.hb)gap=Math.min(gap,Math.hypot(x-q.hx,y-q.hy,o.z-(P.tz||0)-q.hz));}}
    out.heap={held,after:RS.held,states:L.map(o=>o.st),gap:+gap.toFixed(3),low:+low.toFixed(3)};}
  window.__ap=null;return out;});
console.log(JSON.stringify(R));
const ok=R.landed.st==='air'&&Math.abs(R.landed.z-0.075-R.landed.drawn)<0.01&&R.landed.off<0.05&&R.hood.every(h=>h[2]!=='held'&&h[3]>0.5)&&R.heap.held>=20&&R.heap.after===R.heap.held&&!R.heap.states.includes('held')&&R.heap.gap>0.135&&R.driveState.onTop&&R.driveState.v>0.8&&R.drive.spin<1.5&&R.drive.old>10&&R.drive.roll>10&&R.turn.turned>0.5&&R.turn.moved<0.1&&R.turn.onTop&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
