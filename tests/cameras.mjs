// Camera views (2026-11-28; FRS and others have them): Onboard (first person), Broadcast and Free join Driver station,
// Overhead and Chase.
// 1. C (or D-pad up) goes through all six in order and back; the View buttons show the one in use.
// 2. Onboard: over the robot, above its top, looking where it faces; the chase flip (V) looks behind it.
// 3. Broadcast: the arena screens' wide shot, from beyond the scoring table side, looking at the middle of the field.
// 4. Free: around the robot and following it; a drag turns it, the wheel (or a pinch) zooms, Shift-drag moves it, a double
//    click puts it back.
// 5. Leaderboard runs stay driver station only: none of the new views counts.
//                                                                              node tests/cameras.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor/',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html';
const errs=[],ck=[],ok=(c,m)=>{if(!c)ck.push(m);};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await b.newPage({viewport:{width:960,height:540}});page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+f});
  if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',autoMode:'off',quality:'low',arena:false,askedName:true}));});
await page.goto(URL0,{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready&&LD.done,null,{timeout:300000});
const R=await page.evaluate(async()=>{startFromMenu('free');closeMenu();paused=true;window.__noDraw=1;const P=player;P.x=4;P.y=3;P.th=0.7;P.vx=P.vy=P.w=0;const out={};
  const settle=()=>{syncBotMesh(player,playerMesh);updateCamera(0.016);camera.updateMatrixWorld();};
  const field=v=>({x:v.x+L/2,y:W/2-v.z,z:v.y});   // fp() back: three's (x, y up, z) to the field's (x, y, z up)
  const dir=()=>{const d=new THREE.Vector3();camera.getWorldDirection(d);return {x:d.x,y:-d.z,z:d.y};};
  // 1. the cycle and the buttons
  setCam('ds');const seen=[];for(let i=0;i<7;i++){seen.push(camMode+':'+(document.getElementById('c-'+camMode)?.getAttribute('aria-pressed')));cycleCam();}
  out.cycle=seen;setCam('ds');
  // Pick each view through the single-player setup before driving.
  openMenu();nav('single');
  out.setup=[...document.querySelectorAll('#spView [data-cam]')].map(button=>{
    button.click();return [button.dataset.cam,camMode,button.getAttribute('aria-pressed')].join(':');
  });
  closeMenu();
  // 2. onboard
  setCam('onboard');look.chaseFront=false;settle();const top=robotTop();let p=field(camera.position),d=dir();
  out.onboard={top:+top.toFixed(2),over:Math.hypot(p.x-P.x,p.y-P.y),above:+(p.z-top).toFixed(2),aim:Math.abs(wrapPi(Math.atan2(d.y,d.x)-P.th)),down:d.z<0};
  chaseFlip();settle();d=dir();out.onboard.flipAim=Math.abs(wrapPi(Math.atan2(d.y,d.x)-P.th-Math.PI));chaseFlip();
  // 3. broadcast
  setCam('broadcast');settle();p=field(camera.position);d=dir();out.broadcast={x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),looksIn:d.y>0&&d.z<0};
  // 4. free
  setCam('free');look.free=null;settle();const F=freeCam(),cv=renderer.domElement,r=cv.getBoundingClientRect(),at=(x,y,o)=>({clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerId:1,pointerType:'mouse',...o});
  const d0=Math.hypot(field(camera.position).x-P.x,field(camera.position).y-P.y);
  const yaw0=F.yaw;cv.dispatchEvent(new PointerEvent('pointerdown',at(300,300,{button:0})));cv.dispatchEvent(new PointerEvent('pointermove',at(400,300)));cv.dispatchEvent(new PointerEvent('pointerup',at(400,300)));
  const turned=Math.abs(freeCam().yaw-yaw0);const dist0=freeCam().dist;cv.dispatchEvent(new WheelEvent('wheel',{deltaY:300,bubbles:true,cancelable:true}));const zoomOut=freeCam().dist/dist0;
  const pinch=new WheelEvent('wheel',{deltaY:-20,ctrlKey:true,bubbles:true,cancelable:true});cv.dispatchEvent(pinch);const pinchIn=freeCam().dist<dist0*zoomOut;
  cv.dispatchEvent(new PointerEvent('pointerdown',at(300,300,{button:0,shiftKey:true})));cv.dispatchEvent(new PointerEvent('pointermove',at(360,330)));cv.dispatchEvent(new PointerEvent('pointerup',at(360,330)));
  const moved=Math.hypot(freeCam().px,freeCam().py);
  cv.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const reset=look.free===null||(freeCam().px===0&&freeCam().yaw===(S.alliance==='red'?Math.PI:0));
  settle();const before=field(camera.position);P.x+=1;P.y+=0.5;settle();const after=field(camera.position);
  out.free={startDist:+d0.toFixed(2),turned:+turned.toFixed(2),zoomOut:+zoomOut.toFixed(2),pinchIn,moved:+moved.toFixed(2),reset,follows:Math.abs(after.x-before.x-1)<0.01&&Math.abs(after.y-before.y-0.5)<0.01,pinchPrevented:pinch.defaultPrevented};
  // 5. ranked
  out.ranked=CAM_ORDER.map(c=>c+':'+rankedView(c));setCam('ds');
  return out;});
console.log(JSON.stringify(R));
ok(R.cycle.join()==='ds:true,top:true,chase:true,onboard:true,broadcast:true,free:true,ds:true','C goes through all six views and back, the button pressed each time ('+R.cycle+')');
ok(R.setup.join()==='ds:ds:true,top:top:true,chase:chase:true,onboard:onboard:true,broadcast:broadcast:true,free:free:true','all six views can be selected in practice setup ('+R.setup+')');
ok(R.onboard.over<0.1&&R.onboard.above>0.05&&R.onboard.aim<0.03&&R.onboard.down,'Onboard: over the robot, above its top, looking where it faces ('+JSON.stringify(R.onboard)+')');
ok(R.onboard.flipAim<0.03,'Onboard flipped looks behind the robot');
ok(R.broadcast.y<-6&&R.broadcast.z>7&&Math.abs(R.broadcast.x-8.27)<0.1&&R.broadcast.looksIn,'Broadcast: beyond the scoring table side, high, looking at the field ('+JSON.stringify(R.broadcast)+')');
ok(R.free.startDist>1&&R.free.turned>0.3&&R.free.zoomOut>1.3&&R.free.pinchIn&&R.free.pinchPrevented&&R.free.moved>0.05&&R.free.reset&&R.free.follows,'Free: drag turns, wheel and pinch zoom, Shift-drag moves, double click resets, it follows the robot ('+JSON.stringify(R.free)+')');
ok(R.ranked.join()==='ds:true,top:false,chase:false,onboard:false,broadcast:false,free:false','only the driver station view counts for the leaderboard');
await b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS camera views: onboard, broadcast and free, in the cycle, controls, not ranked ERRORS []');process.exit(ck.length||errs.length?1:0);
