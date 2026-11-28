// Controller buttons can be changed (Settings → Controller, 2026-11-28; FRS lets you rebind everything). A stand-in for
// navigator.getGamepads gives the page a controller in the browser's standard layout whose buttons this test presses.
// 1. The defaults are as before: RT shoots, LT runs the intake, A holds the X-brake, D-pad ↑ changes the camera.
// 2. Clicking a control's button in Settings waits for a controller button; pressing RB binds Shoot to RB, and Outtake,
//    which had RB, takes RT. In play RB now shoots and RT outtakes; the setting is kept (saved).
// 3. A one-press action too: Change camera on Y (Hide UI, which had Y, takes D-pad ↑).
// 4. Flip A / B and X / Y still works on top of the buttons (the X-brake on A is the physical B).
// 5. The controls card (H) lists the current buttons; Reset to defaults puts everything back.
// 6. Splitscreen player 1's controller uses the same buttons.
//                                                                              node tests/padbind.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor/',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await b.newPage({viewport:{width:1280,height:720}});page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
  if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',autoMode:'off',quality:'low',arena:false,p2:{robot:'9995'}}));
  const P={id:'Test controller (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  window.__pad=P;window.__press=(i,on)=>{P.buttons[i]={pressed:on,value:on?1:0};};Object.defineProperty(Navigator.prototype,'getGamepads',{value:()=>[P]});});
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();paused=true;window.__noDraw=1;const out={};
  const tap=(i,fn)=>{__press(i,true);pollInput(0.02);const r=fn?fn():null;__press(i,false);pollInput(0.02);return r;};
  const hold=i=>tap(i,()=>({shoot:RS.shoot,want:RS.want,eject:RS.eject,brake:stick.a}));
  let cams=0;const cc=window.cycleCam,tu=window.toggleUI;window.cycleCam=()=>{cams++;};let uis=0;window.toggleUI=()=>{uis++;};
  try{pollInput(0.02);
    out.defaults={rt:hold(7),lt:hold(6),a:hold(0)};cams=0;tap(12);out.defaults.dpadUpCams=cams;
    // 2. rebind Shoot to RB in Settings
    openSettings('controller');const btn=a=>document.querySelector('.sx-pad[data-pad="'+a+'"]');out.shootLabel=btn('shoot')?.textContent;btn('shoot').click();out.waiting=btn('shoot')?.textContent;
    tap(5);out.after={shoot:btn('shoot')?.textContent,eject:btn('eject')?.textContent,keys:JSON.parse(localStorage.getItem('drivetrainer5829')).padKeys};
    // 3. Change camera on Y
    btn('view').click();tap(3);out.view={view:btn('view')?.textContent,hideUI:btn('hideUI')?.textContent};closeSettings();
    out.play={rb:hold(5),rt:hold(7)};cams=0;uis=0;tap(3);out.play.yCams=cams;tap(12);out.play.dpadUpUis=uis;
    // 4. flip A/B and X/Y: the brake (A) is the physical B
    S.padFlip=true;out.flip={physB:hold(1).brake,physA:hold(0).brake};S.padFlip=false;
    // 5. the controls card lists the buttons
    padHelp();const help=document.getElementById('helpPad').textContent;out.help={rbShoot:/RBShoot/.test(help),yCamera:/YChange camera/.test(help)};
    // splitscreen player 1, same buttons (checked before the reset)
    out.split=null;
    openSettings('controller');document.getElementById('s-_padReset')?document.getElementById('s-_padReset').click():[...document.querySelectorAll('.sx-act')].find(x=>x.textContent==='Reset to defaults').click();
    out.reset={keys:S.padKeys===undefined,shootLabel:btn('shoot')?.textContent,rt:null};closeSettings();out.reset.rt=hold(7).shoot;
  }finally{window.cycleCam=cc;window.toggleUI=tu;}
  return out;});
console.log(JSON.stringify(R));
ok(R.defaults.rt.shoot&&R.defaults.lt.want&&R.defaults.a.brake&&R.defaults.dpadUpCams===1,'defaults as before: RT shoots, LT intakes, A brakes, D-pad up changes the camera');
ok(R.shootLabel==='RT'&&/Press a controller button/.test(R.waiting),'Settings shows Shoot on RT and waits for a button ('+R.waiting+')');
ok(R.after.shoot==='RB'&&R.after.eject==='RT'&&R.after.keys&&R.after.keys.shoot===5&&R.after.keys.eject===7,'RB binds Shoot, Outtake takes RT, and it is saved ('+JSON.stringify(R.after)+')');
ok(R.play.rb.shoot&&!R.play.rb.eject&&R.play.rt.eject&&!R.play.rt.shoot,'in play RB shoots and RT outtakes');
ok(R.view.view==='Y'&&R.view.hideUI==='D-pad ↑'&&R.play.yCams===1&&R.play.dpadUpUis===1,'Change camera on Y, Hide UI on D-pad up ('+JSON.stringify(R.view)+')');
ok(R.flip.physB&&!R.flip.physA,'Flip A / B still applies (the brake is on the physical B)');
ok(R.help.rbShoot&&R.help.yCamera,'the controls card lists the current buttons');
ok(R.reset.keys&&R.reset.shootLabel==='RT'&&R.reset.rt,'Reset to defaults puts RT back on Shoot');
// 6. splitscreen
const SP=await page.evaluate(async()=>{S.padKeys={...PADDEF,shoot:5,eject:7};saveS();S.p2={...(S.p2||{}),robot:'9995'};startSplit('free');
  for(let i=0;i<300&&!(SPLIT&&SPLIT.c.length===2&&SPLIT.c[1].RP);i++)await new Promise(r=>setTimeout(r,100));
  if(!SPLIT)return null;paused=true;const c=SPLIT.c[0];SPLIT.c[0].S.splitInput='kbpad';
  // P1 on the keyboard, P2 on this controller: P2's settings are its own, so give it the same buttons
  const c2=SPLIT.c[1];c2.S.padKeys={...PADDEF,shoot:5,eject:7};
  const run=()=>{useCtx(c2);pollSplit(c2,0.02);const r={shoot:c2.RS.shoot,eject:c2.RS.eject};useCtx(SPLIT.c[0]);return r;};
  __press(5,true);const rb=run();__press(5,false);run();__press(7,true);const rt=run();__press(7,false);run();endSplit();delete S.padKeys;saveS();return {rb,rt};});
console.log('splitscreen',JSON.stringify(SP));
ok(SP&&SP.rb.shoot&&!SP.rb.eject&&SP.rt.eject&&!SP.rt.shoot,'splitscreen: the controller player\'s buttons follow their settings ('+JSON.stringify(SP)+')');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS controller buttons: defaults, rebinding with swaps, flip, controls card, reset, splitscreen ERRORS []');process.exit(ck.length||errs.length?1:0);
