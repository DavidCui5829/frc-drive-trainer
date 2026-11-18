// Mouse buttons as keybinds (keyboard players): rebinding takes a mouse button like a key, a bound button is held like a
// key while driving (shoot, intake) and fires one-press actions (view), a bound right click opens no browser menu, a left
// click on the waiting button still cancels, and the interface still takes clicks.   node tests/mousebinds.mjs [dist]
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errors=[],R={};
try{const page=await b.newPage({viewport:{width:1100,height:700}});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'drive'}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 const bind=async(act,btn)=>{await page.evaluate(()=>{if(!settingsOpen())openSettings('keyboard');else{setTab='keyboard';buildSettings();}});await page.click(`.sx-key[data-act="${act}"]`);
   if(typeof btn==='number')await page.evaluate(n=>{document.getElementById('setBody').dispatchEvent(new MouseEvent('mousedown',{button:n,bubbles:true,cancelable:true}));},btn);
   else await page.mouse.click(300,400,{button:btn});
   return page.evaluate(a=>({code:(S.keys||{})[a],label:document.querySelector(`.sx-key[data-act="${a}"]`).textContent,waiting:!!rebindA}),act);};
 R.shoot=await bind('shoot','right');R.intake=await bind('intake','middle');R.view=await bind('view',3);
 // a left click on the waiting button cancels (nothing bound to left click)
 await page.click('.sx-key[data-act="eject"]');await page.click('.sx-key[data-act="eject"]');R.cancel=await page.evaluate(()=>({eject:(S.keys||{}).eject||KEYDEF.eject,waiting:!!rebindA}));
 R.hints=await page.evaluate(()=>document.getElementById('hintKeys').textContent.slice(0,120));
 await page.evaluate(()=>{closeSettings();startFromMenu('free');});await page.waitForTimeout(300);
 const box=await page.evaluate(()=>{const r=renderer.domElement.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
 await page.mouse.move(box.x,box.y);
 const st=()=>page.evaluate(()=>({shoot:kShoot(),intake:kIntake(),cam:camMode}));
 R.idle=await st();await page.mouse.down({button:'right'});R.rightDown=await st();
 R.menuPrevented=await page.evaluate(([x,y])=>{const e=new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true,clientX:x,clientY:y});renderer.domElement.dispatchEvent(e);return e.defaultPrevented;},[box.x,box.y]);
 await page.mouse.up({button:'right'});R.rightUp=await st();
 await page.mouse.down({button:'middle'});R.midDown=await st();await page.mouse.up({button:'middle'});R.midUp=await st();
 const cam0=(await st()).cam;await page.evaluate(([x,y])=>{renderer.domElement.dispatchEvent(new MouseEvent('mousedown',{button:3,bubbles:true,cancelable:true,clientX:x,clientY:y}));renderer.domElement.dispatchEvent(new MouseEvent('mouseup',{button:3,bubbles:true,cancelable:true,clientX:x,clientY:y}));},[box.x,box.y]);
 R.viewChanged={from:cam0,to:(await st()).cam};
 // Exercise consecutive gestures in one browser task so a slow test runner can't wait out a stale capture.
 R.afterRebind=await page.evaluate(()=>{
   const press=(target,type,button,detail=0)=>{
     const e=new MouseEvent(type,{button,detail,bubbles:true,cancelable:true});
     target.dispatchEvent(e);
     return e.defaultPrevented;
   };
   openSettings('keyboard');
   document.querySelector('.sx-key[data-act="shoot"]').click();
   const drawer=document.getElementById('drawer');
   press(drawer,'mousedown',2);
   const bindingReleasePrevented=press(drawer,'mouseup',2);
   const bindingMenuPrevented=press(drawer,'contextmenu',2);
   const bindingAuxClickPrevented=press(drawer,'auxclick',2,1);
   const tab=document.querySelector('#setTabs [data-tab="general"]');
   press(tab,'mousedown',0);
   press(tab,'mouseup',0);
   press(tab,'click',0,1);
   const tabOpened=setTab==='general';
   closeSettings();
   const canvas=renderer.domElement;
   press(canvas,'mousedown',2);
   const shootHeld=kShoot();
   press(canvas,'mouseup',2);
   const shootReleased=!kShoot();
   openSettings('keyboard');
   document.querySelector('.sx-key[data-act="eject"]').click();
   press(drawer,'mousedown',0);
   const bindingClickPrevented=press(tab,'click',0,1);
   tab.click();
   const keyboardActivation=setTab==='general';
   closeSettings();
   return {bindingReleasePrevented,bindingMenuPrevented,bindingAuxClickPrevented,tabOpened,shootHeld,shootReleased,bindingClickPrevented,keyboardActivation};
 });
 // the menu still takes ordinary clicks, and a bound button over it does nothing in the game
 await page.evaluate(()=>openMenu());await page.waitForTimeout(200);await page.mouse.down({button:'right'});R.overMenu=await st();await page.mouse.up({button:'right'});
 console.log(JSON.stringify(R));
}finally{await b.close();}
const ok=R.shoot.code==='Mouse2'&&R.shoot.label==='Right click'&&!R.shoot.waiting&&R.intake.code==='Mouse1'&&R.intake.label==='Middle click'&&R.view.code==='Mouse3'&&R.view.label==='Mouse back'&&R.cancel.eject==='KeyO'&&!R.cancel.waiting&&/Right click/.test(R.hints)&&
  !R.idle.shoot&&R.rightDown.shoot&&!R.rightUp.shoot&&R.menuPrevented&&R.midDown.intake&&!R.midUp.intake&&R.viewChanged.from!==R.viewChanged.to&&Object.values(R.afterRebind).every(Boolean)&&!R.overMenu.shoot&&!errors.length;
console.log('ERRORS',JSON.stringify(errors));console.log(ok?'PASS mouse buttons as keybinds':'FAIL');process.exit(ok?0:1);
