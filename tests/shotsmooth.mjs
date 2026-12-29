// Shot fuel moves smoothly on screen (2026-11-28). Reported on 5829: the fuel left the shooter, slowed down, then sped up,
// as if it went through a slow-motion zone, and worse in multiplayer. Causes found and fixed:
//   - the feed to the shooter advanced in the robot loop's 20 ms steps, so the drawn fuel stood still a frame at a time;
//   - a ball whose feed ended within a step went out only at the next one: it stopped at the shooter, then jumped ahead;
//   - flying fuel moves in 2 ms steps, 8 or 9 of them a 60 Hz frame: every third frame it moved 12 % further;
//   - online (rollback rooms) the picture chased the newest simulated frame, which steps every 20 ms while the screen draws
//     every 16.7 ms, so everything on screen ran at 0.85 to 1.5 times real time, hundreds of changes a minute.
// 1. Single player, 5829 and 9995 (turret), shooting from 3 m, drawn by the page's own frame loop at 60 Hz (the fuel's
//    instance matrices): no feed frame stands still; on its way out a ball's speed may rise from the feed's to the flight's
//    (the flywheel) but never stops for a frame and never jumps ahead (it went 0 or 2.8 m/s and then 12.9 m/s, against
//    6.7 m/s in flight); in flight the speed changes by at most 6 % a frame (it slows as it climbs; it was up to 14 %).
// 2. The online picture clock (netRoomDrawClock), against the old pacing replayed here: with the simulation on schedule it
//    runs at real time (within 5 %) on every frame at 60, 120 and 144 Hz, about 22 ms behind the room's clock; after a
//    200 ms stall it eases to a stop, then catches up at most 25 % faster and is back on time within 1.5 s; a large jump
//    (a recovery) is jumped.
//                                                                              node tests/shotsmooth.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor/',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(robot){const page=await b.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errs.push(robot+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
  await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',quality:'low',arena:false}));},robot);
  await page.goto(URL0,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});return page;}
// 1. drawn shots
for(const robot of ['5829','9995']){const page=await open(robot);
  const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();window.__noDraw=1;const raf=window.requestAnimationFrame;window.requestAnimationFrame=()=>0;
    try{piecesOn=true;spawnBalls();rebuildBallMesh();const P=player,h=hubOf(ownAl());P.x=h.x-3.0;P.y=h.y+0.4;P.th=0;P.vx=P.vy=P.w=0;resetMech();preloadFuel(8);
      window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};paused=false;
      const M=new THREE.Matrix4(),V=new THREE.Vector3(),track=new Map();let t=performance.now()+20;lastT=t-1000/60;
      for(let f=0;f<60*4;f++){t+=1000/60;frame(t);
        balls.forEach((o,i)=>{const live=o.st==='feed'||o.shot&&o.st==='air';let r=track.get(o);if(!r){if(o.st!=='feed')return;r={rows:[],done:false};track.set(o,r);}if(r.done)return;
          if(!live){r.done=true;return;}ballMesh.getMatrixAt(i,M);V.setFromMatrixPosition(M);const last=r.rows.at(-1);r.rows.push({st:o.st,ready:RS.shot.ready,p:V.clone(),v:last?V.distanceTo(last.p)*60:0});if(r.rows.length>24)r.done=true;});}
      return [...track.values()].filter(r=>r.rows.length>12).map(r=>{const rows=r.rows,ia=rows.findIndex(x=>x.st==='air');
        /* its first two steps are its start from rest (45 m/s2: 0.4 m/s over the first) */const stalls=rows.slice(3,ia).filter(x=>x.ready&&x.v<0.5).length,fly=rows.slice(ia+1,ia+9).map(x=>x.v);let step=0;for(let k=1;k<fly.length;k++)step=Math.max(step,Math.abs(fly[k]-fly[k-1])/fly[k-1]);
        // around the moment it leaves: the last feed frame, the frame it leaves on, the first flight frame. The speed may rise
        // from the feed's to the flight's (the flywheel), but no frame may be much slower than both its neighbours (a stop)
        // or much faster than the flight (a jump ahead)
        const seq=[rows[ia-1].v,rows[ia].v,fly[0]],v=fly[0];let dip=false;for(let k=1;k<seq.length-1;k++)if(seq[k]<0.8*Math.min(seq[k-1],seq[k+1]))dip=true;
        return {stalls,around:seq.map(x=>+x.toFixed(2)),dip,spike:+(Math.max(seq[0],seq[1])/v).toFixed(2),flight:fly.map(x=>+x.toFixed(2)),step:+(step*100).toFixed(1)};});
    }finally{window.requestAnimationFrame=raf;}});
  console.log(robot,JSON.stringify(R));
  ok(R.length>=4,robot+': at least 4 shots followed ('+R.length+')');
  ok(R.every(r=>r.stalls===0),robot+': no feed frame stands still ('+R.map(r=>r.stalls)+')');
  ok(R.every(r=>!r.dip),robot+': no ball stops on its way out ('+R.map(r=>r.around.join('>')).join(', ')+' m/s)');
  ok(R.every(r=>r.spike<=1.25),robot+': no frame on its way out is much faster than its flight ('+R.map(r=>r.spike)+' times)');
  ok(R.every(r=>r.step<=6),robot+': in flight the speed changes by at most 6 % a frame ('+R.map(r=>r.step)+' %)');
  await page.close();}
