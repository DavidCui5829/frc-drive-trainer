// Open rooms list, end to end with real PeerJS between two browsers (the /api/rooms function is answered by a
// stand-in that behaves like deploy/api/rooms.js): hosting lists the room; another driver on the Online screen sees it
// (code, host name, drivers) and joins it with one click; the drivers count updates; unticking "List this room"
// removes it; closing the room removes it.   node tests/rooms.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[],R={},T0=Date.now(),t=()=>((Date.now()-T0)/1000).toFixed(0)+'s';
// the room list server: one entry per code, {host,drivers,match,key,at}
const rooms=new Map(),calls=[];
async function api(route){const q=route.request(),u=new URL(q.url()),m=q.method();calls.push(m);
  const json=(code,d)=>route.fulfill({status:code,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(d)});
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});
  if(m==='GET')return json(200,{rooms:[...rooms.entries()].filter(([,r])=>Date.now()-r.at<60000).map(([code,r])=>({code,host:r.host,drivers:r.drivers,max:6,robot:r.robot,match:r.match,age:0}))});
  if(m==='POST'){const b=JSON.parse(q.postData()||'{}');const o=rooms.get(b.code);if(o&&o.key!==b.key)return json(409,{error:'code in use'});rooms.set(b.code,{host:b.host,drivers:b.drivers,robot:b.robot,match:b.match,key:b.key,at:Date.now()});return json(200,{ok:true});}
  if(m==='DELETE'){const c=u.searchParams.get('code'),k=u.searchParams.get('key');const o=rooms.get(c);if(o&&o.key===k)rooms.delete(c);return json(200,{ok:true});}
  return json(405,{});}
async function mk(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:900,height:600} });
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:"application/json",headers:{"Access-Control-Allow-Origin":"*"},body:"{\"iceServers\":[]}"});if(/\/api\/rooms/.test(u))return api(r);for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)|\/api\/lb/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));return {b,page};}
const ready=async p=>{await p.goto(URL0,{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});await p.evaluate(()=>{window.__noDraw=true;});};
const HA=await mk({robot:'5829',alliance:'blue',station:2,driverName:'Hosty'}),HB=await mk({robot:'9995',alliance:'red',station:1,driverName:'Joiner'});
const A=HA.page,B=HB.page;await ready(A);await ready(B);
const step=async(name,fn)=>{try{R[name]=await fn();}catch(e){R[name]='ERROR '+e.message.split('\n')[0];}console.log(t(),name,JSON.stringify(R[name]));};
await step('empty',async()=>{await B.evaluate(()=>nav('online'));const listText=()=>(document.getElementById('roomBrowserList')?.textContent||'')+' '+document.getElementById('netRooms').textContent;   // the redesigned browser (Multiplayer screen) and the classic list
  await B.waitForFunction(new Function('return /No (open|public) rooms/.test(('+listText+')())'),null,{timeout:20000});return await B.evaluate(listText);});
await step('host',async()=>{await A.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
  const code=await A.evaluate(()=>ONL.code);for(let i=0;i<40&&!rooms.has(code);i++)await A.waitForTimeout(250);return {code,listed:rooms.has(code),host:rooms.get(code)&&rooms.get(code).host,pubShown:await A.evaluate(()=>!document.getElementById('netPubRow').hidden&&document.getElementById('netPub').checked)};});
const code=R.host.code;
await step('seen',async()=>{await B.evaluate(()=>document.getElementById('netRoomsRefresh').click());await B.waitForFunction(c=>[...document.querySelectorAll('#netRooms .netroom')].some(e=>e.textContent.includes(c)),code,{timeout:20000});
  return await B.evaluate(()=>[...document.querySelectorAll('#netRooms .netroom')].map(e=>e.textContent));});
await step('join',async()=>{await B.evaluate(c=>[...document.querySelectorAll('#netRooms .netroom')].find(e=>e.textContent.includes(c)).querySelector('button').click(),code);
  await B.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:120000});for(let i=0;i<60&&!(rooms.get(code)&&rooms.get(code).drivers===2);i++)await A.waitForTimeout(250);
  return {client:await B.evaluate(()=>ONL.role),code:await B.evaluate(()=>ONL.code),drivers:rooms.get(code)&&rooms.get(code).drivers};});
await step('unlist',async()=>{await A.evaluate(()=>{const c=document.getElementById('netPub');c.checked=false;c.dispatchEvent(new Event('change'));});for(let i=0;i<40&&rooms.has(code);i++)await A.waitForTimeout(250);
  const gone=!rooms.has(code);await A.evaluate(()=>{const c=document.getElementById('netPub');c.checked=true;c.dispatchEvent(new Event('change'));});for(let i=0;i<40&&!rooms.has(code);i++)await A.waitForTimeout(250);return {gone,back:rooms.has(code)};});
await step('close',async()=>{await A.evaluate(()=>netLeave());for(let i=0;i<40&&rooms.has(code);i++)await A.waitForTimeout(250);return {gone:!rooms.has(code)};});
console.log(JSON.stringify(R),'calls',calls.length,'ERRORS',JSON.stringify(errs));
const ok=/No (open|public) rooms/.test(R.empty)&&R.host.listed&&R.host.host==='Hosty'&&R.host.pubShown&&Array.isArray(R.seen)&&R.seen.some(s=>s.includes(code)&&s.includes('Hosty')&&s.includes('1/6'))&&
  R.join.client==='client'&&R.join.code===code&&R.join.drivers===2&&R.unlist.gone&&R.unlist.back&&R.close.gone&&!errs.length;
console.log(ok?'PASS':'FAIL');await HA.b.close();await HB.b.close();process.exit(ok?0:1);
