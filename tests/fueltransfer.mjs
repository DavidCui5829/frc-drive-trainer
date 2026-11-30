// The same fuel travels continuously over the intake, respects packed entrances/capacity and releases safely.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:480,height:300}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',autoMode:'off'}));});
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const results={};
  for(const key of ['5829','9995']){
    await page.evaluate(key=>swapRobot(key),key);await page.waitForFunction(key=>RP.key===key,key);
    results[key]=await page.evaluate(()=>{
      closeMenu();paused=true;const P=player;P.x=8.27;P.y=4;P.th=.7;P.vx=P.vy=P.w=0;resetMech();hopClear();balls=[];
      RS.deploy=RS.slide=1;RS.hopOut=true;RS.slapT=1;if(RP.push)RS.push=RS.pushT=RP.push.ext;RS.rollersOn=true;RS.capTok=6;updateApp();
      const c=Math.cos(P.th),s=Math.sin(P.th),make=()=>{const x=intakeThroat().ax-.003;const o={x:P.x+x*c,y:P.y+x*s,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};balls.push(o);return o;};
      const o=make(),x0=o.x,y0=o.y,z0=o.z,caught=intakeCapture(o,0);
      const captureJump=Math.hypot(P.x+o.hx*c-o.hy*s-x0,P.y+o.hx*s+o.hy*c-y0,o.hz-z0);
      rebuildBallMesh();const snap=snapBuild(),owner=snap.H[0];let maxStep=0,n=0;
      while(o.st==='intake'&&n++<1000){const x=o.hx,y=o.hy,z=o.hz;stepHopper(.002);maxStep=Math.max(maxStep,Math.hypot(o.hx-x,o.hy-y,o.hz-z));}
      const handed=o.st==='held'&&RS.hb[0]===o&&RS.held===1&&RS.intakeQ.length===0;
      hopClear();balls=[];const q=make();intakeCapture(q,0);stepIntake(.02);
      const before=[P.x+q.hx*c-q.hy*s,P.y+q.hx*s+q.hy*c,q.hz];RS.rollersOn=false;let feedStep=0,feedN=0;while(q.st==='intake'&&feedN++<250){const x=q.hx,y=q.hy,z=q.hz;stepIntake(.002);feedStep=Math.max(feedStep,Math.hypot(q.hx-x,q.hy-y,q.hz-z));}
      const releaseJump=feedStep,feedSeconds=feedN*.002,released=q.st==='held'&&RS.hb.includes(q)&&RS.held===1&&RS.intakeQ.length===0;   // rollers stopped: fuel does not roll out of the intake; with room in the hopper it rides the channel in (largest 2 ms step: releaseJump; it was put there in one 37 cm step)
      hopClear();balls=[];
      RS.rollersOn=true;RP.cap=1;const a=make(),accepted=intakeCapture(a,0),blocked=!intakeCapture(make(),.2);
      // A packed entrance exchanges force with the waiting fuel; it cannot ignore or teleport through it.
      const blocker={hx:a.hx-.14,hy:a.hy,hz:a.hz+.02,hvx:0,hvy:0,hvz:0};RS.hb.push(blocker);const prior=[a.hx,a.hy,a.hz];stepIntake(.002);
      const stalled=Math.hypot(a.hx-prior[0],a.hy-prior[1],a.hz-prior[2])<.015&&blocker.hvx<0&&balls.includes(a)&&RS.intakeQ.includes(a);
      RS.hb.length=0;hopClear();
      return {surfaceSpeed:intakeSurfaceSpeed(),caught,captureJump,maxStep,seconds:n*.002,handed,owner,released,releaseJump,feedSeconds,accepted,blocked,stalled};
    });
    const r=results[key];assert.ok(r.caught&&r.handed&&r.owner===1&&r.released&&r.accepted&&r.blocked&&r.stalled,JSON.stringify(r));
    assert.ok(r.captureJump<1e-8&&r.releaseJump<.002*r.surfaceSpeed&&r.feedSeconds<.5&&r.maxStep<.002*r.surfaceSpeed&&r.seconds>.05&&r.seconds<1.5,JSON.stringify(r));
  }
  await page.evaluate(()=>swapRobot('5829'));await page.waitForFunction(()=>RP.key==='5829');
  const settings=await page.evaluate(()=>{
    // in open field: swapRobot puts the robot back at its start line, where the lowered slapdown is against the hub
    player.x=8.27;player.y=4;player.th=.7;player.vx=player.vy=player.w=0;hopClear();RS.deploy=1;RS.slapT=1;RS.shootT=0;RS.shoot=true;RS.want=false;RS.retract=false;RS.armJam=0;
    RP.agitation={enabled:true,delay:.4,speed:2,stroke:.4,pause:.1,repeat:false};
    for(let i=0;i<19;i++)stepMech(.02);const before=RS.deploy;for(let i=0;i<60;i++)stepMech(.02);const after=RS.deploy;
    RS.deploy=1;RS.slapT=1;RP.agitation.enabled=false;for(let i=0;i<100;i++)stepMech(.02);return {before,after,off:RS.deploy};
  });assert.equal(settings.before,1);assert.ok(Math.abs(settings.after-.6)<.005);assert.equal(settings.off,1);
  const closed=await page.evaluate(()=>{
    hopClear();balls=[];RS.deploy=1;RS.slide=0;RS.rollersOn=false;RS.feeding=false;RS.nearBar=false;RP.noNet=true;RP.cap=55;RP._slapF=null;RP._partF=null;   // a plain box: neither 5829's slapdown nor its parts (they stand inside this larger box)
    RP.hop={x0:-.37,x1:.37,y0:-.37,y1:.37,floor:.145,top:.59,entry:{dx:-.09,z:.305,vx:-2.5,vz:.4},feed:{x:-.3,y:0,r:.1}};
    for(let i=0;i<800&&RS.held<55;i++){const o={st:'floor',q:new THREE.Quaternion()};if(hopAdd(o,(i%7-3)*.08))balls.push(o);for(let k=0;k<25;k++)stepHopper(.002);}
    return {held:RS.held,inside:RS.hb.every(o=>o.hz<=RP.hop.top-BALL_R+.005&&o.hz>=RP.hop.floor+BALL_R-.005)};
  });assert.equal(closed.held,55);assert.ok(closed.inside);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({transfer:results,settings,closed}));console.log('PASS continuous intake, conservation, capacity, release, agitation and closed hopper ERRORS []');
}finally{await browser.close();}
