// 9995 turret wrap: holding RT while the robot keeps turning one way drives the turret into its cable limit, and it
// unwinds the long way (up to a full turn). It must hold fire while it wraps (no fuel sprayed on the way round), then
// line up and shoot again. Wrapping is worked out here from the turret's own angles and limits, independently of the sim's
// flag. At most one fuel already in the feeder may leave as a wrap starts.   node tests/turretwrap.mjs <dist>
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
const R=await page.evaluate(()=>{const P=player,T=RP.turret;window.__noDraw=1;piecesOn=false;spawnBalls();rebuildBallMesh();const out={};
  const wrapping=()=>{let best=null;for(const k of [-2,-1,0,1]){const a=RS.turretT+k*TAU;if(a>=T.min&&a<=T.max&&(best===null||Math.abs(a-RS.turret)<Math.abs(best-RS.turret)))best=a;}
    return best!==null&&Math.abs(best-RS.turret)-Math.abs(wrapPi(best-RS.turret))>0.05;};
  for(const dirn of [1,-1]){P.x=2.4;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};for(let i=0;i<4000;i++)__sim.step();
    let wraps=0,inWrap=false,shotsWrap=0,shotsWrapNow=0,shotsAfter=0,worstWrap=0,s0=GAME.shotsFired,maxSprayDeg=0;
    for(let load=0;load<3;load++){preloadFuel(16);
      window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0.55*dirn};};
      for(let i=0;i<4000*6;i++){__sim.step();if(i%40)continue;const w=wrapping(),fired=GAME.shotsFired-s0;s0=GAME.shotsFired;
        if(w&&!inWrap){wraps++;inWrap=true;shotsWrapNow=0;}if(!w&&inWrap){inWrap=false;worstWrap=Math.max(worstWrap,shotsWrapNow);}
        if(w){shotsWrap+=fired;shotsWrapNow+=fired;if(fired)maxSprayDeg=Math.max(maxSprayDeg,Math.abs(wrapPi(RS.turretT-RS.turret))*180/Math.PI);}else if(wraps)shotsAfter+=fired;}}
    out[dirn>0?'ccw':'cw']={wraps,shotsWrap,worstWrap,shotsAfter,maxSprayDeg:+maxSprayDeg.toFixed(0),flag:RS.wrap===undefined?'none':'ok'};}
  window.__ap=null;return out;});
console.log(JSON.stringify(R));
const ok=Object.values(R).every(v=>v.wraps>=1&&v.worstWrap<=1&&v.shotsAfter>0)&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
