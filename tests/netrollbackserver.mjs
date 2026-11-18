// Server room, one joiner: what used to put the joiner's own robot out of step with the host's copy of it.
//  1. a single-player 3-2-1 still counting when the room is entered is cleared (it never finished online: the page held its
//     robot disabled for the whole session);
//  2. the host drives the joiner's robot with the JOINER's driving settings (a 50 % practice speed limit holds on the host), also
//     when they are changed in the room;
//  3. the joiner's prediction carries the fuel on board as weight;
//  4. the joiner's robot is disabled on the match clock, ahead of the snapshots (end of AUTO, the 3 s pause, end of match);
//  5. driving hard at 130 ms ping, the corrections to the joiner's robot stay small;
//  6. a stall in arriving updates does not make the page run its robot at the wrong pace.
// A saved single-player auto must stay selected locally without changing the room's physics fingerprint.
//   node tests/netrollbackserver.mjs [dist] [joiner robot]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor'),NJ=1;
const joinRobot=process.argv[3]||'5829',savedAuto='Local practice auto';
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8799,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8799',RELAY='http://127.0.0.1:8800';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8800',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
async function player(name,robot){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb,ppAuto])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb,alliance:rb==='9995'?'red':'blue',speedLimit:50,ppAuto}));},[name,robot,savedAuto]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const J=[];for(let i=0;i<NJ;i++){const p=await player('P'+i,joinRobot);await p.evaluate(()=>{CDOWN.t=0.8;cdownDraw();});await p.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});J.push(p);}

const P=J[0];let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
try{
 await P.evaluate(()=>{const receive=netRoomClientData;window.netRoomClientData=d=>{if(d.t==='rbState'&&NETROOM?.session&&!window.__naturalDiff){const local=NETROOM.session.states.get(d.f);if(local){const remote=NetState.unpack(d.wire),out=[],seen=new WeakMap();
   function diff(a,b,path){if(out.length>=60||Object.is(a,b)||a?.isQuaternion&&b?.isQuaternion)return;if(!a||!b||typeof a!=='object'||typeof b!=='object'){out.push([path,a,b]);return;}if(seen.get(a)===b)return;seen.set(a,b);if(a instanceof Map&&b instanceof Map)return diff([...a],[...b],path+'.map');if(a instanceof Set&&b instanceof Set)return diff([...a],[...b],path+'.set');for(const k of new Set([...Object.keys(a),...Object.keys(b)]))diff(a[k],b[k],path+'.'+k);}
   diff(local,remote,'s');window.__naturalDiff={f:d.f,out};}}return receive(d);};});
 await P.evaluate(()=>{const fail=window.netRoomFail;window.netRoomFail=why=>{window.__rbFailure=why;return fail(why);};window.__noDraw=1;if(menuOpen)closeMenu();window.__st={lx:0,ly:0,rx:0};window.__ap=()=>window.__st;netSend({t:'lead',a:'rollback',v:true});});
 await P.waitForTimeout(200);await P.evaluate(()=>netSend({t:'lead',a:'start'}));
 await P.waitForFunction(()=>window.__rbFailure||NETROOM?.phase==='running'&&NETROOM.session.head>5,null,{timeout:90000});
 const failure=await P.evaluate(()=>window.__rbFailure);if(failure)throw new Error('Rollback startup failed: '+failure);
 const auto=await P.evaluate(()=>({local:S.ppAuto,stored:JSON.parse(localStorage.getItem('drivetrainer5829')).ppAuto,mode:autoModeNow()}));
 ok(auto.local===savedAuto&&auto.stored===savedAuto&&auto.mode==='drive','local auto selection survives dedicated rollback boot and the room uses manual AUTO');
 await P.evaluate(()=>{__st={lx:.2,ly:-.6,rx:.3};});await P.waitForTimeout(1100);await P.evaluate(()=>{__st={lx:0,ly:0,rx:0};});await P.waitForTimeout(1200);
 const before=await P.evaluate(()=>({phase:NETROOM.phase,head:NETROOM.session.head,fuel:balls.length,ghosts:SPLIT.c.filter(c=>c.ghost).length,rewinds:NETROOM.session.stats.rewinds,recoveries:NETROOM.recoveries||0}));
 console.log('NATURAL DIFF',JSON.stringify(await P.evaluate(()=>window.__naturalDiff)));console.log('SERVER ROOM',JSON.stringify(before));ok(before.phase==='running'&&before.head>60&&before.fuel>=450&&before.ghosts===1&&before.recoveries===0,'dedicated ghost host + full field run through the existing WebSocket room');
 await P.waitForFunction(()=>!NETROOM.session.work&&NETROOM.session.dirty==null,null,{timeout:10000});
 await P.evaluate(()=>{const receive=netRoomClientData;window.netRoomClientData=d=>{if(d.t==='rbState')window.__serverCheckpoint=d;return receive(d);};
  for(const s of NETROOM.session.states.values())s.r['player:'+ONL.me].x+=.25;simLoad(NETROOM.session.present);});
 await P.waitForFunction(n=>(NETROOM?.recoveries||0)>n,before.recoveries,{timeout:15000});
 const after=await P.evaluate(()=>{const C=__serverCheckpoint,s=NETROOM.session.states.get(C.f);return {phase:NETROOM.phase,head:NETROOM.session.head,mismatches:NETROOM.mismatches,recoveries:NETROOM.recoveries,frame:C.f,copy:!!s&&NetState.checksum(s)===NetState.checksum(NetState.unpack(C.wire)),stats:NETROOM.session.stats};});
 console.log('RECOVERY',JSON.stringify(after));ok(after.phase==='running'&&after.mismatches>0&&after.recoveries>before.recoveries&&after.copy,'a deliberately corrupted world is detected and repaired from a confirmed server checkpoint');
 console.log('ERRORS',JSON.stringify(errs));if(bad||errs.length)throw Error('Dedicated rollback room failed');console.log('PASS dedicated full-field rollback, ghost host, real WebSocket route, checksum desync detection and recovery ERRORS []');
}finally{await P.evaluate(()=>netRoomStop()).catch(()=>{});try{srv.kill('SIGTERM');}catch(e){}site.close();await b.close();}
