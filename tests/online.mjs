// Online multiplayer end to end: page A hosts, page B joins with the room code (real PeerJS signalling + WebRTC).
// Checks: B appears as a robot on A, B's controls drive that robot, B sees the host's robot, the match clock and fuel,
// and leaving removes B from A.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const arg=process.argv[2]||fileURLToPath(new URL('../dist', import.meta.url));const URL0=/^https?:/.test(arg)?arg:'file://'+path.resolve(arg)+'/index.html';  // a dist folder or a live URL
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
// one browser per driver: a background tab gets its animation frames throttled, which would stall the host
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const browsers=[await launch(),await launch()];let bi=0;
const errs=[];
async function open(cfg){const ctx=await browsers[bi++].newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  // stickCurve linear: this test is about online sync, and its part-stick driving was set up with the linear response
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_set3:1,_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,stickCurve:'linear'},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return page;}   // netcode only: skip WebGL drawing (software GL here)
const A=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'});
const B=await open({robot:'9995',alliance:'blue',station:2,driverName:'Joiner'});
const R={};
await A.evaluate(()=>netHost());
await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);R.code=code;
await B.evaluate(c=>netJoin(c),code);
await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
R.hostSeesJoiner=await A.evaluate(()=>SPLIT.c.length===2&&SPLIT.c[1].name==='Joiner');
// rumble follows your own robot only: the joiner's robot intaking on the host must not shake the host's controller
R.rumble=await A.evaluate(()=>{let n=0;const keep=pad.gp;pad.gp={connected:true,vibrationActuator:{playEffect:()=>{n++;}}};const was=CUR;
  try{useCtx(SPLIT.c[1]);RS.rumbleT=-9;onIntake();const remote=n;useCtx(SPLIT.c[0]);RS.rumbleT=-9;onIntake();return {remote,own:n-remote};}finally{pad.gp=keep;useCtx(was||SPLIT.c[0]);}});
R.joinerSeat=await B.evaluate(()=>[S.alliance,S.station]);           // station 2 was taken by the host -> moved
R.joinerSeesHost=await B.evaluate(()=>{const h=SPLIT.c.find(c=>c.netId===0);return !!h&&h.RP.key==='5829';});
// B leaves the room screen for the field, then backs up toward its wall for a while (forward is the trench, which its raised net can't pass)
R.joinerInLobby=await B.evaluate(()=>menuOpen&&mScreen==='online'&&!document.getElementById('onLobby').hidden);await B.evaluate(()=>document.getElementById('netDrive').click());await A.evaluate(()=>document.getElementById('netDrive').click());
await A.evaluate(()=>{useCtx(SPLIT.c[0]);preloadFuel(8);});   // the host's robot carries fuel while the joiner drives
const x0=await A.evaluate(()=>SPLIT.c[1].player.x);
await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:0.8,rx:0});});await B.waitForTimeout(9000);
// The joiner must draw exactly what the host's robot holds (at least the 8 preloaded). An exact 8 failed once (2026-11-23:
// the joiner drew 9) without telling whether the host held 9 too, so the joiner's count is compared with the host's own.
const hostHeld=await A.evaluate(()=>SPLIT.c[0].RS.hb.length);
await B.waitForFunction(n=>{const c=SPLIT.c.find(x=>x.netId===0);let k=0;for(const o of balls)if(o.st==='held'&&o.own===c.RS)k++;return k===n;},hostHeld,{timeout:3000}).catch(()=>{});
R.hostHeldOnJoiner=await B.evaluate(()=>{const c=SPLIT.c.find(x=>x.netId===0),P=c.player,im=ballMesh.instanceMatrix.array;let n=0,worst=0;balls.forEach((o,i)=>{if(o.st==='held'&&o.own===c.RS){n++;worst=Math.max(worst,Math.hypot(im[i*16+12]+L/2-P.x,W/2-im[i*16+14]-P.y));}});return {n,worst:+worst.toFixed(2),net:c.RS.hb.length};});R.hostHeldOnJoiner.host=hostHeld;
await B.evaluate(()=>{window.__ap=null;});await B.waitForTimeout(800);
const x1=await A.evaluate(()=>SPLIT.c[1].player.x);R.remoteMoved=+(x1-x0).toFixed(2);
R.joinerOwnPose=await B.evaluate(()=>+player.x.toFixed(2));R.hostPoseOfJoiner=+x1.toFixed(2);
// host starts a match; B follows the clock and the fuel
await A.evaluate(()=>document.getElementById('netMatch').click());await B.waitForTimeout(2500);
R.clientMatch=await B.evaluate(()=>({on:match.on,phase:match.phase,t:+match.t.toFixed(1),balls:balls.length,visible:balls.filter(o=>o.st!=='hub').length}));
// fuel held in a robot is drawn inside that robot on the joiner (own robot predicted ahead, others interpolated), sampled while robots move
R.heldOnJoiner=await B.evaluate(async()=>{let worst=0,own=0,host=0;for(let t=0;t<12;t++){await new Promise(r=>setTimeout(r,150));const im=ballMesh.instanceMatrix.array;
  for(const c of SPLIT.c){const P=c.player;balls.forEach((o,i)=>{if(o.st!=='held'||o.own!==c.RS)return;if(c===SPLIT.c[0])own++;else host++;const wx=im[i*16+12]+L/2,wy=W/2-im[i*16+14];worst=Math.max(worst,Math.hypot(wx-P.x,wy-P.y));});}}
  return {own,host,worst:+worst.toFixed(2)};});
R.hostBalls=await A.evaluate(()=>balls.length);R.remoteIn=await A.evaluate(()=>{const c=SPLIT.c[1];return {age:Math.round(performance.now()-c.inAt),ly:c.netIn.ly};});
await B.evaluate(()=>netLeave());await A.waitForTimeout(2500);
R.hostAfterLeave=await A.evaluate(()=>SPLIT.c.length);
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=R.rumble.remote===0&&R.rumble.own===1&&R.heldOnJoiner.own>0&&R.heldOnJoiner.worst<0.7&&R.hostHeldOnJoiner.n>=8&&R.hostHeldOnJoiner.n===R.hostHeldOnJoiner.host&&R.hostHeldOnJoiner.worst<0.7&&R.joinerInLobby&&R.hostSeesJoiner&&R.joinerSeesHost&&Math.abs(R.remoteMoved)>0.3&&R.clientMatch.on&&R.clientMatch.balls===R.hostBalls&&R.hostAfterLeave===1&&!errs.length;
console.log(ok?'PASS':'FAIL');for(const b of browsers)await b.close();process.exit(ok?0:1);
