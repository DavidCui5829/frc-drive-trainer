// Pressing shoot with 5829 under (or half under) the trench must not move the robot: the trench roof blocks the hood,
// the robot stays put (it used to be shoved sideways out of the lane).
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:'5829',field:'rebuilt',_v:3,askedName:true,alliance:'blue',quality:'low',net:false}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(()=>{closeMenu();startFromMenu('free');window.__noDraw=1;const P=player,out={};const run=sec=>{for(let i=0;i<4000*sec;i++)__sim.step();};
  // centre under the roof, and half under it at either end of the trench (the hood end under the roof)
  for(const [name,x,y,th] of [['under',4.62,0.66,0],['edge-out',5.45,0.66,0],['edge-in',3.85,0.66,Math.PI],['red-edge',16.54-5.45,8.07-0.66,Math.PI]]){
    P.x=x;P.y=y;P.th=th;P.vx=P.vy=P.w=0;resetMech();hopClear();for(let i=0;i<20;i++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,0))balls.pop();}rebuildBallMesh();run(0.3);
    const x0=P.x,y0=P.y;window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};let maxJump=0,px=P.x,py=P.y;
    for(let i=0;i<40;i++){run(0.05);maxJump=Math.max(maxJump,Math.hypot(P.x-px,P.y-py));px=P.x;py=P.y;}window.__ap=null;
    out[name]={moved:+Math.hypot(P.x-x0,P.y-y0).toFixed(3),maxStep:+maxJump.toFixed(3),hood:+RS.hoodDeg.toFixed(1),why:RS.shot?RS.shot.why:""};}
  return out;});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
// a jump is the bug (old build: 0.54 m in one 50 ms step); turning to aim against the trench sides slides slowly, as it should
const ok=R.under.moved<0.06&&Object.values(R).every(r=>r.maxStep<0.08)&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
