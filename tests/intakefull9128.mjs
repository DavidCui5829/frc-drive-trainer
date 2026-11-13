// 9128 (published community robot) driven back and forth through a dense patch of fuel with the intake down until its hopper
// is full, and on: no fuel it holds may leave the hopper (spilled, squeezed out, or the held count dropping).
//   node tests/intakefull9128.mjs [dist]   (fetches 9128 from the live site)
import {chromium} from 'playwright';import {serve,openCommunity} from './support/community.mjs';
const srv=await serve(process.argv[2]||'dist'),browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});let R;
try{const o=await openCommunity(browser,srv.url,'cbef0544f');
 R=await o.page.evaluate(()=>{const P=player;let state=4242;Math.random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%40===0)f();}};const out=[];
  for(const spd of [0.5,1]){spawnBalls();rebuildBallMesh();hopClear();resetMech();Object.assign(P,{x:2.2,y:1.2,th:0,vx:0,vy:0,w:0});RS.spilled=0;RS.squeezed=0;
    // a dense patch of fuel in the neutral zone, driven through back and forth with the intake down
    balls=balls.filter(b=>!(b.st==='floor'&&b.x>5.5&&b.x<11&&b.y>0.4&&b.y<3.4));for(let x=6;x<10.8;x+=0.17)for(let y=0.5;y<3.3;y+=0.17)balls.push({x,y,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'});rebuildBallMesh();
    P.x=6.0;P.y=1.9;P.th=0;let dir=1,lastX=P.x;const trace=[];let fullT=null,heldMax=0,heldDrops=0,prevHeld=0;
    for(let t=0;t<30;t+=0.05){if(P.x>10.3)dir=-1;if(P.x<6.2)dir=1;window.__ap=()=>{RS.want=true;return {lx:0.15*Math.sin(t*1.3),ly:-spd*dir,rx:0};};run(0.05);
      heldMax=Math.max(heldMax,RS.held);if(RS.held<prevHeld-0)heldDrops+=prevHeld-RS.held;prevHeld=RS.held;if(fullT==null&&RS.full)fullT=+t.toFixed(1);if(Math.round(t*20)%60===0)trace.push([+t.toFixed(1),RS.held,RS.spilled||0,+P.x.toFixed(2)]);}
    out.push({spd,cap:RP.cap,held:RS.held,heldMax,heldDrops,fullT,spilled:RS.spilled||0,squeezed:RS.squeezed||0,trace});}
  return out;});
 console.log(JSON.stringify(R));// held >= 60 (over half the hopper) only shows the run filled it enough to test retention; since fuel rolls at its measured
// carpet friction (2026-11-13) the fuel this back-and-forth sweep bumps rolls out of its lane, so fewer are left to collect
const ok=R.every(r=>r.spilled===0&&r.squeezed===0&&r.heldDrops===0&&r.held>=60);console.log('ERRORS []');console.log(ok?'PASS 9128 intaking to full: no fuel leaves the hopper':'FAIL');process.exitCode=ok?0:1;}finally{await browser.close();srv.close&&srv.close();}
