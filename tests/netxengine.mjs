// Room physics in different browser engines: Chromium, Firefox and WebKit (Safari's engine) run the same two-robot room
// physics from the same start with the same scripted driving (turns, stops, robot-to-robot pushes, floor fuel), as in
// tests/netmathdeterminism.mjs, and every 20 ms frame's full-state checksum must be the same on all of them. With the page's
// own Math functions (src/sim_math.js) they agree; with the browsers' own, Firefox 155 differed from Chrome 157 in sin, cos,
// atan2, exp, log and hypot (2026-11-24). Optional: SKIP where Playwright's Firefox/WebKit are not installed.
//   node tests/netxengine.mjs [dist]
import path from 'node:path';import pw from 'playwright';
import {serveSite} from './support/static-site.mjs';import {otherEngines,LAUNCH} from './support/other-engines.mjs';
const OTHERS=otherEngines();
const site=await serveSite(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),errors=[];
const ENG=['chromium',...OTHERS],browsers={};
for(const e of ENG)browsers[e]=await pw[e].launch(LAUNCH[e]);
const FRAMES=200;
async function run(perturb,eng){
  const page=await browsers[eng].newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errors.push(eng+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
    if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith(site.origin)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(perturb=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',arena:false}));
    if(!perturb)return;
    // Another browser version: results one ulp nearer zero for inputs whose lowest bit is set (about half of them).
    const F=new Float64Array(1),U=new Uint32Array(F.buffer),I=new BigInt64Array(F.buffer),lo=new Uint8Array(new Uint16Array([1]).buffer)[0]===1?0:1;
    const shift=f=>function(...a){F[0]=+a[0];const odd=U[lo]&1,r=f(...a);if(!odd||!r||!Number.isFinite(r))return r;F[0]=r;I[0]-=1n;return F[0];};
    window.__trigShift=1;for(const k of ['sin','cos','exp','log','atan','atan2','tanh','hypot'])Math[k]=shift(Math[k]);},perturb);
  await page.goto(site.origin);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  return page.evaluate(FRAMES=>{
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
    RobotContacts.collide=collide;return {own,shifted,hashes,minGap:+minGap.toFixed(2),turned,pushes,ua:navigator.userAgent.slice(-30),eng:SIM_ENGINE};},FRAMES);}
let ok=false;
try{
  const a=await run(false,'chromium');const bad=[];
  if(!a.own)bad.push('chromium: the page does not use its own deterministic Math functions');
  if(!a.pushes)bad.push('the robots never pushed each other, so their contact code was not tested');
  for(const e of OTHERS){const b=await run(false,e),first=a.hashes.findIndex((h,i)=>h!==b.hashes[i]);
    console.log(JSON.stringify({engine:e,ua:b.ua,simEngine:b.eng,ownMath:b.own,frames:b.hashes.length,firstDifferentFrame:first,robotPushes:b.pushes,headings:b.turned}));
    if(!b.own)bad.push(e+': the page does not use its own deterministic Math functions');
    if(b.hashes.length!==a.hashes.length||first>=0)bad.push(e+': room physics differ from Chromium at frame '+first);}
  for(const x of bad)console.log('FAIL '+x);ok=!bad.length;
}finally{for(const b of Object.values(browsers))await b.close();await site.close();}
console.log('ERRORS',JSON.stringify(errors));
if(ok&&!errors.length)console.log('PASS room physics identical in chromium, '+OTHERS.join(', ')+' over '+FRAMES+' frames');else process.exitCode=1;