// 2. the online picture clock
{const page=await open('5829');
  const C=await page.evaluate(()=>{const old=(at,head,target,dt)=>{if(at==null)return head-1;const gap=head-at;let step=dt*50*clamp(1+(gap-1)*.16,.85,1.5);
      if(head<target)step=Math.min(step,Math.max(0,gap-1/3)+Math.min(gap,1/3)*(1-Math.exp(-dt/.05)));return Math.min(head,at+Math.max(0,step));};
    const run=(hz,secs,stallAt,stallMs,useOld)=>{let at=null,t=0;const dt=1/hz,rates=[],delays=[];let stall=null;const out={};
      for(let i=0;i<hz*secs;i++){t+=dt;const sched=t/0.02;let head=Math.floor(sched);
        if(stallAt!=null&&t>=stallAt&&t<stallAt+stallMs/1000){stall??=Math.floor(stallAt/0.02);head=stall;}
        const prev=at;at=useOld?old(at,head,Math.floor(sched),dt):netRoomDrawClock(at,sched,dt,head,0);
        if(prev!=null&&i>hz)rates.push([t,(at-prev)*0.02/dt]);delays.push([t,(sched-at)*20]);}
      const steady=rates.filter(([,r])=>r>=.95&&r<=1.05).length/rates.length;
      return {steadyPct:+(steady*100).toFixed(1),rates,delays};};
    const res={};for(const hz of [60,120,144]){const n=run(hz,10),o=run(hz,10,null,0,true),d=n.delays.slice(hz).map(x=>x[1]).sort((a,b)=>a-b);
      res[hz]={steadyPct:n.steadyPct,oldSteadyPct:o.steadyPct,delayMs:[+d[0].toFixed(1),+d[d.length-1].toFixed(1)]};}
    // a 200 ms stall at t=3 s on a 60 Hz screen
    const s=run(60,8,3,200),during=s.rates.filter(([t])=>t>3&&t<3.2).map(x=>x[1]),after=s.rates.filter(([t])=>t>=3.2).map(x=>x[1]);
    const back=s.delays.find(([t,d])=>t>3.2&&Math.abs(d-22)<2);
    // a recovery: the room's clock jumps 30 frames
    let at=netRoomDrawClock(null,100,1/60,99,0);at=netRoomDrawClock(at,130,1/60,129,0);
    res.stall={maxRateWhileStalled:+Math.max(...during).toFixed(2),maxRateAfter:+Math.max(...after).toFixed(2),backOnTimeS:back?+(back[0]-3.2).toFixed(2):null};
    res.jump=+(130-at).toFixed(2);return res;});
  console.log('picture clock',JSON.stringify(C));
  for(const hz of [60,120,144]){ok(C[hz].steadyPct>=99,hz+' Hz: the picture runs at real time on '+C[hz].steadyPct+'% of frames (the old pacing '+C[hz].oldSteadyPct+'%)');
    ok(C[hz].delayMs[0]>=20&&C[hz].delayMs[1]<=24,hz+' Hz: about 22 ms behind the room clock ('+C[hz].delayMs+' ms)');}
  ok(C[60].oldSteadyPct<80,'the old pacing replayed here did not run steadily ('+C[60].oldSteadyPct+'%), so this check can see it');
  ok(C.stall.maxRateWhileStalled<=1.05&&C.stall.maxRateAfter<=1.25&&C.stall.backOnTimeS!=null&&C.stall.backOnTimeS<=1.5,'after a 200 ms stall: '+JSON.stringify(C.stall));
  ok(Math.abs(C.jump-1.1)<0.01,'a recovery (the clock jumping 30 frames) is jumped ('+C.jump+' frames behind)');
  await page.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS shot fuel moves smoothly: feed, launch and flight drawn between physics steps; the online picture runs at real time ERRORS []');process.exit(ck.length||errs.length?1:0);
