// 9995 hopper flow (the routing drawn by the team): fuel runs straight back on the floor rollers, then along the back wall
// to the turret feed at the corner beside the blue plate. The plate (sloped, under the turret) is solid: no fuel inside it,
// and the turret only takes fuel from the back-wall corner, never from over or under the plate. Fire rate: fuel shot,
// first to last shot, averages 12 per second from six full hoppers (as much as it carries, fed in via hopAdd, six loads pooled: 11.4 to 13.0).
// The default seed reproduces a rear-lane jam in the earlier build.   node tests/feed9995.mjs <dist> [seed] [phase]
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FMAP.top&&LD.done,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const seed=Number(process.argv[3]??3954888869),phase=Number(process.argv[4]??0);
const R=await page.evaluate(({seed,phase})=>{closeMenu();paused=true;tick=phase;simTime=phase/4000;simSeed=seed>>>0;CDOWN.t=0;spawnPlayer();let random=seed;Math.random=()=>((random=Math.imul(random,1664525)+1013904223|0)>>>0)/4294967296;const P=player,H=RP.hop,Rp=H.ramp;window.__noDraw=1;piecesOn=true;spawnBalls();rebuildBallMesh();
  const run=(sec,fn)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(fn&&i%40===0)fn(i);}};
  // depth of a fuel inside the plate solid (below its plane and beyond its diagonal edge), independent of hopRamp
  const inPlate=o=>{const d1=(o.hz-(Rp.z0+Rp.k*(o.hx-Rp.x0)))/Math.hypot(1,Rp.k),d2=(o.hx+Rp.c-o.hy)/Math.SQRT2;return d1<0&&d2<0?Math.min(-d1,-d2)+BALL_R:Math.max(0,BALL_R-Math.max(d1,d2,Math.hypot(Math.max(d1,0),Math.max(d2,0))));};
  const orig=window.hopPickFeed,fed=[];window.hopPickFeed=function(){const o=orig();if(o)fed.push([o.hx,o.hy]);return o;};
  const cases=[],rates=[];let worst=0,shotAll=0,loaded=0;
  for(let k=0;k<6;k++){P.x=2.5;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};for(let i=0;i<2000;i++)__sim.step();hopClear();spawnBalls();rebuildBallMesh();
    {const pool=balls.filter(o=>o.st!=='held'&&o.st!=='hub'&&o.st!=='store');let added=0,q=0;window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1);
     run(RP.cap/10+2.5,i=>{if(i%400===0&&added<RP.cap&&RS.held<RP.cap){const o=pool[q++];if(o&&hopAdd(o,(Math.random()-0.5)*0.3))added++;}});}
    const load=RS.held;loaded+=load;const t=[];let s0=GAME.shotsFired;window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
    for(let i=0;i<4000*12;i++){__sim.step();while(GAME.shotsFired>s0){t.push(simTime);s0++;}if(i%40===0&&i>400)for(const o of RS.hb)worst=Math.max(worst,inPlate(o));}
    cases.push({load,shot:t.length,left:RS.held,why:RS.shot.why,ready:RS.shot.ready,feeding:RS.feeding,rollers:RS.rollersOn,phase:tick%80,lane:RS.laneT?.slice(),feedQ:RS.feedQ.length,intakeQ:RS.intakeQ.length,pos:[P.x,P.y,P.th],push:RS.push,agit:RS.agit,balls:RS.held?RS.hb.map(o=>[o.hx,o.hy,o.hz,o.hvx,o.hvy,o.hvz]):[]});shotAll+=t.length;rates.push([t.length-1,t[t.length-1]-t[0]]);}
  window.hopPickFeed=orig;window.__ap=null;
  const n=rates.reduce((a,r)=>a+r[0],0),T=rates.reduce((a,r)=>a+r[1],0);
  return {cap:RP.cap,cases,loaded,shot:shotAll,bps:+(n/T).toFixed(2),each:rates.map(r=>+(r[0]/r[1]).toFixed(2)),plateCm:+(worst*100).toFixed(1),
    fedX:[Math.min(...fed.map(f=>f[0])),Math.max(...fed.map(f=>f[0]))].map(v=>+v.toFixed(3)),fedY:[Math.min(...fed.map(f=>f[1])),Math.max(...fed.map(f=>f[1]))].map(v=>+v.toFixed(3)),
    fedOffPath:fed.filter(f=>f[0]>H.x0+BALL_R+0.035||f[1]>f[0]+Rp.c-BALL_R*Math.SQRT2+0.01).length,backWall:H.x0+BALL_R};},{seed,phase});
console.log(JSON.stringify({seed,phase,...R}));
// every fuel shot (none lost or left; a loose one that rolls in is shot too), none sinks more than 1.5 cm into the plate, all fed from the back-wall corner, 12 per second
const ok=R.shot>=R.loaded&&R.shot<=R.loaded+3&&R.cases.every(c=>c.left===0)&&R.plateCm<=1.5&&R.fedOffPath===0&&R.cap>=48&&R.loaded===6*R.cap&&R.bps>=11.4&&R.bps<=13.0&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
