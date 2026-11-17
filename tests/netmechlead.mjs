// Server room, one joiner: the host sends up to 60 snapshots a second (the joiner draws the others ~40 ms behind, not 70), and
// the joiner's own intake answers the button at once after the first press and retract taught it what they do (first: the
// host's delayed picture).   node tests/netmechlead.mjs [dist]   (needs server/node_modules)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor'),NJ=1;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8797,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8797',RELAY='http://127.0.0.1:8798';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8798',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
async function player(name,robot){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb}));},[name,robot]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const J=[];for(let i=0;i<NJ;i++){const p=await player('P'+i,'5829');await p.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});J.push(p);}
// this test measures the snapshot mode (rollback is the default since 2026-11-17): the leader picks it for the room
await J[0].evaluate(()=>{netSend({t:'lead',a:'rollback',v:false});});await J[0].waitForTimeout(500);
await J[0].evaluate(()=>{$('netMatch').click();});await J[0].waitForTimeout(4000);
const P=J[0];await P.evaluate(()=>{window.__noDraw=1;if(menuOpen)closeMenu();window.__w=false;window.__ly=0.8;window.__ap=()=>{RS.want=window.__w;RS.retract=!!window.__r;return {lx:0,ly:window.__ly,rx:0};};});await P.waitForTimeout(1500);await P.evaluate(()=>{window.__ly=0;});await P.waitForTimeout(1500);console.log('pos',JSON.stringify(await P.evaluate(()=>[+player.x.toFixed(2),+player.y.toFixed(2),+sdfAt(FMAP.sdfP,player.x,player.y).toFixed(2)])));
const press=async(v)=>P.evaluate(v=>new Promise(res=>{const t0=performance.now(),d0=RS.deploy;if(v==='r'){window.__w=false;window.__r=true;v=false;}else{window.__r=false;window.__w=v;}let first=null,full=null,host=null;const h0=(ONL.snaps[ONL.snaps.length-1].s.rb.find(r=>r[0]===ONL.me)||[])[18];
  (function tk(){const t=performance.now()-t0,hr=(ONL.snaps[ONL.snaps.length-1].s.rb.find(r=>r[0]===ONL.me)||[])[18];if(first==null&&Math.abs(RS.deploy-d0)>0.03)first=Math.round(t);if(host==null&&Math.abs(hr-h0)>0.03)host=Math.round(t);if(full==null&&(v?RS.deploy>0.97:RS.deploy<0.03))full=Math.round(t);
    if(t>1500)res({shownStartsMs:first,newestHostStartsMs:host,shownDoneMs:full,d:+RS.deploy.toFixed(2),up:ONL.mech&&ONL.mech.up,down:ONL.mech&&ONL.mech.down});else requestAnimationFrame(tk);})();}),v);
const R={};for(const [k,v] of [['press1',true],['retract1','r'],['press2',true],['retract2','r'],['press3',true]]){R[k]=await press(v);console.log(k,JSON.stringify(R[k]));}
const net=await P.evaluate(()=>{const Q=ONL.snaps,g=[];for(let i=1;i<Q.length;i++)g.push((Q[i].s.st-Q[i-1].s.st)*1000);g.sort((a,b)=>a-b);return {buffer:Math.round(ONL.delay),gapP50:+g[g.length>>1].toFixed(1),n:Q.length};});console.log('net',JSON.stringify(net));
let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
ok(net.gapP50<22,'the host sends about 60 snapshots a second ('+net.gapP50+' ms apart)');
ok(net.buffer<=55,'others are drawn '+net.buffer+' ms behind (70 at 30 a second)');
ok(R.press1.shownDoneMs!=null&&R.press1.d===1&&R.retract1.d===0,'the intake deploys and retracts on the host');
for(const k of ['press2','retract2','press3'])ok(R[k].shownStartsMs!=null&&R[k].shownStartsMs<=60&&R[k].shownStartsMs<R[k].newestHostStartsMs,k+': the intake moves on this screen '+R[k].shownStartsMs+' ms after the button (the host\'s motion arrives at '+R[k].newestHostStartsMs+' ms)');
ok(R.press3.d===1&&R.retract2.d===0,'it ends where the host has it');
console.log('ERRORS',JSON.stringify(errs));try{srv.kill('SIGTERM');}catch(e){}site.close();await b.close();process.exit(bad||errs.length?1:0);
