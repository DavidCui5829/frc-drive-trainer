/* Experimental full-room input rollback. Kept separate from the snapshot/prediction mode and off by default.
   Frames are 20 ms, containing all 80 original 0.25 ms physics substeps. Transports and room ownership are unchanged. */
const NET_ROOM_MS=20,NET_ROOM_DELAY=1;
function netRoomEffect(fn,args){const R=NETROOM;if(!R?.inStep)return false;
  R.effects.get(R.frame).push({fn,args:Array.from(args),id:CUR?.netId});return true;}
function netRoomApply(c){const v=NETROOM.controls.get(c.netId)||NetRollback.ZERO;[stick.lx,stick.ly,stick.rx]=v;stick.a=!!v[3];stick.b=!!v[4];RS.want=!!v[5];RS.shoot=!!v[6];RS.eject=!!v[7];RS.retract=!!v[8];}
function netRoomControl(c){return NetRollback.control([c.stick.lx,c.stick.ly,c.stick.rx,+!!c.stick.a,+!!c.stick.b,+!!c.RS.want,+!!c.RS.shoot,+!!c.RS.eject,+!!c.RS.retract]);}
function netRoomSignature(){return JSON.stringify(simLayout());}
function netRoomCreate(epoch){if(NETROOM)netRoomStop();const R={epoch,phase:'prepare',born:performance.now(),home:SPLIT.c[0],effects:new Map(),emitted:-1,nextSample:NET_ROOM_DELAY,
  ready:new Set(),acks:new Map(),checks:new Map(),lastSend:0,lastCheck:0,lastRecovery:0,hostFrame:0,samples:new Map(),inStep:false,signature:netRoomSignature()};
  NETROOM=R;paused=true;NET_DOFF.x=NET_DOFF.y=NET_DOFF.th=0;ONL.snaps=[];ONL.ph=null;ONL.kf=null;
  try{const url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'],{type:'text/javascript'}));R.worker=new Worker(url);URL.revokeObjectURL(url);
    R.worker.onmessage=()=>{if(NETROOM===R&&performance.now()-ONL.lastRaf>150)frame(performance.now(),true);};}catch{}
  return R;}
function netRoomSession(R){R.session=new NetRollback.Session({players:SPLIT.c.filter(c=>!c.ghost).map(c=>c.netId),history:32,predict:12,save:simSave,load:simLoad,
  advance:(f,controls)=>{const C=SPLIT.c;R.home=C[0];R.inStep=true;R.frame=f;R.controls=controls;R.effects.set(f,[]);SPLIT.c=[...C].sort((a,b)=>a.netId-b.netId);
    try{for(let i=0;i<80;i++)step();}finally{useCtx(R.home);SPLIT.c=C;R.inStep=false;}}});
  for(const id of R.session.players)for(let f=0;f<NET_ROOM_DELAY;f++)R.session.submit(id,f,R.initial?.[id]||NetRollback.ZERO);
}
async function netRoomPrepare(R){
  // Build collision fields for each actual robot height on every participant, including clients that formerly only drew it.
  for(const c of SPLIT.c){netInCtx(c,()=>{FMAP.sdfP=buildSDF(bodyHeight());FMAP.sdfN=null;});}
  for(const c of SPLIT.c)if(importedShooter(c.RP))await prepareImportedShooter(c.RP);
  const q=[],seen=new Set();for(const c of SPLIT.c){const sh=c.RP.shot;if(!sh||sh.hoodMin==null)continue;
    for(let e=Math.floor((90-sh.hoodMax)*Math.PI/1.8)-1;e<=Math.ceil((90-sh.hoodMin)*Math.PI/1.8)+1;e++){const k=[e,sh.k,sh.lift].join(':');if(!seen.has(k)){seen.add(k);q.push([e/100,sh]);}}}
  let t=performance.now();for(const [el,sh]of q){if(NETROOM!==R)return;shotTable(el,0,sh);if(performance.now()-t>4){await new Promise(requestAnimationFrame);t=performance.now();}}
  shotTable(.86,0,HP_SH);R.signature=netRoomSignature();
}
function netRoomStop(){const R=NETROOM;if(!R)return;R.worker?.terminate();NETROOM=null;paused=false;ONL.snaps=[];ONL.lastK=null;ONL.kfs=null;ONL.kf=null;ONL.ph=null;
  for(const conn of ONL.conns.keys()){conn.needFull=true;conn._rbReady=false;}NET_DOFF.x=NET_DOFF.y=NET_DOFF.th=0;}
