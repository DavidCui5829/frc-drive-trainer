import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(process.argv[2]||'dist');
const out=path.join(root,'ui-review');fs.mkdirSync(out,{recursive:true});
fs.rmSync(path.join(out,'failure.png'),{force:true});
fs.rmSync(path.join(out,'failure.json'),{force:true});
const vendor=fileURLToPath(new URL('./vendor/',import.meta.url));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let releaseAssets;
const initialAssets=new Promise(resolve=>{releaseAssets=resolve;});
await page.route('**/*',route=>{
  const url=route.request().url(),name=url.split('/').pop();
  if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});
  if(url.endsWith('.glb'))return initialAssets.then(()=>route.continue());
  if(url.startsWith('http://127.0.0.1:5829')||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
  return route.abort();
});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false,askedName:true,driverName:'Driver'}));});
const click=selector=>page.locator(selector).evaluate(el=>{if(!el.offsetParent)throw Error('Hidden control: '+el.outerHTML);el.click();});
const state=()=>page.evaluate(()=>({screen:mScreen,menu:menuOpen,settings:settingsOpen(),help:helpOpen,match:match.on,split:!!SPLIT}));
const pad=index=>page.evaluate(i=>menuPad(button=>button===i),index);
const inputButton=index=>page.evaluate(index=>{
  const descriptor=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  const gamepad={connected:true,id:'UI controller fixture',axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===index,value:i===index?1:0}))};
  try{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[gamepad]});prevBtn=[];pollInput(.02);}
  finally{if(descriptor)Object.defineProperty(navigator,'getGamepads',descriptor);else delete navigator.getGamepads;pad.gp=null;}
},index);
const shot=async name=>{await page.evaluate(()=>{if(menuOpen)menuFrame(performance.now(),0);});await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
const layout=async label=>{
  const result=await page.evaluate(()=>({viewport:innerWidth,scroll:document.getElementById('menu').scrollWidth,dupes:[...document.querySelectorAll('[id]')].map(el=>el.id).filter((id,i,ids)=>ids.indexOf(id)!==i)}));
  assert.equal(result.dupes.length,0,label+': duplicate IDs');assert.ok(result.scroll<=result.viewport+1,label+': horizontal overflow '+JSON.stringify(result));
};
try{
  await page.goto('http://127.0.0.1:5829',{waitUntil:'domcontentloaded',timeout:120000});
  console.log('page loaded');
  await page.screenshot({path:path.join(out,'loading-desktop.png')});await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,'loading-mobile.png')});await page.setViewportSize({width:1440,height:960});releaseAssets();
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
  await page.waitForFunction(()=>window.__menuPresentation?.ready,null,{timeout:30000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  await page.evaluate(()=>document.fonts.ready);
  await page.emulateMedia({reducedMotion:'reduce'});
  const selectedRobot=await page.evaluate(()=>S.robot),firstPreview=await page.evaluate(()=>window.__menuPresentation.robot);
  assert.equal(await page.evaluate(()=>window.__menuPresentation.mode),'webgl','Actual WebGL robot scene');
  assert.equal(await page.locator('#showcaseRobot').count(),0,'No 2D robot sprite');
  const cycles=await page.evaluate(()=>window.__menuPresentation.completedCycles);
  const fixedCamera=await page.evaluate(()=>window.__menuPresentation.cameraFrame);
  await page.emulateMedia({reducedMotion:'no-preference'});
  const motion=await page.evaluate(()=>{
    const now=performance.now();menuFrame(now+100,0);menuFrame(now+4200,0);
    const holding={phase:window.__menuPresentation.phase,angle:window.__menuPresentation.angle,heading:window.__menuPresentation.heading};
    menuFrame(now+7300,0);const held={phase:window.__menuPresentation.phase,angle:window.__menuPresentation.angle,heading:window.__menuPresentation.heading};
    menuFrame(now+8500,0);const leaving={phase:window.__menuPresentation.phase,position:window.__menuPresentation.drivePosition};
    menuFrame(now+11000,0);const exit=window.__menuPresentation.drivePosition;
    menuFrame(now+11525,0);const trench=window.__menuPresentation.drivePosition;
    window.__trenchPreview=document.getElementById('homeShowcase').toDataURL();
    menuFrame(now+13200,0);const entering={phase:window.__menuPresentation.phase,position:window.__menuPresentation.drivePosition};
    menuFrame(now+15500,0);const entry=window.__menuPresentation.drivePosition;
    menuFrame(now+17700,0);return {holding,held,leaving,exit,trench,entering,entry};
  });
  assert.ok(await page.evaluate(cycles=>window.__menuPresentation.completedCycles>cycles,cycles),'Stationary hold completes a cycle');
  assert.deepEqual(motion.holding,motion.held,'Robot remains still throughout hold');assert.equal(motion.held.angle,0,'No spin');
  assert.equal(motion.leaving.phase,'leaving');assert.ok(motion.exit.x>2.1&&motion.exit.x<6.5,'Exit follows lower-right field route');
  assert.equal(motion.entering.phase,'entering');assert.ok(motion.entry.y>2.4&&motion.entry.y<6.7,'Incoming follows upper-right route');
  assert.notEqual(await page.evaluate(()=>window.__menuPresentation.robot),firstPreview,'Next complete robot after stationary hold');
  assert.deepEqual(await page.evaluate(()=>window.__menuPresentation.cameraFrame),fixedCamera,'Robot switch keeps camera and field framing fixed');
  assert.ok(motion.trench.x>4.03&&motion.trench.x<5.22,'Exit crosses actual trench');
  assert.equal(motion.trench.y,.6425,'Exit stays in trench lane');assert.equal(motion.trench.height,0,'No bump lift');
  fs.writeFileSync(path.join(out,'home-trench-preview.png'),Buffer.from((await page.evaluate(()=>window.__trenchPreview)).split(',')[1],'base64'));
  assert.equal(await page.evaluate(()=>S.robot),selectedRobot,'Showcase never selects driving robot');
  assert.equal(await page.evaluate(()=>window.__menuPresentation.location),'blue-alliance','Alliance-zone closeup');
  const stageStats=await page.evaluate(()=>window.__menuPresentation.stats);
  assert.ok(stageStats.modelMeshCount>0&&stageStats.modelScreenFraction.width>.2,'Visible complete robot closeup');
  assert.ok(stageStats.netTrianglesRemoved>0&&stageStats.tagTrianglesRemoved>0&&stageStats.trenchPlates===8,'Field cleanup');
  assert.ok(stageStats.blankTagCaps>=32&&stageStats.netHolderTrianglesRemoved>0,'Blank tag holders and complete net-holder cleanup');
  assert.equal(await page.locator('#homeNote').isVisible(),false,'No control hints on home');
  assert.equal(await page.locator('#showcasePrevious,#showcaseNext,#showcasePause').count(),0,'No carousel controls');
  assert.equal(await page.locator('#homeList').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(36, 37, 40)','Opaque menu card restored');
  const card=await page.locator('#homeList').evaluate(el=>({width:el.clientWidth,radius:getComputedStyle(el).borderRadius,padding:getComputedStyle(el).paddingLeft,inner:getComputedStyle(el.querySelector('button')).borderRadius}));
  assert.ok(card.width<=304,'Narrow card');assert.equal(parseFloat(card.radius),parseFloat(card.padding)+parseFloat(card.inner),'Concentric corners');
  await page.emulateMedia({reducedMotion:'reduce'});
  const still=await page.locator('#homeShowcase').evaluate(canvas=>canvas.toDataURL());await page.waitForTimeout(100);
  assert.equal(await page.locator('#homeShowcase').evaluate(canvas=>canvas.toDataURL()),still,'Reduced motion freezes 3D view');
  assert.equal(await page.locator('#scr-home').evaluate(el=>getComputedStyle(el,'::after').display),'none','No left-side field scrim');
  assert.ok(await page.locator('#homeList').evaluate(el=>{const r=el.getBoundingClientRect();return r.x<60&&r.bottom>innerHeight*.8;}),'Menu anchored at bottom left');
  assert.equal((await state()).screen,'home');await layout('home');await shot('home-desktop');
  await page.evaluate(()=>{delete S.askedName;S.driverName='';saveS();});
  await page.waitForTimeout(600);
  assert.ok(await page.locator('#nameDlg').evaluate(el=>el.hidden),'No prompt on home after loading');
  for(const entry of ['solo','multiplayer']){
    await page.evaluate(screen=>{S.askedName=false;S.driverName='';nav(screen);},entry);
    assert.ok(await page.locator('#nameDlg').isVisible(),'First '+entry+' entry prompts');
    if(entry==='solo')await click('#nameSkip');
    else await page.evaluate(()=>{$('nameIn').value='Test Driver';$('nameForm').requestSubmit();});
    assert.ok(await page.locator('#nameDlg').evaluate(el=>el.hidden),'Prompt dismissed');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('drivetrainer5829')).askedName),true,'Dismissal persisted');
    for(const next of ['home','solo','single','multiplayer','multi','online']){
      await page.evaluate(screen=>nav(screen),next);
      assert.ok(await page.locator('#nameDlg').evaluate(el=>el.hidden),'No repeat after skip/continue: '+next);
    }
  }
  await page.evaluate(()=>{S.driverName='Driver';S.askedName=true;saveS();nav('home',false);mStack.length=0;});
  console.log('home captured');
  const primaryCardHeight=await page.locator('#homeList').evaluate(el=>el.getBoundingClientRect().height);
  for(const section of ['solo','multiplayer','robot']){
    await page.evaluate(section=>nav(section,false),section);
    const heights=await page.locator('.home-menu').evaluate(el=>({card:el.getBoundingClientRect().height,list:document.getElementById('homeSubmenu').getBoundingClientRect().height}));
    assert.ok(heights.list<primaryCardHeight,section+' card fits fewer options');
    assert.ok(Math.abs(heights.card-heights.list)<2,section+' has no retained blank height');
    await page.evaluate(()=>nav('home',false));
    assert.equal(await page.locator('#homeList').evaluate(el=>el.getBoundingClientRect().height),primaryCardHeight,'Primary card expands back');
  }
  const logos=await page.locator('.team-lockup img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0));assert.ok(logos,'authentic logos loaded');
  // Exercise actual menu button dispatcher, including utility links, bumpers and settings.
  await pad(13);const focus1=await page.evaluate(()=>document.activeElement.textContent);await pad(15);assert.notEqual(await page.evaluate(()=>document.activeElement.textContent),focus1,'D-pad moves focus');
  await pad(5);assert.equal((await state()).screen,'solo','RB opens Singleplayer submenu');
  assert.ok(await page.locator('#scr-home').isVisible(),'Submenu stays in home shell');assert.equal(await page.locator('#homeSubmenu .menu-parent').textContent(),'Singleplayer');
  await click('#homeSubmenu [data-nav=single]');
  console.log('controller opens setup');
  await pad(5);assert.equal((await state()).screen,'drills','RB switches Singleplayer tab');
  await pad(4);assert.equal((await state()).screen,'single','LB switches previous tab');
  await pad(2);assert.ok((await state()).settings,'X opens Settings');await pad(5);assert.equal(await page.evaluate(()=>setTab),'display','bumper switches settings tab');
  const fov=await page.evaluate(()=>S.fov);await page.locator('#f-fov').focus();await pad(15);assert.ok(await page.evaluate(value=>S.fov>value,fov),'controller slider runs existing settings handler');
  await pad(13);assert.ok(await page.locator('#drawer .gpf').count(),'settings focus navigates');await pad(1);assert.ok(!(await state()).settings,'B closes settings');
  await pad(3);assert.ok((await state()).help,'Y opens Controls');await page.evaluate(()=>closeHelp());
  // Stick deadzone/repeat path shares the exact D-pad menu action, never the driving input path.
  await page.evaluate(()=>{pad.gp={axes:[0,1]};menuPad(()=>false);pad.gp=null;});
  await page.evaluate(()=>nav('home',false));await click('#homeList [data-nav=solo]');await click('#homeSubmenu [data-nav=single]');
  await page.waitForTimeout(600);assert.ok(!(await page.evaluate(()=>window.__menuPresentation.active)),'home animation stops in setup');
  await layout('single');await shot('singleplayer-desktop');
  await click('#spSt [data-st="3"]');assert.equal(await page.evaluate(()=>S.station),3);
  await page.evaluate(()=>document.querySelector('#scr-single .fit-tabs [data-fit="1"]').click());await click('#spPlace');const startingY=await page.evaluate(()=>startCfg().y);await pad(12);assert.notEqual(await page.evaluate(()=>startCfg().y),startingY,'Controller moves pre-match robot');
  const startingHeading=await page.evaluate(()=>startCfg().th);await pad(4);assert.notEqual(await page.evaluate(()=>startCfg().th),startingHeading,'Bumper turns pre-match robot');
  await pad(1);assert.equal(await page.locator('#spPlace').getAttribute('aria-pressed'),'false','B exits placement');assert.equal((await state()).screen,'single','Placement B stays on setup');
  await click('#spPlace');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');assert.equal(await page.locator('#spPlace').getAttribute('aria-pressed'),'false','Keyboard confirms placement');
  await page.evaluate(()=>document.querySelector('#scr-single .fit-tabs [data-fit="0"]').click());await click('#spView [data-cam=top]');assert.equal(await page.evaluate(()=>camMode),'top');await click('#spView [data-cam=ds]');
  const timings=[];for(let i=0;i<10;i++){timings.push(await page.evaluate(()=>{const t=performance.now();nav('home',false);nav('single',false);return performance.now()-t;}));}
  console.log('singleplayer captured and configuration checked');
  // Native settings action, close help, retain menu context.
  await click('#scr-single .mfoot2 [data-nav=settings]');await click('#settingsControls');assert.ok((await state()).help);await page.evaluate(()=>closeHelp());
  await click('#scr-single [data-nav=solo]');await click('#homeSubmenu [data-nav=drills]');assert.equal((await state()).screen,'drills');await pad(1);assert.equal((await state()).screen,'solo');
  await click('#homeSubmenu [data-nav=plan]');assert.ok(await page.evaluate(()=>planOpen&&menuOpen));await shot('training-plan-desktop');await pad(1);assert.ok(await page.evaluate(()=>!planOpen&&mScreen==='solo'));await page.evaluate(()=>openMenu());
  await click('#homeList [data-nav=robot]');
  assert.ok(await page.locator('#homeShowcase').isVisible(),'Home scene remains behind Robot submenu');
  assert.ok(await page.locator('#scr-home').isVisible(),'Robot submenu stays in the home shell');assert.equal(await page.locator('#homeSubmenu .menu-parent').textContent(),'Robot','Selected category leads the home list');await shot('robot-desktop');
  await click('#homeSubmenu [data-nav=autos]');assert.equal((await state()).screen,'autos');
  await click('#ppNew');assert.ok(await page.evaluate(()=>!mFocusables().some(el=>el.disabled)),'disabled controls excluded');
  await page.locator('#pbAf').focus();await pad(15);assert.equal(await page.evaluate(()=>PB.legs[0].after),'wait','controller select runs existing builder handler');
  const waitBefore=await page.evaluate(()=>{window.__numberChanged=false;document.getElementById('pbT').addEventListener('change',()=>{window.__numberChanged=true;});return PB.legs[0].t;});
  await page.locator('#pbT').focus();await pad(15);assert.ok(await page.evaluate(before=>PB.legs[0].t>before&&window.__numberChanged,waitBefore),'number controls dispatch input and change handlers');
  await page.locator('#pbIn').focus();await pad(0);assert.ok(await page.evaluate(()=>PB.legs[0].intake),'controller checkbox runs existing builder handler');
  await click('#pbCancel');await pad(1);await click('#homeSubmenu [data-nav=rimport]');assert.equal((await state()).screen,'rimport');
  const optimizeLink=page.locator('#scr-rimport a[href*="optimizeglb"]').first();await optimizeLink.focus();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');
  assert.ok(await optimizeLink.evaluate(el=>el===document.activeElement),'existing import link remains in keyboard Tab order');await page.evaluate(()=>nav('home',false));
  await click('#homeList [data-nav=multiplayer]');await shot('multiplayer-desktop');await click('#homeSubmenu [data-nav=multi]');await page.waitForTimeout(400);await layout('split');await shot('splitscreen-desktop');
  await click('#scr-multi .elastic-tabs [data-nav=online]');await page.waitForTimeout(300);await layout('online');await shot('online-desktop');
  assert.ok(await page.evaluate(()=>mFocusables().includes(document.getElementById('netCodeIn'))),'room code reachable with controller navigation');
  console.log('all pre-match screens captured');
  for(const screen of ['drills','leader','replays','news','autos','rimport']){await page.evaluate(screen=>nav(screen,false),screen);await layout(screen);await shot(screen+'-desktop');}
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const screen of ['leader','replays','autos','rimport']){
    await page.evaluate(screen=>nav(screen,false),screen);await shot(screen+'-desktop');
    assert.equal(await page.locator('#scr-'+screen).evaluate(el=>getComputedStyle(el).transform),'none',screen+' remains flat');
  }
  await page.evaluate(()=>{$('updDlg').hidden=false;});await shot('update-desktop');await page.evaluate(()=>{$('updDlg').hidden=true;});
  await page.evaluate(()=>{nav('home',false);openSettings();});await shot('settings-desktop');await page.evaluate(()=>closeSettings());
  await page.emulateMedia({reducedMotion:'reduce'});
  const fitResults=[];
  for(const viewport of [{width:1440,height:960},{width:1366,height:768},{width:1100,height:760},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    for(const screen of ['single','multi','online']){
      await page.evaluate(screen=>nav(screen,false),screen);
      const count=await page.locator('#scr-'+screen+' .fit-tabs button').count();
      for(let section=0;section<count;section++){
        await page.locator('#scr-'+screen+' .fit-tabs button').nth(section).evaluate(b=>b.click());
        await page.waitForTimeout(60);
        const fit=await page.locator('#scr-'+screen).evaluate(root=>{
          const footer=[...root.querySelectorAll(':scope>.mfoot2')].find(el=>!el.hidden&&el.offsetParent!==null),bottom=footer.getBoundingClientRect().top;
          const bad=[...root.querySelectorAll('button,input,select,canvas')].filter(el=>el.offsetParent!==null&&!el.hidden&&!el.closest('.mfoot2,.elastic-status')&&el.getBoundingClientRect().height>0).map(el=>({id:el.id||el.textContent.trim().slice(0,24),rect:el.getBoundingClientRect()})).filter(({rect})=>rect.top<0||rect.bottom>bottom+2||rect.left<-.5||rect.right>innerWidth+.5).map(x=>x.id);
          return {bad,scroll:root.scrollHeight,client:root.clientHeight,footerBottom:footer.getBoundingClientRect().bottom};
        });
        fitResults.push({viewport,screen,section,...fit});assert.deepEqual(fit.bad,[],`No clipped pre-match controls ${JSON.stringify({viewport,screen,section,fit})}`);
        assert.ok(fit.scroll<=fit.client+2&&fit.footerBottom<=viewport.height,`No pre-match scrolling ${JSON.stringify({viewport,screen,section,fit})}`);
        if(viewport.width===390)await shot(screen+'-section-'+section+'-mobile');
      }
    }
    // Layout-only six-seat lobby fixture; no peers, hosts or messages are created.
    await page.evaluate(()=>nav('online',false));await page.waitForTimeout(50);
    const lobbyFit=await page.evaluate(()=>{
      const before={setup:$('onSetup').hidden,lobby:$('onLobby').hidden,idle:$('onFootIdle').hidden,foot:$('onFootLobby').hidden,html:$('netSlots').innerHTML};
      $('onSetup').hidden=true;$('onLobby').hidden=false;$('onFootIdle').hidden=true;$('onFootLobby').hidden=false;
      $('netCodeOut').textContent='TEST';$('netLobbyStat').textContent='Layout fixture: six drivers';
      $('netSlots').innerHTML=['blue','red'].map(al=>`<div class="lby-al ${al}"><div class="lby-alh">${al} alliance</div>${[1,2,3].map(n=>`<div class="lby-slot"><span class="n">${n}</span><b>Driver ${n}</b><span class="tags"><span class="tag">Ready</span></span><small>5829 · Goldfire 4 · AUTO: I drive</small></div>`).join('')}</div>`).join('');
      document.querySelector('#scr-online .fit-tabs button').click();
      const root=$('scr-online'),footer=$('onFootLobby'),bottom=footer.getBoundingClientRect().top;
      const bad=[...root.querySelectorAll('button,input,select,canvas,.lby-slot')].filter(el=>el.offsetParent!==null&&!el.hidden&&!el.closest('.mfoot2,.elastic-status')).filter(el=>{const r=el.getBoundingClientRect();return r.bottom>bottom+2||r.left<0||r.right>innerWidth;}).map(el=>el.id||el.textContent.trim().slice(0,24));
      const result={bad,scroll:root.scrollHeight,client:root.clientHeight};
      $('onSetup').hidden=before.setup;$('onLobby').hidden=before.lobby;$('onFootIdle').hidden=before.idle;$('onFootLobby').hidden=before.foot;$('netSlots').innerHTML=before.html;
      return result;
    });
    fitResults.push({viewport,screen:'online-lobby-fixture',...lobbyFit});assert.deepEqual(lobbyFit.bad,[],`Lobby controls fit ${JSON.stringify({viewport,lobbyFit})}`);assert.ok(lobbyFit.scroll<=lobbyFit.client+2,'Lobby does not scroll');
  }
  fs.writeFileSync(path.join(out,'fit-results.json'),JSON.stringify(fitResults,null,2));
  await page.setViewportSize({width:1440,height:960});
  await page.evaluate(()=>nav('single',false));await click('#spMode [data-m=match]');await pad(9);assert.ok((await state()).match&&!(await state()).menu,'Start launches existing match');
  await page.keyboard.press('Escape');assert.ok(await page.evaluate(()=>pmOpen),'original pause menu');await shot('pause-desktop');
  await click('#pmList [data-pm=settings]');assert.ok(await page.evaluate(()=>settingsOpen()&&!menuOpen&&pmOpen));
  const pauseTab=await page.evaluate(()=>setTab);await inputButton(5);assert.notEqual(await page.evaluate(()=>setTab),pauseTab,'pause-entry settings bumper through pollInput');
  await inputButton(13);assert.ok(await page.locator('#drawer .gpf').count(),'pause-entry settings D-pad through pollInput');
  await inputButton(1);assert.ok(!(await state()).settings,'pause-entry settings B through pollInput');await click('#pmMenu');
  await click('#homeList [data-nav=multiplayer]');await click('#homeSubmenu [data-nav=multi]');await page.evaluate(()=>document.querySelector('#scr-multi .fit-tabs [data-fit="1"]').click());await click('#popcornLeft');
  assert.ok(await page.evaluate(()=>startCfg().x<S.p2.menuStart.x&&startCfg().y===S.p2.menuStart.y),'Popcorn setup positions robots on opposite sides');await page.locator('#popcornTools').scrollIntoViewIfNeeded();await shot('popcorn-desktop');
  await click('#mpFree');await page.waitForFunction(()=>SPLIT&&SPLIT.c[1].mesh,null,{timeout:120000});assert.ok((await state()).split,'split launch');
  assert.ok(await page.evaluate(()=>{const [a,b]=SPLIT.c;return a.player.x+a.player.hx<b.player.x-b.player.hx&&Math.abs(a.player.y-b.player.y)<.01;}),'Existing launch applies two non-overlapping popcorn starts');
  await page.keyboard.press('Escape');await click('#pmMenu');await click('#homeList [data-nav=solo]');await click('#homeSubmenu [data-nav=single]');await click('#spMode [data-m=free]');await click('#spGo');assert.ok(!(await state()).split,'single exits split');
  await page.keyboard.press('Escape');await click('#pmMenu');
  console.log('launch and pause checked');
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);await layout('compact home');await shot('home-mobile');
  await click('#homeList [data-nav=solo]');await click('#homeSubmenu [data-nav=single]');await layout('compact setup');await shot('singleplayer-mobile');
  await page.locator('#spView [data-cam=ds]').focus();await pad(15);await pad(15);
  const focusRect=await page.locator('#spView [data-cam=chase]').boundingBox(),footerRect=await page.locator('#scr-single .mfoot2').boundingBox();assert.ok(focusRect.y>=0&&focusRect.y+focusRect.height<=footerRect.y,'focused lower control clears sticky footer');
  await page.evaluate(()=>nav('multi',false));await layout('compact split');await shot('splitscreen-mobile');await page.evaluate(()=>nav('online',false));await layout('compact online');await shot('online-mobile');
  for(const screen of ['solo','robot','multiplayer','drills','leader','replays','news','autos','rimport']){await page.evaluate(screen=>nav(screen,false),screen);await layout('compact '+screen);await shot(screen+'-mobile');}
  await page.evaluate(()=>{nav('home',false);openSettings();});await shot('settings-mobile');await page.evaluate(()=>closeSettings());await page.evaluate(()=>{$('updDlg').hidden=false;});await shot('update-mobile');await page.evaluate(()=>{$('updDlg').hidden=true;});
  await page.evaluate(()=>nav('home',false));await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>document.activeElement.matches('button')),'keyboard focus');
  assert.ok(!(await page.evaluate(()=>window.__menuPresentation.active)),'reduced-motion showcase is still');
  await page.evaluate(()=>{closeMenu();openPause();});await shot('pause-mobile');
  assert.deepEqual(errors,[],'runtime errors');
  const result={showcaseStats:await page.evaluate(()=>window.__menuPresentation.stats),menuNavigationMs:{median:timings.toSorted((a,b)=>a-b)[5],max:Math.max(...timings),samples:timings},errors,screenshots:fs.readdirSync(out).filter(x=>x.endsWith('.png'))};
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));console.log('REDESIGN VERIFIED');
}catch(error){fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({message:error.message,stack:error.stack,errors},null,2));console.log('RUNTIME ERRORS',JSON.stringify(errors));await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw error;}finally{await browser.close();}
