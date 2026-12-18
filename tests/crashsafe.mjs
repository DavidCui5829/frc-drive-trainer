// Crash safety on a phone (Chrome on a Xiaomi 15: 400x890 at 3x, touch; reports of the site crashing, 2026-11-25).
// 1. Lost 3D in a match (a GPU reset): the page keeps drawing once the browser restores it, notes it, and Auto graphics
//    come back one level lower and stay at or below it on this device.
// 2. The tab's page crashes in a match and the driver reloads the same tab: the next page notices (the run record the
//    crashed page left behind; simulated, see below), starts Auto graphics a level lower than it was using, and says so once loaded.
// 3. Settings, Problem report, Copy: device, browser, 3D and the recorded problems, to paste into a message.
// 4. Picking a graphics level in Settings ends the limit.
// 5. No WebGL at all: the loading screen says 3D graphics could not start (it used to say "Loading" for ever).
//                                                                              node tests/crashsafe.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
import http from 'node:http';import fs from 'node:fs';
// Served over http://127.0.0.1, not file:// (2026-12-17): under load, a file:// page's localStorage writes (its settings and
// the run record) were sometimes missing from the reloaded page altogether (the start-up defaults then took over).
const DIST=path.resolve(process.argv[2]||'dist'),TYPES={'.html':'text/html','.js':'application/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.css':'text/css'};
const server=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(DIST)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return;}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(res=>server.listen(0,'127.0.0.1',res));
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='http://127.0.0.1:'+server.address().port+'/index.html';
const PHONE={viewport:{width:400,height:890},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36'};
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
async function open(args,noWait){const b=await chromium.launch({args});const ctx=await b.newContext(PHONE);
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(()=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>{if(!noWait)errs.push(e.message);});
  await page.goto(URL0,{waitUntil:'load',timeout:120000});if(!noWait)await ready(page);return {b,ctx,page};}
const ready=page=>page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
const state=page=>page.evaluate(()=>({gfx:GFXL,cap:S._gfxCap||null,events:diagEvents().map(e=>e.k),toast:document.getElementById('toast').textContent,lost:renderer.getContext().isContextLost(),frame:renderer.info.render.frame}));

{const {b,ctx,page}=await open(['--use-gl=swiftshader','--enable-unsafe-swiftshader']);
  await page.evaluate(()=>{paused=false;S.gfx='auto';delete S._gfxCap;gfxApply('high');startFromMenu('match');});await page.waitForTimeout(3000);
  // 1. a GPU reset in a match
  const before=await state(page);
  await page.evaluate(()=>{window.__lose=renderer.getContext().getExtension('WEBGL_lose_context');__lose.loseContext();});await page.waitForTimeout(1500);
  const lostToast=(await state(page)).toast;
  await page.evaluate(()=>__lose.restoreContext());await page.waitForTimeout(4000);const after=await state(page);
  console.log('gpu reset',JSON.stringify({before:before.gfx,lostToast,after}));
  ok(/3D graphics stopped/.test(lostToast),'a toast says 3D graphics stopped');ok(!after.lost&&after.frame>0,'the page draws again after the restore');
  ok(after.cap&&['potato','low','medium'].indexOf(after.cap)===['potato','low','medium','high'].indexOf(before.gfx)-1&&after.gfx===after.cap,'Auto graphics one level lower and capped ('+before.gfx+' -> '+after.gfx+', cap '+after.cap+')');
  ok(after.events.includes('3d-lost')&&after.events.includes('3d-back'),'the loss and the restore are recorded');
  // 2. the page crashes in a match; the driver reloads the same tab
  // a crash, as the next page in this tab sees it: the run record stays behind (a crashed page never runs pagehide).
  // (Playwright cannot use a page again after a real renderer crash; Chrome keeps the tab's sessionStorage over one.)
  // The record's removal is blocked before it is written, and it is written while the page is visible (the page clears
  // it, by design, when it goes to the background): in one full-suite run the reloaded page found no record.
  await page.evaluate(()=>{const k=RUN_KEY,rm=localStorage.removeItem.bind(localStorage);localStorage.removeItem=x=>{if(x!==k)rm(x);};
    const sk='drivetrainer5829run',srm=sessionStorage.removeItem.bind(sessionStorage);sessionStorage.removeItem=x=>{if(x!==sk)srm(x);};});   // the record is kept in both (runMark)
  await page.waitForFunction(()=>document.visibilityState==='visible',null,{timeout:30000});
  const marked=await page.evaluate(()=>{S.gfx='auto';delete S._gfxCap;gfxApply('high');saveS();runMark();return {vis:document.visibilityState,rec:localStorage.getItem(RUN_KEY)};});
  await page.waitForTimeout(500);ok(!!marked.rec&&/in a match/.test(marked.rec),'the run record is written before the reload ('+marked.vis+', '+String(marked.rec).slice(0,80)+')');
  await page.reload({waitUntil:'load',timeout:120000});await ready(page);await page.waitForTimeout(1500);
  const re=await page.evaluate(()=>({gfx:GFXL,cap:S._gfxCap||null,toast:document.getElementById('toast').textContent,stopped:diagEvents().filter(e=>e.k==='stopped').map(e=>e.m)}));
  console.log('after a crash',JSON.stringify(re));
  ok(re.stopped.length&&/in a match/.test(re.stopped[re.stopped.length-1]),'the crash is recorded, in a match');ok(re.cap==='medium'&&['potato','low','medium'].includes(re.gfx),'Auto graphics start at Medium or lower after a crash at High ('+re.gfx+', cap '+re.cap+')');
  ok(/stopped unexpectedly last time/.test(re.toast),'the driver is told why ("'+re.toast.slice(0,60)+'")');
  // 3. the problem report
  let text='';page.on('dialog',d=>{text=d.defaultValue();d.accept();});await ctx.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
  await page.evaluate(()=>{openMenu&&openMenu();nav('settings');});await page.waitForTimeout(800);
  await page.evaluate(()=>{const t=[...document.querySelectorAll('[data-tab],[data-t]')].find(x=>/general/i.test(x.dataset.tab||x.dataset.t||''));if(t)t.click();});await page.waitForTimeout(500);
  const btn=await page.evaluate(()=>{const b=[...document.querySelectorAll('button.sx-act')].find(x=>x.textContent==='Copy');if(!b)return null;b.click();return true;});await page.waitForTimeout(1500);
  if(!text)text=await page.evaluate(()=>navigator.clipboard.readText()).catch(()=>'');
  console.log('report',JSON.stringify(text.split('\n').slice(0,12)));
  ok(btn,'Settings has the Problem report Copy button');
  for(const want of ['Drive Trainer problem report','Version ','Browser ','Screen 400x890 at 3x, touch','3D ','Graphics auto','stopped: The page stopped while on screen (in a match'])ok(text.includes(want),'the report has "'+want+'"');
  // 4. choosing a graphics level ends the limit
  const cleared=await page.evaluate(()=>{const f={k:'gfx',t:'select'};setVal(f,'high');return {cap:S._gfxCap||null,gfx:S.gfx};});
  ok(!cleared.cap&&cleared.gfx==='high','picking a level ends the limit ('+JSON.stringify(cleared)+')');
  await b.close();}

// 5. no WebGL
{const {b,page}=await open(['--disable-3d-apis'],true);await page.waitForTimeout(8000);
  const ld=await page.evaluate(()=>({head:document.getElementById('ldTxt').textContent,text:document.getElementById('ldTxt').nextElementSibling.textContent}));
  console.log('no WebGL',JSON.stringify(ld));ok(ld.head==='3D graphics could not start'&&/WebGL/.test(ld.text),'without WebGL the loading screen says why');await b.close();}

console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS crash safety: lost 3D, a crashed page, the problem report and no WebGL ERRORS []');process.exit(ck.length||errs.length?1:0);
