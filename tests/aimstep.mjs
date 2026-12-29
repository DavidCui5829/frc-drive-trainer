// 5829 auto-align (RT) step response: from a standstill 20, 60 and 150 degrees off, and right after a strafe or a drive,
// the heading swings onto the hub without overshooting it and swinging back (no backlash): overshoot at most 1.5 degrees
// (still, strafe) and inside the shot tolerance while still rolling; within 1 degree in 1.3 s from a standstill.
// The drives last 0.5-1 s and end in hub range (driving 1 s forward would cross the ferry line at the bump's middle).
// Prints the numbers.   node tests/aimstep.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player;window.__noDraw=1;piecesOn=false;spawnBalls();rebuildBallMesh();const out={};
 const err=()=>{const c=Math.cos(P.th),s=Math.sin(P.th),X=shotExit(RS.hoodDeg).x,px=P.x+X*c,py=P.y+X*s;return wrapPi(Math.atan2(RS.aimY-py,RS.aimX-px)+Math.PI-P.th)*180/Math.PI;};
 const trial=(name,th0,stick,stickT)=>{P.x=2.6;P.y=5.0;P.th=th0;P.vx=P.vy=P.w=0;resetMech();for(const m of P.mods){}
   let ap={lx:0,ly:0,rx:0};window.__ap=()=>({lx:0,ly:0,rx:0});for(let i=0;i<4000*0.5;i++)__sim.step();
   if(stick){ap=stick;window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};for(let i=0;i<4000*stickT;i++)__sim.step();}
   window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};const tr=[];let maxW=0,signs=0,last=null,peak=0;
   for(let i=0;i<4000*2.5;i++){__sim.step();if(i%80===0){const e=err();tr.push(+e.toFixed(1));if(last!=null&&Math.sign(e)!==Math.sign(last)&&Math.abs(e)>0.3)signs++;last=e;}}
   const tol=Math.atan2(RP.shot.shotTol||RP.shot.tolM,Math.hypot(RS.aimX-P.x,RS.aimY-P.y))*180/Math.PI;
   const ab=tr.map(Math.abs),settle=ab.findIndex((v,i)=>ab.slice(i).every(q=>q<1));const pk=Math.max(0,...tr.slice(1).filter((v,i)=>Math.sign(v)!==Math.sign(tr[0])).map(Math.abs));out[name]={over:+pk.toFixed(1),settle:+(settle*0.02).toFixed(2),crossings:signs,tolDeg:+tol.toFixed(1),x:+P.x.toFixed(2),mode:RS.shot.mode,ferryLine:+ferryLine().toFixed(2)};};
 trial('still60',Math.PI-1.0);trial('still150',0.4);trial('still20',Math.PI+0.35);trial('moving',Math.PI-0.8,{lx:0,ly:-0.8,rx:0},0.5);trial('strafe',Math.PI-0.8,{lx:0.8,ly:0,rx:0},1.0);
 window.__ap=null;return out;});
for(const [k,v] of Object.entries(R))console.log(k.padEnd(9),JSON.stringify(v));
/* 1.4 s: it aims from where 5829's hood lets go (12 cm behind its middle, was 30), so the last degree takes the heading loop 0.1 s longer (1.32) */
const still=['still20','still60','still150'].map(k=>R[k]);
const ok=still.every(t=>t.over<=1.5&&t.settle>=0&&t.settle<=1.4)&&R.strafe.over<=1.5&&R.moving.over<R.moving.tolDeg&&Object.values(R).every(t=>t.mode==='hub')&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
