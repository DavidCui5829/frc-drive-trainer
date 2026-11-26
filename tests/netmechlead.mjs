// Dedicated snapshot room: the joiner's intake mesh moves on the first button press, while remote snapshots keep their buffer.
// node tests/netmechlead.mjs [dist]   (needs server/node_modules)
import { chromium } from 'playwright';
import {delayProxy} from './support/delay-proxy.mjs';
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
const oneWayMs=Number(process.env.SIM_TEST_ONE_WAY_MS)||0,inputJitterMs=Number(process.env.SIM_TEST_INPUT_JITTER_MS)||0;
const baselineInput=process.env.SIM_TEST_BASELINE_INPUT==='1';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8798',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
const links=new Map();   // joiner page -> its delaying proxy to the server room (null: a direct link)
async function player(name,robot){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb}));},[name,robot]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));
  // The joiner's link to this test's server room (port 8798): a delaying WebSocket proxy in this process
  // (tests/support/delay-proxy.mjs), so the page's own WebSocket sends at once as on a real network (Playwright's
  // routeWebSocket ran it through the page's main thread). In order, as a WebSocket delivers. Up: oneWayMs, and
  // inputJitterMs more for every fifth message, each due at least 1 ms after the one before; down: oneWayMs.
  let next=0,packets=0;
  links.set(p,oneWayMs>0?await delayProxy('ws://127.0.0.1:8798',()=>{
    const now=performance.now(),extra=++packets%5===0?inputJitterMs:0;
    next=Math.max(next+1,now+oneWayMs+extra);
    return next-now;
  },()=>oneWayMs):null);
  await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const J=[];for(let i=0;i<NJ;i++){const p=await player('P'+i,'5829');await p.evaluate(([c,u])=>netJoinWs(c,u),[code,links.get(p)?.url||RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});J.push(p);}