function netRoomFail(why){const host=ONL.role==='host';netRoomStop();if(host)netBroadcast({t:'rbStop',why:String(why).slice(0,180)});else netSend({t:'rbFail',why:String(why).slice(0,180)});toast('Rollback room: '+why+'. Continuing with host snapshots.',true);}
async function netRoomStart({resetMatch=true}={}){if(ONL.role!=='host'||!SPLIT)return false;
  const drivers=[...ONL.conns].filter(([conn,c])=>conn.open&&!c.watch);
  if(drivers.some(([conn])=>!conn._rb)){if(NETROOM)netRoomFail('a driver has an older page');toast('A driver has an older page. Reload everyone before trying rollback.',true);return false;}
  // PathPlanner's separate execution state is not yet part of the checkpoint. Retain the complete existing mode for those rooms.
  if(SPLIT.c.some(c=>!c.ghost&&c.S.autoMode==='pp')){if(NETROOM)netRoomFail('PathPlanner execution uses host snapshots');toast('PathPlanner rooms currently use host snapshots.',true);return false;}
  netRoomStop();if(resetMatch){if(match.on)$('b-match').click();$('b-match').click();}
  const R=netRoomCreate('r'+Date.now().toString(36)+'-'+(ONL.rbEpoch=(ONL.rbEpoch||0)+1));
  try{netSay('Preparing rollback physics…');await netRoomPrepare(R);if(NETROOM!==R)return false;
    R.initial=Object.fromEntries(SPLIT.c.filter(c=>!c.ghost).map(c=>[c.netId,netRoomControl(c)]));netRoomSession(R);
    const roster=[...SPLIT.c].sort((a,b)=>a.netId-b.netId).map(c=>({id:c.netId,name:c.name,ghost:!!c.ghost,config:simConfigOf(c.S)}));
    const wire=NetState.pack(R.session.present);R.bootBytes=wire.length;for(const [conn]of drivers){conn._rbReady=false;conn.send({t:'rbBoot',ep:R.epoch,roster,wire,initial:R.initial,fouls:ONL.fouls!==false});}
    R.ready.add(R.home.netId);R.phase='ready';R.signature=netRoomSignature();netRoomMaybeGo(R);return true;
  }catch(e){if(NETROOM===R)netRoomFail(e.message||'could not prepare');return false;}}
function netRoomMaybeGo(R){if(NETROOM!==R||R.phase!=='ready')return;
  const pending=[...ONL.conns].some(([conn,c])=>conn.open&&!c.watch&&!R.ready.has(c.netId));if(pending)return;
  const now=performance.now();R.startAt=now+300;R.phase='running';paused=false;netSay('');for(const [conn,c]of ONL.conns)if(conn.open&&!c.watch)conn.send({t:'rbGo',ep:R.epoch,ht:now,start:R.startAt});netBroadcast({t:'go'});}
async function netRoomBoot(d){const R=netRoomCreate(d.ep);
  try{if(!Array.isArray(d.roster)||d.roster.length>7||!d.roster.some(x=>x.id===ONL.me&&!x.ghost))throw Error('Invalid rollback roster');
    const ids=new Set();for(const row of d.roster){if(!Number.isSafeInteger(row.id)||row.id<0||ids.has(row.id)||!row.config||!ROBOTS[row.config.robot])throw Error('Invalid rollback robot');ids.add(row.id);}
    for(const c of SPLIT.c.slice(1))if(!ids.has(c.netId))netDropCtx(c);
    for(const row of d.roster){let c=SPLIT.c.find(c=>c.netId===row.id);if(!c){pvLoadAll();const until=performance.now()+15000;while(!c&&performance.now()<until){if(NETROOM!==R)return;c=netAddCtx({robot:row.config.robot,name:row.name,alliance:row.config.alliance,station:row.config.station},row.id);if(!c)await new Promise(ok=>setTimeout(ok,50));}}
      if(!c)throw Error('Robot is not loaded');if(c.S.robot!==row.config.robot&&!ctxSetRobot(c,row.config.robot))throw Error('Robot could not change');
      Object.assign(c.S,row.config);c.name=row.name;c.ghost=!!row.ghost;if(c.mesh)c.mesh.visible=!c.ghost;}
    ONL.fouls=d.fouls!==false;R.initial=d.initial;await netRoomPrepare(R);if(NETROOM!==R)return;
    simLoad(NetState.unpack(d.wire));rebuildBallMesh();netRoomSession(R);R.phase='ready';R.signature=netRoomSignature();netSend({t:'rbReady',ep:R.epoch});
  }catch(e){if(NETROOM===R)netRoomFail(e.message||'could not load checkpoint');}}
