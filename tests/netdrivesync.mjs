// Server room, one joiner: what used to put the joiner's own robot out of step with the host's copy of it.
//  1. a single-player 3-2-1 still counting when the room is entered is cleared (it never finished online: the page held its
//     robot disabled for the whole session);
//  2. the host drives the joiner's robot with the JOINER's driving settings (a 50 % practice speed limit holds on the host), also
//     when they are changed in the room;
//  3. the joiner's prediction carries the fuel on board as weight;
//  4. the joiner's robot is disabled on the match clock, ahead of the snapshots (end of AUTO, the 3 s pause, end of match);
//  5. driving hard at 130 ms ping, the corrections to the joiner's robot stay small;
//  6. a stall in arriving updates does not make the page run its robot at the wrong pace.   node tests/netdrivesync.mjs [dist]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor'),NJ=1;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8799,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8799',RELAY='http://127.0.0.1:8800';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8800',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});
process.on('exit',()=>{try{srv.kill('SIGTERM');}catch(e){}});   // also when the test fails: a server left running keeps its port
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
async function player(name,robot){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb,speedLimit:50}));},[name,robot]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const J=[];for(let i=0;i<NJ;i++){const p=await player('P'+i,'5829');await p.evaluate(()=>{CDOWN.t=0.8;cdownDraw();});await p.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});J.push(p);}

const P=J[0];let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
// 130 ms of ping: every message 65 ms late each way
await P.evaluate(lag=>{const orig=netClientData;window.netClientData=d=>setTimeout(()=>orig(d),lag);const h=ONL.host,snd=h.send.bind(h);h.send=(...a)=>setTimeout(()=>snd(...a),lag);},65);
await P.evaluate(()=>{window.__noDraw=1;if(menuOpen)closeMenu();window.__st={lx:0,ly:0,rx:0};window.__ap=()=>window.__st;});await P.waitForTimeout(2500);
const cd=await P.evaluate(()=>({t:CDOWN.t,hidden:$('cdown').hidden,enabled:robotsEnabled()}));
ok(cd.t===0&&cd.hidden&&cd.enabled,'1. the single-player countdown is cleared on entering the room ('+JSON.stringify(cd)+')');
const hostSpeed=()=>{const L=ONL.snaps[ONL.snaps.length-1],r=L&&L.s.rb.find(r=>r[0]===ONL.me);return r?Math.hypot(r[24]||0,r[25]||0):0;};
// full stick one way, then the other (one of them is away from the alliance wall): top speeds over both, corrections over the whole run
const run=async(secs)=>P.evaluate(async([secs,hs])=>{const host=new Function('return ('+hs+')()'),c0=NETSTAT.corr,t0=performance.now();let top=0,mine=0;
  for(const ly of [1,-1,1]){const t1=performance.now();__st={lx:0,ly,rx:0};while(performance.now()-t1<secs*1000){await new Promise(r=>requestAnimationFrame(r));top=Math.max(top,host());mine=Math.max(mine,Math.hypot(player.vx,player.vy));}}
  __st={lx:0,ly:0,rx:0};await new Promise(r=>setTimeout(r,900));
  return {hostTop:+top.toFixed(2),myTop:+mine.toFixed(2),corrCmPerS:+((NETSTAT.corr-c0)/((performance.now()-t0)/1000)*100).toFixed(1)};},[secs,hostSpeed.toString()]);
const lim=await run(1.3);console.log('50 % limit',JSON.stringify(lim));
ok(lim.hostTop>2.2&&lim.hostTop<2.95&&lim.myTop<2.95,'2. the host holds the joiner to the joiner\'s own 50 % speed limit (host top '+lim.hostTop+' m/s, this page '+lim.myTop+'; 2.65 is 50 %)');
ok(lim.corrCmPerS<12,'5. driving there and back at 130 ms ping: '+lim.corrCmPerS+' cm/s of corrections (53 with the host on its own settings)');
await P.evaluate(()=>{SPLIT.c[0].S.speedLimit=100;});await P.waitForTimeout(1800);
const full=await run(1.0);console.log('100 % limit',JSON.stringify(full));
ok(full.hostTop>3.3,'2. changed in the room: at 100 % the host lets it reach '+full.hostTop+' m/s');
ok(full.corrCmPerS<12,'5. full speed there and back at 130 ms ping: '+full.corrCmPerS+' cm/s of corrections');
// 6. a stall on this page (updates held back, then all at once) must not read as a host running fast or slow
await P.evaluate(()=>{const t=performance.now();while(performance.now()-t<350){}});await P.waitForTimeout(2600);
const stall=await run(1.0),rate=await P.evaluate(()=>[ONL.rate,+(ONL.rateRaw||1).toFixed(3)]);console.log('after a 350 ms stall',JSON.stringify(stall),JSON.stringify(rate));
ok(rate[0]===1&&stall.corrCmPerS<15,'6. after a 350 ms stall the host still reads as running at real time ('+rate[1]+') and corrections stay at '+stall.corrCmPerS+' cm/s');
const mass=await P.evaluate(()=>({m:+player.m.toFixed(3),want:+(S.mass+RS.held*BALL_M).toFixed(3),held:RS.held,base:S.mass}));
ok(Math.abs(mass.m-mass.want)<1e-6&&Math.abs(mass.want-(mass.base+mass.held*0.215))<1e-6,'3. the fuel on board is weight in the prediction ('+mass.held+' fuel: '+mass.m+' kg)');
const en=await P.evaluate(()=>{const keep=[ONL.tSSnap,ONL.tSL,match.on],f=(ph,left,ahead)=>{ONL.tSSnap={s:{m:[1,ph,left,0,0]}};ONL.tSL=ONL.pv-ahead*1000;return netOwnEnabled();};match.on=true;
  const r={autoRunning:f('auto',5,0.25),autoEndsBeforeMyControlsLand:f('auto',0.1,0.25),pause:f('delay',2,0.25),pauseEndsFirst:f('delay',0.1,0.25),teleop:f('teleop',60,0.25),matchEndsFirst:f('teleop',0.1,0.25),post:f('post',0,0.25)};[ONL.tSSnap,ONL.tSL,match.on]=keep;return r;});
console.log('enabled ahead',JSON.stringify(en));
ok(en.autoRunning&&!en.autoEndsBeforeMyControlsLand&&!en.pause&&en.pauseEndsFirst&&en.teleop&&!en.matchEndsFirst&&!en.post,'4. disabled and enabled on the match clock, ahead of the snapshots');
console.log('ERRORS',JSON.stringify(errs));try{srv.kill('SIGTERM');}catch(e){}site.close();await b.close();process.exit(bad||errs.length?1:0);
