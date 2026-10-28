// AUTO in online play when drivers picked "My PathPlanner auto" (here with the auto list cleared): PathPlanner autos are
// single player, so the room falls back to the default, "I drive": no PathPlanner run, the robots only move when driven,
// and the joiner's own-robot prediction stays on the host's pose. In single player a cleared auto list falls back to
// "I drive" too, and the driver can drive during AUTO (nothing freezes; it backs away from the hub it starts against).   node tests/onlineauto.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[],R={};
async function open(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();if(/\/api\/(turn|rooms)/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[],"rooms":[],"ok":true}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)|\/api\/lb/.test(u))return r.abort();return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'pp',ppAuto:'Gone'},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return {b,page};}
const HA=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'}),HB=await open({robot:'5829',alliance:'blue',station:1,driverName:'Joiner'});const A=HA.page,B=HB.page;
await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);await B.evaluate(c=>netJoin(c),code);
await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
await B.evaluate(()=>document.getElementById('netDrive').click());await A.evaluate(()=>document.getElementById('netDrive').click());
const pose=()=>A.evaluate(()=>SPLIT.c.map(c=>[+c.player.x.toFixed(2),+c.player.y.toFixed(2)]));
const p0=await pose();await A.evaluate(()=>document.getElementById('netMatch').click());
// during AUTO: the joiner's own robot on its page vs the host's state of it
let worst=0;const errAt=[];
for(let i=0;i<24;i++){await B.waitForTimeout(400);const [h,j]=await Promise.all([A.evaluate(()=>{const c=SPLIT.c[1];return [c.player.x,c.player.y,performance.now()];}),B.evaluate(()=>[player.x,player.y])]);
  const e=Math.hypot(h[0]-j[0],h[1]-j[1]);errAt.push(+e.toFixed(2));if(i>=3)worst=Math.max(worst,e);}
const p1=await pose();
R.auto={phase:await A.evaluate(()=>match.phase),moved:p1.map((p,i)=>+Math.hypot(p[0]-p0[i][0],p[1]-p0[i][1]).toFixed(2)),shots:await A.evaluate(()=>GAME.shotsFired),
  joinerMode:await B.evaluate(()=>ONL.autoMode),hostRun:await A.evaluate(()=>!!PPA.run||!!PPA.last),worstPredErr:+worst.toFixed(2),errAt};
console.log('online',JSON.stringify(R.auto));
// single player, cleared auto list: the standard auto runs
await B.evaluate(()=>netLeave());await A.evaluate(()=>{netLeave();if(menuOpen)closeMenu&&closeMenu();});await A.waitForTimeout(500);
await A.evaluate(()=>{if(match.on)document.getElementById('b-match').click();resetAll&&resetAll();});
const s0=await A.evaluate(()=>[player.x,player.y]);await A.evaluate(()=>{document.getElementById('b-match').click();window.__ap=()=>({lx:0,ly:0.5,rx:0});});await A.waitForTimeout(3000);await A.evaluate(()=>{window.__ap=null;});await A.waitForTimeout(500);
R.single=await A.evaluate(s0=>({menu:menuOpen,mode:autoModeNow(),phase:match.phase,moved:+Math.hypot(player.x-s0[0],player.y-s0[1]).toFixed(2),amOn:AM.on,fatal:PPA.last&&PPA.last.fatal||null}),s0);
console.log('single',JSON.stringify(R.single));
await HA.b.close();await HB.b.close();
const ok=R.auto.phase==='auto'&&R.auto.moved.every(m=>m<0.1)&&R.auto.joinerMode==='drive'&&!R.auto.hostRun&&R.auto.worstPredErr<0.35&&
  R.single.mode==='drive'&&R.single.phase==='auto'&&R.single.moved>0.3&&!R.single.amOn&&!R.single.fatal&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
