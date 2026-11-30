// Room physics must not depend on the browser's own Math functions. Chrome 153 and Chrome 157 round some cosines differently,
// and V8 12.4 computes exp, log, atan, atan2 and tanh otherwise than both, so pages on different Chrome versions drifted apart
// until the page brought its own deterministic functions (src/sim_math.js, found 2026-11-23 with tests/rbtrace.mjs).
// Two pages run the same two-robot room physics from the same start with the same scripted driving (turns, stops, a
// robot-to-robot hit, floor fuel). On the second page the browser's sin, cos, exp, log, atan, atan2, tanh and hypot are
// changed before the page loads: about half of their results are one unit in the last place nearer zero, as a different
// browser version could round them. Every 20 ms frame's full-state checksum must be the same on both pages. (With only
// sin and cos the page's own, atan2 and hypot changed the physics from the first frame; before that, sin and cos did.)
// The imported-shooter calibration worker must use the same functions, and calibrate exactly as the page itself would.
//   node tests/netmathdeterminism.mjs [dist]
import path from 'node:path';import {chromium} from 'playwright';
import {serveSite} from './support/static-site.mjs';
const site=await serveSite(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const FRAMES=200;
async function run(perturb){
  const page=await browser.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
    if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith(site.origin)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(perturb=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',arena:false}));
    if(!perturb)return;
    // Another browser version: results one ulp nearer zero for inputs whose lowest bit is set (about half of them).
    const F=new Float64Array(1),U=new Uint32Array(F.buffer),I=new BigInt64Array(F.buffer),lo=new Uint8Array(new Uint16Array([1]).buffer)[0]===1?0:1;
    const shift=f=>function(...a){F[0]=+a[0];const odd=U[lo]&1,r=f(...a);if(!odd||!r||!Number.isFinite(r))return r;F[0]=r;I[0]-=1n;return F[0];};
    window.__trigShift=1;for(const k of ['sin','cos','exp','log','atan','atan2','tanh','hypot'])Math[k]=shift(Math[k]);},perturb);
  await page.goto(site.origin);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  const out=await page.evaluate(FRAMES=>{
    const names=['sin','cos','exp','log','atan','atan2','tanh','hypot'],own=typeof SimMath==='object'&&names.every(k=>Math[k]===SimMath[k]),
      nat=typeof SimMath==='object'&&SimMath.native||{},shifted=names.every(k=>nat[k]&&SimMath[k]&&[0.3,1.1,2.9,0.7,0.05,4.4,2.2,7.1].some(x=>nat[k](x,0.6)!==SimMath[k](x,0.6)));
    netBegin('host');closeMenu();paused=true;CDOWN.t=0;simSeed=0x2545f491;
    const B=netAddCtx({robot:'5829',name:'Second driver',alliance:'blue',station:2,auto:'off'},7);if(!B)throw Error('Second robot did not load');
    B.remote=false;const contexts=SPLIT.c;
    balls=[];for(const [i,c]of contexts.entries())netInCtx(c,()=>{spawnPlayer();resetMech();Object.assign(player,{x:3.1,y:3.2+i*0.92,th:i?-2.4:0.6,vx:0,vy:0,w:0});});
    for(let i=0;i<12;i++)balls.push({st:'floor',x:3.6+(i%4)*.21,y:3.3+Math.floor(i/4)*.23,z:BALL_R,vx:0,vy:0,vz:0,m:BALL_M,w:0,q:new THREE.Quaternion()});rebuildBallMesh();
    // Scripted sticks at the real 20 ms polling points: driving and turning at many headings, stops, and the robots meet.
    const moves=[[{lx:-.7},{ly:-.9,rx:.5},{lx:.8,rx:-.7},{ly:.7},{rx:.9},{lx:-.6,ly:-.6},{},{ly:-.8,rx:-.3},{lx:.5,ly:.5,rx:.6}],
      [{lx:.7},{rx:-.8},{ly:.6,lx:.4},{},{ly:-.7,rx:.4},{lx:-.5},{rx:.7,ly:.3},{ly:.9}]],origin=simTime;
    pollInput=()=>{const t=simTime-origin,i=CUR.netId===7?1:0,m=moves[i][Math.floor(t/.35)%moves[i].length];Object.assign(stick,{lx:m.lx||0,ly:m.ly||0,rx:m.rx||0,a:false,b:false});RS.want=false;RS.shoot=false;RS.eject=false;RS.retract=false;};
    // Count robot-to-robot pushes (the contact solver's impulses); the physics is unchanged.
    const collide=RobotContacts.collide;let pushes=0;RobotContacts.collide=(a,b,o)=>{const j=collide(a,b,o);if(j>0)pushes++;return j;};
    // as a room does when its session starts: the robots' immutable data (profiles, CAD and part contact fields) and model
    // nodes are references, not state (the built-in robots' part contacts, 2026-11-30, hold their model's nodes)
    simConfigureReferences(false);
    const hashes=[];let minGap=9;
    for(let f=0;f<FRAMES;f++){for(let i=0;i<80;i++)step();hashes.push(NetState.checksum(simSave()));
      minGap=Math.min(minGap,Math.hypot(contexts[0].player.x-contexts[1].player.x,contexts[0].player.y-contexts[1].player.y));}
    const turned=contexts.map(c=>+c.player.th.toFixed(2));
    RobotContacts.collide=collide;return {own,shifted,hashes,minGap:+minGap.toFixed(2),turned,pushes};},FRAMES);
  // The imported-shooter calibration worker computes hood limits that every page in a room derives for itself (and compares
  // in the room's robot fingerprint), so it must use these functions too: a probe worker built from its code reports its
  // Math, and its calibration must equal this page's own.
  if(!perturb)out.worker=await page.evaluate(async()=>{const blobs=[],make=URL.createObjectURL,x=-0.04804411204531789,params=[{k:.06,lift:.7},1.1,1.409,22.8,.7,4.5];
    if(SHOTCALIB.worker){SHOTCALIB.worker.terminate();SHOTCALIB.worker=null;}URL.createObjectURL=function(b){if(b instanceof Blob)blobs.push(b);return make.apply(this,arguments);};
    let result;try{result=await shotCalibration('netmath-probe',params).promise;}finally{URL.createObjectURL=make;}
    const code=(await Promise.all(blobs.map(b=>b.text()))).find(t=>t.includes('calibrateImportedShooter'));if(!code)return {error:'no worker code'};
    const probe=new Worker(make(new Blob([code+"\nonmessage=()=>postMessage({own:typeof SimMath==='object'&&['sin','cos','exp','log','atan','atan2','tanh','hypot'].every(k=>Math[k]===SimMath[k]),cos:Math.cos("+x+")});"],{type:'application/javascript'})));
    const seen=await new Promise(ok=>{probe.onmessage=e=>ok(e.data);probe.onerror=e=>{e.preventDefault();ok({own:false,error:e.message});};probe.postMessage(0);});probe.terminate();
    const mine=calibrateImportedShooter({...params[0]},...params.slice(1));
    return {own:seen.own,cos:seen.cos===SimMath.cos(x),browserCosDiffers:SimMath.native.cos(x)!==SimMath.cos(x),result,same:JSON.stringify(result)===JSON.stringify(mine),error:seen.error};});
  return out;}
