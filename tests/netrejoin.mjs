// Server room seats: the same browser joining again (a reload, a link that died without closing) takes its old seat instead of
// adding a copy of the driver; a driver the host has not heard from for 45 s is dropped; a page whose tab is hidden keeps its seat
// (a worker timer says it is still there). Leftover copies kept server rooms from ever emptying, so they never reloaded onto the
// current version of the site. And in the middle of a match (2026-12-22): a link that drops, or goes silent, gets its driver the same
// robot back (netreturn.mjs has the rooms hosted in a browser).   node tests/netrejoin.mjs [dist]   (needs server/node_modules)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor'),NJ=1;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8801,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8801',RELAY='http://127.0.0.1:8802';
// between a driver and the server: drop() cuts the links and refuses new ones for a while; mute() lets the old links live, with nothing getting through, as a dead Wi-Fi does
const VIA='http://127.0.0.1:8803',links=new Set();let refuse=false;
const via=net.createServer(c=>{if(refuse){c.destroy();return;}const s=net.connect(8802,'127.0.0.1'),l={c,s};links.add(l);c.pipe(s);s.pipe(c);for(const x of [c,s]){x.on('error',()=>{});x.on('close',()=>{if(l.mute)return;links.delete(l);c.destroy();s.destroy();});}});await new Promise(ok=>via.listen(8803,'127.0.0.1',ok));
const drop=()=>{for(const l of links){l.c.destroy();l.s.destroy();}},mute=()=>{for(const l of links){l.mute=true;l.c.unpipe(l.s);l.s.unpipe(l.c);l.c.resume();l.s.resume();}};
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8802',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});
process.on('exit',()=>{try{srv.kill('SIGTERM');}catch(e){}});   // also when the test fails: a server left running keeps its port
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
async function player(name,robot,cid){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb,cid])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb}));localStorage.setItem('drivetrainer5829cid',cid);},[name,robot,cid]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const roster=async()=>(await (await fetch(RELAY+'/status')).json()).rooms.find(r=>r.code===code);

let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
const join=async(p,url=RELAY)=>{await p.evaluate(([c,u])=>netJoinWs(c,u),[code,url]);await p.waitForFunction(()=>ONL.role==='client'&&SPLIT&&ONL.me>0,null,{timeout:60000});await p.evaluate(()=>{window.__noDraw=1;});};
const seats=async()=>(await roster()).drivers;
// 1. the same browser joins twice (a reload whose old link the host never heard close): one seat, the newest
const A=await player('David','5829','samebrowser1');await join(A);
await new Promise(r=>setTimeout(r,2500));const one=await seats();
const A2=await player('David','5829','samebrowser1');await join(A2,VIA);
await new Promise(r=>setTimeout(r,3500));const two=await seats(),aLeft=await A.evaluate(()=>ONL.role);
ok(one===1&&two===1,'the same browser joining again keeps one seat ('+one+' then '+two+')');
ok(aLeft===null,'the old tab is told it was replaced and leaves the room ('+aLeft+')');
// 1b. in the middle of a match: the link is cut and nothing gets through for 3 s; then the link goes silent and never says so. The driver keeps the robot both times
await A.close();await A2.evaluate(()=>netSend({t:'lead',a:'start'}));const playing=()=>ONL.role==='client'&&!ONL.watch&&match.on&&!match.over&&(!!NETROOM&&NETROOM.phase==='running'||ONL.snaps.length>3);
ok(await A2.waitForFunction(playing,null,{timeout:60000}).then(()=>true,()=>false),'the leader of the room starts a match');await new Promise(r=>setTimeout(r,2000));
const who=()=>A2.evaluate(()=>({me:ONL.me,watch:!!ONL.watch,lead:netAmLead(),p2p:srvP2PRecent(),t:match.t})),was=await who();
refuse=true;drop();await new Promise(r=>setTimeout(r,3000));const during=await roster();refuse=false;let t0=Date.now();
ok(during.drivers===1&&during.match,'the link is cut mid-match: the server keeps the robot and the match ('+JSON.stringify([during.drivers,during.match])+')');
ok(await A2.waitForFunction(playing,null,{timeout:20000}).then(()=>true,()=>false),'the driver is back '+((Date.now()-t0)/1000).toFixed(1)+' s after the network');await new Promise(r=>setTimeout(r,1500));const now=await who();
ok(now.me===was.me&&!now.watch&&now.lead&&!now.p2p&&(await seats())===1,'with the same robot, still the leader, still over the WebSocket '+JSON.stringify([was,now]));
mute();t0=Date.now();ok(await A2.waitForFunction(()=>ONL.pend==='join',null,{timeout:25000}).then(()=>true,()=>false),'a link that goes silent is given up after '+((Date.now()-t0)/1000).toFixed(1)+' s');
ok(await A2.waitForFunction(playing,null,{timeout:20000}).then(()=>true,()=>false)&&(await who()).me===was.me&&(await seats())===1,'and the driver has the robot back after '+((Date.now()-t0)/1000).toFixed(1)+' s');
for(const l of links)if(l.mute){l.c.destroy();l.s.destroy();links.delete(l);}await A2.evaluate(()=>netSend({t:'lead',a:'end'}));await A2.waitForFunction(()=>!match.on,null,{timeout:10000}).catch(()=>ok(false,'the leader ends the match'));
// 2. another driver whose page goes silent (its link died without closing) loses the seat after 45 s
const B=await player('Sam','9995','otherbrowser2');await join(B);
await new Promise(r=>setTimeout(r,2500));const three=await seats();
await B.evaluate(()=>{netAliveClock(false);window.netSend=()=>{};window.netFastSend=()=>{};const h=ONL.host;h.send=()=>{};});
// a joiner in a hidden tab keeps its seat: the alive timer runs in a worker
await A2.evaluate(()=>{window.netFastSend=()=>{};});   // no controls from A2 either: only its worker's 'alive' messages
await new Promise(r=>setTimeout(r,50000));const after=await seats();
ok(three===2&&after===1,'a page silent for 45 s loses its seat; one only sending "still here" keeps it ('+three+' then '+after+')');
console.log('ERRORS',JSON.stringify(errs));try{srv.kill('SIGTERM');}catch(e){}site.close();via.close();await b.close();process.exit(bad||errs.length?1:0);
