// Relay servers for school Wi-Fi: the page asks /api/turn for TURN logins before opening or joining a room and hands
// them to PeerJS with one built-in STUN server; a slow (>2.5 s) or broken /api/turn falls back to the
// built-in list without holding the join up; a join still works with the extra (here unreachable) relay in the list.
//   node tests/netice.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[],R={},T0=Date.now(),t=()=>((Date.now()-T0)/1000).toFixed(0)+'s';
const FAKE={urls:['turns:turn.invalid:443?transport=tcp'],username:'u',credential:'c'};
let turnMode='ok',turnCalls=0;
async function turn(route){turnCalls++;const h={'Access-Control-Allow-Origin':'*'};
  if(turnMode==='slow'){await new Promise(r=>setTimeout(r,4000));}
  if(turnMode==='down')return route.fulfill({status:500,headers:h,contentType:'application/json',body:'{"error":"server"}'});
  return route.fulfill({status:200,headers:h,contentType:'application/json',body:JSON.stringify({iceServers:turnMode==='ok'?[FAKE]:[],provider:'cloudflare'})});}
async function mk(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:900,height:600} });
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return turn(r);
    if(/\/api\/rooms/.test(u))return r.fulfill({status:r.request().method()==='OPTIONS'?204:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type'},body:'{"rooms":[],"ok":true}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)|\/api\/lb/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/turn\.invalid|ERR_NAME_NOT_RESOLVED|ERR_FAILED|status of 500/.test(m.text()))errs.push(cfg.driverName+' console: '+m.text());});return {b,page};}
const ready=async p=>{await p.goto(URL0,{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});await p.evaluate(()=>{window.__noDraw=true;});};
const HA=await mk({robot:'5829',alliance:'blue',station:2,driverName:'Hosty'}),HB=await mk({robot:'9995',alliance:'red',station:1,driverName:'Joiner'});
const A=HA.page,B=HB.page;await ready(A);await ready(B);
const step=async(name,fn)=>{try{R[name]=await fn();}catch(e){R[name]='ERROR '+e.message.split('\n')[0];}console.log(t(),name,JSON.stringify(R[name]));};
const urls=p=>p.evaluate(()=>ONL.peer&&ONL.peer.options.config.iceServers.flatMap(s=>[].concat(s.urls)));
await step('host',async()=>{await A.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
  return {code:await A.evaluate(()=>ONL.code),urls:await urls(A)};});
const code=R.host.code;
await step('join',async()=>{const t0=Date.now();await B.evaluate(c=>{nav('online');netJoin(c);},code);await B.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:120000});
  return {ms:Date.now()-t0,urls:await urls(B),calls:turnCalls};});
await step('cached',async()=>{const n=turnCalls;await B.evaluate(()=>netLeave());await B.evaluate(c=>netJoin(c),code);await B.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:120000});
  return {newCalls:turnCalls-n,urls:await urls(B)};});
const iceOnly=mode=>B.evaluate(()=>{NET_TURN.at=0;NET_TURN.servers=[];const t0=performance.now();return new Promise(ok=>netIce(c=>ok({ms:Math.round(performance.now()-t0),urls:c.iceServers.flatMap(s=>[].concat(s.urls)),builtIn:NET_ICE.iceServers.length})));});
await step('slow',async()=>{turnMode='slow';return await iceOnly();});
await step('down',async()=>{turnMode='down';return await iceOnly();});
await HA.b.close();await HB.b.close();
const fake=FAKE.urls[0],ok=R.host.urls&&R.host.urls[0]===fake&&R.host.urls.length===2&&R.host.urls[1]==='stun:stun.l.google.com:19302'&&R.join.urls&&R.join.urls[0]===fake&&R.join.calls>=2&&
  R.cached.newCalls===0&&R.cached.urls[0]===fake&&R.slow.ms>=2400&&R.slow.ms<3500&&!R.slow.urls.includes(fake)&&R.slow.urls.length>=R.slow.builtIn&&
  R.down.ms<2400&&!R.down.urls.includes(fake)&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');process.exit(ok?0:1);
