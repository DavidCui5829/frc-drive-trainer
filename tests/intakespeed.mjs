// Roller targets follow each player's configured drivetrain maximum even while stopped or using half speed.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:600,height:400}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|blob|data):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 const results=[];
 for(const key of ['5829','9995']){
  await page.evaluate(key=>new Promise(ok=>swapRobot(key,ok)),key);
  for(const drive of [4,5.3,6.5])for(const limit of [50,100]){
   const r=await page.evaluate(({drive,limit})=>{
    closeMenu();paused=true;S.speedAt12=drive;S.speedLimit=limit;Object.assign(player,{x:8.27,y:4,th:0,vx:0,vy:0,w:0,tz:0,pitch:0,roll:0});resetMech();hopClear();balls=[];
    RS.deploy=RS.slide=RS.slapT=1;RS.hopOut=RS.rollersOn=true;RS.capTok=6;if(RP.push)RS.push=RS.pushT=RP.push.ext;updateApp();
    const T=intakeThroat(),o={x:player.x+T.ax-.003,y:player.y,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,st:'floor'};balls.push(o);const caught=intakeCapture(o,0);
    const original=RobotIntake.contact,commands=[];RobotIntake.contact=(...args)=>{commands.push(args[4]);return original(...args);};
    let steps=0,maxStep=0;try{while(o.st==='intake'&&steps++<1000){const before=[o.hx,o.hy,o.hz];stepHopper(.002);maxStep=Math.max(maxStep,Math.hypot(o.hx-before[0],o.hy-before[1],o.hz-before[2]));}}finally{RobotIntake.contact=original;}
    return {drive,limit,target:intakeSurfaceSpeed(),commands:[...new Set(commands)],caught,handed:o.st==='held'&&RS.hb[0]===o,seconds:steps*.002,maxStep};
   },{drive,limit});
   assert.equal(r.target,2*drive);assert.deepEqual(r.commands,[2*drive]);assert.ok(r.caught&&r.handed);assert.ok(r.seconds>.02&&r.seconds<.2,'fuel crosses the intake promptly with finite travel time');assert.ok(r.maxStep<=r.target*.002,'no step exceeds roller surface-speed distance');results.push({robot:key,...r});
  }
 }
 // Context switching is the path used for multiplayer/splitscreen: targets must follow the current driver's settings.
 const contexts=await page.evaluate(async()=>{S.p2={robot:'9995',alliance:'blue',station:3};await startSplit('free');SPLIT.c[0].S.speedAt12=4;SPLIT.c[1].S.speedAt12=6.5;const speeds=[];for(const c of SPLIT.c)netInCtx(c,()=>speeds.push(intakeSurfaceSpeed()));endSplit();return speeds;});
 assert.deepEqual(contexts,[8,13]);assert.deepEqual(errors,[]);console.log(JSON.stringify({results,contexts}));console.log('PASS 2x drivetrain roller speed, live setting changes, half-speed independence, continuous transfer and player contexts ERRORS []');
}finally{await browser.close();}
