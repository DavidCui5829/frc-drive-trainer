// Real training launches and compact dashboard layouts, using the existing simulator.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist'),ORIGIN=SITE.origin;   // the build given (dist), on a free local port
const out=path.resolve('dist/ui-review');fs.mkdirSync(out,{recursive:true});
const vendor=fileURLToPath(new URL('./vendor/',import.meta.url));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',route=>{
  const url=route.request().url(),name=url.split('/').pop();
  if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});
  if(url.startsWith(ORIGIN)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();
  return route.abort();
});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false,askedName:true,driverName:'Driver'})));
const click=selector=>page.locator(selector).evaluate(el=>{assertVisible(el);el.click();function assertVisible(e){if(!e.offsetParent)throw Error('Hidden '+e.outerHTML);}});
const pad=index=>page.evaluate(index=>{
  const descriptor=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  const gamepad={connected:true,id:'Training controller fixture',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  try{
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[gamepad]});
    // Each call is a physical press and release, including repeated uses of A.
    // Let pollInput maintain its own edge history rather than clearing prevBtn.
    pollInput(.02);gamepad.buttons[index]={pressed:true,value:1};pollInput(.02);
    gamepad.buttons[index]={pressed:false,value:0};pollInput(.02);
  }
  finally{if(descriptor)Object.defineProperty(navigator,'getGamepads',descriptor);else delete navigator.getGamepads;pad.gp=null;}
},index);
const fit=async selector=>{
  const state=await page.locator(selector).evaluate(el=>({w:el.scrollWidth,cw:el.clientWidth,h:el.scrollHeight,ch:el.clientHeight,rect:el.getBoundingClientRect().toJSON(),vw:innerWidth,vh:innerHeight}));
  assert.ok(state.w<=state.cw+2,selector+' horizontal '+JSON.stringify(state));
  assert.ok(state.h<=state.ch+2,selector+' vertical '+JSON.stringify(state));
  assert.ok(state.rect.bottom<=state.vh+2&&state.rect.right<=state.vw+2,selector+' viewport fit');
};
try{
  await page.goto(ORIGIN,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:200000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;return document.fonts.ready;});
  await page.evaluate(()=>{openMenu();nav('home',false);menuFrame(performance.now(),0);});
  assert.ok(await page.locator('.home-header .itkan-header-logo').isVisible(),'ITKAN logo beside AwtyBots');
  assert.ok(await page.locator('#scr-home .itkan-home-credit').isVisible(),'Plain ITKAN footer credit restored');   // (the loading screen has its own copy)
  assert.ok(await page.locator('link[rel=icon]').getAttribute('href'),'Browser icon assigned');
  assert.ok(await page.locator('.team-lockup img').first().evaluate(img=>img.complete&&img.naturalWidth>0),'Monochrome logo loads');
  await page.screenshot({path:path.join(out,'home-poppins-monochrome.png')});
  await page.evaluate(()=>nav('robot',false));
  assert.equal(await page.locator('#homeSubmenu [data-nav=rimport]').textContent(),'Robot Builder');
  await click('#homeSubmenu [data-nav=rimport]');
  assert.equal(await page.locator('#scr-rimport>.mh').textContent(),'Robot Builder');
  await page.evaluate(()=>{openMenu();nav('home',false);});
  const font=await page.evaluate(()=>{openSettings();return {family:getComputedStyle(document.querySelector('.settings-heading')).fontFamily,loaded:document.fonts.check('500 24px Poppins')};});
  assert.ok(font.family.includes('Poppins')&&font.loaded,'Poppins rendered in Settings');
  await page.screenshot({path:path.join(out,'settings-poppins.png')});await page.evaluate(()=>closeSettings());
  const timings=[];
  for(const [width,height] of [[1440,960],[1366,768],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{openMenu();nav('drills',false);});
    await fit('#scr-drills');await fit('#scr-drills .drills-body');
    assert.equal(await page.locator('#scr-drills [data-go]').count(),7);
    await page.screenshot({path:path.join(out,`drills-elastic-${width}.png`)});
    await click('#scr-drills [data-go=plan]');
    assert.ok(await page.evaluate(()=>planOpen));
    assert.ok(await page.evaluate(()=>menuOpen),'Plan retains the actual controller menu input route');
    assert.equal(await page.locator('#plan [data-task]').count(),15,'All real tasks retained');
    for(let i=0;i<5;i++){
      await click(`#plan .plan-level-tabs button:nth-child(${i+1})`);
      await fit('#plan .card');await fit('#planBody');
      assert.equal(await page.locator('#planBody>.lvl:not([hidden])').count(),1);
      assert.equal(await page.locator('#planBody>.lvl:not([hidden]) [data-task]').count(),3);
    }
    await click('#plan .plan-level-tabs button:first-child');
    await page.screenshot({path:path.join(out,`training-elastic-${width}.png`)});
    await pad(5);assert.equal(await page.locator('#plan .plan-level-tabs button:nth-child(2)').getAttribute('aria-pressed'),'true','RB changes level');
    await page.locator('#plan .plan-guide-toggle').focus();await pad(0);
    assert.equal(await page.locator('#plan .plan-guide-toggle').getAttribute('aria-expanded'),'true','Controller A opens session guide through pollInput');
    assert.ok(await page.locator('#plan .plan-guide-toggle').evaluate(button=>document.activeElement===button),'Controller activation retains guide focus');
    await pad(0);assert.equal(await page.locator('#plan .plan-guide-toggle').getAttribute('aria-expanded'),'false','Controller A closes session guide');
    await pad(4);await pad(1);assert.ok(await page.evaluate(()=>!planOpen),'B closes plan');
    timings.push(await page.evaluate(()=>{const t=performance.now();for(let i=0;i<10;i++){openPlan();closePlan();}return (performance.now()-t)/10;}));
  }
  // Launch each original drill through its retained action, then return to the menu.
  for(const modeName of ['targets','snaps','aim','gates','cycles','calls']){
    await page.evaluate(()=>{openMenu();nav('drills',false);});await click(`#scr-drills [data-go=${modeName}]`);
    assert.deepEqual(await page.evaluate(()=>({menuOpen,mode})),{menuOpen:false,mode:modeName});
  }
  await page.evaluate(()=>{openMenu();nav('plan',false);});
  await click('#plan .plan-level-tabs button:first-child');await click('#plan [data-task=l1gates]');
  assert.deepEqual(await page.evaluate(()=>({menuOpen,planOpen,mode,speed:S.speedLimit,task:planTask.id})),{menuOpen:false,planOpen:false,mode:'gates',speed:60,task:'l1gates'},'Plan launches the real configured task');
  await page.evaluate(()=>{UPD.newer=true;match.on=true;match.over=false;updShow();});
  assert.ok(await page.locator('#updDlg').isHidden()&&await page.locator('#updBan').isHidden(),'No update notice interrupts active match');
  await page.evaluate(()=>{match.over=true;updShow();});
  assert.ok(await page.locator('#updDlg').isVisible(),'Reload appears after match');
  assert.deepEqual(errors,[],'No browser exceptions');
  console.log('TRAINING UI VERIFIED '+JSON.stringify({viewports:3,levels:15,drillLaunches:6,planOpenMeanMs:timings}));
}finally{await browser.close();}
