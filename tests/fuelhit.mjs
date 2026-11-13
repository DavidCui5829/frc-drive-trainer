// Fuel vs drivetrain: drive straight into a single fuel ball on open carpet (full and half stick), let go of the stick
// the moment the bumper touches it, and measure how far the ball rolls from where it was hit. Rolling follows the measured
// deceleration of fuel on field carpet as FRS plays it (twice the 0.128 m/s^2 measured from match footage; see fuelCarpet).
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const rob = process.argv[3] || '5829';
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[];const page=await browser.newPage({ viewport:{ width:640, height:400 } });page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(u.startsWith('file://')||u.startsWith('data:'))return r.continue();return r.abort();});
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({stickCurve:'linear',robot:r,_v:3,field:'rebuilt',alliance:'blue',quality:'low'}));},rob);
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:200000});
const R=await page.evaluate(()=>{closeMenu();const P=player;const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f)f();}};
  const hit=(stick)=>{spawnBalls();balls.length=0;const o={x:8.6,y:0.66,z:BALL_R,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);rebuildBallMesh();
    P.x=5.7;P.y=0.66;P.th=0;P.vx=P.vy=P.w=0;RS.deploy=0;RS.want=false;let vHit=0,vBall=0,x0=null,t=0,peak=0,path=[];
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:x0==null?-stick:0,rx:0};};
    run(4,()=>{t+=1/4000;const sp=Math.hypot(o.vx,o.vy);if(x0==null&&sp>0.05){x0=o.x;vHit=Math.hypot(P.vx,P.vy);}vBall=Math.max(vBall,sp);if(x0!=null)peak=Math.max(peak,o.x-x0);if(Math.round(t*4000)%2000===0)path.push([+o.x.toFixed(2),+o.y.toFixed(2),+o.z.toFixed(2),+sp.toFixed(2)]);});window.__ap=null;
    return {robotSpeedAtHit:+vHit.toFixed(2),ballTopSpeed:+vBall.toFixed(2),ballTravel:+(o.x-(x0??o.x)).toFixed(2),peak:+peak.toFixed(2),x0:x0&&+x0.toFixed(2),path,robotStop:+P.x.toFixed(2)};};
  // a gently rolling ball (already rolling at 1 m/s, no robot): how far it carries on the carpet
  const roll=()=>{spawnBalls();balls.length=0;const o={x:8.6,y:0.66,z:BALL_R,vx:1,vy:0,rvx:1,rvy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);rebuildBallMesh();
    P.x=3;P.y=4;P.vx=P.vy=P.w=0;window.__ap=()=>({lx:0,ly:0,rx:0});run(4);window.__ap=null;return {rolled:+(o.x-8.6).toFixed(2)};};
  return {full:hit(1),half:hit(0.5),slow:roll()};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
// a 1 m/s roll at FRS's played rate, 2 x (0.11-0.15 m/s^2 measured) less air, stops after 1/(2a) = 1.7-2.4 m; knocks slide first (foam on nylon), then roll and stay on the field
const ok=R.full.peak>3&&R.full.x0+R.full.peak<16.55&&R.half.peak>1.5&&R.half.peak<R.full.peak&&R.slow.rolled>1.65&&R.slow.rolled<2.4&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
