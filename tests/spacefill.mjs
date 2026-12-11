// The screens use their space (2026-11-26, src/space-fill.css): no band of empty space between a screen's content and its
// buttons, nothing cut off, at phone, landscape phone, tablet and laptop sizes.
// 1. Phone, Practice: the cards reach the buttons; the robot preview is drawn at its box's own shape (pvFit).
// 2. Phone, Practice, Field: the map stands upright and fills the section; dragging across it places the robot where the
//    finger is (field y from the horizontal position), and the same drag on the flat desktop map agrees.
// 3. Portrait tablet: both Practice sections at once (no tabs), the field whole; laptop 1366x768: side by side, no tabs,
//    and the robot preview beside the number (it was a 384x100 strip under it).
// 4. Splitscreen and the online setup on a portrait tablet: no empty band; Online card under the title, not over it;
//    the Singleplayer menu keeps the title and the team robots.
// 5. Landscape phone (844x390): no control cut off on the pre-match screens (they scroll instead).
//                                                                              node tests/spacefill.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(w,h,touch){const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive',alliance:'blue'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(w+'x'+h+': '+e.message));
  await page.goto(URL0,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  // helpers in the page: the biggest empty band between a screen's content and its footer; controls cut off by a box that
  // does not scroll (or by the screen edge when nothing scrolls)
  await page.evaluate(()=>{window.__gap=sel=>{const sc=document.querySelector(sel),foot=sc.querySelector(':scope>.mfoot2,:scope>footer');let low=0;
      for(const e of sc.querySelectorAll('button,input,canvas,.widget-title,.mhint,b,span')){if(foot&&foot.contains(e))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height||!e.offsetParent)continue;low=Math.max(low,r.bottom);}
      return Math.round((foot?foot.getBoundingClientRect().top:innerHeight)-low);};
    window.__cut=sel=>{const out=[];for(const e of document.querySelector(sel).querySelectorAll('button,input,select,canvas')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width<4||r.height<4)continue;let cut=false,scroll=false;
      for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a),ov=cs.overflowY+cs.overflowX;if(/(auto|scroll)/.test(ov)){scroll=true;break;}if(/(hidden|clip)/.test(ov)){const q=a.getBoundingClientRect();if(r.bottom>q.bottom+1||r.right>q.right+1||r.top<q.top-1||r.left<q.left-1){cut=true;break;}}}
      if(!cut&&!scroll&&(r.bottom>innerHeight+1||r.right>innerWidth+1))cut=true;if(cut)out.push((e.id||e.textContent||e.tagName).trim().slice(0,20));}return out;};});
  return {ctx,page};}
const fieldTab=async(page,i)=>{await page.evaluate(i=>{const t=document.querySelector('#scr-single .fit-tabs button[data-fit="'+i+'"]');t&&t.click();},i);await page.waitForTimeout(700);};
// a drag on the start map from the robot to a point given in field metres; returns the starting spot it set
const dragTo=(page,fx,fy)=>page.evaluate(async([fx,fy])=>{const cv=document.getElementById('startMap'),r=cv.getBoundingClientRect(),up=cv.dataset.turn==='1',k=(up?r.height:r.width)/16.54;
  const at=(x,y)=>up?[r.left+(8.07-y)*k,r.bottom-x*k]:[r.left+x*k,r.top+(8.07-y)*k];const p=rbStartPose(false),[x0,y0]=at(p.x,p.y),[x1,y1]=at(fx,fy);
  const ev=(t,x,y)=>cv.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,pointerId:1,pointerType:'touch',isPrimary:true}));
  ev('pointerdown',x0,y0);for(let i=1;i<=6;i++)ev('pointermove',x0+(x1-x0)*i/6,y0+(y1-y0)*i/6);ev('pointerup',x1,y1);await new Promise(r=>setTimeout(r,200));
  return {y:+startCfg().y.toFixed(2),turn:cv.dataset.turn,w:Math.round(r.width),h:Math.round(r.height)};},[fx,fy]);

// 1-2. phone
{const {ctx,page}=await open(400,890,true);
  await page.evaluate(()=>nav('single'));await page.waitForTimeout(1500);
  const p1=await page.evaluate(()=>{const cv=document.getElementById('spPrev');return {gap:__gap('#scr-single'),box:cv.clientWidth/cv.clientHeight,bmp:cv.width/cv.height,cut:__cut('#scr-single')};});
  console.log('phone practice',JSON.stringify(p1));
  ok(p1.gap<48,'phone: the Practice cards reach the buttons (gap '+p1.gap+' px)');ok(Math.abs(p1.box-p1.bmp)<0.03,'the robot preview is drawn at its box shape ('+p1.box.toFixed(2)+' vs '+p1.bmp.toFixed(2)+')');ok(!p1.cut.length,'nothing cut off: '+p1.cut);
  await fieldTab(page,1);
  const f=await page.evaluate(()=>{const cv=document.getElementById('startMap'),r=cv.getBoundingClientRect(),s=document.getElementById('spStartSlot').getBoundingClientRect();return {turn:cv.dataset.turn,w:r.width,h:r.height,fill:r.height/s.height,gap:__gap('#scr-single'),cut:__cut('#scr-single')};});
  const d=await dragTo(page,2.0,3.0);
  console.log('phone field',JSON.stringify(f),'drag',JSON.stringify(d));
  ok(f.turn==='1'&&f.h>1.8*f.w,'the phone map stands upright ('+Math.round(f.w)+'x'+Math.round(f.h)+')');ok(f.fill>0.65,'it fills the Field section ('+(f.fill*100).toFixed(0)+'%)');
  ok(Math.abs(d.y-3.0)<0.2,'a drag across the upright map places the robot at y 3.0 m (got '+d.y+')');ok(!f.cut.length,'nothing cut off: '+f.cut);
  await ctx.close();}
