// Match readouts are written only when they change, and hidden panels are skipped (2026-11-27, updateHud):
// 1. A driven practice match: the broadcast scoreboard shows the match clock; the page makes few DOM changes per second
//    (about 205 before: every readout, and the hidden telemetry, drill scoreboard and drill panels, rewritten 12 times a
//    second; about 20 after).
// 2. Telemetry turned on mid-drive (it is off by default, so it was skipped): it shows the robot's current speed on the
//    first frame it is visible, and keeps following it.
// 3. A drill (Targets, with the info panel on): the drill scoreboard and the drill panel appear with the drill's values and
//    follow it.
// (The HUD panels are position:fixed, so offsetParent is always null: visibility is checked with getClientRects.)
//                                                                              node tests/hudwrites.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:1366,height:768}});
await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
  for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
  if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));});
const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
// 1. a driven match
await page.evaluate(()=>{nav('single');startFromMenu('match');window.__noDraw=true;window.__mut=0;new MutationObserver(r=>{__mut+=r.length;}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true});});
await page.waitForTimeout(2500);await page.evaluate(()=>{__mut=0;});const t0=Date.now();
for(const k of ['KeyW','KeyA','KeyS','KeyD','KeyW','KeyA']){await page.keyboard.down(k);await page.waitForTimeout(500);await page.keyboard.up(k);}
const m1=await page.evaluate(()=>({mut:__mut,clock:$('bcClock').textContent,want:fmtClock(Math.ceil(match.phase==='post'||match.over?0:Math.max(0,match.t))),on:match.on,tele:$('tele').getClientRects().length>0}));
const perS=Math.round(m1.mut/((Date.now()-t0)/1000));console.log('match',JSON.stringify({...m1,perS}));
ok(m1.on&&!m1.tele,'a practice match runs with the telemetry panel hidden (the default)');
ok(m1.clock===m1.want,'the broadcast scoreboard shows the match clock ('+m1.clock+' vs '+m1.want+')');
ok(perS<=60,'few DOM changes per second while driving: '+perS+' (about 205 before)');
// 2. telemetry turned on while driving
await page.keyboard.down('KeyW');await page.waitForTimeout(600);
// the readouts refresh every 80 ms: compare with the speed at the HUD's latest refresh (recorded by a wrapper), not the live one
await page.evaluate(()=>{window.__rec={n:0,sp:null};const base=updateHud;updateHud=function(now){const l=lastHud;base(now);if(lastHud!==l){__rec.n++;__rec.sp=Math.hypot(player.vx,player.vy).toFixed(2);}};});
// (a marker text in the hidden panel: the refresh must replace it with the recorded speed, whatever the robot's speed)
const on=await page.evaluate(()=>new Promise(res=>{const n0=__rec.n,hidden=$('tSpeed').firstChild?.textContent;$('tSpeed').textContent='marker';S.hudTele=true;applyHud();
  requestAnimationFrame(()=>requestAnimationFrame(()=>res({hidden,shown:$('tSpeed').firstChild?.textContent,rec:__rec.sp,writes:__rec.n-n0,vis:$('tele').getClientRects().length>0})));}));
await page.waitForTimeout(700);const later=await page.evaluate(()=>({shown:$('tSpeed').firstChild?.textContent,rec:__rec.sp,writes:__rec.n}));await page.keyboard.up('KeyW');await page.waitForTimeout(400);
console.log('telemetry on',JSON.stringify({on,later}));
ok(on.vis&&on.writes>0&&on.shown===on.rec&&on.shown!=='marker','telemetry shows the current speed on its first frames ('+on.shown+' m/s; it said '+on.hidden+' while hidden)');
ok(later.shown===later.rec&&later.writes>=on.writes+3,'and keeps following it ('+later.shown+' m/s)');
// 3. a drill with the info panel on
const d=await page.evaluate(()=>new Promise(res=>{S.hudInfo=true;applyHud();if(match.on)$('b-match').click();setMode('targets');requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>
  res({score:$('score').getClientRects().length>0,mode:$('modeLbl').textContent,l:$('scoreL').textContent,drill:$('drill').getClientRects().length>0,h2:$('drill').querySelector('h2')?.textContent}))));}));
await page.keyboard.down('KeyW');await page.waitForTimeout(1500);await page.keyboard.up('KeyW');
const d2=await page.evaluate(()=>({clock:$('clock').textContent,want:fmtClock(targetState.t,true),drillH:$('drill').dataset.h.length}));
console.log('drill',JSON.stringify({d,d2}));
ok(d.score&&d.mode==='Target drill'&&/^\d+\/10$/.test(d.l),'the drill scoreboard appears with the drill ('+d.mode+', '+d.l+')');
ok(d.drill&&/Target/.test(d.h2||''),'the drill panel appears with the drill ('+d.h2+')');
ok(Math.abs(parseFloat(d2.clock)-parseFloat(d2.want))<0.2,'the drill clock follows the drill ('+d2.clock+' vs '+d2.want+')');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS readouts written only when they change; hidden panels skipped and current the moment they show ERRORS []');process.exit(ck.length||errs.length?1:0);
