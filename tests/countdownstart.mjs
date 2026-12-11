// The 3-2-1 countdown before a match from the menu: nothing happens until GO. The FRC start sound plays at GO (it played
// over the countdown), human players don't throw during it, and the match clock starts at GO.   node tests/countdownstart.mjs [dist]
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[];let R;
try{const page=await b.newPage({viewport:{width:640,height:480}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;window.__cdownTest=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'drive',rbHpThrow:true,matchAudio:true}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 R=await page.evaluate(()=>{window.__msLog=[];startFromMenu('match');paused=false;const t0=simTime,thr=()=>(RB_HP.blue?.throws||0)+(RB_HP.red?.throws||0);
   const during={cdown:CDOWN.t};for(let i=0;i<4000*2.9;i++)__sim.step();Object.assign(during,{left:+CDOWN.t.toFixed(2),sounds:__msLog.map(x=>x[1]),throws:thr(),clock:+match.t.toFixed(2)});
   for(let i=0;i<4000*3;i++)__sim.step();const after={sounds:__msLog.map(x=>x[1]),startAt:__msLog.find(x=>x[1]==='a_start')?.[0]-t0,throws:thr(),clock:+match.t.toFixed(2),phase:match.phase};return {during,after};});
 console.log(JSON.stringify(R));
}finally{await b.close();}
const d=R.during,a=R.after,ok=d.cdown===3&&d.left>0&&!d.sounds.includes('a_start')&&d.throws===0&&d.clock===20&&a.sounds.includes('a_start')&&a.startAt>=2.95&&a.throws>0&&a.clock<20&&!errors.length;
console.log('ERRORS',JSON.stringify(errors));console.log(ok?'PASS start sound at GO, no human player throws during the countdown':'FAIL');process.exit(ok?0:1);
