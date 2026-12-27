// Online join from two tabs of ONE browser (how most people try it first): the host tab sits in the background
// while the joiner tab is in front. A real hidden tab gets no animation frames at all; headless pages still get them,
// so the host's frames are switched off here to match. Checks the join completes, the hidden host keeps simulating
// and sending snapshots (worker clock, then with the worker gone the joiner's controls as the clock), and the joiner's
// robot answers its sticks.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const arg=process.argv[2]||fileURLToPath(new URL('../dist', import.meta.url));const URL0=/^https?:/.test(arg)?arg:'file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const browser=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const ctx=await browser.newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });
const errs=[];
await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:"application/json",headers:{"Access-Control-Allow-Origin":"*"},body:"{\"iceServers\":[]}"});if(/\/api\/rooms/.test(u))return r.fulfill({status:r.request().method()==='OPTIONS'?204:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type'},body:'{"rooms":[],"ok":true}'});   // the open-rooms list (tested in rooms.mjs)
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
await ctx.addInitScript(()=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,robot:'5829',alliance:'blue',station:2,driverName:'Driver'}));});
async function open(name){const page=await ctx.newPage();page.on('pageerror',e=>errs.push(name+': '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(name+' console: '+m.text().slice(0,200));});
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return page;}
const A=await open('host');
await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);
await A.evaluate(()=>{window.requestAnimationFrame=()=>0;});   // hidden tab: no more frames
const B=await open('joiner');await B.bringToFront();
await B.evaluate(()=>0);const R={code,hostHidden:await A.evaluate(()=>document.hidden)};
const t0=Date.now();await B.evaluate(c=>netJoin(c),code);
const log=[];let last='';for(let i=0;i<120;i++){const s=await B.evaluate(()=>[(ONL.pend?document.getElementById('netWaitT').textContent.replace(/ · \d+ s$/,''):document.getElementById('netStatus').textContent)||ONL.role,ONL.role,ONL.snaps.length]);if(s[0]!==last){log.push(((Date.now()-t0)/1000).toFixed(1)+'s '+s[0]);last=s[0];}if(s[1]==='client'&&s[2]>3)break;await B.waitForTimeout(500);}
R.statusLog=log;R.joined=await B.evaluate(()=>ONL.role==='client'&&ONL.snaps.length>3);
if(R.joined){await B.evaluate(()=>document.getElementById('netDrive').click());const h0=await A.evaluate(()=>simTime),q0=await A.evaluate(()=>[ONL.seq,performance.now()]);const x0=await B.evaluate(()=>player.x);
  await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:-0.8,rx:0});});await B.waitForTimeout(5000);await B.evaluate(()=>{window.__ap=null;});
  R.hostSimAdvanced=+(await A.evaluate(()=>simTime)-h0).toFixed(2);R.joinerMoved=+(await B.evaluate(()=>player.x)-x0).toFixed(2);
  R.snapRate=await A.evaluate(q0=>+((ONL.seq-q0[0])/((performance.now()-q0[1])/1000)).toFixed(1),q0);   // snapshots the hidden host sent per second
  // no worker (blocked by the page's security rules, say): the joiner's controls keep the hidden host running
  await A.evaluate(()=>netBgClock(false));const h1=await A.evaluate(()=>simTime);const w0=await A.evaluate(()=>performance.now());
  // controls at the normal 30 a second (this sandbox draws the joiner's frames in software, too slowly to send them itself, so its drawing stops here)
  await B.evaluate(()=>{window.requestAnimationFrame=()=>0;window.__iv=setInterval(()=>{try{ONL.host.send({t:'in',lx:0,ly:0.8,rx:0,p:40});}catch(e){}},33);});await B.waitForTimeout(4000);await B.evaluate(()=>clearInterval(window.__iv));
  R.noWorkerWall=+((await A.evaluate(()=>performance.now())-w0)/1000).toFixed(2);R.hostSimNoWorker=+(await A.evaluate(()=>simTime)-h1).toFixed(2);}
console.log(JSON.stringify(R,null,1),'ERRORS',JSON.stringify(errs));
const ok=R.joined&&R.hostSimAdvanced>2&&R.hostSimNoWorker>0.6*R.noWorkerWall&&Math.abs(R.joinerMoved)>0.3&&R.snapRate>8&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
