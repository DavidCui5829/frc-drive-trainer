// 9995 jamming: a full hopper (54 fuel through the intake) shot standing still, spinning, turning slowly, driving and over
// bumps, twice each (fill positions are random). Every load must empty, and the feed must never stall more than 2.5 s
// while 5 or more fuel are inside. There is no unjam cycle any more (reversing the rollers cost more time than it saved).
//   node tests/jam9995.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = '/home/user/frc-drive-trainer/tests/vendor';
const dir = (await import('node:path')).resolve(process.argv[2] || '/home/user/frc-drive-trainer/dist');
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(([RUNS])=>{const P=player;window.__noDraw=1;piecesOn=true;
  const run=(sec,fn)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(fn&&i%40===0)fn(i);}};
  const near=()=>{let b=null,bd=1e9;for(const o of balls){if(o.st==='held'||o.st==='hub'||o.st==='store'||o.st==='air'||o.z>0.2)continue;const d=Math.hypot(o.x-P.x,o.y-P.y);if(d<bd){bd=d;b=o;}}return b;};
  const out=[];
  for(let r=0;r<RUNS;r++){spawnBalls();rebuildBallMesh();P.x=7.0;P.y=4.0+(r%3-1)*1.5;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();
    // drive toward the nearest fuel with the intake down until the hopper is full (or 25 s)
    let t0=simTime;window.__ap=()=>{RS.want=true;RS.shoot=false;const b=near();if(!b)return {lx:0,ly:0,rx:0};const dx=b.x-P.x,dy=b.y-P.y,d=Math.hypot(dx,dy)||1;
      const hd=Math.atan2(dy,dx),e=wrapPi(hd-P.th);return {lx:-dy/d*0.5,ly:-dx/d*0.5,rx:-clamp(e*1.5,-0.6,0.6)};};
    while(RS.held<RP.cap&&simTime-t0<25)run(0.25);
    const held=RS.held,fillT=+(simTime-t0).toFixed(1);window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(0.5);
    let s0=GAME.shotsFired;const t=[];const ts=simTime;const M=r%3;window.__ap=()=>{RS.want=false;RS.shoot=true;const tt=simTime-ts;return M===0?{lx:0.4*Math.sin(tt*1.5),ly:0.4*Math.cos(tt*1.5),rx:0.3}:M===1?{lx:0,ly:0,rx:0.6}:{lx:0,ly:-0.5*Math.sign(Math.sin(tt*1.2)),rx:0};};
    let firstReady=null;run(12,()=>{if(firstReady===null&&RS.firing)firstReady=simTime-ts;while(GAME.shotsFired>s0){t.push(simTime-ts);s0++;}});
    const gaps=t.slice(1).map((x,i)=>x-t[i]);let worst=0,worstAt=0;gaps.forEach((g,i)=>{if(g>worst){worst=g;worstAt=i+1;}});
    out.push({mode:["drive","spin","backforth"][r%3],held,fillT,firstReady:firstReady&&+firstReady.toFixed(2),first:t[0]&&+t[0].toFixed(2),shot:t.length,left:RS.held,worstGap:+worst.toFixed(2),afterShot:worstAt,bps:+((t.length-1)/(t[t.length-1]-t[0])).toFixed(2)});}
  return out;},[+process.env.RUNS||6]);
for(const r of R)console.log(JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