let ok=false;
try{
  const a=await run(false),b=await run(true);
  const first=a.hashes.findIndex((h,i)=>h!==b.hashes[i]);
  console.log(JSON.stringify({ownTrig:[a.own,b.own],browserTrigChanged:b.shifted,frames:a.hashes.length,firstDifferentFrame:first,closestRobotsM:a.minGap,robotPushes:a.pushes,headings:a.turned}));
  console.log('calibration worker '+JSON.stringify(a.worker));
  if(!a.own||!b.own)console.log('FAIL the page does not use its own deterministic Math functions');
  else if(!b.shifted)console.log('FAIL the changed browser functions were not in effect, so the test proves nothing');
  else if(first>=0)console.log('FAIL room physics differ at frame '+first+' when the browser rounds its Math functions differently');
  else if(!a.pushes)console.log('FAIL the robots never pushed each other, so their contact code was not tested');
  else if(!a.worker?.own||!a.worker.cos)console.log('FAIL the shooter calibration worker does not use the page\'s Math functions');
  else if(!a.worker.same)console.log('FAIL the shooter calibration worker\'s hood limits differ from the page\'s own calculation');
  else ok=true;
}finally{await browser.close();await site.close();}
console.log('ERRORS',JSON.stringify(errors));
if(ok&&!errors.length)console.log('PASS room physics identical over '+FRAMES+' frames with the browser\'s Math functions rounded differently; the shooter calibration worker uses the page\'s');else process.exitCode=1;
