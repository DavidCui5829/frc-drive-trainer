// Full application controls -> module physics: direction change, reverse, turn and release on every stock base.
import assert from 'node:assert/strict';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:800,height:500}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'drive'}));});
 await page.goto('file://'+dir+'/index.html');
 await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 for(const key of ['5829','9995','mk5n']){
  await page.evaluate(k=>new Promise(ok=>swapRobot(k,ok)),key);
  const rows=await page.evaluate(()=>{closeMenu();paused=true;const rows=[];
   for(const scenario of ['direction','reverse','turn','arc']){
    hopClear();balls=[];spawnPlayer();resetMech();freshBatteries();const b=player;
    Object.assign(b,{x:7.5,y:4,th:0,offset:0,vx:0,vy:0,w:0});
    let input={lx:0,ly:0,rx:0},peakCurrent=0,peakSpeed=0,peakYawRate=0;
    window.__ap=()=>{RS.want=RS.shoot=false;return input;};
    const run=t=>{for(let i=0;i<4000*t;i++){__sim.step();peakSpeed=Math.max(peakSpeed,Math.hypot(b.vx,b.vy));peakYawRate=Math.max(peakYawRate,Math.abs(b.w));for(const m of b.mods)peakCurrent=Math.max(peakCurrent,Math.abs(m.sI));}};
    run(.2);input={lx:0,ly:-.6,rx:scenario==='arc'?.25:0};
    if(scenario==='turn')input={lx:0,ly:0,rx:.3};run(.4);
    if(scenario==='direction')input={lx:-.6,ly:0,rx:0};
    if(scenario==='reverse')input={lx:0,ly:.6,rx:0};run(.65);
    const moving={vx:b.vx,vy:b.vy,w:b.w};input={lx:0,ly:0,rx:0};run(1.5);
    rows.push({scenario,moving,peakCurrent,peakSpeed,peakYawRate,endSpeed:Math.hypot(b.vx,b.vy),endYawRate:Math.abs(b.w),pose:[b.x,b.y,b.th]});
   }
   window.__ap=null;return rows;
  });
  for(const r of rows){assert.ok(r.pose.every(Number.isFinite));assert.ok(r.peakCurrent<=60+1e-8);assert.ok(r.endSpeed<.025&&r.endYawRate<.025,'release must settle: '+JSON.stringify({key,...r}));
   if(r.scenario==='direction')assert.ok(r.moving.vy>1&&Math.abs(r.moving.vx)<.2,'90-degree translation must follow the new request');
   if(r.scenario==='reverse')assert.ok(r.moving.vx< -1,'forward/reverse must actually reverse');
   if(r.scenario==='turn'||r.scenario==='arc')assert.ok(r.peakYawRate>.5,'turn scenario must exercise yaw');
  }
  console.log(JSON.stringify({key,rows}));
 }
 assert.deepEqual(errors,[]);console.log('PASS full-game swerve direction changes, reversal, pure turn, arc and release ERRORS []');
}finally{await browser.close();}
