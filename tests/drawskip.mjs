// Frames with nothing new to show are not drawn (2026-11-26; a phone: 400x890 at 3x, touch):
// 1. The Practice and Splitscreen menus hide the whole 3D view (painted magenta, none of it shows on screen) and it is not drawn
//    behind them (0 WebGL draw calls); the Practice screen's robot preview still turns.
// 2. Starting a match draws the field again on its first frames.
// 3. The offline pause menu: the paused scene is drawn a few frames, then kept (0 draw calls) and still shows behind the menu;
//    a window resize or a setting change draws it again; closing the menu draws every frame again.
// 4. Auto graphics count only frames that drew the 3D view in play: nothing is measured in the menus or the pause menu.
// 5. Robot previews scrolled out of view are not drawn; scrolled into view, they are.
//                                                                              node tests/drawskip.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const PHONE={viewport:{width:400,height:890},deviceScaleFactor:3,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36'};
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const ctx=await b.newContext(PHONE);
await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
  for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f});
  if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'}));});
const page=await ctx.newPage();page.on('pageerror',e=>errs.push(e.message));
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
// WebGL draw calls of the main 3D view and of the robot previews
await page.evaluate(()=>{window.__dc={main:0,pv:0};const hook=(gl,k)=>{for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const g=gl[f];if(g)gl[f]=function(){__dc[k]++;return g.apply(this,arguments);};}};
  hook(renderer.getContext(),'main');window.__pvHook=()=>{if(PV.r&&!PV.r.__dc){PV.r.__dc=1;hook(PV.r.getContext(),'pv');}};});
const calls=async ms=>{await page.evaluate(()=>{__pvHook();__dc.main=0;__dc.pv=0;});await page.waitForTimeout(ms);return page.evaluate(()=>({main:__dc.main,pv:__dc.pv}));};
// screen pixels: a second page decodes screenshots
const dec=await ctx.newPage();
const shot=async()=>dec.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let mag=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]<60&&d[i+2]>200)mag++;
  // the top fifth of the screen (above the pause card): mean and spread of brightness, and a coarse 8x4 picture to compare
  const H=Math.floor(c.height/5),W=c.width,cells=new Array(32).fill(0),cn=new Array(32).fill(0);let s=0,s2=0,n=0;
  for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3){const i=(y*W+x)*4,l=(d[i]+d[i+1]+d[i+2])/3;s+=l;s2+=l*l;n++;const k=Math.min(3,Math.floor(y/H*4))*8+Math.min(7,Math.floor(x/W*8));cells[k]+=l;cn[k]++;}
  const mean=s/n;return {mag,mean:+mean.toFixed(1),spread:+Math.sqrt(Math.max(0,s2/n-mean*mean)).toFixed(1),cells:cells.map((v,i)=>+(v/cn[i]).toFixed(1))};},(await page.screenshot()).toString('base64'));
const magenta=async()=>{await page.evaluate(()=>{window.__noDraw=true;const bg=scene.background;scene.background=new THREE.Color(0xff00ff);scene.overrideMaterial=new THREE.MeshBasicMaterial({color:0xff00ff});renderer.render(scene,camera);scene.overrideMaterial=null;scene.background=bg;});
  await page.waitForTimeout(250);const r=await shot();await page.evaluate(()=>{window.__noDraw=false;});return r.mag;};

