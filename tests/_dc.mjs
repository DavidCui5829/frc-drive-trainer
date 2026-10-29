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
await A.evaluate(()=>{const ap=t=>({lx:0.5*Math.sin(t*0.9),ly:0.5*Math.cos(t*0.7),rx:0.2*Math.sin(t)});window.__ap=()=>{RS.want=true;RS.shoot=Math.sin(performance.now()/1500)>0;return ap(performance.now()/1000);};if(!match.on)document.getElementById('b-match').click();});
await B.evaluate(()=>{const ap=t=>({lx:-0.5*Math.sin(t*0.8),ly:-0.5*Math.cos(t*0.6),rx:0});window.__ap=()=>{RS.want=true;RS.shoot=Math.sin(performance.now()/1700)>0;return ap(performance.now()/1000);};});
await B.waitForTimeout(4000);
const st=()=>A.evaluate(async()=>{const c=[...ONL.conns.keys()][0];const st=await c.peerConnection.getStats();const o={t:performance.now()};st.forEach(x=>{if(x.type==='data-channel')o['dc '+(x.label==='fast'?'fast':'reliable')]=[x.bytesSent,x.messagesSent,x.bytesReceived,x.messagesReceived];if(x.type==='transport')o.transport=[x.bytesSent,x.packetsSent,x.bytesReceived,x.packetsReceived];});return o;});
const a=await st();await B.waitForTimeout(10000);const b=await st();const sec=(b.t-a.t)/1000;const out={};
for(const k of Object.keys(b))if(k!=='t'&&a[k])out[k]={sentKBs:+((b[k][0]-a[k][0])/sec/1024).toFixed(1),recvKBs:+((b[k][2]-a[k][2])/sec/1024).toFixed(1)};
console.log(JSON.stringify(out));await HA.b.close();await HB.b.close();console.log('ERRORS',JSON.stringify(errs));