function netRoomRows(R,id,ack){const map=R.session.inputs.get(id);if(!map)return [];const rows=[...map].filter(([f])=>f>ack).sort((a,b)=>a[0]-b[0]);
  const chosen=rows.length<=16?rows:[...rows.slice(0,8),...rows.slice(-8)];return chosen.map(([f,v])=>[f,...v]);}
function netRoomAck(R,rows){if(!Array.isArray(rows))return new Map();return new Map(rows.slice(0,6).filter(x=>Array.isArray(x)&&x.length===2&&R.session.players.includes(x[0])&&Number.isSafeInteger(x[1])&&x[1]>=-1&&x[1]<=R.session.head+64));}
function netRoomAccept(R,id,rows){if(!Array.isArray(rows)||rows.length>16)return false;let expired=false;
  for(const a of rows){if(!Array.isArray(a)||a.length!==10||!a.every(Number.isFinite)||!Number.isSafeInteger(a[0]))continue;
    const result=R.session.submit(id,a[0],a.slice(1));if(result==='expired')expired=true;}return expired;}
function netRoomSend(R,now){if(now-R.lastSend<18)return;R.lastSend=now;const ak=[...R.session.known];
  if(ONL.role==='client'){const ack=R.acks.get(ONL.me)??-1;netFastSend(ONL.host,{t:'rbIn',ep:R.epoch,rows:netRoomRows(R,ONL.me,ack),ak,p:Math.round(ONL.rtt)});}
  else for(const [conn,c]of ONL.conns){if(!conn.open||c.watch||!conn._rbReady)continue;const have=R.acks.get(c.netId)||new Map();
    for(const id of R.session.players){const rows=netRoomRows(R,id,have.get(id)??-1);if(rows.length)netFastSend(conn,{t:'rbIn',ep:R.epoch,id,rows,ak,hf:R.session.head});}
    // Even an idle confirmed room needs an acknowledgement/clock heartbeat.
    if(now-(conn._rbBeat||0)>100){conn._rbBeat=now;netFastSend(conn,{t:'rbAck',ep:R.epoch,ak,hf:R.session.head});}}
}
function netRoomCheckpoint(R,conn){const f=Math.min(R.session.head,R.session.confirmed+1),state=R.session.states.get(f);if(!state)return;
  conn.send({t:'rbState',ep:R.epoch,f,wire:NetState.pack(state),base:Object.fromEntries(R.session.players.map(id=>[id,R.session.at(id,f-1)]))});}
function netRoomHostData(conn,d){if(!/^rb/.test(d.t||''))return false;const R=NETROOM,c=ONL.conns.get(conn);if(!R||!c||c.watch||d.ep!==R.epoch)return true;
  if(d.t==='rbReady'){conn._rbReady=true;R.ready.add(c.netId);netRoomMaybeGo(R);}
  else if(d.t==='rbFail')netRoomFail('a driver could not prepare the physics');
  else if(d.t==='rbIn'&&R.session){const expired=netRoomAccept(R,c.netId,d.rows);R.acks.set(c.netId,netRoomAck(R,d.ak));if(Number.isFinite(d.p))c.ping=clamp(d.p,0,5000);
    const last=d.rows?.at(-1),sig=last?.slice(1).join(',');if(sig&&sig!==c.inSig){c.inSig=sig;c.activeAt=performance.now();}if(expired)netRoomCheckpoint(R,conn);netBgKick();}
  else if(d.t==='rbRecover'&&performance.now()-(conn._rbRecovery||0)>1000){conn._rbRecovery=performance.now();netRoomCheckpoint(R,conn);}
  return true;}
