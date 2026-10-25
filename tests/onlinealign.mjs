// Online: a joiner's 5829 holding shoot is shown on the joiner's own screen at the same heading the host simulates
// (it used to sit sideways on the joiner's screen while the host's copy turned and scored).
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0=/^https?:/.test(arg)?arg:'file://'+path.resolve(arg)+'/index.html';  // a dist folder or a live URL
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
// one browser per driver: a background tab gets its animation frames throttled, which would stall the host
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const browsers=[await launch(),await launch()];let bi=0;
const errs=[];
async function open(cfg){const ctx=await browsers[bi++].newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return page;}   // netcode only: skip WebGL drawing (software GL here)
const A=await open({robot:'9995',alliance:'red',station:2,driverName:'Host'});
const B=await open({robot:'5829',alliance:'blue',station:1,driverName:'Joiner'});
await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);await B.evaluate(c=>netJoin(c),code);
await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
await B.evaluate(()=>document.getElementById('netDrive').click());await A.evaluate(()=>document.getElementById('netDrive').click());
// the joiner holds shoot in its alliance zone (stick idle): the host's 5829 turns its back to the hub
await B.evaluate(()=>{window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};});
const R={samples:[]};
for(let i=0;i<8;i++){await B.waitForTimeout(700);
  const host=await A.evaluate(()=>{const c=SPLIT.c.find(x=>x.netId!==0);return c?{th:c.player.th,mode:c.RS.shot.mode}:null;});
  const mine=await B.evaluate(()=>({th:player.th,mode:RS.shot.mode}));
  if(host)R.samples.push({hostDeg:+(host.th*180/Math.PI).toFixed(0),mineDeg:+(mine.th*180/Math.PI).toFixed(0),diff:+Math.abs(Math.atan2(Math.sin(mine.th-host.th),Math.cos(mine.th-host.th))*180/Math.PI).toFixed(1),hostMode:host.mode,mineMode:mine.mode});}
await B.evaluate(()=>{window.__ap=null;});
const last=R.samples.slice(-3);R.worstLast=Math.max(...last.map(s=>s.diff));
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=R.samples.length>=6&&R.worstLast<8&&last.every(s=>s.hostMode==='hub')&&!errs.length;
console.log(ok?'PASS':'FAIL');for(const b of browsers)await b.close();process.exit(ok?0:1);
