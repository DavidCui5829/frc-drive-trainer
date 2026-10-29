// Online smoothness on a jittery link: the joiner's page gets the host's snapshots in bursts on both channels (as through a TURN relay over
// TCP: held back, then several at once, 120-260 ms apart). The host's robot drives a steady circle; on the joiner it must
// keep moving every frame (few frozen frames) without big jumps; so must the joiner's own robot (predicted locally).   node tests/netjitter.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[];
async function open(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();if(/\/api\/(turn|rooms)/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[],"rooms":[],"ok":true}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)|\/api\/lb/.test(u))return r.abort();return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return {b,page};}
const HA=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'}),HB=await open({robot:'9995',alliance:'red',station:1,driverName:'Joiner'});const A=HA.page,B=HB.page;
await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
await B.evaluate(c=>netJoin(c),await A.evaluate(()=>ONL.code));await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
await B.evaluate(()=>document.getElementById('netDrive').click());await A.evaluate(()=>document.getElementById('netDrive').click());
await A.evaluate(()=>{window.__ap=()=>{const t=performance.now()/1000;return {lx:0.35*Math.sin(t*2.5),ly:0.35*Math.cos(t*2.5),rx:0};};});   // host drives a steady circle (~0.6 m radius)
// bursty delivery on the joiner: snapshots are held and released together
await B.evaluate(()=>{const real=ONL.host;const q=[];let open=true;const orig=netClientData;
  window.netClientDataHeld=d=>{if(d&&d.t==='s'){q.push(d);return;}orig(d);};
  (function burst(){const n=q.splice(0);for(const d of n)orig(d);setTimeout(burst,120+Math.random()*140);})();
  real.removeAllListeners('data');real.on('data',d=>window.netClientDataHeld(d));
  // the fast lane too (over a TCP relay it is bursty as well)
  if(real.fast){real.fast.onmessage=e=>{let d;try{d=typeof e.data==='string'?JSON.parse(e.data):netUnpack(e.data);}catch(x){return;}window.netClientDataHeld(d);};}});
await B.evaluate(()=>{window.__ap=()=>{const t=performance.now()/1000;return {lx:-0.3*Math.sin(t*2.2),ly:-0.3*Math.cos(t*2.2),rx:0};};});   // joiner drives its own circle
await B.waitForTimeout(3000);console.log("host",JSON.stringify(await A.evaluate(()=>{useCtx(SPLIT.c[0]);return {x:player.x,y:player.y,v:Math.hypot(player.vx,player.vy),menu:menuOpen,match:match.on,en:robotsEnabled(),stick:[stick.lx,stick.ly,stick.rx]};})));
const r=await B.evaluate(async()=>{const c=SPLIT.c.find(x=>x.netId===0),me=SPLIT.c[0];const out=[],mine=[];let last=null,lastM=null;
  await new Promise(ok=>{const t0=performance.now();(function f(){const P=c.player,M=me.player;if(last){out.push(Math.hypot(P.x-last[0],P.y-last[1]));mine.push(Math.hypot(M.x-lastM[0],M.y-lastM[1]));}last=[P.x,P.y];lastM=[M.x,M.y];if(performance.now()-t0<8000)requestAnimationFrame(f);else ok();})();});
  const st=a=>{const mean=a.reduce((x,y)=>x+y,0)/a.length;return [mean,a.filter(d=>d<mean*0.1).length/a.length,Math.max(...a)/mean];};const [mean,fr,jx]=st(out),[mm,mfr,mjx]=st(mine);
  return {frames:out.length,meanStep:+mean.toFixed(4),frozenPct:+(100*fr).toFixed(1),maxJumpX:+jx.toFixed(1),own:{meanStep:+mm.toFixed(4),frozenPct:+(100*mfr).toFixed(1),maxJumpX:+mjx.toFixed(1)},delay:Math.round(ONL.delay||100),late:Math.round(ONL.lateMax||0),rate:+(ONL.rate||1).toFixed(3)};});
console.log(JSON.stringify(r));await HA.b.close();await HB.b.close();
const ok=r.frozenPct<8&&r.maxJumpX<6&&r.own.frozenPct<8&&r.own.maxJumpX<6&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