function netRoomClientData(d){if(d.t==='room'&&NETROOM){netRoomStop();return false;}if(d.t==='s'&&NETROOM&&!ONL.watch)return true;if(!/^rb/.test(d.t||''))return false;
  if(d.t==='rbBoot'&&ONL.role==='client'&&!ONL.watch){netRoomBoot(d);return true;}if(d.t==='rbStop'){netRoomStop();if(d.why)toast('Rollback room: '+d.why,true);return true;}
  const R=NETROOM;if(!R||d.ep!==R.epoch)return true;
  if(d.t==='rbGo'){R.startAt=performance.now()+(d.start-d.ht)-(ONL.rtt||0)/2;R.phase='running';paused=false;netSay('');}
  else if((d.t==='rbIn'||d.t==='rbAck')&&R.session){if(d.t==='rbIn'&&R.session.players.includes(d.id)){if(netRoomAccept(R,d.id,d.rows))netRoomRecover(R);}
    const ak=netRoomAck(R,d.ak);for(const [id,f]of ak)R.acks.set(id,Math.max(R.acks.get(id)??-1,f));if(Number.isSafeInteger(d.hf))R.hostFrame=Math.max(R.hostFrame,d.hf);}
  else if(d.t==='rbHash'&&Number.isSafeInteger(d.f)&&typeof d.hash==='string'){R.checks.set(d.f,d.hash);while(R.checks.size>8)R.checks.delete(R.checks.keys().next().value);}
  else if(d.t==='rbState'&&R.session){try{const state=NetState.unpack(d.wire);R.session.reset(d.f,state,d.base);R.emitted=Math.max(R.emitted,d.f-1);R.effects.clear();R.checks.clear();R.nextSample=Math.max(R.nextSample,d.f);R.recoveries=(R.recoveries||0)+1;rebuildBallMesh();}catch(e){netRoomFail('checkpoint recovery failed');}}
  return true;}
function netRoomRecover(R){if(performance.now()-R.lastRecovery<1000)return;R.lastRecovery=performance.now();netSend({t:'rbRecover',ep:R.epoch});}
function netRoomCommit(R){if(R.session.work||R.session.dirty!=null)return;const end=Math.min(R.session.head-1,R.session.confirmed),home=SPLIT.c[0];
  for(let f=R.emitted+1;f<=end;f++){for(const event of R.effects.get(f)||[]){const c=SPLIT.c.find(c=>c.netId===event.id);if(c)useCtx(c);try{event.fn(...event.args);}finally{useCtx(home);}}R.effects.delete(f);R.emitted=f;}
  for(const f of R.effects.keys())if(f<R.session.oldest)R.effects.delete(f);}
function netRoomFrame(now,dt){const R=NETROOM;if(!R||!SPLIT)return;
  if(ONL.role==='client'&&now-ONL.lastPing>1000){ONL.lastPing=now;netFastSend(ONL.host,{t:'ping',c:now});}
  if(R.phase!=='running'){if(ONL.role==='host'&&now-R.born>20000)netRoomFail('a driver did not finish loading');return;}
  if(ONL.role==='host'&&netRoomSignature()!==R.signature){netRoomStart({resetMatch:false});return;}
  if(now<R.startAt)return;let target=Math.max(0,Math.floor((now-R.startAt)/NET_ROOM_MS));
  if(ONL.role==='client')target=Math.min(target,R.hostFrame+Math.ceil((ONL.rtt||120)/40)+2);
  target=Math.min(target,R.session.head+R.session.history);
  if(!R.home.ghost){useCtx(R.home);const until=target+NET_ROOM_DELAY;
    for(;R.nextSample<=until;R.nextSample++){pollInput(.02);const v=document.hidden?NetRollback.ZERO:netRoomControl(R.home);R.session.submit(R.home.netId,R.nextSample,v);}}
  netRoomSend(R,now);const begin=performance.now();R.session.advance(target,{budgetMs:8,maxSteps:12});PERF.sim+=performance.now()-begin;netRoomCommit(R);
  if(ONL.role==='host'&&now-R.lastCheck>1000&&!R.session.work&&R.session.dirty==null){R.lastCheck=now;const f=Math.min(R.session.head,R.session.confirmed+1),state=R.session.states.get(f);if(state){const hash=NetState.checksum(state);for(const [conn,c]of ONL.conns)if(conn.open&&!c.watch&&conn._rbReady)netFastSend(conn,{t:'rbHash',ep:R.epoch,f,hash});}}
  if(ONL.role==='client'&&!R.session.work&&R.session.dirty==null)for(const [f,hash]of R.checks){const state=R.session.states.get(f);if(state&&f<=R.session.confirmed+1){R.checks.delete(f);if(NetState.checksum(state)!==hash){R.mismatches=(R.mismatches||0)+1;netRoomRecover(R);}}else if(f<R.session.oldest){R.checks.delete(f);netRoomRecover(R);}}
}
function netStartRoomMatch(){if(ONL.role!=='host'){if(netAmLead()){netSend({t:'lead',a:'start'});closeMenu();}return;}
  if(SPLIT.c[0].S.netRoomRollback){netRoomStart().then(ok=>{if(!ok&&!NETROOM)netStartRoomLegacy();});closeMenu();return;}netRoomStop();netStartRoomLegacy();}
function netStartRoomLegacy(){if(match.on)$('b-match').click();$('b-match').click();netBroadcast({t:'go'});closeMenu();}
