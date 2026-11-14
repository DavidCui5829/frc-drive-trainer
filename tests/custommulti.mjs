// Two isolated browsers run the real room handshake and model loader over an ordered local transport.
// No signalling server, production API writes, or shared browser storage are used.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),slowJoin=process.argv.includes('--slow-join'),fallback=process.argv.includes('--fallback');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const pages=[],contexts=[],errors=[],packets=[];let commFix=null;/* the approved community robot the robots API serves to both browsers */const queues=Array.from({length:4},()=>Promise.resolve());
try{
  for(let i=0;i<2;i++){
    const context=await browser.newContext({viewport:{width:640,height:420}}),page=await context.newPage();contexts.push(context);pages.push(page);page.on('pageerror',e=>errors.push(i+': '+e.message));
    await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','GLTFExporter.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
      {const m=/\/api\/robots(\?model=(c[0-9a-f]{8}))?$/.exec(u.split('&')[0]);if(m){if(!commFix)return r.fulfill({status:503,body:''});return m[2]?r.fulfill({body:commFix.glb,contentType:'model/gltf-binary'}):r.fulfill({contentType:'application/json',body:JSON.stringify({robots:[commFix.row]})});}}
      return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
    await page.addInitScript(i=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',driverName:i?'Joiner':'Host'}));},i);
    await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
    await page.exposeFunction('sendRoomMessage',m=>{
      const bulk=!!m.$bulk,q=i*2+(bulk?1:0);if(bulk){const buf=Buffer.from(m.$bulk),n=buf.readUInt32BE(0),logical=JSON.parse(buf.subarray(4,4+n));let off=4+n;for(const [k,len]of logical._a||[]){logical[k]={$ab:Array.from(buf.subarray(off,off+len))};off+=len;}delete logical._a;packets.push(logical);}else packets.push(m);
      queues[q]=queues[q].then(()=>pages[1-i].evaluate(m=>{
        const decode=x=>x&&typeof x==='object'?(x.$ab?Uint8Array.from(x.$ab).buffer:Array.isArray(x)?x.map(decode):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,decode(v)]))):x;
        if(m.$bulk){__roomConn.bulk.onmessage({data:Uint8Array.from(m.$bulk).buffer});return;}
        const d=decode(m);if(window.__roomSide==='host')netHostData(window.__roomConn,d);else netClientData(d);
      },m));queues[q].catch(e=>errors.push(e.message));});
    await page.evaluate(fallback=>{window.__noReload=true;paused=true;window.__assetChannels=[];const Channel=RobotRoom.Channel;RobotRoom.Channel=class extends Channel{constructor(o){super(o);__assetChannels.push(this);}};
      window.__roomConn={open:true,dataChannel:{bufferedAmount:0},send:m=>{
      const encode=x=>x instanceof ArrayBuffer?{$ab:Array.from(new Uint8Array(x))}:ArrayBuffer.isView(x)?{$ab:Array.from(new Uint8Array(x.buffer,x.byteOffset,x.byteLength))}:x&&typeof x==='object'?(Array.isArray(x)?x.map(encode):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,encode(v)]))):x;sendRoomMessage(encode(m));},close(){this.open=false;}};
      const bulk={readyState:'open',bufferedAmount:0,send:buf=>{const m={$bulk:Array.from(new Uint8Array(buf))};if(window.__bulkHeld)window.__bulkQueue.push(m);else sendRoomMessage(m);}};
      if(!fallback)__roomConn.peerConnection={createDataChannel:label=>label==='robots'?bulk:{readyState:'closed'}};
      netFast(__roomConn,d=>window.__roomSide==='host'?netHostData(__roomConn,d):netClientData(d));},fallback);
  }
  const [A,B]=pages,fixture=(await fs.readFile('tests/fixtures/optimizeglb/twin.glb')).toString('base64');
  const draft=await A.evaluate(async b=>{nav('robots');$('rImport').click();await __ri.readFiles([new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],'twin.glb')]);__ri.go(3);Object.assign(RI_EDITOR.vals,{team:'7777',name:'Private room draft'});if(!await __ri.saveDraft())throw new Error($('riStatus').textContent);const d=RI_EDITOR.draft,p=JSON.parse(JSON.stringify(d.profile)),buf=await riGet('glb','draft:'+d.key);ROBOTS[d.key]._token='PRIVATE_UPLOAD_KEY';await new Promise(ok=>swapRobot(d.key,ok));nav('online');let s='';for(const x of new Uint8Array(buf))s+=String.fromCharCode(x);return {key:d.key,profile:p,bytes:btoa(s)};},fixture);
  // the joiner's community robot comes from the robots API, as for every driver (2026-11-14: it is no longer sent between drivers)
  commFix={row:{id:'c12345678',team:'1706',name:'Community drive base',kind:'none',info:{num:'1706',name:'Community drive base',tags:['Community']},profile:Object.assign({},draft.profile,{mass:56,moi:6.2,noNet:true})},glb:Buffer.from(draft.bytes,'base64')};
  await B.evaluate(async()=>{await communityRefresh();await commModel('c12345678');await new Promise(ok=>swapRobot('c12345678',ok));nav('online');});
  const buttons=await Promise.all(pages.map(async p=>{return p.evaluate(()=>['p1Rob','p2Rob','onRob','lbyRobs'].every(id=>!!$(id).querySelector('[data-k="'+S.robot+'"]'))); }));assert.ok(buttons.every(Boolean),'custom robots appear in all player/online pickers');
  await A.evaluate(()=>{window.__roomSide='host';netBegin('host');ONL.peer={};ONL.code='TEST';});
  if(slowJoin){
    await B.evaluate(()=>{NET_LIM.hello=6000;});
    await A.evaluate(()=>{const send=RobotRoom.Channel.prototype.sendAsset;let first=true;RobotRoom.Channel.prototype.sendAsset=async function(...args){if(first){first=false;await new Promise(ok=>setTimeout(ok,11000));}return send.apply(this,args);};});
  }
  const joinStarted=Date.now();
  const hello=await B.evaluate(async()=>{await netPrepareRobot(S.robot);window.__roomSide='client';ONL.pend='join';ONL.host=window.__roomConn;ONL.peer={};return {t:'hello',v:NET_V,...netInfo()};});
  await A.evaluate(d=>netHostData(window.__roomConn,d),hello);
  await B.waitForFunction(()=>ONL.role==='client',null,{timeout:90000});await A.waitForFunction(()=>ONL.conns.size===1,null,{timeout:90000});
  if(slowJoin){assert.ok(Date.now()-joinStarted>=11000);assert.ok(packets.filter(m=>m.t==='wait'&&m.keep).length>=2,'model preparation keeps a live join from timing out');}
  await A.evaluate(()=>netHostTick(performance.now()+1000));await B.waitForFunction(()=>SPLIT.c.length===2,null,{timeout:30000});
  const state=await Promise.all(pages.map(p=>p.evaluate(()=>({own:S.robot,contexts:SPLIT.c.map(c=>({key:c.S.robot,kind:c.RP.kind,model:c.RP.model,real:!!c.ROBOT3D,components:!!c.mesh.userData.comps})),wire:snapBuild().base.rb.map(r=>r[1])}))));
  assert.equal(state[0].own,draft.key);assert.equal(state[1].own,'c12345678');assert.ok(state.every(s=>s.contexts.length===2&&s.contexts.every(c=>c.real&&c.components)),'remote custom drive base and shooter use their actual CAD');assert.ok(state[0].wire.includes('c12345678')&&state[0].wire.filter(k=>k!=='c12345678').every(k=>RobotKey(k)),'the draft travels as a room robot, the community robot by its id');
  assert.ok(!JSON.stringify(packets.filter(m=>m&&m.t==='robot')).includes('Community drive base'),'the community robot model is never sent between drivers');
  for(const p of pages){const intact=await p.evaluate(()=>{const k=snapBuild().base.rb.map(r=>r[1]).find(k=>ROBOTS[k]?.shot&&ROBOTS[k].kind!=='none'),a=netRoomAsset(k),P=ROBOTS[k],before=JSON.stringify(a.manifest),angle=P.shot.hoodMin,top=P.hop.top;
    P.shot.hoodMin+=.01;P.hop.top+=.01;const same=JSON.stringify(a.manifest)===before;P.shot.hoodMin=angle;P.hop.top=top;return same;});assert.ok(intact,'runtime tuning/net geometry must not mutate the hashed room manifest');}
  assert.ok(!JSON.stringify(packets).includes('PRIVATE_UPLOAD_KEY'),'private fields never leave the browser');const chunks=packets.filter(m=>m.op==='chunk');assert.ok(chunks.length>0&&chunks.every(m=>m.bytes.$ab.length<=16384));
  // Backpressure on a model stream must not block the actual reliable fuel keyframe stream.
  if(!fallback){const seq=await B.evaluate(()=>ONL.lastK);
  await A.evaluate(async()=>{const old=netRoomAsset(netWireRobot(S.robot)),a=await RobotRoom.makeAsset(old.manifest.profile,{...old.manifest.info,name:'Second model during play'},old.bytes);
    window.__bulkHeld=true;window.__bulkQueue=[];__roomConn.bulk.bufferedAmount=300000;window.__transferDone=false;window.__secondTransfer=__assetChannels[0].sendAsset(a).then(()=>{__transferDone=true;});
    for(const c of ONL.conns.keys())c.needFull=true;netHostTick(Math.max(performance.now(),ONL.lastSnap)+1000);});
  await B.waitForFunction(k=>ONL.lastK>k,seq,{timeout:10000});
  assert.equal(await A.evaluate(()=>__transferDone),false,'model transfer remains blocked while a new fuel keyframe gets through');
  await A.evaluate(async()=>{__bulkHeld=false;__roomConn.bulk.bufferedAmount=0;for(const m of __bulkQueue)await sendRoomMessage(m);__bulkQueue=[];await __secondTransfer;});
  assert.equal(await A.evaluate(()=>__transferDone),true,'blocked model transfer resumes and is acknowledged');}
  // robots change in the room, in place (no reload, no rejoin): the joiner to a built-in robot and back to its community robot,
  // the host to a built-in robot; everyone sees the new robots
  await B.evaluate(()=>{window.__samePage=1;});
  const hostRow=k=>A.waitForFunction(k=>{netHostTick(Math.max(performance.now(),ONL.lastSnap)+1000);const c=SPLIT.c.find(x=>x.remote);return c&&c.S.robot===k;},k,{timeout:30000});
  await B.evaluate(()=>netChangeRobot('9995'));await hostRow('9995');
  assert.equal(await B.evaluate(()=>[window.__samePage,ONL.role,SPLIT.c[0].S.robot,SPLIT.c[0].RP.key,!!SPLIT.c[0].mesh.parent].join()),'1,client,9995,9995,true','joiner changed robot in place');
  const wireC=await B.evaluate(async()=>{await netPrepareRobot('c12345678');return netWireRobot('c12345678');});
  await B.evaluate(()=>netChangeRobot('c12345678'));await hostRow(wireC);
  assert.equal(await A.evaluate(k=>{const c=SPLIT.c.find(x=>x.remote);return c.RP.kind+','+!!c.ROBOT3D+','+(c.S.robot===k);},wireC),'none,true,true','the host drives the community robot the joiner switched to');
  await A.evaluate(()=>netChangeRobot('5829'));await B.waitForFunction(()=>{const h=SPLIT.c.find(c=>c.netId===0);return h&&h.S.robot==='5829';},null,{timeout:30000});
  assert.equal(await A.evaluate(()=>[ONL.role,SPLIT.c[0].S.robot,SPLIT.c.length].join()),'host,5829,2','host changed robot in place');
  // no robot reset in a room (it moved every robot and put the fuel back)
  for(const p of pages)assert.equal(await p.evaluate(()=>{let n=0;const o=window.resetAll;window.resetAll=(...a)=>{n++;return o(...a);};fullReset();userResetAll();window.resetAll=o;return n+','+$('b-reset').hidden+','+(menuOpen&&closeMenu(),openPause(),pmOpen&&$('pmRestart').hidden);}),'0,true,true','no robot reset online');
  await A.evaluate(()=>{if(pmOpen)closePause();});await B.evaluate(()=>{if(pmOpen)closePause();});
  await A.evaluate(()=>netLeave(true));await B.waitForFunction(()=>!ONL.role,null,{timeout:10000});
  for(const p of pages){const result=await p.evaluate(async()=>{S.p2={robot:S.robot,alliance:'red',station:3};await startSplit('free');return {keys:SPLIT.c.map(c=>c.S.robot),real:SPLIT.c.every(c=>c.ROBOT3D&&c.mesh.userData.comps)};});assert.ok(result.real&&result.keys[0]===result.keys[1]);
    // splitscreen: player 2 changes robot while the split runs (in place)
    const sw=await p.evaluate(async()=>{const s0=SPLIT;splitSetRobot(1,'9995');await new Promise(ok=>setTimeout(ok,1500));return [SPLIT===s0,SPLIT.c[1].S.robot,SPLIT.c[1].RP.key,!!SPLIT.c[1].mesh.parent].join();});assert.equal(sw,'true,9995,9995,true','splitscreen robot changed in place');
    await p.evaluate(()=>endSplit());}
  // A fresh browser has neither draft nor room models; importing their replay must fail explicitly, not show 5829.
  const missing=await B.evaluate(async()=>{const k='n'+'0'.repeat(32);let msg='';const old=toast;window.toast=t=>{msg=t;};try{await repWatch({robots:[{robot:k,robotName:'Missing custom robot'}]});}finally{window.toast=old;}return msg;});assert.match(missing,/not available/);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({transport:fallback?'reliable fallback':'isolated model stream',state,modelChunks:chunks.length,missing}));console.log('PASS private drafts/community robots: room transfer, exact models, split pickers and explicit missing replay ERRORS []');
}finally{for(const c of contexts)await c.close();await browser.close();}
function RobotKey(k){return /^n[0-9a-f]{32}$/.test(k);}
