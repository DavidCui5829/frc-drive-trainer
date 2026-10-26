// Online room screen, end to end with real PeerJS between two browsers:
// wrong code, invite link join, lobby slots, moving seats, starting spot, host switching alliance, renaming,
// start match (joiners go to the field), robot change by a joiner (reload + rejoin), robot change by the host
// (reload + same code + joiners reconnect), an older page refused with a clear message, and the host closing the room.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0=/^https?:/.test(arg)?arg.replace(/\/?$/,'/'):'file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[],R={},T0=Date.now(),t=()=>((Date.now()-T0)/1000).toFixed(0)+'s';
async function mk(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:900,height:600} });
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:"application/json",headers:{"Access-Control-Allow-Origin":"*"},body:"{\"iceServers\":[]}"});if(/\/api\/rooms/.test(u))return r.fulfill({status:r.request().method()==='OPTIONS'?204:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type'},body:'{"rooms":[],"ok":true}'});   // the open-rooms list (tested in rooms.mjs)
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(cfg.driverName+' console: '+m.text().slice(0,200));});
  return {b,page};}
const ready=async(p)=>{await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});await p.evaluate(()=>{window.__noDraw=true;});};
const go=async(p,u)=>{await p.goto(u,{waitUntil:'commit',timeout:120000});await ready(p);};
const HA=await mk({robot:'5829',alliance:'blue',station:2,driverName:'Host'}),HB=await mk({robot:'9995',alliance:'blue',station:2,driverName:'Joiner'});
const A=HA.page,B=HB.page;await go(A,URL0);await go(B,URL0);
const step=async(name,fn)=>{try{R[name]=await fn();}catch(e){R[name]='ERROR '+e.message.split('\n')[0];}console.log(t(),name,JSON.stringify(R[name]));};
await step('host',async()=>{await A.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
  return await A.evaluate(()=>({code:ONL.code,lobby:!document.getElementById('onLobby').hidden,codeShown:document.getElementById('netCodeOut').textContent,link:netLink()}));});
const code=R.host.code;
await step('wrongCode',async()=>{await B.evaluate(()=>{nav('online');document.getElementById('netCodeIn').value='ZZZZ';document.getElementById('netJoin').click();});
  await B.waitForFunction(()=>!ONL.pend&&/No room/.test(document.getElementById('netStatus').textContent),null,{timeout:60000});return await B.evaluate(()=>({msg:document.getElementById('netStatus').textContent,retry:!document.getElementById('netRetryRow').hidden}));});
await step('linkJoin',async()=>{await go(B,URL0+'?room='+code);await B.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:120000});
  return await B.evaluate(()=>({search:location.search,lobby:menuOpen&&mScreen==='online'&&!document.getElementById('onLobby').hidden,slots:[...document.querySelectorAll('#netSlots .lby-slot')].map(e=>e.className.replace('lby-slot','').trim()+':'+e.querySelector('b').textContent),seat:[S.alliance,S.station]}));});
const jctx=()=>A.evaluate(()=>{const c=SPLIT.c.find(x=>x.remote);return c?{name:c.name,robot:c.S.robot,al:c.S.alliance,st:c.S.station,y:+c.player.y.toFixed(2),sy:c.S.start&&c.S.start.y}:null;});
await step('moveSeat',async()=>{await B.evaluate(()=>document.querySelector('#netSlots .lby-slot.open[data-al="red"][data-st="3"]').click());
  await A.waitForFunction(()=>{const c=SPLIT.c.find(x=>x.remote);return c&&c.S.alliance==='red'&&c.S.station===3;},null,{timeout:20000});await B.waitForFunction(()=>S.alliance==='red'&&S.station===3,null,{timeout:20000});
  return {host:await jctx(),joiner:await B.evaluate(()=>[S.alliance,S.station,SPLIT.c[0].mesh!==null])};});
await step('startSpot',async()=>{await B.evaluate(()=>setStart({y:2.0,x:null,free:false,under:false}));await A.waitForFunction(()=>{const c=SPLIT.c.find(x=>x.remote);return c&&Math.abs(c.S.start.y-2.0)<1e-6&&Math.abs(c.player.y-(W-2.0))<0.3;},null,{timeout:20000});return await jctx();});
await step('hostSwitch',async()=>{await A.evaluate(()=>document.getElementById('netSwitch').click());await A.waitForFunction(()=>S.alliance==='red',null,{timeout:10000});
  await B.waitForFunction(()=>{const h=SPLIT.c.find(c=>c.netId===0);return h&&h.S.alliance==='red';},null,{timeout:20000});return await A.evaluate(()=>[S.alliance,S.station]);});
