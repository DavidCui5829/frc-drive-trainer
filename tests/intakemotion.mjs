// A captured ball crosses the real intake/hopper during strafe and yaw acceleration, at multiple robot headings.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:640,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low'}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 for(const key of ['5829','9995']){
  await page.evaluate(k=>new Promise(ok=>swapRobot(k,ok)),key);
  const rows=await page.evaluate(()=>{
   closeMenu();paused=true;const rows=[],b=player,dt=.004;
   for(const heading of [0,Math.PI/2])for(const scenario of ['strafe','turn-left','turn-right']){
    resetMech();hopClear();balls=[];
    Object.assign(b,{x:8.27,y:4,th:heading,vx:.4,vy:-.3,w:scenario==='strafe'?0:scenario==='turn-left'?.8:-.8,tz:0,pitch:0,roll:0});
    Object.assign(RS,{pvx:b.vx,pvy:b.vy,pw:b.w,ax:0,ay:0,deploy:1,slide:1,slapT:1,hopOut:true,rollersOn:true,want:true,capTok:6});
    if(RP.push)RS.push=RS.pushT=RP.push.ext;updateApp();
    const T=intakeThroat(),c=Math.cos(b.th),s=Math.sin(b.th),x=T.ax-.003,y=.04;
    const o={x:b.x+x*c-y*s,y:b.y+x*s+y*c,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor',stuckT:2,prBest:1,room:[-.4,0,.3],roomAt:simTime,noRoom:true,reject:true};
    balls.push(o);const caught=intakeCapture(o,y),owner=RS,resetRecovery=o.stuckT===0&&o.prBest===null&&o.room===null&&o.roomAt===null&&!o.noRoom&&!o.reject;let seconds=null,maxStep=0,finite=true;
    for(let i=0;i<500;i++){
     const prior=[o.hx,o.hy,o.hz];
     // Prescribed continuous body motion isolates the fuel physics from the driver's steering controller.
     const ax=scenario==='strafe'?1.5:0,ay=scenario==='strafe'?-1:0,alpha=scenario==='turn-left'?1:scenario==='turn-right'?-1:0;
     b.vx+=ax*dt;b.vy+=ay*dt;b.w+=alpha*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.th+=b.w*dt;simTime+=dt;
     if(i%5===0)stepMech(.02);stepHopper(dt);
     finite&&=[o.hx,o.hy,o.hz,o.hvx,o.hvy,o.hvz].every(Number.isFinite);
     if(seconds===null){maxStep=Math.max(maxStep,Math.hypot(o.hx-prior[0],o.hy-prior[1],o.hz-prior[2]));if(o.st==='held')seconds=(i+1)*dt;}
    }
    rows.push({scenario,heading,caught,resetRecovery,seconds,maxStep,finite,held:RS.held,state:o.st,owned:o.own===owner,conserved:balls.length===1&&balls[0]===o&&RS.intakeQ.length===0});
   }
   return rows;
  });
  for(const r of rows){assert.ok(r.caught&&r.resetRecovery&&r.seconds>0&&r.seconds<.5,JSON.stringify({key,...r}));assert.ok(r.maxStep<.004*10.6,'continuous travel through the moving intake');assert.ok(r.finite&&r.held===1&&r.state==='held'&&r.owned&&r.conserved,JSON.stringify({key,...r}));}
  console.log(JSON.stringify({key,rows}));
 }
 assert.deepEqual(errors,[]);console.log('PASS moving/turning intake handoff, hopper retention, finite states and fuel conservation ERRORS []');
}finally{await browser.close();}
