// Built UI navigation/layout checks. Transport admission is covered by rooms-ui.mjs.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist'),ORIGIN=SITE.origin;   // the build given (dist), on a free local port
const out=path.resolve('dist/ui-review'),vendor=fileURLToPath(new URL('./vendor/',import.meta.url));fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.route('**/*',route=>{
 const url=route.request().url(),name=url.split('/').pop();
 if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});
 if(url.includes('/api/rooms'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rooms:[{code:'ABCD',host:'Public host',drivers:2,max:6,privacy:'public'},{code:'EFGH',host:'Private host',drivers:1,max:6,privacy:'private'}]})});
 if(url.startsWith(ORIGIN)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();return route.abort();
});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
const click=selector=>page.locator(selector).evaluate(el=>{if(!el.offsetParent)throw Error('Hidden action: '+el.outerHTML);el.click();});
const pad=index=>page.evaluate(index=>{
 const descriptor=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),fixture={connected:true,id:'UI fixture',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 try{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[fixture]});pollInput(.02);fixture.buttons[index]={pressed:true,value:1};pollInput(.02);fixture.buttons[index]={pressed:false,value:0};pollInput(.02);}
 finally{if(descriptor)Object.defineProperty(navigator,'getGamepads',descriptor);else delete navigator.getGamepads;pad.gp=null;}
},index);
const snapshot=label=>page.screenshot({path:path.join(out,'multiplayer-'+label+'.png'),animations:'disabled'});
try{
 await page.goto(ORIGIN,{waitUntil:'domcontentloaded',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done&&window.MultiplayerUI&&window.RoomAccess,null,{timeout:200000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;openMenu();nav('home',false);});
 await page.evaluate(()=>document.fonts.ready);
 await page.keyboard.press('h');assert.equal(await page.evaluate(()=>helpOpen),false,'Home H cannot open unsolicited controls');await pad(3);assert.equal(await page.evaluate(()=>helpOpen),false,'Home Y cannot open unsolicited controls');
 await page.evaluate(()=>{document.querySelectorAll('#homeList .gpf,.home-input-active').forEach(el=>el.classList.remove('gpf','home-input-active'));document.activeElement.blur();});
 await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>menuOpen),true,'Unfocused Enter cannot expose raw simulation');assert.equal(await page.evaluate(()=>mScreen),'solo','Enter activates a visible home destination');
 await page.evaluate(()=>{nav('home',false);openSettings();});await click('#settingsControls');assert.equal(await page.evaluate(()=>helpOpen),true,'Explicit Controls still works');await page.evaluate(()=>{closeHelp();nav('home',false);});
 const timings=[];
 for(const [width,height,label] of [[1440,900,'desktop'],[1366,768,'laptop'],[390,844,'mobile']]){
  await page.setViewportSize({width,height});
  for(const route of ['multi','online-setup']){
   timings.push(await page.evaluate(route=>{const t=performance.now();nav(route,false);return performance.now()-t;},route));
   assert.equal(await page.locator(`#scr-${route==='multi'?'multi':'online'} .elastic-tabs,#scr-${route==='multi'?'multi':'online'} .fit-tabs`).count(),0,'No multiplayer tab DOM');
   const screen=route==='multi'?'multi':'online';
   const bounds=await page.locator('#scr-'+screen).evaluate(el=>({right:el.getBoundingClientRect().right,bottom:el.getBoundingClientRect().bottom,sw:el.scrollWidth,cw:el.clientWidth}));
   assert.ok(bounds.right<=width+1&&bounds.bottom<=height+1&&bounds.sw<=bounds.cw+1,screen+' fits '+label);
   for(const id of route==='multi'?['mpP1','mpP2','mpStartSlot','spInput']:['onRob','onAll','onSt','onStartSlot'])assert.ok(await page.locator('#'+id).isVisible(),id+' is visible '+label);
   const body=route==='multi'?'.multiplayer-setup-body':'#scr-online>.msingle';
   const overflow=await page.locator(body).evaluate(el=>({scroll:el.scrollHeight,client:el.clientHeight}));
   assert.ok(overflow.scroll<=overflow.client+2,screen+' setup needs no scrolling '+label+' '+JSON.stringify(overflow));
   assert.ok(await page.locator('#startMap').isVisible(),'Field accessible without section tabs');await snapshot(screen+'-'+label);
  }
  await page.evaluate(()=>nav('online-menu',false));assert.equal(await page.locator('#onlineBrowse').count(),0,'Rooms load automatically');assert.ok(await page.locator('#onlineDriverName').isVisible());assert.ok(await page.locator('.home-header').isVisible());
  await page.waitForFunction(()=>document.querySelector('[data-room-code=ABCD]'));
  assert.equal(await page.locator('#roomDirectory [data-room-code=ABCD]').textContent(),'Join');assert.ok((await page.locator('#scr-online-menu').boundingBox()).width<=440);assert.equal(await page.locator('[data-room-code=EFGH]').count(),0,'Private room absent from directory');await snapshot('online-entry-'+label);
  await page.evaluate(()=>nav('lan',false));assert.equal(await page.locator('#netChkBox').count(),1);assert.ok(await page.locator('#lanHost').isVisible());assert.ok(await page.locator('#lanDriverName').isVisible());
  const lan=await page.locator('#scr-lan').boundingBox(),header=await page.locator('.home-header').boundingBox();assert.ok(lan.width<=440&&lan.height<=Math.min(height*.7,640)+1&&lan.y>=header.y+header.height+16-1,'LAN card fits '+label);await snapshot('lan-'+label);
 }
 await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>nav('multiplayer',false));await page.emulateMedia({reducedMotion:'no-preference'});
 await click('#homeSubmenu [data-nav=online-menu]');
 const expansion=await page.locator('#scr-online-menu').evaluate(el=>el.getAnimations().flatMap(animation=>animation.effect.getKeyframes()).filter(frame=>frame.width).map(frame=>parseFloat(frame.width)));
 assert.ok(expansion.length>=2&&expansion[0]<expansion.at(-1),'Online card expands from the original menu width');await page.waitForTimeout(280);
 await click('#scr-online-menu .multiplayer-entry-footer>button:last-child');
 const collapse=await page.locator('#homeSubmenu').evaluate(el=>el.getAnimations().flatMap(animation=>animation.effect.getKeyframes()).filter(frame=>frame.width).map(frame=>parseFloat(frame.width)));
 assert.ok(collapse.length>=2&&collapse[0]>collapse.at(-1),'Back reverses the card width transition');await page.waitForTimeout(280);
 await page.evaluate(()=>{nav('rooms');nav('back');nav('lan');nav('back');});await page.waitForTimeout(280);assert.equal(await page.evaluate(()=>mScreen),'multiplayer');
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>nav('online-menu'));assert.equal(await page.locator('#scr-online-menu').evaluate(el=>el.getAnimations().length),0,'Reduced motion skips expansion');
 await page.evaluate(()=>{window.__joinCalls=[];window.__realJoin=netJoin;netJoin=code=>__joinCalls.push(code);});
 await page.locator('#netCodeIn').fill('ABCD');await page.locator('#netCodeIn').evaluate(input=>input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));assert.deepEqual(await page.evaluate(()=>__joinCalls),['ABCD'],'Fourth letter reaches the real UI dispatch path once; subsequent Enter cannot duplicate it');
 await page.evaluate(()=>nav('online-menu',false));await page.waitForFunction(()=>document.querySelector('[data-room-code=ABCD]'));await click('#roomDirectory [data-room-code=ABCD]');
 assert.deepEqual(await page.evaluate(()=>__joinCalls),['ABCD','ABCD'],'Public Join dispatches the selected room code');await page.evaluate(()=>{netJoin=__realJoin;});
 const ids=await page.evaluate(()=>[...document.querySelectorAll('[id]')].map(el=>el.id));assert.equal(new Set(ids).size,ids.length,'Unique IDs');assert.deepEqual(errors,[],'No page exceptions');
 console.log('MULTIPLAYER REVIEW VERIFIED '+JSON.stringify({viewports:3,layoutCases:6,navigationMs:{mean:timings.reduce((a,b)=>a+b,0)/timings.length,max:Math.max(...timings)},errors}));
}finally{await browser.close();}