await step('rename',async()=>{await B.evaluate(()=>{openNameDlg();document.getElementById('nameIn').value='Jo2';document.getElementById('nameForm').requestSubmit();});
  await A.waitForFunction(()=>{const c=SPLIT.c.find(x=>x.remote);return c&&c.name==='Jo2';},null,{timeout:20000});return (await jctx()).name;});
await step('startMatch',async()=>{await A.evaluate(()=>document.getElementById('netMatch').click());await B.waitForFunction(()=>match.on&&!menuOpen,null,{timeout:20000});return await B.evaluate(()=>({on:match.on,phase:match.phase,menu:menuOpen}));});
await step('seatLockedInMatch',async()=>{await B.evaluate(()=>netAskSeat('blue',1));await B.waitForTimeout(3000);return (await jctx()).al;});
await step('endMatch',async()=>{await A.evaluate(()=>{openMenu();nav('online');document.getElementById('netFree').click();});await B.waitForFunction(()=>!match.on,null,{timeout:20000});return await A.evaluate(()=>match.on);});
await step('joinerRobotChange',async()=>{await B.evaluate(()=>{openMenu();nav('online');});await B.evaluate(()=>document.querySelector('#lbyRobs [data-k="5829"]').click());
  await B.waitForTimeout(2000);await ready(B);await B.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:150000});
  await A.waitForFunction(()=>{const c=SPLIT.c.find(x=>x.remote);return c&&c.S.robot==='5829';},null,{timeout:30000});return {host:await jctx(),joiner:await B.evaluate(()=>[S.robot,ONL.code,S.alliance,S.station])};});
await step('hostRobotChange',async()=>{await A.evaluate(()=>document.querySelector('#lbyRobs [data-k="9995"]').click());
  await A.waitForTimeout(2000);await ready(A);await A.waitForFunction(()=>ONL.role==='host',null,{timeout:150000});
  await B.waitForFunction(c=>ONL.role==='client'&&ONL.code===c&&ONL.snaps.length>2&&SPLIT.c.some(x=>x.netId===0&&x.S.robot==='9995'),code,{timeout:180000});
  return {hostCode:await A.evaluate(()=>[ONL.code,S.robot,SPLIT.c.length]),joiner:await B.evaluate(()=>[ONL.code,S.robot])};});
await step('oldVersionRefused',async()=>B.evaluate(code=>new Promise(res=>{const p=new Peer(undefined,{debug:0,config:NET_ICE});p.on('open',()=>{const c=p.connect(netRoom(code),{reliable:true});c.on('open',()=>c.send({t:'hello',v:1,name:'Old',robot:'5829',alliance:'blue',station:1}));c.on('data',d=>{if(d.t==='bye'){res(d.why);p.destroy();}});});setTimeout(()=>res('timeout'),60000);}),code));
await step('hostCloses',async()=>{await A.evaluate(()=>document.getElementById('netLeaveB').click());await B.waitForFunction(()=>!ONL.role&&!ONL.pend,null,{timeout:30000});
  return await B.evaluate(()=>({msg:document.getElementById('netStatus').textContent,menu:menuOpen&&mScreen}));});
console.log('ERRORS',JSON.stringify(errs));
const ok=R.host.lobby&&R.host.codeShown===code&&/\?room=/.test(R.host.link)&&/No room/.test(R.wrongCode.msg)&&R.wrongCode.retry&&R.linkJoin.search===''&&R.linkJoin.lobby&&R.linkJoin.slots.some(x=>/me:Joiner/.test(x))&&R.linkJoin.slots.some(x=>/Host/.test(x))&&
  R.moveSeat.host&&R.moveSeat.host.al==='red'&&R.startSpot.sy===2&&Array.isArray(R.hostSwitch)&&R.hostSwitch[0]==='red'&&R.rename==='Jo2'&&R.startMatch.on&&!R.startMatch.menu&&R.seatLockedInMatch==='red'&&R.endMatch===false&&
  R.joinerRobotChange.host&&R.joinerRobotChange.host.robot==='5829'&&R.joinerRobotChange.host.al==='red'&&R.hostRobotChange.hostCode&&R.hostRobotChange.hostCode[0]===code&&/different versions/.test(R.oldVersionRefused)&&/closed the room/.test(R.hostCloses.msg)&&!errs.length;
console.log(ok?'PASS':'FAIL');await HA.b.close();await HB.b.close();process.exit(ok?0:1);