// the same drag on a flat map (desktop)
{const {ctx,page}=await open(1366,768,false);
  await page.evaluate(()=>nav('single'));await page.waitForTimeout(1500);
  const lap=await page.evaluate(()=>{const cv=document.getElementById('spPrev'),p=cv.getBoundingClientRect(),c=document.querySelector('#scr-single .rcard').getBoundingClientRect();
    return {tabs:!!document.querySelector('#scr-single .fit-tabs')?.offsetParent,map:!!document.getElementById('startMap').offsetParent,cut:__cut('#scr-single'),gap:__gap('#scr-single'),
      prev:{beside:p.left>=c.right-1&&p.top<c.bottom,w:Math.round(p.width),h:Math.round(p.height),shape:+(p.width/p.height).toFixed(2),bmp:+(cv.width/cv.height).toFixed(2)}};});
  const d=await dragTo(page,2.0,3.0);console.log('laptop practice',JSON.stringify(lap),'drag',JSON.stringify(d));
  ok(!lap.tabs&&lap.map,'laptop 1366x768: Practice side by side, the field shown without tabs');ok(!lap.cut.length,'laptop: nothing cut off: '+lap.cut);
  ok(d.turn==='0'&&Math.abs(d.y-3.0)<0.2,'the same drag on the flat map agrees (y '+d.y+')');
  // (2026-11-27) the short laptop column: the robot preview beside the number and name, the card's whole height
  ok(lap.prev.beside&&lap.prev.h>=150&&Math.abs(lap.prev.shape-lap.prev.bmp)<0.03,'laptop: the robot preview sits beside the number, '+lap.prev.w+'x'+lap.prev.h+' (was 384x100), drawn at its shape');
  // 4. the Online card sits under the title; the Singleplayer menu keeps the title and the robots
  await page.evaluate(()=>{closeMenu&&closeMenu();openMenu();nav('online-menu');});await page.waitForTimeout(1200);
  const on=await page.evaluate(()=>{const t=document.getElementById('broadcastHomeTitle').getBoundingClientRect(),c=document.getElementById('scr-online-menu').getBoundingClientRect();return {titleBottom:Math.round(t.bottom),cardTop:Math.round(c.top),cardH:Math.round(c.height),cardBottom:Math.round(c.bottom)};});
  await page.evaluate(()=>nav('solo'));await page.waitForTimeout(1000);
  const solo=await page.evaluate(()=>({title:document.getElementById('broadcastHomeTitle').getBoundingClientRect().height,art:[...document.querySelectorAll('.home-robot-stage')].map(e=>e.getBoundingClientRect().width)}));
  console.log('online card',JSON.stringify(on),'singleplayer menu',JSON.stringify(solo));
  ok(on.cardH>100&&on.cardTop>=on.titleBottom&&on.cardBottom<=768,'the Online card is under the title and on screen ('+JSON.stringify(on)+')');
  ok(solo.title>20&&solo.art.every(w=>w>100),'the Singleplayer menu keeps the title and the team robots');
  await ctx.close();}
// 3-4. portrait tablet
{const {ctx,page}=await open(820,1180,true);
  const r={};for(const s of ['single','multi','online-setup']){await page.evaluate(s=>{closeMenu&&closeMenu();openMenu();nav(s);},s);await page.waitForTimeout(1300);
    const scr=s==='online-setup'?'#scr-online':'#scr-'+s;r[s]=await page.evaluate(scr=>({gap:__gap(scr),cut:__cut(scr),tabs:!!document.querySelector(scr+' .fit-tabs')?.offsetParent,map:!!document.getElementById('startMap').offsetParent}),scr);}
  console.log('tablet',JSON.stringify(r));
  for(const s in r){ok(r[s].gap<60,'tablet '+s+': no empty band above the buttons ('+r[s].gap+' px)');ok(!r[s].cut.length,'tablet '+s+': nothing cut off: '+r[s].cut);ok(!r[s].tabs&&r[s].map,'tablet '+s+': everything on one screen, the field shown');}
  await ctx.close();}
// 5. landscape phone: the pre-match screens scroll rather than cut anything off
{const {ctx,page}=await open(844,390,true);
  const r={};for(const s of ['single','multi','online-setup']){await page.evaluate(s=>{closeMenu&&closeMenu();openMenu();nav(s);},s);await page.waitForTimeout(1300);
    r[s]=await page.evaluate(scr=>__cut(scr),s==='online-setup'?'#scr-online':'#scr-'+s);}
  console.log('landscape phone cut',JSON.stringify(r));for(const s in r)ok(!r[s].length,'landscape phone '+s+': nothing cut off: '+r[s]);
  await ctx.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS screens use their space: phone, landscape phone, tablet, laptop; upright map drags place the robot ERRORS []');process.exit(ck.length||errs.length?1:0);