// this test measures the snapshot mode (rollback is the default since 2026-11-17): the leader picks it for the room
await J[0].evaluate(()=>{netSend({t:'lead',a:'rollback',v:false});});await J[0].waitForTimeout(500);
await J[0].evaluate(()=>{$('netMatch').click();});await J[0].waitForTimeout(4000);
const P=J[0];await P.evaluate(()=>{window.__noDraw=1;if(menuOpen)closeMenu();window.__w=false;window.__ly=0.8;window.__ap=()=>{RS.want=window.__w;RS.retract=!!window.__r;RS.shoot=!!window.__s;return {lx:0,ly:window.__ly,rx:window.__rx||0,a:!!window.__brake};};});await P.waitForTimeout(1500);await P.evaluate(()=>{window.__ly=0;});await P.waitForTimeout(1500);console.log('pos',JSON.stringify(await P.evaluate(()=>[+player.x.toFixed(2),+player.y.toFixed(2),+sdfAt(FMAP.sdfP,player.x,player.y).toFixed(2)])));
const press=async(v)=>P.evaluate(v=>new Promise(res=>{
  const angle=window.__slapA||RP.intake.angle||1.92;
  const shown=()=>-playerMesh.userData.comps.comp_1.node.rotation.z/angle;
  const hostRow=()=>ONL.snaps.at(-1).s.rb.find(r=>r[0]===ONL.me);
  const t0=performance.now(),d0=shown(),h0=hostRow()[18];
  window.__w=v===true;window.__r=v==='r';
  let first=null,full=null,host=null,maxLead=0,minFresh=Infinity;
  (function tk(){const t=performance.now()-t0,hr=hostRow()[18],d=shown();
    if(first==null&&Math.abs(d-d0)>0.03)first=Math.round(t);
    if(host==null&&Math.abs(hr-h0)>0.03)host=Math.round(t);
    if(full==null&&(v===true?d>0.97:d<0.03))full=Math.round(t);
    maxLead=Math.max(maxLead,(d-hr)*(v===true?1:-1));
    if(ONL.mech?.view)minFresh=Math.min(minFresh,Math.abs(ONL.mech.view.hoodDeg-hostRow()[20]));
    if(t>1500)res({shownStartsMs:first,newestHostStartsMs:host,shownDoneMs:full,d:+d.toFixed(2),maxLead,minFresh});else requestAnimationFrame(tk);
  })();
}),v);
const R={};for(const [k,v] of [['press1',true],['retract1','r'],['press2',true],['retract2','r'],['press3',true]]){R[k]=await press(v);console.log(k,JSON.stringify(R[k]));}
const shooter=await P.evaluate(()=>new Promise(resolve=>{
  const t0=performance.now(),base=RS.hoodDeg;
  window.__w=false;window.__s=true;
  let drawn=null,buffered=null,received=null;
  (function sample(){
    const elapsed=Math.round(performance.now()-t0),row=ONL.snaps.at(-1).s.rb.find(r=>r[0]===ONL.me);
    const model=RP.shot.hoodMin+playerMesh.userData.comps.comp_0.node.rotation.z*180/Math.PI;
    if(received===null&&Math.abs(row[20]-base)>.2)received=elapsed;
    if(drawn===null&&Math.abs(model-base)>.2)drawn=elapsed;
    if(buffered===null&&Math.abs(RS.hoodDeg-base)>.2)buffered=elapsed;
    if(elapsed>=950){window.__s=false;resolve({received,drawn,buffered});}else requestAnimationFrame(sample);
  })();
}));console.log('shooter',JSON.stringify(shooter));
const digital=await P.evaluate(async()=>{
  const inputOverride=window.__ap,bindings=S.keys,link=ONL.host,send=link.send;
  const edge=(type,options,flag,down)=>new Promise(resolve=>requestAnimationFrame(()=>{
    const start=performance.now(),base=ONL.inQ;
    let q=null,sent=null,ack=null;
    link.send=function(message,...args){
      if(q===null&&message.t==='in'&&message.q>base&&!!message[flag]===down){q=message.q;sent=performance.now()-start;}
      return send.call(this,message,...args);
    };
    window.dispatchEvent(type.startsWith('mouse')?new MouseEvent(type,options):new KeyboardEvent(type,options));
    const inDispatch=q!==null;
    (function sample(){
      const elapsed=performance.now()-start,row=ONL.snaps.at(-1).s.rb.find(r=>r[0]===ONL.me);
      if(q!==null&&row[31]>=q)ack=elapsed;
      if(ack!==null||elapsed>=350){link.send=send;resolve({inDispatch,sent,ack});}
      else requestAnimationFrame(sample);
    })();
  }));
  try{
    window.__ap=null;
    S.keys={...bindings,intake:'Mouse2'};
    const key={key:'x',code:'KeyX',cancelable:true},mouse={button:2,cancelable:true};
    return {brakeDown:await edge('keydown',key,'a',true),brakeUp:await edge('keyup',key,'a',false),
      intakeDown:await edge('mousedown',mouse,'w',true),intakeUp:await edge('mouseup',mouse,'w',false)};
  }finally{link.send=send;S.keys=bindings;window.__ap=inputOverride;}
});
console.log('digital',JSON.stringify(digital));
const controls={};
for(const [key,control] of [['drive','ly'],['turn','rx'],['brake','a']]){
  await P.waitForTimeout(260);
  controls[key]=await P.evaluate(({key,control})=>new Promise(resolve=>{
    const t0=performance.now(),q0=ONL.inQ;
    if(key==='drive')window.__ly=-.32;
    if(key==='turn')window.__rx=.42;
    if(key==='brake')window.__brake=true;
    let q=null,sent=null,ack=null,local=null,host=null;
    (function sample(){
      const elapsed=Math.round(performance.now()-t0),row=ONL.snaps.at(-1).s.rb.find(r=>r[0]===ONL.me);
      if(q===null){const issued=ONL.inputs.pending.find(p=>p.q>q0&&Math.abs(p[control])>.01);if(issued){q=issued.q;sent=elapsed;}}
      if(q!==null&&ack===null&&row[31]>=q)ack=elapsed;
      if(key==='drive'){
        if(local===null&&Math.hypot(player.vx,player.vy)>.05)local=elapsed;
        if(host===null&&Math.hypot(row[24],row[25])>.05)host=elapsed;
      }else if(key==='turn'){
        if(local===null&&Math.abs(player.w)>.05)local=elapsed;
        if(host===null&&Math.abs(row[26])>.05)host=elapsed;
      }
      if(elapsed>=420){window.__ly=window.__rx=0;window.__brake=false;resolve({sent,ack,local,host});}
      else requestAnimationFrame(sample);
    })();
  }),{key,control});
}
console.log('controls',JSON.stringify(controls));
const net=await P.evaluate(()=>{const Q=ONL.snaps,g=[];for(let i=1;i<Q.length;i++)g.push((Q[i].s.st-Q[i-1].s.st)*1000);g.sort((a,b)=>a-b);return {buffer:Math.round(ONL.delay),gapP50:+g[g.length>>1].toFixed(1),n:Q.length,rtt:+ONL.rtt.toFixed(1)};});console.log('net',JSON.stringify({oneWayMs,inputJitterMs,...net}));
let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
ok(net.gapP50<22,'the host sends about 60 snapshots a second ('+net.gapP50+' ms apart)');
ok(net.buffer<=55,'others are drawn '+net.buffer+' ms behind (70 at 30 a second)');
if(oneWayMs>0)ok(net.rtt>=2*oneWayMs,'the WebSocket round trip includes the injected latency');
ok(R.press1.shownDoneMs!=null&&R.press1.d===1&&R.retract1.d===0,'the intake deploys and retracts on the host');
for(const k of Object.keys(R))ok(R[k].shownStartsMs!=null&&R[k].shownStartsMs<=60&&R[k].shownStartsMs<=R[k].newestHostStartsMs,k+': the intake moves on this screen '+R[k].shownStartsMs+' ms after the button (the host\'s motion arrives at '+R[k].newestHostStartsMs+' ms)');
ok(Object.values(R).every(r=>r.maxLead<=.15&&r.minFresh<.001),'preview stays bounded and local shooter pose reaches the freshest available snapshot');
ok(shooter.drawn!==null&&shooter.received!==null&&shooter.buffered!==null&&shooter.drawn-shooter.received<=20&&shooter.buffered-shooter.drawn>=10,'local hood moves with the first host update, ahead of the buffered physics pose');
ok(Object.values(controls).every(c=>c.sent!==null&&c.ack!==null&&c.ack>=c.sent),'the server acknowledges drive, turn, and brake changes');
ok(Object.values(digital).every(c=>c.sent!==null&&c.ack!==null&&c.ack>=c.sent),'the server acknowledges both edges of real keyboard and mouse bindings');
ok(Object.values(digital).every(c=>c.inDispatch!==baselineInput),baselineInput?'the previous build waits for the next frame to send digital input':'digital input is sent during event dispatch');
ok(['drive','turn'].every(k=>controls[k].local!==null&&controls[k].host!==null),'both predicted and authoritative drivetrains respond');
ok(R.press3.d===1&&R.retract2.d===0,'it ends where the host has it');
console.log('ERRORS',JSON.stringify(errs));try{srv.kill('SIGTERM');}catch(e){}site.close();await b.close();for(const l of links.values())await l?.close();process.exit(bad||errs.length?1:0);
