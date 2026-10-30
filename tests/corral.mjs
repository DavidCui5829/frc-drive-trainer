// OUTPOST lower opening and CORRAL (game manual 5.9.2): floor fuel rolled at the outpost goes through the opening at
// its base into the CORRAL, stays there (drawn) until the alliance's HUMAN PLAYER picks it up and puts it in the CHUTE
// (throwing off for this test; both ends); fuel rolled at
// the wall beside the opening bounces back; the pipe in the middle of the opening deflects fuel; a robot driven into
// the opening is stopped by the wall.   node tests/corral.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player;window.__noDraw=1;S.hpThrow=false;piecesOn=false;spawnBalls();rebuildBallMesh();P.x=8;P.y=4;P.vx=P.vy=0;window.__ap=()=>({lx:0,ly:0,rx:0});
  const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};
  const roll=(red,x,y,vx,vy)=>{const o={x:red?L-x:x,y:red?W-y:y,z:BALL_R,vx:red?-vx:vx,vy:red?-vy:vy,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor',sl:0};balls.push(o);rebuildBallMesh();
    const st0={...GAME.outpost};let minX=9;for(let k=0;k<200;k++){run(0.02);const bx=red?L-o.x:o.x;if(o.st==='floor')minX=Math.min(minX,bx);}
    const bx=red?L-o.x:o.x,by=red?W-o.y:o.y;return {st:o.st,z:+o.z.toFixed(2),x:+bx.toFixed(2),y:+by.toFixed(2),minX:+minX.toFixed(2),toHP:GAME.outpost[red?'red':'blue']-st0[red?'red':'blue']};};
  const out={};
  out.blueIn=roll(false,0.8,0.45,-2.0,0);out.redIn=roll(true,0.8,0.9,-2.0,0);out.angled=roll(false,1.0,0.3,-2.0,0.4);
  out.beside=roll(false,0.8,1.3,-2.0,0);out.pipe=roll(false,0.8,0.666,-2.0,0);
  // a robot driven at the opening is stopped by the wall
  P.x=1.5;P.y=0.67;P.th=0;P.vx=P.vy=P.w=0;window.__ap=()=>({lx:0,ly:1,rx:0});run(2.5);out.robot={x:+P.x.toFixed(3),hx:P.hx};window.__ap=null;return out;});
for(const [k,v] of Object.entries(R))console.log(k.padEnd(7),JSON.stringify(v));
const ok=R.blueIn.st==='store'&&R.blueIn.toHP===1&&R.blueIn.z>0.75&&R.blueIn.x<-0.03&&R.redIn.st==='store'&&R.redIn.toHP===1&&R.angled.st==='store'&&R.beside.st==='floor'&&R.beside.minX>=0.07&&R.beside.x>0.1&&R.pipe.minX<0.2&&R.robot.x>=R.robot.hx-0.03&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
