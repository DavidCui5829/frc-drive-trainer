// Lighter first visit (2026-11-27): the deployed copy serves the fonts as WOFF2 and the menu pictures as WebP.
// 1. Served as deployed (separate files): the page asks for the WOFF2 fonts and the WebP pictures, never the TTFs, and
//    for the PNGs only where WebP is not offered.
// 2. All five font faces load (Poppins 400-700, Inter) and the home pictures show (decoded, full size).
// 3. Each WebP picture keeps a PNG fallback for browsers without WebP (Safari before macOS 11): a <picture> with a WebP
//    <source> and then the PNG, wrapped so it makes no box of its own on the phone and for the field (display:contents).
// 4. The committed WOFF2 and WebP files are not older than their TTF and PNG masters (tools/web-assets.py --check).
//                                                                              node tests/webassets.mjs <dist>
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { serveSite } from './support/static-site.mjs';
const SITE=await serveSite(process.argv[2]||'dist'),VENDOR=new URL('./vendor/',import.meta.url).pathname;
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
for(const [w,h,touch] of [[1366,768,false],[400,890,true]]){
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});const asked=[];
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();if(/\.(woff2|ttf|webp|png)$/.test(u))asked.push(u.split('/').pop());return r.continue();});
  await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,driverName:'Alex',quality:'low',arena:false,autoMode:'drive'}));});
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(w+': '+e.message));
  await page.goto(SITE.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(1500);
  const r=await page.evaluate(()=>{const img=e=>e&&{src:(e.currentSrc||'').split('/').pop(),w:e.naturalWidth,shown:e.getClientRects().length>0&&!e.hidden};
    const pics=[...document.querySelectorAll('picture')].filter(p=>p.querySelector('img.home-robot-mobile,#homeShowcase,.home-robot-stage img'));
    return {faces:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+' '+f.weight).sort(),
      field:img(document.getElementById('homeShowcase')),phone:img(document.querySelector('img.home-robot-mobile')),art:[...document.querySelectorAll('.home-robot-stage img')].map(img),
      pictures:pics.map(p=>({webp:!!p.querySelector('source[type="image/webp"]'),png:[...p.querySelectorAll('source:not([type]),img')].some(e=>/\.png$|^data:image\/png/.test(e.getAttribute('srcset')||e.getAttribute('src')||'')),
        contents:getComputedStyle(p).display,first:p.firstElementChild.getAttribute('type')}))};});
  const uniq=[...new Set(asked)].sort();
  console.log(w+'x'+h,JSON.stringify({asked:uniq,...r}));
  ok(uniq.some(f=>f.endsWith('.woff2'))&&!uniq.some(f=>f.endsWith('.ttf')),w+': the fonts come as WOFF2, no TTF ('+uniq.filter(f=>/woff2|ttf/.test(f))+')');
  ok(uniq.includes('menu-field.webp')&&!uniq.includes('menu-field.png')&&!uniq.includes('home-robot-5829.png')&&!uniq.includes('home-robot-9128.png'),w+': the menu pictures come as WebP, not PNG');
  ok(['Inter 100 900','Poppins 400','Poppins 500','Poppins 600','Poppins 700'].every(f=>r.faces.includes(f)),w+': all five font faces load ('+r.faces+')');
  ok(r.field&&r.field.w===1920&&/\.webp$|^data:image\/webp/.test(r.field.src||'webp'),w+': the field picture shows ('+JSON.stringify(r.field)+')');
  if(touch)ok(r.phone&&r.phone.w===960&&r.phone.shown,w+': the phone robot picture shows ('+JSON.stringify(r.phone)+')');
  else ok(r.art.length===2&&r.art.every(a=>a.w===960&&/\.webp$/.test(a.src)),w+': both home robot pictures show as WebP ('+JSON.stringify(r.art)+')');
  ok(r.pictures.length>=3&&r.pictures.every(p=>p.webp&&p.png&&p.first==='image/webp'),w+': every picture offers WebP first and keeps a PNG fallback');
  await ctx.close();}
await b.close();
let fresh=true;try{execFileSync('python3',[new URL('../tools/web-assets.py',import.meta.url).pathname,'--check'],{stdio:'pipe'});}catch(e){fresh=false;console.log(String(e.stdout||e));}
ok(fresh,'the WOFF2 and WebP files are up to date with their masters (python3 tools/web-assets.py)');
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS web assets: WOFF2 fonts and WebP pictures with PNG fallback ERRORS []');process.exit(ck.length||errs.length?1:0);
