// 9995 jamming: a full hopper (48 fuel through the intake) shot standing still, spinning, turning slowly, driving and over
// bumps, twice each (fill positions are random). Every load must empty, and the feed must never stall more than 2.5 s
// while 5 or more fuel are inside. The pushout agitates 20-30.5 cm out and turns around when packed fuel stops it (it
// used to agitate to flush and keep pressing on a stall, squeezing the pile until nothing reached the turret feed).
// Unjam: when the feed finds no fuel for 0.5 s while firing, the hopper rollers run backwards for 0.3 s, then it shoots on
// (checked with a forced 1 s jam: it starts on time, fuel on the floor moves forward, then the hopper empties).
//   node tests/jam9995.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,H=RP.hop;window.__noDraw=1;piecesOn=true;spawnBalls();rebuildBallMesh();const out={};
  const run=(sec,fn)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(fn&&i%40===0)fn(i);}};
  const fill=(n,rate)=>{let added=0;const pool=balls.filter(o=>o.st!=='held'&&o.st!=='hub'&&o.st!=='store');window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1);
    let k=0;run(n/rate+1.5,i=>{if(i%Math.round(4000/rate/40*40)===0&&added<n&&RS.held<RP.cap){const o=pool[k++];if(o&&hopAdd(o,(Math.random()-0.5)*0.3))added++;}});return added;};
  const trial=(name,n,shootAp,intakeWhileShoot)=>{P.x=2.5;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();spawnBalls();rebuildBallMesh();
    const got=fill(n,10);const held0=RS.held;let s0=GAME.shotsFired,lastShot=null,gapMax=0,gap5=0,stuckAt=null,shots=0;const pool=balls.filter(o=>o.st!=='held'&&o.st!=='hub'&&o.st!=='store');let k=0;
    window.__ap=()=>{RS.want=!!intakeWhileShoot;RS.shoot=true;return shootAp?shootAp(simTime):{lx:0,ly:0,rx:0};};const t0=simTime;
    run(12,i=>{if(intakeWhileShoot&&i%400===0&&RS.held<RP.cap){const o=pool[k++];if(o)hopAdd(o,(Math.random()-0.5)*0.3);}
      if(GAME.shotsFired>s0){shots+=GAME.shotsFired-s0;s0=GAME.shotsFired;lastShot=simTime;}
      const ref=lastShot??t0+1.5;if(RS.held>=5&&simTime-ref>gap5)gap5=simTime-ref;if(RS.held>0&&simTime-ref>gapMax){gapMax=simTime-ref;if(gapMax>1&&!stuckAt)stuckAt={t:+(simTime-t0).toFixed(2),held:RS.held,push:+RS.push.toFixed(3),pushT:+RS.pushT.toFixed(3),agit:RS.agit,jam:+RS.jam.toFixed(4),feeding:RS.feeding,nearFeed:RS.hb.filter(o=>o.hx<0.1&&Math.hypot(o.hx+0.03,o.hy-0.04)<0.13).map(o=>+o.hz.toFixed(3)),rpmOk:!!(RS.shot&&RS.shot.ready),why:RS.shot&&RS.shot.why,
        balls:RS.hb.map(o=>[+o.hx.toFixed(3),+o.hy.toFixed(3),+o.hz.toFixed(3),+Math.hypot(o.hvx,o.hvy,o.hvz).toFixed(2)]).sort((a,b)=>a[0]-b[0]).slice(0,10)};}});
    out[name]={filled:got,shots,left:RS.held,unjams:RS.unjams,gapMax:+gapMax.toFixed(2),gap5:+gap5.toFixed(2),stuck:stuckAt?{t:stuckAt.t,held:stuckAt.held,push:stuckAt.push,pushT:stuckAt.pushT,agit:stuckAt.agit,jam:stuckAt.jam,feeding:stuckAt.feeding,nearFeed:stuckAt.nearFeed}:null};};
  for(const tag of ['a','b']){
  trial(tag+'_still',48);
  trial(tag+'_drive',48,t=>({lx:0.4*Math.sin(t*1.5),ly:0.4*Math.cos(t*1.5),rx:0.3}));
  trial(tag+'_spin',48,t=>({lx:0,ly:0,rx:0.8}));
  trial(tag+'_spinslow',48,t=>({lx:0,ly:0,rx:0.4}));
  trial(tag+'_bumpy',48,t=>({lx:0,ly:-0.6*Math.sign(Math.sin(t*1.2)),rx:0}));}
  // unjam: the feed finds nothing for 1 s (forced) with 16 fuel inside. After 0.5 s the rollers run backwards for 0.3 s
  // (fuel on the floor moves forward, away from the feed), then it goes back to shooting and empties the hopper
  {P.x=2.5;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();spawnBalls();rebuildBallMesh();preloadFuel(16);
    const orig=window.hopPickFeed;let block=true;window.hopPickFeed=()=>block?null:orig();window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
    const s0=GAME.shotsFired,held0=RS.held;let tStart=null,tEnd=null,fwd=0,back=0,n=0,t0=null;
    for(let i=0;i<4000*3;i++){__sim.step();if(t0===null&&RS.firing)t0=simTime;if(t0!==null&&simTime-t0>1.0)break;if(RS.unjam>0){if(tStart===null)tStart=simTime-t0;tEnd=simTime-t0;if(i%20===0)for(const o of RS.hb)if(o.hz<0.2+BALL_R+0.03&&o.hx>0.08){n++;if(o.hvx>0.05)fwd++;else if(o.hvx<-0.05)back++;}}}
    block=false;window.hopPickFeed=orig;const shotDuring=GAME.shotsFired-s0;run(4);
    out.forced={held0,unjams:RS.unjams,start:tStart===null?null:+tStart.toFixed(2),len:tStart===null?null:+(tEnd-tStart).toFixed(2),fwdShare:n?+(fwd/n).toFixed(2):0,backShare:n?+(back/n).toFixed(2):0,shotDuring,left:RS.held};}
  window.__ap=null;return out;});
for(const [k,v] of Object.entries(R))console.log(k.padEnd(12),JSON.stringify(v));
const F=R.forced;delete R.forced;console.log('forced'.padEnd(12),JSON.stringify(F));
const ok=Object.values(R).every(v=>v.filled===48&&v.left===0&&v.gap5<=2.5)&&F.unjams>=1&&F.start>=0.45&&F.start<=0.6&&F.len>=0.25&&F.len<=0.35&&F.fwdShare>=0.5&&F.shotDuring===0&&F.left===0&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
