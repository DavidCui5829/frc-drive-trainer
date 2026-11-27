// Full built UI; directory/transport are bounded fixtures, with no remote writes.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveSite} from './support/static-site.mjs';const SITE=await serveSite(process.argv[2]||'dist'),ORIGIN=SITE.origin;   // the build given (dist), on a free local port
const out=path.resolve('dist/ui-review'),vendor=fileURLToPath(new URL('./vendor/',import.meta.url));fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route('**/*',route=>{
 const url=route.request().url(),name=url.split('/').pop();
 if(['three.min.js','GLTFLoader.js','meshopt_decoder.js'].includes(name))return route.fulfill({path:path.join(vendor,name),contentType:'application/javascript'});
 if(url.includes('/api/rooms'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({rooms:[{code:'ABCD',host:'Public host',drivers:1,max:6,privacy:'public'},{code:'EFGH',host:'Private host',drivers:2,max:6,privacy:'private'}]})});
 if(url.startsWith(ORIGIN)||url.startsWith('data:')||url.startsWith('blob:'))return route.continue();return route.abort();
});
await page.addInitScript(()=>localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',quality:'low',arena:false,askedName:true,driverName:'Driver'})));
const box=selector=>page.locator(selector).boundingBox();
const capture=name=>page.screenshot({path:path.join(out,'polish-'+name+'.png')});
try{
 await page.goto(ORIGIN,{waitUntil:'domcontentloaded',timeout:120000});
 const loaderMarkup=await page.locator('#loader').evaluate(node=>node.outerHTML);
 await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done&&window.ConnectionControls,null,{timeout:200000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__noReload=1;});await page.evaluate(()=>document.fonts.ready);
 for(const [width,height,label] of [[1440,960,'desktop'],[1366,768,'laptop'],[390,844,'phone']]){
  await page.setViewportSize({width,height});
  for(const [route,screen,input,host] of [['online-menu','scr-online-menu','netCodeIn','netHost'],['lan','scr-lan','lanCode','lanHost']]){
   await page.evaluate(route=>nav(route,false),route);
   if(route==='online-menu'){await page.waitForFunction(()=>document.querySelector('[data-room-code=ABCD]'));assert.equal(await page.locator('[data-room-code=EFGH]').count(),0,'Private room omitted from directory');}
   const card=await box('#'+screen),code=await box('#'+input),action=await box('#'+host),footer=await box('#'+screen+' .multiplayer-entry-footer');
   assert.ok(card.width<=440&&card.x>=0&&card.y>=0&&card.x+card.width<=width+1&&card.y+card.height<=height,'Card fits '+route+'/'+label);
   assert.ok(code.y+code.height<=action.y+1,'Code entry is above host actions '+route+'/'+label);
   assert.ok(action.y>=footer.y&&footer.y+footer.height<=card.y+card.height+1,'Host actions are in the visible bottom group '+route+'/'+label);
   const codeGeometry=await page.locator('#'+input).evaluate(input=>{const widget=input.closest('.connection-code-widget'),row=widget.parentElement,s=getComputedStyle(row);return {width:widget.getBoundingClientRect().width,available:row.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),cells:[...widget.querySelectorAll('.connection-code-cell')].map(cell=>cell.getBoundingClientRect().toJSON())};});
   assert.equal(codeGeometry.cells.length,4);assert.ok(Math.abs(codeGeometry.width-codeGeometry.available)<1,'Code fills menu content width');for(const cell of codeGeometry.cells)assert.ok(Math.abs(cell.width-cell.height)<1,'Code cells are square');
   const name=page.locator(route==='lan'?'#lanDriverName':'#onlineDriverName');assert.equal(await name.getAttribute('placeholder'),'Driver name');assert.equal(await name.getAttribute('aria-label'),'Driver name');assert.ok(await name.evaluate(input=>getComputedStyle(input.parentElement.querySelector('span')).display==='none'),'Visible driver label is removed');
   const actions=await page.locator('#'+screen+' .connection-main-action').evaluateAll(nodes=>nodes.map(node=>({text:node.textContent,rect:node.getBoundingClientRect().toJSON(),font:getComputedStyle(node).fontFamily,decoration:getComputedStyle(node).textDecorationLine})));
   for(const node of actions){assert.ok(node.rect.y>=card.y&&node.rect.bottom<=card.y+card.height+1,'Complete bottom action '+node.text);assert.match(node.font,/Poppins/);assert.equal(node.decoration,'none');}
   await capture(route+'-'+label);
  }
  await page.evaluate(()=>nav('home',false));
  const homeCredits=await box('.home-footer .home-team-credits');
  // The real loader removes itself on completion. Reuse its captured, initialized
  // markup only as a responsive layout fixture after gameplay rendering is frozen.
  await page.evaluate(markup=>{document.getElementById('loader')?.remove();const template=document.createElement('template');template.innerHTML=markup;const loader=template.content.firstElementChild;loader.classList.remove('out');loader.hidden=false;loader.style.display='flex';loader.style.opacity='1';loader.style.visibility='visible';loader.style.pointerEvents='auto';document.body.append(loader);},loaderMarkup);
  const loaderCredits=await box('.loader-footer .home-team-credits');
  assert.ok(loaderCredits,'Loader has both team credits');assert.ok(Math.abs(loaderCredits.x-homeCredits.x)<1&&Math.abs(loaderCredits.y-homeCredits.y)<1,'Loader credits align exactly with home '+label);
  assert.match(await page.locator('.loader-footer .home-team-credits').textContent(),/ITKAN.*FRC 9128/);
  await capture('loader-'+label);
  await page.evaluate(()=>document.getElementById('loader').remove());
 }
 await page.setViewportSize({width:1440,height:960});
 await page.evaluate(()=>{ONL.pend='join';}); // Editing fixture while an attempt is pending: no duplicate joins.
 for(const [route,input] of [['online-menu','netCodeIn'],['lan','lanCode']]){
  await page.evaluate(route=>nav(route,false),route);const field=page.locator('#'+input);
  await field.focus();await page.keyboard.insertText('ab-cd');assert.equal(await field.inputValue(),'ABCD','Native insertion sanitizes a complete pasted code');
  assert.deepEqual(await field.evaluate(input=>[...input.closest('.connection-code-widget').querySelectorAll('.connection-code-cell')].map(cell=>cell.textContent)),['A','B','C','D']);
  await field.press('ArrowLeft');await field.press('Backspace');assert.equal(await field.inputValue(),'ABD','Native caret correction is preserved');
  await field.press('Home');await field.press('Shift+End');await page.keyboard.insertText('wxyz');assert.equal(await field.inputValue(),'WXYZ','Selection replacement works');
  await field.evaluate(input=>input.value='p-qrs');assert.equal(await field.inputValue(),'PQRS','Programmatic prefill normalizes through the same input');
  assert.deepEqual(await field.evaluate(input=>[...input.closest('.connection-code-widget').querySelectorAll('.connection-code-cell')].map(cell=>cell.textContent)),['P','Q','R','S']);
 }
 await page.evaluate(()=>{ONL.pend=null;});
 // Compare to the actual main-menu highlight, then test input-method ownership.
 await page.evaluate(()=>nav('home',false));await page.locator('#homeList [data-nav=multiplayer]').hover();
 const mainHighlight=await page.locator('#homeList .home-input-active').evaluate(node=>{const style=getComputedStyle(node),bar=getComputedStyle(node,'::before');return {background:style.backgroundColor,color:style.color,bar:bar.backgroundColor,width:bar.width,radius:style.borderRadius};});
 for(const route of ['online-menu','lan']){
  await page.evaluate(route=>nav(route,false),route);const screen=route==='lan'?'#scr-lan':'#scr-online-menu',actions=page.locator(screen+' .connection-main-action');
  await actions.first().hover();await actions.last().hover();
  assert.equal(await page.locator(screen+' .connection-input-active').count(),1,'Pointer owns exactly one highlight');
  const highlight=await actions.last().evaluate(node=>{const style=getComputedStyle(node),bar=getComputedStyle(node,'::before');return {background:style.backgroundColor,color:style.color,bar:bar.backgroundColor,width:bar.width,radius:style.borderRadius};});
  assert.deepEqual({width:highlight.width,radius:highlight.radius},{width:mainHighlight.width,radius:mainHighlight.radius},'Connection actions retain the main-menu highlight geometry');assert.equal(highlight.background,'rgb(2, 51, 117)','ITKAN navy highlights connection actions');assert.equal(highlight.bar,'rgb(26, 167, 247)','ITKAN blue marks connection selection');
  await actions.first().focus();await page.keyboard.press('Tab');
  assert.equal(await page.locator(screen+' .connection-input-active').count(),1,'Navigation replaces pointer selection');
 }
 await page.evaluate(()=>nav('online-menu',false));assert.equal(await page.locator('#roomBrowserRefresh').textContent(),'');assert.equal(await page.locator('#roomBrowserRefresh svg').count(),1);assert.equal(await page.locator('#roomBrowserRefresh').getAttribute('aria-label'),'Refresh rooms');
 // Fourth-letter submission still uses the original join dispatch, once per attempt.
 await page.evaluate(()=>{window.__polishJoinCalls=[];window.__polishRealJoin=netJoin;netJoin=code=>__polishJoinCalls.push(code);});
 for(const [route,input] of [['online-menu','netCodeIn'],['lan','lanCode']]){await page.evaluate(route=>nav(route,false),route);await page.locator('#'+input).fill('abcd');assert.equal(await page.evaluate(()=>__polishJoinCalls.length),route==='lan'?2:1,'Fourth user-entered letter joins automatically');await page.locator('#'+input).evaluate(input=>input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));assert.equal(await page.evaluate(()=>__polishJoinCalls.length),route==='lan'?2:1,'Enter after auto-submit never duplicates a join');}
 assert.deepEqual(await page.evaluate(()=>__polishJoinCalls),['ABCD','ABCD']);await page.evaluate(()=>{netJoin=__polishRealJoin;nav('home',false);openSettings();});
 for(const selector of ['.settings-window','.sx-card','.sx-cyc','.sx-txt','.settings-heading>.sx-act']){
  const borders=await page.locator('#drawer '+selector).first().evaluate(node=>{const style=getComputedStyle(node);return [style.borderTopWidth,style.borderRightWidth,style.borderBottomWidth,style.borderLeftWidth];});assert.deepEqual(borders,['0px','0px','0px','0px'],'Settings uses shades instead of outlines '+selector);
 }
 await capture('settings-shades');await page.evaluate(()=>closeSettings());
 await page.emulateMedia({reducedMotion:'no-preference'});const navigationMs=[];
 for(const route of ['leader','replays','settings']){
  await page.evaluate(()=>nav('home',false));const origin=await box('.home-menu');
  navigationMs.push(await page.evaluate(route=>{const start=performance.now();nav(route);return performance.now()-start;},route));
  const morph=page.locator('#panelMorph');assert.equal(await morph.count(),1,'Actual card expands into '+route);
  const endpoints=await morph.evaluate(node=>({from:JSON.parse(node.dataset.from),to:JSON.parse(node.dataset.to),frames:node.getAnimations().flatMap(animation=>animation.effect.getKeyframes())}));
  assert.ok(Math.abs(endpoints.from.left-origin.x)<1&&Math.abs(endpoints.from.width-origin.width)<1,'Expansion starts at the actual home card '+route);
  assert.ok(endpoints.to.width>endpoints.from.width&&endpoints.to.height>endpoints.from.height,'Destination grows in both dimensions '+route);assert.ok(endpoints.frames.length>=2,'Browser runs a geometry animation');
  await page.waitForTimeout(96);await capture(route+'-expanding');await page.waitForTimeout(400);
  assert.equal(await morph.count(),0,'Completed expansion cleans its proxy');
  await page.evaluate(route=>route==='settings'?closeSettings():nav('back'),route);assert.equal(await morph.count(),1,'Returning contracts the panel '+route);
  const returning=await morph.evaluate(node=>({from:JSON.parse(node.dataset.from),to:JSON.parse(node.dataset.to)}));assert.ok(returning.from.width>returning.to.width,'Return reverses expansion '+route);
  await page.waitForTimeout(400);assert.equal(await morph.count(),0);
 }
 await page.evaluate(()=>{nav('leader');nav('back');nav('replays');nav('back');openSettings();closeSettings();});await page.waitForTimeout(500);assert.equal(await page.locator('#panelMorph').count(),0,'Interrupted transitions clean up');assert.equal(await page.evaluate(()=>mScreen),'home');
 await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>nav('leader'));assert.equal(await page.locator('#panelMorph').count(),0,'Reduced motion is immediate');await page.evaluate(()=>nav('back'));
 const ids=await page.evaluate(()=>[...document.querySelectorAll('[id]')].map(node=>node.id));assert.equal(ids.length,new Set(ids).size);assert.deepEqual(errors,[]);
 console.log('MENU POLISH VERIFIED: 6 card layouts, 3 initialized-loader layout fixtures, code paste/edit/prefill, single exact main-menu highlights, original Enter join dispatch, shade-only Settings, real forward/reverse/interrupted/reduced motion and unique IDs. '+JSON.stringify({navigationMs,meanNavigationMs:navigationMs.reduce((a,b)=>a+b,0)/navigationMs.length}));
}catch(error){
 await page.screenshot({path:path.join(out,'polish-failure.png')}).catch(()=>{});
 const state=await page.evaluate(()=>({screen:mScreen,settings:settingsOpen(),viewport:[innerWidth,innerHeight],cards:['scr-online-menu','scr-lan'].map(id=>{const node=document.getElementById(id);return {id,hidden:node.hidden,rect:node.getBoundingClientRect().toJSON(),background:getComputedStyle(node).backgroundColor,children:[...node.children].map(child=>({class:child.className,rect:child.getBoundingClientRect().toJSON()}))};})})).catch(()=>({}));
 fs.writeFileSync(path.join(out,'polish-failure.json'),JSON.stringify(state,null,2));throw error;
}finally{await browser.close();}
