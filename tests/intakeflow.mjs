// Sustained intake through the shared capture/handoff path, without using hopAdd's preload placement shortcut.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:600,height:400}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const results={};
  for(const key of (process.argv[3]?process.argv[3].split(','):['5829','9995'])){
    await page.evaluate(key=>swapRobot(key),key);await page.waitForFunction(key=>RP.key===key,key);
    results[key]=await page.evaluate(()=>{
      closeMenu();paused=true;const P=player;P.x=8.27;P.y=4;P.th=P.vx=P.vy=P.w=P.tz=P.pitch=P.roll=0;resetMech();hopClear();balls=[];
      RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;if(RP.push)RS.push=RS.pushT=RP.push.ext;RS.rollersOn=true;updateApp();
      let captured=0,maxStep=0;const samples=[];
      for(let i=0;i<6000;i++){
        simTime+=.004;
        if(i%5===0){RS.want=true;stepMech(.02);}
        if(i%55===0&&RS.held+RS.intakeQ.length<RP.cap){const ly=[0,.18,-.18,.08,-.08][captured%5],x=Math.max(P.hx+.1,P.app?.x1||0),o={x:P.x+x,y:P.y+ly,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};if(intakeCapture(o,ly)){balls.push(o);captured++;}}
        const before=new Map(RS.intakeQ.map(o=>[o,[o.hx,o.hy,o.hz]]));stepHopper(.004);
        for(const [o,p] of before)maxStep=Math.max(maxStep,Math.hypot(o.hx-p[0],o.hy-p[1],o.hz-p[2]));
        if(i%500===499)samples.push([+(i*.004).toFixed(1),RS.held,RS.intakeQ.length]);
      }
      const unique=new Set(balls);
      const result={surfaceSpeed:intakeSurfaceSpeed(),held:RS.held,pending:RS.intakeQ.length,capacity:RP.cap,captured,maxStep,samples,conserved:unique.size===captured&&balls.length===captured&&RS.held+RS.intakeQ.length<=RP.cap,finite:[...unique].every(o=>(o.st==='held'||o.st==='intake'?[o.hx,o.hy,o.hz]:[o.x,o.y,o.z]).every(Number.isFinite))};
      // Shooting must also drain fuel collected through the actual intake, not just a synthetic preload.
      P.x=2.5;P.y=4;P.th=RP.kind==='dumper'?Math.PI:0;P.vx=P.vy=P.w=0;const fired=GAME.shotsFired;
      window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
      for(let i=0;i<4000*12;i++)__sim.step();window.__ap=null;
      result.shot=GAME.shotsFired-fired;result.left=RS.held;result.feeding=RS.feedQ.length;
      // Fill again after the natural shooting cycle: old backpressure/recovery flags must not leave the inlet jammed.
      RS.want=true;RS.shoot=false;RS.retract=false;
      for(let i=0;i<500;i++){simTime+=.004;if(i%5===0)stepMech(.02);stepHopper(.004);}
      const count0=balls.length;let refillCaptured=0;
      for(let i=0;i<6000;i++){
        simTime+=.004;if(i%5===0)stepMech(.02);
        if(i%12===0&&RS.held+RS.intakeQ.length<RP.cap){const T=intakeThroat(),c=Math.cos(P.th),s=Math.sin(P.th),x=T.ax-.003,y=[0,.18,-.18,.08,-.08][refillCaptured%5];
          const o={x:P.x+x*c-y*s,y:P.y+x*s+y*c,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};
          if(intakeCapture(o,y)){balls.push(o);refillCaptured++;}}
        stepHopper(.004);
      }
      result.refill={held:RS.held,pending:RS.intakeQ.length,captured:refillCaptured,conserved:balls.length===count0+refillCaptured&&new Set(balls).size===balls.length&&RS.held+RS.intakeQ.length<=RP.cap};
      fullReset();
      RS.want=true;RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;if(RP.push)RS.push=RS.pushT=RP.push.ext;RS.rollersOn=true;updateApp();
      const T=intakeThroat(),p=player,o=balls.find(o=>o.st==='floor');
      o.x=p.x+(T.ax-.003)*Math.cos(p.th);o.y=p.y+(T.ax-.003)*Math.sin(p.th);o.z=BALL_R+(p.tz||0);
      const queued=intakeCapture(o,0);
      fullReset();
      result.reset={queued,pending:RS.intakeQ.length,held:RS.held,oldFuelInField:balls.includes(o)};
      return result;
    });
  }
  console.log(JSON.stringify(results));assert.deepEqual(errors,[]);
  for(const [key,r] of Object.entries(results)){assert.ok(r.held>=r.capacity*.75,key+' intake stops with usable space: '+JSON.stringify(r));assert.ok(r.conserved&&r.finite);assert.ok(r.maxStep<.004*r.surfaceSpeed*1.05+.01,'intake displacement stays below the surface-speed distance per step: '+key+' '+r.maxStep);/* 5%: the rollers drive the speed along the surface; contact adds a little across it (the tall dumper's near-vertical channel: 10.7 m/s on 10.6). +1 cm: a fuel handed into the pile while overlapping a stored one is separated by the hopper's contact solver in that step (the generic blocker: 3.8 cm overlap, 4.9 cm step). A teleport (the old 37 cm jump) is far over */assert.ok(r.shot>=r.held&&r.left===0&&r.feeding===0,key+' must fire its naturally collected fuel: '+JSON.stringify(r));assert.ok(r.refill.held>=r.capacity*.75&&r.refill.conserved,key+' must refill after shooting without a stale jam: '+JSON.stringify(r.refill));}
  for(const [key,r] of Object.entries(results))assert.deepEqual(r.reset,{queued:true,pending:0,held:0,oldFuelInField:false},key+' reset must discard fuel still in the intake');
  console.log('PASS sustained intake, usable capacity, conservation, complete shooting cycle and mid-intake reset ERRORS []');
}finally{await browser.close();}
