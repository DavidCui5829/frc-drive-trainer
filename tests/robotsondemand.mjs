// Robots load when needed (2026-11-27): a first visit downloads the robot you drive (and the swerve modules every robot
// uses), not the whole roster (all four models were 4.6 MB; 9995 and the MK5n base alone about 3 MB).
// 1. Served as deployed: the loading screen finishes with only your robot's files; Practice and a match ask for no other.
// 2. The robot picker loads the others: its tiles say "Loading 3D preview…" until a robot arrives, then show it.
// 3. Changing to another robot works (it waits for that robot), and so does starting Splitscreen straight after loading
//    (player 2's robot, 9995, loads first: "Loading player 2 robot…").
// 4. An approved community robot is listed at startup but its model loads only when shown (here: the robot picker).
//                                                                              node tests/robotsondemand.mjs <dist>
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE=await serveSite(process.argv[2]||'dist'),VENDOR=new URL('./vendor/',import.meta.url).pathname;
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(){const ctx=await b.newContext({viewport:{width:1366,height:768}});const asked=[];
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();if(/\.glb$/.test(u))asked.push(u.split('/').pop());return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
  await page.goto(SITE.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  return {ctx,page,asked};}
const others=a=>a.filter(f=>/^(r9995|r9995_x|mk5n_base)\.glb$/.test(f));
// 1-2. one page: loading, Practice, a match, then the robot picker
{const {ctx,page,asked}=await open();
  const atReady=[...asked];
  await page.evaluate(()=>nav('single'));await page.waitForTimeout(1500);
  await page.evaluate(()=>{startFromMenu('match');window.__noDraw=true;});await page.waitForTimeout(2500);
  const afterMatch=[...asked];
  console.log('loaded at ready',JSON.stringify(atReady),'after Practice and a match',JSON.stringify(afterMatch));
  ok(atReady.includes('r5829.glb')&&atReady.includes('mk5n_mods.glb')&&!others(atReady).length,'the loading screen finishes with your robot only ('+atReady+')');
  ok(!others(afterMatch).length,'Practice and a match load no other robot ('+others(afterMatch)+')');
  // the robot picker
  const waiting=await page.evaluate(async()=>{window.__noDraw=false;if(match.on)$('b-match').click();openMenu();nav('robots');await new Promise(r=>setTimeout(r,60));
    return [...document.querySelectorAll('#rGrid .rtile canvas')].filter(c=>c.dataset.wait==='1').length;});
  /* with the generic robots the roster is longer than the screen; previews load only for tiles in view (2026-12-10), so scroll to the last */
  const shown=k=>page.waitForFunction(k=>{const t=document.querySelector('#rGrid .rtile[data-k="'+k+'"] canvas');return t&&t.dataset.wait==='0';},k,{timeout:60000}).then(()=>'0',()=>'1');
  const seen={'9995':await shown('9995')};
  await page.evaluate(()=>document.querySelector('#rGrid .rtile[data-k="mk5n"]').scrollIntoView({block:'center'}));seen.mk5n=await shown('mk5n');
  const tiles=Object.assign(await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#rGrid .rtile')].map(t=>[t.dataset.k,t.querySelector('canvas').dataset.wait]))),seen);
  console.log('robot picker: tiles waiting at first',waiting,'then',JSON.stringify(tiles),'asked',JSON.stringify(others(asked)));
  ok(others(asked).includes('r9995.glb')&&others(asked).includes('mk5n_base.glb'),'the robot picker loads the other robots');
  ok(tiles['9995']==='0'&&tiles.mk5n==='0','their previews show once loaded ('+JSON.stringify(tiles)+')');
  // a robot change
  await page.evaluate(()=>{closeMenu();swapRobot('mk5n');});
  await page.waitForFunction(()=>S.robot==='mk5n'&&robotUsesCad(RP),null,{timeout:30000}).catch(()=>{});
  ok(await page.evaluate(()=>S.robot==='mk5n'&&robotUsesCad(RP)),'changing to the MK5n works');
  await ctx.close();}
// 3. a fresh page: Splitscreen straight after loading
{const {ctx,page,asked}=await open();
  const t0=Date.now();await page.evaluate(()=>{window.__toasts=[];const t=window.toast;window.toast=function(m){__toasts.push(String(m));return t.apply(this,arguments);};S.p2={...(S.p2||{}),robot:'9995'};startSplit('free');});
  await page.waitForFunction(()=>SPLIT&&SPLIT.c.length===2&&SPLIT.c[1].RP&&SPLIT.c[1].RP.team==='9995',null,{timeout:60000}).catch(()=>{});
  const sp=await page.evaluate(()=>({split:!!SPLIT&&SPLIT.c.length,p2:SPLIT&&SPLIT.c[1]?.RP?.team,toasts:__toasts}));
  console.log('Splitscreen straight away',JSON.stringify({...sp,ms:Date.now()-t0,asked:others(asked)}));
  ok(sp.split===2&&sp.p2==='9995','Splitscreen starts with player 2 on 9995 once it has loaded');
  ok(sp.toasts.some(t=>/Loading player 2 robot/.test(t)),'it says it is loading player 2\'s robot meanwhile');
  await ctx.close();}
// 4. approved community robots: listed at startup, their models only when shown (three were 8.7 MB on every first visit)
{const prof=await (async()=>{const {ctx,page}=await open();const p=await page.evaluate(()=>JSON.parse(JSON.stringify(ROBOTS['9995'],(k,v)=>k.startsWith('_')?undefined:v)));await ctx.close();return p;})();
  const row={id:'c0badc0de',team:'1234',name:'Community test robot',kind:prof.kind,info:{num:'1234',name:'Community test robot',tags:['Community']},profile:prof};
  const ctx=await b.newContext({viewport:{width:1366,height:768}});const modelAsks=[];let listed=0;
  await ctx.route('**/*',r=>{const u=r.request().url();const m=/\/api\/robots(\?model=(c[0-9a-f]{8}))?/.exec(u);
    if(m){if(m[2]){modelAsks.push(m[2]);return r.fulfill({status:503,body:''});}listed++;return r.fulfill({contentType:'application/json',body:JSON.stringify({robots:[row]})});}
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
  await page.goto(SITE.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  await page.waitForFunction(()=>!!ROBOTS['c0badc0de'],null,{timeout:30000}).catch(()=>{});await page.waitForTimeout(3000);
  const atOpen={registered:await page.evaluate(()=>!!ROBOTS['c0badc0de']&&ROSTER.includes('c0badc0de')),models:modelAsks.length};
  await page.evaluate(()=>{openMenu();nav('robots');});for(let i=0;i<75&&!modelAsks.length;i++)await page.waitForTimeout(200);   // asked for within a moment; a busy machine takes longer
  console.log('community robot',JSON.stringify({listed,atOpen,afterPicker:modelAsks.length}));
  ok(atOpen.registered&&atOpen.models===0,'an approved community robot is listed at startup without loading its model ('+JSON.stringify(atOpen)+')');
  ok(modelAsks.length>0,'the robot picker asks for its model');
  await ctx.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS robots load when needed: your robot first, the others for the picker, Splitscreen and changes ERRORS []');process.exit(ck.length||errs.length?1:0);
