// Online on a lossy link: the joiner's page loses 15% of what comes on the fast lane (snapshots, pongs; the unordered,
// never-resent channel). Lost snapshots are just skipped: the host's robot, driving a steady circle, must keep moving every
// frame without big jumps, drawn no more than 150 ms behind, and every snapshot's fuel must match the host's exactly (fuel
// is sent against a keyframe, so a lost snapshot never leaves fuel wrong). Also: the fast lane really carries the
// snapshots and the controls, and the joiner's own robot still drives.   node tests/netloss.mjs <dist>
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
// the host keeps every snapshot's fuel by its number, to compare with what the joiner builds
await A.evaluate(()=>{window.__hostB=new Map();const orig=snapBuild;window.snapBuild=function(){const r=orig();window.__hostB.set(ONL.seq+1,Array.from(r.B));if(window.__hostB.size>400)window.__hostB.delete(window.__hostB.keys().next().value);return r;};});
await A.evaluate(()=>{window.__ap=()=>{const t=performance.now()/1000;return {lx:0.35*Math.sin(t*2.5),ly:0.35*Math.cos(t*2.5),rx:0};};});   // host drives a steady circle
// the joiner loses 15% of the fast lane
await B.evaluate(()=>{const ch=ONL.host.fast;window.__fast={got:0,lost:0};const orig=ch.onmessage;ch.onmessage=e=>{if(Math.random()<0.15){__fast.lost++;return;}__fast.got++;orig(e);};});
await B.evaluate(()=>{window.__ap=()=>{const t=performance.now()/1000;return {lx:-0.3*Math.sin(t*2.2),ly:-0.3*Math.cos(t*2.2),rx:0};};});   // joiner drives its own circle
// fuel moving: the host shoots and intakes while circling
await A.evaluate(()=>{const ap=window.__ap;window.__ap=()=>{RS.want=true;return ap();};});
await B.waitForTimeout(3000);
const lane=await A.evaluate(()=>{const c=[...ONL.conns.keys()][0];return {hostFast:!!(c&&c.fast&&c.fast.readyState==='open'),inQ:SPLIT.c[1]&&SPLIT.c[1].inQ};});
const r=await B.evaluate(async()=>{const c=SPLIT.c.find(x=>x.netId===0),me=SPLIT.c[0];const out=[],mine=[];let last=null,lastM=null;const ks=[];
  await new Promise(ok=>{const t0=performance.now();(function f(){const P=c.player,M=me.player;if(last){out.push(Math.hypot(P.x-last[0],P.y-last[1]));mine.push(Math.hypot(M.x-lastM[0],M.y-lastM[1]));}last=[P.x,P.y];lastM=[M.x,M.y];if(performance.now()-t0<8000)requestAnimationFrame(f);else ok();})();});
  const st=a=>{const mean=a.reduce((x,y)=>x+y,0)/a.length;return [mean,a.filter(d=>d<mean*0.1).length/a.length,Math.max(...a)/mean];};const [mean,fr,jx]=st(out),[mm,mfr,mjx]=st(mine);
  return {frames:out.length,meanStep:+mean.toFixed(4),frozenPct:+(100*fr).toFixed(1),maxJumpX:+jx.toFixed(1),own:{meanStep:+mm.toFixed(4),frozenPct:+(100*mfr).toFixed(1),maxJumpX:+mjx.toFixed(1)},
    delay:Math.round(ONL.delay||0),late:Math.round(ONL.lateMax||0),fast:window.__fast,snaps:ONL.snaps.map(q=>({k:q.s.k,B:Array.from(q.B)}))};});
// fuel check: every snapshot the joiner holds against the host's table for the same number
const cmp=await A.evaluate(snaps=>{let same=0,diff=0,miss=0;for(const q of snaps){const h=window.__hostB.get(q.k);if(!h){miss++;continue;}let ok=h.length===q.B.length;for(let i=0;ok&&i<h.length;i++)if(h[i]!==q.B[i])ok=false;ok?same++:diff++;}return {same,diff,miss};},r.snaps);
delete r.snaps;console.log(JSON.stringify(Object.assign(r,{lane,fuel:cmp})));await HA.b.close();await HB.b.close();
const ok=lane.hostFast&&lane.inQ>0&&r.fast.got>50&&r.fast.lost>5&&r.frozenPct<8&&r.maxJumpX<6&&r.delay<=150&&r.own.frozenPct<8&&r.own.maxJumpX<6&&cmp.same>=8&&cmp.diff===0&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
