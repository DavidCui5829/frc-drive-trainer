// Personal bests on the Drills cards (2026-11-27, src/screen-drills.js):
// 1. Each drill card shows the driver's saved best in the drill's own words (the same number as its "New best" message);
//    a drill with no best says "No best yet"; the Training plan card shows how many goals are met.
// 2. A best set by finishing a drill shows the next time the Drills screen opens.
// 3. The best line is inside its card and nothing is cut off on a laptop, a phone and a landscape phone.
//                                                                              node tests/drillbests.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(w,h,touch){const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));
    localStorage.setItem('drivetrainer5829best',JSON.stringify({targets:1.234,gates:21.5,aim:null,snaps:0.9,cycles:null,calls:0.456}));
    localStorage.setItem('drivetrainer5829plan',JSON.stringify({l1free:{at:1},l1gates:{at:2}}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(w+'x'+h+': '+e.message));
  await page.goto(URL0,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  await page.evaluate(()=>{window.__cut=sel=>{const out=[];for(const e of document.querySelector(sel).querySelectorAll('button,small')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;let cut=false,scroll=false;
      for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a),ov=cs.overflowY+cs.overflowX;if(/(auto|scroll)/.test(ov)){scroll=true;break;}if(/(hidden|clip)/.test(ov)){const q=a.getBoundingClientRect();if(r.bottom>q.bottom+1||r.right>q.right+1||r.top<q.top-1||r.left<q.left-1){cut=true;break;}}}
      if(!cut&&!scroll&&(r.bottom>innerHeight+1||r.right>innerWidth+1))cut=true;if(cut)out.push((e.id||e.textContent||e.tagName).trim().slice(0,24));}return out;};
    window.__lines=()=>Object.fromEntries([...document.querySelectorAll('#scr-drills .dcard')].map(c=>{const l=c.querySelector('.drill-best'),r=l&&l.getBoundingClientRect(),q=c.getBoundingClientRect();
      return [c.dataset.go,l?{text:l.textContent,none:l.classList.contains('none'),inside:!!r&&r.height>8&&r.top>=q.top-1&&r.bottom<=q.bottom+1&&r.left>=q.left-1&&r.right<=q.right+1,color:getComputedStyle(l).color}:null];}));});
  return {ctx,page};}

// 1-2. a laptop
{const {ctx,page}=await open(1366,768,false);
  await page.evaluate(()=>nav('drills'));await page.waitForTimeout(800);
  const L=await page.evaluate(()=>({lines:__lines(),tasks:PLAN.flatMap(l=>l.tasks).length,cut:__cut('#scr-drills')}));
  console.log('laptop',JSON.stringify(L));
  const want={targets:'Best 1.23 s per target',gates:'Best lap 21.50 s',aim:'No best yet',snaps:'Best 0.90 s per snap',cycles:'No best yet',calls:'Best 0.46 s per call',plan:'2 of '+L.tasks+' goals met'};
  for(const k in want){const l=L.lines[k];ok(l&&l.text===want[k],k+' card shows "'+want[k]+'" (got '+JSON.stringify(l&&l.text)+')');ok(l&&l.inside,k+': the best line is inside its card');}
  ok(L.lines.aim.none&&!L.lines.targets.none&&L.lines.aim.color!==L.lines.targets.color,'a drill with no best is shown muted, a best in gold');
  ok(!L.cut.length,'laptop: nothing cut off: '+L.cut);
  // a best set by finishing a drill (the same call the drills make), then the Drills screen again
  const after=await page.evaluate(()=>{newBest('aim',17.25);newBest('targets',2.5);nav('single');nav('drills');const l=__lines();return {aim:l.aim.text,aimNone:l.aim.none,targets:l.targets.text};});
  console.log('after a drill',JSON.stringify(after));
  ok(after.aim==='Best lap 17.25 s'&&!after.aimNone,'a new best shows the next time Drills opens ('+after.aim+')');
  ok(after.targets==='Best 1.23 s per target','a slower run does not replace the best ('+after.targets+')');
  await ctx.close();}
// 3. a phone and a landscape phone
for(const [w,h] of [[400,890],[844,390]]){const {ctx,page}=await open(w,h,true);
  await page.evaluate(()=>nav('drills'));await page.waitForTimeout(800);
  const P=await page.evaluate(()=>({lines:__lines(),cut:__cut('#scr-drills')}));
  const bad=Object.entries(P.lines).filter(([k,l])=>!l||!l.inside).map(([k])=>k);
  console.log(w+'x'+h,JSON.stringify({bad,cut:P.cut}));
  ok(!bad.length,w+'x'+h+': every best line is inside its card ('+bad+')');ok(!P.cut.length,w+'x'+h+': nothing cut off: '+P.cut);
  await ctx.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS drill cards show personal bests and plan progress; new bests appear; laptop and phones fit ERRORS []');process.exit(ck.length||errs.length?1:0);
