// Macs (2026-11-28). The drivers use Chrome or Ghost Browser (Chromium) on MacBooks; this checks what is different there.
// A Mac is emulated in Chromium: navigator.platform 'MacIntel' and a Retina screen (2 pixels per point).
// 1. Cmd: macOS sends no keyup for a key let go while Cmd is held, so it stayed pressed (the robot drove on). Letting go of
//    Cmd lets go of the keys (not Shift still held; a key still held comes back with its auto-repeat). Cmd + a key is a
//    browser shortcut (Cmd+F, Cmd+C), not a control, unless Cmd itself is bound (then Cmd + W drives).
// 2. Key names as printed on a Mac (Option, Cmd, Return, Delete); elsewhere Alt and Win as before.
// 3. Trackpad: during play a pinch (a wheel with Ctrl) and a sideways swipe are stopped (they zoomed the page and could go
//    back a page, out of the game); an up/down wheel and the menus are left alone; the page itself does not overscroll.
// 4. The start map turns 5° a wheel notch (Windows 100 px, a Mac mouse 4.000244 px) and 5° per 40 px of trackpad scrolling
//    (a swipe of 60 small events turned it 300° before).
// 5. Replay video: on a Mac an H.264 MP4 (QuickTime, Photos and iMovie open it; none plays WebM), named .mp4; elsewhere WebM
//    as before; an MP4-only recorder (Safari before 18.4) is saved as .mp4, not under a .webm name. A real recording here.
// 6. Auto graphics under a frame-rate cap (Chrome's Energy Saver holds pages at 30 FPS on battery): when two levels lower run
//    no faster, Auto goes back up and stays on High instead of going down to Potato; a drop that helps is kept, also when
//    only the second level down helps.
// 7. A 120 Hz screen (MacBook Pro) redraws the arena screens 15 times a second, as at 60 Hz (it was 30).
// 8. Safari has no canvas blur; the script blur used there makes the tread plate and carpet shading as Chrome's blur does.
//                                                                              node tests/macos.mjs <dist>
import { chromium } from 'playwright';
import { serveSite } from './support/static-site.mjs';
const SITE=await serveSite(process.argv[2]||'dist'),VENDOR=new URL('./vendor/',import.meta.url).pathname;
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
async function open(mac){
  const ctx=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:mac?2:1,acceptDownloads:true});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(mac=>{if(mac){Object.defineProperty(Navigator.prototype,'platform',{get:()=>'MacIntel'});
      if(navigator.userAgentData)Object.defineProperty(Object.getPrototypeOf(navigator.userAgentData),'platform',{get:()=>'macOS'});}
    localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,driverName:'Alex',quality:'high',arena:false,autoMode:'drive'}));},mac);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push((mac?'mac: ':'')+e.message));
  await page.goto(SITE.origin,{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
  await page.evaluate(()=>{startFromMenu('free');closeMenu();});await page.waitForTimeout(500);
  return {ctx,page};}

for(const mac of [true,false]){const {ctx,page}=await open(mac),tag=mac?'Mac':'Linux';
  // 2. names
  const names=await page.evaluate(()=>({mac:IS_MAC,n:['AltLeft','MetaLeft','MetaRight','Enter','Backspace','ShiftLeft'].map(keyName)}));
  console.log(tag,'key names',JSON.stringify(names));
  ok(names.mac===mac,tag+': IS_MAC is '+names.mac);
  ok(JSON.stringify(names.n)===JSON.stringify(mac?['L-Option','L-Cmd','R-Cmd','Return','Delete','L-Shift']:['L-Alt','L-Win','R-Win','Enter','Backspace','L-Shift']),tag+': key names '+names.n);
  if(mac){
    // 1. Cmd
    const held=()=>page.evaluate(()=>({fwd:kdA('fwd'),shift:codes.has('ShiftLeft'),meta:codes.has('MetaLeft')}));
    await page.keyboard.down('KeyW');const a=await held();await page.keyboard.down('Meta');   // macOS: W let go now sends nothing
    await page.keyboard.up('Meta');const b1=await held();
    await page.keyboard.down('KeyW');const rep=await held();await page.keyboard.up('KeyW');   // still held: its auto-repeat (repeat=true)
    await page.keyboard.down('ShiftLeft');await page.keyboard.down('Meta');await page.keyboard.up('Meta');const sh=await held();await page.keyboard.up('ShiftLeft');
    console.log('Cmd: W held',JSON.stringify(a),'after Cmd up',JSON.stringify(b1),'W repeat',JSON.stringify(rep),'Shift across Cmd',JSON.stringify(sh));
    ok(a.fwd&&!b1.fwd&&!b1.meta,'letting go of Cmd lets go of W (macOS sent no keyup for it)');
    ok(rep.fwd,'a key still held comes back with its auto-repeat');ok(sh.shift,'Shift still held stays held when Cmd goes up');
    await page.keyboard.down('Meta');await page.keyboard.down('KeyW');const cmdW=await held();await page.keyboard.up('KeyW');await page.keyboard.up('Meta');
    // Cmd+C, Cmd+F, then C alone, counted
    const res=await page.evaluate(()=>{const n={cam:0,seed:0},cc=window.cycleCam,sd=window.seed;window.cycleCam=()=>{n.cam++;};window.seed=()=>{n.seed++;};
      const key=(type,code,key,meta)=>dispatchEvent(new KeyboardEvent(type,{code,key,metaKey:meta,bubbles:true,cancelable:true}));
      key('keydown','MetaLeft','Meta',true);key('keydown','KeyC','c',true);key('keydown','KeyF','f',true);const during={fwd:false};
      key('keydown','KeyW','w',true);during.fwd=kdA('fwd');key('keyup','MetaLeft','Meta',false);const shortcut={...n};
      key('keydown','KeyC','c',false);key('keyup','KeyC','c',false);const plain={...n};
      // Cmd bound (intake): Cmd + W drives and takes in
      S.keys={...(S.keys||{}),intake:'MetaLeft'};key('keydown','MetaLeft','Meta',true);key('keydown','KeyW','w',true);const bound={fwd:kdA('fwd'),intake:kIntake()};
      key('keyup','KeyW','w',true);key('keyup','MetaLeft','Meta',false);delete S.keys.intake;window.cycleCam=cc;window.seed=sd;
      return {shortcut,during,plain,bound};});
    console.log('Cmd shortcuts',JSON.stringify(res),'Cmd+W (playwright) while unbound',JSON.stringify(cmdW));
    ok(res.shortcut.cam===0&&res.shortcut.seed===0,'Cmd+C and Cmd+F do not change the view or reset the heading ('+JSON.stringify(res.shortcut)+')');
    ok(!res.during.fwd&&!cmdW.fwd,'Cmd + W does not drive while Cmd is not bound');
    ok(res.plain.cam===1,'C alone still changes the view');ok(res.bound.fwd&&res.bound.intake,'with Cmd bound to intake, Cmd + W drives and takes in');
  }
  // 3. trackpad
  const wheel=await page.evaluate(()=>{const cv=renderer.domElement,go=o=>{const e=new WheelEvent('wheel',{bubbles:true,cancelable:true,...o});cv.dispatchEvent(e);return e.defaultPrevented;};
    const play={pinch:go({deltaY:-6,ctrlKey:true}),swipe:go({deltaX:-30,deltaY:2}),scroll:go({deltaY:40})};
    openMenu();const menu={pinch:go({deltaY:-6,ctrlKey:true}),swipe:go({deltaX:-30,deltaY:2})};closeMenu();
    return {play,menu,ob:[getComputedStyle(document.documentElement).overscrollBehaviorX,getComputedStyle(document.body).overscrollBehaviorX]};});
  console.log(tag,'trackpad',JSON.stringify(wheel));
  ok(wheel.play.pinch&&wheel.play.swipe&&!wheel.play.scroll,tag+': in play a pinch and a sideways swipe are stopped, a plain scroll is not');
  ok(!wheel.menu.pinch&&!wheel.menu.swipe,tag+': in the menus they are left alone');ok(wheel.ob.every(v=>v==='none'),tag+': the page does not overscroll ('+wheel.ob+')');
  // 4. start map
  const turn=await page.evaluate(()=>{const cv=$('startMap'),keep=JSON.stringify(S.start||null),th=()=>startCfg().th,go=(dy,mode=0)=>cv.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:dy,deltaMode:mode}));
    setStart({th:0});go(100);const notch=th();setStart({th:0});go(-4.000244140625*3);const macMouse=th();setStart({th:0});go(3,1);const lines=th();
    setStart({th:0});for(let i=0;i<60;i++)go(3);const pad=th();S.start=JSON.parse(keep);saveS();return {notch,macMouse,lines,pad};});
  console.log(tag,'start map turns',JSON.stringify(turn));
  ok(turn.notch===-5&&turn.macMouse===5&&turn.lines===-5,tag+': a wheel notch turns the start 5° (Windows, Mac mouse, lines)');
  ok(turn.pad===-20,tag+': 60 trackpad scroll events of 3 px turn it 20°, not 300° ('+turn.pad+')');
  // 5. replay video format (a recorder stand-in: which format is asked for, how the file is named)
  const fmt=await page.evaluate(async()=>{const real=window.MediaRecorder,save=window.repSaveAs,out={};
    class Fake{static isTypeSupported(t){return Fake.types.includes(t);}constructor(st,o){this.mimeType=(o&&o.mimeType)||'video/mp4';}start(){}stop(){this.ondataavailable({data:new Blob([new Uint8Array(4000)],{type:this.mimeType})});this.onstop();}}
    window.MediaRecorder=Fake;window.repSaveAs=(bl,name)=>{out.last={type:bl.type,name};};
    const run=types=>{Fake.types=types;out.last=null;REP.rep={at:Date.now()};repVideoStart();const asked=REP.videoType;repVideoStop(true);return {asked,...out.last};};
    const chrome=['video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1.4d0028','video/mp4;codecs=avc1.42001f','video/mp4;codecs=avc1','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4'];
    const r={chrome:run(chrome),webmOnly:run(['video/webm;codecs=vp9','video/webm']),mp4Only:run(['video/mp4'])};window.MediaRecorder=real;window.repSaveAs=save;closeMenu();return r;});
  console.log(tag,'video format',JSON.stringify(fmt));
  if(mac)ok(/avc1/.test(fmt.chrome.asked)&&/\.mp4$/.test(fmt.chrome.name)&&fmt.chrome.type==='video/mp4','Mac: Chrome records an H.264 MP4, saved as .mp4');
  else ok(/webm/.test(fmt.chrome.asked)&&/\.webm$/.test(fmt.chrome.name)&&fmt.chrome.type==='video/webm',tag+': WebM as before');
  ok(/\.webm$/.test(fmt.webmOnly.name)&&/\.mp4$/.test(fmt.mp4Only.name)&&fmt.mp4Only.type==='video/mp4',tag+': a WebM-only recorder saves .webm, an MP4-only one .mp4 ('+fmt.mp4Only.name+')');
  if(mac){// a real recording: this Chromium records H.264 MP4
    const real=await page.evaluate(async()=>{const save=window.repSaveAs;let got=null;window.repSaveAs=(bl,name)=>{got={bl,name};};REP.rep={at:Date.now()};repVideoStart();const asked=REP.videoType;
      let chunks=0;REP.video.addEventListener('dataavailable',e=>{if(e.data&&e.data.size)chunks++;});   // a match is minutes long; here, wait for the first second of video
      for(let i=0;i<300&&!chunks;i++)await new Promise(r=>setTimeout(r,100));repVideoStop(true);for(let i=0;i<50&&!got;i++)await new Promise(r=>setTimeout(r,100));window.repSaveAs=save;closeMenu();if(!got)return {asked,none:true};
      const head=new Uint8Array(await got.bl.slice(0,12).arrayBuffer());return {asked,name:got.name,type:got.bl.type,size:got.bl.size,box:String.fromCharCode(...head.slice(4,8))};});
    console.log('Mac real recording',JSON.stringify(real));
    ok(real.name&&/\.mp4$/.test(real.name)&&real.type==='video/mp4'&&real.size>1000&&real.box==='ftyp','Mac: a real replay video is an MP4 file ('+JSON.stringify(real)+')');
  }
  // 6. auto graphics under a cap (a stand-in clock: frames at the given rate for each level)
  if(mac){const ag=await page.evaluate(()=>{const realNow=performance.now;let T=realNow.call(performance);performance.now=()=>T;const out={};
      const sim=(name,secs,fpsOf)=>{S.gfx='auto';Object.assign(QUAL,{cap:0,check:null,lock:false,upT:0,changed:0,acc:0,n:0,good:0,bad:0});gfxApply('high');LD.doneT=T-10000;const seq=['high'];
        for(let t=0;t<secs*1000;){const f=fpsOf(GFXL,t);T+=1000/f;t+=1000/f;QUAL.drew=true;adaptQuality(1/f);if(seq[seq.length-1]!==GFXL)seq.push(GFXL);}out[name]={seq,end:GFXL,cap:Math.round(QUAL.cap)};};
      try{sim('capped',60,()=>30);sim('gpuBound',60,l=>({high:30,medium:52}[l]||60));sim('lowHelps',60,l=>({high:30,medium:31}[l]||55));sim('capThenPlugged',60,(l,t)=>t<25000?30:60);}finally{delete performance.now;}
      S.gfx='auto';gfxApply('high');return out;});
    console.log('auto graphics',JSON.stringify(ag));
    ok(ag.capped.end==='high'&&ag.capped.seq.join()==='high,medium,low,high'&&ag.capped.cap===30,'held at 30 FPS: two levels lower run no faster, so it goes back to High and stays ('+ag.capped.seq+')');
    ok(ag.gpuBound.end==='medium'&&ag.gpuBound.seq.join()==='high,medium','slow to draw (30 FPS on High, 52 on Medium): the drop is kept ('+ag.gpuBound.seq+')');
    ok(ag.lowHelps.end==='low'&&ag.lowHelps.seq.join()==='high,medium,low'&&ag.lowHelps.cap===0,'Medium no faster but Low is (30, 31, 55 FPS): it goes on to Low and keeps it ('+ag.lowHelps.seq+')');
    ok(ag.capThenPlugged.end==='high'&&ag.capThenPlugged.cap===0,'the cap is forgotten once the frame rate rises ('+JSON.stringify(ag.capThenPlugged)+')');
  }
  // 7. arena screens at 120 Hz and 60 Hz (frames given their times; the screens themselves are not drawn)
  if(mac){const scr=await page.evaluate(()=>{const raf=window.requestAnimationFrame,ub=window.updateBroadcast,sv=window.screenVisible,keepA=S.arena;let n=0;
      window.requestAnimationFrame=()=>0;window.updateBroadcast=()=>{n++;};window.screenVisible=()=>true;window.__noDraw=true;S.arena=true;const out={};
      try{let t=performance.now()+50;for(const hz of [120,60]){n=0;for(let i=0;i<2*hz;i++){t+=1000/hz;frame(t);}out[hz]=n;}}
      finally{window.requestAnimationFrame=raf;window.updateBroadcast=ub;window.screenVisible=sv;S.arena=keepA;window.__noDraw=false;}return out;});
    console.log('arena screen redraws in 2 s',JSON.stringify(scr));
    ok(scr[120]>=28&&scr[120]<=32&&Math.abs(scr[120]-scr[60])<=2,'120 Hz redraws the arena screens as often as 60 Hz ('+scr[120]+' and '+scr[60]+' in 2 s; it was twice)');
  }
  // 8. the script blur (Safari) against Chrome's
  if(!mac){const bl=await page.evaluate(()=>{const nm=()=>{diamondPlate.T=null;const T=diamondPlate();return T.normalMap.image.getContext('2d').getImageData(0,0,512,512).data;};
      const ao=()=>{carpetAOFromMap();const im=CARPET.material.aoMap.image;return im.getContext('2d').getImageData(0,0,im.width,im.height).data;};
      const cmp=(A,B,ch)=>{let max=0,sum=0,k=0;for(let i=0;i<A.length;i++)if(ch.includes(i%4)){const d=Math.abs(A[i]-B[i]);if(d>max)max=d;sum+=d;k++;}return {max,mean:+(sum/k).toFixed(2)};};
      window.__swBlur=0;const pf=nm(),af=ao();window.__swBlur=1;let t=performance.now();const ps=nm();const ms=performance.now()-t;const as=ao();
      const keep=window.blurPixels;window.blurPixels=()=>{};const p0=nm();window.blurPixels=keep;window.__swBlur=0;nm();ao();
      return {plate:cmp(pf,ps,[0,1,2]),ao:cmp(af,as,[0]),none:cmp(pf,p0,[0,1,2]),ms:Math.round(ms)};});
    console.log('script blur vs Chrome blur',JSON.stringify(bl));
    ok(bl.plate.mean<=3&&bl.plate.max<=40,'the tread plate made with the script blur matches Chrome\'s ('+JSON.stringify(bl.plate)+')');
    ok(bl.ao.mean<=1&&bl.none.mean>5,'the carpet shading matches too ('+JSON.stringify(bl.ao)+'), and without any blur the plate is far off ('+JSON.stringify(bl.none)+')');
    ok(bl.ms<1500,'the tread plate with the script blur takes '+bl.ms+' ms');
  }
  await ctx.close();}
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS Macs: Cmd keys, key names, trackpad, start map, MP4 replays, auto graphics under a cap, 120 Hz screens, script blur ERRORS []');process.exit(ck.length||errs.length?1:0);
