// Fuel in the hopper must not stop the intake from deploying (owner report 2026-11-05: a ball pinned inside the hopper
// held the intake in). Community robots by id (c4b17c446 = published 2910) load from the live site. Fill the hopper, retract, deploy again: the intake reaches full deploy, no fuel lost.
//   node tests/intakefuelblock.mjs [dist] [robot...]
import path from 'node:path';import {chromium} from 'playwright';import {serve,openCommunity} from './support/community.mjs';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),robots=process.argv.slice(3).length?process.argv.slice(3):['5829','9995','c4b17c446'];   // c4b17c446: the published 2910 (fetched from the live site)
const srv=await serve(dir);
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const out={},errors=[];
try{for(const robot of robots){let page;if(/^c[0-9a-f]{8}$/.test(robot)){const o=await openCommunity(browser,srv.url,robot);page=o.page;o.page.on('pageerror',e=>errors.push(robot+': '+e.message));}else{page=await browser.newPage({viewport:{width:640,height:480}});page.on('pageerror',e=>errors.push(robot+': '+e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(robot=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot,field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));},robot);
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});}
 out[robot]=await page.evaluate(want=>{if(S.robot!==want||!ROBOTS[want]||!hasMech()||!RP.hop)return {skip:'robot '+want+' not available here (loaded '+S.robot+')'};
  paused=true;closeMenu();CDOWN.t=0;const P=player;Object.assign(P,{x:8,y:4,th:0,vx:0,vy:0,w:0,tz:0,pitch:0,roll:0});resetMech();RS.slapT=RS.deploy=RS.slide=1;RS.hopOut=true;updateApp();hopClear();balls=[];
  const step=(n,w,r)=>{for(let i=0;i<n;i++){simTime+=.004;RS.want=w;RS.retract=!!r;RS.shoot=false;if(i%5===0)stepMech(.02);stepHopper(.004);}};
  // retract with an empty hopper, then load fuel into the retracted robot (preload spots fill the whole hopper,
  // including where the deploying parts sweep) and let it settle
  step(1000,false,true);const retracted={deploy:+RS.deploy.toFixed(3),slide:+(RS.slide||0).toFixed(3)};
  preloadFuel(8);for(let k=0;k<60&&RS.held<Math.min(40,RP.cap);k++){const o={x:P.x,y:P.y,z:BALL_R,vx:0,vy:0,vz:0,m:BALL_M,w:0,q:new THREE.Quaternion(),st:'floor'};if(hopAdd(o,((k%7)-3)*.08))balls.push(o);}
  step(500,false,true);const filled=RS.held+RS.intakeQ.length;
  // deploy again: record how long the intake takes to get all the way out
  let t=null;const has=RP.hop.ext;for(let i=0;i<1000;i++){step(1,true);if(t===null&&RS.deploy>=.99&&(!has||(RS.slide||0)>=.99))t=+(i*.004).toFixed(2);}
  const held=RS.held+RS.intakeQ.length,bad=balls.filter(o=>![o.x,o.y,o.z].every(Number.isFinite)).length;
  return {filled,retracted,deployed:{deploy:+RS.deploy.toFixed(3),slide:+(RS.slide||0).toFixed(3)},secondsToDeploy:t,held,lost:filled-held,bad,blocked:RS.motionBlocked};},robot);
 console.log(robot,JSON.stringify(out[robot]));await page.close();}
}finally{await browser.close();srv.close();}
const tested=Object.values(out).filter(r=>!r.skip);
const ok=tested.length>0&&tested.every(r=>r.retracted.deploy<.5&&r.secondsToDeploy!==null&&r.secondsToDeploy<1.5&&r.bad===0&&r.lost<=1)&&!errors.length;
console.log('ERRORS',JSON.stringify(errors));console.log(ok?'PASS intake deploys through hopper fuel':'FAIL');process.exit(ok?0:1);
