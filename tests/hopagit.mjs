// 5829 agitation while shooting: the slapdown starts in when shooting starts and comes in only as far as the fuel lets
// it (its plate pushes fuel toward the shooter and stalls on packed fuel; the hopper wall does not move); every fuel
// leaves through the shooter (none lost or crushed) and the slapdown ends up fully in once the hopper is empty.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 300 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,quality:'low',net:true}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
const R=await page.evaluate(()=>{closeMenu();startFromMenu('free');window.__noDraw=1;const P=player,run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};
  const trial=(fill)=>{P.x=2.0;P.y=4.03;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();
    window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1.0);    // intake down, hopper out
    for(let k=0;k<300&&RS.held<fill;k++){const o={x:0,y:0,z:-5,vx:0,vy:0,vz:0,q:new THREE.Quaternion(),m:BALL_M,w:0,st:'floor'};balls.push(o);if(!hopAdd(o,(Math.random()-0.5)*0.5))balls.pop();run(0.03);}
    rebuildBallMesh();window.__ap=()=>({lx:0,ly:0,rx:0});run(0.6);
    const h0=RS.held,s0=GAME.shotsFired,log=[];let tEmpty=null,firstIn=null,maxNeedGap=0;window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};
    for(let i=0;i<40;i++){run(0.25);const t=0.25*(i+1);if(firstIn==null&&RS.deploy<0.97)firstIn=t;if(tEmpty==null&&RS.held===0)tEmpty=t;
      // the plate never sits deep in the fuel (it stalls instead of crushing)
      maxNeedGap=Math.max(maxNeedGap,RS.armJam);if(i%4===3)log.push([t,RS.held,+RS.deploy.toFixed(2)]);}
    window.__ap=null;return {loaded:h0,fired:GAME.shotsFired-s0,left:RS.held,tEmpty,firstIn,endDeploy:+RS.deploy.toFixed(2),maxNeedGap:+maxNeedGap.toFixed(2),log};};
  return {cap:RP.cap,full:trial(RP.cap),half:trial(24)};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const good=t=>t.left===0&&t.fired===t.loaded&&t.tEmpty!=null&&t.endDeploy<0.05&&t.maxNeedGap<0.06;
// it starts in as soon as shooting starts; with a full hopper the fuel holds it out longer than with half a hopper
const ok=good(R.full)&&good(R.half)&&R.half.firstIn<=0.5&&R.full.log[1][2]>=R.half.log[1][2]&&!errs.length;
console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
