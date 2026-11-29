// Frame rate limit (Settings → Display, 2026-11-28; FRS has one): frames sooner than the limit allows are not drawn.
// 1. The page's frame loop given 120 Hz and 240 Hz screen frames: drawn frames a second follow the limit (off: every frame).
// 2. The simulation keeps its pace: the same game time passes with the limit as without.
// 3. Auto graphics counts drawn frames and judges them against the limit: held at 30 by the limit it does not lower the
//    graphics; held at 30 with no limit (a slow machine) it still does.
// 4. The setting is in Settings → Display: Off by default, and choosing the next value stores 30 (a number).
//                                                                              node tests/fpscap.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor/',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await b.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
  if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',autoMode:'off',quality:'low',arena:false}));});
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();const raf=window.requestAnimationFrame,rm=window.renderMain;window.requestAnimationFrame=()=>0;let draws=0;window.renderMain=function(){draws++;};
  const update=window.updateCamera;let cameraTime=0;
  window.updateCamera=dt=>{cameraTime+=dt;update(dt);};
  const out={};let t=performance.now()+50;lastT=t;
  try{const run=(cap,hz,secs)=>{S.fpsCap=cap;QUAL.nextDraw=0;draws=0;cameraTime=0;const g0=simTime;for(let i=0;i<hz*secs;i++){t+=1000/hz;frame(t);}return {drawsPerS:+(draws/secs).toFixed(1),game:+(simTime-g0).toFixed(3),camera:+cameraTime.toFixed(3)};};
    for(const [cap,hz] of [[0,120],[60,120],[30,120],[90,120],[144,240],[240,240],[60,60]])out[cap+'@'+hz]=run(cap,hz,2);
  }finally{window.requestAnimationFrame=raf;window.renderMain=rm;window.updateCamera=update;S.fpsCap=0;}
  // 3. auto graphics: frames at 60 Hz, every other one held back by a 30 limit (or, without a limit, a machine drawing 30)
  const realNow=performance.now;let T=realNow.call(performance);performance.now=()=>T;const ag={};
  try{for(const [name,cap] of [['limit30',30],['slow30',0]]){S.gfx='auto';S.fpsCap=cap;Object.assign(QUAL,{cap:0,check:null,lock:false,upT:0,changed:0,acc:0,n:0,good:0,bad:0});gfxApply('high');LD.doneT=T-10000;const seq=['high'];
      for(let i=0;i<60*30;i++){T+=1000/60;const drawn=i%2===0;if(cap){QUAL.drew=drawn;QUAL.capSkip=!drawn;adaptQuality(1/60);}else if(drawn){QUAL.drew=true;QUAL.capSkip=false;adaptQuality(1/30);}if(seq.at(-1)!==GFXL)seq.push(GFXL);}
      ag[name]=seq;}}finally{delete performance.now;S.fpsCap=0;S.gfx='auto';gfxApply('high');}
  out.auto=ag;
  // 4. the setting
  setTab='display';buildSettings();
  const find=()=>[...document.querySelectorAll('.sx-row')].find(e=>/^Frame rate limit/.test((e.textContent||'').trim())),row=find(),shown=r=>r&&r.querySelector('.sx-cyc span')?.textContent;
  const before=shown(row);if(row)row.querySelector('.sx-cyc button[data-d="1"]').click();const after=shown(find());
  out.setting={found:!!row,before,after,value:S.fpsCap};S.fpsCap=0;saveS();
  return out;});
console.log(JSON.stringify(R));
const near=(v,want)=>Math.abs(v-want)<=Math.max(2,want*0.03);
ok(near(R['0@120'].drawsPerS,120)&&near(R['60@120'].drawsPerS,60)&&near(R['30@120'].drawsPerS,30)&&near(R['90@120'].drawsPerS,90),'120 Hz screen: drawn frames follow the limit (off '+R['0@120'].drawsPerS+', 60: '+R['60@120'].drawsPerS+', 30: '+R['30@120'].drawsPerS+', 90: '+R['90@120'].drawsPerS+')');
ok(near(R['144@240'].drawsPerS,144)&&near(R['240@240'].drawsPerS,240)&&near(R['60@60'].drawsPerS,60),'240 Hz: 144 limit '+R['144@240'].drawsPerS+', 240 limit '+R['240@240'].drawsPerS+'; 60 Hz with a 60 limit '+R['60@60'].drawsPerS);
ok(['60@120','30@120','90@120'].every(k=>Math.abs(R[k].game-R['0@120'].game)<0.002),'the simulation keeps its pace ('+['0@120','60@120','30@120'].map(k=>R[k].game)+' s of game time in 2 s)');
ok(Math.abs(R['30@120'].camera-R['0@120'].camera)<1/30,'driver-station head tracking keeps real time at 30 FPS on a 120 Hz screen');
ok(R.auto.limit30.join()==='high','held at 30 by the limit, Auto graphics stays on High ('+R.auto.limit30+')');
ok(R.auto.slow30.length>1&&R.auto.slow30[1]==='medium','drawing 30 a second with no limit, Auto graphics still steps down ('+R.auto.slow30+')');
ok(R.setting.found&&/^Off/.test(R.setting.before)&&R.setting.after==='30 FPS'&&R.setting.value===30,'the setting is in Settings → Display, Off by default, and its next choice is 30 FPS ('+JSON.stringify(R.setting)+')');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS frame rate limit: drawn frames follow it, the game and Auto graphics are not fooled ERRORS []');process.exit(ck.length||errs.length?1:0);