// 1. covered menus
await page.evaluate(()=>{S.gfx='auto';nav('single');});await page.waitForTimeout(2500);
const single=await calls(2000),singleMag=await magenta(),qualMenu=await page.evaluate(()=>({n:QUAL.n,acc:QUAL.acc}));
await page.evaluate(()=>nav('multi'));await page.waitForTimeout(1000);const multi=await calls(1500),multiMag=await magenta();
console.log('menus',JSON.stringify({single,singleMag,multi,multiMag,qualMenu}));
ok(singleMag===0&&multiMag===0,'none of the 3D view shows through Practice or Splitscreen ('+singleMag+', '+multiMag+' magenta pixels)');
ok(single.main===0&&multi.main===0,'the 3D view is not drawn behind them ('+single.main+', '+multi.main+' draw calls)');
ok(single.pv>0,'the Practice robot preview still turns ('+single.pv+' preview draw calls)');
ok(qualMenu.n===0&&qualMenu.acc===0,'auto graphics measure nothing in the menus');
// 2. a match draws on its first frames
await page.evaluate(()=>{nav('single');window.__first=null;const f0=__dc.main;startFromMenu('match');const t=()=>{if(__dc.main>f0){__first=performance.now();return;}requestAnimationFrame(t);};window.__t0=performance.now();requestAnimationFrame(t);});
await page.waitForTimeout(3000);const firstMs=await page.evaluate(()=>__first===null?null:Math.round(__first-__t0));
const play=await calls(2000);let measured=false;for(let i=0;i<8&&!measured;i++){measured=await page.evaluate(()=>QUAL.n>0||QUAL.acc>0);if(!measured)await page.waitForTimeout(250);}
console.log('match',JSON.stringify({firstMs,play,measured}));
ok(firstMs!==null&&play.main>0,'the match draws the field (first draw after '+firstMs+' ms)');ok(measured,'auto graphics measure frames in play');
// 3. the pause menu keeps the paused picture
// drawn until it has been still for a few frames (seconds here: this machine draws in software), then kept: wait for a quiet second
const settle=async()=>{for(let i=0;i<10;i++)if((await calls(1000)).main===0)return true;return false;};
await page.evaluate(()=>openPause());const settled=await settle();ok(settled,'the paused scene stops being drawn within 10 s');
const p0=await shot(),kept=await calls(2000),p1=await shot(),qualPause=await page.evaluate(()=>({n:QUAL.n,acc:QUAL.acc}));
const same=p0.cells.every((v,i)=>Math.abs(v-p1.cells[i])<1.5);
console.log('pause',JSON.stringify({kept,p0:{mean:p0.mean,spread:p0.spread},p1:{mean:p1.mean,spread:p1.spread},same,qualPause}));
ok(kept.main===0,'the paused scene is not drawn again while nothing changes ('+kept.main+' draw calls in 2 s)');
ok(p0.spread>4&&same,'the paused scene still shows behind the menu, unchanged (spread '+p0.spread+', same '+same+')');
ok(qualPause.n===0&&qualPause.acc===0,'auto graphics measure nothing behind the pause menu');
await page.setViewportSize({width:412,height:870});const rs=await calls(1500),p2=await shot();
console.log('resize',JSON.stringify({rs,mean:p2.mean,spread:p2.spread}));
ok(rs.main>0&&p2.spread>4,'a resize draws the paused scene again ('+rs.main+' draw calls, spread '+p2.spread+')');
ok(await settle(),'then it is kept again');
await page.evaluate(()=>{setVal({k:'gfx',t:'select'},'low');});const st=await calls(1500);
ok(st.main>0,'a setting change draws it again ('+st.main+' draw calls)');
await page.evaluate(()=>closePause());const back=await calls(1500);
console.log('settings/closed',JSON.stringify({st,back}));ok(back.main>0,'closing the pause menu draws every frame again');
// 5. previews out of view
// a short window (a phone on its side would do too): the roster's second row starts out of view
await page.setViewportSize({width:400,height:340});await page.evaluate(()=>{closeMenu&&closeMenu();openMenu();nav('robots');});await page.waitForTimeout(4000);
const tiles=await page.evaluate(()=>[...document.querySelectorAll('#rGrid .rtile')].map(t=>{const r=t.querySelector('canvas').getBoundingClientRect();return {k:t.dataset.k,sel:t.dataset.k===robSel,seen:r.bottom>0&&r.top<innerHeight,still:t.querySelector('canvas').dataset.still||''};}));
const off=tiles.filter(t=>!t.seen&&!t.sel),on=tiles.filter(t=>t.seen&&!t.sel);
console.log('tiles',JSON.stringify(tiles));
ok(off.length>0,'some robot tiles start out of view ('+off.length+')');
ok(off.every(t=>t.still!=='1'),'previews out of view are not drawn');ok(on.every(t=>t.still==='1'),'previews in view are drawn');
if(off.length){await page.evaluate(k=>document.querySelector('#rGrid .rtile[data-k="'+k+'"]').scrollIntoView({block:'center'}),off[0].k);await page.waitForTimeout(1500);
  const drawn=await page.evaluate(k=>document.querySelector('#rGrid .rtile[data-k="'+k+'"] canvas').dataset.still,off[0].k);ok(drawn==='1','a preview scrolled into view is drawn');}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS frames with nothing new are not drawn: covered menus, the pause menu, previews out of view ERRORS []');process.exit(ck.length||errs.length?1:0);
