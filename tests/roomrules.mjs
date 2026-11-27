// Room rules (fouls on/off, removing a driver), on a real local server room. Original harness: Server rooms end to end (server/dedicated.mjs with TUNNEL=0): the server opens a room by itself; two players join it over
// the WebSocket relay; the first is the room leader (the second can't start the match, the leader can); a driver's moves
// reach the other player; the leader leaving hands the room to the next driver.
//   node tests/serverroom.mjs [dist]        (needs server/node_modules: cd server && npm install)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor');
if(!fs.existsSync(path.join(ROOT,'server/node_modules/ws'))){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8795,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8795',RELAY='http://127.0.0.1:8796';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8796',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});let srvLog='';srv.stdout.on('data',d=>srvLog+=d);srv.stderr.on('data',d=>srvLog+=d);
const stop=async c=>{try{srv.kill('SIGTERM');}catch(e){}site.close();process.exit(c);};
process.on('exit',()=>{try{srv.kill('SIGTERM');}catch(e){}});   // also when the test fails: a server left running keeps its port and fails the next server-room test
const b=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const R={};const errs=[];
let roomList=[];const wsOnly=process.argv.includes('--ws-only');
console.log('COVERAGE',wsOnly?'real local WebSocket only; native PeerJS fallback excluded':'real local WebSocket and native PeerJS fallback');
async function player(name,robot,setup){const ctx=await b.newContext({viewport:{width:640,height:400}});if(setup)await setup(ctx);
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/rooms/.test(u)&&r.request().method()==='GET')return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({rooms:roomList})});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||u.startsWith(RELAY.replace('http','ws'))||/^(data|blob):/.test(u)||/^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/peerjs\/|cdn\.jsdelivr\.net\/npm\/peerjs@|[0-9a-z-]+\.peerjs\.com\/)/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb}));},[name,robot]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;R.room=code;

roomList=[{code,host:'Test server',drivers:0,max:6,robot:'5829',match:false,age:1,ws:RELAY}];
const A=await player('Alice','5829');await A.evaluate(()=>{nav('online');document.getElementById('netHost').click();});
await A.waitForFunction(()=>ONL.role==='client'&&netAmLead(),null,{timeout:90000});
const B=await player('Bob','9995');await B.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await B.waitForFunction(()=>ONL.role==='client'&&ONL.roster&&ONL.roster.length===2,null,{timeout:90000});
await A.waitForFunction(()=>ONL.roster&&ONL.roster.length===2,null,{timeout:30000});
const ui=P=>P.evaluate(()=>({fouls:document.getElementById('netFoulsTxt').textContent,btn:!document.getElementById('netFouls').hidden,kick:[...document.querySelectorAll('.lby-kick')].length,refOn:refOn()}));
R.before={alice:await ui(A),bob:await ui(B)};
// Alice (leader) turns fouls off: the room's referee stops, Bob sees Off
await A.evaluate(()=>{nav('online');document.getElementById('netFouls').click();});await B.waitForFunction(()=>ONL.fouls===false,null,{timeout:15000}).catch(()=>{});
R.off={alice:await ui(A),bob:await ui(B)};
// Alice removes Bob: two clicks
await A.evaluate(()=>{const k=document.querySelector('.lby-kick');k.click();k.click();});
await B.waitForFunction(()=>!ONL.role&&!ONL.pend,null,{timeout:20000}).catch(()=>{});
// Bob's page learns of the removal from its closed link; Alice's roster comes in a later message from the host
await A.waitForFunction(()=>netRosterNow().length===1,null,{timeout:15000}).catch(()=>{});
R.kicked={bobRole:await B.evaluate(()=>ONL.role),bobMsg:await B.evaluate(()=>document.getElementById('netStatus').textContent),aliceRoster:await A.evaluate(()=>netRosterNow().map(r=>r.name))};
// Bob tries to come back: refused
await B.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await B.waitForFunction(()=>!ONL.pend,null,{timeout:30000}).catch(()=>{});
R.rejoin={bobRole:await B.evaluate(()=>ONL.role),bobMsg:await B.evaluate(()=>document.getElementById('netStatus').textContent),aliceRoster:await A.evaluate(()=>netRosterNow().map(r=>r.name))};
// fouls back on
await A.evaluate(()=>document.getElementById('netFouls').click());await A.waitForFunction(()=>ONL.fouls!==false,null,{timeout:15000}).catch(()=>{});R.on=await ui(A);
console.log(JSON.stringify(R));await b.close();
const ok=R.before.alice.fouls==='On'&&R.before.alice.btn&&R.before.alice.kick===1&&R.before.bob.fouls==='On'&&!R.before.bob.btn&&R.before.bob.kick===0&&R.before.bob.refOn&&
  R.off.alice.fouls==='Off'&&R.off.bob.fouls==='Off'&&!R.off.bob.refOn&&!R.off.alice.refOn&&R.kicked.bobRole===null&&/removed you/.test(R.kicked.bobMsg)&&R.kicked.aliceRoster.join()==='Alice'&&
  R.rejoin.bobRole===null&&/removed you/.test(R.rejoin.bobMsg)&&R.rejoin.aliceRoster.join()==='Alice'&&R.on.fouls==='On'&&R.on.refOn&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS room rules: fouls on/off, remove a driver, kept out':'FAIL');if(!ok)console.log(srvLog.slice(-1500));await stop(ok?0:1);
